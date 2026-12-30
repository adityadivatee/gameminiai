import * as THREE from 'three';

/**
 * High-poly sculpted unbranded Indian scooters & motorcycles (8 archetypes).
 * Zero real-world brand names or logos.
 *
 * Exports:
 *  - SCOOTER_BUILDERS: Array of 8 builder functions (indices 0..7)
 *  - createDetailedTwoWheeler(scene, typeIndex, x, z, rotY = 0, paintHex = null)
 *      -> { group, wheels, kind }  (kind: 'scooter' for 0..5, 'bike' for 6..7)
 *
 * All vehicles face +Z with wheels flush at y = 0.
 * Rider mount anchors match src/riders.js attachIndianRider(group, kind, seed):
 *  - 'scooter': seat top y ~ 0.83–0.85, deck y ~ 0.37–0.39, grips (±0.29, 1.12–1.14, 0.43)
 *  - 'bike':    seat top y ~ 0.82, tank center z ~ 0.24 (half-width <= 0.23), grips (±0.34, 1.08, 0.58)
 */

// ---------------------------------------------------------------------------
// Shared procedural textures (stitched leather & digital dash screen)
// ---------------------------------------------------------------------------

function makeStitchedSeatTexture(baseHex = '#3a241b', threadHex = '#b98d62') {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);
  // Subtle leather grain
  for (let i = 0; i < 650; i++) {
    const x = (i * 53) % 128;
    const y = (i * 97) % 128;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(x, y, 2, 2);
  }
  // Ribbed pleats
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 2;
  for (let y = 16; y < 128; y += 22) {
    ctx.beginPath();
    ctx.moveTo(14, y);
    ctx.lineTo(114, y);
    ctx.stroke();
  }
  // Side contrast stitching
  ctx.strokeStyle = threadHex;
  ctx.lineWidth = 1.6;
  ctx.setLineDash([4, 4]);
  for (const sx of [16, 112]) {
    ctx.beginPath();
    ctx.moveTo(sx, 6);
    ctx.lineTo(sx, 122);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeStitchedSeatBumpTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 128, 128);
  // Subtle leather pebble grain height
  for (let i = 0; i < 900; i++) {
    const x = (i * 53) % 128;
    const y = (i * 97) % 128;
    ctx.fillStyle = i % 2 === 0 ? '#989898' : '#686868';
    ctx.fillRect(x, y, 2, 2);
  }
  // Deep pleated grooves
  ctx.strokeStyle = '#242424';
  ctx.lineWidth = 3;
  for (let y = 16; y < 128; y += 22) {
    ctx.beginPath();
    ctx.moveTo(14, y);
    ctx.lineTo(114, y);
    ctx.stroke();
  }
  // Raised contrast stitch dots
  ctx.strokeStyle = '#e8e8e8';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 4]);
  for (const sx of [16, 112]) {
    ctx.beginPath();
    ctx.moveTo(sx, 6);
    ctx.lineTo(sx, 122);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

const seatBumpTex = makeStitchedSeatBumpTexture();

function makeDashScreenTexture(accent = '#38f2ff') {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#08111c';
  ctx.fillRect(0, 0, 128, 64);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.strokeRect(4, 4, 120, 56);
  // Speed arc + bars
  ctx.beginPath();
  ctx.arc(64, 44, 24, Math.PI, Math.PI * 1.82);
  ctx.stroke();
  ctx.fillStyle = '#e8fbff';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('48', 64, 42);
  ctx.fillStyle = '#4ef59f';
  ctx.fillRect(14, 14, 18, 6);
  ctx.fillStyle = '#ffb84d';
  ctx.fillRect(96, 14, 16, 6);
  ctx.fillStyle = accent;
  ctx.fillRect(28, 50, 72, 3);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------------------------------------------------------------------------
// Shared high-craft materials
// ---------------------------------------------------------------------------

const tyreMat = new THREE.MeshStandardMaterial({ name:'tyreMat', color: 0x17191e, roughness: 0.9, metalness: 0.05 });
const whiteWallMat = new THREE.MeshStandardMaterial({ color: 0xebe6d9, roughness: 0.65, metalness: 0.05 });
const rimAlloyMat = new THREE.MeshPhysicalMaterial({ color: 0xd8e0eb, roughness: 0.2, metalness: 0.92, clearcoat: 0.85 });
const rimDarkMat = new THREE.MeshPhysicalMaterial({ color: 0x22262e, roughness: 0.28, metalness: 0.82, clearcoat: 0.7 });
const chromeMat = new THREE.MeshPhysicalMaterial({ color: 0xf4f7fc, roughness: 0.1, metalness: 0.98, clearcoat: 1.0 });
const goldForkMat = new THREE.MeshPhysicalMaterial({ color: 0xd4a43b, roughness: 0.22, metalness: 0.92, clearcoat: 0.85 });
const brushedMetalMat = new THREE.MeshStandardMaterial({ color: 0x9aa4b2, roughness: 0.36, metalness: 0.84 });
const engineDarkMat = new THREE.MeshStandardMaterial({ color: 0x242830, roughness: 0.56, metalness: 0.58 });
const brakeDiscMat = new THREE.MeshStandardMaterial({ color: 0x767f8c, roughness: 0.34, metalness: 0.9, side: THREE.DoubleSide });
const caliperRedMat = new THREE.MeshPhysicalMaterial({ color: 0xc92a2a, roughness: 0.28, metalness: 0.45, clearcoat: 0.85 });
const caliperGoldMat = new THREE.MeshPhysicalMaterial({ name:'caliperGoldMat', color: 0xc9962a, roughness: 0.28, metalness: 0.6, clearcoat: 0.8 });
const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x1d2128, roughness: 0.68, metalness: 0.22 });
const rubberGripMat = new THREE.MeshStandardMaterial({ name:'rubberGripMat', color: 0x14161a, roughness: 0.92, metalness: 0.04 });
const rackSteelMat = new THREE.MeshStandardMaterial({ name:'rackSteelMat', color: 0x2d323a, roughness: 0.42, metalness: 0.72 });
const reflectorMat = new THREE.MeshBasicMaterial({ color: 0xf7b928 });
const safetyStripeMat = new THREE.MeshBasicMaterial({ color: 0xf5f8ff });

const seatBlackMat = new THREE.MeshPhysicalMaterial({
  map: makeStitchedSeatTexture('#1e2026', '#c83b36'),
  bumpMap: seatBumpTex,
  bumpScale: 0.014,
  roughness: 0.78,
  metalness: 0.06,
  sheen: 0.35,
  sheenRoughness: 0.65,
  sheenColor: new THREE.Color(0x525866),
});
const seatBrownMat = new THREE.MeshPhysicalMaterial({
  map: makeStitchedSeatTexture('#4d2f1e', '#d6aa72'),
  bumpMap: seatBumpTex,
  bumpScale: 0.015,
  roughness: 0.74,
  metalness: 0.05,
  sheen: 0.40,
  sheenRoughness: 0.58,
  sheenColor: new THREE.Color(0xa6744c),
});
const seatTanMat = new THREE.MeshPhysicalMaterial({
  map: makeStitchedSeatTexture('#845430', '#ebd0a4'),
  bumpMap: seatBumpTex,
  bumpScale: 0.015,
  roughness: 0.72,
  metalness: 0.04,
  sheen: 0.42,
  sheenRoughness: 0.55,
  sheenColor: new THREE.Color(0xd9a870),
});
const dashCyanMat = new THREE.MeshBasicMaterial({ map: makeDashScreenTexture('#38f2ff') });
const dashAmberMat = new THREE.MeshBasicMaterial({ map: makeDashScreenTexture('#ffb84d') });

const clearLensMat = new THREE.MeshPhysicalMaterial({
  color: 0xecf7ff,
  roughness: 0.03,
  metalness: 0.08,
  clearcoat: 1.0,
  clearcoatRoughness: 0.02,
  reflectivity: 1.0,
  transparent: true,
  opacity: 0.34,
  depthWrite: false,
});
const braidedCableMat = new THREE.MeshStandardMaterial({
  color: 0x5c6472,
  roughness: 0.38,
  metalness: 0.78,
});
const smokedGlassMat = new THREE.MeshPhysicalMaterial({ name:'smokedGlassMat',
  color: 0x101824,
  roughness: 0.08,
  metalness: 0.14,
  clearcoat: 1.0,
  clearcoatRoughness: 0.04,
  transparent: true,
  opacity: 0.62,
});
const mirrorGlassMat = new THREE.MeshPhysicalMaterial({ name:'mirrorGlassMat',
  color: 0xdce6f2,
  roughness: 0.04,
  metalness: 0.98,
  clearcoat: 1.0,
});
const ledWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf8fcff });
const ledWarmMat = new THREE.MeshBasicMaterial({ color: 0xfff3d1 });
const drlCyanMat = new THREE.MeshBasicMaterial({ color: 0x50f0ff });
const tailRedMat = new THREE.MeshBasicMaterial({ color: 0xff2636 });
const indicatorAmberMat = new THREE.MeshBasicMaterial({ color: 0xff9b1a });
const plateWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf0f2f6, roughness: 0.4, metalness: 0.12 });
const plateEvMat = new THREE.MeshStandardMaterial({ color: 0x1e9e5e, roughness: 0.36, metalness: 0.12 });

function makeClearcoatPaint(hex, roughness = 0.16, metalness = 0.62) {
  return new THREE.MeshPhysicalMaterial({
    color: hex,
    roughness,
    metalness,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    reflectivity: 1.0,
  });
}

function makeMattePaint(hex) {
  return new THREE.MeshPhysicalMaterial({
    color: hex,
    roughness: 0.44,
    metalness: 0.38,
    clearcoat: 0.35,
    clearcoatRoughness: 0.32,
  });
}

function markShadow(obj, cast = true, receive = true) {
  obj.castShadow = cast;
  obj.receiveShadow = receive;
  return obj;
}

// ---------------------------------------------------------------------------
// Sculpted Geometry Builders
// ---------------------------------------------------------------------------

/**
 * Extrude a smooth 2D side-profile shape defined with quadratic curves or points.
 * Profile X runs forward (+Z), Profile Y runs up (+Y), width spans X centered at 0.
 */
function extrudeSideProfile(drawFn, width, bevel = 0.04, bevelSegs = 6, curveSegs = 28) {
  const shape = new THREE.Shape();
  drawFn(shape);
  const depth = Math.max(0.01, width - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: Math.max(bevelSegs, 6),
    curveSegments: Math.max(curveSegs, 28),
  });
  // Translate only along Z to center width before rotating X -> +Z
  geo.translate(0, 0, -depth * 0.5);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Extrude a top-down or front-facing symmetrical shape centered around X = 0.
 */
