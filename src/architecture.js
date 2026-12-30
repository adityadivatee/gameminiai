import * as THREE from 'three';

/**
 * 10 distinct high-detail procedural Indian-anime building archetypes +
 * tactile procedural CanvasTexture masonry/plaster/fresco maps, chhajja eaves,
 * corbel brackets, kangura merlons, balustrades, pergolas, ridge tiles,
 * hanging warm brass lanterns, and lush flowering bush clusters.
 */
function seededRng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return { canvas, ctx: canvas.getContext('2d') };
}

function configureRepeatTexture(canvas, rx, ry, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedural coursed ashlar sandstone / masonry albedo + bump maps.
 */
function makeMasonryTextures(baseHex, mortarHex, seed, rx = 2, ry = 2) {
  const r = seededRng(seed);
  const size = 256;
  const { canvas: cMap, ctx: mCtx } = makeCanvas(size, size);
  const { canvas: cBump, ctx: bCtx } = makeCanvas(size, size);

  const base = new THREE.Color(baseHex);
  const br = Math.round(base.r * 255);
  const bg = Math.round(base.g * 255);
  const bb = Math.round(base.b * 255);

  mCtx.fillStyle = mortarHex;
  mCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#525252';
  bCtx.fillRect(0, 0, size, size);

  const rows = 8;
  const rowH = size / rows;
  for (let row = 0; row < rows; row++) {
    const cols = 4;
    const colW = size / cols;
    const offset = row % 2 === 0 ? 0 : colW * 0.5;
    for (let col = -1; col <= cols; col++) {
      const x = col * colW + offset;
      const y = row * rowH;
      const shade = 0.90 + r() * 0.20;
      const cr = Math.min(255, Math.max(0, Math.round(br * shade + (r() - 0.5) * 14)));
      const cg = Math.min(255, Math.max(0, Math.round(bg * shade + (r() - 0.5) * 12)));
      const cb = Math.min(255, Math.max(0, Math.round(bb * shade + (r() - 0.5) * 10)));

      mCtx.fillStyle = `rgb(${cr},${cg},${cb})`;
      mCtx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);

      // Subtle sunlit top chisel bevel & warm bottom shadow
      mCtx.fillStyle = 'rgba(255, 248, 232, 0.14)';
      mCtx.fillRect(x + 2, y + 2, colW - 4, 3);
      mCtx.fillStyle = 'rgba(35, 22, 16, 0.14)';
      mCtx.fillRect(x + 2, y + rowH - 5, colW - 4, 3);

      // Faint mineral grain specks
      for (let s = 0; s < 10; s++) {
        const sx = x + 3 + r() * (colW - 6);
        const sy = y + 3 + r() * (rowH - 6);
        mCtx.fillStyle = r() > 0.5 ? 'rgba(255,250,240,0.09)' : 'rgba(40,24,16,0.09)';
        mCtx.fillRect(sx, sy, 2 + r() * 3, 1.5);
      }

      const bv = Math.round(170 + r() * 55);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);
      bCtx.fillStyle = 'rgba(255,255,255,0.22)';
      bCtx.fillRect(x + 2, y + 2, colW - 4, 2);
    }
  }

  return {
    map: configureRepeatTexture(cMap, rx, ry, true),
    bumpMap: configureRepeatTexture(cBump, rx, ry, false),
  };
}

/**
 * Procedural warm hand-troweled lime plaster / stucco with faint anime patina.
 */
