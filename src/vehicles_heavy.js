import * as THREE from 'three';

/**
 * High-poly unbranded Indian heavy vehicles:
 *  - 4 distinct sculpted buses (typeIndex 0..3)
 *  - 3 distinct sculpted trucks (typeIndex 0..2)
 *
 * Conventions:
 *  - Facing +Z forward, +Y up, wheels flush at y = 0 (wheel center at y = radius).
 *  - Left side (Indian curbside passenger door side) is -X when facing +Z.
 *  - No real-world brand names or logos anywhere.
 *
 * Exports:
 *  - createDetailedBus(scene, typeIndex, x, z, rotY = 0, paintHex = null) -> { group, wheels, kind }
 *  - createDetailedTruck(scene, typeIndex, x, z, rotY = 0, paintHex = null) -> { group, wheels, kind }
 */

// ---------------------------------------------------------------------------
// Shared Materials
// ---------------------------------------------------------------------------

const tyreMat = new THREE.MeshStandardMaterial({ name:'tyreMat',
  color: 0x171a20,
  roughness: 0.90,
  metalness: 0.05,
});

const tyreTreadMat = new THREE.MeshStandardMaterial({ name:'tyreTreadMat',
  color: 0x111318,
  roughness: 0.96,
  metalness: 0.02,
});

const darkTrimMat = new THREE.MeshStandardMaterial({
  color: 0x1e222a,
  roughness: 0.62,
  metalness: 0.24,
});

const chassisMat = new THREE.MeshStandardMaterial({
  color: 0x191c22,
  roughness: 0.72,
  metalness: 0.55,
});

const rubberMat = new THREE.MeshStandardMaterial({ name:'rubberMat',
  color: 0x14161b,
  roughness: 0.94,
  metalness: 0.04,
});

const chromeMat = new THREE.MeshPhysicalMaterial({
  color: 0xf4f7fc,
  roughness: 0.10,
  metalness: 0.98,
  clearcoat: 1.0,
  clearcoatRoughness: 0.04,
});

const mirrorChromeMat = new THREE.MeshPhysicalMaterial({
  color: 0xf7faff,
  roughness: 0.06,
  metalness: 0.99,
  clearcoat: 1.0,
  clearcoatRoughness: 0.02,
  reflectivity: 1.0,
});

const brushedSteelMat = new THREE.MeshPhysicalMaterial({ name:'brushedSteelMat',
  color: 0xcbd2dc,
  roughness: 0.28,
  metalness: 0.88,
  clearcoat: 0.45,
});

const brassMat = new THREE.MeshPhysicalMaterial({ name:'brassMat',
  color: 0xe3b34c,
  roughness: 0.22,
  metalness: 0.90,
  clearcoat: 0.65,
});

const exhaustMat = new THREE.MeshStandardMaterial({
  color: 0x5c6069,
  roughness: 0.52,
  metalness: 0.80,
});

const glassMat = new THREE.MeshPhysicalMaterial({ name:'glassMat',
  color: 0x112133,
  roughness: 0.05,
  metalness: 0.22,
  clearcoat: 1.0,
  clearcoatRoughness: 0.03,
  reflectivity: 1.0,
  transparent: true,
  opacity: 0.84,
});

const darkGlassMat = new THREE.MeshPhysicalMaterial({ name:'darkGlassMat',
  color: 0x0b1522,
  roughness: 0.05,
  metalness: 0.25,
  clearcoat: 1.0,
  clearcoatRoughness: 0.03,
  reflectivity: 1.0,
  transparent: true,
  opacity: 0.90,
});

const clearHeadlampGlassMat = new THREE.MeshPhysicalMaterial({ name:'clearHeadlampGlassMat',
  color: 0xf6fbff,
  roughness: 0.04,
  metalness: 0.06,
  clearcoat: 1.0,
  clearcoatRoughness: 0.02,
  reflectivity: 1.0,
  transparent: true,
  opacity: 0.28,
  depthWrite: false,
});

const mirrorFaceMat = new THREE.MeshPhysicalMaterial({
  color: 0xdbe6f2,
  roughness: 0.04,
  metalness: 0.98,
  clearcoat: 1.0,
});

const headlampMat = new THREE.MeshBasicMaterial({ color: 0xfff8df });
const headlampCoolMat = new THREE.MeshBasicMaterial({ color: 0xeaf6ff });
const drlCyanMat = new THREE.MeshBasicMaterial({ color: 0x43f0ff });
const drlWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf7fbff });
const amberMat = new THREE.MeshBasicMaterial({ color: 0xffa61a });
const taillightMat = new THREE.MeshBasicMaterial({ color: 0xff2230 });
const reverseLightMat = new THREE.MeshBasicMaterial({ color: 0xf3f7ff });
const ropeMat = new THREE.MeshStandardMaterial({ color: 0xb5915b, roughness: 0.95, metalness: 0.02 });
const seatInteriorMat = new THREE.MeshStandardMaterial({ color: 0x2f3b52, roughness: 0.85, metalness: 0.05 });
const curtainMat = new THREE.MeshStandardMaterial({ color: 0xc9beab, roughness: 0.92, metalness: 0.02 });
const fireRedMat = new THREE.MeshPhysicalMaterial({ color: 0xc81e24, roughness: 0.26, metalness: 0.25, clearcoat: 0.8 });

function makeClearcoatPaint(hex, roughness = 0.20, metalness = 0.45, clearcoat = 1.0) {
  return new THREE.MeshPhysicalMaterial({
    color: hex,
    roughness,
    metalness,
    clearcoat,
    clearcoatRoughness: 0.05,
    reflectivity: 1.0,
  });
}

function makeMattePaint(hex, roughness = 0.78, metalness = 0.08) {
  return new THREE.MeshStandardMaterial({
    color: hex,
    roughness,
    metalness,
  });
}

// ---------------------------------------------------------------------------
// Procedural Canvas Textures (unbranded)
// ---------------------------------------------------------------------------

function makePlateTexture(text, bg = '#f2c12e', fg = '#111418', border = '#1c2026') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = border;
  ctx.lineWidth = 5;
  ctx.strokeRect(4, 4, 248, 56);
  ctx.fillStyle = fg;
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 34);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeLedBoardTexture(text, fg = '#ffb32b', bg = '#0e1116', sub = '') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 96);
  // Subtle LED matrix grid
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  for (let x = 0; x < 512; x += 6) {
    ctx.fillRect(x, 0, 1, 96);
  }
  for (let y = 0; y < 96; y += 6) {
    ctx.fillRect(0, y, 512, 1);
  }
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (sub) {
    ctx.font = 'bold 38px monospace';
    ctx.fillText(text, 256, 36);
    ctx.font = 'bold 24px monospace';
    ctx.fillText(sub, 256, 72);
  } else {
    ctx.font = 'bold 46px monospace';
    ctx.fillText(text, 256, 50);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeFolkCrownTexture(baseHex = '#e65120') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 128);

  // Teal & gold ornamental borders
  ctx.fillStyle = '#0f6f6a';
  ctx.fillRect(0, 0, 512, 16);
  ctx.fillRect(0, 112, 512, 16);
  ctx.fillStyle = '#f2c144';
  ctx.fillRect(0, 16, 512, 6);
  ctx.fillRect(0, 106, 512, 6);

  // Repeated marigold & diamond motifs
  for (let i = 0; i < 8; i++) {
    const cx = 32 + i * 64;
    ctx.fillStyle = '#f8d04a';
    ctx.beginPath();
    ctx.moveTo(cx, 32);
    ctx.lineTo(cx + 18, 64);
    ctx.lineTo(cx, 96);
    ctx.lineTo(cx - 18, 64);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = i % 2 === 0 ? '#1aa197' : '#d62839';
    ctx.beginPath();
    ctx.arc(cx, 64, 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fff5cc';
    ctx.beginPath();
    ctx.arc(cx, 64, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // White beaded scallop dots along lower edge
  ctx.fillStyle = '#fff4cf';
  for (let x = 10; x < 512; x += 20) {
    ctx.beginPath();
    ctx.arc(x, 102, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeWoodSlatsTexture(base = '#8f5932', stripe = '#593318') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = stripe;
    ctx.fillRect(0, y, 256, 4);
    ctx.fillStyle = 'rgba(255,220,170,0.08)';
    ctx.fillRect(0, y + 4, 256, 6);
    // subtle wood grain lines
    ctx.fillStyle = 'rgba(40,20,8,0.12)';
    ctx.fillRect(0, y + 15, 256, 2);
    ctx.fillRect(0, y + 23, 256, 1.5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeChevronTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 48;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f2c229';
  ctx.fillRect(0, 0, 256, 48);
  ctx.fillStyle = '#c81e24';
  for (let x = -48; x < 304; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 48);
    ctx.lineTo(x + 24, 0);
    ctx.lineTo(x + 48, 0);
    ctx.lineTo(x + 24, 48);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeGrilleBannerTexture(text, bg = '#f5be1c', fg = '#15181e') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 64);
  ctx.fillStyle = fg;
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 33);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------------------------------------------------------------------------
// Geometry Helpers
// ---------------------------------------------------------------------------

/**
 * Extrude a 2D side profile (x = forward +Z, y = height +Y) centered on X.
 * Preserves exact coordinates so wheels, windshields, doors, and bumpers align precisely.
 */
function extrudeSideProfile(points, width, bevel = 0.08, bevelSegments = 7) {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();

  const innerDepth = Math.max(0.02, width - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerDepth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments,
    curveSegments: 26,
  });
  // Center extrusion depth around local Z=0, then rotate -90 deg about Y so shape +X -> world +Z.
  geo.translate(0, 0, -innerDepth / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Extrude a rounded rectangle along Z (thickness = depth), centered at origin.
 */
function createRoundedBoxGeo(w, h, d, radius = 0.06, bevel = 0.02, bevelSegments = 6) {
  const r = Math.min(radius, w * 0.45, h * 0.45);
  const hw = Math.max(0.005, w / 2 - bevel);
  const hh = Math.max(0.005, h / 2 - bevel);
  const cr = Math.min(r, hw, hh);
  const s = new THREE.Shape();
  s.moveTo(-hw + cr, -hh);
  s.lineTo(hw - cr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  s.lineTo(hw, hh - cr);
  s.quadraticCurveTo(hw, hh, hw - cr, hh);
  s.lineTo(-hw + cr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  s.lineTo(-hw, -hh + cr);
  s.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);

  const innerD = Math.max(0.01, d - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: innerD,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments,
    curveSegments: 24,
  });
  geo.translate(0, 0, -innerD / 2);
  geo.computeVertexNormals();
  return geo;
}

function addRoundedPanel(parent, w, h, d, x, y, z, mat, r = 0.04, bevel = 0.018, castShadow = false) {
  const mesh = new THREE.Mesh(createRoundedBoxGeo(w, h, d, r, bevel, 6), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

// ---------------------------------------------------------------------------
// Heavy-Duty Lug-Nut Wheel Builder (flush at y = 0 when placed at y = radius)
// ---------------------------------------------------------------------------

function buildHeavyWheel(radius = 0.48, width = 0.28, opts = {}) {
  const {
    lugCount = 8,
    isDual = false,
    rimHex = 0xc9d2de,
    hubHex = 0x2a2f38,
    alloy = false,
    accentHex = null,
  } = opts;

  const wg = new THREE.Group();
  const rimMat = new THREE.MeshPhysicalMaterial({
    color: rimHex,
    roughness: alloy ? 0.18 : 0.30,
    metalness: alloy ? 0.94 : 0.82,
    clearcoat: alloy ? 0.95 : 0.45,
  });
  const hubMat = new THREE.MeshStandardMaterial({
    color: hubHex,
    roughness: 0.45,
    metalness: 0.72,
  });

  const makeSingleTyre = (xOffset, tWidth) => {
    const tGroup = new THREE.Group();
    tGroup.position.x = xOffset;

    const tyre = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, tWidth, 36), tyreMat);
    tyre.rotation.z = Math.PI / 2;
    tyre.castShadow = true;
    tyre.receiveShadow = true;
    tGroup.add(tyre);

    // Sidewall bulge tori on both faces for crisp silhouette
    const swR = radius * 0.76;
    const swTube = Math.min(tWidth * 0.22, radius * 0.16);
    for (const s of [-1, 1]) {
      const sw = new THREE.Mesh(new THREE.TorusGeometry(swR, swTube, 14, 36), tyreMat);
      sw.rotation.y = Math.PI / 2;
      sw.position.x = s * (tWidth * 0.42);
      tGroup.add(sw);
    }

    // Center tread shoulder rib
    const rib = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.003, radius * 1.003, tWidth * 0.56, 36), tyreTreadMat);
    rib.rotation.z = Math.PI / 2;
    tGroup.add(rib);

    return tGroup;
  };

  if (isDual) {
    const singleW = width * 0.46;
    const gap = width * 0.08;
    wg.add(makeSingleTyre(-(singleW + gap) / 2, singleW));
    wg.add(makeSingleTyre((singleW + gap) / 2, singleW));
  } else {
    wg.add(makeSingleTyre(0, width));
  }

  // Wheel rim barrel & dish
  const rimOuter = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.61, radius * 0.61, width + 0.014, 32),
    rimMat
  );
  rimOuter.rotation.z = Math.PI / 2;
  wg.add(rimOuter);

  // Recessed face & bolt ring
  for (const side of [-1, 1]) {
    const faceX = side * (width / 2 + 0.008);
    const lip = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.58, radius * 0.045, 12, 32),
      accentHex ? makeClearcoatPaint(accentHex, 0.22, 0.55) : rimMat
    );
    lip.rotation.y = Math.PI / 2;
    lip.position.x = faceX;
    wg.add(lip);

    // Ventilation cutouts (simulated dark pockets around wheel disc)
    const ventCount = alloy ? 6 : 8;
    for (let i = 0; i < ventCount; i++) {
      const a = (i / ventCount) * Math.PI * 2;
      const hole = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.068, radius * 0.068, 0.018, 10),
        darkTrimMat
      );
      hole.rotation.z = Math.PI / 2;
      hole.position.set(faceX + side * 0.004, Math.sin(a) * radius * 0.42, Math.cos(a) * radius * 0.42);
      wg.add(hole);
    }

    // Center axle hub cap
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.22, radius * 0.24, 0.075, 16),
      hubMat
    );
    hub.rotation.z = Math.PI / 2;
    hub.position.x = faceX + side * 0.025;
    wg.add(hub);

    // Lug nuts ring
    for (let i = 0; i < lugCount; i++) {
      const a = (i / lugCount) * Math.PI * 2;
      const lug = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.030, radius * 0.030, 0.032, 6),
        chromeMat
      );
      lug.rotation.z = Math.PI / 2;
      lug.position.set(faceX + side * 0.022, Math.sin(a) * radius * 0.29, Math.cos(a) * radius * 0.29);
      wg.add(lug);
    }
  }

  return wg;
}

