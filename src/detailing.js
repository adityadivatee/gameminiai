import * as THREE from 'three';

/**
 * Rich AAA environmental detailing across Kailasa Nagari:
 * 1. Connecting sandstone garden stepping-stone pathways linking Rajpath footpaths
 *    directly to West/East Lotus Ponds (x = ±58, z = 60) and West/East Bal Vatika
 *    Playing Parks (x = ±54, z = 138).
 * 2. Overhead festive marigold garland & glowing warm fairy-light festoons strung
 *    across Heritage Market Avenue (z = 22) and Garden Ring Road (z = 100).
 * 3. Heritage Indian street furniture (clear of road lanes & NPC lane |x| = 11.9..12.8):
 *    carved stone drinking water kiosks (Piao) with terracotta matka pots,
 *    brass-and-wood benches, terracotta planter urns with bougainvillea blooms,
 *    low stone curb bollards with subtle brass chains, and heritage directional
 *    signposts pointing to KEDARNATH, PADMA KUND, BAL VATIKA, and BAZAAR.
 * 4. Living atmospheric detail: flock of graceful stylized white doves circling
 *    high above Kailasa Temple and Kedarnath spire, plus gently drifting golden
 *    petal/firefly motes over the lotus ponds and playing parks.
 * 5. Subtle scattered marigold/lotus petals around plaza edges and temple approaches.
 *
 * Returns: { update(dt, elapsed) }
 */

