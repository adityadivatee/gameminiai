import * as THREE from 'three';

/**
 * High-poly sculpted Indian vehicles with glossy automotive clearcoat paint
 * (MeshPhysicalMaterial), tinted reflective glass, multi-spoke alloy wheels,
 * LED DRLs, connected taillights, wipers, side mirrors, and license plates.
 *
 * Archetypes:
 *  - 'nexon': Tata Nexon EV-inspired sculpted compact SUV
 *  - 'nano':  Tata Nano-inspired rounded urban microcar
 *  - 'erick': Modern Electric E-Rickshaw (teal/green + chrome + LED)
 *  - 'rick':  High-poly classic Indian green/yellow auto-rickshaw
 */

const tyreMat = new THREE.MeshStandardMaterial({ name:'tyreMat', color: 0x181a1f, roughness: 0.90, metalness: 0.05 });
const rimMat = new THREE.MeshPhysicalMaterial({ color: 0xd9e1ec, roughness: 0.22, metalness: 0.92, clearcoat: 0.8 });
const brakeMat = new THREE.MeshStandardMaterial({ color: 0x5c6270, roughness: 0.45, metalness: 0.85 });
const chromeMat = new THREE.MeshPhysicalMaterial({ color: 0xf4f7fc, roughness: 0.12, metalness: 0.98, clearcoat: 1.0 });
const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x20242c, roughness: 0.65, metalness: 0.25 });
const seatMat = new THREE.MeshStandardMaterial({ color: 0x3b261d, roughness: 0.82, metalness: 0.05 });
const glassMat = new THREE.MeshPhysicalMaterial({ name:'glassMat',
  color: 0x142436,
  roughness: 0.06,
  metalness: 0.18,
  clearcoat: 1.0,
  clearcoatRoughness: 0.04,
  reflectivity: 1.0,
  transparent: true,
  opacity: 0.82,
});
const headlightMat = new THREE.MeshBasicMaterial({ color: 0xfff8df });
const drlCyanMat = new THREE.MeshBasicMaterial({ color: 0x45f2ff });
const taillightMat = new THREE.MeshBasicMaterial({ color: 0xff2b38 });
const plateMat = new THREE.MeshStandardMaterial({ color: 0xf2f4f8, roughness: 0.4, metalness: 0.1 });
const evPlateMat = new THREE.MeshStandardMaterial({ color: 0x1fa463, roughness: 0.35, metalness: 0.1 });

function makeClearcoatPaint(hex) {
  return new THREE.MeshPhysicalMaterial({
    color: hex,
    roughness: 0.18,
    metalness: 0.62,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    reflectivity: 1.0,
  });
}

// High-detail sculpted tire + 6-spoke alloy rim + disc brake hub
function buildDetailedWheel(radius = 0.34, width = 0.22) {
  const wg = new THREE.Group();
  const tyre = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 28), tyreMat);
  tyre.rotation.z = Math.PI / 2;
  tyre.castShadow = true;
  const sidewall = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.72, width * 0.24, 10, 24), tyreMat);
  sidewall.rotation.y = Math.PI / 2;
  const rimOuter = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, width + 0.015, 20), rimMat);
  rimOuter.rotation.z = Math.PI / 2;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.20, radius * 0.20, width + 0.04, 14), chromeMat);
  hub.rotation.z = Math.PI / 2;
  const rotor = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.46, radius * 0.46, width * 0.6, 16), brakeMat);
  rotor.rotation.z = Math.PI / 2;
  wg.add(tyre, sidewall, rimOuter, hub, rotor);
  // 6 sculpted alloy spokes
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(width + 0.028, radius * 0.09, radius * 0.52), chromeMat);
    spoke.position.set(0, Math.sin(a) * radius * 0.30, Math.cos(a) * radius * 0.30);
    spoke.rotation.x = -a;
    wg.add(spoke);
  }
  return wg;
}