// ---------------------------------------------------------------------------
// Reusable Heavy Vehicle Details
// ---------------------------------------------------------------------------

function addLicensePlate(parent, x, y, z, rotY, text, isEV = false, isCommercial = true, scale = 1) {
  const bg = isEV ? '#179b59' : isCommercial ? '#f2c12e' : '#f2f4f8';
  const fg = isEV ? '#ffffff' : '#111418';
  const tex = makePlateTexture(text, bg, fg, isEV ? '#0e693a' : '#1b1f26');
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.36, metalness: 0.12 });
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.56 * scale, 0.15 * scale, 0.024), mat);
  plate.position.set(x, y, z);
  plate.rotation.y = rotY;
  parent.add(plate);
  return plate;
}

function addWingMirror(parent, side, x, y, z, opts = {}) {
  const {
    armOut = 0.28,
    armFwd = 0.16,
    mirrorH = 0.44,
    mirrorW = 0.16,
    mirrorD = 0.10,
    housingMat = darkTrimMat,
    chromeArm = false,
  } = opts;
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const armMat = chromeArm ? chromeMat : darkTrimMat;

  // Upper & lower bracket arms
  for (const dy of [-mirrorH * 0.32, mirrorH * 0.32]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, armOut, 8), armMat);
    arm.rotation.z = Math.PI / 2;
    arm.position.set(side * (armOut / 2), dy, armFwd * 0.5);
    arm.rotation.y = side * -0.35;
    g.add(arm);
  }
  // Vertical connecting bar
  const vBar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, mirrorH * 0.72, 8), armMat);
  vBar.position.set(side * armOut, 0, armFwd * 0.85);
  g.add(vBar);

  // Beveled mirror housing
  const head = addRoundedPanel(g, mirrorW, mirrorH, mirrorD, side * armOut, 0, armFwd * 0.90, housingMat, 0.03, 0.015, true);
  // Mirror glass facing rear (-Z)
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(mirrorW * 0.78, mirrorH * 0.84), mirrorFaceMat);
  glass.position.set(side * armOut, 0, armFwd * 0.90 - mirrorD / 2 - 0.002);
  glass.rotation.y = Math.PI;
  g.add(glass);

  // Lower convex blind-spot mirror pod
  const spot = addRoundedPanel(g, mirrorW * 0.82, mirrorH * 0.28, mirrorD * 0.85, side * armOut, -mirrorH * 0.58, armFwd * 0.86, housingMat, 0.02, 0.01);
  head.add(new THREE.Object3D()); // keep lint clean
  void spot;

  parent.add(g);
  return g;
}

function addWiper(parent, x, y, z, len = 0.72, angle = 0.26) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.z = angle;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.024, len * 0.78, 0.024), darkTrimMat);
  arm.position.set(0, len * 0.35, 0.015);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.028, len * 0.92, 0.028), rubberMat);
  blade.position.set(0.02, len * 0.42, 0.028);
  g.add(arm, blade);
  parent.add(g);
}

function addMultiHeadlamp(parent, x, y, z, w = 0.38, h = 0.17, opts = {}) {
  const { drl = 'white', cool = false, side = 1 } = opts;
  const g = new THREE.Group();
  g.position.set(x, y, z);
  // Recessed dark outer bezel housing
  addRoundedPanel(g, w, h, 0.08, 0, 0, -0.006, darkTrimMat, 0.03, 0.014);
  // Chrome reflector inner bowl
  const bowl = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, h * 0.72, 0.02), chromeMat);
  bowl.position.set(0, 0.004, 0.014);
  g.add(bowl);
  // Twin recessed projector lenses
  const lampMat = cool ? headlampCoolMat : headlampMat;
  for (const dx of [-w * 0.22, w * 0.14]) {
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(h * 0.26, h * 0.22, 0.028, 20), lampMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(dx * side, 0.008, 0.024);
    g.add(lens);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(h * 0.27, 0.011, 10, 20), chromeMat);
    ring.position.set(dx * side, 0.008, 0.036);
    g.add(ring);
  }
  // DRL strip along bottom edge
  const dMat = drl === 'cyan' ? drlCyanMat : drlWhiteMat;
  const drlBar = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, 0.024, 0.022), dMat);
  drlBar.position.set(0, -h * 0.34, 0.030);
  g.add(drlBar);
  // Outer amber indicator
  const ind = new THREE.Mesh(new THREE.BoxGeometry(w * 0.16, h * 0.56, 0.022), amberMat);
  ind.position.set(side * w * 0.38, 0.01, 0.026);
  g.add(ind);
  // Clear glass outer lens cover over recessed projector bowls
  const cover = addRoundedPanel(g, w * 0.94, h * 0.88, 0.018, 0, 0, 0.044, clearHeadlampGlassMat, 0.025, 0.006);
  void cover;

  parent.add(g);
}

/**
 * Visible interior passenger seat rows & right-hand-drive (Indian) driver cab
 * (dashboard, instrument cowl, tilted steering wheel, driver seat) behind bus glass.
 */
function addBusInteriorCabin(parent, halfW, opts = {}) {
  const {
    seatY = 1.48,
    seatStartZ = -3.6,
    seatEndZ = 2.6,
    seatStepZ = 0.95,
    driverZ = 3.55,
    dashZ = 4.22,
    dashY = 1.42,
    seatMat = seatInteriorMat,
  } = opts;

  const interiorGroup = new THREE.Group();
  const rowX = halfW - 0.52;

  // Dual-column passenger seat rows (seat cushion, reclined backrest, headrest bar)
  for (let z = seatStartZ; z <= seatEndZ; z += seatStepZ) {
    for (const s of [-1, 1]) {
      const x = s * rowX;
      const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.42), seatMat);
      cushion.position.set(x, seatY, z);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.10), seatMat);
      back.position.set(x, seatY + 0.34, z - 0.18);
      back.rotation.x = -0.14;
      const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.16, 0.11), darkTrimMat);
      headrest.position.set(x, seatY + 0.68, z - 0.22);
      const grab = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.36, 10), chromeMat);
      grab.rotation.z = Math.PI / 2;
      grab.position.set(x, seatY + 0.78, z - 0.23);
      interiorGroup.add(cushion, back, headrest, grab);
    }
  }

  // Indian right-hand-drive (+X) driver cab: dashboard, binnacle, driver seat, steering wheel
  const dash = addRoundedPanel(interiorGroup, halfW * 1.56, 0.34, 0.52, 0, dashY, dashZ, darkTrimMat, 0.05, 0.02);
  void dash;
  const cowl = addRoundedPanel(interiorGroup, 0.46, 0.18, 0.26, 0.56, dashY + 0.22, dashZ - 0.04, darkTrimMat, 0.04, 0.015);
  void cowl;

  // Steering column & tilted wheel rim (with 3 spokes)
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.56, 12), darkTrimMat);
  col.rotation.x = -0.78;
  col.position.set(0.56, dashY + 0.26, dashZ - 0.28);
  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.024, 12, 24), rubberMat);
  wheelRim.position.set(0.56, dashY + 0.44, dashZ - 0.48);
  wheelRim.rotation.x = -0.78;
  const wheelHub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 14), darkTrimMat);
  wheelHub.position.copy(wheelRim.position);
  wheelHub.rotation.x = -0.78 + Math.PI / 2;
  interiorGroup.add(col, wheelRim, wheelHub);

  // Driver high-back seat
  const dBase = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 0.46), seatMat);
  dBase.position.set(0.56, seatY + 0.02, driverZ);
  const dBack = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.72, 0.11), seatMat);
  dBack.position.set(0.56, seatY + 0.40, driverZ - 0.20);
  dBack.rotation.x = -0.10;
  interiorGroup.add(dBase, dBack);

  parent.add(interiorGroup);
}

