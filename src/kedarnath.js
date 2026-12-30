import * as THREE from 'three';

function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function fbm2(x, y, octaves = 5) {
  let v = 0, a = 0.5, f = 1.0;
  for (let i = 0; i < octaves; i++) {
    const ix = Math.floor(x * f), iy = Math.floor(y * f);
    const fx = x * f - ix, fy = y * f - iy;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const n = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(hash2(ix, iy), hash2(ix + 1, iy), ux),
      THREE.MathUtils.lerp(hash2(ix, iy + 1), hash2(ix + 1, iy + 1), ux),
      uy
    );
    v += a * n;
    f *= 2.03;
    a *= 0.5;
  }
  return v;
}

/**
 * Generates ultra-detailed procedural PBR Himalayan ashlar granite textures
 * (diffuse, Sobel normalMap, roughnessMap, displacementMap) with mortar, lichen & frost.
 */
function createGranitePBR(size = 512, rows = 12, cols = 6, snowBias = 0.14) {
  const dC = document.createElement('canvas');
  const nC = document.createElement('canvas');
  const rC = document.createElement('canvas');
  const hC = document.createElement('canvas');
  dC.width = nC.width = rC.width = hC.width = size;
  dC.height = nC.height = rC.height = hC.height = size;

  const dCtx = dC.getContext('2d');
  const nCtx = nC.getContext('2d');
  const rCtx = rC.getContext('2d');
  const hCtx = hC.getContext('2d');

  const heights = new Float32Array(size * size);
  const dImg = dCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const hImg = hCtx.createImageData(size, size);

  const rowH = size / rows;
  const colW = size / cols;

  for (let y = 0; y < size; y++) {
    const rIdx = Math.floor(y / rowH);
    const stagger = (rIdx % 2) * (colW * 0.5);
    const ry = (y % rowH) / rowH;
    const mortarY = Math.min(ry, 1 - ry);
    for (let x = 0; x < size; x++) {
      const xs = (x + stagger) % size;
      const cIdx = Math.floor(xs / colW);
      const rx = (xs % colW) / colW;
      const mortarX = Math.min(rx, 1 - rx);
      const bSeed = hash2(cIdx * 5.3 + rIdx * 1.1, rIdx * 9.7);

      const macro = fbm2(x * 0.025, y * 0.025, 4);
      const micro = fbm2(x * 0.14 + 21.3, y * 0.14 + 7.9, 4);
      const grain = hash2(x * 0.7, y * 0.7) * 0.09;

      const bevelY = THREE.MathUtils.smoothstep(mortarY, 0.0, 0.095);
      const bevelX = THREE.MathUtils.smoothstep(mortarX, 0.0, 0.065);
      const seam = bevelX * bevelY;

      const h = THREE.MathUtils.clamp(seam * (0.52 + 0.24 * macro + 0.16 * micro + grain), 0, 1);
      heights[y * size + x] = h;

      // Rich ancient Himalayan dark-charcoal granite with warm golden-brown age & emerald moss/lichen
      const baseTone = 76 + bSeed * 34 + macro * 30 + (micro - 0.5) * 24;
      const mortarDark = seam < 0.28 ? 0.36 : 0.90 + seam * 0.10;
      const moss = Math.max(0, macro - 0.64) * 1.65 * (0.4 + 0.6 * (1 - ry));
      const ochre = Math.max(0, fbm2(x * 0.06 + 50, y * 0.06, 3) - 0.62) * 1.25;
      const frost = Math.max(0, (1 - ry) - 0.78) * snowBias * 3.4;

      const cr = THREE.MathUtils.clamp((baseTone + ochre * 44 - moss * 14) * mortarDark + frost * 175, 18, 240);
      const cg = THREE.MathUtils.clamp((baseTone * 0.98 + ochre * 26 + moss * 26) * mortarDark + frost * 182, 20, 242);
      const cb = THREE.MathUtils.clamp((baseTone * 0.95 - ochre * 12 - moss * 10) * mortarDark + frost * 195, 22, 248);

      const idx = (y * size + x) * 4;
      dImg.data[idx] = cr;
      dImg.data[idx + 1] = cg;
      dImg.data[idx + 2] = cb;
      dImg.data[idx + 3] = 255;

      const rough = THREE.MathUtils.clamp((0.60 + (1 - seam) * 0.30 + (1 - micro) * 0.22 - moss * 0.15) * 255, 95, 250);
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rough;
      rImg.data[idx + 3] = 255;

      const hv = Math.floor(h * 255);
      hImg.data[idx] = hImg.data[idx + 1] = hImg.data[idx + 2] = hv;
      hImg.data[idx + 3] = 255;
    }
  }
  dCtx.putImageData(dImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);

  // Sobel normal map with crisp carved bevel relief
  const nImg = nCtx.createImageData(size, size);
  const strength = 4.6;
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size, yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size, xp = (x + 1) % size;
      const dx = (heights[y * size + xp] - heights[y * size + xm]) * strength;
      const dy = (heights[yp * size + x] - heights[ym * size + x]) * strength;
      const inv = 1 / Math.hypot(-dx, -dy, 1);
      const idx = (y * size + x) * 4;
      nImg.data[idx] = Math.floor((-dx * inv * 0.5 + 0.5) * 255);
      nImg.data[idx + 1] = Math.floor((-dy * inv * 0.5 + 0.5) * 255);
      nImg.data[idx + 2] = Math.floor((inv * 0.5 + 0.5) * 255);
      nImg.data[idx + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);

  const mkTex = (canvas, isColor = false, repX = 2.5, repY = 2.5) => {
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repX, repY);
    if (isColor) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  return {
    map: mkTex(dC, true),
    normalMap: mkTex(nC, false),
    roughnessMap: mkTex(rC, false),
    displacementMap: mkTex(hC, false),
  };
}

/**
 * Generates an intricate carved stone frieze texture (lotus petals & diamond temple reliefs).
 */
