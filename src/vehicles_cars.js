import * as THREE from 'three';

/**
 * 8 high-poly sculpted, unbranded modern & heritage Indian passenger cars.
 *
 * All vehicles:
 *  - Face +Z forward
 *  - Have wheels seated flush at y = 0 (group placed at x, 0, z)
 *  - Fit cleanly inside a single road lane (width ~1.56m - 1.98m)
 *  - Use glossy reflective MeshPhysicalMaterial automotive clearcoat paint
 *  - Use smooth multi-point rounded ExtrudeGeometry side profiles (bevelSegments: 5, curveSegments: 18)
 *  - Feature recessed glass with A/B/C(/D) pillars, grilles, multi-element projector headlamps,
 *    glowing DRLs, taillights/connected LED bars, door seams, flush handles, wing mirrors,
 *    windshield wipers, roof rails/antennas, license plates, wheel-well arches, and alloy wheels
 *    with disc brake rotors and calipers.
 *
 * Exports:
 *  - CAR_BUILDERS (array of 8 builder functions)
 *  - createDetailedCarByType(scene, typeIndex, x, z, rotY = 0, paintHex = null)
 */

// ---------------------------------------------------------------------------
// Shared procedural textures (lightweight 128x128 / 256x64 canvases)
// ---------------------------------------------------------------------------
function makeHoneycombTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#090b10';
  ctx.fillRect(0, 0, 128, 64);
  ctx.strokeStyle = '#2a303c';
  ctx.lineWidth = 1.6;
  const r = 7;
  const dx = r * 1.5;
  const dy = r * Math.sqrt(3);
  for (let row = -1; row < 10; row++) {
    for (let col = -1; col < 14; col++) {
      const cx = col * dx;
      const cy = row * dy + (col % 2 ? dy * 0.5 : 0);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePlateTexture(text, isEV = false) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = isEV ? '#178a4c' : '#f3f5f8';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = isEV ? '#0c5c31' : '#1b4f9c';
  ctx.fillRect(0, 0, 28, 64);
  ctx.fillStyle = '#d9e5f7';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('IN', 14, 42);
  ctx.fillStyle = isEV ? '#f4fff8' : '#111419';
  ctx.font = 'bold 28px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 140, 34);
  ctx.strokeStyle = isEV ? '#0d4e2a' : '#262b33';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 60);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const honeycombTex = makeHoneycombTexture();
const plateCache = new Map();
function getPlateMaterial(text, isEV = false) {
  const key = `${isEV ? 'EV' : 'P'}:${text}`;
  if (!plateCache.has(key)) {
    plateCache.set(
      key,
      new THREE.MeshStandardMaterial({
        map: makePlateTexture(text, isEV),
        roughness: 0.38,
        metalness: 0.12,
      })
    );
  }
  return plateCache.get(key);
}

// ---------------------------------------------------------------------------
// Shared high-gloss PBR materials
// ---------------------------------------------------------------------------
const paintCache = new Map();
function makeClearcoatPaint(hex) {
  if (paintCache.has(hex)) return paintCache.get(hex);
  const mat = new THREE.MeshPhysicalMaterial({
    color: hex,
    roughness: 0.18,
    metalness: 0.62,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    reflectivity: 1.0,
  });
  paintCache.set(hex, mat);
  return mat;
}

const glossBlackMat = new THREE.MeshPhysicalMaterial({
  color: 0x10131a,
  roughness: 0.14,
  metalness: 0.35,
  clearcoat: 1.0,
  clearcoatRoughness: 0.05,
  reflectivity: 1.0,
});

const glassMat = new THREE.MeshPhysicalMaterial({ name:'glassMat',
  color: 0x0e1c2e,
  roughness: 0.04,
  metalness: 0.24,
  clearcoat: 1.0,
  clearcoatRoughness: 0.025,
  reflectivity: 1.0,
  transparent: true,
  opacity: 0.52,
  depthWrite: false,
});

const interiorDarkMat = new THREE.MeshStandardMaterial({
  color: 0x161920,
  roughness: 0.88,
  metalness: 0.05,
});

const interiorSeatMat = new THREE.MeshStandardMaterial({
  color: 0x2a2623,
  roughness: 0.82,
  metalness: 0.04,
});

const interiorHeadrestMat = new THREE.MeshStandardMaterial({
  color: 0x35302c,
  roughness: 0.78,
  metalness: 0.04,
});

const interiorScreenMat = new THREE.MeshBasicMaterial({
  color: 0x225a8a,
});

const steeringRimMat = new THREE.MeshStandardMaterial({
  color: 0x101216,
  roughness: 0.55,
  metalness: 0.18,
});

const mirrorBackMat = new THREE.MeshStandardMaterial({
  color: 0x0f1218,
  roughness: 0.5,
  metalness: 0.35,
});

const panoramicGlassMat = new THREE.MeshPhysicalMaterial({ name:'panoramicGlassMat',
  color: 0x0a131f,
  roughness: 0.04,
  metalness: 0.28,
  clearcoat: 1.0,
  clearcoatRoughness: 0.02,
  reflectivity: 1.0,
});

const chromeMat = new THREE.MeshPhysicalMaterial({
  color: 0xf4f7fc,
  roughness: 0.1,
  metalness: 0.98,
  clearcoat: 1.0,
  clearcoatRoughness: 0.04,
});

const satinSilverMat = new THREE.MeshPhysicalMaterial({
  color: 0xc8d0dc,
  roughness: 0.3,
  metalness: 0.82,
  clearcoat: 0.4,
});

const alloyMat = new THREE.MeshPhysicalMaterial({
  color: 0xe0e6f0,
  roughness: 0.2,
  metalness: 0.92,
  clearcoat: 0.85,
});

const alloyDarkMat = new THREE.MeshPhysicalMaterial({
  color: 0x2f3540,
  roughness: 0.25,
  metalness: 0.86,
  clearcoat: 0.78,
});

const brakeRotorMat = new THREE.MeshStandardMaterial({
  color: 0x737b88,
  roughness: 0.42,
  metalness: 0.88,
});

const caliperRedMat = new THREE.MeshStandardMaterial({ color: 0xc8262b, roughness: 0.32, metalness: 0.45 });
const caliperCyanMat = new THREE.MeshStandardMaterial({ color: 0x1aa4c8, roughness: 0.32, metalness: 0.45 });
const tyreMat = new THREE.MeshStandardMaterial({ name:'tyreMat', color: 0x16191f, roughness: 0.9, metalness: 0.04 });
const whitewallMat = new THREE.MeshStandardMaterial({ color: 0xeeeae0, roughness: 0.55, metalness: 0.02 });
const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x1e222b, roughness: 0.64, metalness: 0.22 });
const innerLinerMat = new THREE.MeshStandardMaterial({ color: 0x0b0d11, roughness: 0.95, metalness: 0.05 });
const seamMat = new THREE.MeshStandardMaterial({ color: 0x0a0c10, roughness: 0.75, metalness: 0.1 });
const grilleMat = new THREE.MeshStandardMaterial({
  map: honeycombTex,
  roughness: 0.5,
  metalness: 0.38,
});
const lampHousingMat = new THREE.MeshStandardMaterial({ color: 0x0b0e14, roughness: 0.22, metalness: 0.72 });
const reflectorBowlMat = new THREE.MeshStandardMaterial({ color: 0xd4dde8, roughness: 0.12, metalness: 0.94 });
const headlightCoreMat = new THREE.MeshBasicMaterial({ color: 0xfff8e2 });
const headlightLensMat = new THREE.MeshPhysicalMaterial({
  color: 0xeef6ff,
  roughness: 0.03,
  metalness: 0.08,
  clearcoat: 1.0,
  clearcoatRoughness: 0.02,
  reflectivity: 1.0,
  transparent: true,
  opacity: 0.26,
  depthWrite: false,
});
const drlWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf0f8ff });
const drlCyanMat = new THREE.MeshBasicMaterial({ color: 0x3cf0ff });
const cyanAccentMat = new THREE.MeshPhysicalMaterial({
  color: 0x1cbde0,
  roughness: 0.22,
  metalness: 0.7,
  clearcoat: 0.9,
});
const taillightRedMat = new THREE.MeshBasicMaterial({ color: 0xff2230 });
const reverseLightMat = new THREE.MeshBasicMaterial({ color: 0xeff2f7 });
const amberMat = new THREE.MeshBasicMaterial({ color: 0xff9d1a });
const wiperMat = new THREE.MeshStandardMaterial({ color: 0x14161b, roughness: 0.7, metalness: 0.3 });

// ---------------------------------------------------------------------------
// Core geometry & sculpting helpers
// ---------------------------------------------------------------------------

/**
 * Extrude a side-profile silhouette into a smoothly beveled 3D body shell.
 * Coordinate convention:
 *   Input point [x, y] -> World [z = x (+Z forward), y = y (exact height)]
 *   Depth is centered symmetrically around World X = 0.
 */
function extrudeSideProfile(
  points,
  width,
  bevel = 0.08,
  smooth = false,
  bevelSegments = 8,
  curveSegments = 30,
  holePoints = null
) {
  const shape = new THREE.Shape();
  if (smooth && points.length >= 4) {
    const n = points.length;
    const mid = (a, b) => [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5];
    const start = mid(points[n - 1], points[0]);
    shape.moveTo(start[0], start[1]);
    for (let i = 0; i < n; i++) {
      const p = points[i];
      const next = points[(i + 1) % n];
      const m = mid(p, next);
      shape.quadraticCurveTo(p[0], p[1], m[0], m[1]);
    }
  } else {
    shape.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) {
      shape.lineTo(points[i][0], points[i][1]);
    }
  }
  shape.closePath();

  if (holePoints && holePoints.length >= 3) {
    const hole = new THREE.Path();
    hole.moveTo(holePoints[0][0], holePoints[0][1]);
    for (let i = 1; i < holePoints.length; i++) {
      hole.lineTo(holePoints[i][0], holePoints[i][1]);
    }
    hole.closePath();
    shape.holes.push(hole);
  }

  const innerDepth = Math.max(0.06, width - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerDepth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments,
    curveSegments,
  });
  // Center along extrude axis (local Z -> becomes world X), preserve exact Y & forward Z!
  geo.translate(0, 0, -innerDepth * 0.5);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Create a smooth curved rounded bar or panel using ExtrudeGeometry along Y/Z or X.
 */
function makeBox(w, h, d, mat, cast = false, receive = false) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  if (cast) m.castShadow = true;
  if (receive) m.receiveShadow = true;
  return m;
}

