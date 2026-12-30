import { sidewalkRoutes } from './cityLife.js';
import * as THREE from 'three';

/**
 * Deterministic PRNG so NPC outfits, positions, and animations are varied yet reproducible.
 */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// =============================================================================
// Procedural Canvas Textures (Silk Brocade, Zari Border, Woven Cotton)
// =============================================================================

function createZariBorderTexture(baseHex, accentHex = '#e6b84c') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 128);

  // Gold horizontal zari bands
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 8, 256, 12);
  ctx.fillRect(0, 108, 256, 12);
  ctx.fillRect(0, 26, 256, 3);
  ctx.fillRect(0, 99, 256, 3);

  // Ornamental paisley / diamond motif repeating across the border
  ctx.fillStyle = accentHex;
  ctx.strokeStyle = '#fff0b8';
  ctx.lineWidth = 2;
  for (let x = 16; x < 256; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 38);
    ctx.lineTo(x + 12, 64);
    ctx.lineTo(x, 90);
    ctx.lineTo(x - 12, 64);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner jewel dot
    ctx.fillStyle = '#fff4d2';
    ctx.beginPath();
    ctx.arc(x, 64, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = accentHex;

    // Small lotus bud dot between diamonds
    ctx.beginPath();
    ctx.arc(x + 16, 64, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3, 1);
  return tex;
}

