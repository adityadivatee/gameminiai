import * as THREE from 'three';

/**
 * High-poly stylized AAA anime-style Indian riders for scooters & classic motorcycles.
 * Export: attachIndianRider(vehicleGroup, kind, seed = 0) -> { update(elapsed) }
 *
 * Exact vehicle local geometry matched from src/vehicles.js:
 *  - 'scooter' (createIndianScooter):
 *      deck top y = 0.40 (x: [-0.23, 0.23], z: [-0.38, 0.54])
 *      seat top y = 0.87 (x: [-0.18, 0.18], z: [-0.62, 0.10])
 *      bar center (0, 1.14, 0.44), width 0.56 -> grips at (±0.29, 1.14, 0.43)
 *  - 'bike' (createClassicBike):
 *      seat top y = 0.85 (x: [-0.16, 0.16], z: [-0.70, 0.02])
 *      tank max half-width = 0.238 at (0, 0.92, 0.24)
 *      exhaust right side (0.22, 0.38, -0.32), top y = 0.435
 *      handlebar center (0, 1.08, 0.58), width 0.76 -> grips at (±0.34, 1.08, 0.58)
 */

// Deterministic PRNG so every traffic rider keeps a distinct, reproducible style
function mulberry32(seed) {
  let a = (seed * 2654435761 + 1013904223) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

// Color palettes tuned for rich daylight anime look
const SKIN_TONES = [0xdba780, 0xc99268, 0xb57c52, 0x9c6740, 0x845434, 0xe3b896];
const HAIR_COLORS = [0x171419, 0x221b1a, 0x1b1d28, 0x2c1e16, 0x141215];
const EYE_COLORS = [0x2a1a12, 0x3b2214, 0x1e2b36, 0x4a2c16, 0x1c171a];

const KURTA_COLORS = [0xf2e6d0, 0xe87b22, 0x1f7a6d, 0x2952a3, 0xb52f3a, 0xd8a828, 0xf7f2e8];
const NEHRU_COLORS = [0x1b2b48, 0x6b1d28, 0x234f38, 0x3e2a20, 0x4a2e5b, 0x9c6f20, 0x2a313c];
const KURTI_COLORS = [0xc92c54, 0x0e857a, 0xe38b1e, 0x4b3b8c, 0x2c78b8, 0xb8382e, 0xd45b28];
const DUPATTA_COLORS = [0xf5c842, 0xf7e8d4, 0x2dd4bf, 0xff6b8b, 0xffa842, 0x7dd3fc, 0xfcd34d];
const SHIRT_COLORS = [0xeaf0f6, 0x35699e, 0x2e6f5e, 0xd98a3c, 0x6e4770, 0xc44848, 0x8ea8c3];
const TROUSER_COLORS = [0x1e2430, 0x2d3138, 0x3a3228, 0x1f2d3d, 0x473d32, 0x262932];
const HELMET_COLORS = [0x1c1f26, 0xd63638, 0x1f5f99, 0x246b5c, 0xe8e4dc, 0xe59c24, 0x4c3568, 0x343a46];

const GOLD_MAT = new THREE.MeshStandardMaterial({ color: 0xe6b84c, roughness: 0.28, metalness: 0.82 });
const RUBBER_MAT = new THREE.MeshStandardMaterial({ color: 0x181a1f, roughness: 0.85, metalness: 0.08 });
const PEG_MAT = new THREE.MeshStandardMaterial({ color: 0x262a32, roughness: 0.55, metalness: 0.65 });
const SHOE_SOLE_MAT = new THREE.MeshStandardMaterial({ color: 0x2b2928, roughness: 0.88, metalness: 0.05 });

// Reusable vectors for analytic 2-bone IK & player-stare tracking
const _ab = new THREE.Vector3();
const _poleProj = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _yAxis = new THREE.Vector3(0, 1, 0);
const _headWorldPos = new THREE.Vector3();
const _toPlayerWorld = new THREE.Vector3();
const _vehicleWorldQuat = new THREE.Quaternion();
const _invVehicleQuat = new THREE.Quaternion();
const MAX_STARE_YAW = THREE.MathUtils.degToRad(75);
const MAX_STARE_PITCH = THREE.MathUtils.degToRad(22);

/**
 * Analytic 2-bone Inverse Kinematics solver.
 * Returns the world/local mid-joint position B (knee or elbow) connecting A -> B -> T.
 */
function solveTwoBoneIK(a, t, L1, L2, poleHint, outJoint) {
  _ab.subVectors(t, a);
  const rawDist = _ab.length();
  const minD = Math.abs(L1 - L2) + 0.01;
  const maxD = L1 + L2 - 0.005;
  const d = Math.max(minD, Math.min(maxD, rawDist));

  _dir.copy(_ab).normalize();
  // Project poleHint perpendicular to dir to get bend direction
  _poleProj.copy(poleHint).addScaledVector(_dir, -poleHint.dot(_dir));
  if (_poleProj.lengthSq() < 1e-6) {
    _poleProj.set(0, 0, 1);
    _poleProj.addScaledVector(_dir, -_poleProj.dot(_dir));
  }
  _poleProj.normalize();

  const cosAlpha = THREE.MathUtils.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
  const sinAlpha = Math.sqrt(Math.max(0, 1 - cosAlpha * cosAlpha));

  outJoint.copy(a).addScaledVector(_dir, L1 * cosAlpha).addScaledVector(_poleProj, L1 * sinAlpha);
  return outJoint;
}

/**
 * Creates a smooth tapered capsule-like limb segment oriented from point A to point B.
 */
function buildLimbSegment(a, b, rStart, rEnd, mat, radialSegs = 12) {
  const len = a.distanceTo(b);
  const geo = new THREE.CylinderGeometry(rEnd, rStart, len, radialSegs, 1);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.addVectors(a, b).multiplyScalar(0.5);
  const dir = new THREE.Vector3().subVectors(b, a).normalize();
  mesh.quaternion.setFromUnitVectors(_yAxis, dir);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function buildJointSphere(pos, radius, mat, segs = 10) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, segs, segs), mat);
  mesh.position.copy(pos);
  mesh.castShadow = true;
  return mesh;
}