function makeRoundedBox(w, h, d, r, mat, cast = false) {
  const cr = Math.min(r, h * 0.45, d * 0.45, w * 0.45);
  const pts = [
    [-d / 2 + cr, -h / 2],
    [d / 2 - cr, -h / 2],
    [d / 2, -h / 2 + cr],
    [d / 2, h / 2 - cr],
    [d / 2 - cr, h / 2],
    [-d / 2 + cr, h / 2],
    [-d / 2, h / 2 - cr],
    [-d / 2, -h / 2 + cr],
  ];
  const geo = extrudeSideProfile(pts, w, cr * 0.75, true, 5, 18);
  const m = new THREE.Mesh(geo, mat);
  if (cast) m.castShadow = true;
  return m;
}

/**
 * High-poly sculpted wheel with curved tire shoulders, alloy rim, spokes, brake rotor, caliper & lugs.
 * Centered at local origin; mount at y = radius to sit flush at y = 0.
 */
function buildAlloyWheel(radius = 0.34, width = 0.22, style = 'multi5', isEV = false, chunky = false) {
  const wg = new THREE.Group();
  const outerR = radius;
  const treadR = chunky ? radius * 0.96 : radius * 0.985;

  // Main tire carcass
  const tyre = new THREE.Mesh(new THREE.CylinderGeometry(treadR, treadR, width * 0.88, 36), tyreMat);
  tyre.rotation.z = Math.PI / 2;
  tyre.castShadow = true;
  tyre.receiveShadow = true;
  wg.add(tyre);

  // Curved tire shoulder rings for realistic rounded profile
  const shoulderTube = width * (chunky ? 0.14 : 0.11);
  for (const s of [-1, 1]) {
    const sh = new THREE.Mesh(
      new THREE.TorusGeometry(treadR - shoulderTube * 0.85, shoulderTube, 14, 36),
      tyreMat
    );
    sh.rotation.y = Math.PI / 2;
    sh.position.x = s * (width * 0.36);
    wg.add(sh);
  }

  // Optional chunky off-road tread lugs
  if (chunky) {
    const lugGeo = new THREE.BoxGeometry(width * 0.34, radius * 0.045, radius * 0.11);
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      for (const side of [-1, 1]) {
        const lug = new THREE.Mesh(lugGeo, tyreMat);
        lug.position.set(
          side * width * 0.22,
          Math.sin(a + side * 0.08) * (treadR + radius * 0.01),
          Math.cos(a + side * 0.08) * (treadR + radius * 0.01)
        );
        lug.rotation.x = -(a + side * 0.08);
        wg.add(lug);
      }
    }
  }

  // Classic whitewall ring
  if (style === 'classic_hubcap') {
    for (const s of [-1, 1]) {
      const ww = new THREE.Mesh(new THREE.RingGeometry(radius * 0.56, radius * 0.68, 36), whitewallMat);
      ww.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2;
      ww.position.x = s * (width * 0.485);
      wg.add(ww);
    }
  }

  const rimR = radius * (chunky ? 0.54 : style === 'classic_hubcap' ? 0.53 : 0.66);

  // Dark inner barrel & machined outer lip
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(rimR, rimR, width * 0.92, 36), alloyDarkMat);
  barrel.rotation.z = Math.PI / 2;
  wg.add(barrel);

  for (const s of [-1, 1]) {
    const lip = new THREE.Mesh(new THREE.TorusGeometry(rimR * 0.99, radius * 0.032, 12, 36), chromeMat);
    lip.rotation.y = Math.PI / 2;
    lip.position.x = s * (width * 0.45);
    wg.add(lip);
  }

  // Brake rotor & caliper (visible through alloy spokes)
  const rotor = new THREE.Mesh(new THREE.CylinderGeometry(rimR * 0.78, rimR * 0.78, width * 0.22, 32), brakeRotorMat);
  rotor.rotation.z = Math.PI / 2;
  rotor.position.x = 0.01;
  wg.add(rotor);

  const caliperMat = isEV ? caliperCyanMat : caliperRedMat;
  if (style !== 'classic_hubcap' && style !== 'compact4') {
    for (const s of [-1, 1]) {
      const cal = new THREE.Mesh(new THREE.BoxGeometry(width * 0.16, rimR * 0.34, rimR * 0.2), caliperMat);
      cal.position.set(s * width * 0.16, rimR * 0.38, rimR * 0.46);
      cal.rotation.x = 0.4;
      wg.add(cal);
    }
  }

  // Center hub & lug nuts
  const hubMat = style === 'classic_hubcap' ? chromeMat : isEV ? alloyDarkMat : alloyMat;
  const hubR = style === 'classic_hubcap' ? rimR * 0.72 : rimR * 0.26;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(hubR, hubR * 1.06, width * 0.98, 20), hubMat);
  hub.rotation.z = Math.PI / 2;
  wg.add(hub);

  if (style === 'classic_hubcap') {
    for (const s of [-1, 1]) {
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(hubR * 0.78, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.45),
        chromeMat
      );
      dome.rotation.z = s > 0 ? -Math.PI / 2 : Math.PI / 2;
      dome.position.x = s * (width * 0.45);
      wg.add(dome);
    }
  } else {
    const spokeCount =
      style === 'compact4' ? 4 : style === 'twin5' ? 10 : style === 'turbine_ev' ? 8 : style === 'offroad5' ? 5 : 6;
    const spokeW =
      style === 'offroad5' ? rimR * 0.24 : style === 'twin5' ? rimR * 0.10 : style === 'turbine_ev' ? rimR * 0.16 : rimR * 0.14;
    const spokeMat = style === 'turbine_ev' || style === 'twin5' ? alloyMat : style === 'offroad5' ? alloyDarkMat : chromeMat;

    for (let i = 0; i < spokeCount; i++) {
      let a = (i / spokeCount) * Math.PI * 2;
      if (style === 'twin5') {
        const pair = Math.floor(i / 2);
        const offset = i % 2 === 0 ? -0.11 : 0.11;
        a = (pair / 5) * Math.PI * 2 + offset;
      }
      const spokeLen = rimR * 0.88;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(width * 0.94, spokeW, spokeLen), spokeMat);
      spoke.position.set(0, Math.sin(a) * rimR * 0.5, Math.cos(a) * rimR * 0.5);
      spoke.rotation.x = style === 'turbine_ev' ? -a + 0.34 : -a;
      wg.add(spoke);
    }

    // 5 chrome lug nuts on both faces
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      for (const s of [-1, 1]) {
        const lug = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.025, 6), chromeMat);
        lug.rotation.z = Math.PI / 2;
        lug.position.set(s * (width * 0.49), Math.sin(a) * hubR * 0.62, Math.cos(a) * hubR * 0.62);
        wg.add(lug);
      }
    }
  }

  // EV subtle cyan rim ring
  if (isEV) {
    for (const s of [-1, 1]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(rimR * 0.31, 0.012, 8, 20), cyanAccentMat);
      ring.rotation.y = Math.PI / 2;
      ring.position.x = s * (width * 0.48);
      wg.add(ring);
    }
  }

  wg.userData.radius = outerR;
  return wg;
}

/**
 * Mount 4 wheels flush at y = 0 with flared wheel-well arches & recessed dark inner liners.
 */
function addWheelsAndArches(group, wheelZFront, wheelZRear, trackHalf, radius, width, opts = {}) {
  const {
    style = 'multi5',
    isEV = false,
    chunky = false,
    archMat = darkTrimMat,
    archThickness = 0.06,
    archFlare = 0.055,
    includeArch = true,
  } = opts;
  const wheels = [];
  const positions = [
    [-trackHalf, wheelZFront],
    [trackHalf, wheelZFront],
    [-trackHalf, wheelZRear],
    [trackHalf, wheelZRear],
  ];

  for (const [wx, wz] of positions) {
    const w = buildAlloyWheel(radius, width, style, isEV, chunky);
    w.position.set(wx, radius, wz);
    group.add(w);
    wheels.push(w);

    const side = wx > 0 ? 1 : -1;
    // Recessed dark wheel well liner drum
    const liner = new THREE.Mesh(
      new THREE.CylinderGeometry(radius + 0.05, radius + 0.05, width + 0.06, 36, 1, false, 0, Math.PI),
      innerLinerMat
    );
    liner.rotation.z = Math.PI / 2;
    liner.rotation.x = Math.PI * 0.5;
    liner.position.set(wx - side * 0.02, radius + 0.01, wz);
    group.add(liner);

    // Flared sculpted wheel arch trim hugging the wheel well
    if (includeArch) {
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(radius + archThickness * 0.9, archThickness, 14, 36, Math.PI + 0.14),
        archMat
      );
      arch.rotation.y = Math.PI / 2;
      arch.rotation.z = -0.07;
      arch.position.set(wx + side * (width * 0.5 + archFlare * 0.15), radius + 0.02, wz);
      arch.scale.set(1, 1, 1.35);
      group.add(arch);
    }
  }
  return wheels;
}

/**
 * Add sculpted wing mirrors on stalks with integrated LED turn indicator strip.
 */
function addWingMirrors(group, halfWidth, y, z, mat) {
  for (const s of [-1, 1]) {
    const stalk = makeBox(0.11, 0.05, 0.07, darkTrimMat);
    stalk.position.set(s * (halfWidth + 0.03), y - 0.02, z);
    stalk.rotation.z = s * 0.25;
    group.add(stalk);

    const shell = makeRoundedBox(0.16, 0.105, 0.13, 0.03, mat, true);
    shell.position.set(s * (halfWidth + 0.12), y + 0.01, z - 0.02);
    shell.rotation.y = -s * 0.16;
    group.add(shell);

    const mirrorGlass = makeBox(0.11, 0.075, 0.012, glossBlackMat);
    mirrorGlass.position.set(s * (halfWidth + 0.125), y + 0.01, z - 0.082);
    mirrorGlass.rotation.y = -s * 0.16;
    group.add(mirrorGlass);

    const blinker = makeBox(0.11, 0.015, 0.014, amberMat);
    blinker.position.set(s * (halfWidth + 0.14), y + 0.01, z + 0.04);
    blinker.rotation.y = -s * 0.16;
    group.add(blinker);
  }
}

/**
 * Add dual windshield wipers resting at the base of the front windshield.
 */