function extrudeFrontShape(drawFn, depth, bevel = 0.025, bevelSegs = 5, curveSegs = 24) {
  const shape = new THREE.Shape();
  drawFn(shape);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, depth - bevel * 2),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: Math.max(bevelSegs, 5),
    curveSegments: Math.max(curveSegs, 24),
  });
  geo.translate(0, 0, -Math.max(0.01, depth - bevel * 2) * 0.5);
  geo.computeVertexNormals();
  return geo;
}

function makeTube(points, radius, mat, tubularSegs = 18, radialSegs = 10) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const geo = new THREE.TubeGeometry(curve, tubularSegs, radius, radialSegs, false);
  return markShadow(new THREE.Mesh(geo, mat));
}

function makeCurvedSeat(length, width, height, mat, stepRear = false, waistFactor = 0.82) {
  const shape = new THREE.Shape();
  const halfW = width * 0.5;
  const halfL = length * 0.5;
  // Planform contour in (X = width, Y = length)
  shape.moveTo(0, halfL);
  shape.bezierCurveTo(halfW * 0.58, halfL, halfW * waistFactor, halfL * 0.45, halfW * 0.92, 0);
  shape.bezierCurveTo(halfW, -halfL * 0.48, halfW * 0.82, -halfL * 0.96, 0, -halfL);
  shape.bezierCurveTo(-halfW * 0.82, -halfL * 0.96, -halfW, -halfL * 0.48, -halfW * 0.92, 0);
  shape.bezierCurveTo(-halfW * waistFactor, halfL * 0.45, -halfW * 0.58, halfL, 0, halfL);

  const bevel = Math.min(0.04, height * 0.36);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.02, height - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * 0.72,
    bevelSegments: 6,
    curveSegments: 28,
  });
  geo.rotateX(-Math.PI / 2); // X = width, Y = up, Z = -length
  geo.rotateY(Math.PI);      // flip cleanly (+Y shape -> +Z) without inverting winding normals

  if (stepRear) {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i);
      const y = pos.getY(i);
      if (z < -0.06 && y > 0) {
        const t = THREE.MathUtils.clamp((-z - 0.06) / (halfL * 0.55), 0, 1);
        pos.setY(i, y + t * t * (3 - 2 * t) * 0.065);
      }
    }
    geo.computeVertexNormals();
  }
  return markShadow(new THREE.Mesh(geo, mat));
}

function makeCurvedFender(radius, width, arcStart, arcLength, mat) {
  const halfW = width * 0.5;
  const rInner = radius;
  const rOuter = radius + 0.026;
  const geo = extrudeSideProfile((s) => {
    const segs = 28;
    for (let i = 0; i <= segs; i++) {
      const a = arcStart + (i / segs) * arcLength;
      const x = Math.cos(a) * rOuter;
      const y = Math.sin(a) * rOuter;
      if (i === 0) s.moveTo(x, y);
      else s.lineTo(x, y);
    }
    for (let i = segs; i >= 0; i--) {
      const a = arcStart + (i / segs) * arcLength;
      s.lineTo(Math.cos(a) * rInner, Math.sin(a) * rInner);
    }
    s.closePath();
  }, width, 0.012, 6, 28);
  // Subtle rounded side skirt bevel by widening center? already beveled nicely!
  return markShadow(new THREE.Mesh(geo, mat));
}

/**
 * High-detail two-wheeler wheel flush at y = 0 when positioned at y = radius.
 * Supports: 'alloy' (5-Y-spoke), 'sport' (angular split spoke), 'spoked' (wire cruiser),
 * plus optional white-wall trim and rugged tread lugs.
 */
function buildTwoWheelerWheel({
  radius = 0.22,
  width = 0.11,
  style = 'alloy',
  rimMat = rimAlloyMat,
  whiteWall = false,
  knobby = false,
  caliperMat = caliperRedMat,
  discSide = 1,
}) {
  const wg = new THREE.Group();
  const tubeR = width * 0.48;
  const majorR = radius - tubeR;

  // Rounded motorcycle/scooter tire torus (outermost radius = majorR + tubeR === radius!)
  const tyre = markShadow(new THREE.Mesh(new THREE.TorusGeometry(majorR, tubeR, 18, 36), tyreMat));
  tyre.rotation.y = Math.PI / 2;
  wg.add(tyre);

  if (knobby) {
    const treadCount = 16;
    const lugGeo = new THREE.BoxGeometry(width * 0.72, 0.016, 0.032);
    for (let i = 0; i < treadCount; i++) {
      const a = (i / treadCount) * Math.PI * 2;
      const lug = new THREE.Mesh(lugGeo, tyreMat);
      lug.position.set(0, Math.sin(a) * (radius - 0.004), Math.cos(a) * (radius - 0.004));
      lug.rotation.x = -a;
      wg.add(lug);
    }
  }

  if (whiteWall) {
    for (const s of [-1, 1]) {
      const ww = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.68, 0.022, 12, 36), whiteWallMat);
      ww.rotation.y = Math.PI / 2;
      ww.position.x = s * (width * 0.42);
      wg.add(ww);
    }
  }

  // Outer rim barrel
  const rimR = radius * 0.60;
  const rimBarrel = new THREE.Mesh(new THREE.TorusGeometry(rimR, width * 0.16, 14, 36), rimMat);
  rimBarrel.rotation.y = Math.PI / 2;
  wg.add(rimBarrel);

  // Center hub
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.18, radius * 0.18, width * 0.96, 24), style === 'spoked' ? chromeMat : rimMat);
  hub.rotation.z = Math.PI / 2;
  wg.add(hub);

  const axleCap = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.075, radius * 0.075, width + 0.055, 12), chromeMat);
  axleCap.rotation.z = Math.PI / 2;
  wg.add(axleCap);

  if (style === 'spoked') {
    const spokeCount = 20;
    const spokeLen = rimR - radius * 0.14;
    const spokeGeo = new THREE.CylinderGeometry(0.0036, 0.0036, spokeLen, 5);
    for (let i = 0; i < spokeCount; i++) {
      const a = (i / spokeCount) * Math.PI * 2;
      const side = i % 2 === 0 ? 1 : -1;
      const spoke = new THREE.Mesh(spokeGeo, chromeMat);
      const midR = radius * 0.14 + spokeLen * 0.5;
      spoke.position.set(side * width * 0.14, Math.sin(a) * midR, Math.cos(a) * midR);
      spoke.rotation.x = Math.PI / 2 - a;
      spoke.rotation.z = side * 0.22;
      wg.add(spoke);
    }
  } else if (style === 'sport') {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      for (const tilt of [-0.22, 0.22]) {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(width * 0.24, radius * 0.075, rimR * 0.88), rimMat);
        const sa = a + tilt * 0.55;
        spoke.position.set(0, Math.sin(sa) * (rimR * 0.54), Math.cos(sa) * (rimR * 0.54));
        spoke.rotation.x = -sa + tilt * 0.35;
        wg.add(spoke);
      }
    }
    // Sport rim lip accent ring
    for (const s of [-1, 1]) {
      const stripe = new THREE.Mesh(new THREE.TorusGeometry(rimR + 0.008, 0.006, 6, 26), caliperMat);
      stripe.rotation.y = Math.PI / 2;
      stripe.position.x = s * (width * 0.16);
      wg.add(stripe);
    }
  } else {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(width * 0.30, radius * 0.11, rimR * 0.90), rimMat);
      spoke.position.set(0, Math.sin(a) * (rimR * 0.52), Math.cos(a) * (rimR * 0.52));
      spoke.rotation.x = -a;
      wg.add(spoke);
    }
  }

  // Brake disc rotor + sculpted caliper (stationary feel kept crisp on side)
  const discR = radius * 0.44;
  const rotor = new THREE.Mesh(new THREE.RingGeometry(discR * 0.52, discR, 22), brakeDiscMat);
  rotor.rotation.y = Math.PI / 2;
  rotor.position.x = discSide * (width * 0.48);
  wg.add(rotor);

  const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.036, discR * 0.42, discR * 0.34), caliperMat);
  caliper.position.set(discSide * (width * 0.52), discR * 0.52, -discR * 0.42);
  caliper.rotation.x = 0.55;
  wg.add(caliper);

  return wg;
}

function addScooterMirror(parent, side, baseX, baseY, baseZ, style = 'round', stemMat = chromeMat) {
  const stalk = makeTube(
    [
      [side * baseX, baseY, baseZ],
      [side * (baseX + 0.06), baseY + 0.11, baseZ + 0.01],
      [side * (baseX + 0.14), baseY + 0.15, baseZ - 0.01],
    ],
    0.008,
    stemMat,
    10,
    7
  );
  parent.add(stalk);

  const head = new THREE.Group();
  head.position.set(side * (baseX + 0.16), baseY + 0.155, baseZ - 0.015);
  head.rotation.y = -side * 0.22;

  if (style === 'angular') {
    const housing = new THREE.Mesh(
      extrudeFrontShape((s) => {
        s.moveTo(-0.045, -0.022);
        s.lineTo(0.052, -0.016);
        s.lineTo(0.062, 0.024);
        s.lineTo(-0.025, 0.028);
        s.closePath();
      }, 0.028, 0.007, 2, 6),
      darkTrimMat
    );
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.088, 0.042), mirrorGlassMat);
    glass.position.set(0.008, 0.004, -0.015);
    glass.rotation.y = Math.PI;
    head.add(housing, glass);
  } else {
    const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.04, 0.026, 16), stemMat === chromeMat ? chromeMat : darkTrimMat);
    housing.rotation.x = Math.PI / 2;
    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.038, 16), mirrorGlassMat);
    glass.position.z = -0.014;
    glass.rotation.y = Math.PI;
    head.add(housing, glass);
  }
  parent.add(head);
}

function addHandlebarGrips(parent, halfWidth, y, z, mat = rubberGripMat, leverMat = chromeMat) {
  for (const s of [-1, 1]) {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.115, 18), mat);
    grip.rotation.z = Math.PI / 2;
    grip.position.set(s * halfWidth, y, z);
    const endCap = new THREE.Mesh(new THREE.SphereGeometry(0.021, 14, 12), chromeMat);
    endCap.scale.set(0.65, 1, 1);
    endCap.position.set(s * (halfWidth + 0.06), y, z);
    // Machined aluminum brake lever bracket + master cylinder + contoured blade
    const perch = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.028, 0.034), brushedMetalMat);
    perch.position.set(s * (halfWidth - 0.066), y, z + 0.012);
    const pivot = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.032, 12), chromeMat);
    pivot.position.set(s * (halfWidth - 0.056), y - 0.002, z + 0.026);
    const lever = makeTube(
      [
        [s * (halfWidth - 0.055), y - 0.005, z + 0.032],
        [s * (halfWidth + 0.005), y - 0.006, z + 0.058],
        [s * (halfWidth + 0.058), y - 0.006, z + 0.049],
      ],
      0.006,
      leverMat,
      12,
      8
    );
    const leverBall = new THREE.Mesh(new THREE.SphereGeometry(0.009, 10, 8), leverMat);
    leverBall.position.set(s * (halfWidth + 0.059), y - 0.006, z + 0.049);
    parent.add(grip, endCap, perch, pivot, lever, leverBall);
  }
}

