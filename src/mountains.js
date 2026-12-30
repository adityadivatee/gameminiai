import * as THREE from 'three';

/**
 * Deterministic seeded PRNG (mulberry32).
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

function hash2(ix, iz) {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise2(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm2(x, z, octaves = 5) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1.0;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise2(x * freq, z * freq) * amp;
    norm += amp;
    freq *= 2.04;
    amp *= 0.5;
  }
  return sum / norm;
}

/**
 * Multi-octave ridged multifractal noise for sharp alpine arêtes,
 * spires, and deeply eroded vertical gullies.
 */
function ridgedFbm2(x, z, octaves = 6) {
  let sum = 0;
  let amp = 0.55;
  let freq = 1.0;
  let weight = 1.0;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    const n = valueNoise2(x * freq, z * freq);
    let signal = 1.0 - Math.abs(n * 2.0 - 1.0);
    signal *= signal;
    signal *= weight;
    weight = THREE.MathUtils.clamp(signal * 1.85, 0.15, 1.0);
    sum += signal * amp;
    norm += amp;
    freq *= 2.13;
    amp *= 0.48;
  }
  return sum / norm;
}

/**
 * Domain-warped ridged fBM for asymmetrical eroded Himalayan shoulders & couloirs.
 */
function alpineNoise(x, z) {
  const warpX = fbm2(x * 0.55 + 11.4, z * 0.55 - 7.2, 3) - 0.5;
  const warpZ = fbm2(x * 0.55 - 4.8, z * 0.55 + 15.6, 3) - 0.5;
  return ridgedFbm2(x + warpX * 0.85, z + warpZ * 0.85, 6);
}

/**
 * Angular shortest distance on a circle in radians [-PI, PI].
 */
function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Evaluates a point on a smooth rounded-rectangle (superellipse) centered at (cx, cz).
 * Keeps the entire flat Kailasa Nagari society valley (x in [-278, +278], z in [-72, +520])
 * completely unobstructed while wrapping dramatic canyon walls around all 4 horizons.
 */
const VALLEY_CENTER_X = 0;
const VALLEY_CENTER_Z = 224;
const SUPERELLIPSE_P = 4.6;

function superellipsePoint(theta, rx, rz) {
  const ct = Math.cos(theta);
  const st = Math.sin(theta);
  const ac = Math.abs(ct);
  const as = Math.abs(st);
  const denom = Math.pow(Math.pow(ac, SUPERELLIPSE_P) + Math.pow(as, SUPERELLIPSE_P), 1.0 / SUPERELLIPSE_P) || 1.0;
  return {
    x: VALLEY_CENTER_X + (ct / denom) * rx + (ct>0 ? 166*(1-THREE.MathUtils.smoothstep(Math.abs(VALLEY_CENTER_Z+(st/denom)*rz-240),96,204)) : 0),
    z: VALLEY_CENTER_Z + (st / denom) * rz,
  };
}

/**
 * Generates procedural tileable rock strata bump & roughness maps
 * on offscreen canvases (zero external assets, WebGL1/2 & SwiftShader safe).
 */
function createAlpineRockMaps(size = 512) {
  const bumpCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  bumpCanvas.width = bumpCanvas.height = size;
  roughCanvas.width = roughCanvas.height = size;

  const bCtx = bumpCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  const bImg = bCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  const period = 6;
  const wrapNoise = (u, v, freq, oct) => {
    const a = u * Math.PI * 2;
    const b = v * Math.PI * 2;
    const nx = Math.cos(a) * freq;
    const nz = Math.sin(a) * freq;
    const ny = Math.cos(b) * freq;
    const nw = Math.sin(b) * freq;
    return fbm2(nx + ny * 0.5 + 13.1, nz + nw * 0.5 - 5.7, oct);
  };

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = (y * size + x) * 4;

      const strata = Math.sin((v * 14.0 + u * 2.5 + wrapNoise(u, v, 1.4, 3) * 2.6) * Math.PI * 2) * 0.5 + 0.5;
      const fractures = ridgedFbm2(u * period * 1.4 + 2.3, v * period * 2.6 - 1.7, 4);
      const grain = valueNoise2(u * 48.0, v * 48.0);
      const h = THREE.MathUtils.clamp(strata * 0.34 + fractures * 0.50 + grain * 0.16, 0, 1);

      const bv = Math.round(h * 255);
      bImg.data[idx] = bv;
      bImg.data[idx + 1] = bv;
      bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;

      const rv = Math.round(THREE.MathUtils.clamp(0.76 + (1.0 - fractures) * 0.22 - grain * 0.06, 0.62, 0.98) * 255);
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }

  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(22, 6);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(22, 6);

  return { bumpMap, roughnessMap };
}