function makePlasterTextures(baseHex, seed, rx = 2, ry = 2) {
  const r = seededRng(seed);
  const size = 256;
  const { canvas: cMap, ctx: mCtx } = makeCanvas(size, size);
  const { canvas: cBump, ctx: bCtx } = makeCanvas(size, size);

  const base = new THREE.Color(baseHex);
  const br = Math.round(base.r * 255);
  const bg = Math.round(base.g * 255);
  const bb = Math.round(base.b * 255);

  mCtx.fillStyle = `rgb(${br},${bg},${bb})`;
  mCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#a0a0a0';
  bCtx.fillRect(0, 0, size, size);

  // Soft trowel patches
  for (let i = 0; i < 64; i++) {
    const px = r() * size;
    const py = r() * size;
    const rad = 18 + r() * 44;
    const bright = r() > 0.45;
    mCtx.fillStyle = bright ? 'rgba(255,248,236,0.065)' : 'rgba(42,26,20,0.06)';
    mCtx.beginPath();
    mCtx.ellipse(px, py, rad, rad * (0.45 + r() * 0.4), r() * Math.PI, 0, Math.PI * 2);
    mCtx.fill();

    bCtx.fillStyle = bright ? 'rgba(220,220,220,0.14)' : 'rgba(90,90,90,0.14)';
    bCtx.beginPath();
    bCtx.ellipse(px, py, rad * 0.8, rad * 0.42, r() * Math.PI, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Subtle horizontal plaster coursing & top-down anime warm patina
  const topGrad = mCtx.createLinearGradient(0, 0, 0, size);
  topGrad.addColorStop(0, 'rgba(38,24,18,0.10)');
  topGrad.addColorStop(0.18, 'rgba(255,248,230,0.03)');
  topGrad.addColorStop(0.85, 'rgba(255,248,230,0.0)');
  topGrad.addColorStop(1, 'rgba(35,20,14,0.11)');
  mCtx.fillStyle = topGrad;
  mCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 64) {
    mCtx.fillStyle = 'rgba(45,28,20,0.07)';
    mCtx.fillRect(0, y, size, 2);
    bCtx.fillStyle = 'rgba(60,60,60,0.22)';
    bCtx.fillRect(0, y, size, 2);
  }

  return {
    map: configureRepeatTexture(cMap, rx, ry, true),
    bumpMap: configureRepeatTexture(cBump, rx, ry, false),
  };
}

/**
 * Procedural veined ivory marble with delicate ashlar slab seams.
 */
function makeMarbleTextures(seed, rx = 2, ry = 2) {
  const r = seededRng(seed);
  const size = 256;
  const { canvas: cMap, ctx: mCtx } = makeCanvas(size, size);
  const { canvas: cBump, ctx: bCtx } = makeCanvas(size, size);

  mCtx.fillStyle = '#f3eee4';
  mCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#d4d4d4';
  bCtx.fillRect(0, 0, size, size);

  // Delicate warm gold & cool slate veins
  for (let v = 0; v < 22; v++) {
    let x = r() * size;
    let y = r() * size;
    const isGold = v % 3 === 0;
    mCtx.strokeStyle = isGold ? 'rgba(198,162,102,0.18)' : 'rgba(130,132,138,0.14)';
    mCtx.lineWidth = 0.8 + r() * 1.8;
    mCtx.beginPath();
    mCtx.moveTo(x, y);
    for (let s = 0; s < 6; s++) {
      x += 18 + r() * 34;
      y += (r() - 0.5) * 32;
      mCtx.lineTo(x, y);
    }
    mCtx.stroke();
  }

  // Fine inlaid marble slab grid
  mCtx.strokeStyle = 'rgba(135,122,104,0.20)';
  mCtx.lineWidth = 1.5;
  bCtx.strokeStyle = '#787878';
  bCtx.lineWidth = 2;
  for (let y = 0; y <= size; y += 64) {
    mCtx.beginPath(); mCtx.moveTo(0, y); mCtx.lineTo(size, y); mCtx.stroke();
    bCtx.beginPath(); bCtx.moveTo(0, y); bCtx.lineTo(size, y); bCtx.stroke();
  }
  for (let row = 0; row < 4; row++) {
    const ox = row % 2 === 0 ? 0 : 64;
    for (let x = ox; x <= size; x += 128) {
      mCtx.beginPath(); mCtx.moveTo(x, row * 64); mCtx.lineTo(x, (row + 1) * 64); mCtx.stroke();
      bCtx.beginPath(); bCtx.moveTo(x, row * 64); bCtx.lineTo(x, (row + 1) * 64); bCtx.stroke();
    }
  }

  return {
    map: configureRepeatTexture(cMap, rx, ry, true),
    bumpMap: configureRepeatTexture(cBump, rx, ry, false),
  };
}

/**
 * Procedural scalloped terracotta roof tiles albedo + bump maps.
 */
function makeTerracottaTileTextures(seed, rx = 3, ry = 3) {
  const r = seededRng(seed);
  const size = 256;
  const { canvas: cMap, ctx: mCtx } = makeCanvas(size, size);
  const { canvas: cBump, ctx: bCtx } = makeCanvas(size, size);

  mCtx.fillStyle = '#8b3522';
  mCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#404040';
  bCtx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 8;
  const cw = size / cols;
  const ch = size / rows;

  for (let row = 0; row < rows; row++) {
    const offset = row % 2 === 0 ? 0 : cw * 0.5;
    for (let col = -1; col <= cols; col++) {
      const cx = col * cw + offset + cw * 0.5;
      const cy = row * ch;
      const t = 0.85 + r() * 0.30;
      const cr = Math.min(255, Math.round(182 * t));
      const cg = Math.min(255, Math.round(76 * t));
      const cb = Math.min(255, Math.round(48 * t));

      mCtx.fillStyle = `rgb(${cr},${cg},${cb})`;
      mCtx.beginPath();
      mCtx.rect(cx - cw * 0.46, cy, cw * 0.92, ch * 0.72);
      mCtx.arc(cx, cy + ch * 0.72, cw * 0.46, 0, Math.PI);
      mCtx.fill();

      // Sunlit ridge highlight
      mCtx.fillStyle = 'rgba(255, 212, 168, 0.16)';
      mCtx.fillRect(cx - cw * 0.30, cy + 2, cw * 0.60, 4);

      const bv = Math.round(165 + r() * 65);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.beginPath();
      bCtx.rect(cx - cw * 0.45, cy + 1, cw * 0.90, ch * 0.70);
      bCtx.arc(cx, cy + ch * 0.70, cw * 0.45, 0, Math.PI);
      bCtx.fill();
    }
  }

  return {
    map: configureRepeatTexture(cMap, rx, ry, true),
    bumpMap: configureRepeatTexture(cBump, rx, ry, false),
  };
}

/**
 * Procedural Indian painted fresco frieze band (lotus diamonds & saffron border).
 */
function makeFrescoBandTexture(rx = 4) {
  const w = 256;
  const h = 64;
  const { canvas, ctx } = makeCanvas(w, h);

  // Deep royal indigo/terracotta ground
  ctx.fillStyle = '#3d2830';
  ctx.fillRect(0, 0, w, h);

  // Top & bottom saffron gold trim stripes
  ctx.fillStyle = '#e7b94e';
  ctx.fillRect(0, 0, w, 7);
  ctx.fillRect(0, h - 7, w, 7);

  ctx.fillStyle = '#f5e8cf';
  ctx.fillRect(0, 9, w, 3);
  ctx.fillRect(0, h - 12, w, 3);

  // Repeating lotus diamond motif
  const step = 32;
  for (let x = 0; x < w; x += step) {
    const cx = x + step * 0.5;
    const cy = h * 0.5;
    ctx.fillStyle = x % 64 === 0 ? '#d95b43' : '#2e8b7d';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 16);
    ctx.lineTo(cx + 12, cy);
    ctx.lineTo(cx, cy + 16);
    ctx.lineTo(cx - 12, cy);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#f2c962';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = '#fff1cf';
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  return configureRepeatTexture(canvas, rx, 1, true);
}

export function buildDetailedDistrictBuildings(scene, addCollider, getTerrainHeight,colliders=[],courtyards=[]) {
  const rng = seededRng(20261225);

  // Build tactile procedural textures once and share across all buildings
  const stoneLightTex = makeMasonryTextures(0xe5c59f, '#a78a6a', 101, 2, 2);
  const stoneWarmTex = makeMasonryTextures(0xc98960, '#7c4c34', 202, 2, 2);
  const darkStoneTex = makeMasonryTextures(0x463e39, '#282320', 303, 3, 2);
  const roseTex = makePlasterTextures(0xdc8c7e, 404, 2, 2);
  const ochreTex = makePlasterTextures(0xe6ba5d, 505, 2, 2);
  const indigoTex = makePlasterTextures(0x4b649c, 606, 2, 2);
  const marbleTex = makeMarbleTextures(707, 2, 2);
  const tileTex = makeTerracottaTileTextures(808, 3, 3);
  const frescoTex = makeFrescoBandTexture(3);

  // Shared high-craft PBR material palette with procedural albedo + bump detail
  const sandstoneLight = new THREE.MeshStandardMaterial({
    color: 0xffffff, map: stoneLightTex.map, bumpMap: stoneLightTex.bumpMap, bumpScale: 0.045, roughness: 0.94, metalness: 0,
  });
  const sandstoneWarm = new THREE.MeshStandardMaterial({
    color: 0xffffff, map: stoneWarmTex.map, bumpMap: stoneWarmTex.bumpMap, bumpScale: 0.05, roughness: 0.94, metalness: 0,
  });
  const roseStucco = new THREE.MeshStandardMaterial({
    color: 0xffffff, map: roseTex.map, bumpMap: roseTex.bumpMap, bumpScale: 0.032, roughness: 0.94, metalness: 0,
  });
  const ochreStucco = new THREE.MeshStandardMaterial({
    color: 0xffffff, map: ochreTex.map, bumpMap: ochreTex.bumpMap, bumpScale: 0.032, roughness: 0.94, metalness: 0,
  });
  const ivoryMarble = new THREE.MeshStandardMaterial({ name:'ivoryMarble',
    color: 0xffffff, map: marbleTex.map, bumpMap: marbleTex.bumpMap, bumpScale: 0.025, roughness: 0.42, metalness: 0,
  });
  const indigoPlaster = new THREE.MeshStandardMaterial({
    color: 0xffffff, map: indigoTex.map, bumpMap: indigoTex.bumpMap, bumpScale: 0.032, roughness: 0.94, metalness: 0,
  });
  const terracotta = new THREE.MeshStandardMaterial({ name:'terracotta',
    color: 0xffffff, map: tileTex.map, bumpMap: tileTex.bumpMap, bumpScale: 0.06, roughness: 0.94, metalness: 0,
  });
  const frescoMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, map: frescoTex, roughness: 0.68, metalness: 0.12,
  });
  const darkWood = new THREE.MeshStandardMaterial({ name:'darkWood', color: 0x4a2f21, roughness: 0.84, metalness: 0.05 });
  const darkStone = new THREE.MeshStandardMaterial({
    color: 0xffffff, map: darkStoneTex.map, bumpMap: darkStoneTex.bumpMap, bumpScale: 0.055, roughness: 0.94, metalness: 0,
  });
  const brass = new THREE.MeshStandardMaterial({ name:'brass', color: 0xf2c249, roughness: 0.25, metalness: 0.86 });
  const copper = new THREE.MeshStandardMaterial({ name:'copper', color: 0x3e8f7b, roughness: 0.32, metalness: 0.72 });

  // Kept intact for src/interiors.js Parallax Interior Mapping (flat box panes!)
  const glassGlow = new THREE.MeshStandardMaterial({ name:'glassGlow',
    color: 0xffe4a0,
    emissive: 0xffb84d,
    emissiveIntensity: 0.55,
    roughness: 0.22,
    metalness: 0.15,
  });
  // Dedicated warm lantern flame material (excluded from interior mapping via 'lantern' mesh name)
  const lanternGlow = new THREE.MeshStandardMaterial({
    color: 0xfff0b8,
    emissive: 0xffa833,
    emissiveIntensity: 1.45,
    roughness: 0.20,
    metalness: 0.05,
  });
  const conservatoryGlass = new THREE.MeshStandardMaterial({ name:'conservatoryGlass',
    color: 0xa8f0e8,
    emissive: 0x2fbda8,
    emissiveIntensity: 0.22,
    roughness: 0.12,
    metalness: 0.25,
    transparent: true,
    opacity: 0.58,
  });

  const awningColors = [0xc94228, 0xe89b1e, 0x1e8449, 0x2456a4, 0x9b2c7d];
  const silkMats = awningColors.map((c) => new THREE.MeshStandardMaterial({ name:'silk', color: c, roughness: 0.65, side: THREE.DoubleSide }));

  // Shared micro-detail geometries for high FPS & clean memory usage
  const corbelGeo = new THREE.BoxGeometry(0.18, 0.26, 0.32);
  const corbelSmallGeo = new THREE.BoxGeometry(0.13, 0.20, 0.22);
  const merlonGeo = new THREE.BoxGeometry(0.56, 0.42, 0.22);
  const merlonTipGeo = new THREE.ConeGeometry(0.32, 0.28, 4);
  const balusterGeo = new THREE.CylinderGeometry(0.055, 0.075, 0.64, 6);
  const lanternArmGeo = new THREE.BoxGeometry(0.07, 0.07, 0.52);
  const lanternChainGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.26, 5);
  const lanternCapGeo = new THREE.ConeGeometry(0.19, 0.16, 6);
  const lanternCoreGeo = new THREE.CylinderGeometry(0.11, 0.09, 0.26, 6);
  const lanternBaseGeo = new THREE.CylinderGeometry(0.12, 0.08, 0.08, 6);
  const finialBaseGeo = new THREE.CylinderGeometry(0.16, 0.22, 0.18, 8);
  const finialOrbGeo = new THREE.SphereGeometry(0.16, 10, 8);
  const finialSpireGeo = new THREE.ConeGeometry(0.10, 0.62, 8);
  const ridgeTileGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.22, 6);
  const postGeo = new THREE.CylinderGeometry(0.07, 0.09, 1.0, 6);
  const scallopedToothGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.08, 6);

  // --- REUSABLE INDIAN ANCIENT-MODERN ARCHITECTURAL MICRO-DETAIL HELPERS ---

  // Recessed glowing arched window with corbels & scalloped lintel
  function addWindow(grp, x, y, z, rotY = 0, w = 0.85, h = 1.45) {
    const win = new THREE.Group();
    win.position.set(x, y, z);
    win.rotation.y = rotY;

    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, h + 0.22, 0.16), darkStone);
    // Named 'window_pane' + flat BoxGeometry + glassGlow so interiors.js upgrades it to a 3D furnished room!
    const pane = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.08), glassGlow);
    pane.name = 'window_pane';
    pane.position.z = 0.06;

    const arch = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.5, w * 0.5, 0.16, 12, 1, false, 0, Math.PI), darkStone);
    arch.rotation.z = Math.PI / 2;
    arch.rotation.y = Math.PI / 2;
    arch.position.set(0, h * 0.5, 0);

    const keystone = new THREE.Mesh(corbelSmallGeo, brass);
    keystone.position.set(0, h * 0.5 + w * 0.44, 0.05);
    keystone.scale.set(0.85, 0.72, 0.42);

    const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.38, 0.14, 0.30), brass);
    sill.position.set(0, -h * 0.5 - 0.08, 0.09);

    const cL = new THREE.Mesh(corbelSmallGeo, darkStone);
    cL.position.set(-w * 0.42, -h * 0.5 - 0.22, 0.09);
    const cR = new THREE.Mesh(corbelSmallGeo, darkStone);
    cR.position.set(w * 0.42, -h * 0.5 - 0.22, 0.09);

    // Subtle mini projecting drip eave (chhajja) above window
    const hood = new THREE.Mesh(new THREE.BoxGeometry(w + 0.44, 0.09, 0.36), terracotta);
    hood.position.set(0, h * 0.5 + w * 0.42, 0.18);
    hood.rotation.x = 0.24;

    win.add(frame, pane, arch, keystone, sill, cL, cR, hood);
    grp.add(win);
  }

  // Projecting sloped Indian chhajja eave with scalloped edge & stone corbel brackets
  function addChhajja(grp, x, y, z, width, depth = 0.68, rotY = 0, mat = terracotta) {
    const ch = new THREE.Group();
    ch.position.set(x, y, z);
    ch.rotation.y = rotY;

    const slab = new THREE.Mesh(new THREE.BoxGeometry(width, 0.12, depth), mat);
    slab.position.set(0, 0, depth * 0.46);
    slab.rotation.x = 0.24;
    ch.add(slab);

    // Stone corbel brackets supporting the eave
    const bracketCount = Math.max(2, Math.floor(width / 1.45) + 1);
    for (let i = 0; i < bracketCount; i++) {
      const bx = -width * 0.44 + (i / (bracketCount - 1)) * width * 0.88;
      const b = new THREE.Mesh(corbelGeo, darkStone);
      b.position.set(bx, -0.18, depth * 0.24);
      ch.add(b);
    }

    // Scalloped fascia lip along front edge
    const teeth = Math.max(3, Math.floor(width / 0.72));
    for (let i = 0; i < teeth; i++) {
      const tx = -width * 0.46 + ((i + 0.5) / teeth) * width * 0.92;
      const tooth = new THREE.Mesh(scallopedToothGeo, brass);
      tooth.rotation.x = Math.PI / 2;
      tooth.position.set(tx, -depth * 0.12 - 0.04, depth * 0.88);
      ch.add(tooth);
    }

    grp.add(ch);
  }

  // Stepped Rajasthani/Mughal kangura parapet merlons around flat rooflines
  function addKanguraParapet(grp, y, width, depth, mat = sandstoneLight) {
    const step = 1.08;
    const countX = Math.max(3, Math.floor(width / step));
    for (let i = 0; i < countX; i++) {
      const px = -width * 0.46 + ((i + 0.5) / countX) * width * 0.92;
      for (const sz of [-depth * 0.48, depth * 0.48]) {
        const base = new THREE.Mesh(merlonGeo, mat);
        base.position.set(px, y + 0.21, sz);
        const tip = new THREE.Mesh(merlonTipGeo, mat);
        tip.rotation.y = Math.PI / 4;
        tip.position.set(px, y + 0.54, sz);
        grp.add(base, tip);
      }
    }
    const countZ = Math.max(3, Math.floor(depth / step));
    for (let i = 1; i < countZ - 1; i++) {
      const pz = -depth * 0.46 + ((i + 0.5) / countZ) * depth * 0.92;
      for (const sx of [-width * 0.48, width * 0.48]) {
        const base = new THREE.Mesh(merlonGeo, mat);
        base.rotation.y = Math.PI / 2;
        base.position.set(sx, y + 0.21, pz);
        const tip = new THREE.Mesh(merlonTipGeo, mat);
        tip.rotation.y = Math.PI / 4;
        tip.position.set(sx, y + 0.54, pz);
        grp.add(base, tip);
      }
    }
  }

  // Carved balcony balustrade with plinth, turned balusters & handrail
  function addBalustrade(grp, x, y, z, width, rotY = 0, mat = sandstoneLight) {
    const bal = new THREE.Group();
    bal.position.set(x, y, z);
    bal.rotation.y = rotY;

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(width, 0.14, 0.24), darkStone);
    plinth.position.y = 0.07;
    const rail = new THREE.Mesh(new THREE.BoxGeometry(width + 0.1, 0.12, 0.28), mat);
    rail.position.y = 0.78;
    bal.add(plinth, rail);

    const n = Math.max(3, Math.floor(width / 0.42));
    for (let i = 0; i < n; i++) {
      const bx = -width * 0.46 + (i / (n - 1)) * width * 0.92;
      const post = new THREE.Mesh(balusterGeo, mat);
      post.position.set(bx, 0.42, 0);
      bal.add(post);
    }
    grp.add(bal);
  }

  // Hanging warm brass lantern on wall bracket beside doorways & shopfronts
  function addHangingLantern(grp, x, y, z, rotY = 0) {
    const lan = new THREE.Group();
    lan.name = 'brass_lantern';
    lan.position.set(x, y, z);
    lan.rotation.y = rotY;

    const arm = new THREE.Mesh(lanternArmGeo, brass);
    arm.position.set(0, 0.22, 0.24);
    const chain = new THREE.Mesh(lanternChainGeo, darkStone);
    chain.position.set(0, 0.08, 0.46);
    const cap = new THREE.Mesh(lanternCapGeo, brass);
    cap.position.set(0, -0.06, 0.46);
    const core = new THREE.Mesh(lanternCoreGeo, lanternGlow);
    core.name = 'brass_lantern_glow';
    core.position.set(0, -0.25, 0.46);
    const bottom = new THREE.Mesh(lanternBaseGeo, brass);
    bottom.position.set(0, -0.40, 0.46);

    lan.add(arm, chain, cap, core, bottom);
    grp.add(lan);
  }

  // Painted fresco accent band wrapping cleanly around a building volume
  function addFrescoBand(grp, y, width, depth, h = 0.36) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(width + 0.08, h, depth + 0.08), frescoMat);
    band.position.y = y;
    grp.add(band);
  }

  // Authentic rooftop wooden/sandstone pergola frame
  function addPergola(grp, x, y, z, w = 3.2, d = 2.4, mat = darkWood) {
    const pg = new THREE.Group();
    pg.position.set(x, y, z);
    const h = 2.05;
    for (const sx of [-w * 0.46, w * 0.46]) {
      for (const sz of [-d * 0.46, d * 0.46]) {
        const post = new THREE.Mesh(postGeo, mat);
        post.scale.set(1, h, 1);
        post.position.set(sx, h * 0.5, sz);
        pg.add(post);
      }
      const beamZ = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, d + 0.42), mat);
      beamZ.position.set(sx, h + 0.06, 0);
      pg.add(beamZ);
    }
    const slats = 5;
    for (let i = 0; i < slats; i++) {
      const sz = -d * 0.45 + (i / (slats - 1)) * d * 0.9;
      const slat = new THREE.Mesh(new THREE.BoxGeometry(w + 0.46, 0.11, 0.14), mat);
      slat.position.set(0, h + 0.18, sz);
      pg.add(slat);
    }
    grp.add(pg);
  }

  // Brass kalash finial / weathervane needle
  function addBrassFinial(grp, x, y, z, scale = 1.0) {
    const fin = new THREE.Group();
    fin.position.set(x, y, z);
    fin.scale.setScalar(scale);
    const base = new THREE.Mesh(finialBaseGeo, brass);
    const orb = new THREE.Mesh(finialOrbGeo, brass);
    orb.position.y = 0.22;
    const spire = new THREE.Mesh(finialSpireGeo, brass);
    spire.position.y = 0.62;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.04, 0.04), brass);
    bar.position.y = 0.48;
    fin.add(base, orb, spire, bar);
    grp.add(fin);
  }

  // Subtle terracotta ridge tiles along pitched roof crest
  function addRidgeTiles(grp, x, y, z, len, rotY = 0) {
    const rg = new THREE.Group();
    rg.position.set(x, y, z);
    rg.rotation.y = rotY;
    const n = Math.max(3, Math.floor(len / 0.45));
    for (let i = 0; i < n; i++) {
      const rx = -len * 0.44 + (i / (n - 1)) * len * 0.88;
      const tile = new THREE.Mesh(ridgeTileGeo, terracotta);
      tile.position.set(rx, 0, 0);
      rg.add(tile);
    }
    grp.add(rg);
  }

  // Ornamental chhatri dome kiosk (upgraded with fresco collar & stepped base)
  function addChhatri(grp, x, y, z, r = 1.05, h = 2.0, domeMat = ivoryMarble) {
    const ch = new THREE.Group();
    ch.position.set(x, y, z);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.14, r * 1.24, 0.34, 8), sandstoneLight);
    ch.add(base);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.13, h, 8), sandstoneLight);
      col.position.set(Math.cos(a) * r * 0.82, 0.17 + h * 0.5, Math.sin(a) * r * 0.82);
      ch.add(col);
    }
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.02, r * 1.02, 0.18, 8), frescoMat);
    collar.position.y = 0.08 + h;
    const eaves = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.36, r * 1.08, 0.24, 10), terracotta);
    eaves.position.y = 0.20 + h;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(r * 0.92, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), domeMat);
    dome.scale.y = 1.18;
    dome.position.y = 0.26 + h;
    ch.add(collar, eaves, dome);
    addBrassFinial(ch, 0, 0.26 + h + r * 1.06, 0, Math.max(0.65, r * 0.68));
    grp.add(ch);
  }

  // Projecting jharokha bay balcony (triple corbels, fresco apron, window_pane, hip roof)
  function addJharokha(grp, x, y, z, rotY = 0, mat = sandstoneLight) {
    const jh = new THREE.Group();
    jh.position.set(x, y, z);
    jh.rotation.y = rotY;
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.24, 1.02), darkStone);
    ledge.position.set(0, -0.72, 0.36);
    for (const cx of [-0.62, 0, 0.62]) {
      const cb = new THREE.Mesh(corbelGeo, darkStone);
      cb.position.set(cx, -0.96, 0.30);
      jh.add(cb);
    }
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.68, 1.55, 0.88), mat);
    body.position.set(0, 0.12, 0.36);
    const apron = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.24, 0.94), frescoMat);
    apron.position.set(0, -0.48, 0.36);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.95, 0.12), glassGlow);
    pane.name = 'window_pane';
    pane.position.set(0, 0.14, 0.78);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.36, 0.74, 4), terracotta);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(0, 1.24, 0.36);
    jh.add(ledge, body, apron, pane, roof);
    addBrassFinial(jh, 0, 1.58, 0.36, 0.45);
    grp.add(jh);
  }

  // Detailed multi-layered flowering bush + blossoms
  const leafMats = [
    new THREE.MeshStandardMaterial({ color: 0x2f7d3a, roughness: 0.78 }),
    new THREE.MeshStandardMaterial({ color: 0x3e9b47, roughness: 0.76 }),
    new THREE.MeshStandardMaterial({ color: 0x266331, roughness: 0.82 }),
  ];
  const flowerColors = [0xff6f91, 0xffc75f, 0xff9671, 0xf9f871, 0xc34a36, 0x845ec2];
  const flowerMats = flowerColors.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55 }));
  const petalGeo = new THREE.SphereGeometry(0.11, 7, 5);
  const bushCoreGeo = new THREE.DodecahedronGeometry(0.55, 1);

  // District-aware flora helper (matches each district's color signature!)
  function addFlowerBushCluster(x, z, scale = 1, paletteIndices = null) {
    const gy = getTerrainHeight(x, z);
    const grp = new THREE.Group();
    grp.position.set(x, gy, z);
    grp.scale.setScalar(scale);

    const mounds = [
      [0, 0.38, 0, 1.15],
      [-0.58, 0.28, 0.22, 0.82],
      [0.62, 0.30, -0.18, 0.86],
      [0.12, 0.26, 0.52, 0.74],
    ];
    for (let i = 0; i < mounds.length; i++) {
      const [mx, my, mz, ms] = mounds[i];
      const m = new THREE.Mesh(bushCoreGeo, leafMats[i % leafMats.length]);
      m.position.set(mx, my, mz);
      m.scale.set(ms * 1.12, ms * 0.76, ms);
      m.rotation.set(rng() * 0.6, rng() * Math.PI, rng() * 0.6);
      m.castShadow = true;
      m.receiveShadow = true;
      grp.add(m);
    }

    const fCount = 6 + Math.floor(rng() * 4);
    const idxList = paletteIndices || [0, 1, 2, 3, 4, 5];
    const chosenMat = flowerMats[idxList[Math.floor(rng() * idxList.length)]];
    for (let i = 0; i < fCount; i++) {
      const blossom = new THREE.Group();
      const ang = rng() * Math.PI * 2;
      const rad = 0.2 + rng() * 0.65;
      blossom.position.set(Math.cos(ang) * rad, 0.52 + rng() * 0.36, Math.sin(ang) * rad);
      blossom.rotation.set((rng() - 0.5) * 0.7, rng() * Math.PI, (rng() - 0.5) * 0.7);
      for (let p = 0; p < 5; p++) {
        const pa = (p / 5) * Math.PI * 2;
        const pet = new THREE.Mesh(petalGeo, chosenMat);
        pet.position.set(Math.cos(pa) * 0.11, 0, Math.sin(pa) * 0.11);
        pet.scale.set(1.2, 0.42, 0.85);
        blossom.add(pet);
      }
      const center = new THREE.Mesh(petalGeo, brass);
      center.scale.setScalar(0.62);
      blossom.add(center);
      grp.add(blossom);
    }
    scene.add(grp);
  }

  // --- 10 DISTINCT HIGH-DETAIL BUILDING ARCHETYPES ---
  function makeBuilding(typeIdx, primaryMat) {
    const grp = new THREE.Group();
    grp.userData.districtHouse=true;
    const basePlinth = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.9, 9.2), darkStone);
    basePlinth.position.y = 0.45;
    basePlinth.receiveShadow = true;
    const plinthTrim = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.16, 9.4), brass);
    plinthTrim.position.y = 0.92;
    grp.add(basePlinth, plinthTrim);

    switch (typeIdx % 10) {
      case 0: {
        // 1. Royal Haveli Mansion (3-story, fresco bands, chhajjas, kangura merlons, lanterns, corner chhatris)
        const b1 = new THREE.Mesh(new THREE.BoxGeometry(8.4, 7.6, 8.0), primaryMat);
        b1.position.y = 4.7;
        b1.castShadow = true; b1.receiveShadow = true;
        const cornice = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.42, 8.6), terracotta);
        cornice.position.y = 8.62;
        const parapet = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.66, 8.2), sandstoneLight);
        parapet.position.y = 9.14;
        const door = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.55, 0.22), darkWood);
        door.position.set(0, 2.18, 4.02);
        const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(2.08, 2.75, 0.16), brass);
        doorFrame.position.set(0, 2.25, 3.98);
        grp.add(b1, cornice, parapet, doorFrame, door);

        addFrescoBand(grp, 3.65, 8.4, 8.0, 0.34);
        addFrescoBand(grp, 8.26, 8.4, 8.0, 0.38);
        addChhajja(grp, 0, 8.55, 4.02, 8.6, 0.72, 0);
        addChhajja(grp, 0, 8.55, -4.02, 8.6, 0.72, Math.PI);
        addChhajja(grp, 4.22, 8.55, 0, 8.2, 0.64, Math.PI / 2);
        addChhajja(grp, -4.22, 8.55, 0, 8.2, 0.64, -Math.PI / 2);
        addKanguraParapet(grp, 9.45, 8.2, 7.8, sandstoneLight);

        addHangingLantern(grp, -1.18, 2.85, 4.02, 0);
        addHangingLantern(grp, 1.18, 2.85, 4.02, 0);

        for (const s of [-2.35, 2.35]) {
          addJharokha(grp, s, 5.15, 4.0, 0, primaryMat);
          addWindow(grp, s, 2.35, 4.02, 0);
          addWindow(grp, s, 7.15, 4.02, 0);
          addWindow(grp, s, 4.85, -4.02, Math.PI);
          addWindow(grp, s, 2.35, -4.02, Math.PI);
        }
        addWindow(grp, 4.22, 5.0, 0, Math.PI / 2);
        addWindow(grp, -4.22, 5.0, 0, -Math.PI / 2);

        addChhatri(grp, -3.4, 9.4, -3.2, 0.95, 1.8);
        addChhatri(grp, 3.4, 9.4, -3.2, 0.95, 1.8);
        addChhatri(grp, -3.4, 9.4, 3.2, 0.95, 1.8);
        addChhatri(grp, 3.4, 9.4, 3.2, 0.95, 1.8);
        addPergola(grp, 0, 9.45, 0, 3.0, 2.4, darkWood);
        return { grp, w: 9.2, d: 9.0, h: 12.6 };
      }
      case 1: {
        // 2. Spice Bazaar Emporium (arched shopfront, awning posts, lanterns, balustrade, kangura parapet)
        const lower = new THREE.Mesh(new THREE.BoxGeometry(8.8, 3.8, 7.6), primaryMat);
        lower.position.y = 2.8;
        lower.castShadow = true;
        const upper = new THREE.Mesh(new THREE.BoxGeometry(8.2, 3.4, 7.0), sandstoneLight);
        upper.position.y = 6.4;
        upper.castShadow = true;
        const awningMat = silkMats[Math.floor(rng() * silkMats.length)];
        const awning = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.16, 2.4), awningMat);
        awning.position.set(0, 3.68, 4.68);
        awning.rotation.x = 0.28;
        const door = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.8, 0.22), darkWood);
        door.position.set(0, 2.3, 3.82);
        const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.42, 7.6), terracotta);
        roofTrim.position.y = 8.3;
        grp.add(lower, upper, awning, door, roofTrim);

        // Awning timber support posts
        for (const px of [-3.9, -1.5, 1.5, 3.9]) {
          const post = new THREE.Mesh(postGeo, darkWood);
          post.scale.set(1, 2.6, 1);
          post.position.set(px, 2.2, 5.58);
          grp.add(post);
        }

        addFrescoBand(grp, 4.65, 8.2, 7.0, 0.34);
        addFrescoBand(grp, 7.98, 8.2, 7.0, 0.32);
        addBalustrade(grp, 0, 4.7, 3.62, 7.6, 0, sandstoneLight);
        addChhajja(grp, 0, 8.18, 3.52, 8.4, 0.68, 0);
        addChhajja(grp, 0, 8.18, -3.52, 8.4, 0.68, Math.PI);
        addKanguraParapet(grp, 8.5, 8.2, 7.0, sandstoneLight);

        addHangingLantern(grp, -1.45, 2.95, 3.82, 0);
        addHangingLantern(grp, 1.45, 2.95, 3.82, 0);
        addWindow(grp, -2.85, 2.4, 3.82, 0, 0.9, 1.3);
        addWindow(grp, 2.85, 2.4, 3.82, 0, 0.9, 1.3);

        for (const s of [-2.4, 0, 2.4]) addWindow(grp, s, 6.4, 3.52, 0);
        addWindow(grp, -2.2, 6.4, -3.52, Math.PI);
        addWindow(grp, 2.2, 6.4, -3.52, Math.PI);
        addChhatri(grp, 0, 8.5, 0, 1.35, 2.2, terracotta);
        addBrassFinial(grp, -3.7, 8.9, 3.1, 0.55);
        addBrassFinial(grp, 3.7, 8.9, 3.1, 0.55);
        return { grp, w: 9.2, d: 9.4, h: 11.8 };
      }
      case 2: {
        // 3. Lotus Dome Observatory (cylindrical marble drum, fresco ring, colonnade, ornate dome finial)
        const drum = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.2, 6.2, 20), ivoryMarble);
        drum.position.y = 4.0;
        drum.castShadow = true;
        const frescoRing = new THREE.Mesh(new THREE.CylinderGeometry(4.02, 4.06, 0.42, 20), frescoMat);
        frescoRing.position.y = 6.72;
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(4.52, 4.46, 0.42, 20), brass);
        ring.position.y = 7.22;
        const eaveRing = new THREE.Mesh(new THREE.CylinderGeometry(4.92, 4.35, 0.24, 20), terracotta);
        eaveRing.position.y = 7.50;
        const dome = new THREE.Mesh(new THREE.SphereGeometry(3.55, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.62), ivoryMarble);
        dome.scale.y = 1.24;
        dome.position.y = 7.45;
        grp.add(drum, frescoRing, ring, eaveRing, dome);
        addBrassFinial(grp, 0, 11.75, 0, 2.05);

        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 5.4, 8), sandstoneLight);
          col.position.set(Math.cos(a) * 4.35, 3.6, Math.sin(a) * 4.35);
          grp.add(col);
          // Corbel capital under brass ring
          const cb = new THREE.Mesh(corbelSmallGeo, darkStone);
          cb.position.set(Math.cos(a) * 4.25, 6.82, Math.sin(a) * 4.25);
          cb.rotation.y = -a + Math.PI / 2;
          grp.add(cb);

          if (i % 2 === 0) addWindow(grp, Math.cos(a) * 3.92, 4.5, Math.sin(a) * 3.92, -a + Math.PI / 2, 0.72, 1.4);
        }
        addHangingLantern(grp, -0.95, 2.95, 4.32, 0);
        addHangingLantern(grp, 0.95, 2.95, 4.32, 0);
        return { grp, w: 9.4, d: 9.4, h: 14.2 };
      }
      case 3: {
        // 4. Stepped Stepwell Pavilion (tiered setback tower with chhajjas, merlons & fresco bands)
        const t1 = new THREE.Mesh(new THREE.BoxGeometry(8.6, 3.8, 8.6), primaryMat);
        t1.position.y = 2.8; t1.castShadow = true;
        const t2 = new THREE.Mesh(new THREE.BoxGeometry(6.6, 3.6, 6.6), sandstoneLight);
        t2.position.y = 6.5; t2.castShadow = true;
        const t3 = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.2, 4.4), primaryMat);
        t3.position.y = 9.9; t3.castShadow = true;
        const cap = new THREE.Mesh(new THREE.ConeGeometry(3.35, 2.5, 4), terracotta);
        cap.rotation.y = Math.PI / 4;
        cap.position.y = 12.75;
        grp.add(t1, t2, t3, cap);
        addBrassFinial(grp, 0, 13.95, 0, 1.15);

        addFrescoBand(grp, 4.55, 8.6, 8.6, 0.34);
        addFrescoBand(grp, 8.15, 6.6, 6.6, 0.32);
        addFrescoBand(grp, 11.35, 4.4, 4.4, 0.28);

        addChhajja(grp, 0, 4.68, 4.32, 8.8, 0.62, 0);
        addChhajja(grp, 0, 4.68, -4.32, 8.8, 0.62, Math.PI);
        addChhajja(grp, 0, 8.28, 3.32, 6.8, 0.56, 0);
        addChhajja(grp, 0, 8.28, -3.32, 6.8, 0.56, Math.PI);
        addKanguraParapet(grp, 4.7, 8.4, 8.4, sandstoneLight);
        addKanguraParapet(grp, 8.3, 6.4, 6.4, sandstoneLight);

        addHangingLantern(grp, -1.0, 2.85, 4.32, 0);
        addHangingLantern(grp, 1.0, 2.85, 4.32, 0);

        for (const s of [-2.0, 2.0]) {
          addWindow(grp, s, 2.9, 4.32, 0);
          addWindow(grp, s, 2.9, -4.32, Math.PI);
          addWindow(grp, s, 6.5, 3.32, 0);
          addWindow(grp, s, 6.5, -3.32, Math.PI);
        }
        addWindow(grp, 0, 9.9, 2.22, 0, 0.9, 1.2);
        addWindow(grp, 0, 9.9, -2.22, Math.PI, 0.9, 1.2);
        addChhatri(grp, -3.2, 4.7, 3.2, 0.75, 1.4);
        addChhatri(grp, 3.2, 4.7, 3.2, 0.75, 1.4);
        return { grp, w: 9.0, d: 9.0, h: 15.0 };
      }
      case 4: {
        // 5. Scholar's Library Tower (octagonal spire, fresco collars, cantilevered brackets, lanterns)
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.2, 12.8, 8), primaryMat);
        shaft.position.y = 7.3; shaft.castShadow = true;
        const band1 = new THREE.Mesh(new THREE.CylinderGeometry(3.38, 3.38, 0.42, 8), brass);
        band1.position.y = 5.2;
        const fresco1 = new THREE.Mesh(new THREE.CylinderGeometry(3.26, 3.26, 0.36, 8), frescoMat);
        fresco1.position.y = 5.62;
        const band2 = new THREE.Mesh(new THREE.CylinderGeometry(3.08, 3.08, 0.42, 8), brass);
        band2.position.y = 9.8;
        const fresco2 = new THREE.Mesh(new THREE.CylinderGeometry(2.96, 2.96, 0.36, 8), frescoMat);
        fresco2.position.y = 10.22;
        const roof = new THREE.Mesh(new THREE.ConeGeometry(3.55, 4.9, 8), copper);
        roof.position.y = 16.0;
        grp.add(shaft, band1, fresco1, band2, fresco2, roof);
        addBrassFinial(grp, 0, 18.42, 0, 1.55);

        // Cantilevered stone corbel brackets beneath the copper roof
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const cb = new THREE.Mesh(corbelGeo, darkStone);
          cb.position.set(Math.cos(a) * 2.86, 13.45, Math.sin(a) * 2.86);
          cb.rotation.y = -a + Math.PI / 2;
          grp.add(cb);
        }

        const door = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.4, 0.22), darkWood);
        door.position.set(0, 2.1, 3.08);
        grp.add(door);
        addHangingLantern(grp, -1.05, 2.85, 3.12, 0);
        addHangingLantern(grp, 1.05, 2.85, 3.12, 0);

        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2;
          addWindow(grp, Math.cos(a) * 2.95, 7.6, Math.sin(a) * 2.95, -a + Math.PI / 2, 0.65, 1.8);
          addWindow(grp, Math.cos(a) * 2.72, 11.8, Math.sin(a) * 2.72, -a + Math.PI / 2, 0.6, 1.5);
        }
        return { grp, w: 8.6, d: 8.6, h: 19.6 };
      }
      case 5: {
        // 6. Artisan's Courtyard Villa (ridge tiles, pergola, balcony balustrade, hanging lanterns)
        const main = new THREE.Mesh(new THREE.BoxGeometry(7.8, 5.2, 5.8), primaryMat);
        main.position.set(0, 3.5, -1.0); main.castShadow = true;
        const wing = new THREE.Mesh(new THREE.BoxGeometry(3.8, 3.8, 4.4), sandstoneLight);
        wing.position.set(-2.2, 2.8, 2.2); wing.castShadow = true;
        const roof1 = new THREE.Mesh(new THREE.ConeGeometry(5.65, 2.45, 4), terracotta);
        roof1.rotation.y = Math.PI / 4; roof1.scale.set(1.12, 1, 0.85);
        roof1.position.set(0, 7.3, -1.0);
        const roof2 = new THREE.Mesh(new THREE.ConeGeometry(3.45, 1.65, 4), terracotta);
        roof2.rotation.y = Math.PI / 4;
        roof2.position.set(-2.2, 5.5, 2.2);
        const balcony = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.24, 1.35), darkWood);
        balcony.position.set(1.6, 3.6, 2.45);
        const frescoStrip = new THREE.Mesh(new THREE.BoxGeometry(7.9, 0.30, 5.9), frescoMat);
        frescoStrip.position.set(0, 5.95, -1.0);
        grp.add(main, wing, roof1, roof2, balcony, frescoStrip);

        addRidgeTiles(grp, 0, 8.52, -1.0, 2.8, 0);
        addBrassFinial(grp, 0, 8.62, -1.0, 0.65);
        addBrassFinial(grp, -2.2, 6.32, 2.2, 0.50);

        addBalustrade(grp, 1.6, 3.72, 3.05, 4.0, 0, darkWood);
        for (const cx of [0.2, 1.6, 3.0]) {
          const cb = new THREE.Mesh(corbelGeo, darkStone);
          cb.position.set(cx, 3.36, 2.15);
          grp.add(cb);
        }
        addPergola(grp, 1.8, 0.92, 2.55, 3.6, 2.2, darkWood);
        addHangingLantern(grp, 0.45, 2.65, 1.92, 0);
        addHangingLantern(grp, 2.75, 2.65, 1.92, 0);

        addWindow(grp, 1.6, 4.6, 1.92, 0);
        addWindow(grp, -2.2, 3.1, 4.42, 0);
        addWindow(grp, -1.8, 4.6, -3.92, Math.PI);
        addWindow(grp, 2.0, 4.6, -3.92, Math.PI);
        return { grp, w: 9.0, d: 9.2, h: 9.6 };
      }
      case 6: {
        // 7. Twin-Chhatri Gatehouse Residence (grand archway frame, fresco frieze, chhajjas, merlons, lanterns)
        const block = new THREE.Mesh(new THREE.BoxGeometry(8.8, 6.4, 7.2), primaryMat);
        block.position.y = 4.1; block.castShadow = true;
        const arch = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.8, 7.4), darkWood);
        arch.position.y = 2.6;
        const archSurround = new THREE.Mesh(new THREE.BoxGeometry(3.75, 4.2, 7.52), darkStone);
        archSurround.position.y = 2.8;
        const frieze = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.55, 7.6), brass);
        frieze.position.y = 7.45;
        grp.add(block, archSurround, arch, frieze);

        addFrescoBand(grp, 7.02, 8.8, 7.2, 0.36);
        addChhajja(grp, 0, 7.36, 3.62, 8.8, 0.68, 0);
        addChhajja(grp, 0, 7.36, -3.62, 8.8, 0.68, Math.PI);
        addKanguraParapet(grp, 7.72, 8.4, 6.8, sandstoneLight);

        addHangingLantern(grp, -2.1, 3.1, 3.64, 0);
        addHangingLantern(grp, 2.1, 3.1, 3.64, 0);
        addHangingLantern(grp, -2.1, 3.1, -3.64, Math.PI);
        addHangingLantern(grp, 2.1, 3.1, -3.64, Math.PI);

        addChhatri(grp, -2.7, 7.75, 0, 1.35, 2.2, ivoryMarble);
        addChhatri(grp, 2.7, 7.75, 0, 1.35, 2.2, ivoryMarble);
        for (const s of [-2.8, 2.8]) {
          addWindow(grp, s, 5.2, 3.62, 0);
          addWindow(grp, s, 5.2, -3.62, Math.PI);
        }
        return { grp, w: 9.4, d: 8.6, h: 12.6 };
      }
      case 7: {
        // 8. Hanging Garden Conservatory (translucent glass vault, fresco plinth, brass ridge crest & lanterns)
        const base = new THREE.Mesh(new THREE.BoxGeometry(8.4, 2.2, 7.4), sandstoneLight);
        base.position.y = 2.0; base.castShadow = true;
        const glassHall = new THREE.Mesh(new THREE.BoxGeometry(7.6, 4.6, 6.4), conservatoryGlass);
        glassHall.position.y = 5.4;
        const vault = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 7.6, 16, 1, false, 0, Math.PI), conservatoryGlass);
        vault.rotation.z = Math.PI / 2;
        vault.position.y = 7.7;
        grp.add(base, glassHall, vault);

        addFrescoBand(grp, 2.92, 8.4, 7.4, 0.30);
        const ridgeBar = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.16, 0.18), brass);
        ridgeBar.position.set(0, 10.95, 0);
        grp.add(ridgeBar);
        addBrassFinial(grp, -3.4, 11.02, 0, 0.65);
        addBrassFinial(grp, 0, 11.02, 0, 0.82);
        addBrassFinial(grp, 3.4, 11.02, 0, 0.65);

        // Brass rib frames + stone buttress corbels
        for (let i = -3; i <= 3; i += 1.5) {
          const rib = new THREE.Mesh(new THREE.BoxGeometry(0.16, 4.9, 6.6), brass);
          rib.position.set(i, 5.45, 0);
          grp.add(rib);
          const cbF = new THREE.Mesh(corbelSmallGeo, darkStone);
          cbF.position.set(i, 2.95, 3.74);
          const cbB = new THREE.Mesh(corbelSmallGeo, darkStone);
          cbB.position.set(i, 2.95, -3.74);
          grp.add(cbF, cbB);
        }
        // Corner terracotta caps
        for (const sx of [-4.05, 4.05]) {
          for (const sz of [-3.55, 3.55]) {
            const cap = new THREE.Mesh(merlonTipGeo, terracotta);
            cap.rotation.y = Math.PI / 4;
            cap.position.set(sx, 3.24, sz);
            grp.add(cap);
          }
        }
        addHangingLantern(grp, -1.2, 2.45, 3.72, 0);
        addHangingLantern(grp, 1.2, 2.45, 3.72, 0);

        // Lush inner potted glow trees
        for (const sx of [-2.0, 0, 2.0]) {
          const foliage = new THREE.Mesh(new THREE.DodecahedronGeometry(1.05, 1), leafMats[1]);
          foliage.position.set(sx, 4.6, 0);
          grp.add(foliage);
        }
        return { grp, w: 9.0, d: 8.6, h: 11.9 };
      }
      case 8: {
        // 9. Ancient Clock & Bell Tower (Ghanta Ghar) — 4-sided dials, chhajjas, merlons, lanterns, spire finial
        const tower = new THREE.Mesh(new THREE.BoxGeometry(4.8, 14.2, 4.8), sandstoneWarm);
        tower.position.y = 8.0; tower.castShadow = true;
        const collar = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.55, 5.6), terracotta);
        collar.position.y = 11.8;
        const belfry = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.8, 4.2), darkStone);
        belfry.position.y = 16.4;
        const bell = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.25, 10), brass);
        bell.position.y = 16.2;
        const spire = new THREE.Mesh(new THREE.ConeGeometry(3.45, 4.3, 4), copper);
        spire.rotation.y = Math.PI / 4;
        spire.position.y = 19.95;

        addFrescoBand(grp, 11.42, 4.8, 4.8, 0.34);
        addChhajja(grp, 0, 11.75, 2.42, 5.2, 0.58, 0);
        addChhajja(grp, 0, 11.75, -2.42, 5.2, 0.58, Math.PI);
        addChhajja(grp, 2.42, 11.75, 0, 5.2, 0.58, Math.PI / 2);
        addChhajja(grp, -2.42, 11.75, 0, 5.2, 0.58, -Math.PI / 2);
        addKanguraParapet(grp, 15.05, 5.0, 5.0, sandstoneLight);
        addBrassFinial(grp, 0, 22.05, 0, 1.35);

        // Glowing clock dials on all 4 sides (named 'clock_dial' so interiors.js skips them!)
        const dialAngles = [0, Math.PI, Math.PI / 2, -Math.PI / 2];
        for (const ry of dialAngles) {
          const dialGrp = new THREE.Group();
          dialGrp.position.set(0, 13.4, 0);
          dialGrp.rotation.y = ry;
          const dial = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.12, 0.14, 20), glassGlow);
          dial.name = 'clock_dial';
          dial.rotation.x = Math.PI / 2;
          dial.position.z = 2.44;
          const bezel = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.12, 8, 20), brass);
          bezel.position.z = 2.44;
          dialGrp.add(dial, bezel);
          grp.add(dialGrp);
        }

        const door = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.5, 0.22), darkWood);
        door.position.set(0, 2.15, 2.42);
        addHangingLantern(grp, -1.15, 2.85, 2.44, 0);
        addHangingLantern(grp, 1.15, 2.85, 2.44, 0);

        grp.add(tower, collar, belfry, bell, spire, door);
        addWindow(grp, 0, 5.8, 2.42, 0, 0.9, 1.8);
        addWindow(grp, 0, 9.2, 2.42, 0, 0.9, 1.8);
        addWindow(grp, 0, 5.8, -2.42, Math.PI, 0.9, 1.8);
        addWindow(grp, 0, 9.2, -2.42, Math.PI, 0.9, 1.8);
        return { grp, w: 8.4, d: 8.4, h: 23.0 };
      }
      default: {
        // 10. Silk Weaver's Terraced Atelier (draped silks on brass rods, balustrades, fresco bands, pergola)
        const f1 = new THREE.Mesh(new THREE.BoxGeometry(8.2, 3.8, 7.6), primaryMat);
        f1.position.y = 2.8; f1.castShadow = true;
        const f2 = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.6, 6.2), ivoryMarble);
        f2.position.set(0, 6.5, -0.5); f2.castShadow = true;
        const f3 = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.0, 4.6), sandstoneWarm);
        f3.position.set(0, 9.8, -0.8); f3.castShadow = true;
        grp.add(f1, f2, f3);

        addFrescoBand(grp, 4.55, 8.2, 7.6, 0.34);
        addFrescoBand(grp, 8.15, 7.2, 6.2, 0.30);
        addBalustrade(grp, 0, 4.7, 3.65, 7.6, 0, sandstoneLight);
        addChhajja(grp, 0, 8.25, 2.62, 7.2, 0.62, 0);
        addChhajja(grp, 0, 11.25, 1.52, 5.2, 0.56, 0);
        addKanguraParapet(grp, 4.7, 8.0, 7.4, sandstoneLight);

        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 6.4, 8), brass);
        rod.rotation.z = Math.PI / 2;
        rod.position.set(0, 6.55, 3.18);
        grp.add(rod);
        for (let i = 0; i < 4; i++) {
          const bolt = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 2.6), silkMats[i % silkMats.length]);
          bolt.position.set(-2.4 + i * 1.6, 5.25, 3.22);
          grp.add(bolt);
        }

        const door = new THREE.Mesh(new THREE.BoxGeometry(1.85, 2.55, 0.22), darkWood);
        door.position.set(0, 2.18, 3.82);
        grp.add(door);
        addHangingLantern(grp, -1.25, 2.85, 3.84, 0);
        addHangingLantern(grp, 1.25, 2.85, 3.84, 0);

        addWindow(grp, -2.0, 6.6, 2.62, 0);
        addWindow(grp, 2.0, 6.6, 2.62, 0);
        addWindow(grp, 0, 9.8, 1.52, 0, 1.0, 1.3);
        addWindow(grp, -1.8, 6.6, -3.62, Math.PI);
        addWindow(grp, 1.8, 6.6, -3.62, Math.PI);
        const canopy = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.16, 3.8), silkMats[Math.floor(rng() * silkMats.length)]);
        canopy.position.set(0, 11.45, -0.6);
        grp.add(canopy);
        addPergola(grp, 0, 11.3, -0.6, 5.4, 3.4, darkWood);
        return { grp, w: 9.0, d: 8.6, h: 13.4 };
      }
    }
  }

  // Randomized district expansion rings around Kailasa Nagari (always clear of roads, plazas & Kedarnath!)
  const plotCoords = [];
  for (const side of [-1, 1]) {
    // North-west/east cultural ring, mid outer neighborhood, south avenues
    for (const z of [-6, 42, 78, 118, 146, 174]) {
      plotCoords.push({ x: side * 78, z, rotY: side > 0 ? -Math.PI / 2 : Math.PI / 2 });
      plotCoords.push({ x: side * 98, z: z + (rng() - 0.5) * 8, rotY: side > 0 ? -Math.PI / 2 : Math.PI / 2 });
    }
    for (const z of [215, 245, 275, 305]) {
      plotCoords.push({ x: side * 34, z, rotY: side > 0 ? -Math.PI / 2 : Math.PI / 2 });
      plotCoords.push({ x: side * 86, z, rotY: side > 0 ? -Math.PI / 2 : Math.PI / 2 });
    }
  }

  // District Profile Lookup: gives EVERY neighborhood its own unmistakable architectural identity,
  // material palette, rooftop silhouette, and flower color signature!
  function getDistrictProfile(x, z) {
    if (z < 10) {
      // Sacred Temple Quarter — White Ivory Marble & Gold Sanctum Architecture
      return { types: [2, 6, 3], mats: [ivoryMarble, sandstoneLight], flowers: [1, 3], name: 'temple' };
    }
    if (z < 46) {
      // Heritage Spice Bazaar Quarter — Warm Saffron, Terracotta & Rose Merchant Halls
      return { types: [1, 9, 0], mats: [sandstoneWarm, roseStucco, ochreStucco], flowers: [2, 4, 1], name: 'bazaar' };
    }
    if (z < 92) {
      // Botanical Garden Quarter — Glass Conservatories, Villas & Observatories with lush blossoms
      return { types: [7, 5, 2], mats: [ivoryMarble, sandstoneLight, roseStucco], flowers: [0, 5, 1], name: 'garden' };
    }
    if (z < 185) {
      // Scholar's Lantern Quarter — Royal Indigo Spires, Clock Towers & Gatehouses
      return { types: [4, 8, 6], mats: [indigoPlaster, sandstoneLight, ivoryMarble], flowers: [5, 0, 3], name: 'scholar' };
    }
    // Southern Grand Horizon — Monumental Clock Towers, Havelis, Conservatories & Villas
    return { types: [8, 0, 7, 5], mats: [sandstoneWarm, ochreStucco, ivoryMarble], flowers: [0, 1, 2, 5], name: 'south' };
  }

  let placed = 0;
  for (const slot of plotCoords) {
    // Keep a wide, unobstructed majestic sightline & pilgrimage forecourt in front of Kedarnath Temple!
    if (Math.hypot(slot.x - (-118), slot.z - (-34)) < 52) continue;
    if (slot.x < -64 && slot.z < 12) continue;
    const ax = Math.abs(slot.x);
    if (ax < 18) continue;
    if (Math.abs(ax - 54) < 12) continue;
    if (Math.abs(ax - 104) < 12) continue;
    if (Math.abs(ax - 144) < 12) continue;
    if (
      Math.abs(slot.z - 22) < 12 ||
      Math.abs(slot.z - 100) < 12 ||
      Math.abs(slot.z - 168) < 12 ||
      Math.abs(slot.z - 240) < 12 ||
      Math.abs(slot.z - 320) < 12
    ) continue;
    // Keep relocated Bal Vatika parks (±124, 218) and Lotus Ponds (±79, 208) clear!
    if (ax > 108 && ax < 140 && slot.z > 202 && slot.z < 234) continue;
    if (ax > 64 && ax < 94 && slot.z > 192 && slot.z < 224) continue;

    if([...colliders,...courtyards].some(c=>slot.x+6.6>c.minX && slot.x-6.6<c.maxX &&
      slot.z+6.6>c.minZ && slot.z-6.6<c.maxZ))continue;
    if(Math.abs(slot.z-280)<18 && (ax<48||Math.abs(ax-76)<21))continue;
    const prof = getDistrictProfile(slot.x, slot.z);
    const typeIdx = prof.types[Math.floor(rng() * prof.types.length)];
    const mat = prof.mats[Math.floor(rng() * prof.mats.length)];
    const { grp, w, d, h } = makeBuilding(typeIdx, mat);
    const scaleVar = 0.88 + rng() * 0.28;
    const gy = getTerrainHeight(slot.x, slot.z);
    grp.position.set(slot.x, gy - 0.08, slot.z);
    grp.rotation.y = slot.rotY + (rng() - 0.5) * 0.14;
    grp.scale.setScalar(scaleVar);
    scene.add(grp);
    if(addCollider){
      // Walkable tiers follow the actual structural meshes. Thin trim, signs,
      // windows and rooftop finials never enlarge the building footprint.
      const parts=[];
      grp.updateMatrixWorld(true);
      const bounds=new THREE.Box3(), size=new THREE.Vector3();
      for(const node of grp.children){
        if(!node.isMesh)continue;
        const geo=node.geometry;
        if(!geo.boundingBox)geo.computeBoundingBox();
        geo.boundingBox.getSize(size).multiply(node.scale);
        if(Math.min(size.x,size.z)<1.9 || size.y<.32)continue;
        bounds.setFromObject(node);
        const center=bounds.getCenter(new THREE.Vector3());
        const col=addCollider(center.x,center.z,bounds.max.x-bounds.min.x,
          bounds.max.z-bounds.min.z,bounds.max.y,true);
        col.minY=bounds.min.y;
        if(geo.type==='BoxGeometry'){
          const ang=grp.rotation.y+node.rotation.y;
          col.footprint={x:center.x,z:center.z,c:Math.cos(ang),s:Math.sin(ang),
            halfW:size.x*scaleVar/2,halfD:size.z*scaleVar/2};
        }
        parts.push(col);
      }
      if(parts.length<2)parts.push(addCollider(slot.x,slot.z,w*scaleVar,d*scaleVar,grp.position.y+h*scaleVar,true));
      grp.cityParts=parts.sort((a,b)=>b.maxY-a.maxY);
      grp.cityCollider=parts[0];
    }
    placed++;

    const bushCount = prof.name === 'garden' ? 5 : 3;
    for (let f = 0; f < bushCount; f++) {
      const fx = slot.x + (rng() - 0.5) * 12.0;
      const fz = slot.z + (rng() - 0.5) * 12.0;
      if (Math.hypot(fx - slot.x, fz - slot.z) < 4.6) continue;
      addFlowerBushCluster(fx, fz, 0.85 + rng() * 0.55, prof.flowers);
    }
  }

  // Extra district-themed lush flowering bush clusters lining the central boulevard!
  for (const side of [-1, 1]) {
    for (let z = 6; z <= 122; z += 14) {
      if (Math.abs(z - 22) < 8 || Math.abs(z - 100) < 8) continue;
      const prof = getDistrictProfile(side * 12, z);
      addFlowerBushCluster(side * (12.2 + rng() * 2.2), z + (rng() - 0.5) * 3, 0.78 + rng() * 0.42, prof.flowers);
    }
  }

  // All-World Horizon Skyline: 6 towering monumental landmark spires on the outer ridge
  // giving every compass direction a breathtaking, unmistakable silhouette!
  const horizonSpires = [
    { x: -168, z: 128, type: 4, mat: indigoPlaster, s: 1.55 },
    { x: 168, z: 128, type: 8, mat: sandstoneWarm, s: 1.45 },
    { x: -168, z: 268, type: 2, mat: ivoryMarble, s: 1.70 },
    { x: 168, z: 268, type: 4, mat: copper, s: 1.60 },
    { x: -168, z: 42, type: 0, mat: roseStucco, s: 1.50 },
    { x: 168, z: 42, type: 3, mat: ochreStucco, s: 1.55 },
  ];
  for (const hs of horizonSpires) {
    const { grp } = makeBuilding(hs.type, hs.mat);
    const gy = getTerrainHeight(hs.x, hs.z);
    grp.position.set(hs.x, gy - 0.4, hs.z);
    grp.scale.setScalar(hs.s);
    scene.add(grp);
  }

  return { placed };
}