function addPillionFootrests(parent, x = 0.245, y = 0.34, z = -0.34) {
  for (const s of [-1, 1]) {
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.042, 0.048), brushedMetalMat);
    bracket.position.set(s * (x - 0.02), y, z);
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.012, 0.085, 12), rubberGripMat);
    peg.rotation.z = Math.PI / 2;
    peg.position.set(s * (x + 0.03), y, z);
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.012, 12), chromeMat);
    tip.rotation.z = Math.PI / 2;
    tip.position.set(s * (x + 0.072), y, z);
    parent.add(bracket, peg, tip);
  }
}

function addLicensePlate(parent, x, y, z, rotX = 0, isEv = false) {
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.075, 0.014), isEv ? plateEvMat : plateWhiteMat);
  plate.position.set(x, y, z);
  plate.rotation.x = rotX;
  const border = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.084, 0.01), darkTrimMat);
  border.position.set(x, y, z - 0.002 * Math.sign(z || 1));
  border.rotation.x = rotX;
  parent.add(border, plate);
}

function addTelescopicForks(parent, spacing, topY, topZ, botY, botZ, upperMat = chromeMat, lowerMat = darkTrimMat, gaiters = false) {
  const dy = topY - botY;
  const dz = topZ - botZ;
  const len = Math.hypot(dy, dz);
  const angle = Math.atan2(dz, dy);
  for (const s of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(s * spacing, (topY + botY) * 0.5, (topZ + botZ) * 0.5);
    leg.rotation.x = angle;
    const upper = markShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, len * 0.56, 20), upperMat));
    upper.position.y = len * 0.22;
    const lower = markShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.026, len * 0.52, 20), lowerMat));
    lower.position.y = -len * 0.24;
    leg.add(upper, lower);
    if (gaiters) {
      for (let i = 0; i < 6; i++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.006, 10, 18), rubberGripMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = -0.02 + i * 0.026;
        leg.add(ring);
      }
    }
    parent.add(leg);
  }
  // Braided stainless hydraulic brake line curving from right fork crown down to caliper
  const cable = makeTube(
    [
      [spacing + 0.06, topY + 0.26, topZ - 0.02],
      [spacing + 0.09, topY + 0.08, topZ + 0.06],
      [spacing + 0.065, (topY + botY) * 0.52, (topZ + botZ) * 0.5 + 0.055],
      [spacing + 0.025, botY + 0.06, botZ - 0.03],
    ],
    0.0048,
    braidedCableMat,
    16,
    8
  );
  parent.add(cable);
}

function addScooterExhaust(parent, x = 0.19, y = 0.28, z = -0.34, angle = 0.18, shieldMat = chromeMat) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  grp.rotation.x = -angle;
  const can = markShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.056, 0.44, 14), engineDarkMat));
  can.rotation.x = Math.PI / 2;
  const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.044, 0.08, 12), brushedMetalMat);
  tip.rotation.x = Math.PI / 2;
  tip.position.z = -0.24;
  const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.059, 0.064, 0.30, 12, 1, true, -0.5, Math.PI * 0.9), shieldMat);
  shield.rotation.x = Math.PI / 2;
  shield.rotation.z = -Math.PI * 0.2;
  shield.position.set(0.008, 0.005, 0.02);
  grp.add(can, tip, shield);
  parent.add(grp);
}

function addRearShock(parent, x, y, z, tilt = 0.36, springMat = caliperRedMat) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  grp.rotation.x = tilt;
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.28, 8), chromeMat);
  grp.add(rod);
  for (let i = 0; i < 6; i++) {
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0055, 6, 12), springMat);
    coil.rotation.x = Math.PI / 2;
    coil.position.y = -0.08 + i * 0.032;
    grp.add(coil);
  }
  parent.add(grp);
}

function addDashScreen(parent, y, z, rotX, mat = dashCyanMat, w = 0.14, h = 0.065) {
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(w + 0.025, h + 0.022, 0.025), darkTrimMat);
  bezel.position.set(0, y, z);
  bezel.rotation.x = rotX;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  screen.position.set(0, y, z - 0.0135);
  screen.rotation.x = rotX;
  screen.rotation.y = Math.PI;
  parent.add(bezel, screen);
}

function addTwinIndicators(parent, spacing, y, z) {
  for (const s of [-1, 1]) {
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.045, 6), darkTrimMat);
    stalk.rotation.z = Math.PI / 2;
    stalk.position.set(s * (spacing - 0.02), y, z);
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), indicatorAmberMat);
    lens.scale.set(1.4, 0.72, 0.8);
    lens.position.set(s * spacing, y, z);
    parent.add(stalk, lens);
  }
}

// ---------------------------------------------------------------------------
// 0. MINIMALIST POD EV SCOOTER (smooth bulbous cowl, LED smile bar, EV plate)
// ---------------------------------------------------------------------------
function buildMinimalistPodEV(paintHex = 0x38b6b0) {
  const g = new THREE.Group();
  const paint = makeClearcoatPaint(paintHex, 0.13, 0.45);
  const accentTrim = makeClearcoatPaint(0x18212b, 0.22, 0.65);

  // Smooth bulbous pod front cowl + curved deck + rounded rear tub
  const tubGeo = extrudeSideProfile((s) => {
    s.moveTo(-0.74, 0.38);
    s.quadraticCurveTo(-0.80, 0.64, -0.58, 0.78);
    s.quadraticCurveTo(-0.18, 0.82, 0.12, 0.66);
    s.quadraticCurveTo(0.22, 0.46, 0.26, 0.38);
    s.lineTo(0.46, 0.38);
    s.quadraticCurveTo(0.68, 0.40, 0.71, 0.72);
    s.quadraticCurveTo(0.73, 0.94, 0.56, 1.00);
    s.quadraticCurveTo(0.42, 1.00, 0.36, 0.76);
    s.quadraticCurveTo(0.32, 0.40, 0.22, 0.34);
    s.lineTo(-0.34, 0.30);
    s.quadraticCurveTo(-0.62, 0.28, -0.74, 0.38);
  }, 0.46, 0.08, 5, 18);
  g.add(markShadow(new THREE.Mesh(tubGeo, paint)));

  // Smooth rounded pod floor deck (top y = 0.385)
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.52), accentTrim);
  deck.position.set(0, 0.355, 0.14);
  g.add(deck);

  // Contoured minimalist black seat (top y = 0.84)
  const seat = makeCurvedSeat(0.66, 0.34, 0.10, seatBlackMat, false, 0.86);
  seat.position.set(0, 0.745, -0.25);
  g.add(seat);

  // Sculpted bulbous front nose dome + wrap-around LED smile bar
  const noseDome = markShadow(new THREE.Mesh(new THREE.SphereGeometry(0.215, 18, 14), paint));
  noseDome.scale.set(1.06, 1.35, 0.76);
  noseDome.position.set(0, 0.74, 0.58);
  noseDome.rotation.x = -0.20;
  g.add(noseDome);

  const smileBar = makeTube(
    [
      [-0.175, 0.86, 0.65],
      [-0.10, 0.79, 0.735],
      [0, 0.77, 0.755],
      [0.10, 0.79, 0.735],
      [0.175, 0.86, 0.65],
    ],
    0.015,
    drlCyanMat,
    18,
    8
  );
  g.add(smileBar);

  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 18, 14), ledWhiteMat);
    eye.scale.set(1.1, 0.75, 0.6);
    eye.position.set(s * 0.075, 0.845, 0.715);
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.041, 18, 14), clearLensMat);
    lens.scale.set(1.12, 0.78, 0.55);
    lens.position.set(s * 0.075, 0.845, 0.722);
    g.add(eye, lens);
  }
  addPillionFootrests(g, 0.24, 0.36, -0.34);

  // Smooth curved pod handlebar cowl + digital dash
  const barPod = markShadow(new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), paint));
  barPod.scale.set(1.25, 0.38, 0.62);
  barPod.position.set(0, 1.13, 0.44);
  g.add(barPod);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.05, 0.28, 12), accentTrim);
  stem.position.set(0, 0.99, 0.44);
  stem.rotation.x = -0.14;
  g.add(stem);

  addDashScreen(g, 1.175, 0.38, -0.35, dashCyanMat, 0.14, 0.068);
  addHandlebarGrips(g, 0.29, 1.13, 0.43, rubberGripMat, brushedMetalMat);
  addScooterMirror(g, -1, 0.19, 1.16, 0.42, 'round', darkTrimMat);
  addScooterMirror(g, 1, 0.19, 1.16, 0.42, 'round', darkTrimMat);

  // Seamless wrap-around taillamp bar + sleek flush grab loop
  const tailBar = makeTube(
    [
      [-0.16, 0.68, -0.71],
      [-0.08, 0.70, -0.785],
      [0, 0.705, -0.798],
      [0.08, 0.70, -0.785],
      [0.16, 0.68, -0.71],
    ],
    0.014,
    tailRedMat,
    14,
    8
  );
  g.add(tailBar);

  const rearLoop = makeTube(
    [
      [-0.15, 0.75, -0.54],
      [-0.14, 0.80, -0.70],
      [0, 0.82, -0.74],
      [0.14, 0.80, -0.70],
      [0.15, 0.75, -0.54],
    ],
    0.014,
    accentTrim,
    14,
    8
  );
  g.add(rearLoop);

  // Sculpted front mudguard + single-sided fork shroud + green EV plates
  const fFender = makeCurvedFender(0.23, 0.14, Math.PI * 0.16, Math.PI * 0.66, paint);
  fFender.position.set(0, 0.21, 0.56);
  g.add(fFender);
  addTelescopicForks(g, 0.085, 0.68, 0.48, 0.21, 0.56, brushedMetalMat, accentTrim, false);

  addLicensePlate(g, 0, 0.61, 0.71, -0.20, true);
  addLicensePlate(g, 0, 0.54, -0.79, 0.22, true);

  const wF = buildTwoWheelerWheel({ radius: 0.21, width: 0.105, style: 'alloy', rimMat: rimDarkMat, caliperMat: caliperGoldMat });
  wF.position.set(0, 0.21, 0.56);
  const wR = buildTwoWheelerWheel({ radius: 0.21, width: 0.115, style: 'alloy', rimMat: rimDarkMat, caliperMat: caliperGoldMat });
  wR.position.set(0, 0.21, -0.52);
  g.add(wF, wR);

  return { group: g, wheels: [wF, wR], kind: 'scooter' };
}