function addWipers(group, y, z, tiltX, span = 0.52) {
  for (const ox of [-0.30, 0.18]) {
    const arm = makeBox(span, 0.016, 0.02, wiperMat);
    arm.position.set(ox, y, z);
    arm.rotation.set(tiltX, 0.06, -0.09);
    group.add(arm);
  }
}

/**
 * Add door panel vertical seam lines & flush door handles on both sides.
 */
function addDoorSeamsAndHandles(group, halfWidth, zPositions, yBottom, yTop, handleY, handleZList, handleMat = chromeMat) {
  const seamH = yTop - yBottom;
  const seamY = (yBottom + yTop) * 0.5;
  for (const s of [-1, 1]) {
    for (const zp of zPositions) {
      const seam = makeBox(0.01, seamH, 0.012, seamMat);
      seam.position.set(s * (halfWidth + 0.002), seamY, zp);
      group.add(seam);
    }
    for (const hz of handleZList) {
      const recess = makeBox(0.014, 0.045, 0.17, seamMat);
      recess.position.set(s * (halfWidth + 0.002), handleY, hz);
      const handle = makeRoundedBox(0.028, 0.026, 0.15, 0.008, handleMat);
      handle.position.set(s * (halfWidth + 0.012), handleY, hz);
      group.add(recess, handle);
    }
  }
}

/**
 * Add front & rear license plates.
 */
function addPlates(group, plateText, isEV, frontZ, frontY, rearZ, rearY, rearTilt = 0) {
  const pMat = getPlateMaterial(plateText, isEV);
  const fPlate = makeBox(0.46, 0.11, 0.018, pMat);
  fPlate.position.set(0, frontY, frontZ);
  const rPlate = makeBox(0.46, 0.11, 0.018, pMat);
  rPlate.position.set(0, rearY, rearZ);
  rPlate.rotation.x = rearTilt;
  group.add(fPlate, rPlate);
}

/**
 * Add multi-element projector headlight assembly (recessed dark housing + chrome reflector rings
 * + dual glowing projector domes + curved clear outer lens glass cover).
 */
function addProjectorHeadlamp(group, x, y, z, w = 0.34, h = 0.13, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  // Deep recessed dark inner housing
  const housing = makeRoundedBox(w, h, 0.12, 0.025, lampHousingMat);
  housing.position.z = -0.012;
  g.add(housing);
  // Subtle chrome brow accent line inside housing
  const innerTrim = makeBox(w * 0.86, h * 0.09, 0.03, chromeMat);
  innerTrim.position.set(0, -h * 0.34, 0.022);
  g.add(innerTrim);
  for (const ox of [-w * 0.22, w * 0.22]) {
    // Chrome reflector shroud ring
    const shroud = new THREE.Mesh(
      new THREE.TorusGeometry(h * 0.28, h * 0.055, 10, 22),
      reflectorBowlMat
    );
    shroud.position.set(ox, 0.01, 0.022);
    g.add(shroud);
    // Projector emitter bulb dome
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(h * 0.22, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
      headlightCoreMat
    );
    bulb.rotation.x = Math.PI / 2;
    bulb.position.set(ox, 0.01, 0.016);
    g.add(bulb);
  }
  // Curved clear glass outer lens cover
  const lens = makeRoundedBox(w * 0.96, h * 0.92, 0.028, 0.012, headlightLensMat);
  lens.position.set(0, 0, 0.05);
  g.add(lens);
  group.add(g);
}

/**
 * Add round chrome-bezel LED/halogen headlamp with recessed reflector bowl, optional halo DRL,
 * and curved clear glass lens cover (for rugged 4x4 & heritage classic).
 */
function addRoundHeadlamp(group, x, y, z, radius = 0.115, halo = false) {
  // Recessed dark outer bucket
  const bucket = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.02, radius * 0.88, 0.08, 32),
    lampHousingMat
  );
  bucket.rotation.x = Math.PI / 2;
  bucket.position.set(x, y, z - 0.032);
  // Inner polished chrome reflector bowl
  const bowl = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.88, 32), reflectorBowlMat);
  bowl.position.set(x, y, z - 0.008);
  const bezel = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.019, 14, 36), chromeMat);
  bezel.position.set(x, y, z);
  const core = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.42, 20, 12), headlightCoreMat);
  core.scale.set(1, 1, 0.45);
  core.position.set(x, y, z - 0.002);
  // Curved clear glass outer lens cover
  const lens = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 0.92, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.36),
    headlightLensMat
  );
  lens.rotation.x = Math.PI / 2;
  lens.position.set(x, y, z - 0.036);
  group.add(bucket, bowl, bezel, core, lens);
  if (halo) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.78, 0.012, 10, 36), drlWhiteMat);
    ring.position.set(x, y, z + 0.012);
    group.add(ring);
  }
}

/**
 * Add sculpted interior cabin depth visible through tinted side glass & windshield:
 * dark floor/console plinth, front bucket seats w/ headrests, rear bench seat w/ headrests,
 * dashboard cowl + instrument hump + center infotainment screen, RHD steering wheel rim,
 * and center interior rearview mirror.
 */
function addInteriorCabin(group, opts = {}) {
  const {
    width = 1.24,
    floorY = 0.66,
    dashZ = 0.54,
    dashY = 1.00,
    frontSeatZ = 0.02,
    rearSeatZ = -0.78,
    roofY = 1.48,
    mirrorZ = 0.42,
    seatRows = 2,
    rhd = true,
  } = opts;
  const ig = new THREE.Group();
  ig.name = 'car_interior';
  const span = Math.max(0.86, width - 0.24);
  const seatW = Math.min(0.44, span * 0.40);
  const seatX = span * 0.27;

  // Interior floor tub & center console tunnel
  const floorLen = Math.abs(dashZ - rearSeatZ) + 0.62;
  const floorCenterZ = (dashZ + rearSeatZ) * 0.5 - 0.02;
  const floor = makeBox(span, 0.08, floorLen, interiorDarkMat);
  floor.position.set(0, floorY, floorCenterZ);
  ig.add(floor);

  const console = makeRoundedBox(0.20, 0.22, Math.abs(dashZ - frontSeatZ) + 0.34, 0.04, interiorDarkMat);
  console.position.set(0, floorY + 0.14, (dashZ + frontSeatZ) * 0.5 - 0.04);
  ig.add(console);

  // Sculpted front bucket seats with bolsters & headrests
  for (const s of [-1, 1]) {
    const sx = s * seatX;
    const cushion = makeRoundedBox(seatW, 0.10, 0.42, 0.03, interiorSeatMat);
    cushion.position.set(sx, floorY + 0.11, frontSeatZ + 0.12);
    const back = makeRoundedBox(seatW * 0.94, 0.48, 0.11, 0.035, interiorSeatMat);
    back.position.set(sx, floorY + 0.36, frontSeatZ - 0.10);
    back.rotation.x = -0.18;
    const headrest = makeRoundedBox(seatW * 0.46, 0.16, 0.09, 0.03, interiorHeadrestMat);
    headrest.position.set(sx, floorY + 0.64, frontSeatZ - 0.15);
    headrest.rotation.x = -0.10;
    ig.add(cushion, back, headrest);
  }

  // Rear bench seat (and optional 3rd row for family SUV)
  const rearRowsZ = seatRows >= 3 ? [rearSeatZ, rearSeatZ - 0.62] : [rearSeatZ];
  for (const rz of rearRowsZ) {
    const rCush = makeRoundedBox(span * 0.94, 0.10, 0.40, 0.03, interiorSeatMat);
    rCush.position.set(0, floorY + 0.12, rz + 0.10);
    const rBack = makeRoundedBox(span * 0.92, 0.44, 0.11, 0.035, interiorSeatMat);
    rBack.position.set(0, floorY + 0.35, rz - 0.10);
    rBack.rotation.x = -0.14;
    ig.add(rCush, rBack);
    for (const hx of [-span * 0.30, span * 0.30]) {
      const hr = makeRoundedBox(0.18, 0.14, 0.08, 0.025, interiorHeadrestMat);
      hr.position.set(hx, floorY + 0.60, rz - 0.14);
      ig.add(hr);
    }
  }

  // Dashboard cowl + instrument binnacle + center infotainment screen
  const dash = makeRoundedBox(span, 0.22, 0.30, 0.05, interiorDarkMat);
  dash.position.set(0, dashY - 0.06, dashZ);
  const binnacle = makeRoundedBox(0.32, 0.09, 0.18, 0.025, interiorDarkMat);
  const driverX = rhd ? -seatX : seatX; // Right-hand drive in world +Z forward (-X is right!)
  binnacle.position.set(driverX, dashY + 0.05, dashZ - 0.02);
  const screen = makeBox(0.22, 0.12, 0.022, interiorScreenMat);
  screen.position.set(0, dashY + 0.04, dashZ - 0.14);
  ig.add(dash, binnacle, screen);

  // Steering column + steering wheel rim (torus) + center hub
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.20, 12), steeringRimMat);
  col.rotation.x = Math.PI / 2 - 0.32;
  col.position.set(driverX, dashY - 0.02, dashZ - 0.18);
  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.017, 12, 28), steeringRimMat);
  wheelRim.position.set(driverX, dashY + 0.02, dashZ - 0.26);
  wheelRim.rotation.x = -0.32;
  const wheelHub = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.03, 14), interiorDarkMat);
  wheelHub.rotation.x = Math.PI / 2 - 0.32;
  wheelHub.position.set(driverX, dashY + 0.02, dashZ - 0.26);
  ig.add(col, wheelRim, wheelHub);

  // Center interior rearview mirror mounted to upper windshield header
  const mirrorStalk = makeBox(0.016, 0.08, 0.018, mirrorBackMat);
  mirrorStalk.position.set(0, roofY - 0.10, mirrorZ);
  const mirrorBody = makeRoundedBox(0.17, 0.055, 0.032, 0.012, mirrorBackMat);
  mirrorBody.position.set(0, roofY - 0.15, mirrorZ - 0.01);
  ig.add(mirrorStalk, mirrorBody);

  group.add(ig);
  return ig;
}

/**
 * Add side window glass panel (slightly inset into body profile with crisp bevel).
 */
function addSideWindows(group, points, width, mat = glassMat) {
  const geo = extrudeSideProfile(points, width, 0.015, false, 4, 24);
  const mesh = new THREE.Mesh(geo, mat);
  group.add(mesh);
  return mesh;
}

/**
 * Add an angled windshield or rear glass pane matching exact upper/lower edge coordinates.
 */
