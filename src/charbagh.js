import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function piece(root, geo, mat, x, y, z) {
  const m = new T.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.receiveShadow = true;
  root.add(m);
  return m;
}

function box(root, mat, x, y, z, w, h, d) {
  return piece(root, new T.BoxGeometry(w, h, d), mat, x, y, z);
}

/**
 * Procedural Mughal Herringbone Red-Sandstone & Inlaid Cream-Marble Footpath Texture + Bump Map
 */
function createMughalPavingTextures() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  const b = document.createElement('canvas');
  b.width = 256;
  b.height = 256;
  const bctx = b.getContext('2d');

  ctx.fillStyle = '#a8513b';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, 256, 256);

  // Herringbone / geometric ashlar stone pavers
  const step = 32;
  for (let gy = 0; gy < 256; gy += step) {
    for (let gx = 0; gx < 256; gx += step) {
      const alt = ((gx / step) + (gy / step)) % 2 === 0;
      const shade = (((gx * 7 + gy * 13) & 15) / 15) * 18 - 9;
      ctx.fillStyle = alt
        ? `rgb(${188 + shade}, ${98 + shade * 0.6}, ${72 + shade * 0.5})`
        : `rgb(${172 + shade}, ${86 + shade * 0.6}, ${63 + shade * 0.5})`;
      ctx.fillRect(gx + 1.5, gy + 1.5, step - 3, step - 3);

      //Diagonal Mughal inlay score lines
      ctx.strokeStyle = 'rgba(244, 232, 212, 0.30)';
      ctx.lineWidth = 1.1;
      ctx.strokeRect(gx + 3, gy + 3, step - 6, step - 6);

      const bv = Math.round(182 + shade * 2.2);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(gx + 2, gy + 2, step - 4, step - 4);
    }
  }

  // Cream Dholpur marble border frame & central 8-pointed Mughal star medallion per tile repeat
  ctx.strokeStyle = '#efe5d4';
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, 246, 246);
  ctx.strokeStyle = '#3b2b26';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(10, 10, 236, 236);

  // Central inlaid 8-pointed star
  ctx.save();
  ctx.translate(128, 128);
  for (let r = 0; r < 2; r++) {
    ctx.rotate((r * Math.PI) / 4);
    ctx.fillStyle = r === 0 ? '#efe5d4' : '#d6a446';
    ctx.fillRect(-16, -16, 32, 32);
    ctx.strokeStyle = '#2d221e';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-16, -16, 32, 32);
  }
  ctx.fillStyle = '#9e3829';
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const map = new T.CanvasTexture(c);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(4, 4);
  map.colorSpace = T.SRGBColorSpace;

  const bumpMap = new T.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = T.RepeatWrapping;
  bumpMap.repeat.set(4, 4);
  return { map, bumpMap };
}

/**
 * Builds a single compact merged 3D multi-petal flower rosette cluster geometry
 * (3 open 5-petal blooms at organic heights & angles = lush close-up silhouette in 1 draw call!)
 */
function createFlowerClusterGeo() {
  const parts = [];
  const bloomOffsets = [
    [0, 0.16, 0, 1.0, 0.0, 0.0],
    [0.13, 0.11, 0.09, 0.84, 0.22, -0.18],
    [-0.12, 0.12, -0.08, 0.88, -0.20, 0.20],
  ];
  for (const [bx, by, bz, sc, rx, rz] of bloomOffsets) {
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2 + bx * 3.0;
      const petal = new T.SphereGeometry(0.085 * sc, 6, 5);
      petal.scale(1.15, 0.36, 0.78);
      petal.rotateY(-a);
      petal.translate(
        bx + Math.cos(a) * 0.072 * sc,
        by,
        bz + Math.sin(a) * 0.072 * sc
      );
      if (rx) petal.rotateX(rx * 0.25);
      if (rz) petal.rotateZ(rz * 0.25);
      parts.push(petal);
    }
    const core = new T.SphereGeometry(0.052 * sc, 6, 5);
    core.scale(1, 0.65, 1);
    core.translate(bx, by + 0.018 * sc, bz);
    parts.push(core);
  }
  const merged = mergeGeometries(parts);
  merged.computeVertexNormals();
  return merged;
}