// ---------------------------------------------------------------------------
// 1. CLASSIC FAMILY STEP-THROUGH SCOOTER (rounded apron, wide seat, chrome grab rail)
// ---------------------------------------------------------------------------
function buildFamilyStepThrough(paintHex = 0x285f99) {
  const g = new THREE.Group();
  const paint = makeClearcoatPaint(paintHex, 0.16, 0.58);

  const bodyGeo = extrudeSideProfile((s) => {
    s.moveTo(-0.74, 0.36);
    s.quadraticCurveTo(-0.78, 0.68, -0.56, 0.76);
    s.lineTo(0.06, 0.74);
    s.quadraticCurveTo(0.20, 0.62, 0.24, 0.39);
    s.lineTo(0.46, 0.39);
    s.quadraticCurveTo(0.66, 0.42, 0.69, 0.78);
    s.quadraticCurveTo(0.70, 0.96, 0.52, 0.99);
    s.quadraticCurveTo(0.40, 0.96, 0.36, 0.70);
    s.lineTo(0.24, 0.32);
    s.lineTo(-0.34, 0.28);
    s.quadraticCurveTo(-0.62, 0.26, -0.74, 0.36);
  }, 0.47, 0.055, 4, 16);
  g.add(markShadow(new THREE.Mesh(bodyGeo, paint)));

  // Chrome garnish strip along front apron & sides
  const frontChrome = makeTube(
    [
      [-0.17, 0.58, 0.675],
      [-0.12, 0.80, 0.685],
      [0, 0.85, 0.69],
      [0.12, 0.80, 0.685],
      [0.17, 0.58, 0.675],
    ],
    0.011,
    chromeMat,
    14,
    8
  );
  g.add(frontChrome);

  for (const s of [-1, 1]) {
    const sideTrim = makeTube(
      [
        [s * 0.245, 0.68, -0.05],
        [s * 0.252, 0.66, -0.35],
        [s * 0.23, 0.56, -0.64],
      ],
      0.009,
      chromeMat,
      10,
      6
    );
    g.add(sideTrim);
  }

  // Flat ribbed step-through deck (top y = 0.39)
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.06, 0.52), darkTrimMat);
  deck.position.set(0, 0.36, 0.14);
  g.add(deck);
  for (let i = -3; i <= 3; i++) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.01, 0.40), rubberGripMat);
    rib.position.set(i * 0.05, 0.393, 0.14);
    g.add(rib);
  }

  // Wide comfortable stitched brown family seat (top y = 0.845)
  const seat = makeCurvedSeat(0.70, 0.37, 0.11, seatBrownMat, false, 0.88);
  seat.position.set(0, 0.74, -0.25);
  g.add(seat);

  // Iconic chrome rear grab rail
  const grabRail = makeTube(
    [
      [-0.17, 0.74, -0.45],
      [-0.19, 0.81, -0.62],
      [-0.11, 0.86, -0.78],
      [0, 0.87, -0.81],
      [0.11, 0.86, -0.78],
      [0.19, 0.81, -0.62],
      [0.17, 0.74, -0.45],
    ],
    0.015,
    chromeMat,
    18,
    9
  );
  g.add(grabRail);

  // Handlebar cowl with multi-element LED headlamp + chrome bezel + amber indicators
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.052, 0.30, 12), darkTrimMat);
  stem.position.set(0, 0.99, 0.44);
  stem.rotation.x = -0.14;
  g.add(stem);

  const cowl = markShadow(
    new THREE.Mesh(
      extrudeFrontShape((s) => {
        s.moveTo(-0.24, -0.04);
        s.quadraticCurveTo(-0.26, 0.06, -0.14, 0.095);
        s.lineTo(0.14, 0.095);
        s.quadraticCurveTo(0.26, 0.06, 0.24, -0.04);
        s.quadraticCurveTo(0, -0.09, -0.24, -0.04);
      }, 0.18, 0.03, 3, 12),
      paint
    )
  );
  cowl.position.set(0, 1.14, 0.45);
  g.add(cowl);

  const hlBezel = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.085, 0.04), chromeMat);
  hlBezel.position.set(0, 1.14, 0.54);
  const hlUpper = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.032, 0.02), ledWhiteMat);
  hlUpper.position.set(0, 1.158, 0.556);
  const hlLower = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.028, 0.02), ledWarmMat);
  hlLower.position.set(0, 1.122, 0.556);
  const hlGlass = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.078, 0.012), clearLensMat);
  hlGlass.position.set(0, 1.14, 0.568);
  g.add(hlBezel, hlUpper, hlLower, hlGlass);
  addPillionFootrests(g, 0.24, 0.36, -0.34);
  addTwinIndicators(g, 0.19, 1.135, 0.53);

  addDashScreen(g, 1.18, 0.39, -0.42, dashAmberMat, 0.135, 0.058);
  addHandlebarGrips(g, 0.29, 1.13, 0.43, rubberGripMat, chromeMat);
  addScooterMirror(g, -1, 0.19, 1.17, 0.43, 'round', chromeMat);
  addScooterMirror(g, 1, 0.19, 1.17, 0.43, 'round', chromeMat);

  // Sculpted front mudguard + forks + exhaust + rear taillight cluster
  const fFender = makeCurvedFender(0.225, 0.145, Math.PI * 0.14, Math.PI * 0.72, paint);
  fFender.position.set(0, 0.21, 0.57);
  g.add(fFender);
  addTelescopicForks(g, 0.088, 0.72, 0.48, 0.21, 0.57, chromeMat, brushedMetalMat, false);

  const tailCluster = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.085, 0.05), tailRedMat);
  tailCluster.position.set(0, 0.68, -0.75);
  g.add(tailCluster);
  addTwinIndicators(g, 0.14, 0.66, -0.74);

  addScooterExhaust(g, 0.20, 0.27, -0.34, 0.16, chromeMat);
  addLicensePlate(g, 0, 0.58, 0.70, -0.18, false);
  addLicensePlate(g, 0, 0.52, -0.76, 0.2, false);

  const wF = buildTwoWheelerWheel({ radius: 0.21, width: 0.105, style: 'alloy', rimMat: rimAlloyMat, caliperMat: caliperRedMat });
  wF.position.set(0, 0.21, 0.57);
  const wR = buildTwoWheelerWheel({ radius: 0.205, width: 0.11, style: 'alloy', rimMat: rimAlloyMat, caliperMat: caliperRedMat });
  wR.position.set(0, 0.205, -0.52);
  g.add(wF, wR);

  return { group: g, wheels: [wF, wR], kind: 'scooter' };
}

// ---------------------------------------------------------------------------
// 2. SPORTY ANGULAR MAXI-SCOOTER (split-LED beak, flyscreen, sculpted muffler)
// ---------------------------------------------------------------------------
function buildSportMaxiScooter(paintHex = 0xc82c28) {
  const g = new THREE.Group();
  const paint = makeClearcoatPaint(paintHex, 0.12, 0.68);
  const carbonMat = makeMattePaint(0x1a1d23);

  // Aggressive swept maxi-scooter silhouette with sharp rear tail & nose beak
  const bodyGeo = extrudeSideProfile((s) => {
    s.moveTo(-0.84, 0.72);
    s.lineTo(-0.56, 0.80);
    s.lineTo(-0.18, 0.74);
    s.lineTo(0.08, 0.54);
    s.lineTo(0.28, 0.54);
    s.lineTo(0.46, 0.44);
    s.lineTo(0.68, 0.62);
    s.lineTo(0.84, 0.86);
    s.lineTo(0.62, 1.06);
    s.lineTo(0.42, 0.98);
    s.lineTo(0.32, 0.64);
    s.lineTo(0.22, 0.34);
    s.lineTo(-0.28, 0.28);
    s.lineTo(-0.62, 0.44);
    s.closePath();
  }, 0.48, 0.032, 3, 12);
  g.add(markShadow(new THREE.Mesh(bodyGeo, paint)));

  // Raised center spine tunnel + side footboards (deck y ~ 0.38)
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.06, 0.52), carbonMat);
  deck.position.set(0, 0.35, 0.14);
  const spine = new THREE.Mesh(
    extrudeSideProfile((s) => {
      s.moveTo(-0.08, 0.38);
      s.lineTo(0.36, 0.38);
      s.lineTo(0.32, 0.55);
      s.lineTo(0.08, 0.54);
      s.closePath();
    }, 0.15, 0.02, 2, 8),
    carbonMat
  );
  g.add(deck, spine);

  // Sharp split-LED beak fairing eyes + DRL fangs
  for (const s of [-1, 1]) {
    const beakWing = markShadow(
      new THREE.Mesh(
        extrudeFrontShape((sh) => {
          sh.moveTo(0, 0);
          sh.lineTo(s * 0.14, 0.03);
          sh.lineTo(s * 0.16, 0.10);
          sh.lineTo(s * 0.02, 0.05);
          sh.closePath();
        }, 0.14, 0.015, 2, 6),
        carbonMat
      )
    );
    beakWing.position.set(s * 0.12, 0.80, 0.72);
    beakWing.rotation.x = 0.22;
    g.add(beakWing);

    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.032, 0.026), ledWhiteMat);
    eye.position.set(s * 0.125, 0.865, 0.795);
    eye.rotation.z = s * 0.28;
    const eyeGlass = new THREE.Mesh(new THREE.BoxGeometry(0.102, 0.038, 0.012), clearLensMat);
    eyeGlass.position.set(s * 0.125, 0.865, 0.812);
    eyeGlass.rotation.z = s * 0.28;
    const drl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.014, 0.02), drlCyanMat);
    drl.position.set(s * 0.13, 0.90, 0.785);
    drl.rotation.z = s * 0.34;
    g.add(eye, eyeGlass, drl);
  }
  addPillionFootrests(g, 0.24, 0.38, -0.34);

  // Tinted smoked flyscreen swept backward
  const screen = new THREE.Mesh(
    extrudeFrontShape((s) => {
      s.moveTo(-0.16, 0);
      s.quadraticCurveTo(-0.19, 0.16, -0.11, 0.28);
      s.quadraticCurveTo(0, 0.32, 0.11, 0.28);
      s.quadraticCurveTo(0.19, 0.16, 0.16, 0);
      s.closePath();
    }, 0.018, 0.005, 2, 10),
    smokedGlassMat
  );
  screen.position.set(0, 1.01, 0.62);
  screen.rotation.x = -0.58;
  g.add(screen);

  // Split-level stepped sport seat (rider top y = 0.84)
  const seat = makeCurvedSeat(0.74, 0.36, 0.11, seatBlackMat, true, 0.78);
  seat.position.set(0, 0.73, -0.28);
  g.add(seat);

  // Exposed sport handlebar risers + digital TFT dash + angular mirrors
  const riser = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.08), carbonMat);
  riser.position.set(0, 1.07, 0.44);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.56, 10), darkTrimMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 1.13, 0.43);
  g.add(riser, bar);
  addDashScreen(g, 1.18, 0.49, -0.45, dashCyanMat, 0.15, 0.072);
  addHandlebarGrips(g, 0.29, 1.13, 0.43, rubberGripMat, caliperRedMat);
  addScooterMirror(g, -1, 0.19, 1.14, 0.43, 'angular', darkTrimMat);
  addScooterMirror(g, 1, 0.19, 1.14, 0.43, 'angular', darkTrimMat);

  // Twin sharp LED rear blades & sporty split grab wings
  for (const s of [-1, 1]) {
    const tailBlade = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.036, 0.035), tailRedMat);
    tailBlade.position.set(s * 0.10, 0.76, -0.82);
    tailBlade.rotation.z = s * 0.24;
    const wing = makeTube(
      [
        [s * 0.17, 0.78, -0.50],
        [s * 0.18, 0.85, -0.70],
        [s * 0.11, 0.87, -0.80],
      ],
      0.013,
      carbonMat,
      10,
      7
    );
    g.add(tailBlade, wing);
  }

  // Angular front mudguard + upswept muffler + dual rear coil shocks
  const fFender = makeCurvedFender(0.245, 0.14, Math.PI * 0.18, Math.PI * 0.62, paint);
  fFender.position.set(0, 0.23, 0.60);
  g.add(fFender);
  addTelescopicForks(g, 0.09, 0.76, 0.48, 0.23, 0.60, goldForkMat, carbonMat, false);

  addScooterExhaust(g, 0.22, 0.34, -0.38, 0.34, brushedMetalMat);
  addRearShock(g, -0.15, 0.42, -0.48, 0.40, caliperRedMat);
  addRearShock(g, 0.15, 0.42, -0.48, 0.40, caliperRedMat);
  addLicensePlate(g, 0, 0.56, -0.84, 0.35, false);

  const wF = buildTwoWheelerWheel({ radius: 0.23, width: 0.115, style: 'sport', rimMat: rimDarkMat, caliperMat: caliperRedMat });
  wF.position.set(0, 0.23, 0.60);
  const wR = buildTwoWheelerWheel({ radius: 0.225, width: 0.135, style: 'sport', rimMat: rimDarkMat, caliperMat: caliperRedMat });
  wR.position.set(0, 0.225, -0.56);
  g.add(wF, wR);

  return { group: g, wheels: [wF, wR], kind: 'scooter' };
}