function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createSignBoardTexture(text, accentHex = '#d98a2b', dir = 1) {
  const w = 512;
  const h = 112;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  // Deep heritage teak background with carved border
  ctx.fillStyle = '#3b2416';
  ctx.fillRect(0, 0, w, h);

  // Subtle wood grain lines
  ctx.fillStyle = 'rgba(255, 220, 175, 0.06)';
  for (let y = 6; y < h; y += 10) {
    ctx.fillRect(0, y, w, 2);
  }

  // Brass double border
  ctx.strokeStyle = '#f0c35a';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, w - 12, h - 12);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(14, 14, w - 28, h - 28);

  // Directional arrow glyph
  const arrowX = dir >= 0 ? w - 58 : 58;
  ctx.fillStyle = '#ffd978';
  ctx.beginPath();
  if (dir >= 0) {
    ctx.moveTo(arrowX - 18, h / 2 - 18);
    ctx.lineTo(arrowX + 18, h / 2);
    ctx.lineTo(arrowX - 18, h / 2 + 18);
  } else {
    ctx.moveTo(arrowX + 18, h / 2 - 18);
    ctx.lineTo(arrowX - 18, h / 2);
    ctx.lineTo(arrowX + 18, h / 2 + 18);
  }
  ctx.closePath();
  ctx.fill();

  // Crisp gold lettering
  ctx.fillStyle = '#fff3d1';
  ctx.font = 'bold 42px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 4;
  ctx.fillText(text, dir >= 0 ? w * 0.45 : w * 0.55, h / 2 + 2);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createSoftGlowTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255, 252, 224, 1)');
  g.addColorStop(0.32, 'rgba(255, 214, 110, 0.85)');
  g.addColorStop(0.7, 'rgba(255, 165, 58, 0.25)');
  g.addColorStop(1, 'rgba(255, 140, 20, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildWorldDetailing(scene, addCollider, getTerrainHeight) {
  const rand = mulberry32(847291);
  const dummy = new THREE.Object3D();
  const root = new THREE.Group();
  root.name = 'world_detailing';
  scene.add(root);

  const safeH = (x, z) => (typeof getTerrainHeight === 'function' ? getTerrainHeight(x, z) : 0);

  // Shared PBR materials
  const sandstoneMat = new THREE.MeshStandardMaterial({ color: 0xdfb688, roughness: 0.8, metalness: 0.05 });
  const sandstoneDarkMat = new THREE.MeshStandardMaterial({ color: 0xb6875c, roughness: 0.85, metalness: 0.07 });
  const sandstoneWarmMat = new THREE.MeshStandardMaterial({ color: 0xe8c9a1, roughness: 0.78, metalness: 0.04 });
  const basaltMat = new THREE.MeshStandardMaterial({ color: 0x4f4441, roughness: 0.86, metalness: 0.1 });
  const brassMat = new THREE.MeshStandardMaterial({ name:'brassMat', color: 0xe5b145, roughness: 0.3, metalness: 0.82 });
  const ironMat = new THREE.MeshStandardMaterial({ name:'ironMat', color: 0x2d2a2e, roughness: 0.55, metalness: 0.72 });
  const teakMat = new THREE.MeshStandardMaterial({ name:'teakMat', color: 0x6e3d21, roughness: 0.68, metalness: 0.08 });
  const terracottaMat = new THREE.MeshStandardMaterial({ name:'terracottaMat', color: 0xc25e3c, roughness: 0.78, metalness: 0.04 });
  const leafMat = new THREE.MeshStandardMaterial({ name:'leafMat', color: 0x2c6e37, roughness: 0.75, metalness: 0.02 });
  const bougainvilleaMat = new THREE.MeshStandardMaterial({ name:'bougainvilleaMat', color: 0xd62d77, roughness: 0.58, metalness: 0.02 });
  const bougainvilleaAltMat = new THREE.MeshStandardMaterial({ name:'bougainvilleaAltMat', color: 0xec5a8e, roughness: 0.56, metalness: 0.02 });
  const marigoldOrangeMat = new THREE.MeshStandardMaterial({ name:'marigoldOrangeMat', color: 0xff7b14, roughness: 0.62, metalness: 0.02 });
  const marigoldGoldMat = new THREE.MeshStandardMaterial({ name:'marigoldGoldMat', color: 0xffc629, roughness: 0.58, metalness: 0.02 });
  const lotusPinkMat = new THREE.MeshStandardMaterial({ name:'lotusPinkMat', color: 0xf48fb1, roughness: 0.55, side: THREE.DoubleSide });
  const fairyBulbMat = new THREE.MeshStandardMaterial({
    color: 0xffe4a0,
    emissive: new THREE.Color(0xffbe4d),
    emissiveIntensity: 1.75,
    roughness: 0.25,
  });
  const cableMat = new THREE.MeshStandardMaterial({ color: 0x262123, roughness: 0.72, metalness: 0.2 });

  // =========================================================================
  // 1. CONNECTING SANDSTONE GARDEN STEPPING-STONE PATHWAYS (InstancedMesh)
  // =========================================================================
  const stoneTransforms = [];
  const edgeTransforms = [];
  const pebbleTransforms = [];

  function pushStone(arr, x, y, z, sx, sy, sz, rotY = 0) {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    arr.push(dummy.matrix.clone());
  }

  function addSteppingPath(points, halfWidth = 1.45, spacing = 1.28) {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)));
    const len = curve.getLength();
    const count = Math.max(2, Math.floor(len / spacing));
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const p = curve.getPointAt(t);
      const tan = curve.getTangentAt(t);
      const angle = Math.atan2(tan.x, tan.z);
      const nx = -tan.z;
      const nz = tan.x;
      const gy = safeH(p.x, p.z);

      // Pair of slightly offset carved sandstone flagstones across width
      const jitter = (rand() - 0.5) * 0.14;
      const sideOffset = (i % 2 === 0 ? 1 : -1) * 0.18;
      pushStone(
        stoneTransforms,
        p.x + nx * (sideOffset + jitter),
        gy + 0.045,
        p.z + nz * (sideOffset + jitter),
        1.05 + (rand() - 0.5) * 0.22,
        0.09,
        0.88 + (rand() - 0.5) * 0.18,
        angle + (rand() - 0.5) * 0.18
      );
      // Secondary companion slab for generous garden walk width
      pushStone(
        stoneTransforms,
        p.x - nx * (0.72 + (rand() - 0.5) * 0.12),
        gy + 0.04,
        p.z - nz * (0.72 + (rand() - 0.5) * 0.12),
        0.62 + (rand() - 0.5) * 0.14,
        0.08,
        0.58 + (rand() - 0.5) * 0.14,
        angle + (rand() - 0.5) * 0.26
      );

      // Low carved edge curbing markers along outer trail border
      if (i % 2 === 0) {
        for (const s of [-1, 1]) {
          pushStone(
            edgeTransforms,
            p.x + nx * s * halfWidth,
            gy + 0.055,
            p.z + nz * s * halfWidth,
            0.22,
            0.11,
            0.68,
            angle
          );
        }
      }

      // Accent cobbles tucked between slabs
      if (rand() > 0.35) {
        const po = (rand() - 0.5) * halfWidth * 1.4;
        pushStone(
          pebbleTransforms,
          p.x + nx * po,
          gy + 0.032,
          p.z + nz * po,
          0.18 + rand() * 0.14,
          0.05,
          0.16 + rand() * 0.12,
          rand() * Math.PI
        );
      }
    }
  }

  for (const side of [-1, 1]) {
    // 1a. Rajpath footpaths -> West/East Lotus Ponds (x = ±58, z = 60, parikrama rim ~47.8)
    // Passes cleanly right through the chhatri arches at (±40, 60)
    addSteppingPath([
      [side * 13.0, 60.0],
      [side * 22.0, 60.15],
      [side * 31.0, 59.85],
      [side * 40.0, 60.0],
      [side * 47.4, 60.0],
    ], 1.55, 1.24);

    // 1b. Road-free green garden path between Rajpath footpath and inner avenue footpath (stops cleanly before x = ±49)
    addSteppingPath([
      [side * 13.0, 138.0],
      [side * 23.0, 138.3],
      [side * 33.0, 137.7],
      [side * 42.4, 138.0],
    ], 1.45, 1.28);

    // Small flush landing aprons where trails meet the Rajpath footpath
    for (const tz of [60.0, 138.0]) {
      const gy = safeH(side * 13.0, tz);
      const apron = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 3.3), sandstoneWarmMat);
      apron.position.set(side * 13.3, gy + 0.04, tz);
      apron.receiveShadow = true;
      root.add(apron);
    }
  }

  const slabGeo = new THREE.BoxGeometry(1, 1, 1);
  const slabMesh = new THREE.InstancedMesh(slabGeo, sandstoneMat, stoneTransforms.length);
  stoneTransforms.forEach((m, i) => slabMesh.setMatrixAt(i, m));
  slabMesh.receiveShadow = true;
  slabMesh.castShadow = false;
  root.add(slabMesh);

  const edgeMesh = new THREE.InstancedMesh(slabGeo, basaltMat, edgeTransforms.length);
  edgeTransforms.forEach((m, i) => edgeMesh.setMatrixAt(i, m));
  edgeMesh.receiveShadow = true;
  root.add(edgeMesh);

  const pebbleMesh = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.5, 0.56, 1, 7),
    sandstoneDarkMat,
    pebbleTransforms.length
  );
  pebbleTransforms.forEach((m, i) => pebbleMesh.setMatrixAt(i, m));
  pebbleMesh.receiveShadow = true;
  root.add(pebbleMesh);

  // =========================================================================
  // 2. OVERHEAD MARIGOLD GARLAND & FAIRY-LIGHT FESTOONS (z = 22 & z = 100)
  // =========================================================================
  const marigoldOrangeMats = [];
  const marigoldGoldMats = [];
  const bulbMatrices = [];
  const leafMats = [];

  function addFestoonSpan(x, zCenter, halfSpanZ = 6.35, topY = 7.45, sag = 1.45) {
    // Poles stand on raised cross-avenue footpaths (y = 0.24m) so lift base flush onto sidewalk
    const gy = safeH(x, zCenter) + 0.24;
    // Slender heritage cast-iron & brass poles outside road lanes
    for (const s of [-1, 1]) {
      const pz = zCenter + s * halfSpanZ;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, topY, 8), ironMat);
      pole.position.set(x, gy + topY * 0.5, pz);
      pole.castShadow = true;
      root.add(pole);

      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.45, 8), basaltMat);
      base.position.set(x, gy + 0.225, pz);
      root.add(base);

      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.14, 8), brassMat);
      collar.position.set(x, gy + topY - 0.12, pz);
      root.add(collar);

      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), brassMat);
      finial.position.set(x, gy + topY + 0.18, pz);
      root.add(finial);
    }

    // Two slightly offset parallel catenary cables for rich overhead volume
    const pts = [];
    const segs = 22;
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const z = zCenter - halfSpanZ + u * halfSpanZ * 2;
      const dip = 4 * u * (1 - u) * sag;
      pts.push(new THREE.Vector3(x, gy + topY - 0.15 - dip, z));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const cable = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.025, 4, false), cableMat);
    root.add(cable);

    // Dense marigold blossoms + mango leaves + warm fairy bulbs along the curve
    const blossomCount = 26;
    for (let i = 1; i < blossomCount; i++) {
      const t = i / blossomCount;
      const p = curve.getPointAt(t);
      const scale = 0.125 + Math.sin(t * Math.PI) * 0.04;
      dummy.position.set(p.x, p.y - 0.08, p.z);
      dummy.rotation.set(rand() * Math.PI, rand() * Math.PI, 0);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      if (i % 2 === 0) marigoldOrangeMats.push(dummy.matrix.clone());
      else marigoldGoldMats.push(dummy.matrix.clone());

      // Delicate green leaf tuft every 3rd blossom
      if (i % 3 === 0) {
        dummy.position.set(p.x + (i % 2 === 0 ? 0.05 : -0.05), p.y - 0.2, p.z);
        dummy.rotation.set(0.25, rand() * Math.PI, (rand() - 0.5) * 0.4);
        dummy.scale.set(0.06, 0.22, 0.02);
        dummy.updateMatrix();
        leafMats.push(dummy.matrix.clone());
      }
      // Warm fairy-light bulb hanging slightly below every 2nd blossom
      if (i % 2 === 1) {
        dummy.position.set(p.x, p.y - 0.22, p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(0.085);
        dummy.updateMatrix();
        bulbMatrices.push(dummy.matrix.clone());
      }
    }
  }

  // Heritage Market Avenue (z = 22) — carefully clear of arches (±20), stalls (±28, ±37.5, ±47, ±56.5), and side road (±54)
  for (const fx of [-88, -76, -64, -42.2, -32.6, 32.6, 42.2, 64, 76, 88]) {
    addFestoonSpan(fx, 22, 6.45, 7.25, 1.35);
  }
  // Garden Ring Road (z = 100) — clear of arches (±20) and side road (±54)
  for (const fx of [-90, -78, -66, -46, -34, 34, 46, 66, 78, 90]) {
    addFestoonSpan(fx, 100, 6.45, 7.45, 1.45);
  }

  const marigoldGeo = new THREE.DodecahedronGeometry(1, 0);
  const mgOrange = new THREE.InstancedMesh(marigoldGeo, marigoldOrangeMat, marigoldOrangeMats.length);
  marigoldOrangeMats.forEach((m, i) => mgOrange.setMatrixAt(i, m));
  root.add(mgOrange);

  const mgGold = new THREE.InstancedMesh(marigoldGeo, marigoldGoldMat, marigoldGoldMats.length);
  marigoldGoldMats.forEach((m, i) => mgGold.setMatrixAt(i, m));
  root.add(mgGold);

  const leafGarland = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 4), leafMat, leafMats.length);
  leafMats.forEach((m, i) => leafGarland.setMatrixAt(i, m));
  root.add(leafGarland);

  const fairyBulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 5), fairyBulbMat, bulbMatrices.length);
  bulbMatrices.forEach((m, i) => fairyBulbs.setMatrixAt(i, m));
  root.add(fairyBulbs);

  // =========================================================================
  // 3. HERITAGE INDIAN STREET FURNITURE
  // =========================================================================

  // 3a. Carved Stone Piao (Drinking Water Kiosk) with Terracotta Matka Pots
  function addPiaoKiosk(x, z, rotY = 0, baseYOverride = null) {
    const gy = baseYOverride !== null ? baseYOverride : safeH(x, z);
    const g = new THREE.Group();
    g.position.set(x, gy, z);
    g.rotation.y = rotY;

    // Stepped stone plinth & waist-high serving shelf
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.22, 1.45), basaltMat);
    plinth.position.y = 0.11;
    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.82, 1.05), sandstoneMat);
    counter.position.y = 0.63;
    counter.castShadow = counter.receiveShadow = true;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.12, 1.22), sandstoneWarmMat);
    slab.position.y = 1.08;
    g.add(plinth, counter, slab);

    // Corner carved stone pillars supporting chhatri canopy
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.65, 8), sandstoneDarkMat);
        col.position.set(sx * 0.96, 1.94, sz * 0.42);
        col.castShadow = true;
        g.add(col);
      }
    }
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.18, 1.55), sandstoneDarkMat);
    cornice.position.y = 2.8;
    cornice.castShadow = true;
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.88, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      sandstoneWarmMat
    );
    dome.scale.set(1.25, 0.72, 0.78);
    dome.position.y = 2.88;
    dome.castShadow = true;
    const kalash = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.32, 8), brassMat);
    kalash.position.y = 3.66;
    g.add(cornice, dome, kalash);

    // Three terracotta matka water pots with brass lids & small cup
    for (const px of [-0.58, 0, 0.58]) {
      const pot = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), terracottaMat);
      pot.scale.set(1, 0.92, 1);
      pot.position.set(px, 1.32, -0.05);
      pot.castShadow = true;
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.14, 10), terracottaMat);
      neck.position.set(px, 1.55, -0.05);
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.04, 10), brassMat);
      lid.position.set(px, 1.63, -0.05);
      g.add(pot, neck, lid);
    }
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.038, 0.11, 8), brassMat);
    cup.position.set(0.32, 1.19, 0.36);
    g.add(cup);

    root.add(g);
    g.userData.breakable="kiosk";if (addCollider) g.cityCollider=addCollider(x, z, 2.3, 1.35, gy + 3.6, false);
  }

  addPiaoKiosk(15.2, 57.0, Math.PI / 2);
  addPiaoKiosk(-15.2, 57.0, -Math.PI / 2);
  addPiaoKiosk(15.2, 134.8, Math.PI / 2);
  addPiaoKiosk(-15.2, 134.8, -Math.PI / 2);
  addPiaoKiosk(22.0, -16.8, 0);
  addPiaoKiosk(-22.0, -16.8, 0);
  // Southern Roundabout Plaza (0, 320, radius 16m, top y = 0.24m)
  addPiaoKiosk(-10.5, 320.0, Math.PI / 2, 0.24);
  addPiaoKiosk(10.5, 320.0, -Math.PI / 2, 0.24);

  // 3b. Brass-and-Wood Heritage Benches
  function addHeritageBench(x, z, rotY = 0, baseYOverride = null) {
    const gy = baseYOverride !== null ? baseYOverride : safeH(x, z);
    const g = new THREE.Group();
    g.position.set(x, gy, z);
    g.rotation.y = rotY;

    for (const sx of [-0.88, 0.88]) {
      const legF = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.46, 0.09), brassMat);
      legF.position.set(sx, 0.23, 0.22);
      const legB = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.94, 0.09), brassMat);
      legB.position.set(sx, 0.47, -0.24);
      legB.rotation.x = -0.14;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.52), brassMat);
      arm.position.set(sx, 0.62, -0.01);
      g.add(legF, legB, arm);
    }
    for (let i = 0; i < 3; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.06, 0.14), teakMat);
      slat.position.set(0, 0.46, -0.14 + i * 0.17);
      slat.castShadow = slat.receiveShadow = true;
      g.add(slat);
    }
    for (let i = 0; i < 2; i++) {
      const back = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.15, 0.055), teakMat);
      back.position.set(0, 0.72 + i * 0.19, -0.27 - i * 0.03);
      back.rotation.x = -0.14;
      back.castShadow = true;
      g.add(back);
    }
    root.add(g);
    if (addCollider) {
      const isEW = Math.abs(Math.cos(rotY)) > 0.5;
      g.userData.breakable="bench";g.cityCollider=addCollider(x, z, isEW ? 2.05 : 0.72, isEW ? 0.72 : 2.05, gy + 1.0, false);
    }
  }

  for (const side of [-1, 1]) {
    // Along Lotus Pond garden walks
    addHeritageBench(side * 24.0, 56.8, 0);
    addHeritageBench(side * 32.0, 63.2, Math.PI);
    // Along Bal Vatika park walks
    addHeritageBench(side * 25.0, 134.8, 0);
    addHeritageBench(side * 31.0, 141.2, Math.PI);
    // Temple forecourt plaza overlook benches facing the Sacred Lotus Kund
    addHeritageBench(side * 19.0, -22.5, side > 0 ? -Math.PI / 2 : Math.PI / 2, 0.24);
    addHeritageBench(side * 19.0, -29.8, side > 0 ? -Math.PI / 2 : Math.PI / 2, 0.24);
  }
  // Southern Roundabout Plaza (0, 320): 4 heritage benches facing the central monument
  for (let i = 0; i < 4; i++) {
    const a = Math.PI * 0.25 + i * Math.PI * 0.5;
    const bx = Math.cos(a) * 9.5;
    const bz = 320 + Math.sin(a) * 9.5;
    addHeritageBench(bx, bz, Math.atan2(-bx, 320 - bz), 0.24);
  }

  // 3c. Terracotta Planter Urns with Bougainvillea Blooms
  function addPlanterUrn(x, z, baseYOverride = null) {
    const gy = baseYOverride !== null ? baseYOverride : safeH(x, z);
    const g = new THREE.Group();
    g.position.set(x, gy, z);

    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.18, 10), basaltMat);
    foot.position.y = 0.09;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.24, 0.56, 12), terracottaMat);
    body.position.y = 0.44;
    body.castShadow = true;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.05, 8, 14), brassMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.72;
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 1), leafMat);
    bush.position.y = 0.92;
    bush.castShadow = true;
    g.add(foot, body, rim, bush);

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + rand() * 0.5;
      const b = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.17 + rand() * 0.06, 0),
        i % 2 === 0 ? bougainvilleaMat : bougainvilleaAltMat
      );
      b.position.set(Math.cos(a) * 0.25, 1.05 + (i % 2) * 0.16, Math.sin(a) * 0.25);
      g.add(b);
    }
    root.add(g);
  }

  const urnPositions = [
    // Temple plaza corners & forecourt
    [-33.5, -16.8, 0.24], [33.5, -16.8, 0.24],
    [-16.2, -16.8, 0.24], [16.2, -16.8, 0.24],
    [-16.2, -35.8, 0.24], [16.2, -35.8, 0.24],
    // Trailheads (safely outside NPC lane |x|=11.9..12.8)
    [-14.0, 58.2, null], [-14.0, 61.8, null],
    [14.0, 58.2, null], [14.0, 61.8, null],
    [-14.0, 136.2, null], [-14.0, 139.8, null],
    [14.0, 136.2, null], [14.0, 139.8, null],
    // Mid-avenue accents
    [-14.0, 44.0, null], [14.0, 44.0, null],
    [-14.0, 76.0, null], [14.0, 76.0, null],
    [-14.0, 119.0, null], [14.0, 119.0, null],
    // Southern Roundabout Plaza (0, 320) bougainvillea urns
    [-5.5, 309.5, 0.24], [5.5, 309.5, 0.24],
    [-5.5, 330.5, 0.24], [5.5, 330.5, 0.24],
  ];
  for (const [ux, uz, oy] of urnPositions) addPlanterUrn(ux, uz, oy);

  // 3d. Low Stone Curb Bollards with Subtle Brass Chains
  function addBollardRow(points, baseYOverride = null) {
    const postPositions = [];
    for (const [bx, bz] of points) {
      const gy = baseYOverride !== null ? baseYOverride : safeH(bx, bz);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.72, 8), sandstoneDarkMat);
      post.position.set(bx, gy + 0.36, bz);
      post.castShadow = true;
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.125, 8, 6), brassMat);
      cap.position.set(bx, gy + 0.76, bz);
      root.add(post, cap);
      postPositions.push(new THREE.Vector3(bx, gy + 0.62, bz));
    }
    for (let i = 0; i < postPositions.length - 1; i++) {
      const p0 = postPositions[i];
      const p1 = postPositions[i + 1];
      const mid = p0.clone().lerp(p1, 0.5);
      mid.y -= 0.16;
      const chainCurve = new THREE.CatmullRomCurve3([p0, mid, p1]);
      const chain = new THREE.Mesh(new THREE.TubeGeometry(chainCurve, 10, 0.022, 5, false), brassMat);
      root.add(chain);
    }
  }

  // Temple plaza south promenade edge (leaving wide center approach open)
  addBollardRow([[-31.5, -15.3], [-28.0, -15.3], [-24.5, -15.3]], 0.24);
  addBollardRow([[-20.0, -15.3], [-16.8, -15.3]], 0.24);
  addBollardRow([[16.8, -15.3], [20.0, -15.3]], 0.24);
  addBollardRow([[24.5, -15.3], [28.0, -15.3], [31.5, -15.3]], 0.24);

  // Subtle flanking chains at Lotus Pond trailheads
  addBollardRow([[-14.2, 57.5], [-14.2, 55.2]]);
  addBollardRow([[14.2, 57.5], [14.2, 55.2]]);

  // 3e. Heritage Directional Signposts with Crisp CanvasTexture Arrow Boards
  function addSignpost(x, z, signs) {
    const gy = safeH(x, z);
    const g = new THREE.Group();
    g.position.set(x, gy, z);

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.34, 8), basaltMat);
    plinth.position.y = 0.17;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, 3.35, 8), ironMat);
    pole.position.y = 1.85;
    pole.castShadow = true;
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), brassMat);
    finial.position.y = 3.6;
    g.add(plinth, pole, finial);

    signs.forEach((s, idx) => {
      const tex = createSignBoardTexture(s.label, s.accent || '#d98a2b', s.dir ?? 1);
      const faceMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0.1 });
      const sideMat = brassMat;
      const board = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.31, 0.055), [
        sideMat, sideMat, sideMat, sideMat, faceMat, faceMat,
      ]);
      const holder = new THREE.Group();
      holder.position.y = 3.22 - idx * 0.38;
      holder.rotation.y = s.yaw || 0;
      board.position.x = (s.dir ?? 1) * 0.56;
      board.castShadow = true;
      holder.add(board);
      g.add(holder);
    });

    root.add(g);
    g.userData.breakable="sign";if (addCollider) g.cityCollider=addCollider(x, z, 0.5, 0.5, gy + 3.6, false);
  }

  addSignpost(-13.8, 34.0, [
    { label: 'KEDARNATH', yaw: -Math.PI * 0.18, dir: -1, accent: '#d67e2c' },
    { label: 'BAZAAR', yaw: Math.PI * 0.5, dir: 1, accent: '#c94228' },
    { label: 'PADMA KUND', yaw: 0, dir: -1, accent: '#1d7a5e' },
    { label: 'BAL VATIKA', yaw: -Math.PI * 0.5, dir: 1, accent: '#3d8b40' },
  ]);
  addSignpost(13.8, 34.0, [
    { label: 'BAZAAR', yaw: Math.PI * 0.5, dir: 1, accent: '#c94228' },
    { label: 'PADMA KUND', yaw: 0, dir: 1, accent: '#1d7a5e' },
    { label: 'BAL VATIKA', yaw: -Math.PI * 0.5, dir: 1, accent: '#3d8b40' },
    { label: 'KEDARNATH', yaw: Math.PI * 0.14, dir: -1, accent: '#d67e2c' },
  ]);
  addSignpost(13.8, 63.0, [
    { label: 'PADMA KUND', yaw: 0, dir: 1, accent: '#1d7a5e' },
    { label: 'BAL VATIKA', yaw: -Math.PI * 0.5, dir: 1, accent: '#3d8b40' },
    { label: 'BAZAAR', yaw: Math.PI * 0.5, dir: 1, accent: '#c94228' },
  ]);
  addSignpost(-13.8, 126.0, [
    { label: 'BAL VATIKA', yaw: 0, dir: -1, accent: '#3d8b40' },
    { label: 'PADMA KUND', yaw: Math.PI * 0.5, dir: 1, accent: '#1d7a5e' },
    { label: 'KEDARNATH', yaw: Math.PI * 0.42, dir: -1, accent: '#d67e2c' },
  ]);
  addSignpost(13.8, 126.0, [
    { label: 'BAL VATIKA', yaw: 0, dir: 1, accent: '#3d8b40' },
    { label: 'PADMA KUND', yaw: Math.PI * 0.5, dir: 1, accent: '#1d7a5e' },
    { label: 'BAZAAR', yaw: Math.PI * 0.5, dir: 1, accent: '#c94228' },
  ]);

  // =========================================================================
  // 4. LIVING ATMOSPHERIC DETAIL: CIRCLING DOVES & GOLDEN MOTES
  // =========================================================================
  const doveMat = new THREE.MeshStandardMaterial({ color: 0xf8f6f0, roughness: 0.55, side: THREE.DoubleSide });
  const bodyGeo = new THREE.ConeGeometry(0.11, 0.48, 6);
  bodyGeo.rotateX(Math.PI / 2);
  const wingGeo = new THREE.PlaneGeometry(0.58, 0.24);
  wingGeo.rotateX(-Math.PI / 2);
  wingGeo.translate(0.29, 0, 0);
  const wingGeoL = new THREE.PlaneGeometry(0.58, 0.24);
  wingGeoL.rotateX(-Math.PI / 2);
  wingGeoL.translate(-0.29, 0, 0);

  const doves = [];
  function spawnFlock(cx, cz, baseY, radius, count) {
    for (let i = 0; i < count; i++) {
      const bird = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, doveMat);
      const wingR = new THREE.Mesh(wingGeo, doveMat);
      const wingL = new THREE.Mesh(wingGeoL, doveMat);
      bird.add(body, wingR, wingL);
      const scale = 0.85 + rand() * 0.4;
      bird.scale.setScalar(scale);
      root.add(bird);

      doves.push({
        group: bird,
        wingL,
        wingR,
        cx,
        cz,
        baseY: baseY + rand() * 8.5,
        radius: radius + (rand() - 0.5) * 7.5,
        speed: (0.28 + rand() * 0.14) * (i % 2 === 0 ? 1 : 0.92),
        angle: (i / count) * Math.PI * 2 + rand() * 0.5,
        flapSpeed: 5.8 + rand() * 2.4,
        phase: rand() * Math.PI * 2,
      });
    }
  }

  // Circle high above Kailasa Temple (0, -48) and Kedarnath spire (-118, -34)
  spawnFlock(0, -48, 25, 16, 12);
  spawnFlock(-118, -34, 24, 13, 9);

  // Drifting golden petal / firefly motes over Lotus Ponds, Bal Vatika Parks & Kund
  const moteZones = [
    { x: -79, z: 208, r: 9.2, yMin: 0.7, yMax: 3.4, count: 22 },
    { x: 79, z: 208, r: 9.2, yMin: 0.7, yMax: 3.4, count: 22 },
    { x: -124, z: 218, r: 10.5, yMin: 0.9, yMax: 3.8, count: 22 },
    { x: 124, z: 218, r: 10.5, yMin: 0.9, yMax: 3.8, count: 22 },
    { x: 0, z: -26, r: 11.5, yMin: 0.9, yMax: 3.2, count: 20 },
    { x: 0, z: 320, r: 12.5, yMin: 0.9, yMax: 4.2, count: 26 },
  ];
  const totalMotes = moteZones.reduce((s, z) => s + z.count, 0);
  const motePositions = new Float32Array(totalMotes * 3);
  const moteSeeds = new Float32Array(totalMotes * 4); // baseX, baseY, baseZ, phase

  let mIdx = 0;
  for (const zone of moteZones) {
    const gy = safeH(zone.x, zone.z);
    for (let i = 0; i < zone.count; i++) {
      const a = rand() * Math.PI * 2;
      const rad = Math.sqrt(rand()) * zone.r;
      const bx = zone.x + Math.cos(a) * rad;
      const bz = zone.z + Math.sin(a) * rad;
      const by = gy + zone.yMin + rand() * (zone.yMax - zone.yMin);
      motePositions[mIdx * 3] = bx;
      motePositions[mIdx * 3 + 1] = by;
      motePositions[mIdx * 3 + 2] = bz;
      moteSeeds[mIdx * 4] = bx;
      moteSeeds[mIdx * 4 + 1] = by;
      moteSeeds[mIdx * 4 + 2] = bz;
      moteSeeds[mIdx * 4 + 3] = rand() * Math.PI * 2;
      mIdx++;
    }
  }

  const moteGeo = new THREE.BufferGeometry();
  const motePosAttr = new THREE.BufferAttribute(motePositions, 3);
  moteGeo.setAttribute('position', motePosAttr);
  const moteMat = new THREE.PointsMaterial({
    map: createSoftGlowTexture(),
    size: 0.58,
    color: 0xffd97a,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  root.add(motes);

  // =========================================================================
  // 5. SUBTLE SCATTERED MARIGOLD & LOTUS PETALS
  // =========================================================================
  const orangePetals = [];
  const pinkPetals = [];

  function scatterPetals(cx, cz, rx, rz, count, yFloor) {
    for (let i = 0; i < count; i++) {
      const px = cx + (rand() - 0.5) * rx * 2;
      const pz = cz + (rand() - 0.5) * rz * 2;
      dummy.position.set(px, yFloor, pz);
      dummy.rotation.set(-Math.PI / 2, rand() * Math.PI * 2, 0);
      dummy.scale.set(0.08 + rand() * 0.08, 0.05 + rand() * 0.05, 1);
      dummy.updateMatrix();
      if (rand() > 0.38) orangePetals.push(dummy.matrix.clone());
      else pinkPetals.push(dummy.matrix.clone());
    }
  }

  // Temple forecourt approach & Kund apron edges
  scatterPetals(0, -16.8, 12.5, 2.0, 55, 0.255);
  scatterPetals(0, -37.2, 13.5, 2.2, 60, 0.255);
  scatterPetals(-15.5, -26.0, 1.8, 10.0, 35, 0.255);
  scatterPetals(15.5, -26.0, 1.8, 10.0, 35, 0.255);
  // Lotus pond trailheads & Piao kiosks
  scatterPetals(-15.2, 60.0, 2.4, 2.4, 26, safeH(-15.2, 60) + 0.055);
  scatterPetals(15.2, 60.0, 2.4, 2.4, 26, safeH(15.2, 60) + 0.055);
  scatterPetals(-40.0, 60.0, 2.6, 2.2, 24, safeH(-40, 60) + 0.055);
  scatterPetals(40.0, 60.0, 2.6, 2.2, 24, safeH(40, 60) + 0.055);

  const petalGeo = new THREE.PlaneGeometry(1, 1);
  const orangePetalMesh = new THREE.InstancedMesh(petalGeo, marigoldOrangeMat, orangePetals.length);
  orangePetals.forEach((m, i) => orangePetalMesh.setMatrixAt(i, m));
  root.add(orangePetalMesh);

  const pinkPetalMesh = new THREE.InstancedMesh(petalGeo, lotusPinkMat, pinkPetals.length);
  pinkPetals.forEach((m, i) => pinkPetalMesh.setMatrixAt(i, m));
  root.add(pinkPetalMesh);

  // =========================================================================
  // UPDATE LOOP
  // =========================================================================
  function update(dt, elapsed = 0) {
    // 1. Subtle fairy-light warm twinkle
    fairyBulbMat.emissiveIntensity = 1.65 + Math.sin(elapsed * 2.4) * 0.22;

    // 2. Graceful circling white doves with wing flap & banking
    for (let i = 0; i < doves.length; i++) {
      const d = doves[i];
      d.angle += d.speed * (dt > 0 ? Math.min(dt, 0.1) : 0.016);
      const x = d.cx + Math.cos(d.angle) * d.radius;
      const z = d.cz + Math.sin(d.angle) * d.radius;
      const y = d.baseY + Math.sin(elapsed * 1.1 + d.phase) * 1.15;
      d.group.position.set(x, y, z);
      // Tangent facing direction along circular glide
      d.group.rotation.y = -d.angle;
      d.group.rotation.z = 0.22;
      const flap = Math.sin(elapsed * d.flapSpeed + d.phase) * 0.58;
      d.wingR.rotation.z = flap;
      d.wingL.rotation.z = -flap;
    }

    // 3. Drifting golden firefly/petal motes
    const arr = motePosAttr.array;
    for (let i = 0; i < totalMotes; i++) {
      const bx = moteSeeds[i * 4];
      const by = moteSeeds[i * 4 + 1];
      const bz = moteSeeds[i * 4 + 2];
      const ph = moteSeeds[i * 4 + 3];
      arr[i * 3] = bx + Math.sin(elapsed * 0.55 + ph) * 0.75;
      arr[i * 3 + 1] = by + Math.sin(elapsed * 0.85 + ph * 1.3) * 0.45;
      arr[i * 3 + 2] = bz + Math.cos(elapsed * 0.5 + ph * 0.9) * 0.75;
    }
    motePosAttr.needsUpdate = true;
    moteMat.opacity = 0.68 + Math.sin(elapsed * 1.6) * 0.18;
  }

  return { update };
}