function createSilkBrocadeTexture(baseHex, motifHex = '#f0c869') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle woven silk sheen stripes
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let y = 0; y < 256; y += 6) {
    ctx.fillRect(0, y, 256, 2);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.05)';
  for (let x = 0; x < 256; x += 12) {
    ctx.fillRect(x, 0, 1, 256);
  }

  // Scattered buta (small golden floral/teardrop motifs)
  ctx.fillStyle = motifHex;
  ctx.globalAlpha = 0.55;
  const step = 64;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const cx = col * step + (row % 2 === 0 ? 16 : 48);
      const cy = row * step + 28;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 4.5, 7, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx - 5, cy - 3, 2, 0, Math.PI * 2);
      ctx.arc(cx + 5, cy - 2, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1.0;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

let _cachedSilkBump = null;
let _cachedCottonBump = null;
let _cachedZariBump = null;

function createWeaveBumpMap(stepY, stepX, amp = 28, diagonal = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle horizontal & vertical warp/weft thread bump shading
  for (let y = 0; y < 256; y += stepY) {
    const shade = 128 + ((y / stepY) % 2 === 0 ? amp : -amp);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(0, y, 256, Math.max(1, stepY - 1));
  }
  ctx.globalAlpha = 0.55;
  for (let x = 0; x < 256; x += stepX) {
    const shade = 128 + ((x / stepX) % 2 === 0 ? amp : -amp);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(x, 0, Math.max(1, stepX - 1), 256);
  }
  if (diagonal) {
    // Crisp soft vertical pleated fold shading for saree/silk sheen depth
    ctx.globalAlpha = 0.28;
    const grad = ctx.createLinearGradient(0, 0, 256, 0);
    for (let i = 0; i <= 8; i++) {
      grad.addColorStop(i / 8, i % 2 === 0 ? '#b8b8b8' : '#585858');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  ctx.globalAlpha = 1.0;

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function getSilkBumpMap() {
  if (!_cachedSilkBump) _cachedSilkBump = createWeaveBumpMap(4, 4, 22, true);
  return _cachedSilkBump;
}

function getCottonBumpMap() {
  if (!_cachedCottonBump) _cachedCottonBump = createWeaveBumpMap(3, 3, 28, false);
  return _cachedCottonBump;
}

function getZariBumpMap() {
  if (!_cachedZariBump) _cachedZariBump = createWeaveBumpMap(4, 2, 42, true);
  return _cachedZariBump;
}

function createCottonTexture(baseHex) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Fine high-res woven cotton warp/weft grain
  ctx.fillStyle = 'rgba(255,255,255,0.045)';
  for (let y = 0; y < 256; y += 4) ctx.fillRect(0, y, 256, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.045)';
  for (let x = 0; x < 256; x += 4) ctx.fillRect(x, 0, 1, 256);

  // Subtle organic vertical drape shading
  const foldGrad = ctx.createLinearGradient(0, 0, 256, 0);
  foldGrad.addColorStop(0.0, 'rgba(0,0,0,0.06)');
  foldGrad.addColorStop(0.25, 'rgba(255,255,255,0.05)');
  foldGrad.addColorStop(0.5, 'rgba(0,0,0,0.05)');
  foldGrad.addColorStop(0.75, 'rgba(255,255,255,0.05)');
  foldGrad.addColorStop(1.0, 'rgba(0,0,0,0.06)');
  ctx.fillStyle = foldGrad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

// =============================================================================
// Curated Palettes
// =============================================================================

const SKIN_TONES = [0xf2c9a5, 0xe6b48a, 0xd89f72, 0xc6885c, 0xb27348, 0x995e3a];
const HAIR_COLORS = [0x121014, 0x1a1412, 0x241712, 0x2e1c14, 0x171822];
const IRIS_COLORS = [0x593420, 0x3b6ea5, 0x2f7a58, 0x7a3d6b, 0x3c2c4a];

const FABRIC_PALETTES = {
  saffron:   '#f27418',
  indigo:    '#2a46b0',
  emerald:   '#108c5f',
  crimson:   '#c9223b',
  marigold:  '#ffb814',
  ivory:     '#faf2e1',
  teal:      '#1096a3',
  rani:      '#d92678',
  peacock:   '#177db5',
  burgundy:  '#8a2042',
  slateBlue: '#3b6496',
  olive:     '#5f8046',
  sand:      '#e6d2aa',
  plum:      '#783082',
};

const GOLD_TRIM_HEX = 0xf2c249;

// Shared 3-step anime cel-shading gradientMap (NearestFilter: warm shadow -> rich midtone -> bright sunlit highlight)
let _animeToonGrad = null;
function getAnimeToonGradientMap() {
  if (_animeToonGrad) return _animeToonGrad;
  const data = new Uint8Array([
    142, 134, 152, 255, // soft warm-violet anime shadow band
    218, 214, 218, 255, // rich midtone band
    255, 255, 252, 255, // crisp sunlit highlight band
  ]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  _animeToonGrad = tex;
  return tex;
}

// =============================================================================
// Material Helpers (Crisp Anime Cel-Shading matching Seed-san!)
// =============================================================================

function makeSkinMat(color) {
  return new THREE.MeshToonMaterial({
    color,
    gradientMap: getAnimeToonGradientMap(),
    emissive: color,
    emissiveIntensity: 0.06,
  });
}

function makeHairMat(color) {
  return new THREE.MeshToonMaterial({
    color,
    gradientMap: getAnimeToonGradientMap(),
    emissive: 0x0c0a16,
    emissiveIntensity: 0.12,
  });
}

function makeGoldMat() {
  return new THREE.MeshStandardMaterial({
    color: GOLD_TRIM_HEX,
    roughness: 0.24,
    metalness: 0.85,
    emissive: 0x3b2400,
    emissiveIntensity: 0.42,
  });
}

// The generated weave is immutable. Share GPU textures while leaving each
// garment's material independent for transparency and animated cloth.
const fabrics=new Map();
function weave(factory,hex){
  if(!fabrics.has(factory))fabrics.set(factory,new Map());
  const palette=fabrics.get(factory);
  if(!palette.has(hex))palette.set(hex,factory(hex));
  return palette.get(hex);
}
function makeSilkMat(hex, brocade = true, doubleSide = false) {
  const map = weave(brocade?createSilkBrocadeTexture:createCottonTexture,hex);
  return new THREE.MeshToonMaterial({
    map,
    gradientMap: getAnimeToonGradientMap(),
    side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
  });
}

function makeZariMat(hex, doubleSide = false) {
  return new THREE.MeshToonMaterial({
    map: weave(createZariBorderTexture,hex),
    gradientMap: getAnimeToonGradientMap(),
    emissive: 0x3a2404,
    emissiveIntensity: 0.22,
    side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
  });
}

function enableShadows(obj) {
  obj.traverse((c) => {
    if (c.isMesh && !c.userData.noShadow) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });
}

// =============================================================================
// Sculpted Stylized Anime Head & Layered Hair
// =============================================================================

function createAnimeHeadGeometry(isFemale) {
  const geo = new THREE.SphereGeometry(isFemale ? 0.116 : 0.12, 28, 22);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Elongate head slightly vertically and taper jawline toward chin (anime silhouette)
    if (y < 0) {
      const t = Math.min(1, Math.abs(y) / 0.12);
      const jawTaper = isFemale ? 1.0 - t * 0.36 : 1.0 - t * 0.28;
      x *= jawTaper;
      z *= 1.0 - t * 0.18;
      y *= 1.12;
      if (z > 0 && t > 0.35) {
        // Gentle forward chin point
        z += (t - 0.35) * (isFemale ? 0.024 : 0.028);
      }
    } else {
      y *= 1.04;
      x *= 0.96;
    }

    // Slightly flatten forehead/face front for crisp anime eye placement
    if (z > 0.06 && y > -0.04 && y < 0.05) {
      z = 0.06 + (z - 0.06) * 0.82;
    }

    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

import {dressResident} from './wardrobe.js';
import {resident} from './residents.js';
import {portrait} from './portraits.js';
function buildAnimeHead({
  isFemale,
  skinMat,
  hairMat,
  goldMat,
  irisColor,
  hairStyle,
  hasBindi = false,
  hasJhumka = false,
  hasGajra = false,
  hasTilak = false,
  hasBeard = false,
  hasGlasses = false,
  identity, turbanMat = null,
}) {
  const headGroup = new THREE.Group();

  // Cranium + sculpted anime face
  const cranium = new THREE.Mesh(createAnimeHeadGeometry(isFemale), skinMat);
  const old=new THREE.Group();
  headGroup.add(old);
  old.add(cranium);
  // Alternate between the sculpted face and painted portrait. Keep the
  // local haircut on both, so the imported bob never covers a bun or beard.
  if(identity%3!==0 && !hasBeard && !turbanMat)portrait(headGroup,old,skinMat.color,identity);

  // Ears
  const earGeo = new THREE.SphereGeometry(0.022, 12, 10);
  earGeo.scale(0.55, 1.15, 0.72);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.position.set(side * (isFemale ? 0.106 : 0.112), -0.008, -0.005);
    ear.rotation.z = side * -0.1;
    headGroup.add(ear);

    if (hasJhumka) {
      // Gold jhumka bell earring
      const stud = new THREE.Mesh(new THREE.SphereGeometry(0.007, 10, 8), goldMat);
      stud.position.set(side * 0.11, -0.024, -0.002);
      stud.userData.noShadow = true;
      headGroup.add(stud);
      const bell = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.019, 12), goldMat);
      bell.position.set(side * 0.112, -0.041, -0.002);
      bell.userData.noShadow = true;
      headGroup.add(bell);
    }
  }

  // Expressive vivid anime eyes (sculpted 3D layers, larger for Seed-san parity!)
  const eyeY = isFemale ? -0.002 : 0.003;
  const eyeZ = isFemale ? 0.106 : 0.109;
  const eyeSpacing = isFemale ? 0.042 : 0.044;

  const scleraMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const irisMat = new THREE.MeshToonMaterial({
    color: irisColor,
    gradientMap: getAnimeToonGradientMap(),
    emissive: irisColor,
    emissiveIntensity: 0.24,
  });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0b0812 });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const lashMat = new THREE.MeshBasicMaterial({ color: 0x0e0a14 });
  const browMat = new THREE.MeshToonMaterial({ color: hairMat.color, gradientMap: getAnimeToonGradientMap() });
  const blushMat = new THREE.MeshBasicMaterial({ color: 0xf27d8a, transparent: true, opacity: isFemale ? 0.34 : 0.14 });

  for (const side of [-1, 1]) {
    const eyeGrp = new THREE.Group();
    eyeGrp.position.set(side * eyeSpacing, eyeY, eyeZ);
    eyeGrp.rotation.y = side * 0.18;

    const eyeW = isFemale ? 0.024 : 0.022;
    const eyeH = isFemale ? 0.023 : 0.018;

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), scleraMat);
    sclera.scale.set(eyeW, eyeH, 0.009);
    sclera.userData.noShadow = true;
    eyeGrp.add(sclera);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), irisMat);
    iris.scale.set(eyeW * 0.68, eyeH * 0.78, 0.009);
    iris.position.set(-side * 0.001, -0.001, 0.003);
    iris.userData.noShadow = true;
    eyeGrp.add(iris);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), pupilMat);
    pupil.scale.set(eyeW * 0.34, eyeH * 0.42, 0.009);
    pupil.position.set(-side * 0.001, 0, 0.006);
    pupil.userData.noShadow = true;
    eyeGrp.add(pupil);

    // Bright twin anime specular catchlights
    const glint1 = new THREE.Mesh(new THREE.SphereGeometry(0.0064, 10, 8), glintMat);
    glint1.position.set(-side * 0.006 + 0.005, eyeH * 0.36, 0.012);
    glint1.userData.noShadow = true;
    eyeGrp.add(glint1);

    const glint2 = new THREE.Mesh(new THREE.SphereGeometry(0.0034, 8, 8), glintMat);
    glint2.position.set(side * 0.005 - 0.006, -eyeH * 0.28, 0.012);
    glint2.userData.noShadow = true;
    eyeGrp.add(glint2);

    // Crisp bold dark anime upper eyelash arch
    const lashCurve = new THREE.TorusGeometry(eyeW * 1.05, isFemale ? 0.0056 : 0.0044, 8, 20, Math.PI * 0.94);
    const lash = new THREE.Mesh(lashCurve, lashMat);
    lash.position.set(0, eyeH * 0.14, 0.008);
    lash.rotation.z = 0.11 + (side === 1 ? -0.06 : 0.06);
    lash.userData.noShadow = true;
    eyeGrp.add(lash);

    // Eyebrow
    const brow = new THREE.Mesh(new THREE.BoxGeometry(eyeW * 1.85, isFemale ? 0.0048 : 0.0075, 0.006), browMat);
    brow.position.set(0, eyeH * 1.52, 0.004);
    brow.rotation.z = side * (isFemale ? -0.08 : -0.14);
    brow.userData.noShadow = true;
    eyeGrp.add(brow);

    // Subtle anime cheek blush
    const blush = new THREE.Mesh(new THREE.CircleGeometry(0.015, 12), blushMat);
    blush.scale.set(1.25, 0.6, 1);
    blush.position.set(side * 0.014, -eyeH * 1.15, -0.001);
    blush.userData.noShadow = true;
    eyeGrp.add(blush);

    old.add(eyeGrp);
  }

  // Dainty sculpted nose
  const nose = new THREE.Mesh(new THREE.ConeGeometry(isFemale ? 0.0085 : 0.0105, isFemale ? 0.025 : 0.03, 10), skinMat);
  nose.position.set(0, -0.024, isFemale ? 0.112 : 0.116);
  nose.rotation.x = Math.PI * 0.42;
  nose.userData.noShadow = true;
  old.add(nose);

  // Soft smiling anime lips
  const lipColor = isFemale ? 0xc85f66 : 0xa56256;
  const lipMat = new THREE.MeshStandardMaterial({ color: lipColor, roughness: 0.42 });
  const lipCurve = new THREE.TorusGeometry(isFemale ? 0.017 : 0.018, isFemale ? 0.0036 : 0.0032, 6, 14, Math.PI);
  const mouth = new THREE.Mesh(lipCurve, lipMat);
  mouth.position.set(0, -0.056, isFemale ? 0.097 : 0.102);
  mouth.rotation.z = Math.PI;
  mouth.rotation.x = 0.18;
  mouth.userData.noShadow = true;
  old.add(mouth);

  // Traditional bindi
  if (hasBindi) {
    const bindiMat = new THREE.MeshStandardMaterial({
      color: 0xc21833,
      roughness: 0.35,
      emissive: 0x3b040c,
      emissiveIntensity: 0.3,
    });
    const bindi = new THREE.Mesh(new THREE.SphereGeometry(0.0052, 10, 8), bindiMat);
    bindi.scale.set(1, 1, 0.45);
    bindi.position.set(0, 0.038, 0.111);
    bindi.userData.noShadow = true;
    headGroup.add(bindi);
  }

  // Sacred Tripundra (vibhuti) + Chandan/Kumkum tilak for Temple Sadhu / Pandit
  if (hasTilak) {
    const ashMat = new THREE.MeshStandardMaterial({ color: 0xf4f0e6, roughness: 0.9 });
    for (let t = 0; t < 3; t++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.072 - t * 0.006, 0.0055, 0.005), ashMat);
      bar.position.set(0, 0.056 - t * 0.011, 0.107);
      bar.userData.noShadow = true;
      headGroup.add(bar);
    }
    const tilakMat = new THREE.MeshStandardMaterial({
      color: 0xd9381e,
      roughness: 0.4,
      emissive: 0x420a04,
      emissiveIntensity: 0.28,
    });
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0065, 10, 8), tilakMat);
    dot.scale.set(0.85, 1.35, 0.45);
    dot.position.set(0, 0.045, 0.112);
    dot.userData.noShadow = true;
    headGroup.add(dot);
  }

  // Sculpted beard & mustache (Sikh Sardar / Elder / Pandit)
  if (hasBeard) {
    const beard = new THREE.Mesh(new THREE.SphereGeometry(0.092, 18, 14, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.58), hairMat);
    beard.scale.set(0.96, 1.06, 0.92);
    beard.position.set(0, -0.044, 0.024);
    headGroup.add(beard);
    // Neat mustache bar
    const stache = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.0085, 6, 14, Math.PI * 0.85), hairMat);
    stache.position.set(0, -0.054, 0.095);
    stache.rotation.z = 0.24;
    headGroup.add(stache);
    // Sideburns connecting beard to temples
    for (const side of [-1, 1]) {
      const burn = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.075, 0.036), hairMat);
      burn.position.set(side * 0.089, -0.024, 0.032);
      headGroup.add(burn);
    }
  }

  // Classic round gold-rimmed spectacles (Indian Elder / Dada-ji)
  if (hasGlasses) {
    const lensMat = new THREE.MeshStandardMaterial({
      color: 0xdff2ff,
      roughness: 0.1,
      metalness: 0.25,
      transparent: true,
      opacity: 0.28,
    });
    for (const side of [-1, 1]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.029, 0.0032, 8, 20), goldMat);
      rim.position.set(side * 0.043, 0.002, 0.114);
      rim.userData.noShadow = true;
      headGroup.add(rim);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.028, 16), lensMat);
      lens.position.set(side * 0.043, 0.002, 0.114);
      lens.userData.noShadow = true;
      headGroup.add(lens);
      const temple = new THREE.Mesh(new THREE.CylinderGeometry(0.0024, 0.0024, 0.115, 6), goldMat);
      temple.rotation.x = Math.PI / 2;
      temple.position.set(side * 0.072, 0.008, 0.058);
      temple.userData.noShadow = true;
      headGroup.add(temple);
    }
    const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.0028, 0.032, 6), goldMat);
    bridge.rotation.z = Math.PI / 2;
    bridge.position.set(0, 0.006, 0.116);
    bridge.userData.noShadow = true;
    headGroup.add(bridge);
  }

  // ---- Layered Anime Hairstyle or Sculpted Dastar Turban ----
  const hairGroup = new THREE.Group();
  let swayHairPivot = null;

  if (turbanMat) {
    // Neatly sculpted royal Sikh Dastar / Turban with crossed V-pleat folds
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.146, 26, 20), turbanMat);
    crown.scale.set(1.06, 0.92, 1.12);
    crown.position.set(0, 0.068, -0.014);
    hairGroup.add(crown);

    // Sculpted overlapping V-fold bands across the forehead
    for (let f = 0; f < 4; f++) {
      for (const side of [-1, 1]) {
        const fold = new THREE.Mesh(new THREE.TorusGeometry(0.132 + f * 0.006, 0.022, 10, 24, Math.PI * 0.95), turbanMat);
        fold.position.set(side * 0.012, 0.052 + f * 0.022, -0.006);
        fold.rotation.x = Math.PI * 0.44;
        fold.rotation.y = side * -0.22;
        fold.rotation.z = side * (Math.PI * 0.08 + f * 0.04);
        hairGroup.add(fold);
      }
    }

    // Back bun peak (joora) under the turban
    const joora = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 12), turbanMat);
    joora.position.set(0, 0.118, 0.032);
    joora.scale.set(0.95, 0.72, 1.05);
    hairGroup.add(joora);

    // Tiny gold crest pin accent on front fold
    const crest = new THREE.Mesh(new THREE.SphereGeometry(0.009, 10, 8), goldMat);
    crest.position.set(0, 0.095, 0.138);
    crest.userData.noShadow = true;
    hairGroup.add(crest);

    hairGroup.position.y=.04;
    headGroup.add(hairGroup);
    return { headGroup, swayHairPivot };
  }

  // Base sculpted hair cap covering top, sides & back (+ bright painted anime hair-halo highlight ring!)
  const hairBase=new THREE.Group();headGroup.add(hairBase);
  const capGeo = new THREE.SphereGeometry(isFemale ? 0.128 : 0.131, 28, 22, 0, Math.PI * 2, 0, Math.PI * 0.48);
  const cap = new THREE.Mesh(capGeo, hairMat);
  cap.position.set(0, 0.014, -0.014);
  cap.rotation.x = -0.39;
  hairBase.add(cap);

  // Classic anime painted hair-halo specular highlight arc across crown
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.095,
  });
  const hairHalo = new THREE.Mesh(new THREE.TorusGeometry(isFemale ? 0.116 : 0.119, 0.012, 8, 24, Math.PI * 0.65), haloMat);
  hairHalo.position.set(0, 0.078, 0.02);
  hairHalo.rotation.x = Math.PI * 0.36;
  hairHalo.rotation.z = Math.PI * 0.18;
  hairHalo.userData.noShadow = true;
  hairBase.add(hairHalo);

  // Back scalp volume
  const backCap = new THREE.Mesh(new THREE.SphereGeometry(isFemale ? 0.122 : 0.124, 24, 18), hairMat);
  backCap.scale.set(1.03, 1.08, 0.76);
  backCap.position.set(0, 0.002, -0.056);
  hairGroup.add(backCap);

  // Thicker swept layered anime bangs across forehead
  const bangCount = isFemale ? 7 : 6;
  for (let i = 0; i < bangCount; i++) {
    const t = (i / (bangCount - 1)) * 2 - 1; // -1..1
    const bang = new THREE.Mesh(new THREE.ConeGeometry(0.034, isFemale ? 0.095 : 0.08, 12), hairMat);
    bang.scale.set(1.08, 1.0, 0.56);
    bang.position.set(t * 0.08, 0.074 - Math.abs(t) * 0.012, 0.1 - Math.abs(t) * 0.024);
    bang.rotation.x = Math.PI - 0.15;
    bang.rotation.z = t * -0.26 + 0.08;
    hairGroup.add(bang);
  }

  // Side face-framing locks
  for (const side of [-1, 1]) {
    const lockLen = isFemale ? 0.185 : 0.11;
    const sideLock = new THREE.Mesh(new THREE.ConeGeometry(0.03, lockLen, 10), hairMat);
    sideLock.scale.set(0.85, 1, 0.65);
    sideLock.position.set(side * 0.104, isFemale ? -0.015 : 0.015, 0.038);
    sideLock.rotation.x = Math.PI + 0.1;
    sideLock.rotation.z = side * -0.14;
    hairGroup.add(sideLock);
  }

  if (isFemale) {
    if (hairStyle === 'bun') {
      // Classic Indian chignon bun at back
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.068, 18, 14), hairMat);
      bun.position.set(0, -0.01, -0.135);
      hairGroup.add(bun);

      // Gold decorative hair pin
      const pinShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.15, 8), goldMat);
      pinShaft.position.set(0, 0.005, -0.138);
      pinShaft.rotation.z = Math.PI * 0.36;
      hairGroup.add(pinShaft);
      const pinBead = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 8), goldMat);
      pinBead.position.set(0.065, 0.035, -0.138);
      hairGroup.add(pinBead);

      if (hasGajra) {
        // White jasmine flower garland (gajra) wrapping the bun!
        const jasmineMat = new THREE.MeshStandardMaterial({ color: 0xfbf8ec, roughness: 0.72 });
        const florets = 14;
        for (let i = 0; i < florets; i++) {
          const ang = (i / florets) * Math.PI * 2;
          const bud = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), jasmineMat);
          bud.position.set(
            Math.cos(ang) * 0.064,
            -0.01 + Math.sin(ang) * 0.064,
            -0.118
          );
          hairGroup.add(bud);
        }
      }
    } else if (hairStyle === 'ponytail') {
      // Gold hair tie band
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.008, 8, 16), goldMat);
      band.position.set(0, 0.028, -0.125);
      hairGroup.add(band);

      swayHairPivot = new THREE.Group();
      swayHairPivot.position.set(0, 0.026, -0.13);
      const tailGeo = new THREE.ConeGeometry(0.056, 0.32, 14);
      tailGeo.translate(0, -0.16, 0);
      const tail = new THREE.Mesh(tailGeo, hairMat);
      tail.rotation.x = -0.28;
      swayHairPivot.add(tail);
      // Secondary layered tuft
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.22, 10), hairMat);
      tuft.position.set(0, -0.1, -0.028);
      tuft.rotation.x = -0.42;
      swayHairPivot.add(tuft);
      hairGroup.add(swayHairPivot);
    } else {
      // Flowing long layered anime waves + gold hair clip
      const clip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.01, 0.012), goldMat);
      clip.position.set(0.078, 0.048, 0.065);
      clip.rotation.z = -0.28;
      clip.rotation.y = 0.55;
      hairGroup.add(clip);

      swayHairPivot = new THREE.Group();
      swayHairPivot.position.set(0, -0.02, -0.095);
      const sheetGeo = new THREE.CylinderGeometry(0.11, 0.145, 0.3, 18, 1, false, Math.PI * 0.65, Math.PI * 0.7);
      sheetGeo.translate(0, -0.14, 0);
      const sheet = new THREE.Mesh(sheetGeo, hairMat);
      sheet.rotation.x = -0.12;
      swayHairPivot.add(sheet);
      const backBulk = new THREE.Mesh(new THREE.ConeGeometry(0.118, 0.29, 14), hairMat);
      backBulk.scale.set(1.0, 1.0, 0.45);
      backBulk.position.set(0, -0.15, -0.012);
      backBulk.rotation.x = Math.PI + 0.12;
      swayHairPivot.add(backBulk);
      hairGroup.add(swayHairPivot);
    }
  } else {
    // Men's layered modern/classic swept anime hair spikes
    const crownCount = hairStyle === 'waves' ? 9 : 7;
    for (let i = 0; i < crownCount; i++) {
      const ang = (i / crownCount) * Math.PI * 2;
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.088, 10), hairMat);
      tuft.position.set(Math.cos(ang) * 0.065, 0.105, Math.sin(ang) * 0.055 - 0.012);
      tuft.rotation.x = Math.sin(ang) * 0.55 - 0.28;
      tuft.rotation.z = -Math.cos(ang) * 0.55;
      hairGroup.add(tuft);
    }
    const topSweep = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), hairMat);
    topSweep.scale.set(1.15, 0.62, 1.25);
    topSweep.position.set(0.01, 0.112, 0.01);
    topSweep.rotation.z = -0.18;
    hairGroup.add(topSweep);
  }

  headGroup.add(hairGroup);
  return { headGroup, swayHairPivot };
}

