import * as THREE from 'three';
import { bake } from './cityBatches.js';

/**
 * Deterministic PRNG (Mulberry32) so ruins look hand-composed every reload.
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

/**
 * Procedural weathered sandstone & moss CanvasTextures (albedo + bump).
 */
function createStoneTextures(seed, { mossy = false, dark = false, repeatX = 1, repeatY = 1 } = {}) {
  const rand = mulberry32(seed);
  const size = 256;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d');

  // Base sandstone fill
  ctx.fillStyle = dark ? '#6e5c4a' : mossy ? '#9c8669' : '#b89670';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#909090';
  bctx.fillRect(0, 0, size, size);

  // Subtle sedimentary grain & warm/cool mottling
  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rx = 4 + rand() * 20;
    const ry = 2 + rand() * 10;
    const shade = Math.floor((rand() - 0.5) * 34);
    const r = Math.min(255, Math.max(0, (dark ? 108 : mossy ? 150 : 182) + shade));
    const g = Math.min(255, Math.max(0, (dark ? 90 : mossy ? 130 : 148) + shade));
    const b = Math.min(255, Math.max(0, (dark ? 72 : mossy ? 99 : 108) + shade));
    ctx.fillStyle = `rgba(${r},${g},${b},${0.16 + rand() * 0.16})`;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, (rand() - 0.5) * 0.5, 0, Math.PI * 2);
    ctx.fill();

    const bv = Math.min(255, Math.max(0, 140 + shade * 1.4));
    bctx.fillStyle = `rgba(${bv},${bv},${bv},0.22)`;
    bctx.beginPath();
    bctx.ellipse(x, y, rx, ry, (rand() - 0.5) * 0.5, 0, Math.PI * 2);
    bctx.fill();
  }

  // Ashlar block courses with mortar seams
  const rows = 6;
  const rowH = size / rows;
  ctx.lineWidth = 3;
  bctx.lineWidth = 4;
  for (let row = 0; row < rows; row++) {
    const y = row * rowH;
    ctx.strokeStyle = dark ? 'rgba(35,28,22,0.72)' : 'rgba(62,48,35,0.58)';
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();

    bctx.strokeStyle = '#303030';
    bctx.beginPath();
    bctx.moveTo(0, y);
    bctx.lineTo(size, y);
    bctx.stroke();

    const cols = 3 + (row % 2);
    const offset = (row % 2) * (size / (cols * 2));
    for (let col = 0; col <= cols; col++) {
      const x = (col * (size / cols) + offset) % size;
      // Individual stone tint variance
      const tint = (rand() - 0.5) * 26;
      ctx.fillStyle = tint > 0 ? `rgba(235,210,175,${tint / 210})` : `rgba(55,42,30,${-tint / 180})`;
      ctx.fillRect(x, y + 2, size / cols - 2, rowH - 4);

      ctx.strokeStyle = dark ? 'rgba(32,26,20,0.68)' : 'rgba(68,52,38,0.52)';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + rowH);
      ctx.stroke();

      bctx.strokeStyle = '#2d2d2d';
      bctx.beginPath();
      bctx.moveTo(x, y);
      bctx.lineTo(x, y + rowH);
      bctx.stroke();
    }
  }

  // Deep irregular cracks
  const crackCount = mossy ? 14 : 18;
  for (let i = 0; i < crackCount; i++) {
    let cx = rand() * size;
    let cy = rand() * size;
    const steps = 4 + Math.floor(rand() * 6);
    ctx.strokeStyle = `rgba(38,29,21,${0.55 + rand() * 0.35})`;
    ctx.lineWidth = 1.2 + rand() * 1.8;
    bctx.strokeStyle = '#181818';
    bctx.lineWidth = 2 + rand() * 2;
    ctx.beginPath();
    bctx.beginPath();
    ctx.moveTo(cx, cy);
    bctx.moveTo(cx, cy);
    for (let s = 0; s < steps; s++) {
      cx += (rand() - 0.5) * 34;
      cy += (rand() - 0.3) * 30;
      ctx.lineTo(cx, cy);
      bctx.lineTo(cx, cy);
    }
    ctx.stroke();
    bctx.stroke();
  }

  // Vertical water streaks / damp staining
  for (let i = 0; i < 16; i++) {
    const sx = rand() * size;
    const sy = rand() * size * 0.35;
    const sh = 60 + rand() * 160;
    const grad = ctx.createLinearGradient(sx, sy, sx, sy + sh);
    grad.addColorStop(0, 'rgba(42,36,26,0.30)');
    grad.addColorStop(1, 'rgba(42,36,26,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(sx - (3 + rand() * 8), sy, 6 + rand() * 16, sh);
  }

  // Moss patches encroaching across seams & bases
  const mossCount = mossy ? 70 : 18;
  for (let i = 0; i < mossCount; i++) {
    const mx = rand() * size;
    const my = mossy ? rand() * size : size * (0.62 + rand() * 0.38);
    const mr = mossy ? 6 + rand() * 22 : 4 + rand() * 14;
    const g = 78 + Math.floor(rand() * 52);
    const r = 42 + Math.floor(rand() * 34);
    const b = 30 + Math.floor(rand() * 24);
    ctx.fillStyle = `rgba(${r},${g},${b},${0.32 + rand() * 0.34})`;
    ctx.beginPath();
    ctx.ellipse(mx, my, mr, mr * (0.45 + rand() * 0.45), rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();

    bctx.fillStyle = `rgba(185,185,185,0.22)`;
    bctx.beginPath();
    bctx.ellipse(mx, my, mr * 0.85, mr * 0.5, rand() * Math.PI, 0, Math.PI * 2);
    bctx.fill();
  }

  // Bottom grime band
  const grime = ctx.createLinearGradient(0, size * 0.72, 0, size);
  grime.addColorStop(0, 'rgba(34,40,26,0)');
  grime.addColorStop(1, mossy ? 'rgba(32,48,24,0.52)' : 'rgba(44,36,28,0.42)');
  ctx.fillStyle = grime;
  ctx.fillRect(0, size * 0.72, size, size * 0.28);

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(repeatX, repeatY);

  return { map, bumpMap };
}

/**
 * Procedural splintered dark weathered timber texture.
 */
function createTimberTextures(seed) {
  const rand = mulberry32(seed);
  const w = 256;
  const h = 128;

  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  const bc = document.createElement('canvas');
  bc.width = w;
  bc.height = h;
  const bctx = bc.getContext('2d');

  ctx.fillStyle = '#473425';
  ctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 95; i++) {
    const y = rand() * h;
    const tone = Math.floor((rand() - 0.5) * 32);
    ctx.strokeStyle = `rgba(${72 + tone},${52 + tone},${36 + tone},${0.45 + rand() * 0.35})`;
    ctx.lineWidth = 1 + rand() * 2.5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(w * 0.3, y + (rand() - 0.5) * 8, w * 0.7, y + (rand() - 0.5) * 8, w, y + (rand() - 0.5) * 5);
    ctx.stroke();

    const bv = Math.min(255, Math.max(0, 128 + tone * 2.5));
    bctx.strokeStyle = `rgba(${bv},${bv},${bv},0.5)`;
    bctx.lineWidth = 1 + rand() * 2;
    bctx.beginPath();
    bctx.moveTo(0, y);
    bctx.lineTo(w, y + (rand() - 0.5) * 4);
    bctx.stroke();
  }

  // Splinter cracks
  for (let i = 0; i < 16; i++) {
    const x = rand() * w;
    const y = rand() * h;
    ctx.strokeStyle = 'rgba(20,14,10,0.75)';
    ctx.lineWidth = 1 + rand() * 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 25 + rand() * 45, y + (rand() - 0.5) * 6);
    ctx.stroke();
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bc);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  return { map, bumpMap };
}