// ---------------------------------------------------------------------------
// 3. RETRO CLASSIC SCOOTER (swooping legshield, round chrome headlamp, white-walls)
// ---------------------------------------------------------------------------
function buildRetroClassicScooter(paintHex = 0x6db39c) {
  const g = new THREE.Group();
  const paint = makeClearcoatPaint(paintHex, 0.14, 0.38);

  // Swooping vintage legshield spine + rounded step-through
  const shieldGeo = extrudeSideProfile((s) => {
    s.moveTo(-0.34, 0.30);
    s.lineTo(0.28, 0.32);
    s.quadraticCurveTo(0.46, 0.34, 0.56, 0.52);
    s.quadraticCurveTo(0.68, 0.80, 0.60, 1.00);
    s.quadraticCurveTo(0.48, 1.02, 0.44, 0.78);
    s.quadraticCurveTo(0.36, 0.42, 0.22, 0.36);
    s.lineTo(-0.34, 0.34);
    s.closePath();
  }, 0.50, 0.055, 4, 16);
  g.add(markShadow(new THREE.Mesh(shieldGeo, paint)));

  // Chrome legshield edge beading
  const beading = makeTube(
    [
      [-0.24, 0.38, 0.46],
      [-0.25, 0.74, 0.58],
      [-0.14, 0.98, 0.55],
      [0, 1.02, 0.54],
      [0.14, 0.98, 0.55],
      [0.25, 0.74, 0.58],
      [0.24, 0.38, 0.46],
    ],
    0.012,
    chromeMat,
    22,
    8
  );
  g.add(beading);

  // Iconic bulbous curved rear cowls (pair of pear-shaped sculpted side blisters)
  const centerTail = markShadow(new THREE.Mesh(new THREE.SphereGeometry(0.26, 18, 14), paint));
  centerTail.scale.set(0.88, 0.85, 1.65);
  centerTail.position.set(0, 0.60, -0.36);
  g.add(centerTail);

  for (const s of [-1, 1]) {
    const cowl = markShadow(new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 14), paint));
    cowl.scale.set(0.58, 0.82, 1.62);
    cowl.position.set(s * 0.19, 0.58, -0.36);
    cowl.rotation.x = 0.10;
    g.add(cowl);

    const chromeFlash = makeTube(
      [
        [s * 0.30, 0.62, -0.14],
        [s * 0.315, 0.59, -0.38],
        [s * 0.25, 0.52, -0.62],
      ],
      0.011,
      chromeMat,
      12,
      8
    );
    g.add(chromeFlash);
  }

  // Flat deck with vintage rubber strips (top y = 0.385)
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.055, 0.52), paint);
  deck.position.set(0, 0.35, 0.14);
  g.add(deck);
  for (let i = -2; i <= 2; i++) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.012, 0.42), rubberGripMat);
    strip.position.set(i * 0.075, 0.382, 0.14);
    g.add(strip);
  }

  // Ribbed vintage tan leather seat (top y = 0.83)
  const seat = makeCurvedSeat(0.68, 0.35, 0.105, seatTanMat, false, 0.86);
  seat.position.set(0, 0.725, -0.25);
  g.add(seat);

  // Chrome handlebar stem + iconic round chrome headlamp nacelle
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.05, 0.32, 12), chromeMat);
  stem.position.set(0, 0.99, 0.44);
  stem.rotation.x = -0.12;
  g.add(stem);

  const pod = markShadow(new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 12), paint));
  pod.scale.set(1.4, 0.9, 1.0);
  pod.position.set(0, 1.135, 0.45);
  g.add(pod);

  const hlRing = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.014, 14, 34), chromeMat);
  hlRing.position.set(0, 1.135, 0.555);
  const hlLens = new THREE.Mesh(new THREE.SphereGeometry(0.084, 28, 18), ledWarmMat);
  hlLens.scale.set(1, 1, 0.38);
  hlLens.position.set(0, 1.135, 0.548);
  const hlCover = new THREE.Mesh(new THREE.SphereGeometry(0.086, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.52), clearLensMat);
  hlCover.rotation.x = Math.PI / 2;
  hlCover.scale.set(1, 1, 0.48);
  hlCover.position.set(0, 1.135, 0.552);
  g.add(hlRing, hlLens, hlCover);
  addPillionFootrests(g, 0.26, 0.36, -0.34);

  addHandlebarGrips(g, 0.29, 1.13, 0.43, seatTanMat, chromeMat);
  addScooterMirror(g, -1, 0.18, 1.16, 0.43, 'round', chromeMat);
  addScooterMirror(g, 1, 0.18, 1.16, 0.43, 'round', chromeMat);

  // Classic round front fender + chrome bumper hoop
  const fFender = makeCurvedFender(0.225, 0.155, Math.PI * 0.12, Math.PI * 0.78, paint);
  fFender.position.set(0, 0.21, 0.56);
  const fCrest = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.04, 0.14), chromeMat);
  fCrest.position.set(0, 0.46, 0.61);
  fCrest.rotation.x = 0.28;
  const fGuard = makeTube(
    [
      [-0.14, 0.26, 0.64],
      [-0.14, 0.36, 0.79],
      [0, 0.40, 0.83],
      [0.14, 0.36, 0.79],
      [0.14, 0.26, 0.64],
    ],
    0.011,
    chromeMat,
    14,
    8
  );
  g.add(fFender, fCrest, fGuard);
  addTelescopicForks(g, 0.082, 0.72, 0.48, 0.21, 0.56, chromeMat, chromeMat, false);

  // Chrome luggage rack + classic chrome-bezel round taillamp
  const tailHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.056, 0.07, 16), chromeMat);
  tailHousing.rotation.x = Math.PI / 2;
  tailHousing.position.set(0, 0.65, -0.77);
  const tailLens = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), tailRedMat);
  tailLens.scale.set(1, 1, 0.5);
  tailLens.position.set(0, 0.65, -0.805);
  g.add(tailHousing, tailLens);

  const rearRack = makeTube(
    [
      [-0.15, 0.75, -0.50],
      [-0.15, 0.80, -0.74],
      [0, 0.81, -0.78],
      [0.15, 0.80, -0.74],
      [0.15, 0.75, -0.50],
    ],
    0.012,
    chromeMat,
    14,
    8
  );
  g.add(rearRack);
  addScooterExhaust(g, 0.19, 0.24, -0.32, 0.08, chromeMat);
  addLicensePlate(g, 0, 0.50, -0.77, 0.16, false);

  // Signature white-wall retro wheels!
  const wF = buildTwoWheelerWheel({ radius: 0.21, width: 0.11, style: 'alloy', rimMat: chromeMat, whiteWall: true, caliperMat: caliperGoldMat });
  wF.position.set(0, 0.21, 0.56);
  const wR = buildTwoWheelerWheel({ radius: 0.21, width: 0.115, style: 'alloy', rimMat: chromeMat, whiteWall: true, caliperMat: caliperGoldMat });
  wR.position.set(0, 0.21, -0.52);
  g.add(wF, wR);

  return { group: g, wheels: [wF, wR], kind: 'scooter' };
}