/**
 * Build a stylized AAA anime head with expressive eyes, brows, nose, lips,
 * ears, and neck. Returns { group, hairBackAnchor }.
 */
function buildAnimeHead(skinMat, hairMat, eyeHex, hasHelmet, helmetOpts, rng) {
  const headGroup = new THREE.Group();

  // Neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.050, 0.11, 12), skinMat);
  neck.position.set(0, -0.04, -0.01);
  neck.castShadow = true;
  headGroup.add(neck);

  // Smooth sculpted anime head slightly taller & tapered at chin
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.105, 22, 18), skinMat);
  cranium.scale.set(0.95, 1.04, 0.98);
  cranium.position.set(0, 0.075, 0);
  cranium.castShadow = true;
  headGroup.add(cranium);

  // Soft jaw/chin taper
  const jaw = new THREE.Mesh(new THREE.ConeGeometry(0.076, 0.095, 16), skinMat);
  jaw.rotation.x = Math.PI;
  jaw.scale.set(1.0, 1.0, 0.85);
  jaw.position.set(0, 0.018, 0.018);
  headGroup.add(jaw);

  // Ears
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), skinMat);
    ear.scale.set(0.45, 0.95, 0.72);
    ear.position.set(s * 0.096, 0.068, -0.012);
    headGroup.add(ear);
  }

  // Subtle nose bridge
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.032, 6), skinMat);
  nose.rotation.x = Math.PI * 0.42;
  nose.position.set(0, 0.056, 0.103);
  headGroup.add(nose);

  // Warm subtle cheek blush
  const blushMat = new THREE.MeshBasicMaterial({
    color: 0xe87b72,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  for (const s of [-1, 1]) {
    const blush = new THREE.Mesh(new THREE.SphereGeometry(0.020, 8, 6), blushMat);
    blush.scale.set(1.15, 0.55, 0.35);
    blush.position.set(s * 0.052, 0.044, 0.088);
    blush.rotation.y = s * 0.42;
    headGroup.add(blush);
  }

  // Subtle lips
  const lipMat = new THREE.MeshStandardMaterial({ color: 0xb05a54, roughness: 0.55 });
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.008, 0.012), lipMat);
  mouth.position.set(0, 0.024, 0.094);
  headGroup.add(mouth);

  // Expressive anime eyes (sclera + iris + pupil + dual highlights + lashes + brow)
  const scleraMat = new THREE.MeshBasicMaterial({ color: 0xfbfbff });
  const irisMat = new THREE.MeshBasicMaterial({ color: eyeHex });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0b0b10 });
  const hiMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const lashMat = new THREE.MeshBasicMaterial({ color: 0x161215 });

  for (const s of [-1, 1]) {
    const eyePivot = new THREE.Group();
    eyePivot.position.set(s * 0.039, 0.072, 0.089);
    eyePivot.rotation.y = s * 0.28;

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), scleraMat);
    sclera.scale.set(1.05, 0.92, 0.28);
    eyePivot.add(sclera);

    const iris = new THREE.Mesh(new THREE.CircleGeometry(0.0145, 12), irisMat);
    iris.position.set(0, -0.001, 0.0068);
    eyePivot.add(iris);

    const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.0075, 10), pupilMat);
    pupil.position.set(0, -0.001, 0.0074);
    eyePivot.add(pupil);

    const hi1 = new THREE.Mesh(new THREE.CircleGeometry(0.0046, 8), hiMat);
    hi1.position.set(s * -0.0045, 0.0055, 0.0080);
    const hi2 = new THREE.Mesh(new THREE.CircleGeometry(0.0024, 6), hiMat);
    hi2.position.set(s * 0.0048, -0.0052, 0.0080);
    eyePivot.add(hi1, hi2);

    // Upper anime eyelash curve
    const lash = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.0075, 0.008), lashMat);
    lash.position.set(0, 0.016, 0.005);
    lash.rotation.z = s * -0.10;
    eyePivot.add(lash);

    // Focused riding eyebrow
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.0065, 0.008), hairMat);
    brow.position.set(0, 0.031, 0.006);
    brow.rotation.z = s * -0.16;
    eyePivot.add(brow);

    headGroup.add(eyePivot);
  }

  let hairTailPivot = null;

  if (hasHelmet) {
    // Half-face stylized helmet with matte or glossy clearcoat finish & tinted visor
    const helmetMat = helmetOpts.gloss
      ? new THREE.MeshPhysicalMaterial({
          color: helmetOpts.color,
          roughness: 0.14,
          metalness: 0.35,
          clearcoat: 1.0,
          clearcoatRoughness: 0.06,
        })
      : new THREE.MeshStandardMaterial({
          color: helmetOpts.color,
          roughness: 0.62,
          metalness: 0.18,
        });

    const visorMat = new THREE.MeshPhysicalMaterial({
      color: helmetOpts.visorColor,
      roughness: 0.05,
      metalness: 0.25,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.68,
    });

    // Outer shell dome (half-face slightly wrapping ears & back of head)
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(0.128, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.62),
      helmetMat
    );
    shell.scale.set(1.02, 1.03, 1.07);
    shell.position.set(0, 0.088, -0.008);
    shell.rotation.x = -0.12;
    shell.castShadow = true;
    headGroup.add(shell);

    // Rubber rim trim around helmet edge
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.124, 0.011, 8, 24), RUBBER_MAT);
    rim.rotation.x = Math.PI / 2 - 0.12;
    rim.scale.set(1.01, 1.06, 1);
    rim.position.set(0, 0.068, -0.008);
    headGroup.add(rim);

    // Center racing stripe
    const stripeMat = new THREE.MeshStandardMaterial({ color: helmetOpts.stripeColor, roughness: 0.3 });
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.11, 0.23), stripeMat);
    stripe.position.set(0, 0.172, -0.006);
    stripe.rotation.x = -0.12;
    headGroup.add(stripe);

    // Curved tinted drop-down visor
    const visor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.126, 0.118, 0.082, 20, 1, true, -Math.PI * 0.42, Math.PI * 0.84),
      visorMat
    );
    visor.position.set(0, 0.072, 0.006);
    visor.rotation.x = 0.06;
    headGroup.add(visor);

    // Cheek strap hint
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.007, 6, 18, Math.PI), RUBBER_MAT);
    strap.rotation.z = Math.PI;
    strap.position.set(0, 0.056, -0.004);
    headGroup.add(strap);

    // Layered hair peeking out beneath back of helmet
    const backHair = new THREE.Mesh(new THREE.SphereGeometry(0.102, 14, 10), hairMat);
    backHair.scale.set(0.98, 0.72, 0.65);
    backHair.position.set(0, 0.035, -0.062);
    headGroup.add(backHair);

    if (helmetOpts.hasTail) {
      hairTailPivot = new THREE.Group();
      hairTailPivot.position.set(0, 0.038, -0.118);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.22, 10), hairMat);
      tail.rotation.x = -Math.PI * 0.58;
      tail.position.set(0, -0.025, -0.095);
      tail.castShadow = true;
      hairTailPivot.add(tail);
      headGroup.add(hairTailPivot);
    }
  } else {
    // Uncovered layered anime hairstyle
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.114, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.64),
      hairMat
    );
    hairCap.scale.set(1.02, 1.04, 1.05);
    hairCap.position.set(0, 0.082, -0.008);
    hairCap.castShadow = true;
    headGroup.add(hairCap);

    // Rear hair volume
    const rearHair = new THREE.Mesh(new THREE.SphereGeometry(0.106, 16, 12), hairMat);
    rearHair.scale.set(1.02, 0.88, 0.72);
    rearHair.position.set(0, 0.046, -0.056);
    rearHair.castShadow = true;
    headGroup.add(rearHair);

    // Sweeping front anime bangs
    const bangOffsets = [-0.058, -0.028, 0.0, 0.028, 0.058];
    for (let i = 0; i < bangOffsets.length; i++) {
      const bx = bangOffsets[i];
      const bang = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.086 + (i === 2 ? 0.012 : 0), 7), hairMat);
      bang.position.set(bx, 0.132, 0.082 - Math.abs(bx) * 0.35);
      bang.rotation.x = Math.PI * 0.82;
      bang.rotation.z = bx * -2.1 + (rng() - 0.5) * 0.18;
      headGroup.add(bang);
    }

    // Side locks framing face
    for (const s of [-1, 1]) {
      const sideLock = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.125, 7), hairMat);
      sideLock.position.set(s * 0.088, 0.048, 0.048);
      sideLock.rotation.x = Math.PI * 0.94;
      sideLock.rotation.z = s * -0.18;
      headGroup.add(sideLock);
    }

    // Layered crown spikes OR ponytail/bun
    const styleRoll = rng();
    if (styleRoll < 0.42) {
      // Swept-back anime ponytail animated in wind
      hairTailPivot = new THREE.Group();
      hairTailPivot.position.set(0, 0.075, -0.11);
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.008, 6, 12), GOLD_MAT);
      hairTailPivot.add(tie);
      const tail1 = new THREE.Mesh(new THREE.ConeGeometry(0.046, 0.24, 10), hairMat);
      tail1.rotation.x = -Math.PI * 0.55;
      tail1.position.set(0, -0.02, -0.11);
      tail1.castShadow = true;
      hairTailPivot.add(tail1);
      headGroup.add(hairTailPivot);
    } else if (styleRoll < 0.65) {
      // Classic Indian low bun with subtle gold hairband
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.056, 14, 12), hairMat);
      bun.position.set(0, 0.042, -0.118);
      bun.castShadow = true;
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.007, 6, 14), GOLD_MAT);
      band.position.set(0, 0.042, -0.095);
      headGroup.add(bun, band);
    } else {
      // Dynamic stylized hair tufts on crown
      for (let i = 0; i < 4; i++) {
        const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.095, 7), hairMat);
        tuft.position.set((i - 1.5) * 0.036, 0.175, -0.025 + (i % 2) * 0.025);
        tuft.rotation.x = -0.65;
        tuft.rotation.z = (i - 1.5) * 0.22;
        headGroup.add(tuft);
      }
    }
  }

  return { group: headGroup, hairTailPivot };
}