function addSlopeGlass(group, width, zBottom, yBottom, zTop, yTop, mat = glassMat, thickness = 0.028) {
  const dz = zTop - zBottom;
  const dy = yTop - yBottom;
  const len = Math.hypot(dz, dy);
  const angle = Math.atan2(dy, dz); // angle from horizontal
  const mesh = makeBox(width, len, thickness, mat);
  mesh.position.set(0, (yBottom + yTop) * 0.5, (zBottom + zTop) * 0.5);
  // Box height runs along Y; tilt to lie along (dz, dy)
  mesh.rotation.x = Math.PI / 2 - angle;
  group.add(mesh);
  return mesh;
}

/**
 * Add roof rails (brushed silver or gloss black) + shark-fin antenna.
 */
function addRoofRailsAndAntenna(group, halfWidth, y, zFront, zRear, railMat = satinSilverMat, antennaMat = glossBlackMat) {
  const len = zFront - zRear;
  const zMid = (zFront + zRear) * 0.5;
  for (const s of [-1, 1]) {
    const rail = makeRoundedBox(0.042, 0.042, len, 0.012, railMat);
    rail.position.set(s * halfWidth, y + 0.045, zMid);
    group.add(rail);
    for (const pz of [zFront - 0.14, zMid, zRear + 0.14]) {
      const foot = makeBox(0.045, 0.045, 0.08, darkTrimMat);
      foot.position.set(s * halfWidth, y + 0.015, pz);
      group.add(foot);
    }
  }
  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.13, 4), antennaMat);
  fin.scale.set(0.65, 1, 1.8);
  fin.position.set(0, y + 0.055, zRear + 0.16);
  group.add(fin);
}

/**
 * Add sculpted twin chrome exhaust tips under rear bumper.
 */
function addExhaustTips(group, xOffset, y, z, dual = true) {
  const xs = dual ? [-xOffset, xOffset] : [xOffset];
  for (const x of xs) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.12, 14), chromeMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(x, y, z);
    const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.125, 12), seamMat);
    bore.rotation.x = Math.PI / 2;
    bore.position.set(x, y, z - 0.005);
    group.add(pipe, bore);
  }
}

/**
 * Create a root group mounted flush at y = 0 facing +Z.
 */
function createCarRoot(x, z, rotY, underW, underH, underL, underY = 0.28) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  // Dark underbody chassis pan so gaps under the car look solid & realistic
  const pan = makeBox(underW, underH, underL, innerLinerMat, false, true);
  pan.position.set(0, underY, 0);
  g.add(pan);
  return g;
}

// ===========================================================================
// 0. Compact EV Coupe-SUV (dual-tone floating roof, cyan EV DRL, connected rear LED)
// ===========================================================================
function buildCompactEVCoupeSUV(scene, x, z, rotY = 0, paintHex = null) {
  const color = paintHex ?? 0x1a78b8;
  const paint = makeClearcoatPaint(color);
  const g = createCarRoot(x, z, rotY, 1.56, 0.12, 3.68, 0.29);
  const W = 1.84;

  // Lower sculpted body shell (exact Y & Z coordinates)
  const lowerGeo = extrudeSideProfile([
    [-1.92, 0.34], [1.94, 0.34], [2.01, 0.56], [1.92, 0.90],
    [1.12, 1.00], [-1.72, 1.12], [-1.96, 0.86],
  ], W, 0.09, true);
  const lower = new THREE.Mesh(lowerGeo, paint);
  lower.castShadow = true;
  lower.receiveShadow = true;
  g.add(lower);

  // Upper coupe-SUV greenhouse (smooth sloping fastback roofline with recessed window cutout)
  const evWinPts = [
    [-1.34, 1.12], [0.96, 1.05], [0.42, 1.44], [-0.88, 1.47], [-1.28, 1.26],
  ];
  const cabinGeo = extrudeSideProfile([
    [-1.56, 1.04], [1.08, 0.98], [0.46, 1.50], [-0.94, 1.54], [-1.48, 1.24],
  ], 1.54, 0.08, true, 8, 30, evWinPts);
  const cabin = new THREE.Mesh(cabinGeo, glossBlackMat);
  cabin.castShadow = true;
  g.add(cabin);

  // Interior cabin depth visible through tinted glass
  addInteriorCabin(g, {
    width: 1.32,
    floorY: 0.68,
    dashZ: 0.62,
    dashY: 1.02,
    frontSeatZ: 0.14,
    rearSeatZ: -0.68,
    roofY: 1.50,
    mirrorZ: 0.44,
  });

  // Floating gloss-black roof cap + spoiler lip
  const roof = makeRoundedBox(1.48, 0.065, 1.62, 0.025, glossBlackMat, true);
  roof.position.set(0, 1.57, -0.30);
  const spoiler = makeRoundedBox(1.38, 0.055, 0.24, 0.018, glossBlackMat, true);
  spoiler.position.set(0, 1.54, -1.24);
  spoiler.rotation.x = 0.22;
  g.add(roof, spoiler);

  // Side tinted window glass + gloss-black B/C pillars
  addSideWindows(g, evWinPts, 1.545, glassMat);
  for (const s of [-1, 1]) {
    const bPillar = makeBox(0.03, 0.39, 0.09, glossBlackMat);
    bPillar.position.set(s * 0.778, 1.27, -0.05);
    const cPillar = makeBox(0.03, 0.36, 0.14, glossBlackMat);
    cPillar.position.set(s * 0.778, 1.29, -0.92);
    cPillar.rotation.x = -0.35;
    // Lower cyan EV side cladding accent
    const sideClad = makeBox(0.04, 0.14, 1.72, darkTrimMat);
    sideClad.position.set(s * (W * 0.49), 0.38, 0.0);
    const evStripe = makeBox(0.048, 0.03, 1.48, cyanAccentMat);
    evStripe.position.set(s * (W * 0.492), 0.42, 0.0);
    g.add(bPillar, cPillar, sideClad, evStripe);
  }

  // Windshield & sloping rear coupe glass
  addSlopeGlass(g, 1.38, 1.04, 1.02, 0.44, 1.50, glassMat);
  addSlopeGlass(g, 1.28, -1.62, 1.08, -1.04, 1.50, glassMat);
  addWipers(g, 1.04, 1.02, 0.9, 0.50);

  // Hood sculpted creases
  for (const ox of [-0.46, 0.46]) {
    const crease = makeRoundedBox(0.07, 0.028, 0.78, 0.012, paint);
    crease.position.set(ox, 0.97, 1.45);
    crease.rotation.x = 0.08;
    g.add(crease);
  }

  // Closed aero EV front fascia + cyan full-width DRL stripe
  const drlBar = makeBox(1.56, 0.034, 0.05, drlCyanMat);
  drlBar.position.set(0, 0.87, 1.98);
  const noseAccent = makeBox(1.36, 0.028, 0.04, cyanAccentMat);
  noseAccent.position.set(0, 0.74, 2.02);
  g.add(drlBar, noseAccent);

  // Split lower projector headlamps + lower intake
  addProjectorHeadlamp(g, -0.66, 0.68, 1.95, 0.30, 0.14, -0.18);
  addProjectorHeadlamp(g, 0.66, 0.68, 1.95, 0.30, 0.14, 0.18);
  const intake = makeRoundedBox(1.06, 0.18, 0.08, 0.03, grilleMat);
  intake.position.set(0, 0.44, 1.99);
  const fSkid = makeRoundedBox(1.12, 0.07, 0.08, 0.02, satinSilverMat);
  fSkid.position.set(0, 0.30, 1.99);
  g.add(intake, fSkid);

  // Connected rear LED lightbar + diffuser
  const rearBar = makeBox(1.56, 0.048, 0.05, taillightRedMat);
  rearBar.position.set(0, 0.98, -1.94);
  for (const s of [-1, 1]) {
    const tailEnd = makeRoundedBox(0.28, 0.14, 0.08, 0.025, taillightRedMat);
    tailEnd.position.set(s * 0.68, 0.96, -1.92);
    g.add(tailEnd);
  }
  const rearDiff = makeRoundedBox(1.42, 0.15, 0.09, 0.03, darkTrimMat);
  rearDiff.position.set(0, 0.38, -1.93);
  const rSkid = makeRoundedBox(1.16, 0.06, 0.09, 0.02, satinSilverMat);
  rSkid.position.set(0, 0.31, -1.94);
  g.add(rearDiff, rSkid);

  addWingMirrors(g, W * 0.46, 1.03, 0.72, glossBlackMat);
  addDoorSeamsAndHandles(g, W * 0.498, [0.76, -0.10, -0.96], 0.45, 1.0, 0.88, [0.22, -0.64], paint);
  addRoofRailsAndAntenna(g, 0.56, 1.59, 0.36, -1.06, satinSilverMat, glossBlackMat);
  addPlates(g, 'DL04EV2091', true, 2.02, 0.54, -1.96, 0.66, -0.1);

  const wheels = addWheelsAndArches(g, 1.24, -1.24, 0.80, 0.34, 0.22, {
    style: 'turbine_ev',
    isEV: true,
    archMat: darkTrimMat,
    archThickness: 0.055,
  });

  if (scene) scene.add(g);
  return { group: g, wheels, kind: 'ev_coupe_suv' };
}