// Helper to extrude a smooth rounded side-profile body centered along X!
function extrudeSideProfile(points, width, bevel = 0.08) {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i];
    shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4,
    curveSegments: 16,
  });
  // Rotate so shape X runs along +Z (forward) and depth spans X!
  geo.center();
  geo.rotateY(-Math.PI / 2);
  return geo;
}

// 1. TATA NEXON EV-INSPIRED HIGH-POLY COMPACT SUV
export function createTataNexonEV(scene, x, z, rotY = 0, paintHex = 0x1c78c0) {
  const c = new THREE.Group();
  c.position.set(x, 0.02, z);
  c.rotation.y = rotY;
  const paint = makeClearcoatPaint(paintHex);
  const blackRoof = makeClearcoatPaint(0x161922);

  // Sculpted beveled SUV silhouette (side view: x = forward Z, y = height)
  const bodyGeo = extrudeSideProfile([
    [-2.02, 0.36], [2.04, 0.36], [2.10, 0.62], [1.96, 0.90],
    [1.12, 1.00], [0.58, 1.54], [-1.22, 1.56], [-1.84, 1.12], [-2.06, 0.78],
  ], 1.88, 0.09);
  const body = new THREE.Mesh(bodyGeo, paint);
  body.position.set(0, 0.98, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  c.add(body);

  // Floating gloss-black dual-tone roof cap + sleek roof rails
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.09, 2.02), blackRoof);
  roofCap.position.set(0, 1.59, -0.32);
  const sharkFin = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 4), blackRoof);
  sharkFin.position.set(0, 1.68, -1.08);
  sharkFin.scale.set(0.7, 1, 1.8);
  c.add(roofCap, sharkFin);

  // Tinted reflective windshield, rear glass, side windows & pillars
  const wShield = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.62, 0.08), glassMat);
  wShield.position.set(0, 1.28, 0.84);
  wShield.rotation.x = -0.68;
  const rGlass = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.56, 0.08), glassMat);
  rGlass.position.set(0, 1.30, -1.52);
  rGlass.rotation.x = 0.62;
  const sideWin = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.42, 1.82), glassMat);
  sideWin.position.set(0, 1.29, -0.28);
  c.add(wShield, rGlass, sideWin);

  // Iconic EV cyan humanity-line strip, grille, connected rear LED bar & green EV plates!
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.22, 0.09), darkTrimMat);
  grille.position.set(0, 0.66, 2.11);
  const evAccent = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.045, 0.09), drlCyanMat);
  evAccent.position.set(0, 0.82, 2.08);
  const fSkid = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.14, 0.12), chromeMat);
  fSkid.position.set(0, 0.34, 2.08);
  const rBar = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.075, 0.09), taillightMat);
  rBar.position.set(0, 1.00, -2.07);
  const fPlate = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 0.05), evPlateMat);
  fPlate.position.set(0, 0.50, 2.14);
  const rPlate = fPlate.clone();
  rPlate.position.set(0, 0.68, -2.09);
  c.add(grille, evAccent, fSkid, rBar, fPlate, rPlate);

  for (const s of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.11, 0.09), headlightMat);
    hl.position.set(s * 0.66, 0.80, 2.10);
    const drl = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.036, 0.09), drlCyanMat);
    drl.position.set(s * 0.66, 0.88, 2.08);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 1.65), chromeMat);
    rail.position.set(s * 0.66, 1.65, -0.34);
    const mir = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.15), blackRoof);
    mir.position.set(s * 1.00, 1.08, 0.58);
    const handleF = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.22), chromeMat);
    handleF.position.set(s * 0.96, 0.95, 0.16);
    const handleR = handleF.clone();
    handleR.position.z = -0.78;
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.055, 8, 16, Math.PI), darkTrimMat);
    arch.rotation.y = Math.PI / 2;
    arch.position.set(s * 0.94, 0.36, 1.28);
    const archR = arch.clone();
    archR.position.z = -1.28;
    c.add(hl, drl, rail, mir, handleF, handleR, arch, archR);
  }

  const wheels = [];
  for (const [wx, wz] of [[-0.93, 1.28], [0.93, 1.28], [-0.93, -1.28], [0.93, -1.28]]) {
    const w = buildDetailedWheel(0.35, 0.23);
    w.position.set(wx, 0.35, wz);
    c.add(w);
    wheels.push(w);
  }
  scene.add(c);
  return { group: c, wheels };
}