/**
 * Build a multi-segment flowing rear dupatta / scarf anchored at the rider's shoulders.
 * Returns { root, segments } for wind animation in update(elapsed).
 */
function buildFlowingDupatta(dupattaMat, trimMat) {
  const root = new THREE.Group();
  const segments = [];

  // Wrap around neck / shoulders
  const drape = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.028, 10, 22, Math.PI * 1.15), dupattaMat);
  drape.rotation.x = Math.PI / 2 - 0.15;
  drape.rotation.z = -Math.PI * 0.08;
  drape.position.set(0, 0.02, 0.02);
  drape.castShadow = true;
  root.add(drape);

  // Two asymmetric flowing tails streaming backward behind the rider
  for (const s of [-1, 1]) {
    const segChain = [];
    let parent = root;
    const numSegs = 5;
    const segLen = 0.145;
    const widthBase = s > 0 ? 0.155 : 0.135;

    const anchor = new THREE.Group();
    anchor.position.set(s * 0.145, 0.01, -0.05);
    anchor.rotation.x = -0.18;
    anchor.rotation.y = s * -0.12;
    parent.add(anchor);
    parent = anchor;

    for (let i = 0; i < numSegs; i++) {
      const segPivot = new THREE.Group();
      if (i > 0) {
        segPivot.position.set(0, 0, -segLen);
      }
      const w = widthBase * (1 + i * 0.08);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(w, 0.016, segLen + 0.015), dupattaMat);
      panel.position.set(0, 0, -segLen * 0.5);
      panel.castShadow = true;
      segPivot.add(panel);

      // Gold zari border along the last segment
      if (i === numSegs - 1) {
        const zari = new THREE.Mesh(new THREE.BoxGeometry(w + 0.008, 0.019, 0.028), trimMat);
        zari.position.set(0, 0, -segLen * 0.92);
        segPivot.add(zari);
      }

      parent.add(segPivot);
      segChain.push(segPivot);
      parent = segPivot;
    }
    segments.push({ chain: segChain, side: s });
  }

  return { root, segments };
}