function createCarvedFriezeTexture(size = 512) {
  const c = document.createElement('canvas');
  c.width = size; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#484b52';
  ctx.fillRect(0, 0, size, 128);
  ctx.fillStyle = '#26282d';
  ctx.fillRect(0, 0, size, 14);
  ctx.fillRect(0, 114, size, 14);

  const motifs = 8;
  const step = size / motifs;
  for (let i = 0; i < motifs; i++) {
    const cx = i * step + step * 0.5;
    // Deep shadow recess
    ctx.fillStyle = '#2c2e34';
    ctx.beginPath();
    ctx.arc(cx, 64, 24, 0, Math.PI * 2);
    ctx.fill();
    // Carved raised lotus rosette
    ctx.fillStyle = '#8b8a84';
    for (let p = 0; p < 8; p++) {
      const a = (p / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a) * 14, 64 + Math.sin(a) * 14, 7, 4, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#a89f8c';
    ctx.beginPath();
    ctx.arc(cx, 64, 6, 0, Math.PI * 2);
    ctx.fill();
    // Flanking diamond borders
    ctx.fillStyle = '#707174';
    ctx.beginPath();
    ctx.moveTo(i * step + 6, 64);
    ctx.lineTo(i * step + 14, 46);
    ctx.lineTo(i * step + 22, 64);
    ctx.lineTo(i * step + 14, 82);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function displaceGeo(geo, amp = 0.14, freq = 0.65, yScale = 0.55) {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const n1 = fbm2(x * freq + z * 0.37, y * freq - z * 0.41, 4) - 0.5;
    const n2 = fbm2(z * freq * 1.3 + 7.1, x * freq * 1.1 + y * 0.4, 4) - 0.5;
    pos.setXYZ(i, x + n1 * amp, y + n2 * amp * yScale, z + n2 * amp);
  }
  geo.computeVertexNormals();
  return geo;
}

function createHimalayanPeak(width, height, depth, seed, rockMat, snowMat) {
  const g = new THREE.ConeGeometry(width * 0.55, height, 18, 12);
  g.translate(0, height * 0.5, 0);
  const pos = g.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const hNorm = y / height;
    const ridge = fbm2(x * 0.08 + seed * 11.3, z * 0.08 + seed * 5.7, 5);
    const strata = Math.sin(y * 0.45 + ridge * 4.0) * 0.8;
    const radialScale = (1.0 - hNorm * 0.82) * (0.68 + ridge * 0.72) + (strata * 0.06);
    x *= radialScale * (depth / Math.max(1, width));
    z *= radialScale;
    y += (ridge - 0.45) * 6.5 * (1 - hNorm * 0.5);
    pos.setXYZ(i, x, y, z);

    // Snowline blending directly in vertex colors (dark slate granite -> crisp snow peaks!)
    const snowW = THREE.MathUtils.smoothstep(hNorm + (ridge - 0.5) * 0.28, 0.46, 0.72);
    cols[i * 3] = THREE.MathUtils.lerp(0.28 + ridge * 0.14, 0.94, snowW);
    cols[i * 3 + 1] = THREE.MathUtils.lerp(0.30 + ridge * 0.14, 0.96, snowW);
    cols[i * 3 + 2] = THREE.MathUtils.lerp(0.35 + ridge * 0.14, 0.99, snowW);
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  g.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    normalMap: rockMat.normalMap,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughness: 0.88,
    metalness: 0.04,
  });
  const m = new THREE.Mesh(g, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function createDeodarCedar(height, seed, barkMat, pineMat, snowMat) {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(height * 0.022, height * 0.045, height * 0.85, 8), barkMat);
  trunk.position.y = height * 0.425;
  trunk.castShadow = true;
  tree.add(trunk);

  const tiers = 7;
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const rad = height * (0.28 * (1 - t * 0.72)) * (0.9 + hash2(seed, i) * 0.22);
    const th = height * 0.22;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(rad, th, 9), pineMat);
    cone.position.y = height * (0.26 + t * 0.64);
    cone.rotation.y = hash2(i, seed) * Math.PI * 2;
    cone.castShadow = true;
    cone.receiveShadow = true;
    tree.add(cone);

    if (i >= 3) {
      const snowCap = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.78, th * 0.36, 9), snowMat);
      snowCap.position.y = cone.position.y + th * 0.32;
      tree.add(snowCap);
    }
  }
  return tree;
}

function createCarvedPillar(height, stoneMat, darkMat) {
  const p = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.55, 1.18), darkMat);
  base.position.y = 0.275;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.38, 0.96), stoneMat);
  plinth.position.y = 0.74;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.40, height - 1.9, 8), stoneMat);
  shaft.position.y = 0.93 + (height - 1.9) * 0.5;
  const neck = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.08, 6, 12), darkMat);
  neck.rotation.x = Math.PI / 2;
  neck.position.y = height - 0.96;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.42, 1.12), darkMat);
  cap.position.y = height - 0.55;
  const corbel = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.32, 0.64), darkMat);
  corbel.position.y = height - 0.16;
  const corbel2 = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.32, 1.52), darkMat);
  corbel2.position.y = height - 0.16;
  shaft.castShadow = true;
  p.add(base, plinth, shaft, neck, cap, corbel, corbel2);
  return p;
}

/**
 * Builds the super glorious, ancient Himalayan Kedarnath Temple Sanctuary Complex
 * complete with 20-tier curvilinear Rekha-Nagara Shikhara, recessed Mandapa colonnade,
 * Nandi pavilion, sacred Bhim Shila boulder, snow-capped mountain amphitheater,
 * Deodar cedar grove, fluttering prayer flags, alpine meltwater pond & golden lamps!
 */