// 2. TATA NANO-INSPIRED ROUNDED URBAN MICROCAR
export function createTataNano(scene, x, z, rotY = 0, paintHex = 0xf4c430) {
  const c = new THREE.Group();
  c.position.set(x, 0.02, z);
  c.rotation.y = rotY;
  const paint = makeClearcoatPaint(paintHex);

  // Iconic egg-shaped tall rounded microcar silhouette!
  const bodyGeo = extrudeSideProfile([
    [-1.52, 0.30], [1.50, 0.30], [1.58, 0.58], [1.38, 0.88],
    [0.64, 1.56], [-0.88, 1.58], [-1.42, 1.24], [-1.56, 0.72],
  ], 1.54, 0.11);
  const body = new THREE.Mesh(bodyGeo, paint);
  body.position.set(0, 0.94, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  c.add(body);

  const wShield = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.72, 0.08), glassMat);
  wShield.position.set(0, 1.24, 0.96);
  wShield.rotation.x = -0.62;
  const rGlass = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.54, 0.08), glassMat);
  rGlass.position.set(0, 1.26, -1.24);
  rGlass.rotation.x = 0.42;
  const sideWin = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.48, 1.48), glassMat);
  sideWin.position.set(0, 1.24, -0.10);
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.16, 0.08), darkTrimMat);
  grille.position.set(0, 0.48, 1.58);
  const fPlate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.05), plateMat);
  fPlate.position.set(0, 0.36, 1.60);
  const rPlate = fPlate.clone();
  rPlate.position.set(0, 0.62, -1.58);
  c.add(wShield, rGlass, sideWin, grille, fPlate, rPlate);

  for (const s of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), headlightMat);
    hl.scale.set(1.2, 0.85, 0.55);
    hl.position.set(s * 0.54, 0.72, 1.50);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.09), taillightMat);
    tl.position.set(s * 0.64, 0.94, -1.50);
    const mir = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.13), darkTrimMat);
    mir.position.set(s * 0.84, 1.04, 0.58);
    c.add(hl, tl, mir);
  }

  const wheels = [];
  for (const [wx, wz] of [[-0.76, 1.08], [0.76, 1.08], [-0.76, -1.06], [0.76, -1.06]]) {
    const w = buildDetailedWheel(0.27, 0.17);
    w.position.set(wx, 0.27, wz);
    c.add(w);
    wheels.push(w);
  }
  scene.add(c);
  return { group: c, wheels };
}