function addTaillightCluster(parent, x, y, z, w = 0.22, h = 0.44, vertical = true) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  addRoundedPanel(g, w, h, 0.06, 0, 0, 0, darkTrimMat, 0.025, 0.012);
  if (vertical) {
    const tail = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, h * 0.38, 0.025), taillightMat);
    tail.position.set(0, h * 0.22, -0.024);
    const turn = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, h * 0.18, 0.025), amberMat);
    turn.position.set(0, -h * 0.08, -0.024);
    const rev = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, h * 0.14, 0.025), reverseLightMat);
    rev.position.set(0, -h * 0.28, -0.024);
    g.add(tail, turn, rev);
  } else {
    const tail = new THREE.Mesh(new THREE.BoxGeometry(w * 0.46, h * 0.64, 0.025), taillightMat);
    tail.position.set(-w * 0.18, 0, -0.024);
    const turn = new THREE.Mesh(new THREE.BoxGeometry(w * 0.20, h * 0.64, 0.025), amberMat);
    turn.position.set(w * 0.18, 0, -0.024);
    const rev = new THREE.Mesh(new THREE.BoxGeometry(w * 0.14, h * 0.50, 0.025), reverseLightMat);
    rev.position.set(w * 0.36, 0, -0.024);
    g.add(tail, turn, rev);
  }
  parent.add(g);
}

function addMudflap(parent, x, y, z, w = 0.38, h = 0.30) {
  const flap = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.032), rubberMat);
  flap.position.set(x, y, z);
  flap.rotation.x = 0.08;
  parent.add(flap);
}

function addFuelTank(parent, side, x, y, z, length = 1.25, radius = 0.25, mat = darkTrimMat) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 18), mat);
  tank.rotation.x = Math.PI / 2;
  tank.castShadow = true;
  g.add(tank);
  for (const dz of [-length * 0.32, length * 0.32]) {
    const strap = new THREE.Mesh(new THREE.TorusGeometry(radius + 0.008, 0.016, 6, 18), chromeMat);
    strap.position.z = dz;
    g.add(strap);
  }
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.06, 12), chromeMat);
  cap.position.set(side * radius * 0.35, radius * 0.92, length * 0.24);
  g.add(cap);
  parent.add(g);
}

function addExhaustPipe(parent, x, y, z, length = 0.85, vertical = false) {
  if (vertical) {
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.056, length, 12), exhaustMat);
    stack.position.set(x, y + length / 2, z);
    const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, length * 0.56, 12), brushedSteelMat);
    shield.position.set(x, y + length * 0.38, z);
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.16, 12), chromeMat);
    tip.position.set(x, y + length + 0.04, z - 0.04);
    tip.rotation.x = -0.45;
    parent.add(stack, shield, tip);
  } else {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, length, 12), exhaustMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(x, y, z);
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.18, 12), chromeMat);
    tip.rotation.x = Math.PI / 2 + 0.22;
    tip.position.set(x, y - 0.02, z - length / 2 - 0.06);
    parent.add(pipe, tip);
  }
}

function addChassisRails(parent, halfWidth, length, y = 0.44, zOffset = 0) {
  for (const s of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.20, length), chassisMat);
    rail.position.set(s * halfWidth, y, zOffset);
    rail.castShadow = true;
    parent.add(rail);
  }
  const crossCount = Math.max(4, Math.floor(length / 1.6));
  for (let i = 0; i <= crossCount; i++) {
    const z = zOffset - length / 2 + (i / crossCount) * length;
    const cross = new THREE.Mesh(new THREE.BoxGeometry(halfWidth * 2, 0.12, 0.10), chassisMat);
    cross.position.set(0, y, z);
    parent.add(cross);
  }
}

function addAxle(parent, width, y, z) {
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, width, 10), chassisMat);
  axle.rotation.z = Math.PI / 2;
  axle.position.set(0, y, z);
  parent.add(axle);
}

// ---------------------------------------------------------------------------
// BUS BUILDERS (typeIndex 0..3)
// ---------------------------------------------------------------------------

function buildCityTransitBus(paintHex) {
  const group = new THREE.Group();
  const wheels = [];
  const primary = paintHex ?? 0xc8242b; // rich transit red
  const cream = 0xf4eee0;
  const redMat = makeClearcoatPaint(primary, 0.20, 0.38, 1.0);
  const creamMat = makeClearcoatPaint(cream, 0.24, 0.12, 0.92);
  const goldTrimMat = makeClearcoatPaint(0xe8a825, 0.24, 0.55, 0.9);

  const halfW = 1.26;
  const wheelR = 0.48;
  const frontZ = 3.05;
  const rearZ = -2.45;

  // Lower sculpted low-floor skirt shell
  const lowerGeo = extrudeSideProfile([
    [-4.75, 0.36], [4.62, 0.34], [4.78, 0.54], [4.80, 1.26],
    [-4.80, 1.26], [-4.80, 0.52],
  ], halfW * 2, 0.09, 7);
  const lowerMesh = new THREE.Mesh(lowerGeo, redMat);
  lowerMesh.castShadow = true;
  lowerMesh.receiveShadow = true;
  group.add(lowerMesh);

  // Upper cream greenhouse / roof body
  const upperGeo = extrudeSideProfile([
    [-4.76, 1.24], [4.76, 1.24], [4.66, 2.74], [4.42, 3.04],
    [-4.54, 3.06], [-4.76, 2.80],
  ], halfW * 2 - 0.02, 0.09, 7);
  const upperMesh = new THREE.Mesh(upperGeo, creamMat);
  upperMesh.castShadow = true;
  upperMesh.receiveShadow = true;
  group.add(upperMesh);

  // Bold gold accent pinstripe along beltline
  for (const s of [-1, 1]) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.075, 9.24), goldTrimMat);
    stripe.position.set(s * (halfW + 0.005), 1.26, 0);
    group.add(stripe);
  }
  const frontStripe = new THREE.Mesh(new THREE.BoxGeometry(halfW * 1.98, 0.075, 0.04), goldTrimMat);
  frontStripe.position.set(0, 1.26, 4.78);
  group.add(frontStripe);

  // Panoramic dark window band + mullions on both sides
  for (const s of [-1, 1]) {
    // Glass strip
    const winW = s === -1 ? 6.10 : 8.60;
    const winZ = s === -1 ? -1.12 : 0.0;
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.12, winW), glassMat);
    win.position.set(s * (halfW + 0.002), 2.02, winZ);
    group.add(win);

    // Dark recessed window surround border
    const borderTop = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.08, 8.84), darkTrimMat);
    borderTop.position.set(s * (halfW + 0.003), 2.58, 0.0);
    const borderBot = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.08, 8.84), darkTrimMat);
    borderBot.position.set(s * (halfW + 0.003), 1.44, 0.0);
    group.add(borderTop, borderBot);

    // Vertical mullions / pillars
    for (let z = -3.9; z <= 3.9; z += 1.3) {
      if (s === -1 && (z > 1.7 && z < 4.2)) continue; // front door space
      if (s === -1 && (z > -0.7 && z < 0.7)) continue; // mid door space
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.055, 1.18, 0.11), darkTrimMat);
      pillar.position.set(s * (halfW + 0.006), 2.01, z);
      group.add(pillar);
    }

    // Subtle interior seats visible behind glass
    for (let z = -3.8; z <= 3.2; z += 0.92) {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.62, 0.36), seatInteriorMat);
      seat.position.set(s * 0.76, 1.56, z);
      group.add(seat);
    }
  }

  // Dual bi-fold passenger doors on Indian curbside (-X)
  for (const dz of [3.85, 0.08]) {
    addRoundedPanel(group, 0.08, 2.18, 1.18, -halfW + 0.005, 1.48, dz, darkTrimMat, 0.03, 0.015);
    // Split leaf glass panels + center rubber seam
    for (const leaf of [-0.28, 0.28]) {
      const leafGlass = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.72, 0.44), darkGlassMat);
      leafGlass.position.set(-halfW - 0.012, 1.54, dz + leaf);
      group.add(leafGlass);
    }
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.055, 2.08, 0.04), rubberMat);
    seam.position.set(-halfW - 0.012, 1.48, dz);
    group.add(seam);
    // Red lower kickplate & yellow grab rail inside
    const kick = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.36, 1.06), redMat);
    kick.position.set(-halfW - 0.008, 0.62, dz);
    group.add(kick);
  }

  // Wrap-around front panoramic windshield + visible interior seats & driver cab
  addBusInteriorCabin(group, halfW, {
    seatY: 1.48,
    seatStartZ: -3.8,
    seatEndZ: 2.2,
    seatStepZ: 1.05,
    driverZ: 3.65,
    dashZ: 4.30,
    dashY: 1.40,
  });
  const wind = new THREE.Mesh(new THREE.BoxGeometry(halfW * 1.88, 1.38, 0.08), glassMat);
  wind.position.set(0, 2.04, 4.74);
  wind.rotation.x = -0.05;
  group.add(wind);

  // LED destination board above windshield
  const ledTex = makeLedBoardTexture('402  EXPRESS', '#ffb32b', '#0d1015', 'CENTRAL • CITY RING');
  const ledMat = new THREE.MeshBasicMaterial({ map: ledTex });
  addRoundedPanel(group, 1.92, 0.34, 0.08, 0, 2.74, 4.68, darkTrimMat, 0.04, 0.015);
  const ledScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.78, 0.26), ledMat);
  ledScreen.position.set(0, 2.74, 4.725);
  group.add(ledScreen);

  // Dual front wipers
  addWiper(group, -0.52, 1.40, 4.79, 0.88, 0.18);
  addWiper(group, 0.48, 1.40, 4.79, 0.88, -0.18);

  // Front grille, heavy bumper, multi-element headlamps, plate
  addRoundedPanel(group, halfW * 1.98, 0.34, 0.24, 0, 0.52, 4.78, darkTrimMat, 0.06, 0.025, true);
  addRoundedPanel(group, 1.18, 0.26, 0.08, 0, 0.92, 4.79, darkTrimMat, 0.03, 0.015);
  for (let i = -1; i <= 1; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.032, 0.04), chromeMat);
    slat.position.set(0, 0.92 + i * 0.072, 4.82);
    group.add(slat);
  }
  addMultiHeadlamp(group, -0.92, 0.88, 4.79, 0.42, 0.18, { drl: 'white', side: -1 });
  addMultiHeadlamp(group, 0.92, 0.88, 4.79, 0.42, 0.18, { drl: 'white', side: 1 });
  addLicensePlate(group, 0, 0.52, 4.91, 0, 'DL 01 TC 4021', false, true, 1.05);

  // Rear fascia: tinted rear window, engine vents, taillight clusters, bumper
  const rearWin = new THREE.Mesh(new THREE.BoxGeometry(halfW * 1.66, 0.90, 0.06), darkGlassMat);
  rearWin.position.set(0, 2.24, -4.74);
  group.add(rearWin);
  for (let i = 0; i < 4; i++) {
    const vent = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.045, 0.05), darkTrimMat);
    vent.position.set(0, 1.02 - i * 0.11, -4.80);
    group.add(vent);
  }
  addRoundedPanel(group, halfW * 1.98, 0.34, 0.22, 0, 0.52, -4.78, darkTrimMat, 0.06, 0.025, true);
  addTaillightCluster(group, -1.04, 1.08, -4.79, 0.22, 0.50, true);
  addTaillightCluster(group, 1.04, 1.08, -4.79, 0.22, 0.50, true);
  addLicensePlate(group, 0, 0.54, -4.90, Math.PI, 'DL 01 TC 4021', false, true, 1.05);

  // Roof AC condenser pod & hatch
  addRoundedPanel(group, 1.66, 0.28, 2.85, 0, 3.16, 0.15, creamMat, 0.08, 0.03, true);
  for (const s of [-1, 1]) {
    const louver = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 2.15), darkTrimMat);
    louver.position.set(s * 0.82, 3.16, 0.15);
    group.add(louver);
  }
  addRoundedPanel(group, 0.84, 0.10, 0.84, 0, 3.10, -2.65, darkTrimMat, 0.04, 0.02);

  // Wing mirrors
  addWingMirror(group, -1, -halfW, 2.24, 4.48, 0.32, 0.48, 0.16);
  addWingMirror(group, 1, halfW, 2.24, 4.48, 0.32, 0.48, 0.16);

  // Undercarriage, fuel tank, exhaust & mudflaps
  addChassisRails(group, 0.62, 8.6, 0.42, 0);
  addAxle(group, halfW * 1.85, wheelR, frontZ);
  addAxle(group, halfW * 1.85, wheelR, rearZ);
  addFuelTank(group, 1, 0.92, 0.48, 0.65, 1.45, 0.24);
  addExhaustPipe(group, -0.78, 0.36, -4.15, 0.95, false);

  for (const wz of [frontZ, rearZ]) {
    for (const s of [-1, 1]) {
      const w = buildHeavyWheel(wheelR, wz === rearZ ? 0.46 : 0.28, {
        isDual: wz === rearZ,
        rimHex: 0xcbd2dc,
      });
      w.position.set(s * (halfW - 0.16), wheelR, wz);
      group.add(w);
      wheels.push(w);
      addMudflap(group, s * (halfW - 0.18), 0.34, wz - wheelR - 0.10, 0.42, 0.34);
    }
  }

  return { group, wheels, kind: 'bus_city' };
}