// ===========================================================================
// 1. Rounded Urban Microcar (tall curved egg silhouette, short nose, cute headlamps)
// ===========================================================================
function buildUrbanMicrocar(scene, x, z, rotY = 0, paintHex = null) {
  const color = paintHex ?? 0xf2b705;
  const paint = makeClearcoatPaint(color);
  const g = createCarRoot(x, z, rotY, 1.32, 0.1, 2.74, 0.25);
  const W = 1.56;

  // Smooth egg-like curved profile with recessed window cutout
  const microWinPts = [
    [-1.12, 1.00], [0.90, 0.96], [0.28, 1.46], [-0.82, 1.48], [-1.18, 1.22],
  ];
  const bodyGeo = extrudeSideProfile([
    [-1.44, 0.30], [1.46, 0.30], [1.56, 0.52], [1.44, 0.88],
    [0.92, 1.12], [0.24, 1.58], [-0.88, 1.60], [-1.38, 1.22], [-1.52, 0.72],
  ], W, 0.11, true, 8, 32, microWinPts);
  const body = new THREE.Mesh(bodyGeo, paint);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Interior cabin depth visible through tinted glass
  addInteriorCabin(g, {
    width: 1.18,
    floorY: 0.62,
    dashZ: 0.64,
    dashY: 1.02,
    frontSeatZ: 0.12,
    rearSeatZ: -0.62,
    roofY: 1.54,
    mirrorZ: 0.44,
  });

  // Cute large upright side windows + dark B-pillar
  addSideWindows(g, microWinPts, 1.54, glassMat);
  for (const s of [-1, 1]) {
    const bPillar = makeBox(0.03, 0.50, 0.08, darkTrimMat);
    bPillar.position.set(s * 0.692, 1.24, -0.10);
    g.add(bPillar);
  }

  // Steep tall windshield + compact rear glass
  addSlopeGlass(g, 1.26, 1.24, 0.98, 0.32, 1.54, glassMat);
  addSlopeGlass(g, 1.14, -1.44, 0.98, -0.96, 1.52, glassMat);
  // Single sweeping urban wiper
  addWipers(g, 1.02, 1.22, 0.88, 0.56);

  // Cute oversized rounded headlamps with bright DRL rings
  for (const s of [-1, 1]) {
    const pod = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), lampHousingMat);
    pod.scale.set(1.15, 0.88, 0.45);
    pod.position.set(s * 0.50, 0.76, 1.50);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.105, 18), headlightCoreMat);
    lens.position.set(s * 0.50, 0.76, 1.555);
    const drlRing = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.012, 8, 20), drlWhiteMat);
    drlRing.position.set(s * 0.50, 0.76, 1.552);
    g.add(pod, lens, drlRing);
  }

  // Cheerful smiley lower intake
  const smiley = makeRoundedBox(0.86, 0.16, 0.06, 0.06, grilleMat);
  smiley.position.set(0, 0.42, 1.54);
  const fBumperTrim = makeRoundedBox(1.24, 0.06, 0.06, 0.025, darkTrimMat);
  fBumperTrim.position.set(0, 0.56, 1.53);
  g.add(smiley, fBumperTrim);

  // Cute vertical rear taillights
  for (const s of [-1, 1]) {
    const tail = makeRoundedBox(0.16, 0.34, 0.07, 0.05, taillightRedMat);
    tail.position.set(s * 0.60, 0.90, -1.44);
    const rev = makeBox(0.08, 0.08, 0.075, reverseLightMat);
    rev.position.set(s * 0.60, 0.80, -1.445);
    g.add(tail, rev);
  }
  const rBumper = makeRoundedBox(1.36, 0.13, 0.08, 0.04, darkTrimMat);
  rBumper.position.set(0, 0.36, -1.47);
  g.add(rBumper);

  // Small stubby roof antenna
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.24, 8), darkTrimMat);
  ant.position.set(0, 1.69, 0.24);
  ant.rotation.x = -0.35;
  g.add(ant);

  addWingMirrors(g, W * 0.44, 0.98, 0.84, paint);
  addDoorSeamsAndHandles(g, W * 0.495, [0.80, -0.10, -0.96], 0.42, 0.96, 0.84, [0.16, -0.68], darkTrimMat);
  addPlates(g, 'MH02CK1842', false, 1.56, 0.54, -1.49, 0.62, -0.05);

  const wheels = addWheelsAndArches(g, 1.05, -1.05, 0.68, 0.28, 0.17, {
    style: 'compact4',
    archMat: darkTrimMat,
    archThickness: 0.04,
    archFlare: 0.03,
  });

  if (scene) scene.add(g);
  return { group: g, wheels, kind: 'urban_microcar' };
}

// ===========================================================================
// 2. Utility Sliding-Door Micro-Van (tall boxy glasshouse, sliding door seam, double rear doors)
// ===========================================================================
function buildUtilityMicroVan(scene, x, z, rotY = 0, paintHex = null) {
  const color = paintHex ?? 0xe4e9ef;
  const paint = makeClearcoatPaint(color);
  const g = createCarRoot(x, z, rotY, 1.38, 0.12, 3.36, 0.27);
  const W = 1.64;

  // Cab-over tall rounded utility van silhouette with recessed glasshouse cutout
  const vanWinPts = [
    [-1.56, 1.06], [1.46, 1.06], [1.26, 1.66], [-1.52, 1.66],
  ];
  const bodyGeo = extrudeSideProfile([
    [-1.78, 0.30], [1.78, 0.30], [1.86, 0.52], [1.80, 0.96],
    [1.46, 1.68], [1.14, 1.80], [-1.62, 1.80], [-1.80, 1.58], [-1.84, 0.68],
  ], W, 0.075, true, 8, 30, vanWinPts);
  const body = new THREE.Mesh(bodyGeo, paint);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Interior cabin depth visible through tall glasshouse
  addInteriorCabin(g, {
    width: 1.32,
    floorY: 0.72,
    dashZ: 1.18,
    dashY: 1.14,
    frontSeatZ: 0.66,
    rearSeatZ: -0.34,
    roofY: 1.72,
    mirrorZ: 1.18,
    seatRows: 3,
  });

  // Subtle decorative horizontal belt stripe
  for (const s of [-1, 1]) {
    const stripe = makeBox(0.02, 0.045, 3.24, darkTrimMat);
    stripe.position.set(s * (W * 0.5), 0.78, -0.02);
    // Sliding door horizontal track rail seam!
    const track = makeBox(0.022, 0.032, 1.18, seamMat);
    track.position.set(s * (W * 0.502), 1.00, -0.96);
    g.add(stripe, track);
  }

  // Expansive tall upright glasshouse
  addSideWindows(g, vanWinPts, W - 0.08, glassMat);
  for (const s of [-1, 1]) {
    for (const [pz, pw] of [[0.72, 0.08], [-0.26, 0.09], [-1.18, 0.08]]) {
      const p = makeBox(0.03, 0.64, pw, darkTrimMat);
      p.position.set(s * (W * 0.455), 1.36, pz);
      g.add(p);
    }
  }

  // Flat upright windshield & rear double-door split glass
  addSlopeGlass(g, 1.44, 1.72, 1.02, 1.34, 1.68, glassMat);
  const rearGlassL = makeBox(0.60, 0.54, 0.028, glassMat);
  rearGlassL.position.set(-0.34, 1.36, -1.78);
  const rearGlassR = makeBox(0.60, 0.54, 0.028, glassMat);
  rearGlassR.position.set(0.34, 1.36, -1.78);
  const rearSplitSeam = makeBox(0.022, 1.32, 0.035, seamMat);
  rearSplitSeam.position.set(0, 1.02, -1.79);
  g.add(rearGlassL, rearGlassR, rearSplitSeam);
  addWipers(g, 1.06, 1.71, 0.45, 0.52);

  // Front grille + crisp multi-element headlamps + utility bumper
  const grille = makeRoundedBox(1.06, 0.24, 0.06, 0.025, grilleMat);
  grille.position.set(0, 0.66, 1.82);
  const chromeBar = makeBox(1.02, 0.032, 0.065, chromeMat);
  chromeBar.position.set(0, 0.72, 1.825);
  const fBumper = makeRoundedBox(1.62, 0.19, 0.12, 0.035, darkTrimMat);
  fBumper.position.set(0, 0.40, 1.84);
  g.add(grille, chromeBar, fBumper);

  addProjectorHeadlamp(g, -0.58, 0.72, 1.80, 0.28, 0.17, -0.05);
  addProjectorHeadlamp(g, 0.58, 0.72, 1.80, 0.28, 0.17, 0.05);

  // Rear vertical double-door taillights & step bumper
  for (const s of [-1, 1]) {
    const tail = makeRoundedBox(0.14, 0.42, 0.07, 0.025, taillightRedMat);
    tail.position.set(s * 0.72, 0.80, -1.79);
    const rev = makeBox(0.10, 0.09, 0.075, reverseLightMat);
    rev.position.set(s * 0.72, 0.68, -1.795);
    const amb = makeBox(0.10, 0.08, 0.075, amberMat);
    amb.position.set(s * 0.72, 0.90, -1.795);
    g.add(tail, rev, amb);
  }
  const rHandle = makeBox(0.14, 0.04, 0.04, darkTrimMat);
  rHandle.position.set(0.12, 0.86, -1.80);
  const rBumper = makeRoundedBox(1.62, 0.16, 0.12, 0.03, darkTrimMat);
  rBumper.position.set(0, 0.36, -1.82);
  g.add(rHandle, rBumper);

  // Roof drip rails & compact whip antenna
  for (const s of [-1, 1]) {
    const drip = makeBox(0.03, 0.028, 2.74, chromeMat);
    drip.position.set(s * 0.73, 1.77, -0.20);
    g.add(drip);
  }

  addWingMirrors(g, W * 0.48, 1.12, 1.44, darkTrimMat);
  addDoorSeamsAndHandles(g, W * 0.498, [1.34, 0.56, -0.34, -1.24], 0.36, 1.04, 0.92, [0.76, -0.24], darkTrimMat);
  addPlates(g, 'UP16VV7034', false, 1.88, 0.42, -1.83, 0.62, 0);
  addExhaustTips(g, 0.46, 0.25, -1.78, false);

  const wheels = addWheelsAndArches(g, 1.18, -1.18, 0.72, 0.29, 0.18, {
    style: 'compact4',
    archMat: darkTrimMat,
    archThickness: 0.042,
    archFlare: 0.025,
  });

  if (scene) scene.add(g);
  return { group: g, wheels, kind: 'sliding_van' };
}