/**
 * Attach a stylized high-poly anime Indian rider to a scooter or classic bike group.
 *
 * @param {THREE.Group} vehicleGroup - The group returned by createIndianScooter / createClassicBike
 * @param {'scooter'|'bike'} kind - Vehicle archetype
 * @param {number} [seed=0] - Deterministic style seed
 * @returns {{ update(elapsed: number): void }}
 */
export function attachIndianRider(vehicleGroup, kind = 'scooter', seed = 0) {
  const isBike = kind === 'bike';
  const rng = mulberry32(seed + (isBike ? 131 : 47));
  const rider = new THREE.Group();
  rider.name = `indian_rider_${kind}_${seed}`;

  // Choose outfit: kurta_nehru, salwar_dupatta, or smart_casual
  const outfitType = pick(rng, ['kurta_nehru', 'salwar_dupatta', 'smart_casual']);
  const skinHex = pick(rng, SKIN_TONES);
  const hairHex = pick(rng, HAIR_COLORS);
  const eyeHex = pick(rng, EYE_COLORS);
  const hasHelmet = rng() < 0.62;

  const skinMat = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.62, metalness: 0.02 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairHex, roughness: 0.56, metalness: 0.08 });

  let topHex, vestHex, bottomHex, dupattaHex, shoeHex;
  if (outfitType === 'kurta_nehru') {
    topHex = pick(rng, KURTA_COLORS);
    vestHex = pick(rng, NEHRU_COLORS);
    bottomHex = 0xf0eae0; // classic ivory churidar / pajama
    shoeHex = 0x5c3620;   // leather mojari/loafer
  } else if (outfitType === 'salwar_dupatta') {
    topHex = pick(rng, KURTI_COLORS);
    vestHex = topHex;
    bottomHex = rng() < 0.55 ? 0xf2ece0 : pick(rng, DUPATTA_COLORS);
    dupattaHex = pick(rng, DUPATTA_COLORS);
    shoeHex = 0x4a2f22;
  } else {
    topHex = pick(rng, SHIRT_COLORS);
    vestHex = topHex;
    bottomHex = pick(rng, TROUSER_COLORS);
    shoeHex = rng() < 0.5 ? 0x22262e : 0x6e472b;
  }

  const topMat = new THREE.MeshStandardMaterial({ color: topHex, roughness: 0.68, metalness: 0.04 });
  const vestMat = new THREE.MeshStandardMaterial({ color: vestHex, roughness: 0.58, metalness: 0.08 });
  const bottomMat = new THREE.MeshStandardMaterial({ color: bottomHex, roughness: 0.72, metalness: 0.03 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: shoeHex, roughness: 0.62, metalness: 0.08 });

  // Exact geometry anchors matched to src/vehicles.js
  const seatTopY = isBike ? 0.85 : 0.87;
  const seatZ = isBike ? -0.14 : -0.14;
  const hipY = seatTopY + 0.06;
  const hipHalfW = isBike ? 0.10 : 0.095;
  const torsoLen = 0.48;
  const torsoLean = isBike ? 0.38 : 0.16; // radians leaning forward toward +Z
  const shoulderHalfW = 0.185;

  // Foot targets (ankle position sits 0.05 above sole bottom)
  const footTargetY = isBike ? 0.46 : 0.40;
  const footTargetX = isBike ? 0.24 : 0.14;
  const footTargetZ = isBike ? 0.08 : 0.22;

  // Handlebar exact grip targets
  const gripX = isBike ? 0.34 : 0.29;
  const gripY = isBike ? 1.08 : 1.14;
  const gripZ = isBike ? 0.58 : 0.43;

  // Limb segment lengths
  const thighLen = 0.40;
  const shinLen = 0.39;
  const upperArmLen = isBike ? 0.34 : 0.32;
  const foreArmLen = isBike ? 0.33 : 0.31;

  // Add subtle bike footpegs bridging frame to rider's feet so feet sit solidly on pegs
  if (isBike) {
    for (const s of [-1, 1]) {
      const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.18, 8), PEG_MAT);
      peg.rotation.z = Math.PI / 2;
      peg.position.set(s * 0.18, footTargetY - 0.018, footTargetZ);
      peg.castShadow = true;
      rider.add(peg);
    }
  }

  // Pelvis seated flush on the exact seat top
  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.128, 16, 12), bottomMat);
  pelvis.scale.set(1.18, 0.62, 0.92);
  pelvis.position.set(0, hipY, seatZ);
  pelvis.castShadow = true;
  pelvis.receiveShadow = true;
  rider.add(pelvis);

  // Subtle kurta / kurti flared hem draping neatly over the seat sides
  if (outfitType === 'kurta_nehru' || outfitType === 'salwar_dupatta') {
    const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.165, 0.17, 16, 1, false), topMat);
    hem.scale.set(1.06, 1.0, 1.12);
    hem.position.set(0, hipY + 0.055, seatZ - 0.015);
    hem.castShadow = true;
    rider.add(hem);
    if (outfitType === 'salwar_dupatta') {
      const hemTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.163, 0.168, 0.022, 16), GOLD_MAT);
      hemTrim.scale.set(1.06, 1.0, 1.12);
      hemTrim.position.set(0, hipY - 0.022, seatZ - 0.015);
      rider.add(hemTrim);
    }
  }

  // Articulated torso group pivoting from hip center
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, hipY, seatZ);
  torsoPivot.rotation.x = torsoLean;
  rider.add(torsoPivot);

  const chestGroup = new THREE.Group();
  torsoPivot.add(chestGroup);

  // Waist / lower torso
  const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.118, 0.24, 16), topMat);
  waist.scale.set(1.12, 1.0, 0.80);
  waist.position.set(0, 0.14, 0);
  waist.castShadow = true;
  chestGroup.add(waist);

  // Upper chest / shoulders
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.128, 0.28, 18), outfitType === 'kurta_nehru' ? vestMat : topMat);
  chest.scale.set(1.14, 1.0, 0.82);
  chest.position.set(0, 0.35, 0);
  chest.castShadow = true;
  chestGroup.add(chest);

  // Rounded collar / neckline
  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.088, 0.065, 14),
    outfitType === 'kurta_nehru' ? vestMat : topMat
  );
  collar.position.set(0, 0.495, 0.004);
  chestGroup.add(collar);

  // Outfit-specific sculpted details
  if (outfitType === 'kurta_nehru') {
    // Nehru jacket front trim + 4 gold buttons + pocket square
    const placket = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.30, 0.025), GOLD_MAT);
    placket.position.set(0, 0.34, 0.120);
    chestGroup.add(placket);
    for (let i = 0; i < 4; i++) {
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), GOLD_MAT);
      btn.position.set(0.018, 0.23 + i * 0.068, 0.130);
      chestGroup.add(btn);
    }
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.022, 0.014), GOLD_MAT);
    pocket.position.set(0.082, 0.39, 0.118);
    chestGroup.add(pocket);
    // Lower kurta peeking below Nehru vest
    const vestHem = new THREE.Mesh(new THREE.CylinderGeometry(0.140, 0.142, 0.022, 16), GOLD_MAT);
    vestHem.scale.set(1.12, 1.0, 0.81);
    vestHem.position.set(0, 0.21, 0);
    chestGroup.add(vestHem);
  } else if (outfitType === 'salwar_dupatta') {
    // Decorative gold neckline yoke
    const yoke = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.011, 6, 16), GOLD_MAT);
    yoke.rotation.x = Math.PI / 2 - 0.12;
    yoke.position.set(0, 0.455, 0.015);
    chestGroup.add(yoke);
  } else {
    // Smart-casual shirt collar, placket, buttons & belt
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.122, 0.122, 0.042, 16), RUBBER_MAT);
    belt.scale.set(1.13, 1.0, 0.82);
    belt.position.set(0, 0.07, 0);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.036, 0.022), GOLD_MAT);
    buckle.position.set(0, 0.07, 0.104);
    chestGroup.add(belt, buckle);
    for (let i = 0; i < 4; i++) {
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 6), GOLD_MAT);
      btn.position.set(0, 0.18 + i * 0.072, 0.118);
      chestGroup.add(btn);
    }
  }

  // Flowing rear dupatta / scarf for salwar_dupatta (or optional stylish scarf on casual)
  let dupatta = null;
  if (outfitType === 'salwar_dupatta') {
    const dupattaMat = new THREE.MeshStandardMaterial({
      color: dupattaHex,
      roughness: 0.62,
      metalness: 0.06,
      side: THREE.DoubleSide,
    });
    dupatta = buildFlowingDupatta(dupattaMat, GOLD_MAT);
    dupatta.root.position.set(0, 0.455, 0.0);
    dupatta.root.rotation.x = -torsoLean * 0.65;
    chestGroup.add(dupatta.root);
  } else if (outfitType === 'kurta_nehru' && rng() < 0.45) {
    const stoleMat = new THREE.MeshStandardMaterial({
      color: pick(rng, DUPATTA_COLORS),
      roughness: 0.62,
      metalness: 0.06,
      side: THREE.DoubleSide,
    });
    dupatta = buildFlowingDupatta(stoleMat, GOLD_MAT);
    dupatta.root.position.set(0, 0.455, 0.0);
    dupatta.root.rotation.x = -torsoLean * 0.65;
    chestGroup.add(dupatta.root);
  }

  // Head counter-rotated slightly so rider looks straight ahead down the road
  const helmetOpts = {
    color: pick(rng, HELMET_COLORS),
    gloss: rng() < 0.65,
    visorColor: pick(rng, [0x0f1a28, 0x1a1e24, 0x2c2012]),
    stripeColor: pick(rng, [0xf5f5f7, 0xe6b84c, 0x45f2ff, 0xf25c54]),
    hasTail: outfitType === 'salwar_dupatta' && rng() < 0.65,
  };
  const { group: headGroup, hairTailPivot } = buildAnimeHead(skinMat, hairMat, eyeHex, hasHelmet, helmetOpts, rng);
  headGroup.rotation.order = 'YXZ';
  headGroup.position.set(0, 0.56, 0.01);
  headGroup.rotation.x = -torsoLean * 0.88; // keep gaze level toward road
  chestGroup.add(headGroup);

  // World-space shoulder positions (in rider local coordinates) matching torsoLean
  const shoulderY = hipY + torsoLen * Math.cos(torsoLean) - 0.015;
  const shoulderZ = seatZ + torsoLen * Math.sin(torsoLean);

  // Build anatomically grounded legs (thigh -> knee -> shin -> ankle -> flat shoe)
  for (const s of [-1, 1]) {
    const hipPos = new THREE.Vector3(s * hipHalfW, hipY, seatZ);
    const anklePos = new THREE.Vector3(s * footTargetX, footTargetY + 0.05, footTargetZ);
    // Knee pole pushes forward (+Z), slightly outward (+s) to hug bike tank cleanly
    const kneePole = new THREE.Vector3(s * (isBike ? 0.48 : 0.20), 0.35, 1.0);
    const kneePos = solveTwoBoneIK(hipPos, anklePos, thighLen, shinLen, kneePole, new THREE.Vector3());

    const thigh = buildLimbSegment(hipPos, kneePos, 0.072, 0.058, bottomMat, 12);
    const knee = buildJointSphere(kneePos, 0.058, bottomMat, 10);
    const shin = buildLimbSegment(kneePos, anklePos, 0.054, 0.042, bottomMat, 12);
    rider.add(thigh, knee, shin);

    // Sculpted shoe/sandal planted flat on scooter deck or bike peg
    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(s * footTargetX, footTargetY, footTargetZ + 0.02);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.024, 0.215), SHOE_SOLE_MAT);
    sole.position.set(0, 0.012, 0.025);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.048, 0.175), shoeMat);
    upper.position.set(0, 0.044, 0.015);
    upper.castShadow = true;
    const toe = new THREE.Mesh(new THREE.SphereGeometry(0.041, 10, 8), shoeMat);
    toe.scale.set(1.0, 0.62, 1.1);
    toe.position.set(0, 0.040, 0.102);
    shoeGroup.add(sole, upper, toe);
    rider.add(shoeGroup);
  }

  // Build anatomically grounded arms (shoulder -> elbow -> wrist -> hand gripping handlebar)
  const sleeveMat = outfitType === 'kurta_nehru' ? topMat : topMat;
  for (const s of [-1, 1]) {
    const shPos = new THREE.Vector3(s * shoulderHalfW, shoulderY, shoulderZ);
    const gripPos = new THREE.Vector3(s * gripX, gripY, gripZ);
    // Elbow pole pushes outward & down slightly for relaxed riding posture
    const elbowPole = new THREE.Vector3(s * 0.72, -0.82, -0.35);
    const elbowPos = solveTwoBoneIK(shPos, gripPos, upperArmLen, foreArmLen, elbowPole, new THREE.Vector3());

    const shoulderCap = buildJointSphere(shPos, 0.056, sleeveMat, 12);
    const upperArm = buildLimbSegment(shPos, elbowPos, 0.052, 0.043, sleeveMat, 10);
    const elbow = buildJointSphere(elbowPos, 0.042, sleeveMat, 10);
    const foreArm = buildLimbSegment(
      elbowPos,
      gripPos,
      0.041,
      0.032,
      outfitType === 'smart_casual' ? skinMat : sleeveMat,
      10
    );
    rider.add(shoulderCap, upperArm, elbow, foreArm);

    // Hand wrapped squarely onto handlebar grip
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), skinMat);
    hand.scale.set(1.12, 0.86, 1.18);
    hand.position.copy(gripPos);
    hand.castShadow = true;
    rider.add(hand);
  }

  vehicleGroup.add(rider);

  // Per-rider phase offset so riders never breathe/sway in unison
  const phase = seed * 1.73 + rng() * Math.PI * 2;
  const baseHeadPitch = -torsoLean * 0.88;
  let currentHeadYaw = 0;
  let currentHeadPitch = 0;
  let lastElapsed = null;

  return {
    update(elapsed, playerPos = null) {
      const dt = lastElapsed === null ? 0.016 : Math.min(0.1, Math.max(0.001, elapsed - lastElapsed));
      lastElapsed = elapsed;

      // Gentle torso breathing without moving shoulder grip locks noticeably
      const breath = Math.sin(elapsed * 2.1 + phase);
      chestGroup.scale.set(1 + breath * 0.012, 1 + breath * 0.008, 1 + breath * 0.018);

      // Compute smooth player-stare target yaw & pitch when player is within 16m
      let targetYaw = Math.sin(elapsed * 0.9 + phase * 1.3) * 0.045;
      let targetPitch = Math.sin(elapsed * 3.4 + phase) * 0.018;

      if (playerPos) {
        vehicleGroup.getWorldPosition(_headWorldPos);
        _toPlayerWorld.subVectors(playerPos, _headWorldPos);
        const dist = _toPlayerWorld.length();
        if (dist < 16.0 && dist > 0.25) {
          // Account for rider head height above vehicle origin
          headGroup.getWorldPosition(_headWorldPos);
          _toPlayerWorld.subVectors(playerPos, _headWorldPos);
          // Transform direction into vehicle local space (+Z forward, +Y up)
          vehicleGroup.getWorldQuaternion(_vehicleWorldQuat);
          _invVehicleQuat.copy(_vehicleWorldQuat).invert();
          _toPlayerWorld.applyQuaternion(_invVehicleQuat);

          const rawYaw = Math.atan2(_toPlayerWorld.x, _toPlayerWorld.z);
          const horizDist = Math.hypot(_toPlayerWorld.x, _toPlayerWorld.z);
          const rawPitch = -Math.atan2(_toPlayerWorld.y, Math.max(0.2, horizDist));

          // Smooth fade near the 16m boundary so head doesn't snap
          const weight = THREE.MathUtils.clamp((16.0 - dist) / 3.0, 0, 1);
          const clampedYaw = THREE.MathUtils.clamp(rawYaw, -MAX_STARE_YAW, MAX_STARE_YAW);
          const clampedPitch = THREE.MathUtils.clamp(rawPitch, -MAX_STARE_PITCH, MAX_STARE_PITCH);
          targetYaw = THREE.MathUtils.lerp(targetYaw, clampedYaw, weight);
          targetPitch = THREE.MathUtils.lerp(targetPitch, clampedPitch, weight);
        }
      }

      const blend = 1 - Math.exp(-7.5 * dt);
      currentHeadYaw += (targetYaw - currentHeadYaw) * blend;
      currentHeadPitch += (targetPitch - currentHeadPitch) * blend;

      headGroup.rotation.x = baseHeadPitch + currentHeadPitch;
      headGroup.rotation.y = currentHeadYaw;

      // Flowing wind animation on ponytail / long hair tail
      if (hairTailPivot) {
        hairTailPivot.rotation.x = 0.08 + Math.sin(elapsed * 8.2 + phase) * 0.09;
        hairTailPivot.rotation.y = Math.sin(elapsed * 5.6 + phase * 0.7) * 0.14;
      }

      // Lively travelling-wave breeze on rear dupatta / scarf
      if (dupatta) {
        for (const { chain, side } of dupatta.segments) {
          for (let i = 0; i < chain.length; i++) {
            const wave = Math.sin(elapsed * 9.0 - i * 1.05 + phase + side * 0.8);
            const flutter = Math.cos(elapsed * 6.5 - i * 0.85 + phase * 1.4);
            const amp = 0.08 + i * 0.055;
            chain[i].rotation.x = wave * amp * 0.85;
            chain[i].rotation.y = flutter * amp * 0.55;
            chain[i].rotation.z = wave * amp * 0.30 * side;
          }
        }
      }
    },
  };
}