// ---------------------------------------------------------------------------
// 4. UTILITY EV DELIVERY SCOOTER (steel rack, insulated delivery box, green EV plate)
// ---------------------------------------------------------------------------
function buildUtilityEVDelivery(paintHex = 0xd98a1c) {
  const g = new THREE.Group();
  const paint = makeClearcoatPaint(paintHex, 0.22, 0.35);
  const boxPaint = makeClearcoatPaint(paintHex, 0.26, 0.18);

  // Sturdy sculpted EV chassis & apron
  const bodyGeo = extrudeSideProfile((s) => {
    s.moveTo(-0.62, 0.36);
    s.quadraticCurveTo(-0.68, 0.68, -0.44, 0.74);
    s.lineTo(0.08, 0.72);
    s.quadraticCurveTo(0.20, 0.58, 0.24, 0.38);
    s.lineTo(0.46, 0.38);
    s.quadraticCurveTo(0.68, 0.44, 0.70, 0.76);
    s.quadraticCurveTo(0.66, 0.98, 0.52, 0.98);
    s.quadraticCurveTo(0.40, 0.96, 0.36, 0.70);
    s.lineTo(0.22, 0.34);
    s.lineTo(-0.34, 0.28);
    s.closePath();
  }, 0.48, 0.045, 3, 14);
  g.add(markShadow(new THREE.Mesh(bodyGeo, paint)));

  // Reinforced flat deck with side bumper bars (top y = 0.38)
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.06, 0.54), darkTrimMat);
  deck.position.set(0, 0.35, 0.14);
  g.add(deck);
  for (const s of [-1, 1]) {
    const rail = makeTube(
      [
        [s * 0.25, 0.34, -0.14],
        [s * 0.27, 0.35, 0.18],
        [s * 0.25, 0.40, 0.44],
      ],
      0.013,
      rackSteelMat,
      10,
      7
    );
    g.add(rail);
  }

  // Supportive solo rider seat (top y = 0.83) clearing rear cargo box
  const seat = makeCurvedSeat(0.48, 0.36, 0.105, seatBlackMat, false, 0.90);
  seat.position.set(0, 0.725, -0.14);
  g.add(seat);

  // Heavy-duty tubular steel rear rack welded behind rider seat
  for (const s of [-1, 1]) {
    g.add(
      makeTube(
        [
          [s * 0.19, 0.68, -0.32],
          [s * 0.22, 0.74, -0.44],
          [s * 0.22, 0.74, -0.84],
          [s * 0.19, 0.54, -0.68],
          [s * 0.17, 0.38, -0.48],
        ],
        0.015,
        rackSteelMat,
        14,
        8
      )
    );
  }
  const rackDeck = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.03, 0.48), rackSteelMat);
  rackDeck.position.set(0, 0.75, -0.64);
  g.add(rackDeck);

  // Sculpted rounded insulated delivery box (no logos/text!)
  const boxGeo = extrudeSideProfile((s) => {
    s.moveTo(-0.23, 0);
    s.lineTo(0.23, 0);
    s.quadraticCurveTo(0.26, 0.02, 0.26, 0.06);
    s.lineTo(0.24, 0.44);
    s.quadraticCurveTo(0.23, 0.49, 0.18, 0.49);
    s.lineTo(-0.18, 0.49);
    s.quadraticCurveTo(-0.23, 0.49, -0.24, 0.44);
    s.lineTo(-0.26, 0.06);
    s.quadraticCurveTo(-0.26, 0.02, -0.23, 0);
  }, 0.50, 0.03, 4, 12);
  const cargoBox = markShadow(new THREE.Mesh(boxGeo, boxPaint));
  cargoBox.position.set(0, 0.76, -0.66);
  g.add(cargoBox);

  // Lid seam band, safety reflective stripes, rear clasp & taillights
  const lidBand = new THREE.Mesh(new THREE.BoxGeometry(0.515, 0.026, 0.515), darkTrimMat);
  lidBand.position.set(0, 1.13, -0.66);
  const stripeBack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.015), safetyStripeMat);
  stripeBack.position.set(0, 0.94, -0.922);
  const latch = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.022), brushedMetalMat);
  latch.position.set(0, 1.07, -0.92);
  const reflectorBack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.028, 0.016), reflectorMat);
  reflectorBack.position.set(0, 0.85, -0.922);
  g.add(lidBand, stripeBack, latch, reflectorBack);

  for (const s of [-1, 1]) {
    const sideStripe = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.045, 0.36), safetyStripeMat);
    sideStripe.position.set(s * 0.256, 0.94, -0.66);
    g.add(sideStripe);
  }

  // Front LED bar + handlebar + green EV plates
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.05, 0.30, 10), rackSteelMat);
  stem.position.set(0, 0.99, 0.44);
  stem.rotation.x = -0.14;
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.56, 10), rackSteelMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 1.13, 0.43);
  g.add(stem, bar);

  const hlBar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.04), darkTrimMat);
  hlBar.position.set(0, 0.86, 0.69);
  const hlLed = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.032, 0.02), ledWhiteMat);
  hlLed.position.set(0, 0.86, 0.71);
  const hlClear = new THREE.Mesh(new THREE.BoxGeometry(0.225, 0.052, 0.012), clearLensMat);
  hlClear.position.set(0, 0.86, 0.72);
  const evDrl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.016, 0.02), drlCyanMat);
  evDrl.position.set(0, 0.91, 0.695);
  g.add(hlBar, hlLed, hlClear, evDrl);

  addDashScreen(g, 1.17, 0.47, -0.40, dashCyanMat, 0.135, 0.06);
  addHandlebarGrips(g, 0.29, 1.13, 0.43, rubberGripMat, brushedMetalMat);
  addScooterMirror(g, -1, 0.19, 1.16, 0.43, 'angular', rackSteelMat);
  addScooterMirror(g, 1, 0.19, 1.16, 0.43, 'angular', rackSteelMat);

  const fFender = makeCurvedFender(0.23, 0.14, Math.PI * 0.14, Math.PI * 0.70, darkTrimMat);
  fFender.position.set(0, 0.21, 0.57);
  g.add(fFender);
  addTelescopicForks(g, 0.088, 0.72, 0.48, 0.21, 0.57, brushedMetalMat, rackSteelMat, false);

  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.05, 0.04), tailRedMat);
  tailBar.position.set(0, 0.70, -0.84);
  g.add(tailBar);
  addLicensePlate(g, 0, 0.58, 0.71, -0.18, true);
  addLicensePlate(g, 0, 0.55, -0.84, 0.2, true);

  addRearShock(g, -0.16, 0.40, -0.48, 0.34, caliperGoldMat);
  addRearShock(g, 0.16, 0.40, -0.48, 0.34, caliperGoldMat);

  const wF = buildTwoWheelerWheel({ radius: 0.215, width: 0.11, style: 'alloy', rimMat: rimDarkMat, caliperMat: caliperGoldMat });
  wF.position.set(0, 0.215, 0.57);
  const wR = buildTwoWheelerWheel({ radius: 0.215, width: 0.125, style: 'alloy', rimMat: rimDarkMat, caliperMat: caliperGoldMat });
  wR.position.set(0, 0.215, -0.52);
  g.add(wF, wR);

  return { group: g, wheels: [wF, wR], kind: 'scooter' };
}

// ---------------------------------------------------------------------------
// 5. ADVENTURE COMMUTER SCOOTER (tall windscreen, knuckle guards, high fender, knobby tires)
// ---------------------------------------------------------------------------
function buildAdventureScooter(paintHex = 0x3e6648) {
  const g = new THREE.Group();
  const paint = makeMattePaint(paintHex);
  const armourMat = makeMattePaint(0x1f2428);

  const bodyGeo = extrudeSideProfile((s) => {
    s.moveTo(-0.80, 0.68);
    s.lineTo(-0.56, 0.80);
    s.lineTo(-0.16, 0.76);
    s.lineTo(0.10, 0.58);
    s.lineTo(0.30, 0.56);
    s.lineTo(0.46, 0.44);
    s.lineTo(0.70, 0.66);
    s.lineTo(0.84, 0.86);
    s.lineTo(0.64, 1.08);
    s.lineTo(0.42, 0.98);
    s.lineTo(0.34, 0.68);
    s.lineTo(0.22, 0.36);
    s.lineTo(-0.30, 0.32);
    s.lineTo(-0.62, 0.48);
    s.closePath();
  }, 0.48, 0.036, 3, 12);
  g.add(markShadow(new THREE.Mesh(bodyGeo, paint)));

  // Underbody skid plate + deck (top y = 0.39)
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.055, 0.50), armourMat);
  deck.position.set(0, 0.36, 0.14);
  const skid = new THREE.Mesh(
    extrudeSideProfile((s) => {
      s.moveTo(-0.26, 0.27);
      s.lineTo(0.30, 0.27);
      s.lineTo(0.48, 0.39);
      s.lineTo(0.42, 0.43);
      s.lineTo(0.26, 0.32);
      s.lineTo(-0.24, 0.32);
      s.closePath();
    }, 0.36, 0.015, 2, 6),
    brushedMetalMat
  );
  g.add(deck, skid);

  // Twin ADV LED headlights & rally beak
  for (const s of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.048, 0.04, 24), ledWhiteMat);
    hl.rotation.x = Math.PI / 2;
    hl.position.set(s * 0.095, 0.89, 0.785);
    const hlCover = new THREE.Mesh(new THREE.SphereGeometry(0.046, 20, 14), clearLensMat);
    hlCover.scale.set(1, 1, 0.45);
    hlCover.position.set(s * 0.095, 0.89, 0.806);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.018, 0.025), drlCyanMat);
    brow.position.set(s * 0.095, 0.945, 0.78);
    brow.rotation.z = s * 0.22;
    g.add(hl, hlCover, brow);
  }
  addPillionFootrests(g, 0.24, 0.38, -0.34);

  // Tall smoked adventure windscreen on riser brackets
  const tallScreen = new THREE.Mesh(
    extrudeFrontShape((s) => {
      s.moveTo(-0.18, 0);
      s.quadraticCurveTo(-0.21, 0.26, -0.14, 0.46);
      s.quadraticCurveTo(0, 0.52, 0.14, 0.46);
      s.quadraticCurveTo(0.21, 0.26, 0.18, 0);
      s.closePath();
    }, 0.018, 0.005, 2, 12),
    smokedGlassMat
  );
  tallScreen.position.set(0, 1.06, 0.62);
  tallScreen.rotation.x = -0.34;
  g.add(tallScreen);

  for (const s of [-1, 1]) {
    g.add(makeTube([[s * 0.12, 1.02, 0.58], [s * 0.12, 1.19, 0.60]], 0.009, darkTrimMat, 6, 6));
  }

  // Knuckle guards wrapping around handlebar grips!
  for (const s of [-1, 1]) {
    const guard = markShadow(
      new THREE.Mesh(
        extrudeFrontShape((sh) => {
          sh.moveTo(0, -0.042);
          sh.quadraticCurveTo(s * 0.12, -0.052, s * 0.16, -0.01);
          sh.quadraticCurveTo(s * 0.15, 0.048, s * 0.04, 0.055);
          sh.lineTo(0, 0.036);
          sh.closePath();
        }, 0.038, 0.008, 2, 8),
        armourMat
      )
    );
    guard.position.set(s * 0.21, 1.135, 0.50);
    guard.rotation.y = -s * 0.12;
    g.add(guard);
  }

  // High-mounted adventure front fender clearing rugged knobby wheel
  const highFender = makeCurvedFender(0.32, 0.15, Math.PI * 0.10, Math.PI * 0.56, paint);
  highFender.position.set(0, 0.30, 0.63);
  highFender.rotation.x = 0.08;
  g.add(highFender);

  // Rugged tubular crash accents along side fairing
  for (const s of [-1, 1]) {
    g.add(
      makeTube(
        [
          [s * 0.26, 0.56, 0.42],
          [s * 0.29, 0.72, 0.54],
          [s * 0.25, 0.88, 0.58],
        ],
        0.013,
        rackSteelMat,
        10,
        7
      )
    );
  }

  // Stepped ADV seat (rider top y = 0.85)
  const seat = makeCurvedSeat(0.72, 0.35, 0.11, seatBlackMat, true, 0.80);
  seat.position.set(0, 0.74, -0.26);
  g.add(seat);

  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.58, 10), rackSteelMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 1.13, 0.43);
  const riser = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.08), armourMat);
  riser.position.set(0, 1.07, 0.44);
  g.add(bar, riser);

  addDashScreen(g, 1.19, 0.49, -0.38, dashAmberMat, 0.15, 0.072);
  addHandlebarGrips(g, 0.29, 1.13, 0.43, rubberGripMat, brushedMetalMat);
  addScooterMirror(g, -1, 0.19, 1.15, 0.43, 'round', darkTrimMat);
  addScooterMirror(g, 1, 0.19, 1.15, 0.43, 'round', darkTrimMat);

  addTelescopicForks(g, 0.092, 0.82, 0.49, 0.245, 0.62, brushedMetalMat, armourMat, true);
  addScooterExhaust(g, 0.22, 0.38, -0.36, 0.30, brushedMetalMat);
  addRearShock(g, -0.15, 0.44, -0.48, 0.38, caliperGoldMat);
  addRearShock(g, 0.15, 0.44, -0.48, 0.38, caliperGoldMat);

  const tailLamp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.055, 0.045), tailRedMat);
  tailLamp.position.set(0, 0.75, -0.80);
  g.add(tailLamp);
  addTwinIndicators(g, 0.14, 0.72, -0.78);
  addLicensePlate(g, 0, 0.57, -0.82, 0.30, false);

  const wF = buildTwoWheelerWheel({ radius: 0.245, width: 0.115, style: 'sport', rimMat: rimDarkMat, knobby: true, caliperMat: caliperGoldMat });
  wF.position.set(0, 0.245, 0.62);
  const wR = buildTwoWheelerWheel({ radius: 0.235, width: 0.135, style: 'sport', rimMat: rimDarkMat, knobby: true, caliperMat: caliperGoldMat });
  wR.position.set(0, 0.235, -0.56);
  g.add(wF, wR);

  return { group: g, wheels: [wF, wR], kind: 'scooter' };
}