// ===========================================================================
// 3. Sleek Executive Sedan (fastback silhouette, long sculpted bonnet, sharp shoulder line)
// ===========================================================================
function buildExecutiveSedan(scene, x, z, rotY = 0, paintHex = null) {
  const color = paintHex ?? 0x8b1e2d;
  const paint = makeClearcoatPaint(color);
  const g = createCarRoot(x, z, rotY, 1.56, 0.11, 4.18, 0.26);
  const W = 1.80;

  // Low-slung sculpted executive fastback body
  const lowerGeo = extrudeSideProfile([
    [-2.20, 0.30], [2.22, 0.30], [2.28, 0.50], [2.16, 0.80],
    [1.10, 0.94], [-1.72, 0.98], [-2.18, 0.92], [-2.26, 0.58],
  ], W, 0.085, true, 8, 32);
  const lower = new THREE.Mesh(lowerGeo, paint);
  lower.castShadow = true;
  lower.receiveShadow = true;
  g.add(lower);

  // Fastback roofline greenhouse with recessed window cutout
  const sedanWinPts = [
    [-1.36, 1.00], [0.88, 0.96], [0.24, 1.37], [-0.82, 1.37], [-1.32, 1.08],
  ];
  const cabinGeo = extrudeSideProfile([
    [-1.72, 0.94], [1.02, 0.90], [0.28, 1.44], [-0.88, 1.43], [-1.66, 1.04],
  ], 1.50, 0.075, true, 8, 32, sedanWinPts);
  const cabin = new THREE.Mesh(cabinGeo, paint);
  cabin.castShadow = true;
  g.add(cabin);

  // Interior cabin depth visible through tinted glass
  addInteriorCabin(g, {
    width: 1.28,
    floorY: 0.62,
    dashZ: 0.54,
    dashY: 0.96,
    frontSeatZ: 0.02,
    rearSeatZ: -0.78,
    roofY: 1.40,
    mirrorZ: 0.32,
  });

  // Side tinted glass + chrome beltline trim + gloss-black B-pillar
  addSideWindows(g, sedanWinPts, 1.50, glassMat);
  for (const s of [-1, 1]) {
    const beltChrome = makeBox(0.02, 0.024, 2.26, chromeMat);
    beltChrome.position.set(s * 0.768, 0.98, -0.22);
    const bPillar = makeBox(0.028, 0.38, 0.09, glossBlackMat);
    bPillar.position.set(s * 0.764, 1.18, -0.14);
    // Sharp shoulder crease along doors
    const crease = makeBox(0.022, 0.026, 3.04, paint);
    crease.position.set(s * (W * 0.502), 0.82, -0.12);
    g.add(beltChrome, bPillar, crease);
  }

  // Raked windshield & sleek fastback rear glass
  addSlopeGlass(g, 1.36, 1.00, 0.94, 0.28, 1.42, glassMat);
  addSlopeGlass(g, 1.30, -1.72, 0.96, -0.92, 1.42, glassMat);
  addWipers(g, 0.96, 0.98, 1.02, 0.54);

  // Long sculpted bonnet creases
  for (const ox of [-0.48, 0.48]) {
    const ridge = makeRoundedBox(0.06, 0.024, 1.06, 0.012, paint);
    ridge.position.set(ox, 0.88, 1.56);
    ridge.rotation.x = 0.075;
    g.add(ridge);
  }

  // Wide executive chrome wing grille + honeycomb intake + LED DRL blades
  const grille = makeRoundedBox(1.12, 0.24, 0.07, 0.03, grilleMat);
  grille.position.set(0, 0.62, 2.22);
  const chromeWing = makeBox(1.56, 0.048, 0.065, chromeMat);
  chromeWing.position.set(0, 0.73, 2.20);
  const lowerIntake = makeRoundedBox(1.28, 0.14, 0.07, 0.025, grilleMat);
  lowerIntake.position.set(0, 0.37, 2.22);
  g.add(grille, chromeWing, lowerIntake);

  addProjectorHeadlamp(g, -0.66, 0.69, 2.16, 0.34, 0.11, -0.22);
  addProjectorHeadlamp(g, 0.66, 0.69, 2.16, 0.34, 0.11, 0.22);
  for (const s of [-1, 1]) {
    const drl = makeBox(0.32, 0.022, 0.02, drlWhiteMat);
    drl.position.set(s * 0.66, 0.74, 2.21);
    drl.rotation.y = -s * 0.22;
    g.add(drl);
  }

  // Connected sharp rear LED signature + boot lip spoiler + dual chrome exhaust
  const rearBar = makeBox(1.54, 0.04, 0.045, taillightRedMat);
  rearBar.position.set(0, 0.88, -2.20);
  for (const s of [-1, 1]) {
    const tail = makeRoundedBox(0.36, 0.11, 0.08, 0.02, taillightRedMat);
    tail.position.set(s * 0.64, 0.86, -2.18);
    g.add(tail);
  }
  const lip = makeRoundedBox(1.42, 0.035, 0.12, 0.01, paint);
  lip.position.set(0, 0.96, -2.16);
  const rDiff = makeRoundedBox(1.48, 0.12, 0.09, 0.025, darkTrimMat);
  rDiff.position.set(0, 0.34, -2.18);
  g.add(lip, rDiff);
  addExhaustTips(g, 0.56, 0.30, -2.20, true);

  // Shark-fin antenna
  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.12, 4), paint);
  fin.scale.set(0.6, 1, 1.8);
  fin.position.set(0, 1.49, -0.78);
  g.add(fin);

  addWingMirrors(g, W * 0.46, 0.96, 0.70, paint);
  addDoorSeamsAndHandles(g, W * 0.498, [0.78, -0.14, -1.04], 0.38, 0.92, 0.80, [0.22, -0.72], chromeMat);
  addPlates(g, 'KA01MX5508', false, 2.26, 0.48, -2.24, 0.64, -0.08);

  const wheels = addWheelsAndArches(g, 1.38, -1.36, 0.78, 0.33, 0.215, {
    style: 'twin5',
    archMat: paint,
    archThickness: 0.045,
    archFlare: 0.03,
  });

  if (scene) scene.add(g);
  return { group: g, wheels, kind: 'executive_sedan' };
}

// ===========================================================================
// 4. Sporty Tallboy Hatchback (compact hatch, floating C-pillar, roof spoiler)
// ===========================================================================
function buildSportyHatchback(scene, x, z, rotY = 0, paintHex = null) {
  const color = paintHex ?? 0xd93829;
  const paint = makeClearcoatPaint(color);
  const g = createCarRoot(x, z, rotY, 1.50, 0.11, 3.52, 0.27);
  const W = 1.76;

  // Athletic compact hatchback lower shell
  const lowerGeo = extrudeSideProfile([
    [-1.84, 0.31], [1.86, 0.31], [1.94, 0.54], [1.84, 0.86],
    [1.06, 0.96], [-1.62, 1.06], [-1.86, 0.78],
  ], W, 0.085, true, 8, 30);
  const lower = new THREE.Mesh(lowerGeo, paint);
  lower.castShadow = true;
  lower.receiveShadow = true;
  g.add(lower);

  // Sporty curved tallboy cabin with recessed window cutout
  const hatchWinPts = [
    [-1.36, 1.08], [0.90, 1.02], [0.38, 1.40], [-1.12, 1.42], [-1.38, 1.20],
  ];
  const cabinGeo = extrudeSideProfile([
    [-1.58, 1.00], [1.02, 0.94], [0.42, 1.46], [-1.18, 1.48], [-1.56, 1.18],
  ], 1.48, 0.075, true, 8, 30, hatchWinPts);
  const cabin = new THREE.Mesh(cabinGeo, paint);
  cabin.castShadow = true;
  g.add(cabin);

  // Interior cabin depth visible through tinted glass
  addInteriorCabin(g, {
    width: 1.24,
    floorY: 0.64,
    dashZ: 0.56,
    dashY: 1.00,
    frontSeatZ: 0.06,
    rearSeatZ: -0.76,
    roofY: 1.44,
    mirrorZ: 0.38,
  });

  // Gloss-black floating C-pillar & roof spoiler
  const spoiler = makeRoundedBox(1.36, 0.065, 0.28, 0.02, glossBlackMat, true);
  spoiler.position.set(0, 1.50, -1.32);
  spoiler.rotation.x = 0.18;
  g.add(spoiler);

  // Side tinted glass + floating gloss-black B & C pillars
  addSideWindows(g, hatchWinPts, 1.48, glassMat);
  for (const s of [-1, 1]) {
    const bPillar = makeBox(0.03, 0.39, 0.09, glossBlackMat);
    bPillar.position.set(s * 0.752, 1.22, -0.06);
    // Floating C-pillar blackout wrap!
    const cBlack = makeBox(0.036, 0.34, 0.30, glossBlackMat);
    cBlack.position.set(s * 0.748, 1.25, -1.26);
    // Sporty side skirt flare
    const skirt = makeBox(0.055, 0.09, 1.78, darkTrimMat);
    skirt.position.set(s * (W * 0.495), 0.34, 0.0);
    g.add(bPillar, cBlack, skirt);
  }

  addSlopeGlass(g, 1.32, 0.98, 0.98, 0.40, 1.46, glassMat);
  addSlopeGlass(g, 1.26, -1.62, 1.02, -1.20, 1.46, glassMat);
  addWipers(g, 1.00, 0.96, 0.92, 0.50);

  // Aggressive honeycomb shark-mouth grille & swept-back sharp LED lamps
  const grille = makeRoundedBox(1.16, 0.30, 0.08, 0.04, grilleMat);
  grille.position.set(0, 0.54, 1.88);
  const fLip = makeRoundedBox(1.52, 0.06, 0.1, 0.02, glossBlackMat);
  fLip.position.set(0, 0.32, 1.88);
  g.add(grille, fLip);

  addProjectorHeadlamp(g, -0.62, 0.78, 1.82, 0.32, 0.14, -0.26);
  addProjectorHeadlamp(g, 0.62, 0.78, 1.82, 0.32, 0.14, 0.26);
  for (const s of [-1, 1]) {
    const drl = makeBox(0.28, 0.024, 0.022, drlWhiteMat);
    drl.position.set(s * 0.62, 0.84, 1.88);
    drl.rotation.y = -s * 0.26;
    g.add(drl);
  }

  // Sporty C-shaped rear LED lamps + diffuser
  for (const s of [-1, 1]) {
    const tail = makeRoundedBox(0.26, 0.22, 0.08, 0.03, taillightRedMat);
    tail.position.set(s * 0.68, 0.92, -1.81);
    const rev = makeBox(0.10, 0.06, 0.085, reverseLightMat);
    rev.position.set(s * 0.66, 0.84, -1.815);
    g.add(tail, rev);
  }
  const rDiff = makeRoundedBox(1.38, 0.14, 0.09, 0.03, glossBlackMat);
  rDiff.position.set(0, 0.35, -1.82);
  g.add(rDiff);
  addExhaustTips(g, 0.48, 0.31, -1.84, true);

  // Stubby roof antenna
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.013, 0.22, 8), darkTrimMat);
  ant.position.set(0, 1.60, -0.96);
  ant.rotation.x = -0.35;
  g.add(ant);

  addWingMirrors(g, W * 0.46, 0.99, 0.68, glossBlackMat);
  addDoorSeamsAndHandles(g, W * 0.498, [0.72, -0.14, -1.00], 0.40, 0.95, 0.82, [0.16, -0.78], paint);
  addPlates(g, 'TN09SP3312', false, 1.92, 0.50, -1.85, 0.60, -0.06);

  const wheels = addWheelsAndArches(g, 1.24, -1.24, 0.77, 0.32, 0.21, {
    style: 'twin5',
    archMat: paint,
    archThickness: 0.048,
    archFlare: 0.04,
  });

  if (scene) scene.add(g);
  return { group: g, wheels, kind: 'sporty_hatch' };
}