// Pointed Mughal vault with recessed backing, raised archivolts, filigree jali & spandrel medallions.
const filigreeCache = new Map();
export function arcade(root, x, y, z, w, h, shade, stone, accent) {
  const outline = (scale) => {
    const a = w * 0.5 * scale;
    const b = h * 0.59;
    const c = h * scale;
    const curve = new T.CubicBezierCurve(
      new T.Vector2(a, b),
      new T.Vector2(a, b + (c - b) * 0.56),
      new T.Vector2(0.52 * a, c - 0.65 * a),
      new T.Vector2(0, c)
    );
    const side = curve.getPoints(12);
    return [
      new T.Vector2(a, 0),
      ...side,
      ...side
        .slice(0, -1)
        .reverse()
        .map((p) => new T.Vector2(-p.x, p.y)),
      new T.Vector2(-a, 0),
    ];
  };
  piece(root, new T.ShapeGeometry(new T.Shape(outline(1))), shade, x, y, z);
  for (const [scale, r, mat] of [
    [1, 0.021, accent],
    [1.064, 0.029, stone],
  ]) {
    const path = new T.CurvePath();
    const points = outline(scale).map((p) => new T.Vector3(p.x, p.y, 0));
    for (let i = 1; i < points.length; i++) path.add(new T.LineCurve3(points[i - 1], points[i]));
    piece(root, new T.TubeGeometry(path, 36, w * r, 6, false), mat, x, y, z + 0.03);
  }
  // Pierced stone grille, recessed panels and a carved rosette (shared material for clean batching!).
  if (h > 4) {
    const cacheKey = `${shade.id}:${stone.id}`;
    let filigree = filigreeCache.get(cacheKey);
    if (!filigree) {
      const frame = shade.color.clone().lerp(stone.color, 0.28);
      filigree = new T.MeshStandardMaterial({ color: frame, roughness: 0.72 });
      filigreeCache.set(cacheKey, filigree);
    }
    for (let k = -3; k <= 3; k++)
      box(root, filigree, x + k * w * 0.113, y + h * 0.295, z + 0.012, w * 0.014, h * 0.578, 0.019);
    for (let k = 1; k <= 5; k++)
      box(root, filigree, x, y + h * 0.096 * k, z + 0.012, w * 0.94, h * 0.014, 0.019);
    piece(root, new T.TorusGeometry(w * 0.16, w * 0.018, 6, 20), filigree, x, y + h * 0.72, z + 0.014);
    for (let k = 0; k < 8; k++) {
      const petal = box(root, filigree, x, y + h * 0.72, z + 0.023, w * 0.285, w * 0.016, 0.018);
      petal.rotation.z = (k * Math.PI) / 8;
    }
  }
  for (const s of [-1, 1]) {
    box(root, accent, x + s * w * 0.585, y + h * 1.08 * 0.5, z, w * 0.022, h * 1.08, 0.048);
    piece(root, new T.CircleGeometry(w * 0.056, 12), accent, x + s * w * 0.435, y + h * 0.91, z + 0.04);
  }
  box(root, accent, x, y + h * 1.08, z, w * 1.19, w * 0.022, 0.048);
}