// 3. HIGH-POLY ELECTRIC E-RICKSHAW / CLASSIC AUTO-RICKSHAW
export function createIndianRickshaw(scene, x, z, rotY = 0, isElectric = false) {
  const r = new THREE.Group();
  r.position.set(x, 0.02, z);
  r.rotation.y = rotY;
  const bodyPaint = makeClearcoatPaint(isElectric ? 0x0c7c6d : 0x166e3c);
  const canopyPaint = makeClearcoatPaint(isElectric ? 0xe8f3f1 : 0xf2c22e);

  const floorPan = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.22, 2.66), bodyPaint);
  floorPan.position.y = 0.38;
  floorPan.castShadow = true;
  const rearBodyGeo = extrudeSideProfile([
    [-1.32, 0.38], [-0.08, 0.38], [-0.08, 1.06], [-1.24, 1.08], [-1.36, 0.72],
  ], 1.46, 0.06);
  const rearBody = new THREE.Mesh(rearBodyGeo, bodyPaint);
  rearBody.position.set(0, 0.73, -0.68);
  rearBody.castShadow = true;
  const cowlGeo = extrudeSideProfile([
    [0.18, 0.38], [1.24, 0.38], [1.34, 0.78], [1.14, 1.12], [0.22, 1.06],
  ], 1.16, 0.08);
  const cowl = new THREE.Mesh(cowlGeo, bodyPaint);
  cowl.position.set(0, 0.74, 0.68);
  cowl.castShadow = true;

  // Sculpted rounded canopy roof
  const roofGeo = extrudeSideProfile([
    [-1.28, 1.66], [1.06, 1.66], [0.96, 1.88], [-1.18, 1.88],
  ], 1.48, 0.08);
  const roof = new THREE.Mesh(roofGeo, canopyPaint);
  roof.position.set(0, 1.76, -0.06);
  roof.castShadow = true;

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.62, 0.06), glassMat);
  windshield.position.set(0, 1.38, 1.04);
  windshield.rotation.x = -0.22;
  const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.42, 0.04), darkTrimMat);
  wiper.position.set(0.05, 1.32, 1.08);
  wiper.rotation.z = -0.42;

  const seatBench = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.30, 0.56), seatMat);
  seatBench.position.set(0, 0.78, -0.82);
  const backrest = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.52, 0.14), seatMat);
  backrest.position.set(0, 1.12, -1.16);
  const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.72, 10), chromeMat);
  handlebar.rotation.z = Math.PI / 2;
  handlebar.position.set(0, 1.08, 0.64);
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.11, 0.15), chromeMat);
  bumper.position.set(0, 0.38, 1.32);
  const headlamp = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.10, 16), headlightMat);
  headlamp.rotation.x = Math.PI / 2;
  headlamp.position.set(0, 0.78, 1.34);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.13, 0.05), isElectric ? evPlateMat : plateMat);
  plate.position.set(0, 0.52, 1.36);

  r.add(floorPan, rearBody, cowl, roof, windshield, wiper, seatBench, backrest, handlebar, bumper, headlamp, plate);
  for (const sx of [-0.66, 0.66]) {
    const pFront = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.76, 10), chromeMat);
    pFront.position.set(sx, 1.36, 0.86);
    const pBack = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.76, 10), chromeMat);
    pBack.position.set(sx, 1.36, -1.12);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.11, 0.06), taillightMat);
    tail.position.set(sx * 0.76, 0.74, -1.36);
    r.add(pFront, pBack, tail);
  }
  if (isElectric) {
    const evStrip = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.05, 0.08), drlCyanMat);
    evStrip.position.set(0, 1.66, 1.00);
    r.add(evStrip);
  }

  const wF = buildDetailedWheel(0.24, 0.15);
  wF.position.set(0, 0.24, 1.00);
  const wL = buildDetailedWheel(0.26, 0.17);
  wL.position.set(-0.69, 0.26, -0.84);
  const wR = buildDetailedWheel(0.26, 0.17);
  wR.position.set(0.69, 0.26, -0.84);
  r.add(wF, wL, wR);
  scene.add(r);
  return { group: r, wheels: [wF, wL, wR] };
}