function buildElectricFeederBus(paintHex) {
  const group = new THREE.Group();
  const wheels = [];
  const primary = paintHex ?? 0xf3f7fa; // pearl white EV body
  const cyanHex = 0x16b8c4;
  const bodyMat = makeClearcoatPaint(primary, 0.16, 0.25, 1.0);
  const cyanMat = makeClearcoatPaint(cyanHex, 0.18, 0.45, 1.0);
  const darkBandMat = makeClearcoatPaint(0x161b24, 0.18, 0.35, 1.0);

  const halfW = 1.20;
  const wheelR = 0.45;
  const frontZ = 2.68;
  const rearZ = -2.18;

  // Aerodynamic beveled EV shell with raked nose
  const bodyGeo = extrudeSideProfile([
    [-4.18, 0.36], [4.02, 0.34], [4.26, 0.72], [4.22, 1.38],
    [3.88, 2.74], [3.55, 2.98], [-3.94, 3.00], [-4.18, 2.74],
  ], halfW * 2, 0.11, 7);
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Cyan lower aerodynamic skirt accent & sweeping waist wave
  for (const s of [-1, 1]) {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.24, 8.05), cyanMat);
    skirt.position.set(s * (halfW + 0.005), 0.56, -0.02);
    const wave = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.11, 7.65), cyanMat);
    wave.position.set(s * (halfW + 0.006), 1.26, -0.10);
    wave.rotation.x = 0.018;
    group.add(skirt, wave);

    // Flush black panoramic window band
    const winBand = new THREE.Mesh(new THREE.BoxGeometry(0.045, 1.18, 7.36), darkBandMat);
    winBand.position.set(s * (halfW + 0.002), 1.98, -0.22);
    group.add(winBand);

    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.98, s === -1 ? 5.65 : 6.96), glassMat);
    glass.position.set(s * (halfW + 0.005), 1.98, s === -1 ? -0.92 : -0.18);
    group.add(glass);

    // Slim flush mullions
    for (let z = -3.1; z <= 2.6; z += 1.4) {
      if (s === -1 && z > 1.8) continue;
      const mull = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.02, 0.07), darkTrimMat);
      mull.position.set(s * (halfW + 0.008), 1.98, z);
      group.add(mull);
    }

    // Side charging flap seam
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.34, 0.42), darkTrimMat);
    flap.position.set(s * (halfW + 0.006), 0.96, -3.35);
    if (s === 1) group.add(flap);
  }

  // Single wide plug-sliding EV entry door on curbside (-X)
  addRoundedPanel(group, 0.07, 2.12, 1.16, -halfW + 0.004, 1.48, 2.86, darkBandMat, 0.03, 0.014);
  const dGlass = new THREE.Mesh(new THREE.BoxGeometry(0.045, 1.70, 0.92), darkGlassMat);
  dGlass.position.set(-halfW - 0.014, 1.54, 2.86);
  const ledEntry = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.045, 1.04), drlCyanMat);
  ledEntry.position.set(-halfW - 0.012, 0.44, 2.86);
  group.add(dGlass, ledEntry);

  // Raked panoramic windshield + visible interior seats & driver cab
  addBusInteriorCabin(group, halfW, {
    seatY: 1.48,
    seatStartZ: -3.2,
    seatEndZ: 2.1,
    seatStepZ: 0.98,
    driverZ: 3.05,
    dashZ: 3.62,
    dashY: 1.40,
  });
  const wind = new THREE.Mesh(new THREE.BoxGeometry(halfW * 1.82, 1.38, 0.08), darkGlassMat);
  wind.position.set(0, 2.02, 4.02);
  wind.rotation.x = -0.22;
  group.add(wind);

  // Green LED destination board
  const ledTex = makeLedBoardTexture('E-07  ELECTRIC', '#48ff99', '#0b1015', 'ZERO EMISSION FEEDER');
  addRoundedPanel(group, 1.78, 0.30, 0.08, 0, 2.66, 3.88, darkBandMat, 0.04, 0.015);
  const ledScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.66, 0.22), new THREE.MeshBasicMaterial({ map: ledTex }));
  ledScreen.position.set(0, 2.66, 3.925);
  ledScreen.rotation.x = -0.18;
  group.add(ledScreen);

  // Grilleless sleek EV front fascia + glowing cyan light bar
  addRoundedPanel(group, halfW * 1.84, 0.46, 0.14, 0, 0.98, 4.20, darkBandMat, 0.06, 0.02);
  const lightBar = new THREE.Mesh(new THREE.BoxGeometry(halfW * 1.72, 0.055, 0.04), drlCyanMat);
  lightBar.position.set(0, 1.12, 4.28);
  group.add(lightBar);

  addMultiHeadlamp(group, -0.86, 0.86, 4.24, 0.38, 0.16, { drl: 'cyan', cool: true, side: -1 });
  addMultiHeadlamp(group, 0.86, 0.86, 4.24, 0.38, 0.16, { drl: 'cyan', cool: true, side: 1 });
  addRoundedPanel(group, halfW * 1.94, 0.28, 0.22, 0, 0.48, 4.18, darkTrimMat, 0.06, 0.022, true);
  addLicensePlate(group, 0, 0.50, 4.30, 0, 'DL 51 EV 0712', true, false, 1.0);
  addWiper(group, -0.44, 1.40, 4.18, 0.82, 0.20);
  addWiper(group, 0.44, 1.40, 4.18, 0.82, -0.20);

  // Rear fascia
  const rearWin = new THREE.Mesh(new THREE.BoxGeometry(halfW * 1.62, 0.88, 0.06), darkGlassMat);
  rearWin.position.set(0, 2.20, -4.16);
  group.add(rearWin);
  const rearLightBar = new THREE.Mesh(new THREE.BoxGeometry(halfW * 1.66, 0.06, 0.04), taillightMat);
  rearLightBar.position.set(0, 1.24, -4.19);
  group.add(rearLightBar);
  addTaillightCluster(group, -0.98, 1.06, -4.17, 0.20, 0.42, true);
  addTaillightCluster(group, 0.98, 1.06, -4.17, 0.20, 0.42, true);
  addRoundedPanel(group, halfW * 1.94, 0.28, 0.20, 0, 0.48, -4.16, darkTrimMat, 0.06, 0.022, true);
  addLicensePlate(group, 0, 0.50, -4.27, Math.PI, 'DL 51 EV 0712', true, false, 1.0);

  // Sculpted roof battery pack fairings (dual aero shrouds + cyan status strip)
  for (const bz of [1.25, -1.65]) {
    const pod = new THREE.Mesh(
      extrudeSideProfile([
        [-1.35, 2.98], [1.35, 2.98], [1.05, 3.24], [-1.05, 3.24],
      ], 1.78, 0.08, 7),
      bodyMat
    );
    pod.position.z = bz;
    pod.castShadow = true;
    group.add(pod);
    for (const s of [-1, 1]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.04, 1.78), drlCyanMat);
      strip.position.set(s * 0.90, 3.09, bz);
      group.add(strip);
    }
  }

  addWingMirror(group, -1, -halfW, 2.18, 3.74, 0.30, 0.42, 0.14);
  addWingMirror(group, 1, halfW, 2.18, 3.74, 0.30, 0.42, 0.14);

  addChassisRails(group, 0.58, 7.6, 0.40, 0);
  addAxle(group, halfW * 1.82, wheelR, frontZ);
  addAxle(group, halfW * 1.82, wheelR, rearZ);

  for (const wz of [frontZ, rearZ]) {
    for (const s of [-1, 1]) {
      const w = buildHeavyWheel(wheelR, wz === rearZ ? 0.44 : 0.26, {
        isDual: wz === rearZ,
        alloy: true,
        rimHex: 0xdce4ee,
        accentHex: cyanHex,
      });
      w.position.set(s * (halfW - 0.15), wheelR, wz);
      group.add(w);
      wheels.push(w);
      addMudflap(group, s * (halfW - 0.17), 0.32, wz - wheelR - 0.09, 0.38, 0.30);
    }
  }

  return { group, wheels, kind: 'bus_ev' };
}