// =============================================================================
// Flared Skirt / Pleat Geometry Builders
// =============================================================================

function createPleatedSkirtGeometry(topR, bottomR, height, pleats = 18, waveAmp = 0.018) {
  const segR = 64;
  const segH = 16;
  const geo = new THREE.CylinderGeometry(topR, bottomR, height, segR, segH, true);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = 1 - (y + height / 2) / height; // 0 at top, 1 at bottom
    const ang = Math.atan2(z, x);
    // Natural gravity bell-curve flare + crisp undulating fabric pleats
    const bell = Math.sin(t * Math.PI * 0.5) * (bottomR - topR) * 0.12;
    const pleatWave = Math.sin(ang * pleats) * waveAmp * (0.2 + t * 0.85);
    const r = Math.hypot(x, z) + pleatWave + bell;
    pos.setX(i, Math.cos(ang) * r);
    pos.setZ(i, Math.sin(ang) * r);
  }
  geo.computeVertexNormals();
  return geo;
}

// Sculpted high-poly LatheGeometry limb segments (natural bicep/calf/waist taper)
function createTaperedLimbGeometry(topR, midR, botR, len, midBias = 0.42) {
  const pts = [
    new THREE.Vector2(topR * 0.86, len * 0.5),
    new THREE.Vector2(topR, len * 0.38),
    new THREE.Vector2(midR, len * (0.5 - midBias)),
    new THREE.Vector2(botR * 1.06, -len * 0.36),
    new THREE.Vector2(botR * 0.9, -len * 0.5),
  ];
  return new THREE.LatheGeometry(pts, 24);
}

// =============================================================================
// Articulated Limbs & Footwear Builder
// =============================================================================

function buildArm({ side, isFemale, skinMat, sleeveMat, trimMat, goldMat, hasBangles, hasWatch }) {
  const shoulder = new THREE.Group();
  const sx = side * (isFemale ? 0.172 : 0.212);
  shoulder.position.set(sx, isFemale ? 0.34 : 0.385, 0);

  // Sculpted shoulder cap / short sleeve (high-poly 24x18 blend)
  const shoulderCap = new THREE.Mesh(
    new THREE.SphereGeometry(isFemale ? 0.05 : 0.06, 24, 18),
    sleeveMat
  );
  shoulder.add(shoulderCap);

  // Upper arm (sculpted LatheGeometry taper)
  const upperLen = isFemale ? 0.24 : 0.265;
  const upperArm = new THREE.Mesh(
    createTaperedLimbGeometry(
      isFemale ? 0.037 : 0.045,
      isFemale ? 0.035 : 0.044,
      isFemale ? 0.03 : 0.037,
      upperLen,
      0.42
    ),
    isFemale ? skinMat : sleeveMat
  );
  upperArm.position.set(0, -upperLen * 0.5, 0);
  upperArm.scale.x=upperArm.scale.z=1.08;
  shoulder.add(upperArm);

  // Short sleeve cuff on women (saree/choli/kameez)
  if (isFemale) {
    const sleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.039, 0.105, 24),
      sleeveMat
    );
    sleeve.position.set(0, -0.052, 0);
    shoulder.add(sleeve);
    if (trimMat) {
      const cuff = new THREE.Mesh(
        new THREE.TorusGeometry(0.039, 0.0045, 10, 24),
        trimMat
      );
      cuff.rotation.x = Math.PI / 2;
      cuff.position.set(0, -0.102, 0);
      shoulder.add(cuff);
    }
  }

  // Elbow pivot
  const elbow = new THREE.Group();
  elbow.position.set(0, -upperLen, 0);
  shoulder.add(elbow);

  const elbowJoint = new THREE.Mesh(
    new THREE.SphereGeometry(isFemale ? 0.031 : 0.038, 20, 14),
    isFemale ? skinMat : sleeveMat
  );
  elbow.add(elbowJoint);

  // Forearm (sculpted LatheGeometry taper)
  const foreLen = isFemale ? 0.22 : 0.24;
  const forearm = new THREE.Mesh(
    createTaperedLimbGeometry(
      isFemale ? 0.03 : 0.036,
      isFemale ? 0.028 : 0.035,
      isFemale ? 0.022 : 0.027,
      foreLen,
      0.34
    ),
    isFemale ? skinMat : sleeveMat
  );
  forearm.position.set(0, -foreLen * 0.5, 0);
  elbow.add(forearm);

  // Gold/colored bangles for women
  if (hasBangles) {
    for (let i = 0; i < 3; i++) {
      const bangle = new THREE.Mesh(new THREE.TorusGeometry(0.027, 0.0038, 6, 16), goldMat);
      bangle.rotation.x = Math.PI / 2;
      bangle.position.set(0, -foreLen + 0.032 + i * 0.011, 0);
      bangle.userData.noShadow = true;
      elbow.add(bangle);
    }
  } else if (hasWatch && side === -1) {
    const watchBand = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.0055, 6, 16), new THREE.MeshStandardMaterial({ color: 0x222024, roughness: 0.4, metalness: 0.4 }));
    watchBand.rotation.x = Math.PI / 2;
    watchBand.position.set(0, -foreLen + 0.028, 0);
    elbow.add(watchBand);
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.006, 12), goldMat);
    dial.position.set(0, -foreLen + 0.028, 0.031);
    dial.rotation.x = Math.PI / 2;
    elbow.add(dial);
  }

  // Hand
  const hand = new THREE.Mesh(new THREE.SphereGeometry(isFemale ? 0.026 : 0.032, 12, 10), skinMat);
  hand.scale.set(0.75, 1.28, 0.95);
  hand.position.set(0, -foreLen - 0.026, 0.004);
  elbow.add(hand);
  const fingerSize=isFemale?.008:.009;
  for(let j=0;j<4;j++){
    const finger=new THREE.Mesh(new THREE.SphereGeometry(fingerSize,8,6),skinMat);
    const len=[.024,.029,.027,.021][j]*(isFemale?.91:1);
    finger.position.set(-side*.005,hand.position.y-.023-len*.61,.004+(j-1.5)*fingerSize*1.62);
    finger.scale.y=len/fingerSize;
    finger.rotation.z=-side*.19;
    elbow.add(finger);
  }
  const thumb=new THREE.Mesh(new THREE.SphereGeometry(.011,8,6),skinMat);
  thumb.position.set(-side*.013,hand.position.y-.004,.029);
  thumb.rotation.x=-.46;thumb.scale.y=2.05;elbow.add(thumb);

  return { shoulder, elbow };
}

function buildLeg({ side, isFemale, skinMat, pantMat, shoeMat, goldMat, isSandal }) {
  const hip = new THREE.Group();
  const hx = side * (isFemale ? 0.088 : 0.098);
  hip.position.set(hx, 0, 0);

  // Thigh (sculpted LatheGeometry thigh taper)
  const thighLen = isFemale ? 0.39 : 0.42;
  const thigh = new THREE.Mesh(
    createTaperedLimbGeometry(
      isFemale ? 0.07 : 0.074,
      isFemale ? 0.065 : 0.069,
      isFemale ? 0.05 : 0.054,
      thighLen,
      0.38
    ),
    pantMat
  );
  thigh.position.set(0, -thighLen * 0.5, 0);
  hip.add(thigh);

  // Knee pivot
  const knee = new THREE.Group();
  knee.position.set(0, -thighLen, 0);
  hip.add(knee);

  const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(isFemale ? 0.051 : 0.055, 20, 14), pantMat);
  knee.add(kneeCap);

  // Shin (sculpted LatheGeometry calf curve!)
  const shinLen = isFemale ? 0.38 : 0.41;
  const shin = new THREE.Mesh(
    createTaperedLimbGeometry(
      isFemale ? 0.05 : 0.054,
      isFemale ? 0.053 : 0.057,
      isFemale ? 0.033 : 0.037,
      shinLen,
      0.3
    ),
    pantMat
  );
  shin.position.set(0, -shinLen * 0.5, 0);
  knee.add(shin);

  // Ankle pivot
  const ankle = new THREE.Group();
  ankle.position.set(0, -shinLen, 0);
  knee.add(ankle);

  if (isSandal) {
    // Bare foot + flat gold/leather Indian chappal sandal
    const footSkin = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.038, 0.148), skinMat);
    footSkin.position.set(0, -0.02, 0.044);
    ankle.add(footSkin);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.016, 0.165), shoeMat);
    sole.position.set(0, -0.044, 0.046);
    ankle.add(sole);

    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.0055, 6, 14, Math.PI), goldMat);
    strap.position.set(0, -0.018, 0.055);
    strap.rotation.y = Math.PI * 0.5;
    strap.rotation.x = 0.25;
    ankle.add(strap);
  } else {
    // Traditional Mojari / Jutti or Modern Smart Shoe
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.052, 0.175), shoeMat);
    shoe.position.set(0, -0.026, 0.048);
    ankle.add(shoe);

    const toe = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 10), shoeMat);
    toe.scale.set(0.95, 0.65, 1.35);
    toe.position.set(0, -0.03, 0.125);
    ankle.add(toe);

    const sole = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.012, 0.185),
      new THREE.MeshStandardMaterial({ color: 0x1a1514, roughness: 0.85 })
    );
    sole.position.set(0, -0.05, 0.05);
    ankle.add(sole);
  }

  return { hip, knee, ankle };
}

// =============================================================================
// Full Outfit Builders (6 Rich Indian Archetypes)
// =============================================================================