// 4. CLASSIC INDIAN CRUISER MOTORCYCLE (Royal Enfield-inspired)
export function createClassicBike(scene, x, z, rotY = 0, paintHex = 0x8b1e24) {
  const b = new THREE.Group();
  b.position.set(x, 0.02, z);
  b.rotation.y = rotY;
  const paint = makeClearcoatPaint(paintHex);
  // Teardrop tank + frame + leather saddle
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, 1.35), darkTrimMat);
  frame.position.set(0, 0.62, 0);
  const tank = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), paint);
  tank.scale.set(0.85, 0.68, 1.65);
  tank.position.set(0, 0.92, 0.24);
  tank.castShadow = true;
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.72), seatMat);
  seat.position.set(0, 0.78, -0.34);
  const engine = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.36, 0.46), rimMat);
  engine.position.set(0, 0.50, 0.14);
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 1.15, 10), chromeMat);
  exhaust.rotation.x = Math.PI / 2;
  exhaust.position.set(0.22, 0.38, -0.32);
  const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.76, 8), chromeMat);
  handlebar.rotation.z = Math.PI / 2;
  handlebar.position.set(0, 1.08, 0.58);
  const forkL = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.80, 8), chromeMat);
  forkL.rotation.x = -0.30;
  forkL.position.set(-0.11, 0.68, 0.68);
  const forkR = forkL.clone();
  forkR.position.x = 0.11;
  const headlamp = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.12, 14), headlightMat);
  headlamp.rotation.x = Math.PI / 2;
  headlamp.position.set(0, 0.96, 0.82);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.06), taillightMat);
  tail.position.set(0, 0.76, -0.92);
  const fenderF = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.05, 8, 14, Math.PI), paint);
  fenderF.rotation.y = Math.PI / 2;
  fenderF.position.set(0, 0.34, 0.76);
  const fenderR = fenderF.clone();
  fenderR.position.z = -0.74;
  b.add(frame, tank, seat, engine, exhaust, handlebar, forkL, forkR, headlamp, tail, fenderF, fenderR);
  const wF = buildDetailedWheel(0.33, 0.11);
  wF.position.set(0, 0.33, 0.76);
  const wR = buildDetailedWheel(0.33, 0.13);
  wR.position.set(0, 0.33, -0.74);
  b.add(wF, wR);
  scene.add(b);
  return { group: b, wheels: [wF, wR] };
}

// 5. HIGH-POLY INDIAN CITY BUS (Red & Cream with Panoramic Tinted Glass & LED Board)
export function createIndianCityBus(scene, x, z, rotY = 0, paintHex = 0xc92c2c) {
  const b = new THREE.Group();
  b.position.set(x, 0.02, z);
  b.rotation.y = rotY;
  const redPaint = makeClearcoatPaint(paintHex);
  const creamPaint = makeClearcoatPaint(0xf3ece0);
  const bodyGeo = extrudeSideProfile([
    [-4.1, 0.42], [4.1, 0.42], [4.18, 1.55], [4.08, 3.05], [-4.05, 3.08], [-4.15, 1.8],
  ], 2.38, 0.10);
  const body = new THREE.Mesh(bodyGeo, redPaint);
  body.position.set(0, 1.75, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  const band = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.46, 8.28), creamPaint);
  band.position.set(0, 1.28, 0);
  const wShield = new THREE.Mesh(new THREE.BoxGeometry(2.14, 1.15, 0.08), glassMat);
  wShield.position.set(0, 2.15, 4.18);
  const sideWin = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.92, 7.65), glassMat);
  sideWin.position.set(0, 2.22, -0.05);
  const ledBoard = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.24, 0.08), drlCyanMat);
  ledBoard.position.set(0, 2.86, 4.18);
  const rGlass = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.92, 0.08), glassMat);
  rGlass.position.set(0, 2.22, -4.16);
  const fBumper = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.26, 0.22), darkTrimMat);
  fBumper.position.set(0, 0.56, 4.16);
  const rBumper = fBumper.clone();
  rBumper.position.z = -4.16;
  const roofRack = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.22, 6.2), chromeMat);
  roofRack.position.set(0, 3.20, -0.3);
  for (const s of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.09), headlightMat);
    hl.position.set(s * 0.82, 0.88, 4.20);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.09), taillightMat);
    tl.position.set(s * 0.92, 1.12, -4.18);
    b.add(hl, tl);
  }
  b.add(body, band, wShield, sideWin, ledBoard, rGlass, fBumper, rBumper, roofRack);
  const wheels = [];
  for (const [wx, wz] of [[-1.16, 2.65], [1.16, 2.65], [-1.16, -2.55], [1.16, -2.55]]) {
    const w = buildDetailedWheel(0.46, 0.28);
    w.position.set(wx, 0.46, wz);
    b.add(w);
    wheels.push(w);
  }
  scene.add(b);
  return { group: b, wheels };
}