function buildHighwaySleeperCoach(paintHex) {
  const group = new THREE.Group();
  const wheels = [];
  const primary = paintHex ?? 0x16427a; // luxury sapphire touring blue
  const silverHex = 0xd6dde6;
  const goldHex = 0xd9a845;
  const bodyMat = makeClearcoatPaint(primary, 0.16, 0.58, 1.0);
  const silverMat = makeClearcoatPaint(silverHex, 0.18, 0.72, 1.0);
  const goldMat = makeClearcoatPaint(goldHex, 0.20, 0.68, 1.0);

  const halfW = 1.29;
  const wheelR = 0.52;
  const frontZ = 3.55;
  const rearZ1 = -2.35;
  const rearZ2 = -3.55; // triple-axle touring coach!

  // Tall sculpted touring coach silhouette
  const shellGeo = extrudeSideProfile([
    [-5.52, 0.44], [5.40, 0.42], [5.60, 0.78], [5.58, 1.65],
    [5.36, 3.24], [4.98, 3.68], [-5.28, 3.68], [-5.56, 3.42],
  ], halfW * 2, 0.11, 7);
  const shell = new THREE.Mesh(shellGeo, bodyMat);
  shell.castShadow = true;
  shell.receiveShadow = true;
  group.add(shell);

  // Silver & gold dynamic touring livery stripes along flanks
  for (const s of [-1, 1]) {
    const sStripe = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 10.65), silverMat);
    sStripe.position.set(s * (halfW + 0.004), 1.62, -0.02);
    const gStripe = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.07, 10.45), goldMat);
    gStripe.position.set(s * (halfW + 0.006), 1.78, -0.02);
    group.add(sStripe, gStripe);

    // Tall upper sleeper window ribbon with curtains inside
    const winGlass = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.38, 10.25), darkGlassMat);
    winGlass.position.set(s * (halfW + 0.002), 2.72, -0.08);
    group.add(winGlass);

    for (let z = -4.6; z <= 4.4; z += 1.5) {
      const mull = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.42, 0.08), darkTrimMat);
      mull.position.set(s * (halfW + 0.005), 2.72, z);
      group.add(mull);
      // Subtle sleeper curtain edge
      const curt = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.18, 0.18), curtainMat);
      curt.position.set(s * (halfW - 0.09), 2.70, z + 0.22);
      group.add(curt);
    }

    // Recessed underfloor luggage bay doors between front & rear axles
    for (let b = 0; b < 3; b++) {
      const bz = -1.2 + b * 1.42;
      addRoundedPanel(group, 0.05, 0.92, 1.32, s * (halfW - 0.015), 1.00, bz, bodyMat, 0.03, 0.01);
      // Dark seam border
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.94, 0.03), darkTrimMat);
      seam.position.set(s * (halfW - 0.008), 1.00, bz - 0.66);
      group.add(seam);
      // Recessed latch handle
      const latch = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.16), chromeMat);
      latch.position.set(s * (halfW + 0.012), 0.72, bz);
      group.add(latch);
    }
  }

  // Touring passenger door on left front (-X)
  addRoundedPanel(group, 0.08, 2.38, 0.94, -halfW + 0.005, 1.66, 4.62, darkTrimMat, 0.03, 0.015);
  const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.045, 1.80, 0.74), darkGlassMat);
  doorGlass.position.set(-halfW - 0.012, 1.82, 4.62);
  group.add(doorGlass);

  // Huge wrap-around panoramic windshield
  const wind = new THREE.Mesh(new THREE.BoxGeometry(halfW * 1.90, 1.78, 0.10), darkGlassMat);
  wind.position.set(0, 2.48, 5.44);
  wind.rotation.x = -0.10;
  group.add(wind);

  // Sweeping brow LED board
  const ledTex = makeLedBoardTexture('HIGHWAY SLEEPER', '#6cf0ff', '#0b1018', 'LUXURY AC COACH');
  addRoundedPanel(group, 2.02, 0.34, 0.08, 0, 3.44, 5.18, darkTrimMat, 0.04, 0.015);
  const ledScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.88, 0.26), new THREE.MeshBasicMaterial({ map: ledTex }));
  ledScreen.position.set(0, 3.44, 5.225);
  ledScreen.rotation.x = -0.16;
  group.add(ledScreen);

  // Front fascia, chrome grille bars, headlamps, bumper, wipers
  addRoundedPanel(group, halfW * 1.98, 0.38, 0.24, 0, 0.62, 5.56, darkTrimMat, 0.06, 0.025, true);
  addRoundedPanel(group, 1.24, 0.32, 0.08, 0, 1.08, 5.56, darkTrimMat, 0.03, 0.015);
  for (let i = 0; i < 4; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.028, 0.04), chromeMat);
    bar.position.set(0, 0.96 + i * 0.08, 5.595);
    group.add(bar);
  }
  addMultiHeadlamp(group, -0.96, 1.02, 5.56, 0.44, 0.18, { drl: 'white', cool: true, side: -1 });
  addMultiHeadlamp(group, 0.96, 1.02, 5.56, 0.44, 0.18, { drl: 'white', cool: true, side: 1 });
  addWiper(group, -0.52, 1.62, 5.56, 0.96, 0.20);
  addWiper(group, 0.52, 1.62, 5.56, 0.96, -0.20);
  addBusInteriorCabin(group, halfW, {
    seatY: 2.12,
    seatStartZ: -4.4,
    seatEndZ: 3.5,
    seatStepZ: 1.12,
    driverZ: 4.30,
    dashZ: 4.92,
    dashY: 1.72,
  });
  addLicensePlate(group, 0, 0.62, 5.69, 0, 'RJ 14 SC 8899', false, true, 1.05);

  // Rear fascia: tall engine louvers, sculpted rear aerodynamic wing/spoiler
  const rearWin = new THREE.Mesh(new THREE.BoxGeometry(halfW * 1.72, 1.05, 0.06), darkGlassMat);
  rearWin.position.set(0, 2.84, -5.50);
  group.add(rearWin);
  for (let i = 0; i < 5; i++) {
    const vent = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.045, 0.05), darkTrimMat);
    vent.position.set(0, 1.24 - i * 0.10, -5.54);
    group.add(vent);
  }
  // Rear aerodynamic wing on dual pylons
  for (const sx of [-0.95, 0.95]) {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.28, 0.34), bodyMat);
    pylon.position.set(sx, 3.78, -5.22);
    group.add(pylon);
  }
  const wing = addRoundedPanel(group, 2.48, 0.09, 0.42, 0, 3.92, -5.32, silverMat, 0.03, 0.02, true);
  wing.rotation.x = 0.18;

  addRoundedPanel(group, halfW * 1.98, 0.36, 0.22, 0, 0.62, -5.54, darkTrimMat, 0.06, 0.025, true);
  addTaillightCluster(group, -1.06, 1.24, -5.54, 0.22, 0.56, true);
  addTaillightCluster(group, 1.06, 1.24, -5.54, 0.22, 0.56, true);
  addLicensePlate(group, 0, 0.62, -5.66, Math.PI, 'RJ 14 SC 8899', false, true, 1.05);

  // Twin roof AC pods & amber roofline marker lights
  for (const az of [1.85, -2.15]) {
    addRoundedPanel(group, 1.72, 0.28, 2.45, 0, 3.78, az, silverMat, 0.08, 0.03, true);
  }
  for (const mx of [-1.05, -0.52, 0.52, 1.05]) {
    const fMarker = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.05, 0.05), amberMat);
    fMarker.position.set(mx, 3.66, 5.04);
    const rMarker = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.05, 0.05), taillightMat);
    rMarker.position.set(mx, 3.66, -5.32);
    group.add(fMarker, rMarker);
  }

  // Long forward-swept coach wing mirrors
  addWingMirror(group, -1, -halfW, 2.52, 5.20, 0.38, 0.52, 0.18, { armFwd: 0.34, chromeArm: true });
  addWingMirror(group, 1, halfW, 2.52, 5.20, 0.38, 0.52, 0.18, { armFwd: 0.34, chromeArm: true });

  addChassisRails(group, 0.64, 10.4, 0.46, 0);
  addAxle(group, halfW * 1.85, wheelR, frontZ);
  addAxle(group, halfW * 1.85, wheelR, rearZ1);
  addAxle(group, halfW * 1.85, wheelR, rearZ2);
  addExhaustPipe(group, -0.82, 0.38, -4.85, 0.95, false);

  for (const wz of [frontZ, rearZ1, rearZ2]) {
    const isDual = wz === rearZ1;
    for (const s of [-1, 1]) {
      const w = buildHeavyWheel(wheelR, isDual ? 0.48 : 0.30, {
        isDual,
        alloy: true,
        rimHex: 0xe2e8f0,
      });
      w.position.set(s * (halfW - 0.16), wheelR, wz);
      group.add(w);
      wheels.push(w);
      addMudflap(group, s * (halfW - 0.18), 0.36, wz - wheelR - 0.10, 0.44, 0.36);
    }
  }

  return { group, wheels, kind: 'bus_coach' };
}

function buildSchoolBus(paintHex) {
  const group = new THREE.Group();
  const wheels = [];
  const primary = paintHex ?? 0xf2b718; // heritage marigold school yellow
  const yellowMat = makeClearcoatPaint(primary, 0.22, 0.25, 0.96);
  const roofWhiteMat = makeClearcoatPaint(0xf5f4ef, 0.28, 0.12, 0.85);
  const stripeBlackMat = makeClearcoatPaint(0x181b22, 0.28, 0.22, 0.75);

  const halfW = 1.22;
  const wheelR = 0.47;
  const frontZ = 2.82;
  const rearZ = -2.28;

  // Classic upright beveled school bus body
  const lowerGeo = extrudeSideProfile([
    [-4.28, 0.42], [4.18, 0.42], [4.32, 0.72], [4.32, 2.74],
    [4.12, 3.04], [-4.08, 3.04], [-4.28, 2.78],
  ], halfW * 2, 0.10, 7);
  const body = new THREE.Mesh(lowerGeo, yellowMat);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Heat-reflective white roof crown cap
  addRoundedPanel(group, halfW * 1.88, 0.14, 8.02, 0, 3.04, 0.02, roofWhiteMat, 0.06, 0.03);

  // Iconic black waist stripe & steel rub rails
  for (const s of [-1, 1]) {
    const blackStripe = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.18, 8.32), stripeBlackMat);
    blackStripe.position.set(s * (halfW + 0.005), 1.38, 0.0);
    const railLow = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.07, 8.20), stripeBlackMat);
    railLow.position.set(s * (halfW + 0.008), 0.90, 0.0);
    group.add(blackStripe, railLow);

    // Classic horizontal school bus windows with mullions + safety horizontal bars
    const wLen = s === -1 ? 6.18 : 7.62;
    const wZ = s === -1 ? -0.92 : -0.06;
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.96, wLen), glassMat);
    glass.position.set(s * (halfW + 0.002), 2.16, wZ);
    group.add(glass);

    for (let z = -3.4; z <= 3.4; z += 1.12) {
      if (s === -1 && z > 2.2) continue;
      const mull = new THREE.Mesh(new THREE.BoxGeometry(0.055, 1.02, 0.09), yellowMat);
      mull.position.set(s * (halfW + 0.006), 2.16, z);
      group.add(mull);
    }
    // Signature horizontal school safety window bars
    for (const dy of [-0.14, 0.14]) {
      const sBar = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.026, wLen), chromeMat);
      sBar.position.set(s * (halfW + 0.028), 2.16 + dy, wZ);
      group.add(sBar);
    }

    // Side SCHOOL BUS banner
    const banTex = makeGrilleBannerTexture('SCHOOL BUS', '#f2b718', '#15181e');
    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(2.25, 0.28),
      new THREE.MeshBasicMaterial({ map: banTex })
    );
    banner.position.set(s * (halfW + 0.022), 1.60, -0.35);
    banner.rotation.y = s === 1 ? Math.PI / 2 : -Math.PI / 2;
    group.add(banner);
  }

  // Bi-fold entry door on curbside (-X) with safety grab bar
  addRoundedPanel(group, 0.08, 2.08, 1.06, -halfW + 0.004, 1.54, 3.24, darkTrimMat, 0.03, 0.015);
  for (const leaf of [-0.24, 0.24]) {
    const dg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.62, 0.38), darkGlassMat);
    dg.position.set(-halfW - 0.014, 1.58, 3.24 + leaf);
    group.add(dg);
  }
  const grab = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.85, 8), chromeMat);
  grab.position.set(-halfW - 0.04, 1.38, 2.66);
  group.add(grab);

  // Emergency exit door seam on rear right (+X)
  const emFrame = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.88, 0.86), stripeBlackMat);
  emFrame.position.set(halfW + 0.008, 1.68, -3.55);
  const emInner = new THREE.Mesh(new THREE.BoxGeometry(0.035, 1.80, 0.78), yellowMat);
  emInner.position.set(halfW + 0.009, 1.68, -3.55);
  group.add(emFrame, emInner);

  // Windshield + wipers + front "SCHOOL BUS" header
  const wind = new THREE.Mesh(new THREE.BoxGeometry(halfW * 1.82, 1.18, 0.08), glassMat);
  wind.position.set(0, 2.16, 4.28);
  group.add(wind);
  addWiper(group, -0.46, 1.60, 4.34, 0.76, 0.22);
  addWiper(group, 0.46, 1.60, 4.34, 0.76, -0.22);

  const headBan = new THREE.Mesh(
    new THREE.PlaneGeometry(1.76, 0.24),
    new THREE.MeshBasicMaterial({ map: makeGrilleBannerTexture('SCHOOL BUS', '#181b22', '#f7c52b') })
  );
  headBan.position.set(0, 2.86, 4.30);
  group.add(headBan);

  // Iconic front SAFETY BAR GRILLE & heavy steel bumper
  addRoundedPanel(group, 1.36, 0.56, 0.08, 0, 1.06, 4.30, darkTrimMat, 0.03, 0.015);
  for (let i = 0; i < 4; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.04, 0.04), chromeMat);
    slat.position.set(0, 0.86 + i * 0.13, 4.34);
    group.add(slat);
  }
  // Tubular protective crash guard bars across grille
  for (const s of [-0.62, 0.62]) {
    const upright = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.66, 10), stripeBlackMat);
    upright.position.set(s, 0.94, 4.48);
    group.add(upright);
  }
  for (const hy of [0.80, 1.04, 1.24]) {
    const crossBar = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 1.98, 10), stripeBlackMat);
    crossBar.rotation.z = Math.PI / 2;
    crossBar.position.set(0, hy, 4.48);
    group.add(crossBar);
  }
  addRoundedPanel(group, halfW * 2.02, 0.28, 0.24, 0, 0.54, 4.36, stripeBlackMat, 0.04, 0.02, true);
  addMultiHeadlamp(group, -0.92, 1.00, 4.32, 0.36, 0.18, { drl: 'white', side: -1 });
  addMultiHeadlamp(group, 0.92, 1.00, 4.32, 0.36, 0.18, { drl: 'white', side: 1 });
  addLicensePlate(group, 0, 0.54, 4.49, 0, 'DL 01 SB 1994', false, true, 1.0);

  // Raised dome roof hatch (center) + dual amber roof flashers (front & rear)
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.56, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.48),
    roofWhiteMat
  );
  dome.scale.set(1.0, 0.44, 1.25);
  dome.position.set(0, 3.09, 0.25);
  dome.castShadow = true;
  group.add(dome);
  const domeBase = new THREE.Mesh(new THREE.CylinderGeometry(0.60, 0.62, 0.08, 18), darkTrimMat);
  domeBase.scale.set(0.96, 1, 1.22);
  domeBase.position.set(0, 3.09, 0.25);
  group.add(domeBase);

  // Dual amber roof flashers front & rear
  for (const fz of [3.98, -3.98]) {
    for (const sx of [-0.90, 0.90]) {
      const fBase = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, 0.10, 12), darkTrimMat);
      fBase.position.set(sx, 3.12, fz);
      const lens = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), amberMat);
      lens.position.set(sx, 3.20, fz);
      group.add(fBase, lens);
    }
  }

  // Rear fascia + visible school bus interior seats & driver cab
  addBusInteriorCabin(group, halfW, {
    seatY: 1.62,
    seatStartZ: -3.3,
    seatEndZ: 2.1,
    seatStepZ: 0.98,
    driverZ: 3.15,
    dashZ: 3.82,
    dashY: 1.56,
  });
  const rearWin = new THREE.Mesh(new THREE.BoxGeometry(halfW * 1.56, 0.88, 0.06), glassMat);
  rearWin.position.set(0, 2.24, -4.24);
  group.add(rearWin);
  addRoundedPanel(group, halfW * 2.02, 0.28, 0.22, 0, 0.54, -4.32, stripeBlackMat, 0.04, 0.02, true);
  addTaillightCluster(group, -0.98, 1.12, -4.26, 0.20, 0.42, true);
  addTaillightCluster(group, 0.98, 1.12, -4.26, 0.20, 0.42, true);
  addLicensePlate(group, 0, 0.54, -4.44, Math.PI, 'DL 01 SB 1994', false, true, 1.0);

  // Folded stop-sign arm on right side (+X)
  const stopArm = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.03, 8), fireRedMat);
  stopArm.rotation.z = Math.PI / 2;
  stopArm.position.set(halfW + 0.03, 1.54, 2.65);
  group.add(stopArm);

  addWingMirror(group, -1, -halfW, 2.22, 4.02, 0.30, 0.42, 0.15);
  addWingMirror(group, 1, halfW, 2.22, 4.02, 0.30, 0.42, 0.15);

  addChassisRails(group, 0.60, 7.9, 0.44, 0);
  addAxle(group, halfW * 1.82, wheelR, frontZ);
  addAxle(group, halfW * 1.82, wheelR, rearZ);
  addFuelTank(group, 1, 0.88, 0.50, 0.45, 1.25, 0.23);
  addExhaustPipe(group, -0.74, 0.38, -3.72, 0.90, false);

  for (const wz of [frontZ, rearZ]) {
    for (const s of [-1, 1]) {
      const w = buildHeavyWheel(wheelR, wz === rearZ ? 0.44 : 0.27, {
        isDual: wz === rearZ,
        rimHex: 0xc2cbd6,
      });
      w.position.set(s * (halfW - 0.15), wheelR, wz);
      group.add(w);
      wheels.push(w);
      addMudflap(group, s * (halfW - 0.17), 0.34, wz - wheelR - 0.09, 0.40, 0.32);
    }
  }

  return { group, wheels, kind: 'bus_school' };
}