/**
 * Generates a soft painterly drifting alpine cloud / mist ribbon texture.
 */
function createMistRibbonTexture(width = 512, height = 160) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(width, height);

  for (let y = 0; y < height; y++) {
    const v = y / height;
    const vFade = Math.sin(v * Math.PI);
    const vMask = Math.pow(Math.max(0, vFade), 1.65);

    for (let x = 0; x < width; x++) {
      const u = x / width;
      const ang = u * Math.PI * 2;
      const nx = Math.cos(ang) * 2.2;
      const nz = Math.sin(ang) * 2.2;

      const wisps = fbm2(nx * 1.6 + 4.2, nz * 1.6 + v * 3.8, 5);
      const puffs = fbm2(nx * 3.4 - 2.1, nz * 3.4 + v * 5.2 + 9.4, 4);
      const billow = wisps * 0.65 + puffs * 0.35;

      const density = THREE.MathUtils.smoothstep(billow, 0.38, 0.78) * vMask;
      const alpha = THREE.MathUtils.clamp(density * 0.70, 0, 1);

      const topLight = THREE.MathUtils.smoothstep(v, 0.15, 0.85);
      const cr = Math.round(THREE.MathUtils.lerp(205, 252, topLight));
      const cg = Math.round(THREE.MathUtils.lerp(218, 252, topLight));
      const cb = Math.round(THREE.MathUtils.lerp(238, 255, topLight));

      const idx = (y * width + x) * 4;
      img.data[idx] = cr;
      img.data[idx + 1] = cg;
      img.data[idx + 2] = cb;
      img.data[idx + 3] = Math.round(alpha * 255);
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/**
 * Shared slope- & altitude-aware Himalayan vertex coloring:
 * - Lower foothills: deep deodar pine / mossy slate
 * - Mid cliffs: slate-charcoal granite interleaved with warm ochre veins
 * - Vertical gullies: darkened cool shadow slate
 * - Upper peaks & flatter ledges: crisp sunlit glacial snow that sheds off sheer cliffs!
 */
function paintHimalayanVertexColors(geometry, { snowBase = 52, peakBoost = 0 } = {}) {
  geometry.computeVertexNormals();
  const pos = geometry.attributes.position;
  const norm = geometry.attributes.normal;
  const colors = new Float32Array(pos.count * 3);

  const cPineDark = new THREE.Color(0x243b2c);
  const cMossOlive = new THREE.Color(0x3f543d);
  const cEarthTalus = new THREE.Color(0x695a4b);
  const cSlateDark = new THREE.Color(0x323946);
  const cGraniteMid = new THREE.Color(0x525a6a);
  const cOchreCliff = new THREE.Color(0x886b54);
  const cHighRock = new THREE.Color(0x667082);
  const cSnowShadow = new THREE.Color(0xa6c6e8);
  const cSnowBright = new THREE.Color(0xf6fbff);
  const tmp = new THREE.Color();
  const snowCol = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ny = THREE.MathUtils.clamp(norm.getY(i), 0, 1);

    const macro = fbm2(x * 0.013 + 3.7, z * 0.013 - 5.1, 4);
    const vein = fbm2(x * 0.038 - 9.2, z * 0.038 + y * 0.016, 3);
    const detail = valueNoise2(x * 0.085, z * 0.085 + y * 0.045);
    const gully = ridgedFbm2(x * 0.024 + 1.1, z * 0.024 - 2.3, 3);

    // Base rock palette blending slate-charcoal & warm Himalayan ochre
    tmp.copy(cSlateDark).lerp(cGraniteMid, THREE.MathUtils.smoothstep(macro, 0.25, 0.78));
    const ochreAmt = THREE.MathUtils.smoothstep(vein, 0.50, 0.80) * (1.0 - THREE.MathUtils.smoothstep(y, 82, 148) * 0.65);
    tmp.lerp(cOchreCliff, ochreAmt * 0.58);

    // Cold steel-granite shift on upper altitudes
    tmp.lerp(cHighRock, THREE.MathUtils.smoothstep(y, 64, 132) * 0.42);

    // Lower foothill pine/moss & warm talus slopes
    const foothillMask = 1.0 - THREE.MathUtils.smoothstep(y, 14, 52);
    if (foothillMask > 0.001) {
      const grassMix = THREE.MathUtils.smoothstep(ny, 0.42, 0.82);
      const pineTone = detail > 0.48 ? cMossOlive : cPineDark;
      tmp.lerp(cEarthTalus, foothillMask * (1.0 - grassMix) * 0.45);
      tmp.lerp(pineTone, foothillMask * grassMix * 0.86);
    }

    // Eroded gully darkening for strong sculptural relief
    const creviceShade = 1.0 - THREE.MathUtils.smoothstep(gully, 0.58, 0.92) * 0.24 * (1.0 - ny * 0.4);
    tmp.multiplyScalar(creviceShade);

    // Slope- & altitude-aware glacial snow cap!
    // Snow clings thickly to flatter ridges/ledges and sheds cleanly off sheer vertical rock faces.
    const effectiveSnowLine = snowBase - peakBoost + (macro - 0.5) * 22.0 - (ny - 0.55) * 20.0;
    const altFactor = THREE.MathUtils.smoothstep(y, effectiveSnowLine, effectiveSnowLine + 26.0);
    const slopeFactor = THREE.MathUtils.smoothstep(ny, 0.30, 0.72);
    const patchNoise = THREE.MathUtils.smoothstep(detail + macro * 0.65, 0.62, 1.15);

    const summitRime = THREE.MathUtils.smoothstep(y, 118, 162) * THREE.MathUtils.smoothstep(ny, 0.16, 0.48) * 0.58;
    const snowMask = THREE.MathUtils.clamp(altFactor * Math.max(slopeFactor, summitRime) * (0.72 + patchNoise * 0.36), 0, 1);

    if (snowMask > 0.001) {
      const sunFacing = THREE.MathUtils.clamp(norm.getX(i) * 0.45 + ny * 0.65 + norm.getZ(i) * 0.28, 0, 1);
      snowCol.copy(cSnowShadow).lerp(cSnowBright, THREE.MathUtils.smoothstep(sunFacing, 0.25, 0.78));
      tmp.lerp(snowCol, snowMask);
    }

    const baseAO = THREE.MathUtils.lerp(0.76, 1.0, THREE.MathUtils.smoothstep(y, -4, 28));
    tmp.multiplyScalar(baseAO);

    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

/**
 * Builds the continuous 360-degree high-resolution Himalayan mountain range ring
 * wrapping cleanly OUTSIDE the full expanded Kailasa Nagari valley:
 * - Valley flat bounds: x in [-278, +278], z in [-72, +520]
 * - Inner mountain skirt strictly clears all outer roads, plots, parks & ponds!
 */
function buildContinuousRangeRing(getTerrainHeight, material) {
  const segTheta = 288;
  const segR = 38;

  const ridgePeaks = [
    // Northern Himalayan wall directly framing Kailasa Temple (theta ~ -PI/2)
    { angle: -Math.PI * 0.5, width: 0.26, height: 126, rShift: 10 },
    { angle: -Math.PI * 0.5 - 0.24, width: 0.16, height: 146, rShift: -4 },
    { angle: -Math.PI * 0.5 + 0.25, width: 0.16, height: 138, rShift: -4 },
    // Northwest towering wall behind Kedarnath Shrine
    { angle: -Math.PI * 0.76, width: 0.22, height: 142, rShift: -6 },
    { angle: -Math.PI * 0.66, width: 0.16, height: 124, rShift: -4 },
    // Northeast spires
    { angle: -Math.PI * 0.24, width: 0.20, height: 128, rShift: -4 },
    { angle: -Math.PI * 0.08, width: 0.18, height: 108, rShift: 4 },
    // East massif
    { angle: 0.20, width: 0.26, height: 122, rShift: 6 },
    { angle: 0.58, width: 0.22, height: 112, rShift: 4 },
    // Southeast & South range (behind z = 520 outer valley edge!)
    { angle: 1.06, width: 0.28, height: 104, rShift: 8 },
    { angle: 1.57, width: 0.34, height: 114, rShift: 12 },
    { angle: 2.08, width: 0.24, height: 108, rShift: 8 },
    // Southwest & West range
    { angle: 2.60, width: 0.24, height: 118, rShift: 4 },
    { angle: -2.92, width: 0.22, height: 126, rShift: -2 },
  ];

  const verts = [];
  const uvs = [];
  const indices = [];

  // Inner edge clears [-278..278] x [-72..520] with ~55-90m buffer on all 4 sides and ~22m+ at corners!
  const baseRxInner = 345;
  const baseRzInner = 365;
  const baseRxCrest = 418;
  const baseRzCrest = 438;
  const baseRxOuter = 508;
  const baseRzOuter = 528;

  for (let ir = 0; ir <= segR; ir++) {
    const v = ir / segR; // 0 = inner valley footing, 1 = outer back skirt

    for (let it = 0; it <= segTheta; it++) {
      const u = it / segTheta;
      const theta = u * Math.PI * 2 - Math.PI;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      // Keep inner edge undulation >= 0 so noise never pokes inside the outer society
      const edgeNoise = fbm2(cosT * 2.2 + 4.3, sinT * 2.2 - 2.9, 4);
      const ridgeJitter = (fbm2(cosT * 4.8 - 1.7, sinT * 4.8 + 6.4, 3) - 0.5) * 20.0;

      let peakBoost = 0;
      let peakRShift = 0;
      for (let p = 0; p < ridgePeaks.length; p++) {
        const pk = ridgePeaks[p];
        const ad = angleDiff(theta, pk.angle);
        const fall = Math.exp(-(ad * ad) / (2 * pk.width * pk.width));
        if (fall > 0.002) {
          peakBoost = Math.max(peakBoost, pk.height * fall);
          peakRShift += pk.rShift * fall;
        }
      }

      const innerPad = edgeNoise * 20.0 + Math.max(0, peakRShift) * 0.4;
      const rxI = baseRxInner + innerPad;
      const rzI = baseRzInner + innerPad;
      const rxC = baseRxCrest + ridgeJitter + peakRShift * 0.6;
      const rzC = baseRzCrest + ridgeJitter + peakRShift * 0.6;
      const rxO = baseRxOuter + edgeNoise * 22.0;
      const rzO = baseRzOuter + edgeNoise * 22.0;

      let rx;
      let rz;
      if (v <= 0.52) {
        const t = v / 0.52;
        rx = THREE.MathUtils.lerp(rxI, rxC, t);
        rz = THREE.MathUtils.lerp(rzI, rzC, t);
      } else {
        const t = (v - 0.52) / 0.48;
        rx = THREE.MathUtils.lerp(rxC, rxO, t);
        rz = THREE.MathUtils.lerp(rzC, rzO, t);
      }

      const pt = superellipsePoint(theta, rx, rz);
      const x = pt.x;
      const z = pt.z;

      let ridgeEnv;
      if (v <= 0.52) {
        const t = v / 0.52;
        ridgeEnv = Math.pow(Math.sin(t * Math.PI * 0.5), 1.35);
      } else {
        const t = (v - 0.52) / 0.48;
        ridgeEnv = Math.pow(Math.cos(t * Math.PI * 0.5), 0.92);
      }

      const nMacro = alpineNoise(x * 0.009 + 5.2, z * 0.009 - 3.4);
      const nRidge = ridgedFbm2(x * 0.021 - 2.7, z * 0.021 + 4.1, 5);
      const nGully = ridgedFbm2(cosT * 20.0 + v * 1.9, sinT * 20.0 - v * 1.9, 3);
      const nFine = (valueNoise2(x * 0.058, z * 0.058) - 0.5) * 7.5;

      // Towering continuous alpine horizon (88..175m tall to read monumentally from across the 600m city)
      const baseCrest = 86 + peakBoost * 0.48 + nMacro * 62 + nRidge * 32;
      const flankCarve = Math.sin(v * Math.PI) * (nGully - 0.48) * 24.0;

      let groundY = 0;
      if (typeof getTerrainHeight === 'function') {
        groundY = getTerrainHeight(x, z);
      }
      const skirtTuck = THREE.MathUtils.lerp(-10.0, 0.0, THREE.MathUtils.smoothstep(v, 0.0, 0.14));
      const rawHeight = baseCrest * ridgeEnv + flankCarve * ridgeEnv + nFine * ridgeEnv;
      const y = Math.max(groundY * 0.55 - 4.0, 0) * (1.0 - ridgeEnv * 0.5) + rawHeight + skirtTuck;

      const finalY = v > 0.88 ? THREE.MathUtils.lerp(y, -12.0, (v - 0.88) / 0.12) : y;

      verts.push(x, finalY, z);
      uvs.push(u, v);
    }
  }

  const rowLen = segTheta + 1;
  for (let ir = 0; ir < segR; ir++) {
    for (let it = 0; it < segTheta; it++) {
      const a = ir * rowLen + it;
      const b = a + 1;
      const c = a + rowLen;
      const d = c + 1;

      // Outward/upward winding (+Y normal on top surface)
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);

  paintHimalayanVertexColors(geo, { snowBase: 54, peakBoost: 6 });
  geo.computeBoundingSphere();

  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'himalayan_range_ring';
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  return mesh;
}

/**
 * Builds a high-detail asymmetrical sculpted alpine sentinel spire peak
 * with sharp pyramidal arête ridges, fluted vertical gullies, and talus buttresses.
 */
function buildSentinelPeak({
  name,
  x,
  z,
  baseRadiusX = 56,
  baseRadiusZ = 52,
  height = 165,
  rotationY = 0,
  seed = 1,
  ridges = 5,
  leanX = 0,
  leanZ = 0,
  snowBase = 48,
  getTerrainHeight,
  material,
}) {
  const segA = 84;
  const segR = 30;
  const verts = [];
  const uvs = [];
  const indices = [];

  const phaseA = seed * 1.73;
  const phaseB = seed * 3.19;
  const cosR = Math.cos(rotationY);
  const sinR = Math.sin(rotationY);

  for (let ir = 0; ir <= segR; ir++) {
    const t = ir / segR;
    const radFrac = Math.pow(t, 0.94);

    for (let ia = 0; ia <= segA; ia++) {
      const u = ia / segA;
      const ang = u * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);

      const ribWave = Math.abs(Math.cos(ang * (ridges * 0.5) + phaseA));
      const ribSharp = Math.pow(ribWave, 1.8);
      const subRib = Math.pow(Math.abs(Math.cos(ang * (ridges + 1) * 0.5 - phaseB)), 2.2) * 0.42;

      const nEdge = fbm2(ca * 2.2 + phaseA, sa * 2.2 + phaseB, 4) - 0.5;
      const nCouloir = ridgedFbm2(ca * 4.5 + t * 2.4 + seed, sa * 4.5 - t * 1.8 - seed, 4);
      const rMod = 0.80 + ribSharp * 0.30 + subRib * 0.22 + nEdge * 0.30;

      const lx = ca * baseRadiusX * radFrac * rMod + leanX * (1.0 - t) * (1.0 - t * 0.4);
      const lz = sa * baseRadiusZ * radFrac * rMod + leanZ * (1.0 - t) * (1.0 - t * 0.4);

      const wx = x + lx * cosR - lz * sinR;
      const wz = z + lx * sinR + lz * cosR;

      const profile = Math.pow(1.0 - t, 1.52);
      const ridgeLift = Math.sin(t * Math.PI) * (ribSharp * 18.0 + (nCouloir - 0.45) * 16.0);
      const crag = (alpineNoise(wx * 0.024 + seed, wz * 0.024 - seed) - 0.38) * 28.0 * Math.sin(t * Math.PI);
      const microCrag = (valueNoise2(wx * 0.08, wz * 0.08) - 0.5) * 4.6 * (1.0 - t * 0.5);

      let groundY = 0;
      if (typeof getTerrainHeight === 'function') {
        groundY = getTerrainHeight(wx, wz);
      }
      const footing = t > 0.82 ? THREE.MathUtils.lerp(0, -10, (t - 0.82) / 0.18) : 0;
      const y = Math.max(groundY * 0.45 - 6.0, -8.0) * t + height * profile + ridgeLift + crag + microCrag + footing;

      verts.push(wx, y, wz);
      uvs.push(u * 2.0, t * 1.5);
    }
  }

  const rowLen = segA + 1;
  for (let ir = 0; ir < segR; ir++) {
    for (let ia = 0; ia < segA; ia++) {
      const a = ir * rowLen + ia;
      const b = a + 1;
      const c = a + rowLen;
      const d = c + 1;
      // Outward/upward winding (+Y normal on top surface)
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);

  paintHimalayanVertexColors(geo, { snowBase, peakBoost: 8 });
  geo.computeBoundingSphere();

  const mesh = new THREE.Mesh(geo, material);
  mesh.name = name;
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  return mesh;
}

/**
 * Builds gentle drifting alpine cloud & mist ribbons hugging the outer mountain flanks
 * (never crossing through the interior society valley!).
 */
function buildCloudRibbons() {
  const mistTex = createMistRibbonTexture(512, 160);
  const ribbons = [];
  const group = new THREE.Group();
  group.name = 'alpine_mist_ribbons';
  group.position.set(VALLEY_CENTER_X, 0, VALLEY_CENTER_Z);

  const configs = [
    // Low mist band hugging the outer foothill canyon walls
    { rx: 356, rz: 376, height: 38, y: 42, opacity: 0.36, speed: 0.009, repeatX: 4.0, tint: 0xeef5ff, phase: 0.0 },
    // Mid-altitude cloud deck weaving past the upper ridges
    { rx: 388, rz: 408, height: 46, y: 78, opacity: 0.30, speed: -0.007, repeatX: 3.5, tint: 0xfff8f0, phase: 1.9 },
    // High wispy halo wreath near the soaring crests
    { rx: 368, rz: 388, height: 32, y: 108, opacity: 0.22, speed: 0.011, repeatX: 4.5, tint: 0xf4f8ff, phase: 3.7 },
  ];

  configs.forEach((cfg, idx) => {
    const tex = mistTex.clone();
    tex.needsUpdate = true;
    tex.repeat.set(cfg.repeatX, 1);

    const geo = new THREE.CylinderGeometry(cfg.rx + 10, cfg.rx - 8, cfg.height, 96, 2, true);
    const pos = geo.attributes.position;
    const zScale = cfg.rz / cfg.rx;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const pz = pos.getZ(i) * zScale;
      const ang = Math.atan2(pz, px);
      const wave = Math.sin(ang * 4.0 + cfg.phase) * 5.5 + Math.cos(ang * 7.0 - cfg.phase) * 3.0;
      pos.setZ(i, pz);
      pos.setY(i, py + wave);
    }
    geo.computeVertexNormals();
    geo.computeBoundingSphere();

    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      color: cfg.tint,
      transparent: true,
      opacity: cfg.opacity,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: true,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = cfg.y;
    mesh.name = `mist_ribbon_${idx}`;
    mesh.renderOrder = 2;
    group.add(mesh);

    ribbons.push({
      mesh,
      tex,
      baseY: cfg.y,
      baseOpacity: cfg.opacity,
      speed: cfg.speed,
      phase: cfg.phase,
    });
  });

  // Soft billowing mist wisps tucked directly around the northern Kailasa & Kedarnath sentinel saddles
  const wispDefs = [
    { x: -144, y: 66, z: -142 - VALLEY_CENTER_Z, w: 98, h: 30, ry: 0.65, opacity: 0.34, drift: 6.0, speed: 0.22 },
    { x: -172, y: 84, z: -164 - VALLEY_CENTER_Z, w: 84, h: 26, ry: 0.85, opacity: 0.28, drift: 5.0, speed: 0.18 },
    { x: 0, y: 74, z: -214 - VALLEY_CENTER_Z, w: 132, h: 34, ry: 0.0, opacity: 0.36, drift: 8.5, speed: 0.16 },
    { x: -64, y: 94, z: -216 - VALLEY_CENTER_Z, w: 90, h: 26, ry: 0.28, opacity: 0.28, drift: 5.5, speed: 0.20 },
    { x: 66, y: 90, z: -220 - VALLEY_CENTER_Z, w: 94, h: 28, ry: -0.26, opacity: 0.28, drift: 6.0, speed: 0.19 },
  ];

  const wisps = [];
  const wispGeo = new THREE.PlaneGeometry(1, 1, 1, 1);
  wispDefs.forEach((w, idx) => {
    const mat = new THREE.MeshBasicMaterial({
      map: mistTex,
      color: 0xf4f9ff,
      transparent: true,
      opacity: w.opacity,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: true,
    });
    const mesh = new THREE.Mesh(wispGeo, mat);
    mesh.position.set(w.x, w.y, w.z);
    mesh.rotation.y = w.ry;
    mesh.scale.set(w.w, w.h, 1);
    mesh.name = `sentinel_mist_wisp_${idx}`;
    mesh.renderOrder = 3;
    group.add(mesh);
    wisps.push({ mesh, baseX: w.x, baseY: w.y, drift: w.drift, speed: w.speed, phase: idx * 1.4 });
  });

  return { group, ribbons, wisps };
}

/**
 * Instanced distant deodar pine ridge silhouettes along the OUTER foothills
 * (strictly outside the flat city valley) to amplify the colossal vertical scale in 1 draw call.
 */
function buildFoothillPineSilhouettes(getTerrainHeight) {
  const rand = mulberry32(20261225);
  const count = 260;

  const profile=[[.21,-.8],[.22,1.2],[2.22,.83],[1.06,3.4],[1.93,2.83],[.89,5.22],
    [1.53,4.86],[.61,6.92],[1.09,6.48],[.38,8.08],[.69,7.87],[0,10.3]];
  const geo=new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),9);
  const positions=geo.attributes.position;
  for(let i=0;i<positions.count;i++){
    const ring=i%profile.length,branch=Math.floor(i/profile.length)%9;
    if(ring>1 && ring%2===0)positions.setY(i,positions.getY(i)+.47*Math.sin(branch*7.99+ring));
  }
  geo.computeVertexNormals();
  geo.computeBoundingSphere();

  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0.0,
    flatShading: true,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.name = 'himalayan_foothill_pines';
  mesh.castShadow = false;
  mesh.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const palette = [0x1c3124, 0x223b2a, 0x28432f, 0x182b20];

  for (let i = 0; i < count; i++) {
    const theta = rand() * Math.PI * 2;
    const band = rand() * 36.0;
    const pt = superellipsePoint(theta, 336 + band, 356 + band);
    const x = pt.x;
    const z = pt.z;
    // The terrain ends at x=480. Skip silhouettes beyond its eastern edge.
    if(x>475){mesh.setMatrixAt(i,new THREE.Matrix4().makeScale(0,0,0));continue;}

    let y = 0;
    // Match the actual six-metre terrain triangles, including steep slopes.
    const gx=Math.floor(x/6)*6,gz=Math.floor(z/6)*6,u=(x-gx)/6,v=(z-gz)/6;
    if(getTerrainHeight){
      const a=getTerrainHeight(gx+6,gz),b=getTerrainHeight(gx,gz+6);
      y=u+v<=1 ? getTerrainHeight(gx,gz)*(1-u-v)+a*u+b*v :
        getTerrainHeight(gx+6,gz+6)*(u+v-1)+a*(1-v)+b*(1-u);
    }

    const scaleXZ = 0.85 + rand() * 1.05;
    const scaleY = 0.8 + rand() * 1.25;
    dummy.position.set(x, y, z);
    dummy.rotation.set((rand() - 0.5) * 0.08, rand() * Math.PI * 2, (rand() - 0.5) * 0.08);
    dummy.scale.set(scaleXZ, scaleY, scaleXZ);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);

    color.setHex(palette[Math.floor(rand() * palette.length)]);
    mesh.setColorAt(i, color);
  }

  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
  return mesh;
}