// 6. SLEEK INDIAN SCOOTER (Activa-style step-through commuter)
export function createIndianScooter(scene, x, z, rotY = 0, paintHex = 0x2aa89c) {
  const sc = new THREE.Group();
  sc.position.set(x, 0.02, z);
  sc.rotation.y = rotY;
  const paint = makeClearcoatPaint(paintHex);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.92), darkTrimMat);
  deck.position.set(0, 0.34, 0.08);
  const apron = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.72, 0.26), paint);
  apron.position.set(0, 0.68, 0.56);
  apron.rotation.x = -0.22;
  const rear = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 10), paint);
  rear.scale.set(0.86, 0.75, 1.35);
  rear.position.set(0, 0.62, -0.34);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.72), seatMat);
  seat.position.set(0, 0.80, -0.26);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.36, 8), darkTrimMat);
  stem.position.set(0, 1.02, 0.42);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.10, 0.14), paint);
  bar.position.set(0, 1.14, 0.44);
  const hl = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), headlightMat);
  hl.position.set(0, 1.12, 0.54);
  const tl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.05), taillightMat);
  tl.position.set(0, 0.74, -0.78);
  sc.add(deck, apron, rear, seat, stem, bar, hl, tl);
  const wF = buildDetailedWheel(0.20, 0.10);
  wF.position.set(0, 0.20, 0.58);
  const wR = buildDetailedWheel(0.20, 0.10);
  wR.position.set(0, 0.20, -0.52);
  sc.add(wF, wR);
  scene.add(sc);
  return { group: sc, wheels: [wF, wR] };
}

// 7. INDIAN CARGO MINI-TRUCK / TEMPO (Tata Ace-inspired with spice crates!)
export function createMiniTruck(scene, x, z, rotY = 0, paintHex = 0x2665b5) {
  const t = new THREE.Group();
  t.position.set(x, 0.02, z);
  t.rotation.y = rotY;
  const paint = makeClearcoatPaint(paintHex);
  const bedMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2e, roughness: 0.86 });
  const cabGeo = extrudeSideProfile([
    [0.12, 0.38], [1.72, 0.38], [1.78, 1.12], [1.38, 1.78], [0.16, 1.80],
  ], 1.66, 0.08);
  const cab = new THREE.Mesh(cabGeo, paint);
  cab.position.set(0, 1.08, 0.92);
  cab.castShadow = true;
  const wShield = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.64, 0.08), glassMat);
  wShield.position.set(0, 1.38, 1.62);
  wShield.rotation.x = -0.32;
  const bedFloor = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.18, 2.35), darkTrimMat);
  bedFloor.position.set(0, 0.66, -0.98);
  const bedRail = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.56, 2.35), bedMat);
  bedRail.position.set(0, 0.98, -0.98);
  bedRail.castShadow = true;
  // Colorful cargo crates/sacks peeking over the bed!
  const crateColors = [0xe89b1e, 0xc94228, 0x27ae60, 0xf2e2c4];
  for (let i = 0; i < 4; i++) {
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.58, 0.72),
      new THREE.MeshStandardMaterial({ color: crateColors[i], roughness: 0.78 })
    );
    crate.position.set((i % 2 === 0 ? -0.38 : 0.38), 1.44, -0.45 - Math.floor(i / 2) * 0.95);
    crate.castShadow = true;
    t.add(crate);
  }
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.16, 0.16), chromeMat);
  bumper.position.set(0, 0.42, 1.80);
  for (const s of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.08), headlightMat);
    hl.position.set(s * 0.56, 0.72, 1.80);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.08), taillightMat);
    tl.position.set(s * 0.60, 0.68, -2.18);
    t.add(hl, tl);
  }
  t.add(cab, wShield, bedFloor, bedRail, bumper);
  const wheels = [];
  for (const [wx, wz] of [[-0.84, 1.15], [0.84, 1.15], [-0.84, -1.35], [0.84, -1.35]]) {
    const w = buildDetailedWheel(0.32, 0.20);
    w.position.set(wx, 0.32, wz);
    t.add(w);
    wheels.push(w);
  }
  scene.add(t);
  return { group: t, wheels };
}