// ---------------------------------------------------------------------------
// TRUCK BUILDERS (typeIndex 0..2)
// ---------------------------------------------------------------------------

function buildMiniCargoTruck(paintHex) {
  const group = new THREE.Group();
  const wheels = [];
  const primary = paintHex ?? 0xebeef2; // classic crisp ivory-white mini-truck cab
  const cabMat = makeClearcoatPaint(primary, 0.20, 0.30, 1.0);
  const bedSteelMat = makeClearcoatPaint(0x30587c, 0.36, 0.40, 0.7);
  const woodMat = new THREE.MeshStandardMaterial({ name:'woodMat',
    map: makeWoodSlatsTexture('#9c683c', '#633c1c'),
    roughness: 0.86,
    metalness: 0.04,
  });

  const halfW = 0.82;
  const wheelR = 0.32;
  const frontZ = 1.32;
  const rearZ = -1.18;

  // Compact beveled forward-control cab
  const cabGeo = extrudeSideProfile([
    [0.52, 0.42], [2.04, 0.42], [2.18, 0.72], [2.16, 1.18],
    [1.82, 1.94], [1.56, 2.04], [0.56, 2.04], [0.52, 1.88],
  ], halfW * 2 - 0.04, 0.08, 7);
  const cab = new THREE.Mesh(cabGeo, cabMat);
  cab.castShadow = true;
  cab.receiveShadow = true;
  group.add(cab);

  // Raked windshield + single center wiper
  const wind = new THREE.Mesh(new THREE.BoxGeometry(halfW * 1.66, 0.74, 0.06), glassMat);
  wind.position.set(0, 1.54, 1.98);
  wind.rotation.x = -0.34;
  group.add(wind);
  addWiper(group, 0.02, 1.24, 2.10, 0.56, 0.26);

  // Side cab windows & door seams
  for (const s of [-1, 1]) {
    const sWin = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.58, 0.86), glassMat);
    sWin.position.set(s * (halfW - 0.015), 1.52, 1.24);
    group.add(sWin);
    const doorHandle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.14), darkTrimMat);
    doorHandle.position.set(s * (halfW + 0.004), 1.06, 0.88);
    group.add(doorHandle);
  }

  // Front grille, bumper, headlamps, plate
  addRoundedPanel(group, 0.94, 0.28, 0.06, 0, 0.86, 2.14, darkTrimMat, 0.025, 0.012);
  addRoundedPanel(group, halfW * 1.96, 0.22, 0.18, 0, 0.44, 2.14, darkTrimMat, 0.04, 0.018, true);
  addMultiHeadlamp(group, -0.58, 0.86, 2.13, 0.28, 0.14, { drl: 'white', side: -1 });
  addMultiHeadlamp(group, 0.58, 0.86, 2.13, 0.28, 0.14, { drl: 'white', side: 1 });
  addLicensePlate(group, 0, 0.44, 2.24, 0, 'MH 12 MT 3340', false, true, 0.82);

  // Wing mirrors
  addWingMirror(group, -1, -(halfW - 0.02), 1.46, 1.62, 0.18, 0.28, 0.10);
  addWingMirror(group, 1, halfW - 0.02, 1.46, 1.62, 0.18, 0.28, 0.10);

  // Chassis frame & steel/wood cargo bed
  addChassisRails(group, 0.42, 3.85, 0.40, -0.05);
  const bedFloor = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2.02, 0.10, 2.74), woodMat);
  bedFloor.position.set(0, 0.66, -0.88);
  bedFloor.castShadow = true;
  bedFloor.receiveShadow = true;
  group.add(bedFloor);

  // Ribbed drop-side steel rails + wooden upper slat boards + corner posts
  for (const s of [-1, 1]) {
    const steelSide = addRoundedPanel(group, 0.07, 0.44, 2.74, s * (halfW - 0.02), 0.90, -0.88, bedSteelMat, 0.02, 0.01, true);
    void steelSide;
    const woodRail = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.24, 2.70), woodMat);
    woodRail.position.set(s * (halfW - 0.02), 1.24, -0.88);
    group.add(woodRail);
    // Vertical stake posts
    for (const pz of [-2.22, -0.88, 0.44]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.08), darkTrimMat);
      post.position.set(s * (halfW - 0.01), 1.04, pz);
      group.add(post);
    }
  }
  // Front headboard & rear tailgate
  addRoundedPanel(group, halfW * 2.02, 0.72, 0.07, 0, 1.04, 0.46, bedSteelMat, 0.02, 0.01, true);
  addRoundedPanel(group, halfW * 2.02, 0.44, 0.07, 0, 0.90, -2.22, bedSteelMat, 0.02, 0.01, true);

  // Piled colorful Indian spice crates (chili red, turmeric saffron, cardamom green, indigo)
  const cratePalette = [0xc92c23, 0xe8a517, 0x2c8a4b, 0xd46a20, 0x9b3e2b, 0x26658c];
  const crates = [
    [-0.42, 0.94, -0.25, 0.62, 0.46, 0.64, 0],
    [0.34, 0.94, -0.22, 0.66, 0.46, 0.66, 1],
    [-0.36, 0.94, -1.04, 0.68, 0.48, 0.66, 2],
    [0.38, 0.94, -1.02, 0.62, 0.48, 0.68, 3],
    [-0.08, 0.94, -1.78, 0.88, 0.44, 0.56, 4],
    [-0.24, 1.40, -0.52, 0.66, 0.42, 0.62, 1],
    [0.30, 1.39, -0.66, 0.58, 0.40, 0.60, 0],
    [-0.10, 1.38, -1.32, 0.72, 0.40, 0.58, 5],
    [0.02, 1.76, -0.78, 0.56, 0.32, 0.56, 2],
  ];
  crates.forEach(([cx, cy, cz, cw, ch, cd, ci]) => {
    const cm = makeMattePaint(cratePalette[ci % cratePalette.length], 0.84, 0.04);
    const box = addRoundedPanel(group, cw, ch, cd, cx, cy, cz, cm, 0.025, 0.012, true);
    box.rotation.y = (ci % 3 - 1) * 0.05;
  });

  // Criss-crossing taut hemp tarp ropes over the cargo crates
  for (const rz of [-0.42, -1.12, -1.68]) {
    const rPts = [
      new THREE.Vector3(-(halfW + 0.02), 0.78, rz),
      new THREE.Vector3(-0.56, 1.62, rz),
      new THREE.Vector3(0, 1.94, rz),
      new THREE.Vector3(0.56, 1.62, rz),
      new THREE.Vector3(halfW + 0.02, 0.78, rz),
    ];
    const ropeGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rPts), 14, 0.018, 6, false);
    const rope = new THREE.Mesh(ropeGeo, ropeMat);
    group.add(rope);
  }

  // Rear lights, bumper, plate, mudflaps, tank, exhaust
  addRoundedPanel(group, halfW * 1.94, 0.16, 0.12, 0, 0.46, -2.24, darkTrimMat, 0.03, 0.015);
  addTaillightCluster(group, -0.60, 0.56, -2.24, 0.24, 0.13, false);
  addTaillightCluster(group, 0.60, 0.56, -2.24, 0.24, 0.13, false);
  addLicensePlate(group, 0, 0.46, -2.31, Math.PI, 'MH 12 MT 3340', false, true, 0.78);
  addFuelTank(group, 1, 0.56, 0.42, -0.15, 0.66, 0.14);
  addExhaustPipe(group, -0.46, 0.30, -1.85, 0.62, false);

  addAxle(group, halfW * 1.80, wheelR, frontZ);
  addAxle(group, halfW * 1.80, wheelR, rearZ);
  for (const wz of [frontZ, rearZ]) {
    for (const s of [-1, 1]) {
      const w = buildHeavyWheel(wheelR, wz === rearZ ? 0.28 : 0.20, {
        lugCount: 6,
        isDual: wz === rearZ,
        rimHex: 0xbac3cf,
      });
      w.position.set(s * (halfW - 0.12), wheelR, wz);
      group.add(w);
      wheels.push(w);
      addMudflap(group, s * (halfW - 0.13), 0.24, wz - wheelR - 0.06, 0.26, 0.22);
    }
  }

  return { group, wheels, kind: 'truck_mini' };
}