/**
 * Builds the continuous 360-degree high-poly Himalayan mountain range surrounding
 * the ENTIRE expanded Kailasa Nagari society (x in [-278,+278], z in [-72,+520]),
 * including twin towering sentinel peaks behind Kailasa Temple and Kedarnath Shrine.
 *
 * @param {THREE.Scene} scene
 * @param {(x: number, z: number) => number} getTerrainHeight
 * @returns {{ group: THREE.Group, update: (elapsed: number) => void }}
 */
export function buildHimalayanMountains(scene, getTerrainHeight) {
  const group = new THREE.Group();
  group.name = 'himalayan_mountains';

  const { bumpMap, roughnessMap } = createAlpineRockMaps(512);

  const mountainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    bumpMap,
    bumpScale: 1.75,
    roughnessMap,
    roughness: 0.88,
    metalness: 0.02,
    side: THREE.FrontSide,
    flatShading: false,
  });

  // 1. Continuous 360-degree jagged Himalayan range cleanly encircling the full 556m x 592m valley
  const rangeRing = buildContinuousRangeRing(getTerrainHeight, mountainMat);
  group.add(rangeRing);

  // 2. Hero Sentinel Peaks framing Kailasa Temple (cleanly behind z = -72!)
  group.add(
    buildSentinelPeak({
      name: 'kailasa_sentinel_west',
      x: -64,
      z: -232,
      baseRadiusX: 58,
      baseRadiusZ: 54,
      height: 172,
      rotationY: 0.42,
      seed: 11,
      ridges: 5,
      leanX: 8,
      leanZ: -4,
      snowBase: 46,
      getTerrainHeight,
      material: mountainMat,
    })
  );

  group.add(
    buildSentinelPeak({
      name: 'kailasa_sentinel_east',
      x: 66,
      z: -236,
      baseRadiusX: 58,
      baseRadiusZ: 54,
      height: 164,
      rotationY: -0.51,
      seed: 23,
      ridges: 6,
      leanX: -8,
      leanZ: -3,
      snowBase: 48,
      getTerrainHeight,
      material: mountainMat,
    })
  );

  group.add(
    buildSentinelPeak({
      name: 'kailasa_sacred_summit',
      x: 2,
      z: -286,
      baseRadiusX: 68,
      baseRadiusZ: 60,
      height: 186,
      rotationY: 0.14,
      seed: 37,
      ridges: 4,
      leanX: 0,
      leanZ: 0,
      snowBase: 42,
      getTerrainHeight,
      material: mountainMat,
    })
  );

  // 3. Hero Twin Sentinel Peaks framing Kedarnath Shrine (cleanly behind z = -72!)
  group.add(
    buildSentinelPeak({
      name: 'kedarnath_sentinel_west',
      x: -168,
      z: -158,
      baseRadiusX: 50,
      baseRadiusZ: 48,
      height: 166,
      rotationY: 0.78,
      seed: 53,
      ridges: 5,
      leanX: 6,
      leanZ: -4,
      snowBase: 44,
      getTerrainHeight,
      material: mountainMat,
    })
  );

  group.add(
    buildSentinelPeak({
      name: 'kedarnath_sentinel_east',
      x: -116,
      z: -156,
      baseRadiusX: 44,
      baseRadiusZ: 42,
      height: 146,
      rotationY: -0.34,
      seed: 71,
      ridges: 5,
      leanX: -5,
      leanZ: -2,
      snowBase: 46,
      getTerrainHeight,
      material: mountainMat,
    })
  );

  // 4. Distant outer foothill pine silhouettes for epic vertical scale
  const pines = buildFoothillPineSilhouettes(getTerrainHeight);
  group.add(pines);

  // 5. Gently animated drifting alpine cloud & mist ribbons hugging the outer flanks
  const mist = buildCloudRibbons();
  group.add(mist.group);

  scene.add(group);

  function update(elapsed = 0) {
    for (let i = 0; i < mist.ribbons.length; i++) {
      const r = mist.ribbons[i];
      r.tex.offset.x = elapsed * r.speed + r.phase * 0.1;
      r.mesh.position.y = r.baseY + Math.sin(elapsed * 0.22 + r.phase) * 2.6;
      r.mesh.material.opacity = r.baseOpacity * (0.88 + 0.12 * Math.sin(elapsed * 0.35 + r.phase));
    }
    for (let i = 0; i < mist.wisps.length; i++) {
      const w = mist.wisps[i];
      w.mesh.position.x = w.baseX + Math.sin(elapsed * w.speed + w.phase) * w.drift;
      w.mesh.position.y = w.baseY + Math.cos(elapsed * w.speed * 0.7 + w.phase) * 1.9;
    }
  }

  return { group, update };
}