export function buildKedarnathTemple(scene, addCollider, { x = -118, z = -34, groundY = 0 } = {}) {
  const group = new THREE.Group();
  group.name = 'KedarnathTempleComplex';
  group.position.set(x, groundY, z);

  const pbr = createGranitePBR(512, 12, 6, 0.16);
  const friezeTex = createCarvedFriezeTexture(512);

  const stoneMat = new THREE.MeshStandardMaterial({
    map: pbr.map,
    normalMap: pbr.normalMap,
    normalScale: new THREE.Vector2(1.55, 1.55),
    roughnessMap: pbr.roughnessMap,
    roughness: 0.86,
    metalness: 0.08,
  });
  const displacedStoneMat = new THREE.MeshStandardMaterial({
    map: pbr.map,
    normalMap: pbr.normalMap,
    normalScale: new THREE.Vector2(1.75, 1.75),
    roughnessMap: pbr.roughnessMap,
    displacementMap: pbr.displacementMap,
    displacementScale: 0.14,
    roughness: 0.88,
    metalness: 0.06,
  });
  const darkGraniteMat = new THREE.MeshStandardMaterial({ name:'darkGraniteMat',
    map: pbr.map,
    normalMap: pbr.normalMap,
    normalScale: new THREE.Vector2(1.4, 1.4),
    color: new THREE.Color(0x4b5059),
    roughness: 0.82,
    metalness: 0.10,
  });
  const friezeMat = new THREE.MeshStandardMaterial({
    map: friezeTex,
    normalMap: pbr.normalMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughness: 0.78,
    metalness: 0.08,
  });
  const goldMat = new THREE.MeshStandardMaterial({ name:'goldMat',
    color: new THREE.Color(0xf8c34c),
    roughness: 0.22,
    metalness: 0.90,
    emissive: new THREE.Color(0x523407),
    emissiveIntensity: 0.28,
  });
  const brassMat = new THREE.MeshStandardMaterial({ name:'brassMat',
    color: new THREE.Color(0xd5a13d),
    roughness: 0.30,
    metalness: 0.82,
  });
  const saffronMat = new THREE.MeshStandardMaterial({ name:'flagcloth',
    color: new THREE.Color(0xff6212),
    roughness: 0.74,
    side: THREE.DoubleSide,
  });
  const marigoldMat = new THREE.MeshStandardMaterial({ name:'marigoldMat',
    color: new THREE.Color(0xff9f1a),
    roughness: 0.82,
  });
  const woodMat = new THREE.MeshStandardMaterial({ name:'woodMat',
    color: new THREE.Color(0x422211),
    roughness: 0.84,
    metalness: 0.05,
  });
  const pineMat = new THREE.MeshStandardMaterial({ name:'pine',
    color: new THREE.Color(0x1f3d2b),
    roughness: 0.90,
  });
  const snowMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0xeef5ff),
    roughness: 0.68,
    metalness: 0.04,
  });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xffb347 });
  const sanctumGlowMat = new THREE.MeshBasicMaterial({ color: 0xff9d2e });

  // 1. GRAND SNOW-CAPPED HIMALAYAN MOUNTAIN AMPHITHEATER framing the sanctuary!
  const peaks = [
    [-28, -50, 26, 48, 22, 1.1],
    [-4, -56, 36, 62, 26, 2.3],
    [24, -52, 30, 54, 24, 3.7],
    [-44, -26, 24, 38, 24, 4.9],
    [44, -24, 26, 42, 24, 6.2],
  ];
  for (const [px, pz, pw, ph, pd, seed] of peaks) {
    const peak = createHimalayanPeak(pw, ph, pd, seed, stoneMat, snowMat);
    peak.position.set(px, -0.5, pz);
    group.add(peak);
  }

  // 2. MASSIVE STEPPED ANCIENT JAGATI TERRACE (40m x 46m) + carved frieze retaining walls!
  const lowerCourtyard = new THREE.Mesh(new THREE.BoxGeometry(44, 0.55, 50, 8, 1, 8), darkGraniteMat);
  lowerCourtyard.position.set(0, 0.275, 4);
  lowerCourtyard.receiveShadow = true;
  group.add(lowerCourtyard);
  addCollider(x, z + 4, 44, 50, groundY + 0.55, true);

  const jagati = new THREE.Mesh(new THREE.BoxGeometry(34, 2.2, 40, 10, 3, 10), stoneMat);
  jagati.position.set(0, 1.1, 0);
  jagati.receiveShadow = true;
  jagati.castShadow = true;
  group.add(jagati);
  addCollider(x, z, 34, 40, groundY + 2.2, true);

  // Carved lotus frieze belt wrapping the Jagati platform
  const friezeBelt = new THREE.Mesh(new THREE.BoxGeometry(34.35, 0.72, 40.35), friezeMat);
  friezeBelt.position.set(0, 1.65, 0);
  group.add(friezeBelt);

  // Parapet stone walls with corner carved bastion finials
  const parapetDefs = [
    [0, 2.55, -19.5, 34, 0.75, 0.9],
    [-16.5, 2.55, 0, 0.9, 0.75, 40],
    [16.5, 2.55, 0, 0.9, 0.75, 40],
    [-10.6, 2.55, 19.5, 12.8, 0.75, 0.9],
    [10.6, 2.55, 19.5, 12.8, 0.75, 0.9],
  ];
  for (const [px, py, pz, pw, ph, pd] of parapetDefs) {
    const pm = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, pd), darkGraniteMat);
    pm.position.set(px, py, pz);
    pm.castShadow = true;
    pm.receiveShadow = true;
    group.add(pm);
  }
  for (const [bx, bz] of [[-16.5, -19.5], [16.5, -19.5], [-16.5, 19.5], [16.5, 19.5]]) {
    const bastion = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.9, 1.9), darkGraniteMat);
    bastion.position.set(bx, 1.8, bz);
    const bCap = new THREE.Mesh(new THREE.ConeGeometry(1.15, 0.9, 4), snowMat);
    bCap.rotation.y = Math.PI / 4;
    bCap.position.set(bx, 3.7, bz);
    group.add(bastion, bCap);
  }

  // Grand ceremonial stone staircase + flanking balustrades leading onto the Jagati
  for (let i = 0; i < 8; i++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.30, 0.68), darkGraniteMat);
    step.position.set(0, 0.15 + i * 0.27, 24.4 - i * 0.62);
    step.receiveShadow = true;
    step.castShadow = true;
    group.add(step);
  }
  for (const side of [-1, 1]) {
    const bal = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.6, 5.4), darkGraniteMat);
    bal.position.set(side * 4.85, 1.05, 22.1);
    bal.rotation.x = 0.36;
    group.add(bal);
    const ped = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.5, 1.3), stoneMat);
    ped.position.set(side * 4.85, 1.0, 25.0);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), goldMat);
    finial.position.set(side * 4.85, 1.95, 25.0);
    group.add(ped, finial);
  }

  // Ceremonial Carved Stone Torana Gateway at the entrance foot (+Z = 25.8)
  for (const side of [-1, 1]) {
    const tp = createCarvedPillar(7.4, stoneMat, darkGraniteMat);
    tp.position.set(side * 4.85, 0.55, 25.8);
    group.add(tp);
  }
  const toranaLintel1 = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.9, 1.35), darkGraniteMat);
  toranaLintel1.position.set(0, 8.2, 25.8);
  const toranaFrieze = new THREE.Mesh(new THREE.BoxGeometry(12.4, 0.62, 1.48), friezeMat);
  toranaFrieze.position.set(0, 8.2, 25.8);
  const toranaArch = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.24, 8, 28, Math.PI), marigoldMat);
  toranaArch.position.set(0, 5.2, 26.25);
  const toranaCrown = new THREE.Mesh(new THREE.ConeGeometry(1.0, 1.6, 8), goldMat);
  toranaCrown.position.set(0, 9.45, 25.8);
  group.add(toranaLintel1, toranaFrieze, toranaArch, toranaCrown);

  // 3. MONUMENTAL RECESSED MANDAPA COLONNADE HALL (zero plain box look!)
  const mandapaCore = new THREE.Mesh(new THREE.BoxGeometry(11.4, 7.2, 10.6, 6, 4, 6), displacedStoneMat);
  mandapaCore.position.set(0, 2.2 + 3.6, 3.6);
  mandapaCore.castShadow = true;
  mandapaCore.receiveShadow = true;
  group.add(mandapaCore);
  addCollider(x, z + 3.6, 13.6, 12.6, groundY + 9.4, true);

  // Carved horizontal friezes & overhanging stone eaves (Chhajja)
  for (const [by, bh] of [[3.2, 0.55], [6.4, 0.62], [9.1, 0.65]]) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(12.1, bh, 11.3), bh > 0.6 ? friezeMat : darkGraniteMat);
    f.position.set(0, by, 3.6);
    f.castShadow = true;
    group.add(f);
  }
  const chhajja = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.42, 13.8), darkGraniteMat);
  chhajja.position.set(0, 9.65, 3.6);
  chhajja.castShadow = true;
  group.add(chhajja);

  // Perimeter carved stone colonnade pillars framing the Mandapa & grand porch!
  for (const px of [-6.2, -3.2, 3.2, 6.2]) {
    const frontP = createCarvedPillar(7.2, stoneMat, darkGraniteMat);
    frontP.position.set(px, 2.2, 10.1);
    group.add(frontP);
  }
  for (const side of [-1, 1]) {
    for (const pz of [0.2, 3.6, 7.0]) {
      const sideP = createCarvedPillar(7.2, stoneMat, darkGraniteMat);
      sideP.position.set(side * 6.4, 2.2, pz);
      group.add(sideP);
    }
  }

  // Deeply recessed Sanctum Doorway with glowing warm inner diya radiance!
  const doorSurround = new THREE.Mesh(new THREE.BoxGeometry(5.2, 5.8, 1.1), darkGraniteMat);
  doorSurround.position.set(0, 5.1, 9.15);
  const innerGlow = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 4.4), sanctumGlowMat);
  innerGlow.position.set(0, 4.4, 9.72);
  const woodArch = new THREE.Mesh(new THREE.BoxGeometry(3.4, 4.6, 0.45), woodMat);
  woodArch.position.set(0, 4.5, 9.62);
  const doorGoldFrame = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.16, 10, 26, Math.PI), goldMat);
  doorGoldFrame.position.set(0, 5.3, 9.85);
  const doorGarland = new THREE.Mesh(new THREE.TorusGeometry(2.25, 0.18, 8, 28, Math.PI), marigoldMat);
  doorGarland.position.set(0, 5.3, 9.95);
  group.add(doorSurround, woodArch, innerGlow, doorGoldFrame, doorGarland);

  // Twin Hanging Brass Temple Bells (Ghanta) at the grand porch
  for (const bx of [-1.2, 1.2]) {
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.1, 6), brassMat);
    chain.position.set(bx, 8.2, 10.1);
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.42, 0.68, 14), brassMat);
    bell.position.set(bx, 6.9, 10.1);
    bell.castShadow = true;
    group.add(chain, bell);
  }

  // Stepped Phamsana pyramidal Mandapa roof with snow ridges
  for (let i = 0; i < 6; i++) {
    const w = 13.8 - i * 1.45;
    const d = 12.6 - i * 1.25;
    const tier = new THREE.Mesh(new THREE.BoxGeometry(w, 0.62, d), i >= 4 ? snowMat : (i % 2 === 0 ? darkGraniteMat : stoneMat));
    tier.position.set(0, 10.15 + i * 0.58, 3.6);
    tier.castShadow = true;
    tier.receiveShadow = true;
    group.add(tier);
  }
  const mandapaCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 1.1, 1.4, 12), goldMat);
  mandapaCrown.position.set(0, 14.1, 3.6);
  group.add(mandapaCrown);

  // 4. GLORIOUS 20-TIER CURVILINEAR REKHA-NAGARA SHIKHARA SPIRE (36m tall!)
  const sx = 0, sz = -7.2;
  const garbhagriha = new THREE.Mesh(new THREE.BoxGeometry(12.2, 8.6, 12.2, 6, 5, 6), displacedStoneMat);
  garbhagriha.position.set(sx, 2.2 + 4.3, sz);
  garbhagriha.castShadow = true;
  garbhagriha.receiveShadow = true;
  group.add(garbhagriha);
  addCollider(x, z + sz, 12.4, 12.4, groundY + 10.8, false);

  // Carved horizontal frieze bands around sanctum base
  for (const by of [3.4, 6.8, 10.3]) {
    const gf = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.65, 12.8), friezeMat);
    gf.position.set(sx, by, sz);
    group.add(gf);
  }

  // Authentic Pancharatha curvilinear Shikhara spire (20 finely stepped tiers!)
  const spireTiers = 20;
  for (let i = 0; i < spireTiers; i++) {
    const t = i / (spireTiers - 1);
    const curve = Math.pow(1 - t * 0.90, 0.66);
    const w = 11.8 * curve + 1.8;
    const h = 1.05 - t * 0.14;
    const y = 11.0 + i * 0.94;
    const mat = i % 4 === 0 ? darkGraniteMat : (i > 16 && i % 2 === 0 ? snowMat : stoneMat);
    const tier = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), mat);
    tier.position.set(sx, y, sz);
    tier.castShadow = true;
    tier.receiveShadow = true;
    group.add(tier);

    // Central & secondary Pancharatha vertical projections creating iconic carved silhouettes!
    if (i < spireTiers - 2) {
      const rw1 = w * 0.56, rw2 = w * 0.30;
      const r1NS = new THREE.Mesh(new THREE.BoxGeometry(rw1, h * 0.92, w + 0.58), stoneMat);
      const r1EW = new THREE.Mesh(new THREE.BoxGeometry(w + 0.58, h * 0.92, rw1), stoneMat);
      const r2NS = new THREE.Mesh(new THREE.BoxGeometry(rw2, h * 0.96, w + 1.08), i % 2 === 0 ? darkGraniteMat : friezeMat);
      const r2EW = new THREE.Mesh(new THREE.BoxGeometry(w + 1.08, h * 0.96, rw2), i % 2 === 0 ? darkGraniteMat : friezeMat);
      r1NS.position.set(sx, y, sz);
      r1EW.position.set(sx, y, sz);
      r2NS.position.set(sx, y, sz);
      r2EW.position.set(sx, y, sz);
      group.add(r1NS, r1EW, r2NS, r2EW);
    }
  }

  // Clustered miniature corner Urushringa spirelets around the Shikhara flanks!
  for (const [ox, oz, scale] of [
    [-4.9, -4.9, 1.0], [4.9, -4.9, 1.0], [-4.9, 4.9, 1.0], [4.9, 4.9, 1.0],
    [-3.4, -3.4, 0.72], [3.4, -3.4, 0.72], [-3.4, 3.4, 0.72], [3.4, 3.4, 0.72],
  ]) {
    const miniY = scale > 0.9 ? 11.2 : 16.5;
    for (let j = 0; j < 6; j++) {
      const mw = (2.1 - j * 0.25) * scale;
      const mini = new THREE.Mesh(new THREE.BoxGeometry(mw, 0.85 * scale, mw), j % 2 === 0 ? stoneMat : darkGraniteMat);
      mini.position.set(sx + ox, miniY + j * 0.72 * scale, sz + oz);
      group.add(mini);
    }
    const mk = new THREE.Mesh(new THREE.SphereGeometry(0.32 * scale, 10, 8), goldMat);
    mk.position.set(sx + ox, miniY + 4.4 * scale, sz + oz);
    group.add(mk);
  }

  // Massive 28-ribbed Carved Stone Amalaka Crown + Golden Kalash + Trishul + Dhwaja!
  const crownY = 30.2;
  const amalakaCore = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.35, 1.15, 28), darkGraniteMat);
  amalakaCore.position.set(sx, crownY, sz);
  const amalakaRing = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.58, 12, 28), stoneMat);
  amalakaRing.rotation.x = Math.PI / 2;
  amalakaRing.position.set(sx, crownY + 0.1, sz);
  const amalakaSnow = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 2.25, 0.55, 20), snowMat);
  amalakaSnow.position.set(sx, crownY + 0.78, sz);
  group.add(amalakaCore, amalakaRing, amalakaSnow);

  const kalash1 = new THREE.Mesh(new THREE.SphereGeometry(0.86, 18, 14), goldMat);
  kalash1.scale.set(1, 0.84, 1);
  kalash1.position.set(sx, crownY + 1.85, sz);
  const kalash2 = new THREE.Mesh(new THREE.SphereGeometry(0.54, 14, 12), goldMat);
  kalash2.position.set(sx, crownY + 2.95, sz);
  const kalash3 = new THREE.Mesh(new THREE.SphereGeometry(0.30, 12, 10), goldMat);
  kalash3.position.set(sx, crownY + 3.65, sz);
  const spireRod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 3.8, 10), goldMat);
  spireRod.position.set(sx, crownY + 5.1, sz);
  // Sculpted Trishul trident at pinnacle
  const triLeft = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.06, 6, 14, Math.PI), goldMat);
  triLeft.rotation.z = Math.PI;
  triLeft.position.set(sx, crownY + 6.4, sz);
  group.add(kalash1, kalash2, kalash3, spireRod, triLeft);

  // Billowing Saffron Temple Flag (Dhwaja)
  const flagGeo = new THREE.PlaneGeometry(3.8, 1.55, 8, 2);
  flagGeo.translate(1.9, 0, 0);
  const flagMesh = new THREE.Mesh(flagGeo, saffronMat);
  flagMesh.position.set(sx + 0.1, crownY + 5.8, sz);
  group.add(flagMesh);

  // 5. ICONIC SACRED BHIM SHILA BOULDER behind the Garbhagriha!
  const bhimGeo = displaceGeo(new THREE.IcosahedronGeometry(3.6, 3), 0.72, 0.55, 0.68);
  const bhimShila = new THREE.Mesh(bhimGeo, displacedStoneMat);
  bhimShila.position.set(0, 3.4, -17.6);
  bhimShila.scale.set(1.45, 0.82, 0.95);
  bhimShila.castShadow = true;
  bhimShila.receiveShadow = true;
  const bhimRing = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.9, 0.5, 16), marigoldMat);
  bhimRing.position.set(0, 2.35, -17.6);
  group.add(bhimShila, bhimRing);

  // 6. SCULPTED STONE NANDI PAVILION (4-Pillar Chhatri Canopy facing the glowing sanctum!)
  const nandiZ = 14.5;
  for (const [ox, oz] of [[-2.4, -2.4], [2.4, -2.4], [-2.4, 2.4], [2.4, 2.4]]) {
    const np = createCarvedPillar(3.9, stoneMat, darkGraniteMat);
    np.scale.set(0.68, 1, 0.68);
    np.position.set(ox, 2.2, nandiZ + oz);
    group.add(np);
  }
  const nandiRoof = new THREE.Mesh(new THREE.ConeGeometry(4.2, 2.2, 4), darkGraniteMat);
  nandiRoof.rotation.y = Math.PI / 4;
  nandiRoof.position.set(0, 7.15, nandiZ);
  const nandiFinial = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), goldMat);
  nandiFinial.position.set(0, 8.45, nandiZ);
  const nandiBase = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.85, 3.8), darkGraniteMat);
  nandiBase.position.set(0, 2.62, nandiZ);
  const nandiTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.66, 1.38, 10, 14), darkGraniteMat);
  nandiTorso.rotation.x = Math.PI / 2;
  nandiTorso.position.set(0, 3.68, nandiZ);
  const nandiHump = new THREE.Mesh(new THREE.SphereGeometry(0.46, 10, 8), darkGraniteMat);
  nandiHump.position.set(0, 4.25, nandiZ - 0.3);
  const nandiHead = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.62, 0.98), darkGraniteMat);
  nandiHead.position.set(0, 4.05, nandiZ - 1.18);
  const nandiGarland = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.09, 8, 16), marigoldMat);
  nandiGarland.position.set(0, 3.82, nandiZ - 0.85);
  group.add(nandiRoof, nandiFinial, nandiBase, nandiTorso, nandiHump, nandiHead, nandiGarland);

  // 7. FLANKING ANCIENT STONE VOTIVE SHRINES (left & right courtyard)
  for (const side of [-1, 1]) {
    const sx2 = side * 12.2, sz2 = 1.5;
    const sb = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.4, 4.4), stoneMat);
    sb.position.set(sx2, 3.9, sz2);
    sb.castShadow = true;
    const st = new THREE.Mesh(new THREE.ConeGeometry(3.4, 4.8, 4), darkGraniteMat);
    st.rotation.y = Math.PI / 4;
    st.position.set(sx2, 7.9, sz2);
    const sk = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), goldMat);
    sk.position.set(sx2, 10.55, sz2);
    const sLamp = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.5, 8), glowMat);
    sLamp.position.set(sx2, 3.6, sz2 + 2.45);
    group.add(sb, st, sk, sLamp);
  }

  // 8. SACRED ALPINE MELTWATER KUND POND (East side of sanctuary)
  const pondX = 27.5, pondZ = 6.0;
  const pondRim = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.8, 0.9, 24), darkGraniteMat);
  pondRim.position.set(pondX, 0.45, pondZ);
  const waterMat = new THREE.MeshStandardMaterial({ name:'waterMat',
    color: new THREE.Color(0x2e829e),
    roughness: 0.14,
    metalness: 0.32,
    transparent: true,
    opacity: 0.90,
  });
  const waterDisc = new THREE.Mesh(new THREE.CircleGeometry(6.4, 24), waterMat);
  waterDisc.rotation.x = -Math.PI / 2;
  waterDisc.position.set(pondX, 0.86, pondZ);
  group.add(pondRim, waterDisc);

  // 9. SURROUNDING DEODAR CEDAR GROVE + ANCIENT BOULDERS!
  const treeCoords = [
    [-25, -18, 12.5], [-29, -4, 15.0], [-26, 12, 11.2], [-31, 20, 14.0],
    [25, -18, 13.8], [32, -8, 16.0], [27, 22, 12.8], [34, 14, 11.5],
    [-19, -28, 14.5], [19, -29, 13.4], [-35, -14, 17.5], [37, -15, 16.8],
  ];
  treeCoords.forEach(([tx, tz, th], i) => {
    const cedar = createDeodarCedar(th, i * 2.3 + 1.1, woodMat, pineMat, snowMat);
    cedar.position.set(tx, 0, tz);
    group.add(cedar);
  });

  // Noise-displaced PBR granite boulders around the courtyard base
  const boulderPos = [
    [-19, 0.7, 15, 2.3], [19, 0.8, 16, 2.6], [-21, 0.9, -12, 2.9], [20, 0.8, -11, 2.4],
    [-15, 0.7, 24, 1.8], [15, 0.7, 24, 2.0],
  ];
  for (const [bx, by, bz, rad] of boulderPos) {
    const bGeo = displaceGeo(new THREE.IcosahedronGeometry(rad, 2), rad * 0.24, 0.75);
    const b = new THREE.Mesh(bGeo, displacedStoneMat);
    b.position.set(bx, by, bz);
    b.scale.set(1.25, 0.68, 1.12);
    b.castShadow = true;
    b.receiveShadow = true;
    group.add(b);
  }

  // 10. FLUTTERING HIMALAYAN PRAYER FLAG LINES (Lungta: cobalt, white, red, green, saffron!)
  const flagColors = [0x1c5ec9, 0xf6f8fc, 0xd83226, 0x209c4a, 0xff7b1a];
  const makePrayerLine = (pA, pB, count = 12) => {
    const ropeMat = new THREE.MeshStandardMaterial({ name:'rope', color: 0x3b2c1e, roughness:.89 });
    const dist = pA.distanceTo(pB);
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, dist, 5), ropeMat);
    rope.position.copy(pA).lerp(pB, 0.5);
    rope.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), pB.clone().sub(pA).normalize());
    group.add(rope);
    for (let i = 1; i < count; i++) {
      const fPos = pA.clone().lerp(pB, i / count);
      fPos.y -= Math.sin((i / count) * Math.PI) * 0.75 + 0.35;
      const pf = new THREE.Mesh(
        new THREE.PlaneGeometry(0.55, 0.68),
        new THREE.MeshStandardMaterial({ name:"flagcloth", roughness:.87, color: flagColors[i % flagColors.length], side: THREE.DoubleSide })
      );
      pf.position.copy(fPos);
      group.add(pf);
    }
  };
  makePrayerLine(new THREE.Vector3(-16.5, 6.2, 19.5), new THREE.Vector3(-4.85, 8.2, 25.8));
  makePrayerLine(new THREE.Vector3(16.5, 6.2, 19.5), new THREE.Vector3(4.85, 8.2, 25.8));
  makePrayerLine(new THREE.Vector3(-16.5, 6.2, -19.5), new THREE.Vector3(0, 10.6, -18.2));
  makePrayerLine(new THREE.Vector3(16.5, 6.2, -19.5), new THREE.Vector3(0, 10.6, -18.2));

  // 11. 12 ORNATE DEEPSTAMBH LAMP PILLARS + WARM GOLDEN SANCTUARY POINT LIGHTS!
  const lampCoords = [
    [-7.5, 22], [7.5, 22], [-7.5, 16], [7.5, 16],
    [-13.5, 14], [13.5, 14], [-13.5, -15], [13.5, -15],
  ];
  for (const [lx, lz] of lampCoords) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 2.8, 8), darkGraniteMat);
    col.position.set(lx, lz > 19 ? 1.9 : 3.6, lz);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.24, 0.38, 12), brassMat);
    bowl.position.set(lx, col.position.y + 1.55, lz);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.56, 8), glowMat);
    flame.position.set(lx, col.position.y + 1.98, lz);
    group.add(col, bowl, flame);
  }

  // 12. SCULPTED ANCIENT GUARDIAN STATUES, SHIVA LINGAM & CARVED LION PEDESTALS!
  // Twin Carved Stone Temple Lions (Singha Guardians) flanking the grand staircase!
  for (const side of [-1, 1]) {
    const lion = new THREE.Group();
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.1, 2.6), darkGraniteMat);
    plinth.position.y = 0.55;
    const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.58, 0.9, 8, 12), stoneMat);
    chest.rotation.x = Math.PI / 2 - 0.35;
    chest.position.set(0, 1.65, 0.1);
    const mane = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.22, 8, 16), darkGraniteMat);
    mane.position.set(0, 2.08, 0.58);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 10), stoneMat);
    head.position.set(0, 2.15, 0.68);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.42), stoneMat);
    snout.position.set(0, 2.04, 1.05);
    const pawL = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.55, 6, 8), stoneMat);
    pawL.position.set(-0.34, 1.38, 0.72);
    const pawR = pawL.clone();
    pawR.position.x = 0.34;
    const lionGarland = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.08, 6, 14), marigoldMat);
    lionGarland.position.set(0, 1.88, 0.78);
    lion.add(plinth, chest, mane, head, snout, pawL, pawR, lionGarland);
    lion.position.set(side * 6.4, 0.55, 25.0);
    lion.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
    group.add(lion);
  }

  // Carved Stone Elephant Sculptures flanking the Jagati terrace entrance!
  for (const side of [-1, 1]) {
    const ele = new THREE.Group();
    const ep = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.85, 3.0), darkGraniteMat);
    ep.position.y = 0.425;
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.76, 1.25, 8, 12), stoneMat);
    body.rotation.x = Math.PI / 2;
    body.position.set(0, 1.78, 0);
    const eHead = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 10), stoneMat);
    eHead.position.set(0, 2.15, 0.98);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 1.15, 8), stoneMat);
    trunk.position.set(0, 1.55, 1.48);
    trunk.rotation.x = 0.32;
    const earL = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.12, 12), darkGraniteMat);
    earL.rotation.z = Math.PI / 2;
    earL.position.set(-0.62, 2.22, 0.82);
    const earR = earL.clone();
    earR.position.x = 0.62;
    const tuskMat = new THREE.MeshStandardMaterial({ color: 0xf4ecd8, roughness: 0.38 });
    const tuskL = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.65, 8), tuskMat);
    tuskL.rotation.x = Math.PI * 0.42;
    tuskL.position.set(-0.24, 1.85, 1.52);
    const tuskR = tuskL.clone();
    tuskR.position.x = 0.24;
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.48, 1.35), saffronMat);
    cloth.position.set(0, 2.26, -0.05);
    for (const [lx, lz] of [[-0.46, -0.58], [0.46, -0.58], [-0.46, 0.52], [0.46, 0.52]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 1.15, 8), stoneMat);
      leg.position.set(lx, 1.25, lz);
      ele.add(leg);
    }
    ele.add(ep, body, eHead, trunk, earL, earR, tuskL, tuskR, cloth);
    ele.position.set(side * 10.6, 2.2, 16.5);
    ele.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
    group.add(ele);
  }

  // Open Courtyard Sacred Shiva Lingam Shrine (left courtyard!) + Giant Ceremonial Brass Trishul!
  const lingamGrp = new THREE.Group();
  const yoniBase = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 2.15, 0.68, 20), darkGraniteMat);
  yoniBase.position.y = 0.34;
  const yoniSpout = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.42, 1.65), darkGraniteMat);
  yoniSpout.position.set(0, 0.45, 1.45);
  const lingam = new THREE.Mesh(new THREE.CapsuleGeometry(0.54, 1.25, 12, 16), darkGraniteMat);
  lingam.position.y = 1.48;
  const bilvaRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.11, 8, 18), marigoldMat);
  bilvaRing.rotation.x = Math.PI / 2;
  bilvaRing.position.y = 1.05;
  const lingamLamp = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.48, 8), glowMat);
  lingamLamp.position.set(0, 0.92, 2.1);
  lingamGrp.add(yoniBase, yoniSpout, lingam, bilvaRing, lingamLamp);
  lingamGrp.position.set(-10.5, 2.2, 10.8);
  group.add(lingamGrp);

  // Monumental Ceremonial Brass Trishul with Damaru Drum on East Porch Flank!
  const trishul = new THREE.Group();
  const tBase = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.1, 0.9, 12), darkGraniteMat);
  tBase.position.y = 0.45;
  const tShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.13, 6.2, 10), goldMat);
  tShaft.position.y = 3.8;
  const tCenter = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.3, 8), goldMat);
  tCenter.position.y = 7.4;
  const tProngs = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.10, 8, 18, Math.PI), goldMat);
  tProngs.rotation.z = Math.PI;
  tProngs.position.y = 6.95;
  const damaru1 = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.42, 10), woodMat);
  damaru1.rotation.z = Math.PI / 2;
  damaru1.position.set(-0.22, 5.2, 0);
  const damaru2 = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.42, 10), woodMat);
  damaru2.rotation.z = -Math.PI / 2;
  damaru2.position.set(0.22, 5.2, 0);
  const tFlag = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.72), saffronMat);
  tFlag.position.set(0.76, 5.85, 0);
  trishul.add(tBase, tShaft, tCenter, tProngs, damaru1, damaru2, tFlag);
  trishul.position.set(10.5, 2.2, 10.8);
  group.add(trishul);

  // Carved Stone Mandapa Wall Niche Sculptures (Devakoshta relief statues on left/right/rear!)
  for (const [nx, nz, ry] of [[-5.95, 3.6, -Math.PI / 2], [5.95, 3.6, Math.PI / 2], [0, -13.45, Math.PI]]) {
    const niche = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.4, 0.45), darkGraniteMat);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.16, 8, 16, Math.PI), goldMat);
    arch.position.set(0, 1.3, 0.25);
    const statueBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 1.1, 8, 10), brassMat);
    statueBody.position.set(0, -0.15, 0.28);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.06, 6, 18), goldMat);
    halo.position.set(0, 0.75, 0.22);
    niche.add(frame, arch, statueBody, halo);
    niche.position.set(nx, 5.4, nz);
    niche.rotation.y = ry;
    group.add(niche);
  }

  // Grand Unobstructed Himalayan Slate Pilgrimage Approach Walkway leading cleanly to the front steps!
  const approachPath = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.28, 28), darkGraniteMat);
  approachPath.position.set(0, 0.14, 34.5);
  approachPath.receiveShadow = true;
  group.add(approachPath);
  for (const s of [-1, 1]) {
    // Raised carved border kerbs along approach
    const kerb = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.42, 28.4), stoneMat);
    kerb.position.set(s * 6.0, 0.21, 34.5);
    group.add(kerb);
    // Row of glowing pilgrimage brass lamp pillars lining the approach
    for (const lz of [24, 31, 38, 45]) {
      const lp = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 2.2, 8), darkGraniteMat);
      lp.position.set(s * 6.1, 1.3, lz);
      const lTop = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.18, 0.22, 8), goldMat);
      lTop.position.set(s * 6.1, 2.45, lz);
      const lFlame = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), glowMat);
      lFlame.position.set(s * 6.1, 2.78, lz);
      group.add(lp, lTop, lFlame);
    }
    // Entrance Welcome Torana Pillar at south end of walkway (z = 47)
    const gatePillar = new THREE.Mesh(new THREE.BoxGeometry(1.35, 7.6, 1.35), stoneMat);
    gatePillar.position.set(s * 6.2, 3.8, 47.0);
    gatePillar.castShadow = true;
    const gateCap = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.55, 1.85), goldMat);
    gateCap.position.set(s * 6.2, 7.7, 47.0);
    group.add(gatePillar, gateCap);
    // Marigold border planters
    for (const mz of [27, 34, 41]) {
      const mBed = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.4, 2.4), marigoldMat);
      mBed.position.set(s * 7.1, 0.22, mz);
      group.add(mBed);
    }
  }
  const gateLintel = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.85, 1.65), stoneMat);
  gateLintel.position.set(0, 8.2, 47.0);
  gateLintel.castShadow = true;
  const gateCrest = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.65, 1.2), goldMat);
  gateCrest.position.set(0, 8.95, 47.0);
  group.add(gateLintel, gateCrest);

  // Warm sacred firelight illuminating the porch, pillars & golden Torana!
  const sanctumLight = new THREE.PointLight(0xffa73d, 30, 42, 1.3);
  sanctumLight.position.set(0, 6.5, 11.2);
  const stairLight = new THREE.PointLight(0xffb554, 18, 28, 1.4);
  stairLight.position.set(0, 4.2, 24.5);
  const spireLight = new THREE.PointLight(0xffcb6e, 22, 46, 1.3);
  spireLight.position.set(0, 26, 4);
  group.add(sanctumLight, stairLight, spireLight);

  scene.add(group);
  return { group, flagMesh, flagBasePos: flagGeo.attributes.position.array.slice() };
}