// ===========================================================================
// 5. Rugged 4x4 Off-Road SUV (boxy flared fenders, round LED headlamps, vertical slats, rear spare wheel)
// ===========================================================================
function buildOffRoad4x4SUV(scene, x, z, rotY = 0, paintHex = null) {
  const color = paintHex ?? 0x2f4b38;
  const paint = makeClearcoatPaint(color);
  const g = createCarRoot(x, z, rotY, 1.56, 0.14, 3.66, 0.39);
  const W = 1.92;

  // Boxy upright off-road lower tub
  const lowerGeo = extrudeSideProfile([
    [-1.88, 0.42], [1.86, 0.42], [1.94, 0.58], [1.92, 1.12],
    [0.86, 1.14], [-1.86, 1.14], [-1.92, 0.88],
  ], 1.72, 0.075, false, 8, 28);
  const lower = new THREE.Mesh(lowerGeo, paint);
  lower.castShadow = true;
  lower.receiveShadow = true;
  g.add(lower);

  // Removable-style rugged matte-black hardtop cabin with recessed window cutout
  const suv4x4WinPts = [
    [-1.62, 1.22], [0.62, 1.22], [0.50, 1.72], [-1.58, 1.72],
  ];
  const cabinGeo = extrudeSideProfile([
    [-1.78, 1.10], [0.76, 1.10], [0.58, 1.82], [-1.72, 1.82],
  ], 1.64, 0.065, false, 8, 28, suv4x4WinPts);
  const cabin = new THREE.Mesh(cabinGeo, darkTrimMat);
  cabin.castShadow = true;
  g.add(cabin);

  // Interior cabin depth visible through tinted glass
  addInteriorCabin(g, {
    width: 1.38,
    floorY: 0.78,
    dashZ: 0.46,
    dashY: 1.20,
    frontSeatZ: -0.06,
    rearSeatZ: -0.94,
    roofY: 1.76,
    mirrorZ: 0.46,
  });

  // Flat sculpted hood + latches
  const hood = makeRoundedBox(1.48, 0.08, 1.06, 0.03, paint, true);
  hood.position.set(0, 1.16, 1.32);
  g.add(hood);
  for (const s of [-1, 1]) {
    const latch = makeBox(0.05, 0.08, 0.07, darkTrimMat);
    latch.position.set(s * 0.68, 1.11, 1.74);
    g.add(latch);
  }

  // Upright tinted side windows + flat windshield
  addSideWindows(g, suv4x4WinPts, 1.64, glassMat);
  for (const s of [-1, 1]) {
    const bPillar = makeBox(0.035, 0.54, 0.11, darkTrimMat);
    bPillar.position.set(s * 0.835, 1.47, -0.34);
    // Heavy-duty side rock rail step bar
    const step = makeRoundedBox(0.18, 0.07, 1.64, 0.02, darkTrimMat);
    step.position.set(s * 0.88, 0.42, -0.02);
    // Wide flared boxy matte-black fenders
    for (const fz of [1.26, -1.26]) {
      const flare = makeRoundedBox(0.24, 0.12, 0.96, 0.04, darkTrimMat, true);
      flare.position.set(s * 0.88, 0.92, fz);
      g.add(flare);
    }
    g.add(bPillar, step);
  }
  addSlopeGlass(g, 1.48, 0.78, 1.16, 0.60, 1.78, glassMat);
  const rearGlass = makeBox(1.36, 0.48, 0.03, glassMat);
  rearGlass.position.set(0, 1.48, -1.78);
  g.add(rearGlass);
  addWipers(g, 1.20, 0.80, 0.28, 0.48);

  // Classic 7-slot vertical front grille + iconic round halo LED headlamps
  const grillePanel = makeRoundedBox(1.16, 0.42, 0.08, 0.03, paint);
  grillePanel.position.set(0, 0.88, 1.92);
  g.add(grillePanel);
  for (let i = -3; i <= 3; i++) {
    const slot = makeBox(0.075, 0.29, 0.09, grilleMat);
    slot.position.set(i * 0.12, 0.88, 1.925);
    g.add(slot);
  }
  addRoundHeadlamp(g, -0.58, 0.90, 1.94, 0.115, true);
  addRoundHeadlamp(g, 0.58, 0.90, 1.94, 0.115, true);

  // Heavy-duty protruding off-road front & rear bash bumpers
  const fBumper = makeRoundedBox(1.94, 0.22, 0.24, 0.04, darkTrimMat, true);
  fBumper.position.set(0, 0.52, 1.98);
  const fBull = makeRoundedBox(1.18, 0.06, 0.06, 0.02, satinSilverMat);
  fBull.position.set(0, 0.64, 2.08);
  const rBumper = makeRoundedBox(1.92, 0.20, 0.20, 0.04, darkTrimMat, true);
  rBumper.position.set(0, 0.52, -1.94);
  g.add(fBumper, fBull, rBumper);

  // Boxy vertical LED taillights
  for (const s of [-1, 1]) {
    const tail = makeRoundedBox(0.18, 0.26, 0.08, 0.03, taillightRedMat);
    tail.position.set(s * 0.76, 0.88, -1.89);
    g.add(tail);
  }

  // Rear tailgate-mounted full-size spare wheel!
  const spare = buildAlloyWheel(0.39, 0.24, 'offroad5', false, true);
  spare.rotation.y = Math.PI / 2;
  spare.position.set(0, 1.06, -2.02);
  g.add(spare);

  // Whip off-road antenna on front fender
  const whip = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.011, 0.56, 8), darkTrimMat);
  whip.position.set(0.76, 1.40, 0.94);
  g.add(whip);

  addWingMirrors(g, 0.86, 1.24, 0.62, darkTrimMat);
  addDoorSeamsAndHandles(g, 0.862, [0.68, -0.58], 0.50, 1.12, 0.98, [-0.36], darkTrimMat);
  addPlates(g, 'HR26XT4044', false, 2.11, 0.52, -2.05, 0.52, 0);
  addExhaustTips(g, 0.58, 0.34, -1.92, false);

  const wheels = addWheelsAndArches(g, 1.26, -1.26, 0.82, 0.40, 0.26, {
    style: 'offroad5',
    chunky: true,
    archMat: darkTrimMat,
    archThickness: 0.065,
    archFlare: 0.06,
  });

  if (scene) scene.add(g);
  return { group: g, wheels, kind: 'offroad_4x4' };
}

// ===========================================================================
// 6. Grand 7-Seat Family SUV (muscular tall SUV, side step bars, panoramic glass roof, roof rails)
// ===========================================================================
function buildGrandFamilySUV(scene, x, z, rotY = 0, paintHex = null) {
  const color = paintHex ?? 0x2c3646;
  const paint = makeClearcoatPaint(color);
  const g = createCarRoot(x, z, rotY, 1.68, 0.13, 4.38, 0.35);
  const W = 1.98;

  // Muscular tall 3-row SUV body
  const lowerGeo = extrudeSideProfile([
    [-2.32, 0.38], [2.32, 0.38], [2.40, 0.66], [2.30, 1.08],
    [1.14, 1.16], [-2.16, 1.18], [-2.36, 0.86],
  ], W, 0.095, true, 8, 32);
  const lower = new THREE.Mesh(lowerGeo, paint);
  lower.castShadow = true;
  lower.receiveShadow = true;
  g.add(lower);

  // Expansive tall 3-row greenhouse with recessed window cutout
  const famWinPts = [
    [-1.94, 1.24], [0.96, 1.20], [0.50, 1.66], [-1.84, 1.68],
  ];
  const cabinGeo = extrudeSideProfile([
    [-2.14, 1.14], [1.08, 1.12], [0.56, 1.74], [-1.92, 1.76], [-2.14, 1.44],
  ], 1.72, 0.08, true, 8, 32, famWinPts);
  const cabin = new THREE.Mesh(cabinGeo, paint);
  cabin.castShadow = true;
  g.add(cabin);

  // Interior cabin depth (3 rows) visible through tinted glass
  addInteriorCabin(g, {
    width: 1.48,
    floorY: 0.78,
    dashZ: 0.72,
    dashY: 1.18,
    frontSeatZ: 0.22,
    rearSeatZ: -0.62,
    roofY: 1.70,
    mirrorZ: 0.50,
    seatRows: 3,
  });

  // Panoramic dark glass roof panel
  const pano = makeRoundedBox(1.42, 0.055, 2.08, 0.02, panoramicGlassMat);
  pano.position.set(0, 1.785, -0.58);
  g.add(pano);

  // Side tinted panoramic windows + chrome beltline + A/B/C/D pillars
  addSideWindows(g, famWinPts, 1.72, glassMat);
  for (const s of [-1, 1]) {
    const beltChrome = makeBox(0.024, 0.028, 2.94, chromeMat);
    beltChrome.position.set(s * 0.878, 1.20, -0.48);
    for (const pz of [0.06, -0.96]) {
      const p = makeBox(0.032, 0.48, 0.10, glossBlackMat);
      p.position.set(s * 0.875, 1.44, pz);
      g.add(p);
    }
    // Brushed aluminum side step bars
    const stepBar = makeRoundedBox(0.16, 0.065, 2.18, 0.02, satinSilverMat);
    stepBar.position.set(s * (W * 0.5 + 0.03), 0.36, -0.02);
    const stepGrip = makeBox(0.12, 0.015, 2.02, darkTrimMat);
    stepGrip.position.set(s * (W * 0.5 + 0.03), 0.395, -0.02);
    g.add(beltChrome, stepBar, stepGrip);
  }

  addSlopeGlass(g, 1.54, 1.06, 1.16, 0.52, 1.74, glassMat);
  addSlopeGlass(g, 1.48, -2.14, 1.18, -1.90, 1.72, glassMat);
  addWipers(g, 1.18, 1.04, 0.82, 0.58);

  // Muscular twin-crease bonnet
  for (const ox of [-0.52, 0.52]) {
    const crease = makeRoundedBox(0.08, 0.03, 1.02, 0.015, paint);
    crease.position.set(ox, 1.12, 1.68);
    crease.rotation.x = 0.06;
    g.add(crease);
  }

  // Commanding wide chrome-slat front grille + twin-tier LED lighting
  const grille = makeRoundedBox(1.18, 0.38, 0.08, 0.035, grilleMat);
  grille.position.set(0, 0.82, 2.34);
  g.add(grille);
  for (let i = 0; i < 4; i++) {
    const slat = makeBox(1.10, 0.028, 0.09, chromeMat);
    slat.position.set(0, 0.70 + i * 0.085, 2.345);
    g.add(slat);
  }
  // Upper DRL eyebrows + lower projector headlamps + silver skid plate
  for (const s of [-1, 1]) {
    const drl = makeBox(0.38, 0.04, 0.05, drlWhiteMat);
    drl.position.set(s * 0.72, 0.98, 2.30);
    drl.rotation.y = -s * 0.16;
    g.add(drl);
  }
  addProjectorHeadlamp(g, -0.72, 0.76, 2.30, 0.32, 0.16, -0.16);
  addProjectorHeadlamp(g, 0.72, 0.76, 2.30, 0.32, 0.16, 0.16);
  const fSkid = makeRoundedBox(1.36, 0.10, 0.10, 0.025, satinSilverMat);
  fSkid.position.set(0, 0.36, 2.35);
  g.add(fSkid);

  // Connected wide rear LED tail bar + silver skid plate + twin exhausts
  const rBar = makeBox(1.66, 0.045, 0.05, taillightRedMat);
  rBar.position.set(0, 1.06, -2.30);
  for (const s of [-1, 1]) {
    const tail = makeRoundedBox(0.34, 0.16, 0.08, 0.025, taillightRedMat);
    tail.position.set(s * 0.72, 1.04, -2.28);
    g.add(tail);
  }
  const rSkid = makeRoundedBox(1.42, 0.12, 0.10, 0.025, satinSilverMat);
  rSkid.position.set(0, 0.36, -2.30);
  g.add(rSkid);
  addExhaustTips(g, 0.62, 0.32, -2.32, true);

  addRoofRailsAndAntenna(g, 0.68, 1.78, 0.38, -1.78, satinSilverMat, glossBlackMat);
  addWingMirrors(g, W * 0.47, 1.22, 0.80, paint);
  addDoorSeamsAndHandles(g, W * 0.498, [0.90, -0.02, -0.98], 0.46, 1.14, 1.00, [0.34, -0.58], chromeMat);
  addPlates(g, 'GJ01SU7700', false, 2.39, 0.56, -2.33, 0.74, -0.06);

  const wheels = addWheelsAndArches(g, 1.44, -1.44, 0.86, 0.38, 0.245, {
    style: 'multi5',
    archMat: darkTrimMat,
    archThickness: 0.06,
    archFlare: 0.05,
  });

  if (scene) scene.add(g);
  return { group: g, wheels, kind: 'family_suv' };
}

