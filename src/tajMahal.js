import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { bake } from './cityBatches.js';
import { site } from './tajSite.js';
import { buildGardens, arcade } from './charbagh.js';

/**
 * Museum-Grade High-Poly Sculpted Makrana White Marble Taj Mahal Monument Complex:
 * - Double Riverfront Chabutra Terrace with blind-arch Tahkhana galleries & riverfront Burj bastions
 * - Hasht-Bihisht Mausoleum sculpted on ALL 8 FACES (4 grand Pishtaqs + 4 chamfered 45° double-iwan corners)
 * - Chamfered octagonal pietra-dura parapet, lotus kangura cresting & full-height fluted Guldasta spires
 * - 48-segment bulbous Onion Dome, Padmakosha inverted lotus cap & golden Kalash with Crescent Moon finial
 * - 4 ornate octagonal Chhatris with cusped arches & jali screens + 4 outward-leaning 3-balcony Minarets
 * - Richly detailed Red-Sandstone & White-Marble Mosque (West) & Jawab (East) with inlaid Sahn prayer courts
 * - Full 16-parterre Mughal Charbagh floral gardens, footpaths, Jilaukhana cloisters & Saheli Burj pavilions
 */
function createVeinedMarbleTextures() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  const b = document.createElement('canvas');
  b.width = 256;
  b.height = 256;
  const bctx = b.getContext('2d');

  ctx.fillStyle = '#f8f4ec';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#c8c8c8';
  bctx.fillRect(0, 0, 256, 256);

  // Subtle translucent Makrana marble veins
  for (let i = 0; i < 24; i++) {
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(186, 172, 152, 0.24)' : 'rgba(212, 198, 178, 0.22)';
    ctx.lineWidth = 0.8 + (i % 3) * 0.6;
    ctx.beginPath();
    const sy = ((i * 37) % 256);
    const c1 = ((i * 53) % 44) - 22;
    const c2 = ((i * 71) % 44) - 22;
    ctx.moveTo(0, sy);
    ctx.bezierCurveTo(85, sy + c1, 170, sy + c2, 256, sy + (c1 - c2) * 0.4);
    ctx.stroke();
  }

  // Fine coursed Makrana ashlar block joints + subtle relief bevel
  ctx.strokeStyle = 'rgba(176, 160, 138, 0.26)';
  ctx.lineWidth = 1;
  bctx.strokeStyle = '#787878';
  bctx.lineWidth = 1.5;
  for (let y = 0; y < 256; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
    bctx.beginPath();
    bctx.moveTo(0, y);
    bctx.lineTo(256, y);
    bctx.stroke();

    const off = (y / 32) % 2 === 0 ? 0 : 32;
    for (let x = off; x < 256; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 32);
      ctx.stroke();
      bctx.beginPath();
      bctx.moveTo(x, y);
      bctx.lineTo(x, y + 32);
      bctx.stroke();
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 3);
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 3);
  return { map, bumpMap };
}

function createPietraDuraTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f6f1e7';
  ctx.fillRect(0, 0, 256, 64);

  // Double black onyx calligraphy / inlay border lines
  ctx.strokeStyle = '#251f1d';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, 252, 60);
  ctx.strokeStyle = '#b98932';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(6, 6, 244, 52);

  // Undulating malachite & jade vine wave
  ctx.strokeStyle = '#1f6a46';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x <= 256; x += 4) {
    const y = 32 + Math.sin((x / 32) * Math.PI) * 11;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Carnelian poppies, lapis lilies, turquoise leaves & gold buds
  for (let x = 16; x < 256; x += 32) {
    ctx.strokeStyle = '#266847';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(x, 32, 12, 0, Math.PI * 2);
    ctx.stroke();

    // 6-petal carnelian poppy
    ctx.fillStyle = '#c8372d';
    for (let p = 0; p < 6; p++) {
      const a = (p / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 4.2, 32 + Math.sin(a) * 4.2, 3.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#e2b544';
    ctx.beginPath();
    ctx.arc(x, 32, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Lapis lazuli side florets
    ctx.fillStyle = '#224c96';
    ctx.beginPath();
    ctx.arc(x - 11, 32, 2.6, 0, Math.PI * 2);
    ctx.arc(x + 11, 32, 2.6, 0, Math.PI * 2);
    ctx.fill();

    // Malachite top/bottom leaves
    ctx.fillStyle = '#2c7d53';
    ctx.beginPath();
    ctx.arc(x, 18, 2.4, 0, Math.PI * 2);
    ctx.arc(x, 46, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCalligraphyFrameTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f7f2e8';
  ctx.fillRect(0, 0, 64, 256);
  ctx.strokeStyle = '#1f1b19';
  ctx.lineWidth = 3;
  ctx.strokeRect(3, 2, 58, 252);
  ctx.strokeStyle = '#8b6932';
  ctx.lineWidth = 1;
  ctx.strokeRect(8, 6, 48, 244);

  // Stylized rhythmic Thuluth calligraphy / arabesque black-marble inlay strokes
  ctx.strokeStyle = '#221d1b';
  ctx.fillStyle = '#221d1b';
  for (let y = 16; y < 244; y += 22) {
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(16, y + 12);
    ctx.bezierCurveTo(22, y - 2, 42, y + 18, 48, y + 3);
    ctx.stroke();

    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(22, y + 15);
    ctx.lineTo(22, y + 1);
    ctx.moveTo(38, y + 14);
    ctx.lineTo(38, y + 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(30, y + 3, 1.8, 0, Math.PI * 2);
    ctx.arc(44, y + 13, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRedSandstoneTextures() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  const b = document.createElement('canvas');
  b.width = 256;
  b.height = 256;
  const bctx = b.getContext('2d');

  ctx.fillStyle = '#8b3a28';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#5c5c5c';
  bctx.fillRect(0, 0, 256, 256);

  const rows = 8;
  const rh = 256 / rows;
  const cw = 64;
  for (let r = 0; r < rows; r++) {
    const off = r % 2 === 0 ? 0 : 32;
    for (let col = -1; col <= 4; col++) {
      const x = col * cw + off;
      const y = r * rh;
      const v = ((r * 17 + col * 31) & 15) / 15;
      const cr = Math.round(154 + v * 22);
      const cg = Math.round(67 + v * 14);
      const cb = Math.round(48 + v * 11);
      ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
      ctx.fillRect(x + 1.5, y + 1.5, cw - 3, rh - 3);

      ctx.fillStyle = 'rgba(255, 224, 196, 0.12)';
      ctx.fillRect(x + 1.5, y + 1.5, cw - 3, 2.5);
      ctx.fillStyle = 'rgba(38, 12, 8, 0.18)';
      ctx.fillRect(x + 1.5, y + rh - 4, cw - 3, 2.5);

      const bv = Math.round(176 + v * 52);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x + 2, y + 2, cw - 4, rh - 4);
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 2);
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 2);
  return { map, bumpMap };
}

export function buildTajMahal(scene, register, { groundY = 0, platforms = [] } = {}) {
  const { x, z, scale, yaw } = site;
  const addCollider = (cx, cz, w, d, h, roof) =>
    register?.(x - (cz - z) * scale, z + (cx - x) * scale, d * scale, w * scale, groundY + h * scale, roof);

  const root = new THREE.Group();
  root.name = 'TajMahalComplex';
  root.position.set(x, groundY, z);
  root.rotation.y = yaw;
  root.userData.noCull = true;
  scene.add(root);

  const { map: marbleTex, bumpMap: marbleBump } = createVeinedMarbleTextures();
  const pietraTex = createPietraDuraTexture();
  const calligTex = createCalligraphyFrameTexture();
  const { map: sandTex, bumpMap: sandBump } = createRedSandstoneTextures();

  const marble = new THREE.MeshPhysicalMaterial({ name:'marble',
    color: 0xfcf8f1,
    map: marbleTex,
    bumpMap: marbleBump,
    bumpScale: 0.04,
    roughness: 0.25,
    metalness: 0.05,
    clearcoat: 0.48,
    clearcoatRoughness: 0.22,
  });
  const pietraMat = new THREE.MeshStandardMaterial({ name:'pietraMat',
    map: pietraTex,
    roughness: 0.36,
    metalness: 0.14,
  });
  const calligMat = new THREE.MeshStandardMaterial({ name:'calligMat',
    map: calligTex,
    roughness: 0.34,
    metalness: 0.10,
  });
  const marbleWarm = new THREE.MeshStandardMaterial({ name:'marbleWarm',
    color: 0xede3d4,
    map: marbleTex,
    bumpMap: marbleBump,
    bumpScale: 0.03,
    roughness: 0.38,
    metalness: 0.07,
  });
  const redSandstone = new THREE.MeshStandardMaterial({
    color: 0xb8553d,
    map: sandTex,
    bumpMap: sandBump,
    bumpScale: 0.12,
    roughness: 0.74,
    metalness: 0.05,
  });
  const darkRecess = new THREE.MeshStandardMaterial({ color: 0x251e1c, roughness: 0.86, metalness: 0.08 });
  const inlayGold = new THREE.MeshStandardMaterial({ color: 0xefc254, roughness: 0.22, metalness: 0.88 });
  const inlayDark = new THREE.MeshStandardMaterial({ color: 0x362f2c, roughness: 0.60, metalness: 0.20 });
  const cypressMat = new THREE.MeshStandardMaterial({ name:'cypressMat', color: 0x1a4b28, roughness: 0.82, metalness: 0.02 });
  const glowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd47e).multiplyScalar(1.55) });

  // Animated shimmering Charbagh reflecting pool water
  const poolTime = { value: 0 };
  const poolMat = new THREE.ShaderMaterial({
    uniforms: { uTime: poolTime },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float w = 0.5 + 0.5 * sin(vUv.y * 46.0 - uTime * 2.2 + sin(vUv.x * 18.0 + uTime * 0.7) * 1.35);
        float rip = 0.5 + 0.5 * cos(vUv.x * 32.0 + uTime * 1.6 - vUv.y * 14.0);
        vec3 deep = vec3(0.11, 0.44, 0.54);
        vec3 sky = vec3(0.78, 0.91, 0.98);
        vec3 col = mix(deep, sky, 0.42 + w * 0.16 + rip * 0.08);
        gl_FragColor = vec4(col, 0.35);
      }
    `,
    transparent: true,
    depthWrite: false,
  });

  // High-poly bulbous Mughal onion dome profile (48 radial segments!)
  function createOnionDomeGeo(radius, height, radialSegs = 48) {
    const pts = [];
    const segs = 26;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const y = t * height;
      let r;
      if (t < 0.33) {
        r = radius * (0.77 + 0.23 * Math.sin((t / 0.33) * Math.PI * 0.5));
      } else {
        const u = (t - 0.33) / 0.67;
        r = radius * Math.pow(Math.max(0, Math.cos(u * Math.PI * 0.5)), 1.30);
      }
      pts.push(new THREE.Vector2(Math.max(0.01, r), y));
    }
    return new THREE.LatheGeometry(pts, radialSegs);
  }

  // Helper: authentic Mughal Kalash spire with 3 kumbha spheres & optional crescent moon
  function addKalashFinial(parent, py, totalH = 3.8, withCrescent = false) {
    const s = totalH / 3.8;
    const lotusCap = new THREE.Mesh(new THREE.ConeGeometry(1.45 * s, 0.95 * s, 20), marbleWarm);
    lotusCap.rotation.x = Math.PI;
    lotusCap.position.y = py + 0.28 * s;

    const amla = new THREE.Mesh(new THREE.TorusGeometry(0.58 * s, 0.18 * s, 10, 20), inlayGold);
    amla.rotation.x = Math.PI / 2;
    amla.position.y = py + 0.65 * s;

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.09 * s, 0.20 * s, 3.6 * s, 12), inlayGold);
    shaft.position.y = py + 2.35 * s;

    const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.56 * s, 16, 12), inlayGold);
    b1.position.y = py + 1.32 * s;
    const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.40 * s, 14, 10), inlayGold);
    b2.position.y = py + 2.48 * s;
    const b3 = new THREE.Mesh(new THREE.SphereGeometry(0.24 * s, 12, 10), inlayGold);
    b3.position.y = py + 3.55 * s;

    parent.add(lotusCap, amla, shaft, b1, b2, b3);

    if (withCrescent) {
      // Iconic horizontal Mughal golden crescent moon cradling the finial tip
      const crescent = new THREE.Mesh(
        new THREE.TorusGeometry(0.48 * s, 0.085 * s, 8, 20, Math.PI * 1.18),
        inlayGold
      );
      crescent.rotation.z = Math.PI * 0.91;
      crescent.position.y = py + 3.22 * s;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.11 * s, 0.55 * s, 8), inlayGold);
      tip.position.y = py + 4.18 * s;
      parent.add(crescent, tip);
    }
  }

  // Helper: ornate 8-pillared Mughal Chhatri dome kiosk with cusped arch brackets, jali rails & chhajja eaves
  function addChhatri(parent, px, py, pz, r = 2.0, h = 3.8, domeMat = marble, colMat = marble) {
    const g = new THREE.Group();
    g.position.set(px, py, pz);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.14, r * 1.22, 0.44, 8), marbleWarm);
    base.position.y = 0.22;
    g.add(base);

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const na = ((i + 1) / 8) * Math.PI * 2;
      const cx = Math.cos(a) * r * 0.88;
      const cz = Math.sin(a) * r * 0.88;

      // Faceted Mughal column with base & lotus capital
      const colBase = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.32), marbleWarm);
      colBase.position.set(cx, 0.56, cz);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, h - 0.35, 8), colMat);
      col.position.set(cx, 0.44 + h * 0.5, cz);
      col.castShadow = true;
      const colCap = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.14, 0.28, 8), marbleWarm);
      colCap.position.set(cx, 0.32 + h, cz);
      g.add(colBase, col, colCap);

      // Low pierced marble jali balustrade & top scalloped arch bracket between columns
      const mx = (Math.cos(a) + Math.cos(na)) * 0.5 * r * 0.88;
      const mz = (Math.sin(a) + Math.sin(na)) * 0.5 * r * 0.88;
      const chord = 2 * r * 0.88 * Math.sin(Math.PI / 8);
      const edgeYaw = -((i + 0.5) / 8) * Math.PI * 2 + Math.PI / 2;

      if (i % 2 === 1) {
        const lowRail = new THREE.Mesh(new THREE.BoxGeometry(chord * 0.82, 0.42, 0.08), marbleWarm);
        lowRail.position.set(mx, 0.65, mz);
        lowRail.rotation.y = edgeYaw;
        g.add(lowRail);
      }

      const archBeam = new THREE.Mesh(new THREE.BoxGeometry(chord * 0.96, 0.34, 0.14), colMat);
      archBeam.position.set(mx, 0.24 + h, mz);
      archBeam.rotation.y = edgeYaw;
      g.add(archBeam);
    }

    // Sloped overhanging Chhajja eaves + octagonal pietra-dura drum + bulbous dome
    const eaves = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.02, r * 1.42, 0.42, 8), marbleWarm);
    eaves.position.y = 0.55 + h;
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.90, r * 0.94, 0.68, 24), domeMat);
    drum.position.y = 0.98 + h;
    const drumTrim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.93, r * 0.93, 0.18, 24), pietraMat);
    drumTrim.position.y = 1.02 + h;

    const domeH = r * 1.66;
    const dome = new THREE.Mesh(createOnionDomeGeo(r * 1.05, domeH, 32), domeMat);
    dome.position.y = 1.28 + h;
    dome.castShadow = true;

    g.add(eaves, drum, drumTrim, dome);
    addKalashFinial(g, 1.26 + h + domeH, r * 0.82, false);
    parent.add(g);
  }

  // Helper: fluted Guldasta pinnacle spire with lotus capital & golden finial
  function addGuldasta(parent, px, py, pz, height, radius = 0.19) {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.88, radius * 1.05, height, 10), marble);
    shaft.position.set(px, py + height * 0.5, pz);
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.18, radius * 0.28, 6, 12), inlayGold);
    ring1.rotation.x = Math.PI / 2;
    ring1.position.set(px, py + height + 0.08, pz);
    const bud = new THREE.Mesh(createOnionDomeGeo(radius * 1.45, radius * 2.5, 14), marbleWarm);
    bud.position.set(px, py + height + 0.12, pz);
    const spike = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.55, radius * 3.4, 8), inlayGold);
    spike.position.set(px, py + height + radius * 2.5 + radius * 1.6, pz);
    parent.add(shaft, ring1, bud, spike);
  }

  // ============================================================================
  // 1. WIDE RED SANDSTONE RIVERFRONT TERRACE (CHABUTRA), BASTIONS & TAHKHANA
  // ============================================================================
  const outerTerrace = new THREE.Mesh(new THREE.BoxGeometry(80, 0.65, 42), redSandstone);
  outerTerrace.position.set(0, 0.325, -2.5);
  outerTerrace.receiveShadow = true;
  root.add(outerTerrace);

  // White marble inlay kerb framing the entire 80 x 42 red-sandstone terrace
  const terraceTrim = new THREE.Mesh(new THREE.BoxGeometry(80.4, 0.12, 42.4), marbleWarm);
  terraceTrim.position.set(0, 0.64, -2.5);
  root.add(terraceTrim);

  // Twin Garden-to-Terrace Flanking Sandstone Staircases (x = ±21, z = 18.8)
  for (const sx of [-21, 21]) {
    for (let st = 0; st < 3; st++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.22, 0.65), redSandstone);
      step.position.set(sx, 0.15 + st * 0.18, 19.6 - st * 0.55);
      const tread = new THREE.Mesh(new THREE.BoxGeometry(5.64, 0.05, 0.68), marbleWarm);
      tread.position.set(sx, 0.26 + st * 0.18, 19.6 - st * 0.55);
      root.add(step, tread);
    }
  }

  // Twin Octagonal Riverfront Corner Burj Bastions & Chhatris overlooking the Yamuna (x = ±39.5, z = -23.2)
  for (const sx of [-39.5, 39.5]) {
    const burj = new THREE.Group();
    burj.position.set(sx, 0, -23.2);
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.5, 3.8, 8), redSandstone);
    tower.position.y = 1.6;
    tower.castShadow = true;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(3.45, 3.25, 0.34, 8), marbleWarm);
    crown.position.y = 3.55;
    burj.add(tower, crown);
    addChhatri(burj, 0, 3.7, 0, 2.05, 3.1, marble, redSandstone);
    root.add(burj);
  }

  // Riverfront low carved sandstone parapet along z = -23.3
  const riverParapet = new THREE.Mesh(new THREE.BoxGeometry(73, 0.72, 0.48), redSandstone);
  riverParapet.position.set(0, 1.0, -23.25);
  const riverCapping = new THREE.Mesh(new THREE.BoxGeometry(73.4, 0.14, 0.58), marbleWarm);
  riverCapping.position.set(0, 1.4, -23.25);
  root.add(riverParapet, riverCapping);

  // Raised White Makrana Marble Plinth (36 x 36 x 2.8m) with Tahkhana Blind-Arch Frieze!
  const marblePlinth = new THREE.Mesh(new THREE.BoxGeometry(36, 2.8, 36), marble);
  marblePlinth.position.set(0, 2.05, -2.5);
  marblePlinth.castShadow = true;
  marblePlinth.receiveShadow = true;
  root.add(marblePlinth);

  const plinthBaseMould = new THREE.Mesh(new THREE.BoxGeometry(36.6, 0.28, 36.6), marbleWarm);
  plinthBaseMould.position.set(0, 0.79, -2.5);
  const plinthCornice = new THREE.Mesh(new THREE.BoxGeometry(36.8, 0.36, 36.8), marbleWarm);
  plinthCornice.position.set(0, 3.45, -2.5);
  const plinthInlay = new THREE.Mesh(new THREE.BoxGeometry(36.45, 0.22, 36.45), pietraMat);
  plinthInlay.position.set(0, 3.22, -2.5);
  root.add(plinthBaseMould, plinthCornice, plinthInlay);

  // Tahkhana Blind-Arch Niches carved along all 4 vertical faces of the 36m Marble Plinth
  for (let side = 0; side < 4; side++) {
    const faceG = new THREE.Group();
    faceG.rotation.y = (side * Math.PI) / 2;
    faceG.position.set(
      Math.sin((side * Math.PI) / 2) * 18.04,
      0.92,
      -2.5 + Math.cos((side * Math.PI) / 2) * 18.04
    );
    for (let k = -4; k <= 4; k++) {
      // Leave central opening on +Z face (side === 0) for the Grand Staircase
      if (side === 0 && Math.abs(k) <= 1) continue;
      arcade(faceG, k * 3.35, 0.08, 0, 2.15, 1.88, darkRecess, marbleWarm, pietraMat);
    }
    root.add(faceG);
  }

  // Octagonal Projected Corner Pedestals under the 4 Minarets
  for (const [mx, mz] of [[-15.6, -18.0], [15.6, -18.0], [-15.6, 13.0], [15.6, 13.0]]) {
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(3.15, 3.35, 2.95, 8), marble);
    ped.position.set(mx, 2.12, mz);
    const pedCap = new THREE.Mesh(new THREE.CylinderGeometry(3.38, 3.2, 0.34, 8), marbleWarm);
    pedCap.position.set(mx, 3.48, mz);
    root.add(ped, pedCap);
  }

  // Grand Front Staircase ascending the Marble Plinth with flanked stepped balustrades
  for (let i = 0; i < 6; i++) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.45, 0.72), marbleWarm);
    st.position.set(0, 0.88 + i * 0.44, 18.2 - i * 0.62);
    root.add(st);
  }
  for (const sx of [-4.85, 4.85]) {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.35, 4.4), marble);
    cheek.position.set(sx, 1.95, 16.65);
    cheek.rotation.x = 0.56;
    const newel = new THREE.Mesh(new THREE.BoxGeometry(0.58, 1.25, 0.58), marbleWarm);
    newel.position.set(sx, 1.28, 18.55);
    const newelOrb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), inlayGold);
    newelOrb.position.set(sx, 2.02, 18.55);
    root.add(cheek, newel, newelOrb);
  }

  // ============================================================================
  // 2. MAIN CHAMFERED OCTAGONAL MAUSOLEUM (HASHT-BIHISHT — ALL 8 FACES SCULPTED!)
  // ============================================================================
  const maus = new THREE.Group();
  maus.position.set(0, 3.45, -2.5);
  root.add(maus);

  const hs = 11.2;
  const ch = 3.2;
  const makeOctShape = (pad = 0) => {
    const s = hs + pad;
    const c = ch + pad * 0.414;
    const sh = new THREE.Shape();
    sh.moveTo(-s + c, -s);
    sh.lineTo(s - c, -s);
    sh.lineTo(s, -s + c);
    sh.lineTo(s, s - c);
    sh.lineTo(s - c, s);
    sh.lineTo(-s + c, s);
    sh.lineTo(-s, s - c);
    sh.lineTo(-s, -s + c);
    sh.closePath();
    return sh;
  };

  const mGeo = new THREE.ExtrudeGeometry(makeOctShape(0), {
    depth: 11.8,
    bevelEnabled: true,
    bevelThickness: 0.22,
    bevelSize: 0.18,
    bevelSegments: 3,
  });
  mGeo.rotateX(-Math.PI / 2);
  const mBody = new THREE.Mesh(mGeo, marble);
  mBody.castShadow = true;
  mBody.receiveShadow = true;
  maus.add(mBody);

  // Authentic Chamfered Octagonal Roof Cornice, Pietra-Dura Frieze & Parapet (zero square corner overhang!)
  const friezeGeo = new THREE.ExtrudeGeometry(makeOctShape(0.24), { depth: 0.48, bevelEnabled: false });
  friezeGeo.rotateX(-Math.PI / 2);
  const mFrieze = new THREE.Mesh(friezeGeo, pietraMat);
  mFrieze.position.y = 11.62;

  const corniceGeo = new THREE.ExtrudeGeometry(makeOctShape(0.46), { depth: 0.34, bevelEnabled: false });
  corniceGeo.rotateX(-Math.PI / 2);
  const mCornice = new THREE.Mesh(corniceGeo, marbleWarm);
  mCornice.position.y = 12.08;

  const parapetGeo = new THREE.ExtrudeGeometry(makeOctShape(0.30), { depth: 0.56, bevelEnabled: false });
  parapetGeo.rotateX(-Math.PI / 2);
  const mParapet = new THREE.Mesh(parapetGeo, marble);
  mParapet.position.y = 12.40;
  maus.add(mFrieze, mCornice, mParapet);

  // 8 Full-Height Corner Guldasta Colonnettes at all 8 vertices of the chamfered octagon!
  const octVerts = [
    [-hs + ch, -hs], [hs - ch, -hs], [hs, -hs + ch], [hs, hs - ch],
    [hs - ch, hs], [-hs + ch, hs], [-hs, hs - ch], [-hs, -hs + ch],
  ];
  for (const [vx, vz] of octVerts) {
    addGuldasta(maus, vx * 1.018, 0.1, vz * 1.018, 13.6, 0.18);
  }

  const latticeGeo = new THREE.BoxGeometry(0.048, 0.54, 0.05);

  // 4 Grand Monumental Cardinal Pishtaq Entrance Arches (North/South/East/West)
  for (let side = 0; side < 4; side++) {
    const pGroup = new THREE.Group();
    pGroup.rotation.y = (side * Math.PI) / 2;
    pGroup.position.set(Math.sin((side * Math.PI) / 2) * hs, 0, Math.cos((side * Math.PI) / 2) * hs);

    // Pierced marble Jali screens on upper & lower galleries and central sanctum window
    for (const [cx, cy, cz, cols] of [
      [0, 7.35, 0.815, 12],
      [-6.35, 1.0, 0.34, 4],
      [6.35, 1.0, 0.34, 4],
      [-6.35, 6.4, 0.34, 4],
      [6.35, 6.4, 0.34, 4],
    ]) {
      for (let i = 0; i < cols; i++) {
        for (let j = 0; j < 3; j++) {
          for (const sign of [-1, 1]) {
            const bar = new THREE.Mesh(latticeGeo, marbleWarm);
            bar.position.set(cx + (i - (cols - 1) / 2) * 0.38, cy + j * 0.38, cz);
            bar.rotation.z = (sign * Math.PI) / 4;
            pGroup.add(bar);
          }
        }
      }
      for (const dy of [-0.24, 1.0]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(cols * 0.38 + 0.18, 0.13, 0.20), marble);
        rail.position.set(cx, cy + dy, cz);
        pGroup.add(rail);
      }
    }

    // Carved pietra-dura spandrel arabesque medallions above the main iwan arch
    for (const s of [-1, 1]) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.74, 28), inlayGold);
      ring.position.set(s * 2.78, 12.53, 0.79);
      pGroup.add(ring);
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        const petal = new THREE.Mesh(new THREE.CircleGeometry(0.19, 10), inlayDark);
        petal.scale.y = 0.40;
        petal.rotation.z = a;
        petal.position.set(s * 2.78 + 0.37 * Math.cos(a), 12.53 + 0.37 * Math.sin(a), 0.793);
        pGroup.add(petal);
      }
    }

    const frame = new THREE.Mesh(new THREE.BoxGeometry(9.2, 14.7, 1.35), marble);
    frame.position.y = 7.35;
    frame.castShadow = true;
    pGroup.add(frame);

    // Pishtaq crown frieze, lotus kangura cresting & black-marble calligraphy portal frame!
    const topFrieze = new THREE.Mesh(new THREE.BoxGeometry(8.9, 0.68, 1.42), pietraMat);
    topFrieze.position.y = 14.12;
    const topCap = new THREE.Mesh(new THREE.BoxGeometry(9.45, 0.28, 1.52), marbleWarm);
    topCap.position.y = 14.68;
    const calligTop = new THREE.Mesh(new THREE.BoxGeometry(7.9, 0.48, 0.08), calligMat);
    calligTop.position.set(0, 13.45, 0.72);
    pGroup.add(topFrieze, topCap, calligTop);

    // Ornamental lotus kangura merlons crowning the Pishtaq crest
    for (let k = -8; k <= 8; k++) {
      const merlon = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.46, 6), marble);
      merlon.position.set(k * 0.50, 15.02, 0.62);
      pGroup.add(merlon);
    }

    arcade(pGroup, 0, 0.25, 0.70, 6.8, 12.6, darkRecess, marbleWarm, pietraMat);
    arcade(pGroup, 0, 0.27, 0.81, 3.05, 5.9, inlayDark, inlayGold, marbleWarm);
    arcade(pGroup, 0, 7.12, 0.78, 2.85, 3.9, inlayDark, marbleWarm, inlayGold);

    // Flanking two-tier Nashiman arched niches on left & right of Pishtaq
    for (const sx of [-6.35, 6.35]) {
      for (const y of [0.38, 5.78]) {
        arcade(pGroup, sx, y, 0.24, 2.42, 4.68, darkRecess, marbleWarm, pietraMat);
      }
      // Dado marble relief panel below lower niche
      const dado = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.55, 0.10), pietraMat);
      dado.position.set(sx, 5.38, 0.23);
      pGroup.add(dado);
    }

    // Twin calligraphy & pietra-dura vertical bands framing the Pishtaq
    for (const s of [-1, 1]) {
      const calligSide = new THREE.Mesh(new THREE.BoxGeometry(0.46, 13.3, 0.08), calligMat);
      calligSide.position.set(s * 3.88, 6.85, 0.72);
      const vine = new THREE.Mesh(new THREE.BoxGeometry(0.28, 14.1, 0.07), pietraMat);
      vine.position.set(s * 4.34, 7.2, 0.715);
      pGroup.add(calligSide, vine);
      for (let j = 0; j < 10; j++) {
        const rosette = new THREE.Mesh(new THREE.CircleGeometry(0.11, 8), inlayGold);
        rosette.position.set(s * 4.12, 1.0 + j * 1.32, 0.76);
        pGroup.add(rosette);
      }
    }

    // Towering twin Guldasta spires crowning the Pishtaq corners
    for (const sx of [-4.62, 4.62]) {
      addGuldasta(pGroup, sx, 0.1, 0.64, 15.8, 0.21);
    }
    maus.add(pGroup);
  }

  // 4 Chamfered 45° Corner Facades — Stacked Double-Storey Recessed Iwans & Jali Balconies!
  const diagDist = hs - ch * 0.5; // midpoint along x & z of each 45° chamfer bevel (9.6, 9.6)
  for (let cIdx = 0; cIdx < 4; cIdx++) {
    const yaw45 = Math.PI / 4 + (cIdx * Math.PI) / 2;
    const cGroup = new THREE.Group();
    cGroup.rotation.y = yaw45;
    cGroup.position.set(Math.sin(yaw45) * Math.SQRT2 * diagDist, 0, Math.cos(yaw45) * Math.SQRT2 * diagDist);

    // Subtle raised marble frame panel flush on the 4.52m-wide 45° bevel face
    const bevelPanel = new THREE.Mesh(new THREE.BoxGeometry(4.28, 11.6, 0.28), marble);
    bevelPanel.position.set(0, 5.8, 0.06);
    cGroup.add(bevelPanel);

    for (const [ny, nh] of [[0.42, 4.55], [5.85, 4.55]]) {
      arcade(cGroup, 0, ny, 0.24, 2.56, nh, darkRecess, marbleWarm, pietraMat);
      // Projecting marble gallery sill + pierced jali railing
      const sill = new THREE.Mesh(new THREE.BoxGeometry(2.92, 0.18, 0.36), marbleWarm);
      sill.position.set(0, ny + 0.06, 0.30);
      const jali = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.52, 0.07), pietraMat);
      jali.position.set(0, ny + 0.40, 0.34);
      cGroup.add(sill, jali);
    }

    const midBand = new THREE.Mesh(new THREE.BoxGeometry(3.65, 0.48, 0.22), pietraMat);
    midBand.position.set(0, 5.38, 0.18);
    const topBand = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.46, 0.22), pietraMat);
    topBand.position.set(0, 11.15, 0.18);
    cGroup.add(midBand, topBand);

    maus.add(cGroup);
  }

  // ============================================================================
  // 3. DOUBLE-ONION MAIN MARBLE DOME, LOTUS DRUM & GOLDEN CRESCENT KALASH!
  // ============================================================================
  const drumBase = new THREE.Mesh(new THREE.CylinderGeometry(6.35, 6.55, 0.72, 40), marbleWarm);
  drumBase.position.y = 12.6;
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(5.88, 6.18, 5.0, 44), marble);
  drum.position.y = 14.6;
  drum.castShadow = true;

  const drumInlayLower = new THREE.Mesh(new THREE.CylinderGeometry(6.14, 6.20, 0.62, 44), pietraMat);
  drumInlayLower.position.y = 13.35;
  const drumInlayUpper = new THREE.Mesh(new THREE.CylinderGeometry(5.94, 5.96, 0.66, 44), pietraMat);
  drumInlayUpper.position.y = 16.35;

  const drumBand = new THREE.Mesh(new THREE.TorusGeometry(6.04, 0.22, 10, 44), inlayGold);
  drumBand.rotation.x = Math.PI / 2;
  drumBand.position.y = 16.92;

  // Sculpted collar of 48 alternating marble & gold lotus petals around the dome base
  for (let j = 0; j < 48; j++) {
    const angle = (j * Math.PI) / 24;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(1, 7, 6), j % 2 ? marbleWarm : inlayGold);
    leaf.scale.set(0.24, 0.92, 0.12);
    leaf.position.set(Math.sin(angle) * 6.02, 15.52, Math.cos(angle) * 6.02);
    leaf.rotation.y = angle;
    maus.add(leaf);
  }

  const mainDome = new THREE.Mesh(createOnionDomeGeo(7.12, 11.55, 48), marble);
  mainDome.position.y = 16.85;
  mainDome.castShadow = true;

  // Fluted Padmakosha (24-petal inverted lotus crown) + towering Golden Crescent Kalash
  for (let j = 0; j < 24; j++) {
    const angle = (j * Math.PI) / 12;
    const petal = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.35, 6), j % 2 === 0 ? marbleWarm : inlayGold);
    petal.rotation.x = Math.PI * 0.86;
    petal.position.set(Math.sin(angle) * 1.25, 27.95, Math.cos(angle) * 1.25);
    petal.rotation.y = angle;
    maus.add(petal);
  }
  maus.add(drumBase, drum, drumInlayLower, drumInlayUpper, drumBand, mainDome);
  addKalashFinial(maus, 28.25, 4.75, true);

  // 4 Flanking Corner Chhatri Dome Kiosks around main dome
  for (const [cx, cz] of [[-7.2, -7.2], [7.2, -7.2], [-7.2, 7.2], [7.2, 7.2]]) {
    addChhatri(maus, cx, 12.62, cz, 2.18, 3.85);
  }

  // ============================================================================
  // 4. FOUR TALL TAPERED OUTWARD-LEANING 3-BALCONY CORNER MINARETS
  // ============================================================================
  for (const [mx, mz] of [[-15.6, -18.0], [15.6, -18.0], [-15.6, 13.0], [15.6, 13.0]]) {
    const min = new THREE.Group();
    min.position.set(mx, 3.45, mz);
    // Authentic subtle ~1.5° outward tilt away from the tomb so an earthquake never topples onto the dome!
    min.rotation.z = mx < 0 ? 0.024 : -0.024;
    min.rotation.x = mz < 0 ? -0.024 : 0.024;

    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.82, 2.15, 1.5, 8), marbleWarm);
    base.position.y = 0.75;
    const baseMould = new THREE.Mesh(new THREE.TorusGeometry(1.84, 0.12, 8, 16), pietraMat);
    baseMould.rotation.x = Math.PI / 2;
    baseMould.position.y = 1.52;

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.72, 22.8, 24), marble);
    shaft.position.y = 12.65;
    shaft.castShadow = true;
    min.add(base, baseMould, shaft);

    // Pietra-dura band rings & corbelled 3-tier circular balconies
    for (const [idx, by] of [[0, 8.2], [1, 15.6], [2, 22.8]]) {
      const rAtH = 1.72 - idx * 0.24;
      const corbel = new THREE.Mesh(new THREE.CylinderGeometry(rAtH + 0.36, rAtH * 0.96, 0.48, 24), marbleWarm);
      corbel.position.y = by - 0.32;
      const bal = new THREE.Mesh(new THREE.CylinderGeometry(rAtH + 0.46, rAtH + 0.32, 0.34, 24), marble);
      bal.position.y = by + 0.06;
      const trim = new THREE.Mesh(new THREE.CylinderGeometry(rAtH + 0.47, rAtH + 0.47, 0.18, 24), pietraMat);
      trim.position.y = by + 0.08;
      min.add(corbel, bal, trim);

      const balR = rAtH + 0.38;
      for (let i = 0; i < 24; i++) {
        const a = (i * Math.PI) / 12;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.072, 0.62, 6), marbleWarm);
        post.position.set(balR * Math.cos(a), by + 0.52, balR * Math.sin(a));
        min.add(post);
      }
      const rail = new THREE.Mesh(new THREE.TorusGeometry(balR, 0.075, 6, 32), marble);
      rail.rotation.x = Math.PI / 2;
      rail.position.y = by + 0.84;
      min.add(rail);
    }

    addChhatri(min, 0, 23.05, 0, 1.28, 2.45);
    root.add(min);
  }

  // ============================================================================
  // 5. CARVED MARBLE JALI LATTICE BALUSTRADE AROUND THE 36m PLINTH
  // ============================================================================
  for (let side = 0; side < 4; side++) {
    const railG = new THREE.Group();
    railG.rotation.y = (side * Math.PI) / 2;
    railG.position.set(
      Math.sin((side * Math.PI) / 2) * 17.8,
      3.84,
      -2.5 + Math.cos((side * Math.PI) / 2) * 17.8
    );
    for (const sx of side === 0 ? [-11.2, 11.2] : [0]) {
      const segW = side === 0 ? 12.6 : 34.4;
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(segW, 0.16, 0.32), marbleWarm);
      topBar.position.set(sx, 0.44, 0);
      const lowBar = new THREE.Mesh(new THREE.BoxGeometry(segW, 0.18, 0.34), marbleWarm);
      lowBar.position.set(sx, -0.24, 0);
      const screen = new THREE.Mesh(new THREE.BoxGeometry(segW - 0.3, 0.52, 0.08), pietraMat);
      screen.position.set(sx, 0.10, 0);
      railG.add(topBar, lowBar, screen);

      const postCount = side === 0 ? 6 : 15;
      for (let i = 0; i < postCount; i++) {
        const px = sx - segW * 0.47 + (i / (postCount - 1)) * segW * 0.94;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.82, 0.24), marble);
        post.position.set(px, 0.12, 0);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), inlayGold);
        cap.position.set(px, 0.60, 0);
        railG.add(post, cap);
      }
    }
    root.add(railG);
  }

  // ============================================================================
  // 6. HIGH-DETAIL FLANKING MOSQUE (WEST) & JAWAB (EAST) SANCTUARIES + SAHN COURTS
  // ============================================================================
  for (const s of [-1, 1]) {
    const pav = new THREE.Group();
    pav.position.set(s * 31.5, 0.65, -2.5);
    pav.rotation.y = s < 0 ? Math.PI / 2 : -Math.PI / 2;

    // Main red-sandstone sanctuary hall with inlaid white-marble spandrel panels
    const body = new THREE.Mesh(new THREE.BoxGeometry(21.4, 8.0, 9.0), redSandstone);
    body.position.y = 4.0;
    body.castShadow = true;
    body.receiveShadow = true;

    const basePlinth = new THREE.Mesh(new THREE.BoxGeometry(22.2, 0.46, 9.8), marbleWarm);
    basePlinth.position.y = 0.23;

    const chhajja = new THREE.Mesh(new THREE.BoxGeometry(22.4, 0.28, 9.9), redSandstone);
    chhajja.position.y = 7.65;
    const trim = new THREE.Mesh(new THREE.BoxGeometry(21.9, 0.54, 9.5), marble);
    trim.position.y = 8.05;
    const frieze = new THREE.Mesh(new THREE.BoxGeometry(21.6, 0.42, 9.25), pietraMat);
    frieze.position.y = 8.52;

    // Towering central Pishtaq portal with white-marble & pietra-dura border
    const centerFrame = new THREE.Mesh(new THREE.BoxGeometry(7.6, 10.4, 1.15), redSandstone);
    centerFrame.position.set(0, 5.2, 4.35);
    centerFrame.castShadow = true;
    const centerInlay = new THREE.Mesh(new THREE.BoxGeometry(7.1, 9.8, 0.14), marble);
    centerInlay.position.set(0, 5.1, 4.92);
    const centerFrieze = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.45, 1.3), pietraMat);
    centerFrieze.position.set(0, 10.35, 4.35);
    pav.add(basePlinth, body, chhajja, trim, frieze, centerFrame, centerInlay, centerFrieze);

    // Grand central pointed Pishtaq iwan + inner mihrab + 4 flanking stacked pointed arches!
    arcade(pav, 0, 0.42, 5.0, 5.15, 8.45, darkRecess, marbleWarm, pietraMat);
    arcade(pav, 0, 0.45, 5.08, 2.55, 4.85, inlayDark, inlayGold, marble);
    for (const sx of [-6.95, 6.95]) {
      // White marble panel frame surrounding flanking red-sandstone bays
      const bayFrame = new THREE.Mesh(new THREE.BoxGeometry(4.6, 6.8, 0.12), marbleWarm);
      bayFrame.position.set(sx, 3.85, 4.52);
      pav.add(bayFrame);
      arcade(pav, sx, 0.45, 4.62, 3.25, 5.25, darkRecess, marble, pietraMat);
    }

    // Kangura battlements along the sanctuary roof
    for (let k = -16; k <= 16; k++) {
      if (Math.abs(k) <= 5) continue;
      const mer = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.48, 6), marbleWarm);
      mer.position.set(k * 0.64, 8.95, 4.45);
      pav.add(mer);
    }

    // 4 Engaged Octagonal Corner Towers topped with marble Chhatris!
    for (const cx of [-10.6, 10.6]) {
      for (const cz of [-4.35, 4.35]) {
        const oct = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.98, 9.2, 8), redSandstone);
        oct.position.set(cx, 4.6, cz);
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 0.96, 0.34, 8), marble);
        ring.position.set(cx, 8.4, cz);
        pav.add(oct, ring);
        addChhatri(pav, cx, 9.2, cz, 0.92, 1.75);
      }
    }

    // Twin Guldasta spires atop central Pishtaq
    for (const gx of [-3.75, 3.75]) {
      addGuldasta(pav, gx, 0.4, 4.88, 11.1, 0.16);
    }

    // Triple gleaming white-marble onion domes on octagonal lotus drums with golden Kalash finials!
    for (const [dx, dr, dh] of [[0, 2.95, 4.75], [-6.6, 1.98, 3.25], [6.6, 1.98, 3.25]]) {
      const sDrum = new THREE.Mesh(new THREE.CylinderGeometry(dr * 0.88, dr * 0.94, 1.15, 24), marbleWarm);
      sDrum.position.set(dx, 8.95, 0);
      const sBand = new THREE.Mesh(new THREE.CylinderGeometry(dr * 0.92, dr * 0.92, 0.28, 24), pietraMat);
      sBand.position.set(dx, 9.15, 0);
      const dm = new THREE.Mesh(createOnionDomeGeo(dr, dh, 36), marble);
      dm.position.set(dx, 9.45, 0);
      dm.castShadow = true;
      pav.add(sDrum, sBand, dm);
      addKalashFinial(pav, 9.42 + dh, dr * 0.82, dx === 0);
    }

    // Inlaid Sahn Forecourt Carpet & Ablution Hauz Basin in front of Mosque & Jawab!
    const sahn = new THREE.Mesh(new THREE.BoxGeometry(18.6, 0.08, 6.8), marbleWarm);
    sahn.position.set(0, 0.04, 8.4);
    const sahnInner = new THREE.Mesh(new THREE.BoxGeometry(16.8, 0.09, 5.2), redSandstone);
    sahnInner.position.set(0, 0.045, 8.4);
    const hauzRim = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.34, 2.9), marble);
    hauzRim.position.set(0, 0.20, 8.4);
    const hauzWater = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3), poolMat);
    hauzWater.rotation.x = -Math.PI / 2;
    hauzWater.position.set(0, 0.38, 8.4);
    pav.add(sahn, sahnInner, hauzRim, hauzWater);

    root.add(pav);
    if (addCollider) addCollider(x + s * 31.5, z - 2.5, 9.6, 21.8, 13.5, false);
  }

  // ============================================================================
  // 7. ICONIC CHARBAGH REFLECTING POOL, AL-HAWD AL-KAWTHAR & FOUNTAIN JETS!
  // ============================================================================
  const gardenWalk = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.24, 34), marbleWarm);
  gardenWalk.position.set(0, 0.12, 34);
  gardenWalk.receiveShadow = true;

  const poolBorder = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.44, 32.2), marble);
  poolBorder.position.set(0, 0.24, 34);
  const poolInlay = new THREE.Mesh(new THREE.BoxGeometry(6.05, 0.14, 32.45), pietraMat);
  poolInlay.position.set(0, 0.40, 34);

  const poolWater = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 30.8), poolMat);
  poolWater.rotation.x = -Math.PI / 2;
  poolWater.position.set(0, 0.48, 34);
  root.add(gardenWalk, poolBorder, poolInlay, poolWater);

  const landing = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.44, 2.5), marbleWarm);
  landing.position.set(0, 0.24, 49.96);
  root.add(landing);

  // Raised White Marble Central Lotus Tank (Al-Hawd al-Kawthar) + Carved Corner Cusps + Diana Bench!
  const midPlat = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.56, 10.2), marble);
  midPlat.position.set(0, 0.42, 34);
  midPlat.receiveShadow = true;
  const midPlatTrim = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.16, 10.5), pietraMat);
  midPlatTrim.position.set(0, 0.62, 34);

  // Carved marble balustrade corners & benches on the central lotus tank
  for (const sx of [-4.4, 4.4]) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.58, 3.2), marbleWarm);
    bench.position.set(sx, 0.94, 34);
    root.add(bench);
  }
  const dianaBench = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.72, 0.88), marble);
  dianaBench.position.set(0, 0.98, 37.6);
  const dianaBack = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.56, 0.16), pietraMat);
  dianaBack.position.set(0, 1.44, 37.96);

  const fountBowl = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 0.75, 0.48, 20), marble);
  fountBowl.position.set(0, 0.86, 34.0);
  const fountRim = new THREE.Mesh(new THREE.TorusGeometry(1.52, 0.11, 8, 24), inlayGold);
  fountRim.rotation.x = Math.PI / 2;
  fountRim.position.set(0, 1.10, 34.0);

  const jetMat = new THREE.MeshBasicMaterial({
    color: 0xe3f9ff,
    transparent: true,
    opacity: 0.74,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  // Animated Central + Axial Canal Fountain Jets!
  const fountainJets = [];
  const mainJet = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.38, 2.6, 12), jetMat);
  mainJet.position.set(0, 2.2, 34.0);
  root.add(midPlat, midPlatTrim, dianaBench, dianaBack, fountBowl, fountRim, mainJet);
  fountainJets.push({ mesh: mainJet, baseY: 2.2, phase: 0, amp: 0.16 });

  for (const jz of [20.5, 24.0, 27.5, 40.5, 44.0, 47.5]) {
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.24, 10), inlayGold);
    nozzle.position.set(0, 0.50, jz);
    const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.18, 1.35, 8), jetMat);
    jet.position.set(0, 1.15, jz);
    root.add(nozzle, jet);
    fountainJets.push({ mesh: jet, baseY: 1.15, phase: jz * 0.4, amp: 0.14 });
  }
  for (const s of [-1, 1]) {
    for (const jx of [11, 17, 23, 29]) {
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.20, 0.20, 8), inlayGold);
      nozzle.position.set(s * jx, 0.36, 34);
      const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.15, 1.05, 8), jetMat);
      jet.position.set(s * jx, 0.88, 34);
      root.add(nozzle, jet);
      fountainJets.push({ mesh: jet, baseY: 0.88, phase: jx * 0.35 + s, amp: 0.13 });
    }
  }

  // ============================================================================
  // 8. GRAND RED SANDSTONE DARWAZA-I-RAUZA GREAT GATEWAY (z = 52)
  // ============================================================================
  const sGate = new THREE.Group();
  sGate.position.set(0, 0.12, 52);

  const sgL = new THREE.Mesh(new THREE.BoxGeometry(7.2, 11.4, 6.4), redSandstone);
  sgL.position.set(-6.6, 5.7, 0);
  sgL.castShadow = true;
  const sgR = sgL.clone();
  sgR.position.x = 6.6;

  const sgTop = new THREE.Mesh(new THREE.BoxGeometry(20.4, 4.6, 6.4), redSandstone);
  sgTop.position.set(0, 9.1, 0);
  sgTop.castShadow = true;

  const sgFrieze = new THREE.Mesh(new THREE.BoxGeometry(20.7, 0.56, 6.7), pietraMat);
  sgFrieze.position.set(0, 10.95, 0);
  const sgTrim = new THREE.Mesh(new THREE.BoxGeometry(21.1, 0.48, 7.0), marble);
  sgTrim.position.set(0, 11.45, 0);
  sGate.add(sgL, sgR, sgTop, sgFrieze, sgTrim);

  // 4 Octagonal Corner Towers on Darwaza-i-Rauza crowned with open marble Chhatris!
  for (const gx of [-10.1, 10.1]) {
    for (const gz of [-3.1, 3.1]) {
      const gTurret = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.18, 11.8, 8), redSandstone);
      gTurret.position.set(gx, 5.9, gz);
      gTurret.castShadow = true;
      const gRing = new THREE.Mesh(new THREE.CylinderGeometry(1.16, 1.16, 0.36, 8), marble);
      gRing.position.set(gx, 11.2, gz);
      sGate.add(gTurret, gRing);
      addChhatri(sGate, gx, 11.8, gz, 1.05, 2.0);
    }
  }

  // Twin front & back rows of 11 Hindu-Mughal white marble Chhatri cupolas (22 cupolas total!) + Guldasta spires
  for (const gz of [-1.45, 1.45]) {
    for (let i = -5; i <= 5; i++) {
      const miniDome = new THREE.Mesh(createOnionDomeGeo(0.56, 1.12, 18), marble);
      miniDome.position.set(i * 1.32, 11.72, gz);
      const mf = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.52, 6), inlayGold);
      mf.position.set(i * 1.32, 13.06, gz);
      sGate.add(miniDome, mf);
    }
    for (const sx of [-7.6, 7.6]) {
      addGuldasta(sGate, sx, 11.5, gz, 2.8, 0.16);
    }
  }
  root.add(sGate);

  // Subtle warm monumental uplight illuminating the grand white marble dome
  const domeLight = new THREE.PointLight(0xffdfb0, 28, 65, 1.2);
  domeLight.position.set(0, 23, 16);
  root.add(domeLight);

  // ============================================================================
  // 9. LUSH 16-PARTERRE CHARBAGH FLORAL GARDENS, FOOTPATHS & HERITAGE BUILDINGS
  // ============================================================================
  const gardenRefs = buildGardens(root, sGate, {
    marble,
    marbleWarm,
    pietraMat,
    calligMat,
    inlayGold,
    inlayDark,
    redSandstone,
    cypressMat,
    darkRecess,
    glowMat,
    poolMat,
    addChhatri,
    addGuldasta,
  });

  const poolMirror = new Reflector(new THREE.PlaneGeometry(4.4, 30.8), {
    textureWidth: 768,
    textureHeight: 512,
    clipBias: 0.002,
    color: 0x86b6c3,
    multisample: 0,
  });
  poolMirror.rotation.x = -Math.PI / 2;
  poolMirror.position.set(0, 0.468, 34);
  root.add(poolMirror);

  // ============================================================================
  // 10. WALKABLE PLATFORMS & COLLIDERS (ZERO CLIPPING / SMOOTH EXPLORATION)
  // ============================================================================
  for (const dz of [25, 43.8]) addCollider?.(x, z + dz, 4.35, 10.1, 0.94, false);

  const floor = (cx, cz, w, d, h) =>
    platforms.push({
      minX: x - (cz + d / 2) * scale,
      maxX: x - (cz - d / 2) * scale,
      minZ: z + (cx - w / 2) * scale,
      maxZ: z + (cx + w / 2) * scale,
      y: groundY + h * scale,
    });

  // Axial approach promenade, Jilaukhana forecourt & Charbagh paved footpaths
  floor(0, 77.4, 112, 5.6, 0.16);
  floor(0, 65.5, 22, 25, 0.14);
  floor(0, 53, 7, 6.4, 0.15);
  for (const s of [-1, 1]) {
    addCollider(x + s * 25.5, z + 52, 29, 1.4, 2.3, false);
    addCollider(x + s * 40, z + 14, 1.1, 76, 2.4, false);
    // Jilaukhana cloister galleries, Saheli Burj octagonal tombs & Naubat Khana drum-house pavilions
    addCollider(x + s * 14.2, z + 63.0, 4.8, 17.6, 5.6, true);
    addCollider(x + s * 28.5, z + 73.2, 23.0, 4.4, 5.4, true);
    addCollider(x + s * 29.0, z + 62.5, 6.8, 6.8, 8.2, false);
    addCollider(x + s * 39.2, z + 34.0, 4.8, 8.8, 8.8, false);
    addCollider(x + s * 10.8, z + 75.5, 3.8, 3.8, 5.8, false);
    floor(s * 26.5, 62.5, 28, 18, 0.14);
    // Flanking garden-to-terrace stairs
    for (let st = 0; st < 3; st++) {
      floor(s * 21, 19.6 - st * 0.55, 5.6, 0.68, 0.27 + st * 0.18);
    }
  }

  floor(0, -2.5, 80, 42, 0.65);
  floor(0, -2.5, 36.8, 36.8, 3.63);
  floor(0, 34, 16.0, 34, 0.24);
  floor(0, 34, 5.8, 32, 0.45);
  floor(0, 49.96, 6.4, 2.5, 0.46);
  floor(0, 34, 10.2, 10.2, 0.70);
  // Cross-canal & perimeter Charbagh footpaths
  floor(0, 34, 78, 8.2, 0.22);
  floor(0, 19.2, 78, 2.4, 0.22);
  floor(0, 49.4, 78, 2.4, 0.22);
  for (const s of [-1, 1]) {
    floor(s * 23.0, 34, 2.4, 32, 0.22);
    floor(s * 37.8, 34, 2.6, 32, 0.22);
  }
  for (let i = 0; i < 6; i++) floor(0, 18.2 - i * 0.62, 9.2, 0.72, 1.105 + i * 0.44);

  if (addCollider) {
    addCollider(x, z - 2.5, 23.8, 23.8, 18, false);
    addCollider(x, z - 2.5, 13, 13, 33, false);
    for (const s of [-1, 1]) {
      addCollider(x + s * 6.6, z + 52, 7.2, 6.4, 12.0, true);
      addCollider(x + s * 39.5, z - 23.2, 6.4, 6.4, 8.2, false);
      addCollider(x + s * 40.0, z + 52.0, 5.2, 5.2, 8.2, false);
      for (const mz of [-18, 13]) addCollider(x + s * 15.6, z + mz, 3.5, 3.5, 28, false);
    }
  }

  root.scale.setScalar(scale);
  root.updateMatrixWorld(true);

  const dynamicExclude = new Set([
    poolMirror,
    poolWater,
    ...fountainJets.map((j) => j.mesh),
    ...(gardenRefs?.dynamicMeshes || []),
  ]);
  bake(root, true, false, dynamicExclude);

  function update(elapsed, player) {
    poolMirror.visible = !!player && Math.hypot(player.x - x + 34 * scale, player.z - z, player.y) < 58 * scale;
    poolTime.value = elapsed;
    for (let i = 0; i < fountainJets.length; i++) {
      const fj = fountainJets[i];
      const pulse = 0.88 + Math.sin(elapsed * 6.4 + fj.phase) * fj.amp;
      fj.mesh.scale.set(1, pulse, 1);
    }
  }

  return { group: root, update };
}