export function marketActor(fruit,identity=null,costume=null){
  const spec=identity===null?(fruit?4:10):(identity*7+9)%NPC_SPECS.length;
  const rig=createIndianNPCMesh(NPC_SPECS[costume??spec],Math.random,identity??0);
  rig.root.scale.setScalar(1.075);
  rig.leftArm.elbow.rotation.x=-.75;
  rig.rightArm.elbow.rotation.x=-.43;
  return {grp:rig.root,head:rig.headGroup,legs:[rig.leftLeg,rig.rightLeg],left:rig.leftArm,right:rig.rightArm,armR:rig.rightArm.shoulder,torso:rig.spine};
}
function createIndianNPCMesh(spec, rng, identity=0) {
  const { gender, outfit, primaryHex, secondaryHex, accentHex } = spec;
  const isFemale = gender === 'female';

  const root = new THREE.Group();
  const hipHeight = isFemale ? 0.82 : 0.88;
  const pelvis = new THREE.Group();
  pelvis.position.set(0, hipHeight, 0);
  root.add(pelvis);

  const skinColor = SKIN_TONES[Math.floor(rng() * SKIN_TONES.length)];
  const pigment=HAIR_COLORS[Math.floor(rng()*HAIR_COLORS.length)];
  const hairColor=outfit==='elder'?(identity%2?0x98918b:0x5a5050):identity%5===2?0x513029:pigment;
  const irisColor = IRIS_COLORS[Math.floor(rng() * IRIS_COLORS.length)];

  const skinMat = makeSkinMat(skinColor);
  const hairMat = makeHairMat(hairColor);
  const goldMat = makeGoldMat();
  const primaryMat = makeSilkMat(primaryHex, outfit !== 'smartcasual', true);
  const secondaryMat = makeSilkMat(secondaryHex, outfit !== 'smartcasual', true);
  const zariMat = makeZariMat(accentHex || primaryHex, true);
  const shoeMat = new THREE.MeshStandardMaterial({
    color: outfit === 'smartcasual' ? 0x2e211a : 0x6b3b1e,
    roughness: 0.45,
    metalness: 0.12,
  });

  // Spine / Torso
  const spine = new THREE.Group();
  spine.position.set(0, 0.05, 0);
  pelvis.add(spine);

  const torsoHeight = isFemale ? 0.36 : 0.42;

  // Pelvis core
  const pelvisMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(isFemale ? 0.135 : 0.145, isFemale ? 0.145 : 0.142, 0.12, 18),
    outfit === 'smartcasual' || outfit === 'salwar' || outfit === 'kurta' ? secondaryMat : primaryMat
  );
  pelvis.add(pelvisMesh);

  let clothSwayPivots = [];
  let pantMat = secondaryMat;
  let sleeveMat = primaryMat;

  // ---- Build Outfit-Specific Torso, Skirts & Draped Cloth ----
  if (outfit === 'saree') {
    sleeveMat = secondaryMat; // Choli blouse
    pantMat = primaryMat;

    // Fitted Choli blouse
    const blouse = new THREE.Mesh(new THREE.CylinderGeometry(0.142, 0.118, 0.21, 20), secondaryMat);
    blouse.position.set(0, torsoHeight - 0.105, 0);
    spine.add(blouse);

    // Subtle bare midriff band between blouse & draped saree waist
    const midriff = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.122, 0.11, 18), skinMat);
    midriff.position.set(0, 0.1, 0);
    spine.add(midriff);

    // Gold waist trim (kamarbandh / saree tuck border)
    const waistBand = new THREE.Mesh(new THREE.TorusGeometry(0.136, 0.012, 8, 26), goldMat);
    waistBand.rotation.x = Math.PI / 2;
    waistBand.position.set(0, 0.025, 0);
    pelvis.add(waistBand);

    // Long draped saree skirt (ankle-length wrapped cylinder with front pleat fan)
    const skirt = new THREE.Mesh(createPleatedSkirtGeometry(0.142, 0.185, 0.78, 12, 0.01), primaryMat);
    skirt.position.set(0, -0.37, 0);
    pelvis.add(skirt);

    // Ornate Zari bottom border of saree
    const bottomBorder = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.188, 0.095, 32, 1, true), zariMat);
    bottomBorder.position.set(0, -0.71, 0);
    pelvis.add(bottomBorder);

    // Crisp front vertical pleats fan
    for (let p = -2; p <= 2; p++) {
      const pleat = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.75, 0.018), p === 0 ? zariMat : primaryMat);
      pleat.position.set(p * 0.026, -0.37, 0.155 - Math.abs(p) * 0.008);
      pleat.rotation.y = p * 0.12;
      pelvis.add(pleat);
    }

    // Sweeping diagonal Pallu draped across chest -> over left shoulder -> trailing down back
    const chestPallu = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.42, 0.025), primaryMat);
    chestPallu.position.set(-0.02, 0.21, 0.125);
    chestPallu.rotation.z = -0.52;
    chestPallu.rotation.x = -0.14;
    spine.add(chestPallu);

    const chestZari = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.42, 0.028), zariMat);
    chestZari.position.set(-0.115, 0.21, 0.128);
    chestZari.rotation.z = -0.52;
    chestZari.rotation.x = -0.14;
    spine.add(chestZari);

    // Trailing back pallu pivot (animates gently as she walks!)
    const palluPivot = new THREE.Group();
    palluPivot.position.set(-0.12, 0.36, -0.075);
    const palluBody = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 0.022), primaryMat);
    palluBody.position.set(0, -0.36, -0.04);
    palluBody.rotation.x = 0.12;
    palluPivot.add(palluBody);
    const palluEndZari = new THREE.Mesh(new THREE.BoxGeometry(0.244, 0.13, 0.026), zariMat);
    palluEndZari.position.set(0, -0.68, -0.08);
    palluEndZari.rotation.x = 0.12;
    palluPivot.add(palluEndZari);
    spine.add(palluPivot);
    clothSwayPivots.push({ pivot: palluPivot, amp: 0.11, phaseOffset: 0.4 });

  } else if (outfit === 'lehenga') {
    sleeveMat = secondaryMat; // Embroidered choli blouse
    pantMat = primaryMat;

    // Fitted choli blouse
    const choli = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.114, 0.20, 20), secondaryMat);
    choli.position.set(0, torsoHeight - 0.1, 0);
    spine.add(choli);
    const choliHem = new THREE.Mesh(new THREE.TorusGeometry(0.114, 0.009, 6, 22), goldMat);
    choliHem.rotation.x = Math.PI / 2;
    choliHem.position.set(0, torsoHeight - 0.195, 0);
    spine.add(choliHem);

    // Subtle midriff
    const midriff = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.126, 0.12, 18), skinMat);
    midriff.position.set(0, 0.105, 0);
    spine.add(midriff);

    // Voluminous flared Lehenga skirt with sculpted pleats
    const lehenga = new THREE.Mesh(createPleatedSkirtGeometry(0.14, 0.34, 0.78, 20, 0.024), primaryMat);
    lehenga.position.set(0, -0.37, 0);
    pelvis.add(lehenga);

    // Wide embroidered gold zari hem band
    const hemBand = new THREE.Mesh(createPleatedSkirtGeometry(0.30, 0.348, 0.13, 20, 0.022), zariMat);
    hemBand.position.set(0, -0.695, 0);
    pelvis.add(hemBand);

    // Secondary mid-skirt gold ring
    const midBand = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.008, 6, 36), goldMat);
    midBand.rotation.x = Math.PI / 2;
    midBand.position.set(0, -0.45, 0);
    pelvis.add(midBand);

    // High ornate waistband
    const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.136, 0.142, 0.055, 22), zariMat);
    waist.position.set(0, 0.01, 0);
    pelvis.add(waist);

    // Sheer-edged draped Dupatta pinned on right shoulder, flowing around back
    const dupattaMat = makeSilkMat(accentHex || secondaryHex, false, true);
    dupattaMat.transparent = true;
    dupattaMat.opacity = 0.88;

    const dupFront = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.56, 0.018), dupattaMat);
    dupFront.position.set(0.12, 0.08, 0.115);
    dupFront.rotation.z = 0.28;
    spine.add(dupFront);

    const dupPivot = new THREE.Group();
    dupPivot.position.set(-0.08, 0.33, -0.09);
    const dupTail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.62, 0.016), dupattaMat);
    dupTail.position.set(0, -0.31, -0.03);
    dupTail.rotation.x = 0.16;
    dupPivot.add(dupTail);
    const dupGold = new THREE.Mesh(new THREE.BoxGeometry(0.224, 0.055, 0.018), goldMat);
    dupGold.position.set(0, -0.60, -0.075);
    dupGold.rotation.x = 0.16;
    dupPivot.add(dupGold);
    spine.add(dupPivot);
    clothSwayPivots.push({ pivot: dupPivot, amp: 0.13, phaseOffset: 1.1 });

  } else if (outfit === 'salwar') {
    sleeveMat = primaryMat;
    pantMat = secondaryMat;

    // Fitted upper Kameez torso
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.125, torsoHeight, 20), primaryMat);
    upper.position.set(0, torsoHeight * 0.5, 0);
    spine.add(upper);

    // Gold embroidered neckline placket
    const placket = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.15, 0.015), goldMat);
    placket.position.set(0, torsoHeight - 0.085, 0.135);
    spine.add(placket);

    // Flared knee-length Kameez tunic skirt
    const kameezSkirt = new THREE.Mesh(createPleatedSkirtGeometry(0.138, 0.205, 0.44, 14, 0.01), primaryMat);
    kameezSkirt.position.set(0, -0.2, 0);
    pelvis.add(kameezSkirt);
    const kameezHem = new THREE.Mesh(new THREE.CylinderGeometry(0.198, 0.208, 0.055, 28, 1, true), zariMat);
    kameezHem.position.set(0, -0.395, 0);
    pelvis.add(kameezHem);

    // Flowing Dupatta draped around neck with two animated rear tails
    const dupMat = makeSilkMat(accentHex || secondaryHex, false, true);
    dupMat.transparent = true;
    dupMat.opacity = 0.9;

    const neckLoop = new THREE.Mesh(new THREE.TorusGeometry(0.138, 0.036, 10, 24), dupMat);
    neckLoop.rotation.x = Math.PI * 0.42;
    neckLoop.position.set(0, torsoHeight - 0.05, 0.03);
    spine.add(neckLoop);

    for (const side of [-1, 1]) {
      const tailPivot = new THREE.Group();
      tailPivot.position.set(side * 0.12, torsoHeight - 0.02, -0.075);
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.54, 0.016), dupMat);
      tail.position.set(0, -0.27, -0.025);
      tail.rotation.x = 0.14;
      tailPivot.add(tail);
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.045, 0.018), goldMat);
      tip.position.set(0, -0.52, -0.06);
      tip.rotation.x = 0.14;
      tailPivot.add(tip);
      spine.add(tailPivot);
      clothSwayPivots.push({ pivot: tailPivot, amp: 0.14, phaseOffset: side * 0.65 });
    }

  } else if (outfit === 'kurta') {
    // Men's Kurta Pajama + Nehru Jacket/Vest
    sleeveMat = primaryMat; // Kurta sleeves
    pantMat = secondaryMat; // Crisp ivory/off-white pajama

    // Kurta torso
    const kurta = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.16, torsoHeight, 20), primaryMat);
    kurta.position.set(0, torsoHeight * 0.5, 0);
    spine.add(kurta);

    // Mandarin collar
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.074, 0.048, 18), primaryMat);
    collar.position.set(0, torsoHeight + 0.015, 0);
    spine.add(collar);

    // Ornate Nehru Jacket/Vest worn over the Kurta
    const vestMat = makeSilkMat(accentHex || '#24347a', true, false);
    const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.194, 0.17, torsoHeight * 0.88, 22), vestMat);
    vest.position.set(0, torsoHeight * 0.5, 0);
    spine.add(vest);

    // Vertical gold buttons down the Nehru vest front
    for (let b = 0; b < 4; b++) {
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 8, 8), goldMat);
      btn.position.set(0, torsoHeight * 0.78 - b * 0.075, 0.184);
      btn.userData.noShadow = true;
      spine.add(btn);
    }

    // Pocket square accent
    const pocketSq = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.022, 0.008), goldMat);
    pocketSq.position.set(0.095, torsoHeight * 0.76, 0.168);
    pocketSq.rotation.z = 0.25;
    spine.add(pocketSq);

    // Lower Kurta tails reaching mid-thigh
    const kurtaTail = new THREE.Mesh(new THREE.CylinderGeometry(0.162, 0.185, 0.34, 22), primaryMat);
    kurtaTail.position.set(0, -0.15, 0);
    pelvis.add(kurtaTail);

  } else if (outfit === 'festive') {
    // Men's Festive Silk Tunic + Draped Stole
    sleeveMat = primaryMat;
    pantMat = secondaryMat;

    const tunic = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.162, torsoHeight, 22), primaryMat);
    tunic.position.set(0, torsoHeight * 0.5, 0);
    spine.add(tunic);

    // Gold embroidered neckline & front placket
    const placket = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.2, 0.018), zariMat);
    placket.position.set(0, torsoHeight - 0.11, 0.175);
    spine.add(placket);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.074, 0.05, 18), zariMat);
    collar.position.set(0, torsoHeight + 0.018, 0);
    spine.add(collar);

    // Lower festive tunic hem
    const tunicSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.192, 0.36, 22), primaryMat);
    tunicSkirt.position.set(0, -0.16, 0);
    pelvis.add(tunicSkirt);
    const hemTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.188, 0.196, 0.055, 24, 1, true), zariMat);
    hemTrim.position.set(0, -0.32, 0);
    pelvis.add(hemTrim);

    // Draped Silk Stole over both shoulders with animated front/back fringe tails
    const stoleMat = makeSilkMat(accentHex || '#f2e9d6', true, true);
    const stoleLoop = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.032, 10, 24), stoleMat);
    stoleLoop.rotation.x = Math.PI * 0.44;
    stoleLoop.position.set(0, torsoHeight - 0.025, 0.02);
    spine.add(stoleLoop);

    for (const side of [-1, 1]) {
      const stolePivot = new THREE.Group();
      stolePivot.position.set(side * 0.135, torsoHeight - 0.03, 0.145);
      const frontStrip = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.5, 0.018), stoleMat);
      frontStrip.position.set(0, -0.25, 0.025);
      stolePivot.add(frontStrip);
      const tassel = new THREE.Mesh(new THREE.BoxGeometry(0.096, 0.055, 0.02), goldMat);
      tassel.position.set(0, -0.5, 0.025);
      stolePivot.add(tassel);
      spine.add(stolePivot);
      clothSwayPivots.push({ pivot: stolePivot, amp: 0.09, phaseOffset: side * 0.5 });
    }

  } else if (outfit === 'pandit') {
    // Temple Sadhu / Priest (Pandit): saffron dhoti + angavastram shawl + rudraksha mala
    sleeveMat = skinMat;
    pantMat = primaryMat;

    // Bare/draped upper torso with saffron angavastram shawl
    const upperBody = new THREE.Mesh(new THREE.CylinderGeometry(0.184, 0.158, torsoHeight, 20), skinMat);
    upperBody.position.set(0, torsoHeight * 0.5, 0);
    spine.add(upperBody);

    // Diagonal saffron angavastram cloth draped across chest & over left shoulder
    const shawlChest = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.48, 0.032), primaryMat);
    shawlChest.position.set(-0.02, torsoHeight * 0.52, 0.138);
    shawlChest.rotation.z = -0.52;
    shawlChest.rotation.x = -0.14;
    spine.add(shawlChest);

    const shawlBorder = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.48, 0.036), zariMat);
    shawlBorder.position.set(-0.11, torsoHeight * 0.52, 0.142);
    shawlBorder.rotation.z = -0.52;
    shawlBorder.rotation.x = -0.14;
    spine.add(shawlBorder);

    // Trailing back shawl end
    const shawlPivot = new THREE.Group();
    shawlPivot.position.set(-0.13, torsoHeight - 0.02, -0.09);
    const shawlTail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.58, 0.022), primaryMat);
    shawlTail.position.set(0, -0.29, -0.03);
    shawlTail.rotation.x = 0.14;
    shawlPivot.add(shawlTail);
    const shawlTip = new THREE.Mesh(new THREE.BoxGeometry(0.224, 0.06, 0.024), zariMat);
    shawlTip.position.set(0, -0.56, -0.07);
    shawlTip.rotation.x = 0.14;
    shawlPivot.add(shawlTip);
    spine.add(shawlPivot);
    clothSwayPivots.push({ pivot: shawlPivot, amp: 0.1, phaseOffset: 0.6 });

    // Rudraksha mala bead necklace
    const beadMat = new THREE.MeshStandardMaterial({ color: 0x5c2f18, roughness: 0.8 });
    const malaBeads = 16;
    for (let b = 0; b < malaBeads; b++) {
      const ang = (b / malaBeads) * Math.PI * 2;
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), beadMat);
      bead.position.set(
        Math.sin(ang) * 0.088,
        torsoHeight - 0.04 - Math.cos(ang) * 0.095,
        0.115 + Math.cos(ang) * 0.04
      );
      bead.userData.noShadow = true;
      spine.add(bead);
    }

    // Draped Saffron Dhoti lower garment
    const dhoti = new THREE.Mesh(createPleatedSkirtGeometry(0.155, 0.215, 0.66, 14, 0.014), primaryMat);
    dhoti.position.set(0, -0.31, 0);
    pelvis.add(dhoti);
    const dhotiBorder = new THREE.Mesh(new THREE.CylinderGeometry(0.208, 0.218, 0.065, 28, 1, true), zariMat);
    dhotiBorder.position.set(0, -0.61, 0);
    pelvis.add(dhotiBorder);

    // Waist sash knot
    const sash = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.018, 8, 24), zariMat);
    sash.rotation.x = Math.PI / 2;
    sash.position.set(0, 0.025, 0);
    pelvis.add(sash);

  } else if (outfit === 'sardar') {
    // Sikh Sardar Gentleman: tailored kurta + royal bandhgala vest & trousers
    sleeveMat = primaryMat;
    pantMat = secondaryMat;

    const kurta = new THREE.Mesh(new THREE.CylinderGeometry(0.188, 0.164, torsoHeight, 22), primaryMat);
    kurta.position.set(0, torsoHeight * 0.5, 0);
    spine.add(kurta);

    // Bandhgala royal vest with gold buttons & mandarin collar
    const vestMat = makeSilkMat(accentHex || FABRIC_PALETTES.indigo, true, false);
    const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.198, 0.174, torsoHeight * 0.92, 22), vestMat);
    vest.position.set(0, torsoHeight * 0.5, 0);
    spine.add(vest);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.078, 0.052, 18), vestMat);
    collar.position.set(0, torsoHeight + 0.018, 0);
    spine.add(collar);

    for (let b = 0; b < 5; b++) {
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 8, 8), goldMat);
      btn.position.set(0, torsoHeight * 0.84 - b * 0.068, 0.188);
      btn.userData.noShadow = true;
      spine.add(btn);
    }

    const pocketSq = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.024, 0.008), goldMat);
    pocketSq.position.set(0.098, torsoHeight * 0.78, 0.172);
    pocketSq.rotation.z = 0.22;
    spine.add(pocketSq);

    const kurtaTail = new THREE.Mesh(new THREE.CylinderGeometry(0.166, 0.19, 0.34, 22), primaryMat);
    kurtaTail.position.set(0, -0.15, 0);
    pelvis.add(kurtaTail);

  } else if (outfit === 'elder') {
    // Classic Indian Elder / Grandfather (Dada-ji): ivory dhoti-kurta + cream Nehru shawl
    sleeveMat = primaryMat;
    pantMat = primaryMat;

    const kurta = new THREE.Mesh(new THREE.CylinderGeometry(0.182, 0.16, torsoHeight, 20), primaryMat);
    kurta.position.set(0, torsoHeight * 0.5, 0);
    spine.add(kurta);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.074, 0.045, 18), primaryMat);
    collar.position.set(0, torsoHeight + 0.015, 0);
    spine.add(collar);

    // Cream woven Nehru shawl draped comfortably over both shoulders
    const shawlMat = makeSilkMat(accentHex || '#e7dbc2', false, true);
    const shawlWrap = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.042, 10, 24), shawlMat);
    shawlWrap.rotation.x = Math.PI * 0.44;
    shawlWrap.position.set(0, torsoHeight - 0.04, 0.01);
    spine.add(shawlWrap);

    const shawlDrape = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.46, 0.028), shawlMat);
    shawlDrape.position.set(-0.14, torsoHeight * 0.44, 0.13);
    shawlDrape.rotation.z = -0.12;
    spine.add(shawlDrape);

    // Crisp ivory Dhoti
    const dhoti = new THREE.Mesh(createPleatedSkirtGeometry(0.154, 0.21, 0.68, 14, 0.012), primaryMat);
    dhoti.position.set(0, -0.32, 0);
    pelvis.add(dhoti);

    const dhotiEdge = new THREE.Mesh(new THREE.CylinderGeometry(0.204, 0.214, 0.04, 24, 1, true), zariMat);
    dhotiEdge.position.set(0, -0.64, 0);
    pelvis.add(dhotiEdge);

  } else if (outfit === 'student') {
    // Modern Indian College Student: cropped jacket/hoodie + jeans/sneakers + backpack
    sleeveMat = primaryMat;
    pantMat = secondaryMat;

    // Inner contrasting tee
    const teeMat = new THREE.MeshStandardMaterial({ color: accentHex || '#f2e9d6', roughness: 0.7 });
    const tee = new THREE.Mesh(new THREE.CylinderGeometry(0.172, 0.148, torsoHeight, 20), teeMat);
    tee.position.set(0, torsoHeight * 0.5, 0);
    spine.add(tee);

    // Cropped jacket / open hoodie panels
    const jacket = new THREE.Mesh(new THREE.CylinderGeometry(0.194, 0.168, torsoHeight * 0.86, 20, 1, false, Math.PI * 0.18, Math.PI * 1.64), primaryMat);
    jacket.position.set(0, torsoHeight * 0.53, -0.004);
    spine.add(jacket);

    // Hood resting on upper back
    const hood = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.028, 10, 18, Math.PI * 1.2), primaryMat);
    hood.position.set(0, torsoHeight - 0.01, -0.075);
    hood.rotation.x = Math.PI * 0.35;
    hood.rotation.z = Math.PI * 0.9;
    spine.add(hood);

    // Compact college backpack + crossbody straps
    const packMat = new THREE.MeshStandardMaterial({ color: 0x2a2d36, roughness: 0.65, metalness: 0.08 });
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.34, 0.14), packMat);
    pack.position.set(0, torsoHeight * 0.52, -0.21);
    spine.add(pack);
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.14, 0.05), makeSilkMat(accentHex || FABRIC_PALETTES.marigold, false, false));
    pocket.position.set(0, torsoHeight * 0.36, -0.285);
    spine.add(pocket);

    for (const side of [-1, 1]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.032, torsoHeight * 0.95, 0.018), packMat);
      strap.position.set(side * 0.115, torsoHeight * 0.52, 0.155);
      strap.rotation.z = side * -0.06;
      spine.add(strap);
    }

  } else if (outfit === 'vendor') {
    // Indian Chai / Street Vendor: cotton apron over kurta + shoulder gamcha towel
    sleeveMat = primaryMat;
    pantMat = secondaryMat;

    const kurta = new THREE.Mesh(new THREE.CylinderGeometry(0.184, 0.16, torsoHeight, 20), primaryMat);
    kurta.position.set(0, torsoHeight * 0.5, 0);
    spine.add(kurta);

    // Crisp cotton apron over front torso & upper legs
    const apronMat = new THREE.MeshStandardMaterial({ color: 0xf4eee0, roughness: 0.78 });
    const bib = new THREE.Mesh(new THREE.BoxGeometry(0.22, torsoHeight * 0.78, 0.024), apronMat);
    bib.position.set(0, torsoHeight * 0.42, 0.172);
    spine.add(bib);
    const apronSkirt = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.028), apronMat);
    apronSkirt.position.set(0, -0.14, 0.162);
    pelvis.add(apronSkirt);
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.156, 0.014, 8, 22), apronMat);
    tie.rotation.x = Math.PI / 2;
    tie.position.set(0, 0.04, 0);
    pelvis.add(tie);

    // Folded bright shoulder towel (gamcha)
    const gamchaMat = makeSilkMat(accentHex || FABRIC_PALETTES.crimson, false, true);
    const gamcha = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.42, 0.028), gamchaMat);
    gamcha.position.set(0.145, torsoHeight * 0.72, 0.05);
    gamcha.rotation.x = 0.08;
    spine.add(gamcha);

    // Brass chai serving tray + kettle + tiny clay kulhad cups carried in front
    const trayGroup = new THREE.Group();
    trayGroup.position.set(0, 0.08, 0.36);
    const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.175, 0.018, 22), goldMat);
    trayGroup.add(tray);
    const trayRim = new THREE.Mesh(new THREE.TorusGeometry(0.186, 0.008, 8, 24), goldMat);
    trayRim.rotation.x = Math.PI / 2;
    trayRim.position.y = 0.012;
    trayGroup.add(trayRim);
    // Brass kettle
    const kettle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.068, 0.125, 16), goldMat);
    kettle.position.set(-0.045, 0.072, -0.02);
    trayGroup.add(kettle);
    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 8), goldMat);
    lid.position.set(-0.045, 0.142, -0.02);
    trayGroup.add(lid);
    // Clay kulhad chai cups
    const clayMat = new THREE.MeshStandardMaterial({ color: 0xb86d3e, roughness: 0.85 });
    for (let c = 0; c < 3; c++) {
      const ang = c * 1.15 - 0.5;
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.019, 0.052, 12), clayMat);
      cup.position.set(0.068 + Math.cos(ang) * 0.032, 0.036, Math.sin(ang) * 0.048 + 0.02);
      trayGroup.add(cup);
    }
    spine.add(trayGroup);

  } else {
    // Modern Indian Smart-Casual Shirt + Tailored Trousers
    sleeveMat = primaryMat;
    pantMat = secondaryMat;

    const shirt = new THREE.Mesh(new THREE.CylinderGeometry(0.186, 0.155, torsoHeight, 20), primaryMat);
    shirt.position.set(0, torsoHeight * 0.5, 0);
    spine.add(shirt);

    // Shirt collar
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.015, 8, 18), primaryMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, torsoHeight + 0.008, 0);
    spine.add(collar);

    // Button placket
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.032, torsoHeight * 0.9, 0.01), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }));
    strip.position.set(0, torsoHeight * 0.48, 0.172);
    spine.add(strip);

    // Leather belt with brass buckle
    const beltMat = new THREE.MeshStandardMaterial({ color: 0x2c1b12, roughness: 0.42, metalness: 0.1 });
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.152, 0.152, 0.042, 20), beltMat);
    belt.position.set(0, 0.052, 0);
    pelvis.add(belt);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.038, 0.016), goldMat);
    buckle.position.set(0, 0.052, 0.152);
    pelvis.add(buckle);
  }

  // ---- Neck & Head ----
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(isFemale ? 0.044 : 0.052, isFemale ? 0.05 : 0.058, 0.11, 16), skinMat);
  neck.position.set(0, torsoHeight + 0.05, 0);
  spine.add(neck);

  // Gold necklace / mangalsutra for women in traditional attire
  if (isFemale && (outfit === 'saree' || outfit === 'lehenga' || outfit === 'salwar')) {
    const necklace = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.006, 8, 22), goldMat);
    necklace.rotation.x = Math.PI * 0.44;
    necklace.position.set(0, torsoHeight + 0.012, 0.025);
    spine.add(necklace);
    const pendant = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), goldMat);
    pendant.position.set(0, torsoHeight - 0.046, 0.095);
    spine.add(pendant);
  }


  const turbanMat = outfit === 'sardar'
    ? makeSilkMat(accentHex || FABRIC_PALETTES.indigo, false, false)
    : null;

  const hairStyle = isFemale
    ? (outfit === 'saree' ? 'bun' : outfit === 'salwar' ? 'ponytail' : 'long')
    : (outfit === 'student' ? 'waves' : rng() > 0.45 ? 'waves' : 'classic');

  const { headGroup, swayHairPivot } = buildAnimeHead({
    identity,
    isFemale,
    skinMat,
    hairMat,
    goldMat,
    irisColor,
    hairStyle:isFemale && identity%6===3?'bun':hairStyle,
    hasBindi: isFemale,
    hasJhumka: isFemale && (outfit === 'saree' || outfit === 'lehenga'),
    hasGajra: isFemale && outfit === 'saree',
    hasTilak: outfit === 'pandit',
    hasBeard: outfit === 'sardar' || outfit === 'elder' || (!isFemale && identity%5===1),
    hasGlasses: outfit === 'elder' || identity%7===2,
    turbanMat,
  });
  headGroup.position.set(0, torsoHeight + 0.185, 0.005);
  // True anime hero silhouette proportion: +10% fuller sculpted anime head!
  headGroup.scale.set(1.015+.04*(identity%4),1.045+.035*(identity%3),1.06);
  spine.add(headGroup);
  if (swayHairPivot) {
    clothSwayPivots.push({ pivot: swayHairPivot, amp: 0.12, phaseOffset: 2.0 });
  }

  // ---- Arms ----
  const leftArm = buildArm({
    side: -1, isFemale, skinMat, sleeveMat,
    trimMat: isFemale ? goldMat : null,
    goldMat,
    hasBangles: isFemale,
    hasWatch: !isFemale && outfit === 'smartcasual',
  });
  const rightArm = buildArm({
    side: 1, isFemale, skinMat, sleeveMat,
    trimMat: isFemale ? goldMat : null,
    goldMat,
    hasBangles: isFemale,
    hasWatch: false,
  });
  spine.add(leftArm.shoulder);
  spine.add(rightArm.shoulder);

  // ---- Legs & Footwear ----
  const leftLeg = buildLeg({
    side: -1, isFemale, skinMat, pantMat, shoeMat, goldMat,
    isSandal: isFemale || outfit === 'pandit',
  });
  const rightLeg = buildLeg({
    side: 1, isFemale, skinMat, pantMat, shoeMat, goldMat,
    isSandal: isFemale || outfit === 'pandit',
  });
  pelvis.add(leftLeg.hip);
  pelvis.add(rightLeg.hip);

  // Hand-held archetype props (wooden staff / kamandalu for Pandit, walking cane for Elder)
  if (outfit === 'pandit') {
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c361a, roughness: 0.78 });
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 1.38, 10), woodMat);
    staff.position.set(0, -0.22, 0.075);
    rightArm.elbow.add(staff);
    const staffCap = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), goldMat);
    staffCap.position.set(0, 0.47, 0.075);
    rightArm.elbow.add(staffCap);

    // Copper/brass kamandalu pot held in left hand
    const pot = new THREE.Mesh(new THREE.SphereGeometry(0.072, 14, 12), goldMat);
    pot.scale.set(1.0, 0.88, 1.0);
    pot.position.set(0, -0.29, 0.045);
    leftArm.elbow.add(pot);
    const potHandle = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.008, 6, 14, Math.PI), goldMat);
    potHandle.position.set(0, -0.23, 0.045);
    leftArm.elbow.add(potHandle);
  } else if (outfit === 'elder') {
    const caneMat = new THREE.MeshStandardMaterial({ color: 0x4b2a14, roughness: 0.65 });
    const cane = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.012, 0.88, 10), caneMat);
    cane.position.set(0, -0.46, 0.09);
    rightArm.elbow.add(cane);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.012, 8, 14, Math.PI), caneMat);
    handle.position.set(0, -0.02, 0.055);
    handle.rotation.y = Math.PI / 2;
    rightArm.elbow.add(handle);
  }

  // Slight natural height variation
  const heightScale = isFemale ? 0.96 + rng() * 0.08 : 0.98 + rng() * 0.1;
  const build=.91+.047*(identity%5);
  root.scale.set(heightScale*build,heightScale,heightScale*(.96+.025*(identity%4)));

  enableShadows(root);

  return {
    root,
    pelvis,
    spine,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    clothSwayPivots,
    hipHeight,
    hairColor,
    outfit,
    isSkirted: outfit === 'saree' || outfit === 'lehenga' || outfit === 'pandit' || outfit === 'elder',
  };
}