// ---------------------------------------------------------------------------
// 6. CLASSIC RETRO CRUISER MOTORCYCLE (teardrop tank, pea-shooter exhaust, spoked wheels)
// ---------------------------------------------------------------------------
function buildClassicCruiserBike(paintHex = 0x7e1e26) {
  const g = new THREE.Group();
  const paint = makeClearcoatPaint(paintHex, 0.14, 0.62);

  // Double-cradle tubular frame
  for (const s of [-1, 1]) {
    g.add(
      makeTube(
        [
          [0, 0.96, 0.50],
          [s * 0.09, 0.66, 0.44],
          [s * 0.11, 0.36, 0.22],
          [s * 0.11, 0.38, -0.18],
          [s * 0.11, 0.62, -0.26],
        ],
        0.017,
        darkTrimMat,
        16,
        8
      )
    );
  }
  const swingArm = new THREE.Group();
  for (const s of [-1, 1]) {
    swingArm.add(makeTube([[s * 0.11, 0.36, -0.18], [s * 0.115, 0.33, -0.74]], 0.019, darkTrimMat, 6, 8));
  }
  g.add(swingArm);

  // Sculpted teardrop tank (LatheGeometry, max half-width <= 0.22m around z = 0.24)
  const tankPts = [
    new THREE.Vector2(0.01, -0.32),
    new THREE.Vector2(0.085, -0.28),
    new THREE.Vector2(0.135, -0.14),
    new THREE.Vector2(0.185, 0.04),
    new THREE.Vector2(0.205, 0.16),
    new THREE.Vector2(0.175, 0.27),
    new THREE.Vector2(0.095, 0.34),
    new THREE.Vector2(0.01, 0.36),
  ];
  const tankGeo = new THREE.LatheGeometry(tankPts, 36);
  tankGeo.rotateX(Math.PI / 2); // axis along Z
  tankGeo.scale(1.0, 0.78, 1.0);
  const tank = markShadow(new THREE.Mesh(tankGeo, paint));
  tank.position.set(0, 0.90, 0.24);
  tank.rotation.x = -0.14;
  g.add(tank);

  // Chrome fuel cap & rubber knee grip pads
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.025, 16), chromeMat);
  cap.position.set(0, 1.055, 0.29);
  g.add(cap);
  for (const s of [-1, 1]) {
    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), rubberGripMat);
    pad.scale.set(0.25, 0.65, 1.25);
    pad.position.set(s * 0.175, 0.89, 0.17);
    g.add(pad);
    // Subtle chrome tank accent strip
    g.add(makeTube([[s * 0.15, 0.94, 0.06], [s * 0.20, 0.95, 0.24], [s * 0.16, 0.97, 0.41]], 0.008, chromeMat, 10, 6));
  }

  // Exposed air-cooled finned single-cylinder engine
  const crankcase = markShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.25, 16), brushedMetalMat));
  crankcase.rotation.z = Math.PI / 2;
  crankcase.position.set(0, 0.46, 0.06);
  const cylinder = markShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.10, 0.24, 14), engineDarkMat));
  cylinder.position.set(0, 0.64, 0.10);
  cylinder.rotation.x = 0.08;
  g.add(crankcase, cylinder);
  for (let i = 0; i < 6; i++) {
    const fin = new THREE.Mesh(new THREE.CylinderGeometry(0.128, 0.128, 0.012, 16), brushedMetalMat);
    fin.position.set(0, 0.56 + i * 0.032, 0.10 + i * 0.002);
    fin.rotation.x = 0.08;
    g.add(fin);
  }

  // Chrome header pipe + iconic pea-shooter exhaust (kept low to clear rider pegs!)
  const header = makeTube(
    [
      [0.06, 0.62, 0.18],
      [0.14, 0.54, 0.34],
      [0.20, 0.36, 0.24],
      [0.22, 0.33, -0.10],
      [0.22, 0.33, -0.44],
    ],
    0.024,
    chromeMat,
    20,
    10
  );
  const mufflerPts = [
    new THREE.Vector2(0.025, 0),
    new THREE.Vector2(0.052, 0.12),
    new THREE.Vector2(0.055, 0.52),
    new THREE.Vector2(0.036, 0.62),
    new THREE.Vector2(0.044, 0.66),
  ];
  const mufflerGeo = new THREE.LatheGeometry(mufflerPts, 16);
  mufflerGeo.rotateX(-Math.PI / 2);
  const muffler = markShadow(new THREE.Mesh(mufflerGeo, chromeMat));
  muffler.position.set(0.22, 0.33, -0.34);
  g.add(header, muffler);

  // Classic ribbed stitched brown leather saddle (top y = 0.82)
  const seat = makeCurvedSeat(0.66, 0.31, 0.105, seatBrownMat, false, 0.80);
  seat.position.set(0, 0.715, -0.36);
  g.add(seat);

  // Painted steel rear & front fenders + rear grab loop
  const fenderF = makeCurvedFender(0.355, 0.135, Math.PI * 0.14, Math.PI * 0.72, paint);
  fenderF.position.set(0, 0.33, 0.76);
  const fenderR = makeCurvedFender(0.355, 0.155, Math.PI * 0.16, Math.PI * 0.68, paint);
  fenderR.position.set(0, 0.33, -0.74);
  g.add(fenderF, fenderR);

  const rearLoop = makeTube(
    [
      [-0.14, 0.72, -0.58],
      [-0.14, 0.78, -0.76],
      [0, 0.80, -0.82],
      [0.14, 0.78, -0.76],
      [0.14, 0.72, -0.58],
    ],
    0.013,
    chromeMat,
    14,
    8
  );
  g.add(rearLoop);

  // Chrome forks with rubber gaiters + swept chrome handlebars (grips ±0.34, 1.08, 0.58)
  addTelescopicForks(g, 0.105, 0.99, 0.56, 0.33, 0.76, chromeMat, brushedMetalMat, true);
  addRearShock(g, -0.14, 0.52, -0.62, 0.32, chromeMat);
  addRearShock(g, 0.14, 0.52, -0.62, 0.32, chromeMat);

  const bar = makeTube(
    [
      [-0.36, 1.08, 0.56],
      [-0.22, 1.08, 0.62],
      [-0.08, 1.03, 0.60],
      [0.08, 1.03, 0.60],
      [0.22, 1.08, 0.62],
      [0.36, 1.08, 0.56],
    ],
    0.014,
    chromeMat,
    18,
    9
  );
  g.add(bar);
  addHandlebarGrips(g, 0.34, 1.08, 0.58, seatBrownMat, chromeMat);
  addScooterMirror(g, -1, 0.24, 1.10, 0.60, 'round', chromeMat);
  addScooterMirror(g, 1, 0.24, 1.10, 0.60, 'round', chromeMat);

  // Classic twin chrome dials
  for (const sx of [-0.048, 0.048]) {
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.04, 0.04, 14), chromeMat);
    dial.position.set(sx, 1.07, 0.64);
    dial.rotation.x = 0.6;
    g.add(dial);
  }

  // Round chrome headlamp with multi-element LED halo, clear glass lens & bullet indicators
  const hlBucket = markShadow(new THREE.Mesh(new THREE.SphereGeometry(0.112, 28, 20), chromeMat));
  hlBucket.scale.set(1, 1, 0.85);
  hlBucket.position.set(0, 0.94, 0.72);
  const hlBezel = new THREE.Mesh(new THREE.TorusGeometry(0.106, 0.016, 14, 36), chromeMat);
  hlBezel.position.set(0, 0.94, 0.805);
  const hlLens = new THREE.Mesh(new THREE.SphereGeometry(0.098, 28, 18), ledWarmMat);
  hlLens.scale.set(1, 1, 0.36);
  hlLens.position.set(0, 0.94, 0.798);
  const hlCover = new THREE.Mesh(new THREE.SphereGeometry(0.102, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.52), clearLensMat);
  hlCover.rotation.x = Math.PI / 2;
  hlCover.scale.set(1, 1, 0.48);
  hlCover.position.set(0, 0.94, 0.802);
  g.add(hlBucket, hlBezel, hlLens, hlCover);
  addPillionFootrests(g, 0.22, 0.44, -0.36);
  addTwinIndicators(g, 0.18, 0.92, 0.74);

  const tailHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.052, 0.06, 14), chromeMat);
  tailHousing.rotation.x = Math.PI / 2;
  tailHousing.position.set(0, 0.68, -0.98);
  const tailLens = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), tailRedMat);
  tailLens.position.set(0, 0.68, -1.01);
  g.add(tailHousing, tailLens);
  addTwinIndicators(g, 0.14, 0.66, -0.96);
  addLicensePlate(g, 0, 0.54, -1.01, 0.25, false);

  // Authentic wire-spoked cruiser wheels flush at y = 0
  const wF = buildTwoWheelerWheel({ radius: 0.33, width: 0.105, style: 'spoked', rimMat: chromeMat, caliperMat: caliperGoldMat });
  wF.position.set(0, 0.33, 0.76);
  const wR = buildTwoWheelerWheel({ radius: 0.33, width: 0.125, style: 'spoked', rimMat: chromeMat, caliperMat: caliperGoldMat });
  wR.position.set(0, 0.33, -0.74);
  g.add(wF, wR);

  return { group: g, wheels: [wF, wR], kind: 'bike' };
}