export function buildGardens(root, gate, m) {
  const {
    marble,
    marbleWarm,
    pietraMat,
    inlayGold,
    inlayDark,
    redSandstone,
    cypressMat,
    darkRecess,
    glowMat,
    poolMat,
    addChhatri,
  } = m;

  const dynamicMeshes = [];
  const stone = (color, roughness = 0.84) => new T.MeshStandardMaterial({ color, roughness });
  const hedgeMat = stone(0x215e3b, 0.86);
  const lawnVelvet = stone(0x317439, 0.88);
  const leafBright = stone(0x478c3e, 0.82);
  const earth = stone(0x8c3a2c, 0.86);
  const terracotta = stone(0xb85638, 0.74);
  const blossomWood = stone(0x52392c, 0.88);
  const champaPink = stone(0xf79bb4, 0.68);
  const champaIvory = stone(0xfff1d0, 0.68);
  const silkCrimson = stone(0xb8293d, 0.65);
  const silkSaffron = stone(0xe07a22, 0.65);
  const turquoise = new T.MeshStandardMaterial({ color: 0x2b899e, roughness: 0.14, metalness: 0.25 });

  const { map: paveMap, bumpMap: paveBump } = createMughalPavingTextures();
  const mughalPave = new T.MeshStandardMaterial({
    color: 0xd99679,
    map: paveMap,
    bumpMap: paveBump,
    bumpScale: 0.09,
    roughness: 0.74,
    metalness: 0.05,
  });

  const block = (...args) => box(root, ...args);

  // Helper: Paved Mughal Footpath with raised white-marble kerb edges & star inlay
  function addFootpath(cx, cz, w, d, y = 0.12, h = 0.16) {
    const slab = block(mughalPave, cx, y, cz, w, h, d);
    slab.receiveShadow = true;
    const kerbH = h + 0.04;
    if (w >= d) {
      block(marbleWarm, cx, y + 0.01, cz - d * 0.5 + 0.09, w, kerbH, 0.18);
      block(marbleWarm, cx, y + 0.01, cz + d * 0.5 - 0.09, w, kerbH, 0.18);
    } else {
      block(marbleWarm, cx - w * 0.5 + 0.09, y + 0.01, cz, 0.18, kerbH, d);
      block(marbleWarm, cx + w * 0.5 - 0.09, y + 0.01, cz, 0.18, kerbH, d);
    }
  }

  // Helper: Ornate Carved Sandstone & Brass Mughal Heritage Lamp Pillar
  function addHeritageLamp(cx, cz, baseY = 0.18, height = 2.55) {
    block(marbleWarm, cx, baseY + 0.16, cz, 0.54, 0.32, 0.54);
    piece(root, new T.CylinderGeometry(0.11, 0.17, height, 8), redSandstone, cx, baseY + 0.32 + height * 0.5, cz);
    piece(root, new T.CylinderGeometry(0.26, 0.14, 0.22, 8), inlayGold, cx, baseY + 0.34 + height, cz);
    block(glowMat, cx, baseY + 0.66 + height, cz, 0.34, 0.46, 0.34);
    piece(root, new T.ConeGeometry(0.32, 0.38, 8), inlayGold, cx, baseY + 1.06 + height, cz);
  }

  // Helper: Carved Makrana Marble Garden Bench
  function addMarbleBench(cx, cz, rotY = 0, baseY = 0.20) {
    const g = new T.Group();
    g.position.set(cx, baseY, cz);
    g.rotation.y = rotY;
    box(g, marbleWarm, -0.78, 0.22, 0, 0.22, 0.44, 0.56);
    box(g, marbleWarm, 0.78, 0.22, 0, 0.22, 0.44, 0.56);
    box(g, marble, 0, 0.48, 0, 2.05, 0.11, 0.64);
    box(g, pietraMat, 0, 0.78, -0.26, 1.96, 0.46, 0.09);
    root.add(g);
  }

  // Collect extra floral cluster positions for urns & planters (batched into the main floral InstancedMesh!)
  const extraFlowerClusters = [];

  // Helper: Carved Lotus Urn Planter overflowing with blooms
  function addFloralUrn(cx, cz, baseY = 0.20, scale = 1.0) {
    piece(root, new T.BoxGeometry(0.56 * scale, 0.18 * scale, 0.56 * scale), marbleWarm, cx, baseY + 0.09 * scale, cz);
    piece(
      root,
      new T.CylinderGeometry(0.36 * scale, 0.20 * scale, 0.52 * scale, 10),
      terracotta,
      cx,
      baseY + 0.44 * scale,
      cz
    );
    piece(
      root,
      new T.TorusGeometry(0.36 * scale, 0.055 * scale, 6, 12),
      inlayGold,
      cx,
      baseY + 0.70 * scale,
      cz
    ).rotation.x = Math.PI / 2;
    piece(root, new T.SphereGeometry(0.34 * scale, 8, 6), hedgeMat, cx, baseY + 0.76 * scale, cz).scale.y = 0.55;

    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      const r = k === 0 ? 0 : 0.17 * scale;
      extraFlowerClusters.push({
        x: cx + Math.cos(a) * r,
        y: baseY + (k === 0 ? 0.86 : 0.80) * scale,
        z: cz + Math.sin(a) * r,
        s: 0.92 * scale,
        hex: [0xffa818, 0xe83858, 0xfff3d1, 0xf46d92, 0xffcc29][k],
      });
    }
  }

  // Helper: Sculpted Flowering Orchard Tree (Champa / Pomegranate)
  function addBlossomTree(cx, cz, baseY = 0.15, sc = 1.0, pink = true) {
    const trunk = piece(root, new T.CylinderGeometry(0.11 * sc, 0.18 * sc, 1.55 * sc, 7), blossomWood, cx, baseY + 0.77 * sc, cz);
    trunk.castShadow = true;
    const crownMat = pink ? champaPink : champaIvory;
    const offsets = [
      [0, 2.05, 0, 1.05],
      [0.52, 1.78, 0.36, 0.78],
      [-0.48, 1.82, 0.32, 0.76],
      [0.34, 1.80, -0.46, 0.75],
      [-0.38, 1.76, -0.40, 0.74],
    ];
    for (let idx = 0; idx < offsets.length; idx++) {
      const [ox, oy, oz, r] = offsets[idx];
      const puff = piece(
        root,
        new T.IcosahedronGeometry(r * sc, 1),
        idx % 2 === 0 ? crownMat : leafBright,
        cx + ox * sc,
        baseY + oy * sc,
        cz + oz * sc
      );
      puff.scale.y = 0.76;
      puff.castShadow = true;
    }
  }

  // Helper: Slender Clipped Mughal Cypress Spire
  function addCypressTree(cx, cz, baseY = 0.16, sc = 1.0) {
    piece(root, new T.CylinderGeometry(0.12 * sc, 0.18 * sc, 1.05 * sc, 6), blossomWood, cx, baseY + 0.52 * sc, cz);
    for (let tier = 0; tier < 4; tier++) {
      const r = (0.76 - tier * 0.13) * sc;
      const h = (1.85 - tier * 0.22) * sc;
      const cone = piece(
        root,
        new T.ConeGeometry(r, h, 9),
        tier % 2 === 0 ? cypressMat : hedgeMat,
        cx,
        baseY + (1.65 + tier * 0.92) * sc,
        cz
      );
      cone.castShadow = true;
    }
  }

  // ============================================================================
  // 1. SACRED YAMUNA RIVERFRONT, STEPPED GHATS & SANDSTONE EMBANKMENTS
  // ============================================================================
  block(turquoise, 0, 0.015, -36, 114, 0.08, 24);
  for (const z of [-48, -24]) {
    block(redSandstone, 0, 0.22, z, 112, 0.48, 1.35);
    block(marbleWarm, 0, 0.48, z, 112.4, 0.10, 1.48);
  }
  // Stepped riverfront sandstone ghats flanking the Taj terrace
  for (const s of [-1, 1]) {
    for (let st = 0; st < 4; st++) {
      block(redSandstone, s * 46, 0.08 + st * 0.10, -24.8 - st * 0.52, 10, 0.16, 0.58);
    }
  }

  // ============================================================================
  // 2. CITY-TO-TAJ ROYAL BOULEVARD PROMENADE FOOTPATH (z = 75..80.3, x = -55..55)
  // Connects flush against the city's x = 248 avenue (worldX = 253.2)!
  // ============================================================================
  for (const s of [-1, 1]) {
    // North & South grand avenue sidewalks along x = 248 road edge
    addFootpath(s * 31.5, 77.6, 47.0, 5.2, 0.08, 0.16);
    // Lush roadside floral avenue beds with manicured boxwood kerbs
    for (const bx of [14, 24, 34, 44]) {
      block(marbleWarm, s * bx, 0.22, 74.2, 7.6, 0.32, 2.2);
      block(hedgeMat, s * bx, 0.40, 74.2, 7.1, 0.20, 1.8);
      addBlossomTree(s * bx, 74.2, 0.38, 0.88, bx % 20 !== 0);
    }
    for (const lx of [10, 19, 29, 39, 49]) {
      addHeritageLamp(s * lx, 79.4, 0.16, 2.65);
      // Carved sandstone road bollards protecting pedestrians
      piece(root, new T.CylinderGeometry(0.14, 0.18, 0.68, 8), redSandstone, s * (lx + 2.5), 0.50, 79.8);
      piece(root, new T.SphereGeometry(0.14, 8, 6), marbleWarm, s * (lx + 2.5), 0.90, 79.8);
    }
    for (const mx of [19, 39]) {
      addMarbleBench(s * mx, 76.2, 0, 0.16);
      addFloralUrn(s * (mx - 1.6), 76.2, 0.16, 0.9);
      addFloralUrn(s * (mx + 1.6), 76.2, 0.16, 0.9);
    }

    // Twin Octagonal Royal Welcome Chhatri Kiosks framing the z = 240 city approach!
    const welc = new T.Group();
    welc.position.set(s * 10.8, 0, 75.5);
    piece(welc, new T.CylinderGeometry(2.35, 2.55, 0.56, 8), redSandstone, 0, 0.28, 0);
    piece(welc, new T.CylinderGeometry(2.45, 2.40, 0.16, 8), marbleWarm, 0, 0.60, 0);
    addChhatri(welc, 0, 0.66, 0, 1.72, 2.85, marble, redSandstone);
    root.add(welc);
    addFloralUrn(s * 7.8, 77.8, 0.16, 1.15);
  }

  // ============================================================================
  // 3. AXIAL PROCESSIONAL CAUSEWAY & JILAUKHANA ROYAL FORECOURT (z = 52..80.3)
  // ============================================================================
  addFootpath(0, 66.4, 22.0, 27.8, 0.07, 0.15);
  addFootpath(0, 53.0, 7.6, 6.4, 0.08, 0.16);
  // Central white-marble & pietra-dura royal carpet runner from city avenue straight into Darwaza-i-Rauza!
  block(marbleWarm, 0, 0.155, 66.5, 6.2, 0.03, 27.4);
  block(pietraMat, -2.85, 0.165, 66.5, 0.28, 0.03, 27.2);
  block(pietraMat, 2.85, 0.165, 66.5, 0.28, 0.03, 27.2);
  for (let i = 0; i < 13; i++) {
    const iz = 55.0 + i * 2.0;
    block(earth, 0, 0.168, iz, 5.4, 0.016, 0.05);
    const star = block(redSandstone, 0, 0.17, iz + 1.0, 0.76, 0.024, 0.76);
    star.rotation.y = Math.PI / 4;
    block(inlayGold, 0, 0.185, iz + 1.0, 0.38, 0.024, 0.38);
  }

  // ============================================================================
  // 4. JILAUKHANA L-SHAPED MUGHAL CLOISTER ARCADES & SAHELI BURJ OCTAGONAL TOMBS
  // ============================================================================
  for (const s of [-1, 1]) {
    // Paved Jilaukhana side courtyard plazas
    addFootpath(s * 26.5, 62.8, 29.0, 19.6, 0.06, 0.14);

    // Processional heritage lanterns & marble benches flanking the central approach
    for (let j = 0; j < 5; j++) {
      const lz = 56.0 + j * 4.8;
      addHeritageLamp(s * 4.2, lz, 0.15, 2.45);
      // The first pair of bench bays now houses the two street carts.
      if (j === 1) continue;
      if (j % 2 === 1) {
        addMarbleBench(s * 6.4, lz, -s * (Math.PI / 2), 0.15);
      } else {
        addFloralUrn(s * 6.2, lz, 0.15, 1.0);
      }
    }

    // 4A. Axial Royal Cloister Arcade (Khawasspura / Bazaar Verandah facing central walk)
    const axialWing = new T.Group();
    axialWing.position.set(s * 14.2, 0, 63.0);
    axialWing.rotation.y = -s * (Math.PI / 2);
    root.add(axialWing);

    box(axialWing, redSandstone, 0, 2.45, 0, 17.6, 4.9, 4.6).castShadow = true;
    for (const y of [0.26, 4.62, 5.16]) box(axialWing, marbleWarm, 0, y, 0, 18.2, 0.22, 5.15);
    box(axialWing, pietraMat, 0, 4.90, 0, 17.8, 0.34, 4.85);
    // Sloped projecting sandstone Chhajja eave along arcade front
    const chhajjaA = box(axialWing, redSandstone, 0, 4.22, 2.68, 18.3, 0.14, 0.95);
    chhajjaA.rotation.x = 0.28;

    for (let i = -2; i <= 2; i++) {
      const bx = i * 3.35;
      arcade(axialWing, bx, 0.32, 2.34, 2.55, 3.55, darkRecess, marbleWarm, inlayGold);
      // Artisan sandstone counter + striped silk awning + brass wares
      box(axialWing, earth, bx, 0.68, 2.68, 2.45, 0.78, 0.76);
      box(axialWing, marbleWarm, bx, 1.12, 2.68, 2.58, 0.10, 0.88);
      const awning = box(axialWing, i % 2 === 0 ? silkCrimson : silkSaffron, bx, 2.88, 2.86, 2.55, 0.08, 1.12);
      awning.rotation.x = 0.26;
      piece(axialWing, new T.SphereGeometry(0.18, 8, 6), inlayGold, bx - 0.55, 1.32, 2.74);
      piece(axialWing, new T.CylinderGeometry(0.11, 0.16, 0.34, 8), inlayGold, bx + 0.55, 1.34, 2.74);
    }
    for (const endS of [-1, 1]) {
      addChhatri(axialWing, endS * 7.2, 5.28, 0, 1.12, 1.95);
    }

    // 4B. Transverse Outer Cloister Gallery framing the Jilaukhana Garden Court (z = 73.2)
    const outerWing = new T.Group();
    outerWing.position.set(s * 28.5, 0, 73.2);
    outerWing.rotation.y = Math.PI; // faces +Z -> rotated PI to face -Z into the forecourt!
    root.add(outerWing);

    box(outerWing, redSandstone, 0, 2.35, 0, 22.6, 4.7, 4.2).castShadow = true;
    for (const y of [0.24, 4.45, 4.98]) box(outerWing, marbleWarm, 0, y, 0, 23.2, 0.22, 4.75);
    box(outerWing, pietraMat, 0, 4.72, 0, 22.8, 0.32, 4.45);
    for (let i = -2; i <= 2; i++) {
      arcade(outerWing, i * 4.1, 0.30, 2.14, 2.85, 3.45, darkRecess, marbleWarm, pietraMat);
    }
    for (const endS of [-1, 1]) {
      addChhatri(outerWing, endS * 9.6, 5.10, 0, 1.08, 1.85);
    }

    // 4C. Historic Octagonal Saheli Burj Domed Mausoleum Pavilion in each Jilaukhana Court!
    const saheli = new T.Group();
    saheli.position.set(s * 29.0, 0.14, 62.5);
    root.add(saheli);

    piece(saheli, new T.CylinderGeometry(5.2, 5.5, 0.42, 8), marbleWarm, 0, 0.21, 0);
    piece(saheli, new T.CylinderGeometry(3.45, 3.60, 4.6, 8), redSandstone, 0, 2.72, 0).castShadow = true;
    piece(saheli, new T.CylinderGeometry(3.78, 3.50, 0.32, 8), marbleWarm, 0, 5.12, 0);
    piece(saheli, new T.CylinderGeometry(3.58, 3.58, 0.36, 8), pietraMat, 0, 5.44, 0);

    for (let face = 0; face < 8; face++) {
      const fg = new T.Group();
      const fyaw = (face / 8) * Math.PI * 2 + Math.PI / 8;
      fg.rotation.y = fyaw;
      const apothem = 3.45 * Math.cos(Math.PI / 8) + 0.03;
      fg.position.set(Math.sin(fyaw) * apothem, 0.42, Math.cos(fyaw) * apothem);
      arcade(fg, 0, 0.12, 0, 1.82, 3.35, darkRecess, marbleWarm, pietraMat);
      saheli.add(fg);
    }
    const sbDrum = piece(saheli, new T.CylinderGeometry(2.15, 2.28, 0.92, 24), marbleWarm, 0, 6.05, 0);
    sbDrum.castShadow = true;
    const sbDome = piece(saheli, new T.SphereGeometry(2.32, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.62), marble, 0, 6.65, 0);
    sbDome.castShadow = true;
    piece(saheli, new T.ConeGeometry(0.18, 1.25, 10), inlayGold, 0, 9.45, 0);

    // 4 Floral Parterre Beds + Corner Blossom Trees framing each Saheli Burj Court
    for (const dx of [-6.4, 6.4]) {
      for (const dz of [-4.6, 4.6]) {
        block(marbleWarm, s * 29.0 + dx, 0.24, 62.5 + dz, 4.2, 0.24, 3.4);
        block(hedgeMat, s * 29.0 + dx, 0.39, 62.5 + dz, 3.8, 0.16, 3.0);
        addFloralUrn(s * 29.0 + dx * 0.62, 62.5 + dz * 0.62, 0.14, 0.85);
      }
    }
    addBlossomTree(s * 21.2, 56.5, 0.14, 0.95, true);
    addBlossomTree(s * 36.8, 56.5, 0.14, 0.95, false);
    addBlossomTree(s * 36.8, 68.2, 0.14, 0.95, true);
  }

  // ============================================================================
  // 5. DARWAZA-I-RAUZA FACADE ARCHES, CHARBAGH CLOISTER WALLS & NAUBAT KHANA PAVILIONS
  // ============================================================================
  for (const s of [-1, 1]) {
    for (const face of [-1, 1]) {
      const panel = new T.Group();
      panel.rotation.y = face > 0 ? 0 : Math.PI;
      panel.position.z = face * 3.24;
      gate.add(panel);
      for (const h of [0.28, 5.50]) {
        arcade(panel, s * 6.6, h, 0, 3.55, 4.45, darkRecess, marbleWarm, pietraMat);
      }
    }

    // South/West Perimeter Wall (z = 52) with blind arches & kangura battlements
    block(redSandstone, s * 25.5, 1.12, 52, 29.2, 2.24, 1.35);
    block(marbleWarm, s * 25.5, 2.30, 52, 29.6, 0.20, 1.60);
    for (let wx = 13; wx <= 37; wx += 4) {
      arcade(root, s * wx, 0.22, 51.28, 2.4, 1.72, darkRecess, marbleWarm, pietraMat);
    }

    // Octagonal Corner Watchtower Burj at (x = ±40, z = 52)
    const cornerBurj = new T.Group();
    cornerBurj.position.set(s * 40.0, 0, 52.0);
    piece(cornerBurj, new T.CylinderGeometry(2.4, 2.65, 3.6, 8), redSandstone, 0, 1.8, 0).castShadow = true;
    piece(cornerBurj, new T.CylinderGeometry(2.6, 2.45, 0.28, 8), marbleWarm, 0, 3.72, 0);
    addChhatri(cornerBurj, 0, 3.86, 0, 1.68, 2.75, marble, redSandstone);
    root.add(cornerBurj);

    // North & South Perimeter Garden Walls (x = ±40, z = -23..52) with pilasters & blind-arch gallery
    block(redSandstone, s * 40, 1.15, 14.5, 0.95, 2.30, 75);
    block(marbleWarm, s * 40, 2.36, 14.5, 1.22, 0.22, 75.4);
    for (let j = 0; j < 11; j++) {
      const wz = -19 + j * 6.6;
      if (Math.abs(wz - 34) < 5.5) continue; // opening for Naubat Khana pavilion!
      block(redSandstone, s * 40, 1.42, wz, 1.42, 2.84, 1.48);
      piece(root, new T.CylinderGeometry(0.18, 0.88, 0.78, 4), marbleWarm, s * 40, 3.16, wz);
      piece(root, new T.SphereGeometry(0.15, 8, 6), inlayGold, s * 40, 3.68, wz);
    }

    // Two-Storey Naubat Khana (Drum House) Garden Wall Pavilion at Cross-Canal Terminus (x = ±39.2, z = 34)!
    const naubat = new T.Group();
    naubat.position.set(s * 39.2, 0.14, 34.0);
    naubat.rotation.y = -s * (Math.PI / 2);
    root.add(naubat);

    box(naubat, marbleWarm, 0, 0.22, 0, 9.4, 0.44, 4.8);
    box(naubat, redSandstone, 0, 3.1, 0, 8.6, 5.4, 4.2).castShadow = true;
    box(naubat, marbleWarm, 0, 3.05, 0, 9.1, 0.24, 4.65);
    box(naubat, pietraMat, 0, 5.55, 0, 8.8, 0.36, 4.4);
    box(naubat, marble, 0, 5.90, 0, 9.2, 0.26, 4.8);

    for (const bx of [-2.6, 0, 2.6]) {
      arcade(naubat, bx, 0.46, 2.14, 1.95, 2.35, darkRecess, marbleWarm, pietraMat);
      arcade(naubat, bx, 3.22, 2.14, 1.85, 2.10, darkRecess, marble, inlayGold);
    }
    // Projecting marble Jharokha balcony overlooking the cross-canal
    box(naubat, marbleWarm, 0, 3.08, 2.55, 3.4, 0.20, 0.85);
    box(naubat, pietraMat, 0, 3.42, 2.92, 3.3, 0.46, 0.08);
    addChhatri(naubat, 0, 6.04, 0, 1.65, 2.65);
    for (const endX of [-3.4, 3.4]) {
      addChhatri(naubat, endX, 6.04, 0, 0.88, 1.55);
    }
  }

  // Open pointed arch around the Darwaza-i-Rauza passage (no opaque backing so player walks straight through!)
  for (const face of [-1, 1]) {
    const frame = new T.Group();
    gate.add(frame);
    frame.rotation.y = face > 0 ? 0 : Math.PI;
    frame.position.z = face * 3.26;
    for (const s of [-1, 1]) {
      const arch = new T.CubicBezierCurve3(
        new T.Vector3(3 * s, 4.2, 0),
        new T.Vector3(3 * s, 5.6, 0),
        new T.Vector3(1.6 * s, 6.35, 0),
        new T.Vector3(0, 6.8, 0)
      );
      const points = arch.getPoints(20).map((p) => new T.Vector2(p.x, p.y));
      points.push(new T.Vector2(3 * s, 6.8));
      piece(frame, new T.ShapeGeometry(new T.Shape(points)), redSandstone, 0, 0, 0);
      piece(frame, new T.TubeGeometry(arch, 24, 0.14, 8, false), marbleWarm, 0, 0, 0.06);
      box(frame, marbleWarm, s * 3, 2.1, 0.06, 0.28, 4.2, 0.26);
      box(frame, pietraMat, s * 3.65, 4.6, 0.06, 0.24, 9.2, 0.20);
      piece(frame, new T.TorusGeometry(0.48, 0.068, 6, 24), marbleWarm, s * 2.62, 6.7, 0.12);
      for (let j = 0; j < 8; j++) {
        box(frame, inlayGold, s * 2.62, 6.7, 0.12, 0.79, 0.07, 0.09).rotation.z = (j * Math.PI) / 8;
      }
    }
    for (const h of [8.8, 9.25]) box(frame, marbleWarm, 0, h, 0.06, 7.5, 0.16, 0.2);
    for (let j = -4; j <= 4; j++) {
      box(frame, inlayGold, j * 0.78, 8.0, 0.09, 0.34, 0.34, 0.11).rotation.z = Math.PI / 4;
    }
  }

  // ============================================================================
  // 6. COMPLETE CHARBAGH PAVED FOOTPATHS, CROSS-CANALS, BENCHES & CYPRESS ALLEYS
  // ============================================================================
  for (const s of [-1, 1]) {
    // Rich emerald base lawn underlying each Charbagh half
    block(lawnVelvet, s * 23.0, 0.06, 34.4, 31.0, 0.12, 32.2);

    // Central Reflecting-Pool Twin Herringbone Promenades (x = ±5.35, z = 18.5..50.2)
    addFootpath(s * 5.35, 34.2, 4.5, 31.8, 0.13, 0.18);

    // Symmetrical rows of slender clipped Mughal Cypress spires & glowing lanterns framing the central pool!
    for (const tz of [21.5, 25.2, 29.0, 39.0, 42.8, 46.5]) {
      addCypressTree(s * 7.85, tz, 0.14, 1.02);
    }
    for (const lz of [23.2, 44.8]) {
      addHeritageLamp(s * 3.65, lz, 0.22, 1.95);
      addMarbleBench(s * 6.55, lz, -s * (Math.PI / 2), 0.22);
      addFloralUrn(s * 6.55, lz + 2.2, 0.22, 0.92);
    }

    // East-West Raised White-Marble Cross-Canal (z = 34, x = ±5.2..±37.0) with shimmering water!
    block(marble, s * 21.1, 0.21, 34.0, 31.6, 0.26, 2.45);
    block(pietraMat, s * 21.1, 0.32, 34.0, 31.8, 0.08, 2.62);
    const crossWater = piece(root, new T.PlaneGeometry(30.8, 1.65), poolMat || turquoise, s * 21.1, 0.36, 34.0);
    crossWater.rotation.x = -Math.PI / 2;
    if (poolMat) dynamicMeshes.push(crossWater);

    // Twin Paved Footpaths flanking the East-West Cross-Canal (z = 31.6 & z = 36.4)
    addFootpath(s * 22.8, 31.6, 30.6, 2.15, 0.12, 0.16);
    addFootpath(s * 22.8, 36.4, 30.6, 2.15, 0.12, 0.16);

    // Monument-Side Promenade (z = 19.3), Gate-Side Promenade (z = 49.4), Mid-Quadrant Path (x = ±23.0) & Cloister Walk (x = ±37.8)
    addFootpath(s * 23.0, 19.3, 31.2, 2.2, 0.12, 0.16);
    addFootpath(s * 23.0, 49.4, 31.2, 2.2, 0.12, 0.16);
    addFootpath(s * 23.0, 25.4, 2.2, 10.2, 0.12, 0.16);
    addFootpath(s * 23.0, 42.9, 2.2, 10.8, 0.12, 0.16);
    addFootpath(s * 37.8, 34.3, 2.3, 31.6, 0.12, 0.16);

    // Carved marble bridge landings where mid-quadrant footpaths meet the cross-canal
    block(marbleWarm, s * 23.0, 0.28, 34.0, 2.6, 0.16, 2.8);
    addFloralUrn(s * 21.4, 31.6, 0.20, 0.88);
    addFloralUrn(s * 24.6, 31.6, 0.20, 0.88);
    addFloralUrn(s * 21.4, 36.4, 0.20, 0.88);
    addFloralUrn(s * 24.6, 36.4, 0.20, 0.88);
    addHeritageLamp(s * 36.5, 25.4, 0.20, 2.15);
    addHeritageLamp(s * 36.5, 42.9, 0.20, 2.15);
  }

  // ============================================================================
  // 7. 16 SUNKEN MUGHAL FLORAL PARTERRES (MULTI-PETAL ROSES, MARIGOLDS & JASMINE!)
  // Batched into 2 ultra-fast InstancedMeshes (foliage cushions + 3D petal clusters)
  // ============================================================================
  const parterreZones = [];
  for (const s of [-1, 1]) {
    // 4 major quadrants per side, each split into 2 sunken floral carpets = 16 formal beds!
    const xRanges = [
      [8.6, 14.9],
      [15.6, 21.5],
      [24.5, 30.2],
      [30.9, 36.2],
    ];
    const zRanges = [
      [20.8, 30.1],
      [37.9, 47.9],
    ];
    for (let xi = 0; xi < xRanges.length; xi++) {
      for (let zi = 0; zi < zRanges.length; zi++) {
        const [x0, x1] = xRanges[xi];
        const [z0, z1] = zRanges[zi];
        const cx = s * ((x0 + x1) * 0.5);
        const cz = (z0 + z1) * 0.5;
        const bw = x1 - x0;
        const bd = z1 - z0;

        // Carved sandstone & cream-marble sunken parterre kerb frame
        block(marbleWarm, cx, 0.16, z0, bw + 0.24, 0.16, 0.20);
        block(marbleWarm, cx, 0.16, z1, bw + 0.24, 0.16, 0.20);
        block(marbleWarm, s * x0, 0.16, cz, 0.20, 0.16, bd);
        block(marbleWarm, s * x1, 0.16, cz, 0.20, 0.16, bd);

        // Central carved stone octagonal floral sundial / birdbath medallion inside each parterre
        piece(root, new T.CylinderGeometry(0.58, 0.68, 0.16, 8), marbleWarm, cx, 0.18, cz);

        // Plant flowering orchard trees & corner cypresses symmetrically
        if ((xi + zi) % 2 === 0) {
          addBlossomTree(cx, cz, 0.18, 0.86, xi % 2 === 0);
        } else {
          addCypressTree(s * (x0 + 0.75), z0 + 0.75, 0.14, 0.78);
          addCypressTree(s * (x1 - 0.75), z1 - 0.75, 0.14, 0.78);
        }

        parterreZones.push({ s, x0, x1, z0, z1, cx, cz, bw, bd, paletteIdx: (xi + zi * 2) % 4 });
      }
    }
  }

  // Generate dense manicured boxwood hedges, foliage cushions & geometric floral carpets!
  const foliageRecords = [];
  const flowerRecords = [...extraFlowerClusters];

  // Authentic Mughal floral palettes:
  // 0: Damask Crimson Rose + Ivory Mogra Jasmine + Golden Genda Marigold
  // 1: Saffron Marigold + Royal Gulabi Pink Rose + Mogra Jasmine
  // 2: Royal Hibiscus Red + Golden Genda + Lavender Sadaabahar
  // 3: Gulabi Pink Rose + Saffron Marigold + Crimson Rose
  const palettes = [
    [0xd92344, 0xfff6df, 0xffc41e],
    [0xff8814, 0xf56e96, 0xfff7e4],
    [0xe63552, 0xffcb24, 0xb866e6],
    [0xf27298, 0xff941a, 0xc91e3e],
  ];
  const greenShades = [0x1f5c36, 0x2b6e3f, 0x397f42, 0x246339];

  for (const pz of parterreZones) {
    const { s, x0, x1, z0, z1, cx, cz, paletteIdx } = pz;
    const pal = palettes[paletteIdx];

    // Clipped boxwood perimeter topiary cushions framing the parterre
    const nx = Math.max(4, Math.round((x1 - x0) / 0.85));
    const nz = Math.max(5, Math.round((z1 - z0) / 0.85));
    for (let ix = 0; ix <= nx; ix++) {
      const px = s * (x0 + 0.32 + (ix / nx) * (x1 - x0 - 0.64));
      foliageRecords.push({ x: px, y: 0.24, z: z0 + 0.34, sx: 0.44, sy: 0.26, sz: 0.34, hex: 0x1e5a35 });
      foliageRecords.push({ x: px, y: 0.24, z: z1 - 0.34, sx: 0.44, sy: 0.26, sz: 0.34, hex: 0x1e5a35 });
    }
    for (let iz = 1; iz < nz; iz++) {
      const pzz = z0 + 0.34 + (iz / nz) * (z1 - z0 - 0.68);
      foliageRecords.push({ x: s * (x0 + 0.34), y: 0.24, z: pzz, sx: 0.34, sy: 0.26, sz: 0.44, hex: 0x1e5a35 });
      foliageRecords.push({ x: s * (x1 - 0.34), y: 0.24, z: pzz, sx: 0.34, sy: 0.26, sz: 0.44, hex: 0x1e5a35 });
    }

    // Dense interior Mughal geometric carpet of flower rosettes & lush leafy cushions!
    const cols = 10;
    const rows = 14;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const u = (c + 0.5) / cols;
        const v = (r + 0.5) / rows;
        const fx = s * (x0 + 0.62 + u * (x1 - x0 - 1.24));
        const fz = z0 + 0.62 + v * (z1 - z0 - 1.24);
        const distCenter = Math.hypot(fx - cx, fz - cz);
        if (distCenter < 0.72) continue; // clear central stone medallion / trunk

        // Concentric Mughal diamond/border pattern color selection
        const du = Math.abs(u - 0.5) * 2;
        const dv = Math.abs(v - 0.5) * 2;
        const ring = Math.max(du, dv) > 0.72 ? 0 : du + dv < 0.58 ? 1 : 2;
        const jitterX = Math.sin(r * 7.3 + c * 11.1) * 0.08;
        const jitterZ = Math.cos(r * 5.7 + c * 13.7) * 0.08;

        if ((r + c) % 2 === 0) {
          foliageRecords.push({
            x: fx + jitterX,
            y: 0.17,
            z: fz + jitterZ,
            sx: 0.34,
            sy: 0.18,
            sz: 0.34,
            hex: greenShades[(r + c) % greenShades.length],
          });
        }

        flowerRecords.push({
          x: fx + jitterX,
          y: 0.18 + (ring === 1 ? 0.05 : 0.02),
          z: fz + jitterZ,
          s: 0.88 + ((r * 3 + c * 5) % 4) * 0.10,
          hex: pal[ring],
        });
      }
    }
  }

  // Also fill the Jilaukhana Saheli Burj beds & City Boulevard approach planters with dense flowers!
  for (const s of [-1, 1]) {
    // Boulevard approach flower beds (z = 74.2, x = 14, 24, 34, 44)
    for (const bx of [14, 24, 34, 44]) {
      for (let ix = -5; ix <= 5; ix++) {
        for (let iz = -1; iz <= 1; iz++) {
          if (Math.abs(ix) <= 1 && iz === 0) continue;
          flowerRecords.push({
            x: s * (bx + ix * 0.58),
            y: 0.48,
            z: 74.2 + iz * 0.48,
            s: 1.02,
            hex: [0xff9818, 0xe62e4d, 0xfff4d4][(Math.abs(ix) + iz + 1) % 3],
          });
        }
      }
    }
    // Saheli Burj surrounding beds
    for (const dx of [-6.4, 6.4]) {
      for (const dz of [-4.6, 4.6]) {
        for (let ix = -3; ix <= 3; ix++) {
          for (let iz = -2; iz <= 2; iz++) {
            flowerRecords.push({
              x: s * 29.0 + dx + ix * 0.48,
              y: 0.46,
              z: 62.5 + dz + iz * 0.48,
              s: 0.96,
              hex: [0xee3b5b, 0xffbe22, 0xfff6e0][(Math.abs(ix) + Math.abs(iz)) % 3],
            });
          }
        }
      }
    }
  }

  const dummy = new T.Object3D();
  const color = new T.Color();

  // InstancedMesh 1: Velvety Foliage Cushions & Boxwood Topiary Borders (1 draw call!)
  const cushionGeo = new T.IcosahedronGeometry(1, 1);
  const cushionMesh = new T.InstancedMesh(
    cushionGeo,
    new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86 }),
    foliageRecords.length
  );
  cushionMesh.receiveShadow = true;
  for (let i = 0; i < foliageRecords.length; i++) {
    const r = foliageRecords[i];
    dummy.position.set(r.x, r.y, r.z);
    dummy.scale.set(r.sx, r.sy, r.sz);
    dummy.rotation.set(0, (i * 1.37) % (Math.PI * 2), 0);
    dummy.updateMatrix();
    cushionMesh.setMatrixAt(i, dummy.matrix);
    cushionMesh.setColorAt(i, color.setHex(r.hex));
  }
  cushionMesh.instanceMatrix.needsUpdate = true;
  if (cushionMesh.instanceColor) cushionMesh.instanceColor.needsUpdate = true;
  root.add(cushionMesh);

  // InstancedMesh 2: Multi-Petal 3D Flower Rosette Clusters (1 draw call for ~3,100 clusters = ~9,300 blooms!)
  const flowerClusterGeo = createFlowerClusterGeo();
  const blooms = new T.InstancedMesh(
    flowerClusterGeo,
    new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.58, metalness: 0.04 }),
    flowerRecords.length
  );
  for (let i = 0; i < flowerRecords.length; i++) {
    const r = flowerRecords[i];
    dummy.position.set(r.x, r.y, r.z);
    dummy.scale.setScalar(r.s);
    dummy.rotation.set(0, (i * 2.399) % (Math.PI * 2), 0);
    dummy.updateMatrix();
    blooms.setMatrixAt(i, dummy.matrix);
    blooms.setColorAt(i, color.setHex(r.hex));
  }
  blooms.instanceMatrix.needsUpdate = true;
  if (blooms.instanceColor) blooms.instanceColor.needsUpdate = true;
  root.add(blooms);

  return { dynamicMeshes };
}