// ===========================================================================
// 7. Heritage Rounded Classic Sedan (bulbous fenders/hood, round chrome headlamps, chrome bumpers)
// ===========================================================================
function buildHeritageClassicSedan(scene, x, z, rotY = 0, paintHex = null) {
  const color = paintHex ?? 0xefe9d8;
  const paint = makeClearcoatPaint(color);
  const g = createCarRoot(x, z, rotY, 1.46, 0.11, 3.88, 0.28);
  const W = 1.72;

  // Classic curved bulbous pontoon sedan profile
  const lowerGeo = extrudeSideProfile([
    [-2.06, 0.34], [2.06, 0.34], [2.14, 0.56], [2.06, 0.90],
    [1.62, 1.02], [0.84, 1.04], [-1.52, 1.00], [-2.02, 0.92], [-2.12, 0.62],
  ], 1.56, 0.12, true, 8, 32);
  const lower = new THREE.Mesh(lowerGeo, paint);
  lower.castShadow = true;
  lower.receiveShadow = true;
  g.add(lower);

  // Iconic bulbous rounded front & rear pontoon fenders
  for (const s of [-1, 1]) {
    const fFender = makeRoundedBox(0.32, 0.54, 1.38, 0.14, paint, true);
    fFender.position.set(s * 0.72, 0.68, 1.30);
    const rFender = makeRoundedBox(0.30, 0.52, 1.24, 0.14, paint, true);
    rFender.position.set(s * 0.72, 0.66, -1.32);
    // Chrome waist trim molding
    const waist = makeBox(0.025, 0.032, 3.68, chromeMat);
    waist.position.set(s * 0.80, 0.88, 0.0);
    g.add(fFender, rFender, waist);
  }

  // Classic tall domed curved roofline cabin with recessed window cutout
  const classicWinPts = [
    [-1.24, 1.04], [0.76, 1.04], [0.46, 1.48], [-0.88, 1.48], [-1.22, 1.22],
  ];
  const cabinGeo = extrudeSideProfile([
    [-1.44, 0.96], [0.92, 0.96], [0.54, 1.56], [-0.94, 1.58], [-1.42, 1.20],
  ], 1.44, 0.11, true, 8, 32, classicWinPts);
  const cabin = new THREE.Mesh(cabinGeo, paint);
  cabin.castShadow = true;
  g.add(cabin);

  // Interior cabin depth visible through tinted classic glass
  addInteriorCabin(g, {
    width: 1.22,
    floorY: 0.68,
    dashZ: 0.52,
    dashY: 1.04,
    frontSeatZ: 0.04,
    rearSeatZ: -0.74,
    roofY: 1.52,
    mirrorZ: 0.44,
  });

  // Rounded side glass + chrome window surround trim & B-pillar
  addSideWindows(g, classicWinPts, 1.44, glassMat);
  for (const s of [-1, 1]) {
    const bPillar = makeBox(0.03, 0.44, 0.075, chromeMat);
    bPillar.position.set(s * 0.742, 1.26, -0.10);
    g.add(bPillar);
  }
  addSlopeGlass(g, 1.24, 0.90, 1.02, 0.52, 1.52, glassMat);
  addSlopeGlass(g, 1.18, -1.46, 1.02, -1.00, 1.52, glassMat);
  addWipers(g, 1.04, 0.89, 0.75, 0.46);

  // High domed vintage bonnet ridge with chrome center spear
  const bonnetSpear = makeRoundedBox(0.045, 0.035, 1.06, 0.015, chromeMat);
  bonnetSpear.position.set(0, 1.06, 1.42);
  bonnetSpear.rotation.x = 0.08;
  g.add(bonnetSpear);

  // Ornate chrome classic grille with vertical teeth
  const grilleBezel = makeRoundedBox(0.92, 0.34, 0.09, 0.08, chromeMat);
  grilleBezel.position.set(0, 0.70, 2.08);
  const grilleBack = makeRoundedBox(0.82, 0.26, 0.085, 0.06, grilleMat);
  grilleBack.position.set(0, 0.70, 2.09);
  g.add(grilleBezel, grilleBack);
  for (let i = -3; i <= 3; i++) {
    const tooth = makeBox(0.022, 0.24, 0.095, chromeMat);
    tooth.position.set(i * 0.10, 0.70, 2.10);
    g.add(tooth);
  }

  // Protruding round chrome bezel headlights + amber turn bullets
  addRoundHeadlamp(g, -0.68, 0.76, 1.98, 0.125, false);
  addRoundHeadlamp(g, 0.68, 0.76, 1.98, 0.125, false);
  for (const s of [-1, 1]) {
    const pod = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), amberMat);
    pod.position.set(s * 0.68, 0.56, 2.02);
    g.add(pod);
  }

  // Thick sweeping chrome front & rear bumpers with vertical overriders
  const fBumper = makeRoundedBox(1.74, 0.13, 0.18, 0.05, chromeMat, true);
  fBumper.position.set(0, 0.42, 2.14);
  const rBumper = makeRoundedBox(1.72, 0.13, 0.18, 0.05, chromeMat, true);
  rBumper.position.set(0, 0.42, -2.12);
  g.add(fBumper, rBumper);
  for (const ox of [-0.46, 0.46]) {
    const fOver = makeRoundedBox(0.09, 0.22, 0.12, 0.03, chromeMat);
    fOver.position.set(ox, 0.46, 2.22);
    const rOver = makeRoundedBox(0.09, 0.22, 0.12, 0.03, chromeMat);
    rOver.position.set(ox, 0.46, -2.20);
    g.add(fOver, rOver);
  }

  // Classic tear-drop vertical chrome-bezel taillights
  for (const s of [-1, 1]) {
    const bezel = makeRoundedBox(0.14, 0.26, 0.10, 0.04, chromeMat);
    bezel.position.set(s * 0.68, 0.74, -1.98);
    const lens = makeRoundedBox(0.09, 0.20, 0.105, 0.03, taillightRedMat);
    lens.position.set(s * 0.68, 0.74, -1.99);
    g.add(bezel, lens);
  }

  addWingMirrors(g, 0.76, 1.04, 0.70, chromeMat);
  addDoorSeamsAndHandles(g, 0.79, [0.74, -0.10, -0.94], 0.44, 0.96, 0.84, [0.16, -0.68], chromeMat);
  addPlates(g, 'WB01HC1968', false, 2.24, 0.42, -2.22, 0.42, 0);
  addExhaustTips(g, 0.42, 0.27, -2.08, false);

  const wheels = addWheelsAndArches(g, 1.30, -1.32, 0.74, 0.33, 0.19, {
    style: 'classic_hubcap',
    includeArch: false, // sculpted pontoon fenders already frame the wheels!
  });

  if (scene) scene.add(g);
  return { group: g, wheels, kind: 'heritage_sedan' };
}

// ===========================================================================
// Public Exports
// ===========================================================================
export const CAR_BUILDERS = [
  buildCompactEVCoupeSUV,    // 0: Compact EV Coupe-SUV
  buildUrbanMicrocar,        // 1: Rounded Urban Microcar
  buildUtilityMicroVan,      // 2: Utility Sliding-Door Micro-Van
  buildExecutiveSedan,       // 3: Sleek Executive Sedan
  buildSportyHatchback,      // 4: Sporty Tallboy Hatchback
  buildOffRoad4x4SUV,        // 5: Rugged 4x4 Off-Road SUV
  buildGrandFamilySUV,       // 6: Grand 7-Seat Family SUV
  buildHeritageClassicSedan, // 7: Heritage Rounded Classic Sedan
];

export function createDetailedCarByType(scene, typeIndex, x, z, rotY = 0, paintHex = null) {
  const n = CAR_BUILDERS.length;
  const idx = ((Math.floor(typeIndex) % n) + n) % n;
  return CAR_BUILDERS[idx](scene, x, z, rotY, paintHex);
}