// ---------------------------------------------------------------------------
// 7. NAKED SPORT STREETFIGHTER BIKE (muscular shrouds, LED eye cowl, split seat, belly pan)
// ---------------------------------------------------------------------------
function buildStreetfighterBike(paintHex = 0x264870) {
  const g = new THREE.Group();
  const paint = makeClearcoatPaint(paintHex, 0.13, 0.72);
  const frameMat = makeMattePaint(0x282d36);
  const accentMat = makeClearcoatPaint(0xd8432b, 0.20, 0.55);

  // Exposed trellis frame tubes
  for (const s of [-1, 1]) {
    g.add(makeTube([[s * 0.11, 0.96, 0.44], [s * 0.16, 0.78, 0.18], [s * 0.14, 0.54, -0.14]], 0.018, accentMat, 12, 8));
    g.add(makeTube([[s * 0.11, 0.86, 0.42], [s * 0.14, 0.68, 0.14], [s * 0.12, 0.46, -0.16]], 0.015, frameMat, 12, 8));
    // Subframe supporting raised pillion tail
    g.add(makeTube([[s * 0.12, 0.68, -0.18], [s * 0.10, 0.88, -0.72]], 0.015, frameMat, 8, 7));
    // Rear swingarm
    g.add(makeTube([[s * 0.12, 0.38, -0.18], [s * 0.13, 0.33, -0.74]], 0.022, frameMat, 6, 8));
  }

  // Sculpted muscular fuel tank + angular forward shrouds (knee area kept <= 0.23m)
  const tankGeo = extrudeSideProfile((s) => {
    s.moveTo(-0.08, 0.76);
    s.quadraticCurveTo(0.06, 1.06, 0.24, 1.08);
    s.quadraticCurveTo(0.46, 1.04, 0.52, 0.86);
    s.lineTo(0.32, 0.72);
    s.closePath();
  }, 0.36, 0.06, 4, 14);
  g.add(markShadow(new THREE.Mesh(tankGeo, paint)));

  for (const s of [-1, 1]) {
    const shroud = markShadow(
      new THREE.Mesh(
        extrudeSideProfile((sh) => {
          sh.moveTo(0.18, 0.70);
          sh.lineTo(0.54, 0.68);
          sh.lineTo(0.62, 0.90);
          sh.lineTo(0.36, 0.98);
          sh.lineTo(0.18, 0.86);
          sh.closePath();
        }, 0.06, 0.018, 2, 8),
        paint
      )
    );
    shroud.position.x = s * 0.185;
    shroud.rotation.y = -s * 0.12;
    g.add(shroud);
  }

  // Dark muscular inline engine block + sculpted underbelly pan / chin spoiler
  const engine = markShadow(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.42), engineDarkMat));
  engine.position.set(0, 0.52, 0.12);
  const bellyPan = markShadow(
    new THREE.Mesh(
      extrudeSideProfile((s) => {
        s.moveTo(-0.14, 0.28);
        s.lineTo(0.30, 0.26);
        s.lineTo(0.46, 0.39);
        s.lineTo(0.28, 0.41);
        s.lineTo(-0.10, 0.36);
        s.closePath();
      }, 0.30, 0.02, 3, 8),
      frameMat
    )
  );
  g.add(engine, bellyPan);

  // Stubby upswept sport exhaust with brushed heat shield
  addScooterExhaust(g, 0.21, 0.36, -0.34, 0.34, brushedMetalMat);

  // Aggressive lowered LED eye cowl with twin projectors & DRL fangs
  const maskGeo = extrudeFrontShape((s) => {
    s.moveTo(0, -0.11);
    s.lineTo(0.15, -0.02);
    s.lineTo(0.13, 0.10);
    s.lineTo(0, 0.06);
    s.lineTo(-0.13, 0.10);
    s.lineTo(-0.15, -0.02);
    s.closePath();
  }, 0.18, 0.025, 3, 8);
  const mask = markShadow(new THREE.Mesh(maskGeo, paint));
  mask.position.set(0, 0.90, 0.71);
  mask.rotation.x = 0.26;
  g.add(mask);

  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 20, 16), ledWhiteMat);
    eye.position.set(s * 0.065, 0.895, 0.79);
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.038, 20, 16), clearLensMat);
    lens.scale.set(1.1, 0.95, 0.55);
    lens.position.set(s * 0.065, 0.895, 0.802);
    const fang = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.015, 0.022), drlCyanMat);
    fang.position.set(s * 0.075, 0.945, 0.775);
    fang.rotation.z = s * 0.36;
    g.add(eye, lens, fang);
  }
  addPillionFootrests(g, 0.21, 0.48, -0.34);

  // Split stepped sport seat (rider top y = 0.82, raised pillion tail)
  const riderSeat = makeCurvedSeat(0.42, 0.29, 0.09, seatBlackMat, false, 0.74);
  riderSeat.position.set(0, 0.73, -0.22);
  const pillionTail = markShadow(
    new THREE.Mesh(
      extrudeSideProfile((s) => {
        s.moveTo(-0.88, 0.92);
        s.lineTo(-0.42, 0.82);
        s.lineTo(-0.44, 0.92);
        s.lineTo(-0.84, 1.00);
        s.closePath();
      }, 0.26, 0.025, 3, 10),
      paint
    )
  );
  const pillionPad = makeCurvedSeat(0.32, 0.22, 0.055, seatBlackMat, false, 0.72);
  pillionPad.position.set(0, 0.90, -0.58);
  pillionPad.rotation.x = -0.18;
  g.add(riderSeat, pillionTail, pillionPad);

  // Under-tail LED blades + sharp fender eliminator
  for (const s of [-1, 1]) {
    const tailBlade = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.026, 0.03), tailRedMat);
    tailBlade.position.set(s * 0.075, 0.91, -0.88);
    tailBlade.rotation.z = s * 0.30;
    g.add(tailBlade);
  }
  addLicensePlate(g, 0, 0.76, -0.96, 0.45, false);

  // Inverted gold USD front forks + wide streetfighter handlebar (grips ±0.34, 1.08, 0.58)
  addTelescopicForks(g, 0.11, 0.99, 0.55, 0.325, 0.76, goldForkMat, chromeMat, false);

  const bar = makeTube(
    [
      [-0.36, 1.08, 0.58],
      [-0.18, 1.07, 0.59],
      [0, 1.04, 0.58],
      [0.18, 1.07, 0.59],
      [0.36, 1.08, 0.58],
    ],
    0.015,
    frameMat,
    16,
    8
  );
  g.add(bar);
  addDashScreen(g, 1.11, 0.65, -0.45, dashCyanMat, 0.14, 0.064);
  addHandlebarGrips(g, 0.34, 1.08, 0.58, rubberGripMat, accentMat);
  addScooterMirror(g, -1, 0.24, 1.09, 0.59, 'angular', frameMat);
  addScooterMirror(g, 1, 0.24, 1.09, 0.59, 'angular', frameMat);

  // Sharp front mudguard + rear tire hugger
  const fFender = makeCurvedFender(0.348, 0.135, Math.PI * 0.22, Math.PI * 0.58, paint);
  fFender.position.set(0, 0.325, 0.76);
  const hugger = makeCurvedFender(0.355, 0.16, Math.PI * 0.22, Math.PI * 0.36, frameMat);
  hugger.position.set(0, 0.33, -0.74);
  g.add(fFender, hugger);

  // Bold split Y-spoke alloy wheels flush at y = 0
  const wF = buildTwoWheelerWheel({ radius: 0.325, width: 0.12, style: 'sport', rimMat: rimDarkMat, caliperMat: caliperRedMat });
  wF.position.set(0, 0.325, 0.76);
  const wR = buildTwoWheelerWheel({ radius: 0.33, width: 0.155, style: 'sport', rimMat: rimDarkMat, caliperMat: caliperRedMat });
  wR.position.set(0, 0.33, -0.74);
  g.add(wF, wR);

  return { group: g, wheels: [wF, wR], kind: 'bike' };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export const SCOOTER_BUILDERS = [
  buildMinimalistPodEV,       // 0: Minimalist Pod EV Scooter
  buildFamilyStepThrough,     // 1: Classic Family Step-Through Scooter
  buildSportMaxiScooter,      // 2: Sporty Angular Maxi-Scooter
  buildRetroClassicScooter,   // 3: Retro Classic Scooter
  buildUtilityEVDelivery,     // 4: Utility EV Delivery Scooter
  buildAdventureScooter,      // 5: Adventure Commuter Scooter
  buildClassicCruiserBike,    // 6: Classic Retro Cruiser Motorcycle
  buildStreetfighterBike,     // 7: Naked Sport Streetfighter Bike
];

const DEFAULT_PAINTS = [
  0x38b6b0, // 0: Pearl Mint EV
  0x285f99, // 1: Royal Pearl Blue
  0xc82c28, // 2: Race Vermilion
  0x6db39c, // 3: Vintage Pistachio Mint
  0xd98a1c, // 4: Citrus Utility Amber
  0x3e6648, // 5: Rally Forest Olive
  0x7e1e26, // 6: Heritage Oxblood Maroon
  0x264870, // 7: Stealth Slate Blue
];

export function createDetailedTwoWheeler(scene, typeIndex, x, z, rotY = 0, paintHex = null) {
  const idx = ((Math.floor(typeIndex) % SCOOTER_BUILDERS.length) + SCOOTER_BUILDERS.length) % SCOOTER_BUILDERS.length;
  const builder = SCOOTER_BUILDERS[idx];
  const hex = paintHex !== null && paintHex !== undefined ? paintHex : DEFAULT_PAINTS[idx];
  const { group, wheels, kind } = builder(hex);
  group.position.set(x, 0, z);
  group.rotation.y = rotY;
  if (scene) scene.add(group);
  return { group, wheels, kind };
}