// =============================================================================
// Footpath Ground Elevation Helper
// =============================================================================

function getRajpathFootpathOffset(z) {
  // Raised Rajpath sandstone sidewalks sit at y = 0.24m (cross-avenues z=16..28, 94..106, 162..174 at road level)
  if (z >= 14 && z <= 16.0) return 0.24;
  if (z > 16.0 && z < 16.6) return THREE.MathUtils.lerp(0.24, 0.03, (z - 16.0) / 0.6);
  if (z >= 16.6 && z <= 27.4) return 0.03;
  if (z > 27.4 && z < 28.0) return THREE.MathUtils.lerp(0.03, 0.24, (z - 27.4) / 0.6);

  if (z >= 28.0 && z <= 94.0) return 0.24;
  if (z > 94.0 && z < 94.6) return THREE.MathUtils.lerp(0.24, 0.03, (z - 94.0) / 0.6);
  if (z >= 94.6 && z <= 105.4) return 0.03;
  if (z > 105.4 && z < 106.0) return THREE.MathUtils.lerp(0.03, 0.24, (z - 105.4) / 0.6);

  if (z >= 106.0 && z <= 162.0) return 0.24;
  if (z > 162.0 && z < 162.6) return THREE.MathUtils.lerp(0.24, 0.03, (z - 162.0) / 0.6);
  if (z >= 162.6 && z <= 173.4) return 0.03;
  if (z > 173.4 && z < 174.0) return THREE.MathUtils.lerp(0.03, 0.24, (z - 173.4) / 0.6);

  if (z >= 174.0 && z <= 192.0) return 0.24;
  if (z > 192.0 && z < 192.8) return THREE.MathUtils.lerp(0.24, 0.0, (z - 192.0) / 0.8);
  return 0.0;
}