function buildDecoratedHighwayTruck(paintHex) {
  const group = new THREE.Group();
  const wheels = [];
  const primary = paintHex ?? 0xdf5820; // warm saffron-terracotta highway cab
  const cabMat = makeClearcoatPaint(primary, 0.22, 0.38, 1.0);
  const tealTrimMat = makeClearcoatPaint(0x0f7a73, 0.24, 0.35, 0.9);
  const woodMat = new THREE.MeshStandardMaterial({ name:'woodMat',
    map: makeWoodSlatsTexture('#8d5228', '#4f2b11'),
    roughness: 0.88,
    metalness: 0.05,
  });
  const canvasTarpMat = new THREE.MeshStandardMaterial({
    color: 0x3b5c3c, // weathered highway olive-green canvas
    roughness: 0.96,
    metalness: 0.02,
  });
  const folkMat = new THREE.MeshStandardMaterial({
    map: makeFolkCrownTexture('#e04d1f'),
    roughness: 0.38,
    metalness: 0.20,
  });

  const halfW = 1.23;
  const wheelR = 0.50;
  const frontZ = 2.65;
  const rearZ = -1.95;

  // Exposed heavy ladder chassis
  addChassisRails(group, 0.56, 7.25, 0.56, -0.05);

  // Sculpted cab body
  const cabGeo = extrudeSideProfile([
    [1.46, 0.62], [3.54, 0.62], [3.74, 0.96], [3.72, 1.62],
    [3.42, 2.74], [3.16, 2.88], [1.56, 2.88], [1.46, 2.68],
  ], halfW * 1.92, 0.10, 7);
  const cab = new THREE.Mesh(cabGeo, cabMat);
  cab.castShadow = true;
  cab.receiveShadow = true;
  group.add(cab);

  // Iconic ORNATE ARCHED PAINTED CAB CROWN (Taj/lotus folk-art inspired, zero brand text)
  const crownArch = new THREE.Mesh(
    extrudeSideProfile([
      [2.65, 2.86], [3.44, 2.86], [3.54, 3.24], [3.26, 3.58], [2.72, 3.54],
    ], halfW * 1.96, 0.06, 7),
    tealTrimMat
  );
  crownArch.castShadow = true;
  group.add(crownArch);

  const folkFront = new THREE.Mesh(new THREE.PlaneGeometry(halfW * 1.84, 0.56), folkMat);
  folkFront.position.set(0, 3.18, 3.55);
  folkFront.rotation.x = -0.18;
  group.add(folkFront);

  // Decorative brass trim band & crown finial orbs
  const brassBand = new THREE.Mesh(new THREE.BoxGeometry(halfW * 1.98, 0.075, 0.09), brassMat);
  brassBand.position.set(0, 2.88, 3.48);
  group.add(brassBand);
  for (const fx of [-0.92, -0.46, 0, 0.46, 0.92]) {
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), brassMat);
    finial.position.set(fx, 3.60, 3.28);
    group.add(finial);
  }
  // Dual chrome roof air horns
  for (const s of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.022, 0.46, 12), chromeMat);
    horn.rotation.x = Math.PI / 2;
    horn.position.set(s * 0.72, 3.46, 3.58);
    group.add(horn);
  }

  // Split classic windshield + dual wipers + brass surround
  for (const s of [-1, 1]) {
    const pane = new THREE.Mesh(new THREE.BoxGeometry(halfW * 0.80, 0.88, 0.06), glassMat);
    pane.position.set(s * 0.52, 2.24, 3.54);
    pane.rotation.x = -0.18;
    group.add(pane);
    addWiper(group, s * 0.50, 1.84, 3.64, 0.66, s * 0.16);
    // Decorative brass window sill trim
    const sill = new THREE.Mesh(new THREE.BoxGeometry(halfW * 0.82, 0.05, 0.08), brassMat);
    sill.position.set(s * 0.52, 1.78, 3.62);
    group.add(sill);
    // Side cab window
    const sWin = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.72, 1.10), glassMat);
    sWin.position.set(s * (halfW - 0.04), 2.20, 2.48);
    group.add(sWin);
  }

  // Ornate brass-trimmed radiator grille, heavy bumper, bullbar, round lamps
  addRoundedPanel(group, 1.38, 0.56, 0.08, 0, 1.24, 3.74, darkTrimMat, 0.04, 0.015);
  for (let i = 0; i < 4; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.042, 0.04), brassMat);
    bar.position.set(0, 1.04 + i * 0.13, 3.78);
    group.add(bar);
  }
  addRoundedPanel(group, halfW * 2.02, 0.30, 0.24, 0, 0.68, 3.78, tealTrimMat, 0.04, 0.02, true);
  // Decorative bullbar
  for (const s of [-0.62, 0.62]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.76, 10), brassMat);
    post.position.set(s, 1.02, 3.92);
    group.add(post);
  }
  for (const by of [0.88, 1.20]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 1.88, 10), brassMat);
    rail.rotation.z = Math.PI / 2;
    rail.position.set(0, by, 3.92);
    group.add(rail);
  }
  // Twin classic headlamps + amber fogs
  for (const s of [-1, 1]) {
    const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.10, 14), brassMat);
    housing.rotation.x = Math.PI / 2;
    housing.position.set(s * 0.92, 1.20, 3.74);
    const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 14), headlampMat);
    bulb.rotation.x = Math.PI / 2;
    bulb.position.set(s * 0.92, 1.20, 3.75);
    const fog = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.09, 12), amberMat);
    fog.rotation.x = Math.PI / 2;
    fog.position.set(s * 0.92, 0.92, 3.78);
    group.add(housing, bulb, fog);
  }
  addLicensePlate(group, 0, 0.68, 3.92, 0, 'UP 14 HT 7721', false, true, 1.05);

  // TALL WOODEN SLATTED CARGO BOX behind cab
  const boxLen = 4.95;
  const boxZ = -1.25;
  const boxBottomY = 0.88;
  const boxH = 1.98;
  const cargoBox = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2.0, boxH, boxLen), woodMat);
  cargoBox.position.set(0, boxBottomY + boxH / 2, boxZ);
  cargoBox.castShadow = true;
  cargoBox.receiveShadow = true;
  group.add(cargoBox);

  // Vertical steel ribs & corner painted brass braces
  for (const s of [-1, 1]) {
    for (let z = -3.65; z <= 1.15; z += 0.96) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.06, boxH + 0.06, 0.09), tealTrimMat);
      rib.position.set(s * (halfW + 0.015), boxBottomY + boxH / 2, z);
      group.add(rib);
    }
    const brassRail = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.08, boxLen + 0.06), brassMat);
    brassRail.position.set(s * (halfW + 0.018), boxBottomY + 0.08, boxZ);
    group.add(brassRail);
  }

  // Arched olive-green canvas tarp over top of wooden cargo box
  const tarpShape = new THREE.Shape();
  tarpShape.moveTo(-halfW - 0.04, 0);
  tarpShape.lineTo(-halfW - 0.04, 0.24);
  tarpShape.quadraticCurveTo(0, 1.06, halfW + 0.04, 0.24);
  tarpShape.lineTo(halfW + 0.04, 0);
  tarpShape.closePath();
  const tarpGeo = new THREE.ExtrudeGeometry(tarpShape, {
    depth: boxLen + 0.08,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 3,
  });
  tarpGeo.translate(0, 0, -(boxLen + 0.08) / 2);
  const tarp = new THREE.Mesh(tarpGeo, canvasTarpMat);
  tarp.position.set(0, boxBottomY + boxH - 0.04, boxZ);
  tarp.castShadow = true;
  tarp.receiveShadow = true;
  group.add(tarp);

  // Tarp tie-down rope loops along sides
  for (const s of [-1, 1]) {
    for (let z = -3.4; z <= 0.9; z += 0.86) {
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.82, 6), ropeMat);
      rope.position.set(s * (halfW + 0.045), boxBottomY + boxH - 0.34, z);
      group.add(rope);
    }
  }

  // Rear painted cargo doors + vertical locking bars + folk motif band + taillights
  const rearFolk = new THREE.Mesh(new THREE.PlaneGeometry(halfW * 1.92, 0.48), folkMat);
  rearFolk.position.set(0, boxBottomY + 0.38, boxZ - boxLen / 2 - 0.018);
  rearFolk.rotation.y = Math.PI;
  group.add(rearFolk);
  for (const sx of [-0.14, 0.14]) {
    const lockBar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, boxH - 0.14, 8), chromeMat);
    lockBar.position.set(sx, boxBottomY + boxH / 2, boxZ - boxLen / 2 - 0.03);
    group.add(lockBar);
  }
  addRoundedPanel(group, halfW * 1.98, 0.24, 0.16, 0, 0.56, -3.78, tealTrimMat, 0.03, 0.015);
  addTaillightCluster(group, -0.96, 0.68, -3.78, 0.30, 0.16, false);
  addTaillightCluster(group, 0.96, 0.68, -3.78, 0.30, 0.16, false);
  addLicensePlate(group, 0, 0.56, -3.87, Math.PI, 'UP 14 HT 7721', false, true, 1.0);

  // Wing mirrors, vertical exhaust stack behind cab, diesel tank
  addWingMirror(group, -1, -(halfW - 0.04), 2.34, 3.24, 0.34, 0.48, 0.16, { chromeArm: true });
  addWingMirror(group, 1, halfW - 0.04, 2.34, 3.24, 0.34, 0.48, 0.16, { chromeArm: true });
  addExhaustPipe(group, -(halfW - 0.04), 0.72, 1.32, 2.55, true);
  addFuelTank(group, 1, 0.88, 0.54, 0.42, 1.35, 0.24);

  addAxle(group, halfW * 1.85, wheelR, frontZ);
  addAxle(group, halfW * 1.85, wheelR, rearZ);
  for (const wz of [frontZ, rearZ]) {
    for (const s of [-1, 1]) {
      const w = buildHeavyWheel(wheelR, wz === rearZ ? 0.46 : 0.29, {
        isDual: wz === rearZ,
        rimHex: 0xc8c0ae,
        hubHex: 0x9c2c1c,
      });
      w.position.set(s * (halfW - 0.15), wheelR, wz);
      group.add(w);
      wheels.push(w);
      addMudflap(group, s * (halfW - 0.17), 0.34, wz - wheelR - 0.10, 0.42, 0.34);
    }
  }

  return { group, wheels, kind: 'truck_cargo' };
}

