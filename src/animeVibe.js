import * as THREE from 'three';

/**
 * Deterministic PRNG for consistent cloud placement & petal seeding.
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
 * Paints a lush Makoto Shinkai / ufotable-style cumulus cloud billboard texture
 * with bright sunlit ivory crowns and soft lavender-blue undersides.
 */
function createAnimeCloudTexture(variant = 0) {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  const rand = mulberry32(variant === 0 ? 4109 : 8821);

  // Soft billowing puffs arranged into a theatrical cumulus silhouette
  const puffs = variant === 0
    ? [
        { x: 0.22, y: 0.66, r: 0.14 },
        { x: 0.34, y: 0.56, r: 0.18 },
        { x: 0.48, y: 0.44, r: 0.23 },
        { x: 0.59, y: 0.52, r: 0.19 },
        { x: 0.72, y: 0.60, r: 0.16 },
        { x: 0.82, y: 0.69, r: 0.11 },
        { x: 0.14, y: 0.72, r: 0.09 },
      ]
    : [
        { x: 0.18, y: 0.68, r: 0.12 },
        { x: 0.31, y: 0.60, r: 0.16 },
        { x: 0.44, y: 0.52, r: 0.19 },
        { x: 0.56, y: 0.46, r: 0.20 },
        { x: 0.69, y: 0.56, r: 0.17 },
        { x: 0.81, y: 0.67, r: 0.12 },
      ];

  // 1) Draw lavender-blue shadowed underside body
  for (const p of puffs) {
    const cx = p.x * w;
    const cy = (p.y + 0.05) * h;
    const rad = p.r * w * 0.62;
    const g = ctx.createRadialGradient(cx, cy, rad * 0.15, cx, cy, rad);
    g.addColorStop(0.0, 'rgba(138, 160, 214, 0.86)');
    g.addColorStop(0.62, 'rgba(154, 172, 220, 0.64)');
    g.addColorStop(1.0, 'rgba(154, 172, 220, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2) Draw mid-tone warm cream-periwinkle transition
  for (const p of puffs) {
    const cx = (p.x + (rand() - 0.5) * 0.02) * w;
    const cy = (p.y - 0.01) * h;
    const rad = p.r * w * 0.57;
    const g = ctx.createRadialGradient(cx, cy - rad * 0.15, rad * 0.1, cx, cy, rad);
    g.addColorStop(0.0, 'rgba(255, 246, 232, 0.94)');
    g.addColorStop(0.55, 'rgba(232, 230, 244, 0.72)');
    g.addColorStop(1.0, 'rgba(202, 210, 238, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3) Draw bright sunlit ivory-gold crown highlights
  for (const p of puffs) {
    const cx = (p.x + 0.015) * w;
    const cy = (p.y - 0.065) * h;
    const rad = p.r * w * 0.44;
    const g = ctx.createRadialGradient(cx, cy, rad * 0.05, cx, cy, rad);
    g.addColorStop(0.0, 'rgba(255, 253, 244, 0.98)');
    g.addColorStop(0.55, 'rgba(255, 247, 226, 0.74)');
    g.addColorStop(1.0, 'rgba(255, 240, 214, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4) Softly flatten the very bottom edge like a classic anime horizon cloud base
  ctx.globalCompositeOperation = 'destination-in';
  const mask = ctx.createLinearGradient(0, h * 0.08, 0, h * 0.88);
  mask.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  mask.addColorStop(0.76, 'rgba(255,255,255,0.92)');
  mask.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Paints a soft, streaky additive sunbeam shaft texture (zero custom GLSL required).
 */
function createGodRayTexture() {
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  // Base smooth radial/vertical glow
  for (let i = 0; i < 5; i++) {
    const xCenter = w * (0.3 + i * 0.1);
    const width = w * (0.14 + (i % 2) * 0.08);
    const grad = ctx.createLinearGradient(xCenter - width, 0, xCenter + width, 0);
    grad.addColorStop(0.0, 'rgba(255, 228, 168, 0.0)');
    grad.addColorStop(0.5, i === 2 ? 'rgba(255, 240, 198, 0.85)' : 'rgba(255, 224, 152, 0.42)');
    grad.addColorStop(1.0, 'rgba(255, 228, 168, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(xCenter - width, 0, width * 2, h);
  }

  // Smooth fade at top & bottom ends
  ctx.globalCompositeOperation = 'destination-in';
  const vMask = ctx.createLinearGradient(0, 0, 0, h);
  vMask.addColorStop(0.0, 'rgba(255,255,255,0.0)');
  vMask.addColorStop(0.22, 'rgba(255,255,255,0.92)');
  vMask.addColorStop(0.68, 'rgba(255,255,255,0.45)');
  vMask.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = vMask;
  ctx.fillRect(0, 0, w, h);

  // Soft outer horizontal taper so cylinder edges never appear
  const hMask = ctx.createLinearGradient(0, 0, w, 0);
  hMask.addColorStop(0.0, 'rgba(255,255,255,0.0)');
  hMask.addColorStop(0.18, 'rgba(255,255,255,1.0)');
  hMask.addColorStop(0.82, 'rgba(255,255,255,1.0)');
  hMask.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = hMask;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Lightweight slightly-cupped blossom petal geometry (4 triangles, 6 verts).
 */
function createPetalGeometry() {
  const positions = new Float32Array([
    // Left half
     0.00,  0.00, -0.09,
    -0.06,  0.015, 0.00,
     0.00,  0.008, 0.09,
    // Right half
     0.00,  0.00, -0.09,
     0.00,  0.008, 0.09,
     0.06,  0.015, 0.00,
    // Soft flared tip notch left
    -0.06,  0.015, 0.00,
    -0.032, 0.025, 0.085,
     0.00,  0.008, 0.09,
    // Soft flared tip notch right
     0.06,  0.015, 0.00,
     0.00,  0.008, 0.09,
     0.032, 0.025, 0.085,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the Kailasa Nagari theatrical anime atmosphere (Makoto Shinkai / ufotable vibe):
 *  1. High sunlit cumulus cloud ring (y = 140..195m)
 *  2. Subtle slanted golden god-ray sunbeams across Rajpath Boulevard & Sacred Lotus Kund
 *  3. Instanced wind-swept blossom petals (~120) drifting in a rolling box around playerPos
 *
 * WebGL1/2 & SwiftShader safe: uses MeshBasicMaterial + painted CanvasTextures (no custom GLSL).
 */
export function buildAnimeAtmosphere(scene, getTerrainHeight) {
  const rand = mulberry32(20261225);
  const group = new THREE.Group();
  group.name = 'animeAtmosphere';

  const safeGroundY = (x, z) => {
    if (typeof getTerrainHeight === 'function') {
      const y = getTerrainHeight(x, z);
      return Number.isFinite(y) ? y : 0;
    }
    return 0;
  };

  // =========================================================================
  // 1. SUNLIT ANIME CUMULUS CLOUD RING (y = 140..195m)
  // =========================================================================
  const cloudRing = new THREE.Group();
  cloudRing.name = 'animeCloudRing';
  // Center the ring slightly down Rajpath so clouds frame the whole city nicely
  cloudRing.position.set(0, 0, 80);

  const cloudTexA = createAnimeCloudTexture(0);
  const cloudTexB = createAnimeCloudTexture(1);
  const cloudMatA = new THREE.MeshBasicMaterial({
    map: cloudTexA,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    fog: false,
    side: THREE.DoubleSide,
  });
  const cloudMatB = new THREE.MeshBasicMaterial({
    map: cloudTexB,
    transparent: true,
    opacity: 0.84,
    depthWrite: false,
    fog: false,
    side: THREE.DoubleSide,
  });

  const cloudPlaneGeo = new THREE.PlaneGeometry(1, 0.5);
  const cloudData = [];
  const cloudCount = 20;

  for (let i = 0; i < cloudCount; i++) {
    const isOuter = i % 2 === 1;
    const angle = (i / cloudCount) * Math.PI * 2 + (rand() - 0.5) * 0.14;
    const radius = isOuter ? 305 + rand() * 55 : 235 + rand() * 45;
    const y = isOuter ? 166 + rand() * 28 : 142 + rand() * 24;
    const width = isOuter ? 150 + rand() * 65 : 120 + rand() * 50;

    const mesh = new THREE.Mesh(cloudPlaneGeo, i % 2 === 0 ? cloudMatA : cloudMatB);
    mesh.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    mesh.scale.set(width, width * 0.92, 1);
    mesh.lookAt(0, y - 38, 0);
    mesh.renderOrder = -2;
    cloudRing.add(mesh);

    cloudData.push({
      mesh,
      baseY: y,
      bobPhase: rand() * Math.PI * 2,
      bobAmp: 1.2 + rand() * 1.4,
      bobSpeed: 0.16 + rand() * 0.12,
    });
  }
  group.add(cloudRing);

  // =========================================================================
  // 2. SLANTED GOLDEN GOD-RAYS / SUNBEAM SHAFTS
  // =========================================================================
  const rayGroup = new THREE.Group();
  rayGroup.name = 'animeGodRays';

  const rayTex = createGodRayTexture();
  const rayMat = new THREE.MeshBasicMaterial({
    map: rayTex,
    color: 0xffe4a8,
    transparent: true,
    opacity: 0.068,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: true,
  });

  // Tapered open shaft geometry (wider toward the ground)
  const rayGeo = new THREE.PlaneGeometry(1, 1);
  // Slant aligned with sunLight at (68, 62, 52) angling down across the avenue
  const raySpecs = [
    // Sacred Lotus Kund Plaza beams
    { x: -6,  y: 30, z: -28, w: 18, h: 72 },
    { x: 12,  y: 32, z: -20, w: 20, h: 76 },
    // Rajpath Boulevard theatrical diagonal sunbeams
    { x: -2,  y: 34, z: 32,  w: 22, h: 82 },
    { x: 8,   y: 34, z: 78,  w: 24, h: 84 },
    { x: -4,  y: 36, z: 128, w: 22, h: 86 },
    { x: 6,   y: 35, z: 182, w: 24, h: 84 },
    { x: 0,   y: 36, z: 235, w: 24, h: 86 },
  ];

  const rayPairs = [];
  for (let i = 0; i < raySpecs.length; i++) {
    const s = raySpecs[i];
    const shaft = new THREE.Group();
    shaft.position.set(s.x, s.y, s.z);
    shaft.rotation.set(0.16, 0.22, -0.46);

    const p1 = new THREE.Mesh(rayGeo, rayMat);
    p1.scale.set(s.w, s.h, 1);
    shaft.add(p1);

    const p2 = new THREE.Mesh(rayGeo, rayMat);
    p2.scale.set(s.w * 0.9, s.h, 1);
    p2.rotation.y = Math.PI * 0.5;
    shaft.add(p2);

    rayGroup.add(shaft);
    rayPairs.push({ shaft, baseX: s.x, phase: i * 1.15 });
  }
  group.add(rayGroup);

  // =========================================================================
  // 3. WIND-SWEPT FLOATING BLOSSOM PETALS (InstancedMesh, ~120 petals)
  // =========================================================================
  const PETAL_COUNT = 120;
  const BOX_HALF_XZ = 28;
  const BOX_MIN_H = 1.2;
  const BOX_MAX_H = 15.5;

  const petalGeo = createPetalGeometry();
  const petalMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.92,
    depthWrite: true,
  });

  const petalsMesh = new THREE.InstancedMesh(petalGeo, petalMat, PETAL_COUNT);
  petalsMesh.name = 'animeBlossomPetals';
  petalsMesh.frustumCulled = false;

  const palette = [
    0xff9ec2, // Sakura pink
    0xffb7d5, // Soft blossom pink
    0xff82b2, // Vibrant rose petal
    0xffb347, // Marigold saffron
    0xffcc66, // Golden marigold
    0xfff6f9, // Pure blossom white
  ];

  const defaultAnchor = { x: 0, y: 0, z: 50 };
  const petalPos = new Float32Array(PETAL_COUNT * 3);
  const petalVel = new Float32Array(PETAL_COUNT * 3);
  const petalPhase = new Float32Array(PETAL_COUNT);
  const petalScale = new Float32Array(PETAL_COUNT);
  const petalRot = new Float32Array(PETAL_COUNT * 3);
  const petalSpin = new Float32Array(PETAL_COUNT * 3);

  const colorTmp = new THREE.Color();
  const dummy = new THREE.Object3D();

  for (let i = 0; i < PETAL_COUNT; i++) {
    const i3 = i * 3;
    const x = defaultAnchor.x + (rand() * 2 - 1) * BOX_HALF_XZ;
    const z = defaultAnchor.z + (rand() * 2 - 1) * BOX_HALF_XZ;
    const gy = safeGroundY(x, z);
    const y = gy + BOX_MIN_H + rand() * (BOX_MAX_H - BOX_MIN_H);

    petalPos[i3] = x;
    petalPos[i3 + 1] = y;
    petalPos[i3 + 2] = z;

    // Gentle diagonal tailwind across the city
    petalVel[i3] = -0.9 - rand() * 0.9;
    petalVel[i3 + 1] = -0.28 - rand() * 0.34;
    petalVel[i3 + 2] = 0.55 + rand() * 0.85;

    petalPhase[i] = rand() * Math.PI * 2;
    petalScale[i] = 0.8 + rand() * 0.85;

    petalRot[i3] = rand() * Math.PI * 2;
    petalRot[i3 + 1] = rand() * Math.PI * 2;
    petalRot[i3 + 2] = rand() * Math.PI * 2;

    petalSpin[i3] = (rand() - 0.5) * 2.2;
    petalSpin[i3 + 1] = (rand() - 0.5) * 1.8;
    petalSpin[i3 + 2] = (rand() - 0.5) * 2.6;

    colorTmp.setHex(palette[Math.floor(rand() * palette.length)]);
    petalsMesh.setColorAt(i, colorTmp);

    dummy.position.set(x, y, z);
    dummy.rotation.set(petalRot[i3], petalRot[i3 + 1], petalRot[i3 + 2]);
    dummy.scale.setScalar(petalScale[i]);
    dummy.updateMatrix();
    petalsMesh.setMatrixAt(i, dummy.matrix);
  }
  petalsMesh.instanceMatrix.needsUpdate = true;
  if (petalsMesh.instanceColor) petalsMesh.instanceColor.needsUpdate = true;

  group.add(petalsMesh);
  scene.add(group);

  // =========================================================================
  // UPDATE LOOP (zero per-frame heap allocations)
  // =========================================================================
  const _dayCloudCol = new THREE.Color(0xffffff);
  const _stormCloudCol = new THREE.Color(0x090b13);
  const _boltCloudCol = new THREE.Color(0x465a8c);

  function update(dt, elapsed = 0, playerPos = null, stormAmount = 0, boltFlash = 0) {
    const safeDt = Math.min(Math.max(dt || 0, 0), 0.05);
    const storm = THREE.MathUtils.clamp(stormAmount, 0, 1);

    // 1. Slow majestic cloud ring drift (turns into brooding charcoal-black thunderheads during storm!)
    cloudRing.rotation.y = elapsed * (0.0045 + storm * 0.014);
    if (storm > 0.001) {
      cloudMatA.color.copy(_dayCloudCol).lerp(_stormCloudCol, storm);
      if (boltFlash > 0.02) {
        cloudMatA.color.lerp(_boltCloudCol, Math.min(0.85, boltFlash * 0.65 * storm));
      }
      cloudMatB.color.copy(cloudMatA.color);
    } else if (cloudMatA.color.r < 0.999) {
      cloudMatA.color.setHex(0xffffff);
      cloudMatB.color.setHex(0xffffff);
    }
    for (let i = 0; i < cloudData.length; i++) {
      const c = cloudData[i];
      c.mesh.position.y = c.baseY + Math.sin(elapsed * c.bobSpeed + c.bobPhase) * c.bobAmp;
    }

    // 2. Subtle breathing pulse on golden god-rays (fades completely out under black storm sky!)
    rayMat.opacity = (0.052 + Math.sin(elapsed * 0.42) * 0.016) * (1 - storm);
    rayGroup.visible = storm < 0.98;
    for (let i = 0; i < rayPairs.length; i++) {
      const rp = rayPairs[i];
      rp.shaft.position.x = rp.baseX + Math.sin(elapsed * 0.14 + rp.phase) * 1.4;
    }

    // 3. Wind-swept petals wrapping cleanly around playerPos (whipped by storm gale winds when storm > 0!)
    const windMult = 1 + storm * 1.65;
    const ax = playerPos && Number.isFinite(playerPos.x) ? playerPos.x : defaultAnchor.x;
    const az = playerPos && Number.isFinite(playerPos.z) ? playerPos.z : defaultAnchor.z;
    const spanXZ = BOX_HALF_XZ * 2;

    for (let i = 0; i < PETAL_COUNT; i++) {
      const i3 = i * 3;
      const ph = petalPhase[i];
      const gustX = Math.sin(elapsed * 0.72 + ph) * 0.85;
      const gustZ = Math.cos(elapsed * 0.58 + ph * 1.3) * 0.65;
      const flutterY = Math.sin(elapsed * 1.65 + ph * 2.1) * 0.24;

      let x = petalPos[i3] + (petalVel[i3] + gustX) * windMult * safeDt;
      let y = petalPos[i3 + 1] + (petalVel[i3 + 1] + flutterY) * safeDt;
      let z = petalPos[i3 + 2] + (petalVel[i3 + 2] + gustZ) * windMult * safeDt;

      // Wrap horizontally inside rolling box around anchor
      if (x - ax < -BOX_HALF_XZ) x += spanXZ;
      else if (x - ax > BOX_HALF_XZ) x -= spanXZ;

      if (z - az < -BOX_HALF_XZ) z += spanXZ;
      else if (z - az > BOX_HALF_XZ) z -= spanXZ;

      // Wrap vertically relative to local terrain height
      const gy = safeGroundY(x, z);
      const minY = gy + BOX_MIN_H;
      const maxY = gy + BOX_MAX_H;
      if (y < minY) y = maxY - (minY - y) % (BOX_MAX_H - BOX_MIN_H);
      else if (y > maxY) y = minY + (y - maxY) % (BOX_MAX_H - BOX_MIN_H);

      petalPos[i3] = x;
      petalPos[i3 + 1] = y;
      petalPos[i3 + 2] = z;

      petalRot[i3] += petalSpin[i3] * safeDt;
      petalRot[i3 + 1] += petalSpin[i3 + 1] * safeDt;
      petalRot[i3 + 2] += petalSpin[i3 + 2] * safeDt;

      dummy.position.set(x, y, z);
      dummy.rotation.set(petalRot[i3], petalRot[i3 + 1], petalRot[i3 + 2]);
      dummy.scale.setScalar(petalScale[i]);
      dummy.updateMatrix();
      petalsMesh.setMatrixAt(i, dummy.matrix);
    }
    petalsMesh.instanceMatrix.needsUpdate = true;
  }

  return { group, update };
}