/**
 * Procedural cracked flagstone slab texture with moss seams.
 */
function createFlagstoneTextures(seed) {
  const rand = mulberry32(seed);
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const bc = document.createElement('canvas');
  bc.width = bc.height = size;
  const bctx = bc.getContext('2d');

  ctx.fillStyle = '#7b6c58';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#404040';
  bctx.fillRect(0, 0, size, size);

  const grid = 4;
  const step = size / grid;
  for (let gx = 0; gx < grid; gx++) {
    for (let gy = 0; gy < grid; gy++) {
      const shade = Math.floor((rand() - 0.5) * 32);
      ctx.fillStyle = `rgb(${156 + shade},${134 + shade},${106 + shade})`;
      ctx.fillRect(gx * step + 4, gy * step + 4, step - 8, step - 8);
      bctx.fillStyle = `rgb(${175 + shade},${175 + shade},${175 + shade})`;
      bctx.fillRect(gx * step + 4, gy * step + 4, step - 8, step - 8);

      // Crack inside tile
      if (rand() < 0.7) {
        const cx = gx * step + 8 + rand() * (step - 16);
        const cy = gy * step + 8 + rand() * (step - 16);
        ctx.strokeStyle = 'rgba(38,32,22,0.7)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - 14, cy - 8);
        ctx.lineTo(cx, cy + 4);
        ctx.lineTo(cx + 18, cy + 12);
        ctx.stroke();

        bctx.strokeStyle = '#202020';
        bctx.lineWidth = 3;
        bctx.beginPath();
        bctx.moveTo(cx - 14, cy - 8);
        bctx.lineTo(cx, cy + 4);
        bctx.lineTo(cx + 18, cy + 12);
        bctx.stroke();
      }
    }
  }

  // Moss growing in cracks
  for (let i = 0; i < 42; i++) {
    const mx = rand() * size;
    const my = Math.floor(rand() * (grid + 1)) * step + (rand() - 0.5) * 10;
    ctx.fillStyle = `rgba(54,96,42,${0.4 + rand() * 0.35})`;
    ctx.beginPath();
    ctx.ellipse(mx, my, 8 + rand() * 14, 3 + rand() * 6, (rand() - 0.5) * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(bc);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  return { map, bumpMap };
}

/**
 * Soft glowing dust mote sprite texture.
 */
function createDustSpriteTexture() {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255, 232, 168, 1.0)');
  g.addColorStop(0.35, 'rgba(255, 206, 118, 0.55)');
  g.addColorStop(1, 'rgba(255, 180, 90, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds the ancient crumbling ruined districts around the outskirts of Kailasa Nagari.
 * Export signature: buildAncientRuins(scene, addCollider, getTerrainHeight)
 * Returns: { group, update(elapsed) }
 */
export function buildAncientRuins(scene, addCollider, getTerrainHeight) {
  const rand = mulberry32(42079);
  const group = new THREE.Group();
  group.name = 'AncientRuinsDistrict';
  scene.add(group);

  // --- Shared procedural materials ---
  const stoneTex = createStoneTextures(101, { repeatX: 2, repeatY: 1 });
  const mossyTex = createStoneTextures(202, { mossy: true, repeatX: 1.5, repeatY: 1 });
  const darkStoneTex = createStoneTextures(303, { dark: true, repeatX: 1.5, repeatY: 1 });
  const timberTex = createTimberTextures(404);
  const flagTex = createFlagstoneTextures(505);

  const sandstoneMat = new THREE.MeshStandardMaterial({
    map: stoneTex.map,
    bumpMap: stoneTex.bumpMap,
    bumpScale: 0.14,
    roughness: 0.92,
    metalness: 0.04,
  });

  const mossyStoneMat = new THREE.MeshStandardMaterial({
    map: mossyTex.map,
    bumpMap: mossyTex.bumpMap,
    bumpScale: 0.16,
    roughness: 0.95,
    metalness: 0.03,
  });

  const darkStoneMat = new THREE.MeshStandardMaterial({
    map: darkStoneTex.map,
    bumpMap: darkStoneTex.bumpMap,
    bumpScale: 0.16,
    roughness: 0.96,
    metalness: 0.05,
  });

  const timberMat = new THREE.MeshStandardMaterial({ name:'timberMat',
    map: timberTex.map,
    bumpMap: timberTex.bumpMap,
    bumpScale: 0.1,
    roughness: 0.94,
    metalness: 0.02,
  });

  const flagstoneMat = new THREE.MeshStandardMaterial({
    map: flagTex.map,
    bumpMap: flagTex.bumpMap,
    bumpScale: 0.12,
    roughness: 0.92,
    metalness: 0.03,
  });

  const terracottaMat = new THREE.MeshStandardMaterial({ name:'terracottaMat',
    color: 0xa44a32,
    roughness: 0.88,
    metalness: 0.04,
  });

  const mossPatchMat = new THREE.MeshStandardMaterial({ name:'mossPatchMat',
    color: 0x3b6a2c,
    roughness: 0.96,
    metalness: 0.01,
  });

  const ivyBrightMat = new THREE.MeshStandardMaterial({ name:'ivyBrightMat',
    color: 0x2f7c3c,
    roughness: 0.82,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  const ivyDarkMat = new THREE.MeshStandardMaterial({ name:'ivyDarkMat',
    color: 0x1f5629,
    roughness: 0.86,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  const ironMat = new THREE.MeshStandardMaterial({ name:'ironMat',
    color: 0x35312f,
    roughness: 0.72,
    metalness: 0.78,
  });

  const emberMat = new THREE.MeshStandardMaterial({
    color: 0x3d1208,
    emissive: 0xff5a12,
    emissiveIntensity: 1.9,
    roughness: 0.85,
  });

  const flameOuterMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xff7b1c).multiplyScalar(1.9),
    transparent: true,
    opacity: 0.88,
  });

  const flameInnerMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xffdf6b).multiplyScalar(2.4),
    transparent: true,
    opacity: 0.95,
  });

  // Animated collections
  const braziers = [];
  const swayingVines = [];

  // --- Shared primitive geometries ---
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const shardGeo = new THREE.DodecahedronGeometry(0.32, 0);
  const slabGeo = new THREE.BoxGeometry(1, 0.16, 1);
  const mossDomeGeo = new THREE.SphereGeometry(0.55, 7, 5);
  mossDomeGeo.scale(1.3, 0.28, 1.0);
  const leafBladeGeo = new THREE.PlaneGeometry(0.42, 0.56);

  // Fluted cylinder builder (subtle carved flutes)
  function createFlutedCylinderGeo(radiusTop, radiusBottom, height, flutes = 12) {
    const radialSegs = flutes * 2;
    const geo = new THREE.CylinderGeometry(radiusTop, radiusBottom, height, radialSegs, 3);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const r = Math.hypot(vx, vz);
      if (r > 0.01) {
        const angle = Math.atan2(vz, vx);
        const flute = 1 - 0.075 * Math.pow(0.5 + 0.5 * Math.cos(angle * flutes), 2);
        pos.setX(i, vx * flute);
        pos.setZ(i, vz * flute);
      }
    }
    geo.computeVertexNormals();
    return geo;
  }

  function enableShadow(mesh, cast = true, receive = true) {
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    return mesh;
  }

  // Register a rotated/local collider safely as an axis-aligned box in world space
  function addWorldBoxCollider(cx, cz, w, d, rotY = 0, maxY = 12) {
    if (!addCollider) return;
    const cos = Math.abs(Math.cos(rotY));
    const sin = Math.abs(Math.sin(rotY));
    const worldW = w * cos + d * sin;
    const worldD = w * sin + d * cos;
    addCollider(cx, cz, worldW, worldD, maxY, false);
  }

  // --- Reusable ruin component builders ---

  function addRubblePile(parent, lx, ly, lz, radius = 2.4, count = 16, includeTerracotta = true) {
    const pile = new THREE.Group();
    pile.position.set(lx, ly, lz);
    parent.add(pile);

    for (let i = 0; i < count; i++) {
      const angle = rand() * Math.PI * 2;
      const dist = Math.sqrt(rand()) * radius;
      const bx = Math.cos(angle) * dist;
      const bz = Math.sin(angle) * dist;
      const isTerracotta = includeTerracotta && rand() < 0.24;
      const isMoss = !isTerracotta && rand() < 0.16;

      if (isMoss) {
        const m = new THREE.Mesh(mossDomeGeo, mossPatchMat);
        const s = 0.55 + rand() * 0.9;
        m.scale.set(s, s * 0.85, s * (0.7 + rand() * 0.6));
        m.position.set(bx, 0.03, bz);
        m.rotation.y = rand() * Math.PI;
        pile.add(enableShadow(m, false, true));
        continue;
      }

      const geo = isTerracotta ? slabGeo : rand() < 0.55 ? unitBox : shardGeo;
      const mat = isTerracotta ? terracottaMat : rand() < 0.45 ? mossyStoneMat : sandstoneMat;
      const mesh = new THREE.Mesh(geo, mat);

      if (isTerracotta) {
        mesh.scale.set(0.35 + rand() * 0.45, 0.6 + rand() * 0.5, 0.28 + rand() * 0.4);
        mesh.position.set(bx, 0.06 + rand() * 0.12, bz);
      } else if (geo === unitBox) {
        const sx = 0.35 + rand() * 0.85;
        const sy = 0.22 + rand() * 0.52;
        const sz = 0.3 + rand() * 0.68;
        mesh.scale.set(sx, sy, sz);
        mesh.position.set(bx, sy * 0.38 + (1 - dist / radius) * 0.18, bz);
      } else {
        const s = 0.6 + rand() * 1.15;
        mesh.scale.set(s, s * (0.6 + rand() * 0.5), s);
        mesh.position.set(bx, 0.12 + rand() * 0.18, bz);
      }
      mesh.rotation.set((rand() - 0.5) * 0.8, rand() * Math.PI * 2, (rand() - 0.5) * 0.8);
      pile.add(enableShadow(mesh, true, true));
    }
  }

  function addVineCurtain(parent, lx, ly, lz, width = 1.6, height = 2.4, rotY = 0) {
    const vineGroup = new THREE.Group();
    vineGroup.position.set(lx, ly, lz);
    vineGroup.rotation.y = rotY;
    parent.add(vineGroup);

    const strands = Math.max(3, Math.round(width * 2.4));
    for (let s = 0; s < strands; s++) {
      const sx = -width / 2 + (s / (strands - 1 || 1)) * width + (rand() - 0.5) * 0.14;
      const strandLen = height * (0.45 + rand() * 0.55);
      const leaves = Math.max(3, Math.round(strandLen * 2.2));
      for (let l = 0; l < leaves; l++) {
        const leaf = new THREE.Mesh(leafBladeGeo, l % 2 === 0 ? ivyBrightMat : ivyDarkMat);
        const drop = (l / leaves) * strandLen;
        leaf.position.set(
          sx + Math.sin(l * 1.4 + s) * 0.08,
          -drop,
          0.08 + rand() * 0.06
        );
        leaf.scale.setScalar(0.65 + rand() * 0.65);
        leaf.rotation.set(-0.2 + rand() * 0.4, (rand() - 0.5) * 0.9, (rand() - 0.5) * 0.8);
        vineGroup.add(leaf);
      }
    }
    swayingVines.push({ group: vineGroup, phase: rand() * Math.PI * 2, baseRotZ: 0 });
  }

  /**
   * Builds a jagged half-collapsed ancient stone wall with missing stepped upper corners,
   * weathered capstones, optional lean/tilt, moss, and creeping ivy.
   */
  function addJaggedWall(parent, opts) {
    const {
      x = 0,
      y = 0,
      z = 0,
      length = 7,
      height = 4.6,
      thickness = 0.85,
      rotY = 0,
      tiltZ = 0,
      tiltX = 0,
      profile = [0.95, 1.0, 0.82, 0.58, 0.35],
      mat = sandstoneMat,
      addVines = true,
      colliderOrigin = null,
    } = opts;

    const wall = new THREE.Group();
    wall.position.set(x, y, z);
    wall.rotation.set(tiltX, rotY, tiltZ);
    parent.add(wall);

    // Base plinth
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(length + 0.35, 0.52, thickness + 0.32),
      darkStoneMat
    );
    plinth.position.y = 0.26;
    wall.add(enableShadow(plinth, true, true));

    const segs = profile.length;
    const segLen = length / segs;
    for (let i = 0; i < segs; i++) {
      const hFactor = profile[i];
      if (hFactor <= 0.05) continue;
      const segH = height * hFactor;
      const segMat = rand() < 0.35 ? mossyStoneMat : mat;
      const bx = -length / 2 + segLen * (i + 0.5);

      const block = new THREE.Mesh(
        new THREE.BoxGeometry(segLen + 0.04, segH, thickness),
        segMat
      );
      block.position.set(bx, segH / 2 + 0.24, (rand() - 0.5) * 0.06);
      block.rotation.z = (rand() - 0.5) * 0.045;
      wall.add(enableShadow(block, true, true));

      // Jagged broken capstones protruding along the top edge
      const capCount = 1 + Math.floor(rand() * 2);
      for (let c = 0; c < capCount; c++) {
        const cap = new THREE.Mesh(unitBox, rand() < 0.5 ? mossyStoneMat : sandstoneMat);
        const cw = 0.45 + rand() * 0.55;
        const ch = 0.24 + rand() * 0.38;
        const cd = thickness * (0.72 + rand() * 0.34);
        cap.scale.set(cw, ch, cd);
        cap.position.set(bx + (rand() - 0.5) * (segLen * 0.55), segH + 0.22 + ch * 0.3, (rand() - 0.5) * 0.14);
        cap.rotation.set((rand() - 0.5) * 0.18, (rand() - 0.5) * 0.25, (rand() - 0.5) * 0.22);
        wall.add(enableShadow(cap, true, true));
      }

      // Moss patch hugging the fractured wall face
      if (rand() < 0.55) {
        const moss = new THREE.Mesh(mossDomeGeo, mossPatchMat);
        moss.scale.set(0.6 + rand() * 0.7, 0.55, 0.45);
        moss.position.set(bx, 0.25 + rand() * (segH * 0.5), thickness / 2 + 0.02);
        moss.rotation.x = Math.PI / 2;
        wall.add(moss);
      }

      // Draping ivy from jagged ledges
      if (addVines && hFactor >= 0.52 && rand() < 0.65) {
        const side = rand() < 0.5 ? 1 : -1;
        addVineCurtain(
          wall,
          bx,
          segH + 0.22,
          side * (thickness / 2 + 0.03),
          Math.min(1.8, segLen * 0.9),
          Math.min(segH * 0.78, 1.8 + rand() * 1.4),
          side === 1 ? 0 : Math.PI
        );
      }
    }

    if (colliderOrigin) {
      const cosR = Math.cos(colliderOrigin.rotY || 0);
      const sinR = Math.sin(colliderOrigin.rotY || 0);
      const wx = colliderOrigin.x + x * cosR + z * sinR;
      const wz = colliderOrigin.z - x * sinR + z * cosR;
      addWorldBoxCollider(wx, wz, length, thickness + 0.2, rotY + (colliderOrigin.rotY || 0), y + height);
    }

    return wall;
  }

  /**
   * Builds a fluted standing temple column (either broken stump or near-complete).
   */
  function addFlutedColumn(parent, opts) {
    const {
      x = 0,
      y = 0,
      z = 0,
      height = 4.2,
      radius = 0.52,
      broken = true,
      tiltX = 0,
      tiltZ = 0,
      colliderOrigin = null,
    } = opts;

    const col = new THREE.Group();
    col.position.set(x, y, z);
    col.rotation.set(tiltX, rand() * Math.PI * 2, tiltZ);
    parent.add(col);

    // Square carved plinth
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(radius * 2.6, 0.44, radius * 2.6),
      darkStoneMat
    );
    plinth.position.y = 0.22;
    col.add(enableShadow(plinth, true, true));

    // Torus ring base
    const baseRing = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.15, radius * 1.28, 0.24, 12),
      mossyStoneMat
    );
    baseRing.position.y = 0.52;
    col.add(enableShadow(baseRing, true, true));

    // Fluted shaft
    const shaftH = Math.max(0.8, height - 0.62);
    const shaft = new THREE.Mesh(
      createFlutedCylinderGeo(radius * 0.88, radius, shaftH, 10),
      rand() < 0.4 ? mossyStoneMat : sandstoneMat
    );
    shaft.position.y = 0.62 + shaftH / 2;
    col.add(enableShadow(shaft, true, true));

    if (broken) {
      // Jagged diagonal fracture cap
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.62, radius * 0.89, 0.42, 9),
        mossyStoneMat
      );
      cap.position.set(0.04, 0.62 + shaftH + 0.12, 0.02);
      cap.rotation.set((rand() - 0.5) * 0.55, rand() * Math.PI, (rand() - 0.5) * 0.55);
      col.add(enableShadow(cap, true, true));
    } else {
      // Abacus capital + broken necking
      const neck = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 1.22, radius * 0.9, 0.34, 12),
        sandstoneMat
      );
      neck.position.y = 0.62 + shaftH + 0.15;
      col.add(enableShadow(neck, true, true));

      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(radius * 2.45, 0.32, radius * 2.45),
        mossyStoneMat
      );
      cap.position.y = 0.62 + shaftH + 0.45;
      col.add(enableShadow(cap, true, true));
    }

    if (colliderOrigin) {
      const cosR = Math.cos(colliderOrigin.rotY || 0);
      const sinR = Math.sin(colliderOrigin.rotY || 0);
      const wx = colliderOrigin.x + x * cosR + z * sinR;
      const wz = colliderOrigin.z - x * sinR + z * cosR;
      addWorldBoxCollider(wx, wz, radius * 2.5, radius * 2.5, 0, y + height);
    }

    return col;
  }

  /**
   * Builds snapped cylindrical fluted column drums lying on their sides in rubble.
   */
  function addFallenColumnDrums(parent, x, y, z, rotY, radius = 0.5, drumCount = 2) {
    const fallen = new THREE.Group();
    fallen.position.set(x, y, z);
    fallen.rotation.y = rotY;
    parent.add(fallen);

    let cursor = 0;
    for (let i = 0; i < drumCount; i++) {
      const len = 1.15 + rand() * 0.85;
      const drum = new THREE.Mesh(
        createFlutedCylinderGeo(radius * 0.96, radius, len, 10),
        i % 2 === 0 ? sandstoneMat : mossyStoneMat
      );
      drum.rotation.z = Math.PI / 2 + (rand() - 0.5) * 0.12;
      drum.rotation.y = (rand() - 0.5) * 0.25;
      drum.position.set(cursor + len / 2, radius * 0.64, (rand() - 0.5) * 0.45);
      fallen.add(enableShadow(drum, true, true));
      cursor += len + 0.25 + rand() * 0.4;
    }
    addRubblePile(fallen, cursor * 0.45, 0, 0, 1.5, 9, false);
  }

  /**
   * Builds splintered dark weathered timber rafters hanging diagonally off broken ledges.
   */
  function addSplinteredRafters(parent, x, y, z, rotY = 0, count = 4, span = 4.2) {
    const grp = new THREE.Group();
    grp.position.set(x, y, z);
    grp.rotation.y = rotY;
    parent.add(grp);

    for (let i = 0; i < count; i++) {
      const len = span * (0.6 + rand() * 0.55);
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(0.24 + rand() * 0.1, 0.2 + rand() * 0.08, len),
        timberMat
      );
      const bx = -1.6 + i * (3.2 / Math.max(1, count - 1)) + (rand() - 0.5) * 0.28;
      beam.position.set(bx, -0.35 - rand() * 0.55, len * 0.28);
      beam.rotation.set(0.28 + rand() * 0.36, (rand() - 0.5) * 0.24, (rand() - 0.5) * 0.16);
      grp.add(enableShadow(beam, true, true));

      // Splintered hanging end shard
      const splinter = new THREE.Mesh(
        new THREE.ConeGeometry(0.11, 0.65, 5),
        timberMat
      );
      splinter.rotation.x = Math.PI / 2 + 0.38;
      splinter.position.set(bx, -0.75 - rand() * 0.45, len * 0.72);
      grp.add(splinter);
    }
  }

  /**
   * Builds a cracked ancient gateway archway with shifted keystone & sagging lintel.
   */
  function addRuinedArchway(parent, opts) {
    const {
      x = 0,
      y = 0,
      z = 0,
      width = 5.4,
      pierH = 4.6,
      pierW = 1.45,
      depth = 1.55,
      rotY = 0,
      collapsedRight = false,
      colliderOrigin = null,
    } = opts;

    const arch = new THREE.Group();
    arch.position.set(x, y, z);
    arch.rotation.y = rotY;
    parent.add(arch);

    const halfSpan = width / 2;

    // Left pier (tall, slight inward lean)
    const leftPier = new THREE.Group();
    leftPier.position.set(-halfSpan, 0, 0);
    leftPier.rotation.z = -0.025;
    arch.add(leftPier);

    const lBase = new THREE.Mesh(new THREE.BoxGeometry(pierW + 0.45, 0.6, depth + 0.42), darkStoneMat);
    lBase.position.y = 0.3;
    leftPier.add(enableShadow(lBase, true, true));
    const lShaft = new THREE.Mesh(new THREE.BoxGeometry(pierW, pierH, depth), sandstoneMat);
    lShaft.position.y = 0.55 + pierH / 2;
    leftPier.add(enableShadow(lShaft, true, true));
    const lCap = new THREE.Mesh(new THREE.BoxGeometry(pierW + 0.32, 0.42, depth + 0.28), mossyStoneMat);
    lCap.position.y = 0.55 + pierH + 0.15;
    leftPier.add(enableShadow(lCap, true, true));

    // Right pier (either full or partially collapsed)
    const rPierH = collapsedRight ? pierH * 0.62 : pierH;
    const rightPier = new THREE.Group();
    rightPier.position.set(halfSpan, 0, 0);
    rightPier.rotation.z = collapsedRight ? 0.09 : 0.035;
    arch.add(rightPier);

    const rBase = new THREE.Mesh(new THREE.BoxGeometry(pierW + 0.45, 0.6, depth + 0.42), darkStoneMat);
    rBase.position.y = 0.3;
    rightPier.add(enableShadow(rBase, true, true));
    const rShaft = new THREE.Mesh(new THREE.BoxGeometry(pierW, rPierH, depth), mossyStoneMat);
    rShaft.position.y = 0.55 + rPierH / 2;
    rightPier.add(enableShadow(rShaft, true, true));
    if (!collapsedRight) {
      const rCap = new THREE.Mesh(new THREE.BoxGeometry(pierW + 0.32, 0.42, depth + 0.28), sandstoneMat);
      rCap.position.y = 0.55 + rPierH + 0.15;
      rightPier.add(enableShadow(rCap, true, true));
    } else {
      addRubblePile(arch, halfSpan + 0.4, 0, 0.3, 2.2, 14);
    }

    // Voussoir arch blocks
    const archRadius = halfSpan - pierW * 0.25;
    const archCenterY = 0.55 + pierH - 0.15;
    const totalVoussoirs = 9;
    const maxIndex = collapsedRight ? 5 : totalVoussoirs;
    for (let i = 0; i < maxIndex; i++) {
      const t = i / (totalVoussoirs - 1);
      const angle = Math.PI - t * Math.PI;
      const isKeystone = i === Math.floor(totalVoussoirs / 2);

      const vx = Math.cos(angle) * archRadius;
      const vy = archCenterY + Math.sin(angle) * (archRadius * 0.88);
      const block = new THREE.Mesh(
        new THREE.BoxGeometry(isKeystone ? 0.92 : 0.78, isKeystone ? 1.18 : 0.86, depth * 0.94),
        isKeystone ? darkStoneMat : i % 2 === 0 ? sandstoneMat : mossyStoneMat
      );
      block.position.set(
        vx,
        isKeystone ? vy - 0.36 : vy, // Dramatically dropped/shifted keystone
        isKeystone ? 0.12 : (rand() - 0.5) * 0.08
      );
      block.rotation.z = angle - Math.PI / 2 + (isKeystone ? 0.19 : (rand() - 0.5) * 0.08);
      arch.add(enableShadow(block, true, true));
    }

    // Sagging cracked stone lintel beam on top
    if (!collapsedRight) {
      const leftLintel = new THREE.Mesh(
        new THREE.BoxGeometry(width * 0.52, 0.62, depth + 0.12),
        sandstoneMat
      );
      leftLintel.position.set(-width * 0.26, archCenterY + archRadius * 0.92, 0);
      leftLintel.rotation.z = -0.075;
      arch.add(enableShadow(leftLintel, true, true));

      const rightLintel = new THREE.Mesh(
        new THREE.BoxGeometry(width * 0.44, 0.58, depth + 0.08),
        mossyStoneMat
      );
      rightLintel.position.set(width * 0.26, archCenterY + archRadius * 0.88, 0.04);
      rightLintel.rotation.z = 0.095;
      arch.add(enableShadow(rightLintel, true, true));

      // Draping ivy over sagging keystone
      addVineCurtain(arch, -0.4, archCenterY + archRadius * 0.96, depth / 2 + 0.06, 2.2, 2.6, 0);
      addVineCurtain(arch, halfSpan * 0.72, archCenterY + 0.6, -depth / 2 - 0.06, 1.5, 2.3, Math.PI);
    } else {
      addVineCurtain(arch, -halfSpan * 0.65, archCenterY + archRadius * 0.65, depth / 2 + 0.06, 1.8, 2.8, 0);
    }

    // Colliders ONLY on the solid piers so the archway opening stays fully walkable!
    if (colliderOrigin) {
      const cosR = Math.cos(colliderOrigin.rotY || 0);
      const sinR = Math.sin(colliderOrigin.rotY || 0);
      const totalRot = rotY + (colliderOrigin.rotY || 0);
      const lpLocalX = x - halfSpan * Math.cos(rotY);
      const lpLocalZ = z + halfSpan * Math.sin(rotY);
      addWorldBoxCollider(
        colliderOrigin.x + lpLocalX * cosR + lpLocalZ * sinR,
        colliderOrigin.z - lpLocalX * sinR + lpLocalZ * cosR,
        pierW + 0.2,
        depth + 0.2,
        totalRot,
        y + pierH + 1
      );
      const rpLocalX = x + halfSpan * Math.cos(rotY);
      const rpLocalZ = z - halfSpan * Math.sin(rotY);
      addWorldBoxCollider(
        colliderOrigin.x + rpLocalX * cosR + rpLocalZ * sinR,
        colliderOrigin.z - rpLocalX * sinR + rpLocalZ * cosR,
        pierW + 0.2,
        depth + 0.2,
        totalRot,
        y + rPierH + 1
      );
    }

    return arch;
  }

  /**
   * Builds shattered cracked flagstones on the ground inside ruin courtyards (walkable).
   */
  function addBrokenFloorSlabs(parent, cx, cz, count = 8, spreadX = 8, spreadZ = 8) {
    for (let i = 0; i < count; i++) {
      const w = 1.9 + rand() * 2.2;
      const d = 1.8 + rand() * 2.0;
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(w, 0.24, d),
        i % 3 === 0 ? mossyStoneMat : flagstoneMat
      );
      slab.position.set(
        cx + (rand() - 0.5) * spreadX,
        0.04 + rand() * 0.08,
        cz + (rand() - 0.5) * spreadZ
      );
      slab.rotation.set((rand() - 0.5) * 0.08, rand() * Math.PI, (rand() - 0.5) * 0.08);
      parent.add(enableShadow(slab, false, true));
    }
  }

  /**
   * Builds a weathered iron tripod brazier with glowing embers, flickering flames & warm light.
   */
  function addIronBrazier(parent, lx, ly, lz, withLight = true) {
    const bGroup = new THREE.Group();
    bGroup.position.set(lx, ly, lz);
    parent.add(bGroup);

    // Base ring
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.58, 0.22, 8), darkStoneMat);
    base.position.y = 0.11;
    bGroup.add(enableShadow(base, true, true));

    // Three wrought-iron tripod legs
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 1.15, 6), ironMat);
      leg.position.set(Math.cos(a) * 0.26, 0.62, Math.sin(a) * 0.26);
      leg.rotation.set(Math.sin(a) * 0.16, 0, -Math.cos(a) * 0.16);
      bGroup.add(enableShadow(leg, true, true));
    }

    // Iron bowl
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.34, 0.38, 10), ironMat);
    bowl.position.y = 1.16;
    bGroup.add(enableShadow(bowl, true, true));

    // Glowing coal bed
    const embers = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), emberMat);
    embers.scale.set(1, 0.36, 1);
    embers.position.y = 1.3;
    bGroup.add(embers);

    // Layered flickering flames
    const outerFlame = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.92, 7), flameOuterMat);
    outerFlame.position.y = 1.68;
    bGroup.add(outerFlame);

    const innerFlame = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.62, 6), flameInnerMat);
    innerFlame.position.y = 1.56;
    bGroup.add(innerFlame);

    let light = null;
    if (withLight) {
      light = new THREE.PointLight(0xff8e36, 6.2, 22, 1.6);
      light.position.set(0, 2.05, 0);
      bGroup.add(light);
    }

    braziers.push({
      outerFlame,
      innerFlame,
      embers,
      light,
      phase: rand() * Math.PI * 2,
      baseIntensity: light ? light.intensity : 0,
    });
  }

  // =========================================================================
  // SITE 1: Ruined East Sanctum Courtyard  (x = 122, z = 62)
  // =========================================================================
  {
    const sx = 122;
    const sz = 62;
    const gy = getTerrainHeight(sx, sz);
    const site = new THREE.Group();
    site.name = 'RuinedEastSanctum';
    site.position.set(sx, gy, sz);
    group.add(site);
    const origin = { x: sx, z: sz, rotY: 0 };

    // Shattered flagstone courtyard
    addBrokenFloorSlabs(site, 0, 0, 14, 15, 13);

    // Half-collapsed back (east) sanctum wall with missing upper corner
    addJaggedWall(site, {
      x: 7.4,
      z: 0,
      length: 12.6,
      height: 5.8,
      thickness: 0.95,
      rotY: Math.PI / 2,
      tiltX: 0.04,
      profile: [0.38, 0.72, 1.0, 0.95, 0.84, 0.45],
      colliderOrigin: origin,
    });

    // Cracked north side wall leaning outward
    addJaggedWall(site, {
      x: 1.5,
      z: -6.2,
      length: 11.4,
      height: 4.9,
      thickness: 0.88,
      tiltZ: -0.055,
      profile: [0.55, 0.92, 0.98, 0.76, 0.42],
      colliderOrigin: origin,
    });

    // Short broken south wall stub (wide breach for exploring)
    addJaggedWall(site, {
      x: 4.2,
      z: 6.1,
      length: 6.2,
      height: 4.3,
      thickness: 0.86,
      profile: [0.42, 0.78, 0.95],
      colliderOrigin: origin,
    });

    // Splintered dark timber rafters hanging off the broken back sanctum wall
    addSplinteredRafters(site, 6.2, 4.9, -1.8, -Math.PI / 2, 4, 4.8);

    // Ruined west courtyard gateway archway
    addRuinedArchway(site, {
      x: -7.5,
      z: 0,
      width: 5.8,
      pierH: 4.8,
      rotY: Math.PI / 2,
      colliderOrigin: origin,
    });

    // Fluted colonnade stumps + fallen drums flanking the courtyard
    addFlutedColumn(site, { x: -3.2, z: -4.2, height: 4.6, radius: 0.54, broken: false, colliderOrigin: origin });
    addFlutedColumn(site, { x: 1.6, z: -4.2, height: 2.9, radius: 0.54, broken: true, tiltZ: 0.05, colliderOrigin: origin });
    addFlutedColumn(site, { x: -3.2, z: 4.2, height: 2.4, radius: 0.54, broken: true, tiltX: -0.06, colliderOrigin: origin });
    addFallenColumnDrums(site, -1.2, 0, 3.6, 0.55, 0.52, 2);
    addFallenColumnDrums(site, -3.5, 0, 6.6, -0.4, 0.48, 2);

    // Central cracked sandstone altar pedestal
    const altarBase = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.58, 2.2), darkStoneMat);
    altarBase.position.set(3.2, 0.29, 0);
    site.add(enableShadow(altarBase, true, true));
    const altarTop = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.72, 1.75), mossyStoneMat);
    altarTop.position.set(3.25, 0.9, 0.04);
    altarTop.rotation.y = 0.08;
    site.add(enableShadow(altarTop, true, true));
    addWorldBoxCollider(sx + 3.2, sz, 2.6, 2.2, 0, 1.6);

    // Heavy rubble piles at collapsed corners
    addRubblePile(site, -4.4, 0, -5.8, 2.6, 18);
    addRubblePile(site, 6.2, 0, 4.8, 2.8, 18);
    addRubblePile(site, 0.8, 0, 6.4, 2.2, 14);

    // Flickering iron braziers
    addIronBrazier(site, -5.4, 0, -2.6, true);
    addIronBrazier(site, 4.2, 0, 2.4, true);
  }

  // =========================================================================
  // SITE 2: Ruined West Watchtower Outpost  (x = -126, z = 82)
  // =========================================================================
  {
    const sx = -126;
    const sz = 82;
    const gy = getTerrainHeight(sx, sz);
    const site = new THREE.Group();
    site.name = 'RuinedWestWatchtower';
    site.position.set(sx, gy, sz);
    group.add(site);
    const origin = { x: sx, z: sz, rotY: 0 };

    // Broken octagonal stone bastion (sheared open on the east side so player can step in)
    const sides = 7;
    const towerR = 4.6;
    for (let i = 0; i < sides; i++) {
      // Skip side 0 (facing east) as a dramatic collapsed breach
      if (i === 0) continue;
      const angle = (i / sides) * Math.PI * 2;
      const segLen = 4.2;
      const hProfile =
        i === 3 || i === 4
          ? [0.95, 1.0, 0.88]
          : i === 2 || i === 5
            ? [0.75, 0.86, 0.52]
            : [0.35, 0.62, 0.42];
      addJaggedWall(site, {
        x: Math.cos(angle) * towerR,
        z: Math.sin(angle) * towerR,
        length: segLen,
        height: 6.4,
        thickness: 0.92,
        rotY: -angle + Math.PI / 2,
        tiltZ: (rand() - 0.5) * 0.04,
        profile: hProfile,
        mat: i % 2 === 0 ? mossyStoneMat : sandstoneMat,
        colliderOrigin: origin,
      });
    }

    // Hollow floor rubble + shattered flagstones inside tower
    addBrokenFloorSlabs(site, 0, 0, 9, 6.8, 6.8);

    // Timber floor joists jutting diagonally out of the hollow watchtower
    addSplinteredRafters(site, -1.8, 3.8, -0.5, Math.PI / 2 + 0.15, 4, 4.4);
    addSplinteredRafters(site, 0.2, 5.1, -2.5, 0.18, 3, 3.6);

    // Curtain wall extending south with jagged breach
    addJaggedWall(site, {
      x: 1.5,
      z: 8.6,
      length: 7.4,
      height: 4.1,
      thickness: 0.82,
      rotY: 0.22,
      profile: [0.92, 0.8, 0.55, 0.28],
      colliderOrigin: origin,
    });

    // Collapsed entrance fluted columns + fallen drums on the east approach
    addFlutedColumn(site, { x: 5.8, z: -2.6, height: 3.1, radius: 0.48, broken: true, colliderOrigin: origin });
    addFallenColumnDrums(site, 6.2, 0, 2.2, 0.35, 0.46, 2);

    // Heavy rubble piles around breach
    addRubblePile(site, 4.4, 0, 0.6, 2.5, 18);
    addRubblePile(site, -4.8, 0, 3.8, 2.6, 15);
    addRubblePile(site, 3.4, 0, -5.2, 2.1, 12);

    // Warm flickering braziers
    addIronBrazier(site, 3.4, 0, -2.0, true);
    addIronBrazier(site, -1.6, 0, 1.8, false);
  }

  // =========================================================================
  // SITE 3: Crumbling South-West Archway & Fallen Colonnade  (x = -124, z = 192)
  // =========================================================================
  {
    const sx = -124;
    const sz = 192;
    const gy = getTerrainHeight(sx, sz);
    const site = new THREE.Group();
    site.name = 'CrumblingSouthWestArchway';
    site.position.set(sx, gy, sz);
    group.add(site);
    const origin = { x: sx, z: sz, rotY: 0 };

    // Grand cracked gateway archway facing north/south
    addRuinedArchway(site, {
      x: 0,
      z: 0,
      width: 6.4,
      pierH: 5.2,
      pierW: 1.55,
      depth: 1.7,
      rotY: 0.14,
      colliderOrigin: origin,
    });

    // Fluted colonnade extending westward: alternating standing stumps & fallen drums
    addFlutedColumn(site, { x: -6.4, z: -0.4, height: 4.8, radius: 0.56, broken: false, colliderOrigin: origin });
    addFlutedColumn(site, { x: -10.8, z: -0.9, height: 2.8, radius: 0.56, broken: true, tiltZ: 0.06, colliderOrigin: origin });
    addFallenColumnDrums(site, -14.2, 0, 0.8, -0.35, 0.54, 3);

    // Companion east column stump + fallen drum
    addFlutedColumn(site, { x: 6.2, z: 0.6, height: 3.3, radius: 0.55, broken: true, tiltX: 0.05, colliderOrigin: origin });
    addFallenColumnDrums(site, 7.6, 0, 3.2, 0.9, 0.5, 2);

    // Low crumbling parapet stub
    addJaggedWall(site, {
      x: -8.6,
      z: 4.4,
      length: 5.8,
      height: 2.9,
      thickness: 0.78,
      rotY: 0.1,
      profile: [0.88, 0.62, 0.36],
      colliderOrigin: origin,
    });

    addBrokenFloorSlabs(site, -2, 1.5, 11, 14, 7.5);
    addRubblePile(site, -4.4, 0, 2.6, 2.2, 14);
    addRubblePile(site, 4.6, 0, -2.0, 2.3, 14);
    addIronBrazier(site, 2.2, 0, -3.2, true);
  }

  // =========================================================================
  // SITE 4: Crumbling South-East Archway & Fallen Colonnade  (x = 124, z = 192)
  // =========================================================================
  {
    const sx = 124;
    const sz = 192;
    const gy = getTerrainHeight(sx, sz);
    const site = new THREE.Group();
    site.name = 'CrumblingSouthEastColonnade';
    site.position.set(sx, gy, sz);
    group.add(site);
    const origin = { x: sx, z: sz, rotY: 0 };

    // Partially collapsed companion archway
    addRuinedArchway(site, {
      x: -2.0,
      z: -1.2,
      width: 5.8,
      pierH: 4.7,
      pierW: 1.48,
      depth: 1.6,
      rotY: -0.22,
      collapsedRight: true,
      colliderOrigin: origin,
    });

    // Curving staggered row of ancient fluted columns
    addFlutedColumn(site, { x: 5.2, z: -2.4, height: 4.5, radius: 0.54, broken: false, colliderOrigin: origin });
    addFlutedColumn(site, { x: 9.4, z: -0.8, height: 2.5, radius: 0.54, broken: true, tiltZ: -0.07, colliderOrigin: origin });
    addFallenColumnDrums(site, 8.2, 0, 2.8, -0.75, 0.52, 2);
    addFallenColumnDrums(site, -6.4, 0, 3.6, 0.4, 0.5, 2);

    // Crumbling rear shrine wall with hanging rafters
    addJaggedWall(site, {
      x: 5.6,
      z: 5.2,
      length: 8.6,
      height: 4.6,
      thickness: 0.86,
      rotY: -0.18,
      tiltX: -0.04,
      profile: [0.35, 0.72, 0.96, 0.82, 0.48],
      colliderOrigin: origin,
    });
    addSplinteredRafters(site, 5.4, 3.9, 4.4, Math.PI - 0.18, 3, 3.8);

    addBrokenFloorSlabs(site, 2.4, 1.4, 10, 13, 8.5);
    addRubblePile(site, 2.8, 0, -3.2, 2.4, 15);
    addRubblePile(site, -6.6, 0, -2.8, 2.2, 13);
    addIronBrazier(site, -4.6, 0, 2.2, true);
  }

  // =========================================================================
  // Drifting golden dust motes spanning all 4 ruined districts
  // =========================================================================
  const siteCenters = [
    { x: 122, z: 62, r: 12 },
    { x: -126, z: 82, r: 11 },
    { x: -124, z: 192, r: 13 },
    { x: 124, z: 192, r: 12 },
  ];

  const motesPerSite = 55;
  const totalMotes = siteCenters.length * motesPerSite;
  const motePositions = new Float32Array(totalMotes * 3);
  const moteBase = new Float32Array(totalMotes * 3);
  const motePhase = new Float32Array(totalMotes);

  let idx = 0;
  for (const c of siteCenters) {
    const baseY = getTerrainHeight(c.x, c.z);
    for (let i = 0; i < motesPerSite; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = Math.sqrt(rand()) * c.r;
      const px = c.x + Math.cos(ang) * dist;
      const pz = c.z + Math.sin(ang) * dist;
      const py = baseY + 0.6 + rand() * 5.8;

      motePositions[idx * 3] = moteBase[idx * 3] = px;
      motePositions[idx * 3 + 1] = moteBase[idx * 3 + 1] = py;
      motePositions[idx * 3 + 2] = moteBase[idx * 3 + 2] = pz;
      motePhase[idx] = rand() * Math.PI * 2;
      idx++;
    }
  }

  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    map: createDustSpriteTexture(),
    color: 0xffd98a,
    size: 0.42,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dustPoints = new THREE.Points(moteGeo, moteMat);
  dustPoints.name = 'RuinsGoldenDustMotes';
  group.add(dustPoints);

  // =========================================================================
  // Update loop for atmospheric motion
  // =========================================================================
  function update(elapsed) {
    // 1. Drifting golden dust motes
    const posAttr = moteGeo.attributes.position;
    const arr = posAttr.array;
    for (let i = 0; i < totalMotes; i++) {
      const p = motePhase[i];
      arr[i * 3] = moteBase[i * 3] + Math.sin(elapsed * 0.42 + p) * 0.85;
      arr[i * 3 + 1] = moteBase[i * 3 + 1] + Math.sin(elapsed * 0.68 + p * 1.7) * 0.52;
      arr[i * 3 + 2] = moteBase[i * 3 + 2] + Math.cos(elapsed * 0.36 + p * 1.3) * 0.85;
    }
    posAttr.needsUpdate = true;

    // 2. Flickering weathered iron braziers
    for (const b of braziers) {
      const p = b.phase;
      const flick =
        0.86 +
        0.14 * Math.sin(elapsed * 9.5 + p) +
        0.09 * Math.cos(elapsed * 16.3 + p * 2.1);
      b.outerFlame.scale.set(0.92 + 0.1 * flick, 0.82 + 0.28 * flick, 0.92 + 0.1 * flick);
      b.outerFlame.rotation.z = Math.sin(elapsed * 7.2 + p) * 0.12;
      b.innerFlame.scale.set(0.9 + 0.12 * flick, 0.86 + 0.24 * flick, 0.9 + 0.12 * flick);
      b.innerFlame.rotation.x = Math.cos(elapsed * 8.4 + p) * 0.1;
      if (b.light) {
        b.light.intensity = b.baseIntensity * flick;
      }
    }

    // 3. Subtle breeze sway on hanging ivy curtains
    for (const v of swayingVines) {
      v.group.rotation.z = v.baseRotZ + Math.sin(elapsed * 1.15 + v.phase) * 0.035;
    }
  }

  const moving=new Set([...swayingVines.map(v=>v.group),
    ...braziers.flatMap(b=>[b.outerFlame,b.innerFlame])]);
  group.updateMatrixWorld(true);
  for(const site of group.children)if(site.isGroup)bake(site,true,false,moving);
  return { group, update };
}