function buildTankerUtilityTruck(paintHex) {
  const group = new THREE.Group();
  const wheels = [];
  const primary = paintHex ?? 0x1d4e78; // industrial steel blue cab
  const cabMat = makeClearcoatPaint(primary, 0.18, 0.52, 1.0);
  const valveRedMat = makeClearcoatPaint(0xc92428, 0.25, 0.30, 0.9);

  const halfW = 1.23;
  const wheelR = 0.50;
  const frontZ = 2.75;
  const rearZ1 = -1.62;
  const rearZ2 = -2.86; // tandem rear axles!

  // Heavy chassis ladder rails
  addChassisRails(group, 0.56, 7.65, 0.54, -0.02);

  // Modern sculpted beveled industrial cab
  const cabGeo = extrudeSideProfile([
    [1.68, 0.60], [3.74, 0.60], [3.98, 0.98], [3.96, 1.68],
    [3.62, 2.78], [3.34, 2.94], [1.74, 2.94], [1.68, 2.70],
  ], halfW * 1.92, 0.10, 7);
  const cab = new THREE.Mesh(cabGeo, cabMat);
  cab.castShadow = true;
  cab.receiveShadow = true;
  group.add(cab);

  // Aerodynamic roof sun-visor & amber rotating beacon
  const visor = addRoundedPanel(group, halfW * 1.78, 0.14, 0.36, 0, 2.86, 3.68, darkTrimMat, 0.04, 0.02);
  visor.rotation.x = 0.18;
  const beaconBase = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.08, 12), darkTrimMat);
  beaconBase.position.set(0, 2.98, 2.82);
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.14, 12), amberMat);
  beacon.position.set(0, 3.08, 2.82);
  group.add(beaconBase, beacon);

  // Windshield, wipers, side cab windows
  const wind = new THREE.Mesh(new THREE.BoxGeometry(halfW * 1.70, 0.92, 0.07), glassMat);
  wind.position.set(0, 2.26, 3.74);
  wind.rotation.x = -0.18;
  group.add(wind);
  addWiper(group, -0.46, 1.84, 3.84, 0.68, 0.18);
  addWiper(group, 0.46, 1.84, 3.84, 0.68, -0.18);

  for (const s of [-1, 1]) {
    const sWin = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.74, 1.12), glassMat);
    sWin.position.set(s * (halfW - 0.04), 2.22, 2.68);
    group.add(sWin);
  }

  // Front grille, heavy bumper, LED headlamps, plate
  addRoundedPanel(group, 1.44, 0.54, 0.08, 0, 1.24, 3.94, darkTrimMat, 0.04, 0.015);
  for (let i = 0; i < 4; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.30, 0.036, 0.04), chromeMat);
    bar.position.set(0, 1.06 + i * 0.12, 3.98);
    group.add(bar);
  }
  addRoundedPanel(group, halfW * 2.02, 0.30, 0.24, 0, 0.66, 3.98, darkTrimMat, 0.04, 0.02, true);
  addMultiHeadlamp(group, -0.92, 1.18, 3.94, 0.38, 0.18, { drl: 'white', cool: true, side: -1 });
  addMultiHeadlamp(group, 0.92, 1.18, 3.94, 0.38, 0.18, { drl: 'white', cool: true, side: 1 });
  addLicensePlate(group, 0, 0.66, 4.11, 0, 'GJ 01 TK 5042', false, true, 1.05);

  // Wing mirrors
  addWingMirror(group, -1, -(halfW - 0.04), 2.38, 3.44, 0.34, 0.48, 0.16);
  addWingMirror(group, 1, halfW - 0.04, 2.38, 3.44, 0.34, 0.48, 0.16);

  // Reflective MIRROR-CHROME horizontal stainless steel tank
  const tankRadius = 1.02;
  const tankLen = 4.65;
  const tankZ = -1.20;
  const tankY = 1.88;

  const tankBody = new THREE.Mesh(
    new THREE.CylinderGeometry(tankRadius, tankRadius, tankLen, 40),
    mirrorChromeMat
  );
  tankBody.rotation.x = Math.PI / 2;
  tankBody.position.set(0, tankY, tankZ);
  tankBody.castShadow = true;
  tankBody.receiveShadow = true;
  group.add(tankBody);

  // Dished spherical end caps
  for (const s of [-1, 1]) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(tankRadius, 36, 20), mirrorChromeMat);
    cap.scale.set(1, 1, 0.34);
    cap.position.set(0, tankY, tankZ + s * (tankLen / 2));
    cap.castShadow = true;
    group.add(cap);
  }

  // Brushed stainless reinforcing belly bands & cradle saddles bolted to chassis
  for (const dz of [-1.75, -0.58, 0.58, 1.75]) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(tankRadius + 0.015, 0.032, 12, 40),
      brushedSteelMat
    );
    ring.position.set(0, tankY, tankZ + dz);
    group.add(ring);

    const cradle = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.46, 0.18), chassisMat);
    cradle.position.set(0, 0.86, tankZ + dz);
    group.add(cradle);
  }

  // Top catwalk walkway + safety handrails
  const catwalk = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.04, tankLen - 0.35), brushedSteelMat);
  catwalk.position.set(0, tankY + tankRadius + 0.06, tankZ);
  group.add(catwalk);
  for (const s of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, tankLen - 0.40, 8), chromeMat);
    rail.rotation.x = Math.PI / 2;
    rail.position.set(s * 0.44, tankY + tankRadius + 0.30, tankZ);
    group.add(rail);
    for (const pz of [-1.9, -0.65, 0.65, 1.9]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.28, 6), chromeMat);
      post.position.set(s * 0.44, tankY + tankRadius + 0.18, tankZ + pz);
      group.add(post);
    }
  }

  // 3 dome inspection hatches along top of tank
  for (const hz of [-1.35, 0, 1.35]) {
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.16, 20), brushedSteelMat);
    collar.position.set(0, tankY + tankRadius + 0.08, tankZ + hz);
    const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.07, 20), chromeMat);
    dome.position.set(0, tankY + tankRadius + 0.18, tankZ + hz);
    const latch = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.05), darkTrimMat);
    latch.position.set(0, tankY + tankRadius + 0.23, tankZ + hz);
    group.add(collar, dome, latch);
  }

  // Rear stainless safety ladder climbing to top catwalk
  const ladderZ = tankZ - tankLen / 2 - 0.38;
  for (const lx of [-0.22, 0.22]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.02, 8), chromeMat);
    rail.position.set(lx, 1.98, ladderZ);
    group.add(rail);
  }
  for (let i = 0; i < 6; i++) {
    const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.44, 8), chromeMat);
    rung.rotation.z = Math.PI / 2;
    rung.position.set(0, 1.18 + i * 0.32, ladderZ);
    group.add(rung);
  }

  // Rear manifold valve box & red shutoff handwheels
  addRoundedPanel(group, 1.48, 0.42, 0.32, 0, 0.90, -3.76, brushedSteelMat, 0.03, 0.015, true);
  for (const vx of [-0.46, 0, 0.46]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.22, 12), chromeMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(vx, 0.90, -3.92);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.016, 6, 12), valveRedMat);
    wheel.position.set(vx, 0.90, -4.02);
    group.add(pipe, wheel);
  }

  // Rear reflective chevron bumper strip, taillights & license plate
  const chevMat = new THREE.MeshStandardMaterial({ map: makeChevronTexture(), roughness: 0.42, metalness: 0.15 });
  const chev = new THREE.Mesh(new THREE.BoxGeometry(halfW * 1.94, 0.14, 0.04), chevMat);
  chev.position.set(0, 0.56, -3.96);
  group.add(chev);
  addRoundedPanel(group, halfW * 1.98, 0.22, 0.18, 0, 0.56, -3.86, darkTrimMat, 0.03, 0.015);
  addTaillightCluster(group, -0.96, 0.68, -3.86, 0.28, 0.16, false);
  addTaillightCluster(group, 0.96, 0.68, -3.86, 0.28, 0.16, false);
  addLicensePlate(group, 0, 0.56, -4.00, Math.PI, 'GJ 01 TK 5042', false, true, 0.98);

  // Side fire extinguishers, fuel tank, vertical exhaust behind cab
  for (const s of [-1, 1]) {
    const ext = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.46, 12), fireRedMat);
    ext.position.set(s * 0.98, 0.88, 1.15);
    group.add(ext);
  }
  addFuelTank(group, 1, 0.88, 0.52, 0.32, 1.25, 0.24);
  addExhaustPipe(group, -(halfW - 0.04), 0.72, 1.48, 2.55, true);

  addAxle(group, halfW * 1.85, wheelR, frontZ);
  addAxle(group, halfW * 1.85, wheelR, rearZ1);
  addAxle(group, halfW * 1.85, wheelR, rearZ2);
  for (const wz of [frontZ, rearZ1, rearZ2]) {
    const isDual = wz !== frontZ;
    for (const s of [-1, 1]) {
      const w = buildHeavyWheel(wheelR, isDual ? 0.46 : 0.29, {
        isDual,
        alloy: true,
        rimHex: 0xdce4ee,
      });
      w.position.set(s * (halfW - 0.15), wheelR, wz);
      group.add(w);
      wheels.push(w);
      addMudflap(group, s * (halfW - 0.17), 0.34, wz - wheelR - 0.10, 0.42, 0.34);
    }
  }

  return { group, wheels, kind: 'truck_tanker' };
}

// ---------------------------------------------------------------------------
// Public Exports
// ---------------------------------------------------------------------------

/**
 * Create one of 4 distinct high-poly unbranded Indian buses.
 * @param {THREE.Scene|null} scene
 * @param {number} typeIndex 0=City Transit, 1=Electric EV Feeder, 2=Highway Sleeper Coach, 3=School Bus
 * @param {number} x
 * @param {number} z
 * @param {number} [rotY=0]
 * @param {number|null} [paintHex=null]
 * @returns {{ group: THREE.Group, wheels: THREE.Group[], kind: string }}
 */
export function createDetailedBus(scene, typeIndex, x, z, rotY = 0, paintHex = null) {
  const idx = ((Math.floor(typeIndex) % 4) + 4) % 4;
  let built;
  switch (idx) {
    case 0:
      built = buildCityTransitBus(paintHex);
      break;
    case 1:
      built = buildElectricFeederBus(paintHex);
      break;
    case 2:
      built = buildHighwaySleeperCoach(paintHex);
      break;
    case 3:
    default:
      built = buildSchoolBus(paintHex);
      break;
  }

  built.group.position.set(x, 0, z);
  built.group.rotation.y = rotY;
  if (scene) scene.add(built.group);
  return built;
}

/**
 * Create one of 3 distinct high-poly unbranded Indian trucks.
 * @param {THREE.Scene|null} scene
 * @param {number} typeIndex 0=Compact Mini-Truck, 1=Decorated Highway Cargo, 2=Stainless Tanker
 * @param {number} x
 * @param {number} z
 * @param {number} [rotY=0]
 * @param {number|null} [paintHex=null]
 * @returns {{ group: THREE.Group, wheels: THREE.Group[], kind: string }}
 */
export function createDetailedTruck(scene, typeIndex, x, z, rotY = 0, paintHex = null) {
  const idx = ((Math.floor(typeIndex) % 3) + 3) % 3;
  let built;
  switch (idx) {
    case 0:
      built = buildMiniCargoTruck(paintHex);
      break;
    case 1:
      built = buildDecoratedHighwayTruck(paintHex);
      break;
    case 2:
    default:
      built = buildTankerUtilityTruck(paintHex);
      break;
  }

  built.group.position.set(x, 0, z);
  built.group.rotation.y = rotY;
  if (scene) scene.add(built.group);
  return built;
}