// =============================================================================
// Anime Comic Reaction Bubble Sprite Texture
// =============================================================================

const REACTION_TEXTS = [
  'WHO IS THAT?!',
  'BIONIC ARMS?!',
  'WAIT... WHAT?!',
  'WHOA!',
  'LOOK AT HER!',
  'IS THAT REAL?!',
  'SO COOL!',
  'OMG?!',
];

function createReactionBubbleTexture(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 420;
  canvas.height = 176;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Subtle drop shadow behind bubble
  ctx.save();
  ctx.shadowColor = 'rgba(18, 12, 28, 0.35)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 5;

  // Crisp rounded comic bubble with pointer tail
  const x = 22;
  const y = 20;
  const w = 376;
  const h = 112;
  const r = 34;

  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  // Pointer tail bottom-center
  ctx.lineTo(234, y + h);
  ctx.lineTo(210, y + h + 30);
  ctx.lineTo(186, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, '#fffef9');
  grad.addColorStop(1, '#fff1d6');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.restore();

  // Bold anime ink border
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#181320';
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Inner warm golden accent rim
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#f2a81d';
  ctx.stroke();

  // Small comic starburst accent dot (top-right)
  ctx.fillStyle = '#e84338';
  ctx.beginPath();
  ctx.arc(372, 34, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#181320';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Bold anime comic text
  ctx.font = '900 34px "Trebuchet MS", "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#181320';
  ctx.strokeText(text, 210, 77);
  ctx.fillStyle = '#fffef9';
  ctx.fillText(text, 210, 77);

  // Inner dark fill for maximum daylight readability
  ctx.fillStyle = '#181320';
  ctx.font = '900 34px "Trebuchet MS", "Arial Black", sans-serif';
  ctx.fillText(text, 210, 77);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// =============================================================================
// Public Export: createIndianNPCs(scene, getTerrainHeight)
// =============================================================================

const NPC_SPECS = [
  // 9 Women (3 Saree, 3 Salwar Kameez, 3 Lehenga Choli)
  { gender: 'female', outfit: 'saree',   primaryHex: FABRIC_PALETTES.crimson,  secondaryHex: FABRIC_PALETTES.marigold, accentHex: FABRIC_PALETTES.crimson },
  { gender: 'female', outfit: 'saree',   primaryHex: FABRIC_PALETTES.emerald,  secondaryHex: FABRIC_PALETTES.ivory,    accentHex: FABRIC_PALETTES.emerald },
  { gender: 'female', outfit: 'saree',   primaryHex: FABRIC_PALETTES.indigo,   secondaryHex: FABRIC_PALETTES.saffron,  accentHex: FABRIC_PALETTES.indigo },

  { gender: 'female', outfit: 'salwar',  primaryHex: FABRIC_PALETTES.teal,     secondaryHex: FABRIC_PALETTES.ivory,    accentHex: FABRIC_PALETTES.marigold },
  { gender: 'female', outfit: 'salwar',  primaryHex: FABRIC_PALETTES.saffron,  secondaryHex: FABRIC_PALETTES.ivory,    accentHex: FABRIC_PALETTES.crimson },
  { gender: 'female', outfit: 'salwar',  primaryHex: FABRIC_PALETTES.rani,     secondaryHex: FABRIC_PALETTES.ivory,    accentHex: FABRIC_PALETTES.teal },

  { gender: 'female', outfit: 'lehenga', primaryHex: FABRIC_PALETTES.marigold, secondaryHex: FABRIC_PALETTES.crimson,  accentHex: FABRIC_PALETTES.ivory },
  { gender: 'female', outfit: 'lehenga', primaryHex: FABRIC_PALETTES.peacock,  secondaryHex: FABRIC_PALETTES.marigold, accentHex: FABRIC_PALETTES.saffron },
  { gender: 'female', outfit: 'lehenga', primaryHex: FABRIC_PALETTES.burgundy, secondaryHex: FABRIC_PALETTES.ivory,    accentHex: FABRIC_PALETTES.marigold },

  // 9 Men (3 Kurta + Nehru Jacket, 3 Modern Smart-Casual, 3 Festive Tunic + Stole)
  { gender: 'male', outfit: 'kurta',       primaryHex: FABRIC_PALETTES.ivory,    secondaryHex: FABRIC_PALETTES.sand,      accentHex: FABRIC_PALETTES.indigo },
  { gender: 'male', outfit: 'kurta',       primaryHex: FABRIC_PALETTES.marigold, secondaryHex: FABRIC_PALETTES.ivory,     accentHex: FABRIC_PALETTES.emerald },
  { gender: 'male', outfit: 'kurta',       primaryHex: FABRIC_PALETTES.ivory,    secondaryHex: FABRIC_PALETTES.ivory,     accentHex: FABRIC_PALETTES.crimson },

  { gender: 'male', outfit: 'smartcasual', primaryHex: FABRIC_PALETTES.teal,     secondaryHex: FABRIC_PALETTES.slateBlue, accentHex: FABRIC_PALETTES.sand },
  { gender: 'male', outfit: 'smartcasual', primaryHex: FABRIC_PALETTES.ivory,    secondaryHex: FABRIC_PALETTES.olive,     accentHex: FABRIC_PALETTES.sand },
  { gender: 'male', outfit: 'smartcasual', primaryHex: FABRIC_PALETTES.saffron,  secondaryHex: FABRIC_PALETTES.indigo,    accentHex: FABRIC_PALETTES.sand },

  { gender: 'male', outfit: 'festive',     primaryHex: FABRIC_PALETTES.emerald,  secondaryHex: FABRIC_PALETTES.ivory,     accentHex: FABRIC_PALETTES.marigold },
  { gender: 'male', outfit: 'festive',     primaryHex: FABRIC_PALETTES.crimson,  secondaryHex: FABRIC_PALETTES.ivory,     accentHex: FABRIC_PALETTES.ivory },
  { gender: 'male', outfit: 'festive',     primaryHex: FABRIC_PALETTES.indigo,   secondaryHex: FABRIC_PALETTES.ivory,     accentHex: FABRIC_PALETTES.saffron },

  // 10 New Diverse Indian Archetypes (total 28 pedestrians across 11 archetypes!)
  // 2 Temple Sadhus / Priests (Pandit)
  { gender: 'male', outfit: 'pandit',  primaryHex: FABRIC_PALETTES.saffron,  secondaryHex: FABRIC_PALETTES.marigold,  accentHex: FABRIC_PALETTES.crimson },
  { gender: 'male', outfit: 'pandit',  primaryHex: FABRIC_PALETTES.marigold, secondaryHex: FABRIC_PALETTES.saffron,   accentHex: FABRIC_PALETTES.crimson },

  // 2 Sikh Sardar Gentlemen
  { gender: 'male', outfit: 'sardar',  primaryHex: FABRIC_PALETTES.ivory,    secondaryHex: FABRIC_PALETTES.sand,      accentHex: FABRIC_PALETTES.indigo },
  { gender: 'male', outfit: 'sardar',  primaryHex: FABRIC_PALETTES.ivory,    secondaryHex: FABRIC_PALETTES.slateBlue, accentHex: FABRIC_PALETTES.crimson },

  // 2 Classic Indian Elders / Grandfathers (Dada-ji)
  { gender: 'male', outfit: 'elder',   primaryHex: FABRIC_PALETTES.ivory,    secondaryHex: FABRIC_PALETTES.ivory,     accentHex: FABRIC_PALETTES.sand },
  { gender: 'male', outfit: 'elder',   primaryHex: FABRIC_PALETTES.sand,     secondaryHex: FABRIC_PALETTES.ivory,     accentHex: FABRIC_PALETTES.ivory },

  // 2 Modern Indian College Students
  { gender: 'male', outfit: 'student', primaryHex: FABRIC_PALETTES.teal,     secondaryHex: FABRIC_PALETTES.slateBlue, accentHex: FABRIC_PALETTES.marigold },
  { gender: 'male', outfit: 'student', primaryHex: FABRIC_PALETTES.burgundy, secondaryHex: FABRIC_PALETTES.indigo,    accentHex: FABRIC_PALETTES.ivory },

  // 2 Indian Chai / Street Vendors
  { gender: 'male', outfit: 'vendor',  primaryHex: FABRIC_PALETTES.olive,    secondaryHex: FABRIC_PALETTES.sand,      accentHex: FABRIC_PALETTES.crimson },
  { gender: 'male', outfit: 'vendor',  primaryHex: FABRIC_PALETTES.peacock,  secondaryHex: FABRIC_PALETTES.slateBlue, accentHex: FABRIC_PALETTES.saffron },

  // 12 Extra Lotus Pond & Bal Vatika Park Strollers (total 40 pedestrians across the city!)
  // 3 West Lotus Pond Promenade (-58, 60)
  { gender: 'female', outfit: 'saree',       primaryHex: FABRIC_PALETTES.rani,     secondaryHex: FABRIC_PALETTES.ivory,     accentHex: FABRIC_PALETTES.marigold, zone: 'westPond' },
  { gender: 'male',   outfit: 'elder',       primaryHex: FABRIC_PALETTES.ivory,    secondaryHex: FABRIC_PALETTES.ivory,     accentHex: FABRIC_PALETTES.sand,     zone: 'westPond' },
  { gender: 'female', outfit: 'salwar',      primaryHex: FABRIC_PALETTES.emerald,  secondaryHex: FABRIC_PALETTES.ivory,     accentHex: FABRIC_PALETTES.saffron,  zone: 'westPond' },

  // 3 East Lotus Pond Promenade (+58, 60)
  { gender: 'female', outfit: 'lehenga',     primaryHex: FABRIC_PALETTES.crimson,  secondaryHex: FABRIC_PALETTES.marigold,  accentHex: FABRIC_PALETTES.ivory,    zone: 'eastPond' },
  { gender: 'male',   outfit: 'pandit',      primaryHex: FABRIC_PALETTES.saffron,  secondaryHex: FABRIC_PALETTES.marigold,  accentHex: FABRIC_PALETTES.crimson,  zone: 'eastPond' },
  { gender: 'male',   outfit: 'sardar',      primaryHex: FABRIC_PALETTES.ivory,    secondaryHex: FABRIC_PALETTES.slateBlue, accentHex: FABRIC_PALETTES.peacock,  zone: 'eastPond' },

  // 6 Bal Vatika Park Entrance Footpaths (x = ±47.1, ±60.9, z = 114..154)
  { gender: 'female', outfit: 'saree',       primaryHex: FABRIC_PALETTES.teal,     secondaryHex: FABRIC_PALETTES.marigold,  accentHex: FABRIC_PALETTES.teal,     zone: 'park', laneX: -47.1 },
  { gender: 'male',   outfit: 'student',     primaryHex: FABRIC_PALETTES.indigo,   secondaryHex: FABRIC_PALETTES.slateBlue, accentHex: FABRIC_PALETTES.saffron,  zone: 'park', laneX: -60.9 },
  { gender: 'female', outfit: 'salwar',      primaryHex: FABRIC_PALETTES.marigold, secondaryHex: FABRIC_PALETTES.ivory,     accentHex: FABRIC_PALETTES.crimson,  zone: 'park', laneX: -47.1 },
  { gender: 'male',   outfit: 'kurta',       primaryHex: FABRIC_PALETTES.ivory,    secondaryHex: FABRIC_PALETTES.sand,      accentHex: FABRIC_PALETTES.emerald,  zone: 'park', laneX:  47.1 },
  { gender: 'female', outfit: 'lehenga',     primaryHex: FABRIC_PALETTES.plum,     secondaryHex: FABRIC_PALETTES.ivory,     accentHex: FABRIC_PALETTES.marigold, zone: 'park', laneX:  60.9 },
  { gender: 'male',   outfit: 'smartcasual', primaryHex: FABRIC_PALETTES.saffron,  secondaryHex: FABRIC_PALETTES.olive,     accentHex: FABRIC_PALETTES.sand,     zone: 'park', laneX:  47.1 },
];

import {gait} from './motion.js';
export function createIndianNPCs(scene, getTerrainHeight = () => 0) {
  const rng = mulberry32(8429173);
  const group = new THREE.Group();
  group.name = 'RajpathIndianNPCs';
  scene.add(group);

  const Z_MIN = 14.0;
  const Z_MAX = 220.0;

  // Bazaar stalls in world.js sit at x = Ã‚Â±11.2 along Rajpath footpaths; steer smoothly outward past them
  const STALL_SPOTS = {
    [-1]: [48, 130, 210],
    [1]:  [56, 138],
  };

  function getStallAvoidX(side, z, baseX) {
    const spots = STALL_SPOTS[side];
    let maxWeight = 0;
    for (let s = 0; s < spots.length; s++) {
      const dz = Math.abs(z - spots[s]);
      if (dz < 4.5) {
        const w = THREE.MathUtils.smoothstep(4.5 - dz, 0, 2.2);
        if (w > maxWeight) maxWeight = w;
      }
    }
    const baseAbs = Math.abs(baseX);
    const targetAbs = THREE.MathUtils.lerp(baseAbs, 9.45, maxWeight);
    return side * targetAbs;
  }

  const actors = [];
  const reactionMaps=new Map();

  // Interleave professions and ages, preserving the two named market witnesses.
  const districtCast=[0,9,24,4,21,8,13,22,5,16,26,1,18,6,25,12,3,20,7,10,27,23,2,15];
  const dyes=['#18645f','#944054','#406395','#df8841','#765191','#ca3849',
    '#167e95','#d59831','#426855','#e9d5af','#4d4478','#3d7291'];
  for(let i=0;i<NPC_SPECS.length+districtCast.length;i++){
    const poolId=i-NPC_SPECS.length;
    const spec=poolId<0?NPC_SPECS[i]:{
      ...NPC_SPECS[districtCast[poolId]],
      primaryHex:dyes[poolId%dyes.length],
      accentHex:dyes[(poolId*5+3+Math.floor(poolId/12))%dyes.length],
    };
    const zone=poolId>=0?'district':spec.zone||'rajpath';
    const side = i % 2 === 0 ? -1 : 1; // Alternating left & right footpaths
    const dir = (Math.floor(i / 2) % 2 === 0) ? 1 : -1; // Alternating walking directions

    let baseX = 0;
    let x = 0;
    let z = 0;
    let targetYaw = dir === 1 ? 0 : Math.PI;
    let pondCx = 0;
    let pondCz = 0;
    let pondRadius = 9.0;
    let pondAngle = 0;

    if (zone === 'westPond' || zone === 'eastPond') {
      pondCx = zone === 'westPond' ? -79 : 79;
      pondCz = 208;
      pondRadius = 5.85 + rng() * .24;
      pondAngle = rng() * Math.PI * 2;
      x = pondCx + Math.cos(pondAngle) * pondRadius;
      z = pondCz + Math.sin(pondAngle) * pondRadius;
      baseX = x;
      // Tangent heading along circular promenade
      targetYaw = dir === 1 ? Math.atan2(-Math.sin(pondAngle), Math.cos(pondAngle)) : Math.atan2(Math.sin(pondAngle), -Math.cos(pondAngle));
    } else if (zone === 'park') {
      baseX = spec.laneX + (rng() - 0.5) * 0.6;
      x = baseX;
      z = 114 + rng() * 40;
      targetYaw = dir === 1 ? 0 : Math.PI;
    } else {
      // Keep lanes cleanly outside the bazaar stalls (|x| = 11.9..12.55) with outward detour near stalls
      const laneOffset = dir === 1 ? 11.9 + rng() * 0.22 : 12.22 + rng() * 0.28;
      baseX = side * laneOffset;

      // Distribute evenly along the boulevard from z = 14 to z = 220
      const zBase = THREE.MathUtils.lerp(Z_MIN + 4, Z_MAX - 6, i / 27);
      z = THREE.MathUtils.clamp(zBase + (rng() - 0.5) * 8, Z_MIN + 1, Z_MAX - 1);
      x = getStallAvoidX(side, z, baseX);
    }

    const rig=createIndianNPCMesh(spec,rng,i);
    if(poolId===0)resident(rig,i);
    else dressResident(rig,spec,i);
    const speed = spec.outfit === 'elder' ? 0.72 + rng() * 0.16 : 1.15 + rng() * 0.42;
    const phase = rng() * Math.PI * 2;

    const footOffset = zone === 'rajpath' ? getRajpathFootpathOffset(z) : zone === 'district' ? .04 : .24;
    const baseY = getTerrainHeight(x, z) + footOffset;
    rig.root.position.set(x, baseY, z);
    rig.root.rotation.y = targetYaw;

    group.add(rig.root);

    // Floating anime comic speech/reaction bubble (hidden until player approaches within 8.5m)
    const reactionText = REACTION_TEXTS[i % REACTION_TEXTS.length];
    if(!reactionMaps.has(reactionText))reactionMaps.set(reactionText,createReactionBubbleTexture(reactionText));
    const bubbleMat = new THREE.SpriteMaterial({
      map: reactionMaps.get(reactionText),
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const bubble = new THREE.Sprite(bubbleMat);
    bubble.position.set(0, 2.04, 0);
    bubble.scale.set(1.22, 0.51, 1);
    bubble.visible = false;
    rig.root.add(bubble);

    actors.push({
      rig,
      zone,
      pondCx,
      pondCz,
      pondRadius,
      pondAngle,
      baseX,
      x,
      z,
      side,
      dir,
      speed,
      phase,
      yaw: targetYaw,
      turning: false,
      turnTargetYaw: targetYaw,
      strideFreq: rig.isSkirted ? 3.55 : 4.05,
      bubble,
      bubbleOpacity: 0,
      headYaw: 0,
      headPitch: 0,
      torsoLookYaw: 0,
      walkFactor: 1.0,
    });
  }

  function shortestAngleDiff(current, target) {
    let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return diff;
  }

  const MAX_HEAD_YAW = THREE.MathUtils.degToRad(75);
  const MAX_TORSO_YAW = THREE.MathUtils.degToRad(26);

  const assign=sidewalkRoutes() ,locals=actors.filter(a=>a.zone==='district');
  function update(dt = 0.016, elapsed = 0, playerPos = null) {
    assign(locals,playerPos);
    const safeDt = Math.min(Math.max(dt, 0), 0.05);
    const hasPlayer = playerPos && typeof playerPos.x === 'number' && typeof playerPos.z === 'number';

    for (let i = 0; i < actors.length; i++) {
      const a = actors[i];
      const { rig } = a;
      if(a.fallen)continue;

      // ---- Player Proximity: Stare, Pause & Surprised Comic Bubble ----
      let targetHeadYaw = 0;
      let targetHeadPitch = 0;
      let targetTorsoYaw = 0;
      let targetWalkFactor = 1.0;
      let targetBubbleOpacity = 0.0;
      let distToPlayer = Infinity;

      if (hasPlayer) {
        const pdx = playerPos.x - a.x;
        const pdz = playerPos.z - a.z;
        // A high-altitude flyover should not freeze an entire sidewalk.
        const elevation=Math.max(0,(playerPos.y||0)-rig.root.position.y-2);
        distToPlayer = Math.hypot(pdx, pdz, elevation);

        if (distToPlayer < 14.0) {
          const worldYawToPlayer = Math.atan2(pdx, pdz);
          const relYaw = shortestAngleDiff(a.yaw, worldYawToPlayer);
          targetHeadYaw = THREE.MathUtils.clamp(relYaw, -MAX_HEAD_YAW, MAX_HEAD_YAW);
          const py = typeof playerPos.y === 'number' ? playerPos.y : 0;
          const npcEyeY = getTerrainHeight(a.x, a.z) + getRajpathFootpathOffset(a.z) + 1.5;
          targetHeadPitch = THREE.MathUtils.clamp(-Math.atan2((py + 1.3) - npcEyeY, Math.max(distToPlayer, 0.5)), -0.32, 0.32);
        }

        const noticeRadius=5.7+(i*7%11)*.25;
        if (distToPlayer < noticeRadius && Math.abs(targetHeadYaw)<MAX_HEAD_YAW*.99) {
          // Gently slow / pause walk and turn torso slightly toward the hero
          targetWalkFactor = THREE.MathUtils.smoothstep(distToPlayer,noticeRadius-2.6,noticeRadius);
          const worldYawToPlayer = Math.atan2(pdx, pdz);
          const relYaw = shortestAngleDiff(a.yaw, worldYawToPlayer);
          targetTorsoYaw = THREE.MathUtils.clamp(relYaw * 0.45, -MAX_TORSO_YAW, MAX_TORSO_YAW);
          targetBubbleOpacity = 1.0;
        }
      }

      const fleeing=!!actors.panic;
      a.stumble=fleeing?Math.max(0,(a.stumble||0)-safeDt):0;
      if(fleeing){targetBubbleOpacity=0;targetWalkFactor=a.stumble?0:1;targetHeadYaw=targetTorsoYaw=0}
      const blend = Math.min(1, safeDt * 6.5);
      a.headYaw = THREE.MathUtils.lerp(a.headYaw, targetHeadYaw, blend);
      a.headPitch = THREE.MathUtils.lerp(a.headPitch, targetHeadPitch, blend);
      a.torsoLookYaw = THREE.MathUtils.lerp(a.torsoLookYaw, targetTorsoYaw, blend);
      a.walkFactor = THREE.MathUtils.lerp(a.walkFactor, targetWalkFactor, Math.min(1, safeDt * 4.5));
      a.bubbleOpacity = THREE.MathUtils.lerp(a.bubbleOpacity, targetBubbleOpacity, Math.min(1, safeDt * 5.0));

      // Update comic reaction bubble visibility, fade & playful pop-bob
      if (a.bubbleOpacity > 0.015) {
        a.bubble.visible = true;
        a.bubble.material.opacity = a.bubbleOpacity;
        const pop = 0.85 + 0.15 * a.bubbleOpacity;
        a.bubble.scale.set(1.22 * pop, 0.51 * pop, 1);
        a.bubble.position.y = 2.04 + Math.sin(elapsed * 4.0 + i) * 0.035;
      } else {
        a.bubble.visible = false;
      }

      // Advance along zone path (scaled by walkFactor)
      const moveSpeed = a.speed * a.walkFactor*(fleeing?3.4:1);
      if(a.zone==='district' && a.route){
        const r=a.route;
        r.offset+=moveSpeed*safeDt*a.dir;
        if(r.offset<0||r.offset>r.length){
          a.dir*=-1;r.offset=THREE.MathUtils.clamp(r.offset,0,r.length);
        }
        a.x=r.x+r.dx*r.offset;a.z=r.z+r.dz*r.offset;
        a.yaw+=shortestAngleDiff(a.yaw,Math.atan2(r.dx*a.dir,r.dz*a.dir))*Math.min(1,safeDt*7);
      }else if (a.zone === 'westPond' || a.zone === 'eastPond') {
        if (moveSpeed > 0.01) {
          const angularSpeed = (moveSpeed / a.pondRadius) * a.dir;
          a.pondAngle += angularSpeed * safeDt;
          const nx = a.pondCx + Math.cos(a.pondAngle) * a.pondRadius;
          const nz = a.pondCz + Math.sin(a.pondAngle) * a.pondRadius;
          const dx = nx - a.x;
          const dz = nz - a.z;
          a.x = nx;
          a.z = nz;
          if (Math.hypot(dx, dz) > 0.0001) {
            const headingYaw = Math.atan2(dx, dz);
            a.yaw += shortestAngleDiff(a.yaw, headingYaw) * Math.min(1, safeDt * 6.0);
          }
        }
      } else if (!a.turning) {
        const minZ = a.zone === 'park' ? 112.0 : Z_MIN;
        const maxZ = a.zone === 'park' ? 156.0 : Z_MAX;
        if (moveSpeed > 0.01) {
          const prevX = a.x;
          const prevZ = a.z;
          a.z += a.dir * moveSpeed * safeDt;
          if (a.z >= maxZ) {
            a.z = maxZ;
            a.dir = -1;
            a.turnTargetYaw = Math.PI;
            a.turning = true;
          } else if (a.z <= minZ) {
            a.z = minZ;
            a.dir = 1;
            a.turnTargetYaw = 0;
            a.turning = true;
          }
          // Smoothly steer outward around bazaar stalls on Rajpath
          if (a.zone === 'rajpath') {
            a.x = getStallAvoidX(a.side, a.z, a.baseX);
          }
          if (!a.turning) {
            const dx = a.x - prevX;
            const dz = a.z - prevZ;
            const headingYaw = Math.atan2(dx, dz);
            a.yaw += shortestAngleDiff(a.yaw, headingYaw) * Math.min(1, safeDt * 6.0);
          }
        }
      } else {
        // Gentle turn-around right in place on the footpath (never crosses into the road!)
        const diff = shortestAngleDiff(a.yaw, a.turnTargetYaw);
        const turnRate = 3.2 * safeDt * Math.max(0.2, a.walkFactor);
        if (Math.abs(diff) <= turnRate) {
          a.yaw = a.turnTargetYaw;
          a.turning = false;
        } else {
          a.yaw += Math.sign(diff) * turnRate;
        }
      }

      // Ground strictly to terrain + footpath/promenade elevation
      const footOffset = a.route?.h ?? (a.zone === 'rajpath' ? getRajpathFootpathOffset(a.z) : a.zone === 'district' ? .04 : .24);
      const y = getTerrainHeight(a.x, a.z) + footOffset;
      rig.root.position.set(a.x, y, a.z);
      rig.root.rotation.y = a.yaw;
      rig.root.rotation.x=.65*Math.sin(a.stumble*Math.PI/.59);

      // ---- Procedural Natural Walking Cycle (blends smoothly to surprised idle) ----
      const walkScale = (a.turning ? 0.55 : 1.0) * a.walkFactor;
      a.phase += safeDt * a.speed * a.strideFreq * walkScale*(fleeing?1.88:1);
      // Track the path and stride outside the render radius, but skip
      // the per-joint pose work until just before the actor is visible.
      if(distToPlayer>85 && !rig.root.visible)continue;
      const p = a.phase;

      const legAmp = (rig.isSkirted ? 0.34 : 0.48) * walkScale;
      const sinP = Math.sin(p);
      const cosP = Math.cos(p);

      // Pelvis vertical bob (double frequency) & subtle lateral sway
      rig.pelvis.position.y = rig.hipHeight + Math.abs(sinP) * 0.022 * walkScale;
      rig.pelvis.rotation.z = sinP * 0.032 * walkScale;
      rig.pelvis.rotation.y = -sinP * 0.055 * walkScale;

      // Counter-rotating torso twist + look-toward-player torso angle
      const breathe = Math.sin(elapsed * 2.2 + i) * 0.015 * (1 - walkScale);
      rig.spine.rotation.y = sinP * 0.08 * walkScale + a.torsoLookYaw;
      rig.spine.rotation.x = 0.035 * walkScale + Math.abs(cosP) * 0.012 + breathe;

      // Head smoothly tracks player when nearby, otherwise subtle natural gaze drift
      const gazeWeight = 1.0 - THREE.MathUtils.clamp((distToPlayer - 10) / 4, 0, 1);
      const idleYaw = -sinP * 0.04 * walkScale + Math.sin(elapsed * 0.45 + i) * 0.04;
      const idlePitch = -0.02 + Math.sin(elapsed * 0.7 + i * 1.3) * 0.02;
      rig.headGroup.rotation.y = a.headYaw + idleYaw * (1 - gazeWeight);
      rig.headGroup.rotation.x = a.headPitch + idlePitch * (1 - gazeWeight);

      // Legs: alternating stride, knee bend during swing, ankle flex
      rig.leftLeg.hip.rotation.x = sinP * legAmp;
      rig.rightLeg.hip.rotation.x = -sinP * legAmp;

      const leftKneeBend = Math.max(0, Math.sin(p - 0.55)) * (rig.isSkirted ? 0.42 : 0.62) * walkScale;
      const rightKneeBend = Math.max(0, Math.sin(p + Math.PI - 0.55)) * (rig.isSkirted ? 0.42 : 0.62) * walkScale;
      rig.leftLeg.knee.rotation.x = leftKneeBend;
      rig.rightLeg.knee.rotation.x = rightKneeBend;

      rig.leftLeg.ankle.rotation.x = -sinP * 0.18 * walkScale - leftKneeBend * 0.15;
      rig.rightLeg.ankle.rotation.x = sinP * 0.18 * walkScale - rightKneeBend * 0.15;

      // Arms: opposite swing when walking, steady carry pose for chai vendor, slight startled lift near player
      const surprise = (1.0 - a.walkFactor) * (a.bubbleOpacity > 0.1 ? 1.0 : 0.0);
      const armAmp = rig.outfit === 'vendor' ? 0.08 * walkScale : 0.36 * walkScale;
      if (rig.outfit === 'vendor') {
        rig.leftArm.shoulder.rotation.x = -0.58 - sinP * armAmp - surprise * 0.06;
        rig.rightArm.shoulder.rotation.x = -0.58 + sinP * armAmp - surprise * 0.06;
        rig.leftArm.shoulder.rotation.z = -0.14;
        rig.rightArm.shoulder.rotation.z = 0.14;
        rig.leftArm.elbow.rotation.x = -0.78;
        rig.rightArm.elbow.rotation.x = -0.78;
      } else if (rig.outfit === 'elder' || rig.outfit === 'pandit') {
        rig.leftArm.shoulder.rotation.x = -sinP * (armAmp * 0.65) - surprise * 0.18;
        rig.rightArm.shoulder.rotation.x = -0.24 + sinP * 0.12 * walkScale;
        rig.leftArm.shoulder.rotation.z = -0.06 - surprise * 0.08;
        rig.rightArm.shoulder.rotation.z = 0.08;
        rig.leftArm.elbow.rotation.x = -0.25 - Math.max(0, sinP) * 0.18 * walkScale - surprise * 0.25;
        rig.rightArm.elbow.rotation.x = -0.62;
      } else {
        rig.leftArm.shoulder.rotation.x = -sinP * armAmp - surprise * 0.22;
        rig.rightArm.shoulder.rotation.x = sinP * armAmp - surprise * 0.18;
        rig.leftArm.shoulder.rotation.z = -0.06 - surprise * 0.08;
        rig.rightArm.shoulder.rotation.z = 0.06 + surprise * 0.08;

        rig.leftArm.elbow.rotation.x = -0.18 - Math.max(0, sinP) * 0.28 * walkScale - surprise * 0.32;
        rig.rightArm.elbow.rotation.x = -0.18 - Math.max(0, -sinP) * 0.28 * walkScale - surprise * 0.28;
      }

      rig.headGroup.userData.blink?.(elapsed);
      gait(rig,p/(2*Math.PI),walkScale,fleeing);
      const rest=1-walkScale,breath=Math.sin(elapsed*1.88+i);
      rig.spine.rotation.z=rest*.023*breath;
      if(!fleeing && rig.outfit==='vendor'){
        // Keep the hands under the brass tray, even during a turn.
        rig.leftArm.shoulder.rotation.x=rig.rightArm.shoulder.rotation.x=-.44;
        rig.leftArm.elbow.rotation.x=rig.rightArm.elbow.rotation.x=-1.02;
      }else if(!fleeing && rig.outfit!=='elder' && rig.outfit!=='pandit'){
        const gesture=rest*(.5+.5*Math.sin(elapsed*1.7+i));
        const arm=i%2?rig.leftArm:rig.rightArm;
        arm.shoulder.rotation.x-=gesture*.19;
        arm.elbow.rotation.x-=gesture*(i%3===0?1.18:.48);
        arm.shoulder.rotation.z+=(i%2?-1:1)*gesture*.14;
      }
      if(fleeing){rig.spine.rotation.x=.23;rig.leftArm.elbow.rotation.x=rig.rightArm.elbow.rotation.x=-1.15}
      rig.animateResident?.(safeDt,distToPlayer,walkScale,fleeing);
      // Flowing saree pallu, dupatta, stole & hair gentle breeze + walk sway
      for (let c = 0; c < rig.clothSwayPivots.length; c++) {
        const cloth = rig.clothSwayPivots[c];
        const breeze = Math.sin(elapsed * 2.1 + i * 0.9 + cloth.phaseOffset);
        cloth.pivot.rotation.x = 0.08 + breeze * cloth.amp * 0.65 + Math.abs(sinP) * cloth.amp * 0.5;
        cloth.pivot.rotation.z = Math.cos(elapsed * 1.6 + i + cloth.phaseOffset) * cloth.amp * 0.42;
      }
    }
  }

  // Initialize first pose immediately so frame 0 looks alive & grounded
  update(0, 0);

  return {
    update,
    locals, panic(on){actors.panic=on;if(!on)for(const a of actors)a.rig.spine.rotation.x=0}, count: actors.length,
  };
}
