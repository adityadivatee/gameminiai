import {dressBrewer,buildCourt} from './teaCourt.js';
import * as THREE from 'three';
import {marketActor} from './npcs.js';

/**
 * Iconic Indian Street Vendor Shops & Wheeled Food Carts
 *
 * Exports:
 *   buildStreetVendors(scene, addCollider, getTerrainHeight) -> { group, update(elapsed) }
 *
 * Builds 6 distinct, richly detailed vendor types (12 curated placements across
 * Rajpath outer alcoves, Heritage Market Avenue, Garden Ring Road, Temple Approach,
 * and outside West/East Bal Vatika parks):
 *   1. Chai & Kulhad Tea Tapri     (CHAI TAPRI)
 *   2. Pani Puri / Chaat Cart      (CHAAT BHANDAR)
 *   3. Fresh Fruit & Coconut Cart  (FRESH FRUITS)
 *   4. Marigold Garland Shop       (PHOOL MANDI)
 *   5. Spice & Masala Sack Stall   (SPICE MARKET)
 *   6. Samosa & Jalebi Sweet Shop  (MITHAI SHOP)
 */

// ── Procedural Canvas Textures ──────────────────────────────────────────────
function makeSignTexture(title, subtitle, {
  bg = '#2b1a14',
  bgBottom = '#1b100c',
  border = '#f0b84a',
  text = '#fff5df',
  subColor = '#ffd06b',
  accent = '#d94826',
} = {}) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const g = c.getContext('2d');

  // Vertical gradient backdrop
  const grad = g.createLinearGradient(0, 0, 0, c.height);
  grad.addColorStop(0, bg);
  grad.addColorStop(1, bgBottom);
  g.fillStyle = grad;
  g.fillRect(0, 0, c.width, c.height);

  // Subtle decorative corner bands
  g.fillStyle = accent;
  g.fillRect(0, 0, c.width, 10);
  g.fillRect(0, c.height - 10, c.width, 10);

  // Double gold frame border
  g.strokeStyle = border;
  g.lineWidth = 5;
  g.strokeRect(12, 16, c.width - 24, c.height - 32);
  g.lineWidth = 1.5;
  g.strokeRect(20, 24, c.width - 40, c.height - 48);

  // Tiny lotus/diamond flourishes left & right
  for (const fx of [44, c.width - 44]) {
    g.fillStyle = border;
    g.beginPath();
    g.moveTo(fx, c.height / 2 - 14);
    g.lineTo(fx + 10, c.height / 2);
    g.lineTo(fx, c.height / 2 + 14);
    g.lineTo(fx - 10, c.height / 2);
    g.closePath();
    g.fill();
  }

  // Main title
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = text;
  g.font = 'bold 54px Georgia, "Times New Roman", serif';
  g.shadowColor = 'rgba(0,0,0,0.6)';
  g.shadowBlur = 4;
  g.shadowOffsetY = 2;
  g.fillText(title, c.width / 2, subtitle ? 68 : 80, 394);

  // Subtitle
  if (subtitle) {
    g.shadowBlur = 0;
    g.shadowOffsetY = 0;
    g.fillStyle = subColor;
    g.font = 'bold 21px "Trebuchet MS", sans-serif';
    g.fillText(subtitle, c.width / 2, 114);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeStripedTexture(colorA, colorB, stripes = 10) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  const sw = c.width / stripes;
  for (let i = 0; i < stripes; i++) {
    g.fillStyle = i % 2 === 0 ? colorA : colorB;
    g.fillRect(i * sw, 0, sw + 1, c.height);
    // Subtle woven shadow along stripe seam
    g.fillStyle = 'rgba(0,0,0,0.08)';
    g.fillRect(i * sw, 0, 2, c.height);
  }
  // Subtle horizontal cloth grain
  for (let y = 0; y < c.height; y += 6) {
    g.fillStyle = y % 12 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)';
    g.fillRect(0, y, c.width, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeBurlapTexture(hex = '#b38b5d') {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = hex;
  g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 4) {
    g.fillStyle = y % 8 === 0 ? 'rgba(65,42,18,0.22)' : 'rgba(255,235,195,0.09)';
    g.fillRect(0, y, 128, 1.5);
  }
  for (let x = 0; x < 128; x += 4) {
    g.fillStyle = x % 8 === 0 ? 'rgba(65,42,18,0.18)' : 'rgba(255,235,195,0.07)';
    g.fillRect(x, 0, 1.5, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function makeSteamTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(255,252,246,0.72)');
  grad.addColorStop(0.45, 'rgba(248,244,238,0.34)');
  grad.addColorStop(1, 'rgba(248,244,238,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeGlowHaloTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255,232,160,0.95)');
  grad.addColorStop(0.28, 'rgba(255,176,72,0.52)');
  grad.addColorStop(0.65, 'rgba(255,130,30,0.12)');
  grad.addColorStop(1, 'rgba(255,110,20,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeWatermelonTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#256b2e';
  g.fillRect(0, 0, 128, 64);
  g.fillStyle = '#14441b';
  for (let x = 0; x < 128; x += 16) {
    g.beginPath();
    g.moveTo(x, 0);
    g.quadraticCurveTo(x + 5, 32, x, 64);
    g.lineTo(x + 6, 64);
    g.quadraticCurveTo(x + 11, 32, x + 6, 0);
    g.closePath();
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ── Main Export ─────────────────────────────────────────────────────────────
export function buildStreetVendors(scene, addCollider, getTerrainHeight,courtSite,paving) {
  const group = new THREE.Group();
  group.name = 'streetVendors';
  scene.add(group);

  const safeH = (x, z) => (typeof getTerrainHeight === 'function' ? getTerrainHeight(x, z) : 0);

  // Shared animation registries
  const steamWisps = [];    // { sprite, originY, originX, originZ, phase, speed, driftX, driftZ, maxRise, baseScale }
  const animatedLamps = []; // { bulbMat, halo, phase, baseIntensity, baseScale }
  const fairyBulbs = [];    // { mat, phase, baseIntensity }

  // Shared textures
  const steamTex = makeSteamTexture();
  const haloTex = makeGlowHaloTexture();
  const burlapTex = makeBurlapTexture('#b0895a');
  const watermelonTex = makeWatermelonTexture();

  // Shared MeshStandardMaterials
  const woodMat = new THREE.MeshStandardMaterial({ name:'woodMat', color: 0x7c4f2b, roughness: 0.82, metalness: 0.04 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ name:'darkWoodMat', color: 0x452916, roughness: 0.85, metalness: 0.05 });
  const lightWoodMat = new THREE.MeshStandardMaterial({ name:'lightWoodMat', color: 0xb98a55, roughness: 0.78, metalness: 0.03 });
  const stonePlinthMat = new THREE.MeshStandardMaterial({ color: 0x9b8672, roughness: 0.9, metalness: 0.02 });
  const ironMat = new THREE.MeshStandardMaterial({ name:'ironMat', color: 0x2a2a2e, roughness: 0.45, metalness: 0.75 });
  const steelMat = new THREE.MeshStandardMaterial({ name:'steelMat', color: 0xd4d9df, roughness: 0.22, metalness: 0.88 });
  const brassMat = new THREE.MeshStandardMaterial({ name:'brassMat', color: 0xdca539, roughness: 0.28, metalness: 0.96 });
  const copperMat = new THREE.MeshStandardMaterial({ name:'copperMat', color: 0xc26e3a, roughness: 0.34, metalness: 0.8 });
  const terracottaMat = new THREE.MeshStandardMaterial({ name:'terracottaMat', color: 0xb85a3a, roughness: 0.88, metalness: 0.02 });
  const burlapMat = new THREE.MeshStandardMaterial({ name:'burlapMat', map: burlapTex, roughness: 0.96, metalness: 0.0 });
  const rubberMat = new THREE.MeshStandardMaterial({ name:'rubberMat', color: 0x1e1e20, roughness: 0.92, metalness: 0.04 });
  const glassMat = new THREE.MeshStandardMaterial({ name:'glassMat',
    color: 0xeaf6ff,
    roughness: 0.08,
    metalness: 0.12,
    transparent: true,
    opacity: 0.36,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const warmGlassMat = new THREE.MeshStandardMaterial({ name:'warmGlassMat',
    color: 0xfff0d4,
    emissive: 0xffb347,
    emissiveIntensity: 0.22,
    roughness: 0.1,
    metalness: 0.08,
    transparent: true,
    opacity: 0.38,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xf4e8d2, roughness: 0.82, metalness: 0.02 });
  const tealMat = new THREE.MeshStandardMaterial({ color: 0x1f6e6c, roughness: 0.72, metalness: 0.06 });
  const crimsonMat = new THREE.MeshStandardMaterial({ color: 0x9e1f2d, roughness: 0.75, metalness: 0.04 });
  const saffronMat = new THREE.MeshStandardMaterial({ color: 0xe87b1e, roughness: 0.72, metalness: 0.03 });
  const marigoldOrangeMat = new THREE.MeshStandardMaterial({ name:'marigoldOrangeMat', color: 0xff6e14, roughness: 0.76, metalness: 0.0 });
  const marigoldGoldMat = new THREE.MeshStandardMaterial({ name:'marigoldGoldMat', color: 0xffbe1f, roughness: 0.72, metalness: 0.0 });
  const lotusPinkMat = new THREE.MeshStandardMaterial({ name:'lotusPinkMat', color: 0xf06d9f, roughness: 0.65, metalness: 0.0 });
  const leafGreenMat = new THREE.MeshStandardMaterial({ name:'leafGreenMat', color: 0x2f7a38, roughness: 0.76, metalness: 0.02 });

  // ── Reusable Sub-Component Helpers ────────────────────────────────────────
  function enableShadow(obj) {
    obj.traverse((c) => {
      if (c.isMesh && !c.material.transparent) {
        c.castShadow = true;
        c.receiveShadow = true;
      }
    });
    return obj;
  }

  function addSignBoard(parent, tex, w, h, x, y, z, rotY = 0) {
    const holder = new THREE.Group();
    holder.position.set(x, y, z);
    holder.rotation.y = rotY;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.09, h + 0.09, 0.07), darkWoodMat);
    const front = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.52, metalness: 0.08 })
    );
    front.position.z = 0.038;
    const back = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: 0.06 })
    );
    back.position.z = -0.038;
    back.rotation.y = Math.PI;
    holder.add(frame, front, back);
    parent.add(holder);
    return holder;
  }

  function addHangingLamp(parent, x, y, z, cordLen = 0.34, phase = 0) {
    const lamp = new THREE.Group();
    lamp.position.set(x, y, z);

    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, cordLen, 6), ironMat);
    cord.position.y = -cordLen * 0.5;
    lamp.add(cord);

    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.1, 12, 1, true), brassMat);
    shade.material = shade.material.clone();
    shade.material.side = THREE.DoubleSide;
    shade.position.y = -cordLen;
    lamp.add(shade);

    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff3d1,
      emissive: 0xffaa33,
      emissiveIntensity: 2.1,
      roughness: 0.2,
      metalness: 0.0,
    });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), bulbMat);
    bulb.position.y = -cordLen - 0.05;
    lamp.add(bulb);

    const haloMat = new THREE.SpriteMaterial({
      map: haloTex,
      color: 0xffc45c,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const halo = new THREE.Sprite(haloMat);
    halo.position.y = -cordLen - 0.05;
    halo.scale.set(0.68, 0.68, 1);
    lamp.add(halo);

    parent.add(lamp);
    animatedLamps.push({ bulbMat, halo, phase, baseIntensity: 2.1, baseScale: 0.68 });
    return lamp;
  }

  function addSteamEmitter(parent, x, y, z, count = 5, maxRise = 0.95, baseScale = 0.28) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        map: steamTex,
        color: 0xfffaf2,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.position.set(x, y, z);
      sprite.scale.setScalar(baseScale);
      parent.add(sprite);
      steamWisps.push({
        sprite,
        originX: x,
        originY: y,
        originZ: z,
        phase: (i / count) + Math.random() * 0.15,
        speed: 0.28 + Math.random() * 0.14,
        driftX: (Math.random() - 0.5) * 0.18,
        driftZ: (Math.random() - 0.5) * 0.18,
        maxRise,
        baseScale,
      });
    }
  }

  function addSpokedWheel(parent, x, y, z, radius = 0.36, thickness = 0.06) {
    const wg = new THREE.Group();
    wg.position.set(x, y, z);
    wg.rotation.y = Math.PI / 2;

    const tire = new THREE.Mesh(new THREE.TorusGeometry(radius, thickness * 0.55, 8, 18), rubberMat);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(radius - thickness * 0.45, 0.022, 6, 18), ironMat);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, thickness * 1.4, 10), brassMat);
    hub.rotation.x = Math.PI / 2;
    wg.add(tire, rim, hub);

    const spokes = 8;
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, radius * 1.85, 5), darkWoodMat);
      spoke.rotation.z = a;
      wg.add(spoke);
    }
    parent.add(wg);
    return wg;
  }

  // ── 1. CHAI & KULHAD TEA TAPRI ───────────────────────────────────────────
  const chaiSignTex = makeSignTexture('CHAI TAPRI', 'MASALA CHAI  •  KULHAD  •  BUN MASKA', {
    bg: '#164d4b',
    bgBottom: '#0d2e2d',
    border: '#f2bd4e',
    text: '#fff6e0',
    subColor: '#ffd470',
    accent: '#d9691f',
  });
  const chaiAwningTex = makeStripedTexture('#1f6e6c', '#f4e3c1', 12);
  const chaiAwningMat = new THREE.MeshStandardMaterial({ name:'chaiAwningMat', map: chaiAwningTex, bumpMap:burlapTex, bumpScale:.008, roughness:.97, side: THREE.DoubleSide });

  function buildChaiTapri(phase = 0, rival) {
    const jolly=rival==='jolly';
    const sign=!rival?chaiSignTex:jolly?
      makeSignTexture('JOLLY KI CHAI','HIGH POUR   /   CARDAMOM',{bg:'#952040',bgBottom:'#440d2b'}):
      makeSignTexture('MBBS CHAI VALA','DOUBLE BOIL   /   GINGER',{bg:'#11655d',bgBottom:'#062e33'});
    const canvas=jolly?chaiAwningMat.clone():chaiAwningMat;
    if(jolly)canvas.map=makeStripedTexture('#982243','#ffe4af',12);
    const g = new THREE.Group();
    const w = 2.6, d = 1.65;

    // Raised stone plinth
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.14, d + 0.16), stonePlinthMat);
    plinth.position.y = 0.07;
    g.add(plinth);

    // Timber counter body
    const base = new THREE.Mesh(new THREE.BoxGeometry(w, 0.88, d * 0.62), jolly?new THREE.MeshStandardMaterial({color:0x932340,roughness:.71}):tealMat);
    base.position.set(0, 0.58, -0.18);
    g.add(base);

    // Decorative front vertical wooden slats
    for (let i = -5; i <= 5; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 0.04), creamMat);
      slat.position.set(i * 0.21, 0.58, 0.34);
      g.add(slat);
    }

    // Thick wooden counter top
    const top = new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, 0.08, d * 0.72), darkWoodMat);
    top.position.set(0, 1.05, -0.14);
    g.add(top);

    // 4 Corner support posts
    for (const px of [-w * 0.46, w * 0.46]) {
      for (const pz of [-d * 0.4, d * 0.32]) {
        const postH = pz < 0 ? 2.38 : 2.15;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.058, postH, 8), darkWoodMat);
        post.position.set(px, 0.14 + postH * 0.5, pz);
        g.add(post);
      }
    }

    // Sloped striped awning canopy + front valance
    const roof = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.5, d + 0.55), canvas);
    roof.position.set(0, 2.42, 0.04);
    roof.rotation.x = -Math.PI / 2 + 0.16;
    g.add(roof);

    const valance = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.22, 0.04), saffronMat);
    valance.position.set(0, 2.24, d * 0.56);
    g.add(valance);

    // Brass stove burner + gleaming brass chai kettle
    const stove = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.42), ironMat);
    stove.position.set(-0.68, 1.15, -0.12);
    const burner = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.04, 14), brassMat);
    burner.position.set(-0.68, 1.22, -0.12);
    const flame = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.11, 0.03, 10),
      new THREE.MeshStandardMaterial({ color: 0xffaa33, emissive: 0xff6600, emissiveIntensity: 1.8 })
    );
    flame.position.set(-0.68, 1.24, -0.12);
    g.add(stove, burner, flame);

    // Brass Kettle body, domed lid, finial, spout & arched handle
    const kettle = new THREE.Group();
    kettle.position.set(-0.68, 1.26, -0.12);
    const kBody = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.19, 0.28, 16), brassMat);
    kBody.position.y = 0.14;
    const kLid = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), brassMat);
    kLid.position.y = 0.28;
    const kKnob = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), darkWoodMat);
    kKnob.position.y = 0.44;
    const kSpout = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.042, 0.22, 8), brassMat);
    kSpout.position.set(0.19, 0.21, 0);
    kSpout.rotation.z = -0.68;
    const kHandle = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.016, 6, 14, Math.PI), darkWoodMat);
    kHandle.position.y = 0.3;
    kettle.add(kBody, kLid, kKnob, kSpout, kHandle);
    g.add(kettle);

    // Rising animated steam wisps above kettle spout
    addSteamEmitter(g, -0.42, 1.56, -0.12, 6, 1.05, 0.26);

    // Secondary milk saucepan beside stove
    const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.12, 14), steelMat);
    pan.position.set(-0.22, 1.15, -0.18);
    const milk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.115, 0.115, 0.02, 12),
      new THREE.MeshStandardMaterial({ color: 0xfff5e4, roughness: 0.3 })
    );
    milk.position.set(-0.22, 1.2, -0.18);
    g.add(pan, milk);

    // Neat rows + pyramid stack of terracotta clay kulhad cups
    const kulhadGeo = new THREE.CylinderGeometry(0.048, 0.032, 0.095, 10);
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 5; col++) {
        const cup = new THREE.Mesh(kulhadGeo, terracottaMat);
        cup.position.set(0.18 + col * 0.115, 1.138, 0.08 - row * 0.12);
        g.add(cup);
      }
    }
    // Second tier kulhad pyramid
    for (let col = 0; col < 4; col++) {
      const cup = new THREE.Mesh(kulhadGeo, terracottaMat);
      cup.position.set(0.24 + col * 0.115, 1.23, 0.02);
      g.add(cup);
    }
    for (let col = 0; col < 2; col++) {
      const cup = new THREE.Mesh(kulhadGeo, terracottaMat);
      cup.position.set(0.35 + col * 0.12, 1.322, 0.02);
      g.add(cup);
    }

    // Glass biscuit jars with golden cookies/rusks inside
    const jarGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.24, 12);
    const biscuitMat = new THREE.MeshStandardMaterial({ color: 0xd49b4a, roughness: 0.85 });
    for (let i = 0; i < 3; i++) {
      const jx = 0.88 + (i - 1) * 0.22;
      const jz = i === 1 ? -0.22 : -0.12;
      const jar = new THREE.Mesh(jarGeo, glassMat);
      jar.position.set(jx, 1.21, jz);
      const fill = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.14 + (i % 2) * 0.04, 10), biscuitMat);
      fill.position.set(jx, 1.17 + (i % 2) * 0.02, jz);
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.035, 12), crimsonMat);
      lid.position.set(jx, 1.34, jz);
      g.add(fill, jar, lid);
    }

    // 2 small wooden customer stools in front
    for (const sx of [-0.72, 0.72]) {
      const stool = new THREE.Group();
      stool.position.set(sx, 0, 0.72);
      const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.055, 12), lightWoodMat);
      seat.position.y = 0.44;
      stool.add(seat);
      for (let l = 0; l < 4; l++) {
        const a = (l / 4) * Math.PI * 2 + Math.PI / 4;
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.44, 6), darkWoodMat);
        leg.position.set(Math.cos(a) * 0.13, 0.22, Math.sin(a) * 0.13);
        stool.add(leg);
      }
      g.add(stool);
    }

    // Signboard & warm hanging lamp
    addSignBoard(g, sign, rival?2.66:2.05, rival?.78:.62, 0, rival?2.84:2.74, rival?.98:.36);
    if(rival){
      const plaque=makeSignTexture(jolly?'ELAICHI':'ADRAK',jolly?'AIRY   /   SWEET':'STRONG   /   SPICED',{bg:jolly?'#982243':'#11655d'});
      addSignBoard(g,plaque,1.35,.43,0,.57,.4);
      for(let i=0;i<3;i++){
        const jar=new THREE.Mesh(new THREE.CylinderGeometry(.064,.064,.14+.04*i,16),new THREE.MeshStandardMaterial({color:[0x884626,0x8c933b,0xd49454][i],roughness:.68}));
        jar.position.set(.6+i*.16,1.16+.02*i,.29);
        const lid=new THREE.Mesh(new THREE.CylinderGeometry(.069,.069,.025,16),brassMat);
        lid.position.set(jar.position.x,1.24+.04*i,.29);
        g.add(jar,lid);
      }
    }
    addHangingLamp(g, rival?.92:0, 2.34, 0.28, 0.36, phase);

    enableShadow(g);
    return { group: g, w: w + 0.3, d: d + 0.35, h: 3.1 };
  }

  // ── 2. PANI PURI / CHAAT CART ────────────────────────────────────────────
  const chaatSignTex = makeSignTexture('CHAAT BHANDAR', 'PANI PURI  •  BHEL  •  SEV PURI', {
    bg: '#7d1522',
    bgBottom: '#420a11',
    border: '#f7c552',
    text: '#fff4da',
    subColor: '#ffd87a',
    accent: '#f08a24',
  });
  const chaatAwningTex = makeStripedTexture('#b01f30', '#ffe3a8', 10);
  const chaatAwningMat = new THREE.MeshStandardMaterial({ name:'chaatAwningMat', map: chaatAwningTex, bumpMap:burlapTex, bumpScale:.008, roughness:.97, side: THREE.DoubleSide });

  function buildChaatCart(phase = 0) {
    const g = new THREE.Group();
    const w = 2.45, d = 1.28;

    // 4 spoked wheels + axles
    for (const ax of [-0.88, 0.88]) {
      const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, d + 0.24, 8), ironMat);
      axle.rotation.x = Math.PI / 2;
      axle.position.set(ax, 0.38, 0);
      g.add(axle);
      addSpokedWheel(g, ax, 0.38, d * 0.5 + 0.09, 0.36, 0.055);
      addSpokedWheel(g, ax, 0.38, -d * 0.5 - 0.09, 0.36, 0.055);
    }

    // Cart lower painted chassis
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, 0.68, d), crimsonMat);
    body.position.y = 0.74;
    g.add(body);

    // Decorative saffron trim panels along front
    for (let i = -1; i <= 1; i++) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.04), saffronMat);
      panel.position.set(i * 0.74, 0.74, d * 0.5 + 0.01);
      g.add(panel);
    }

    // Stainless steel serving deck
    const deck = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, 0.06, d + 0.14), steelMat);
    deck.position.y = 1.11;
    g.add(deck);

    // Push handle bar on left side
    for (const hz of [-0.36, 0.36]) {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.48, 8), ironMat);
      arm.rotation.z = Math.PI / 2;
      arm.position.set(-w * 0.5 - 0.22, 0.96, hz);
      g.add(arm);
    }
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.82, 8), darkWoodMat);
    grip.rotation.x = Math.PI / 2;
    grip.position.set(-w * 0.5 - 0.44, 0.96, 0);
    g.add(grip);

    // Glass display counter framing golden puris
    const caseW = 1.15, caseH = 0.52, caseD = 0.64;
    const glassBox = new THREE.Mesh(new THREE.BoxGeometry(caseW, caseH, caseD), glassMat);
    glassBox.position.set(-0.5, 1.4, -0.08);
    g.add(glassBox);

    // Thin brass corner frame of display case
    for (const cx of [-caseW / 2, caseW / 2]) {
      for (const cz of [-caseD / 2, caseD / 2]) {
        const edge = new THREE.Mesh(new THREE.BoxGeometry(0.03, caseH + 0.02, 0.03), brassMat);
        edge.position.set(-0.5 + cx, 1.4, -0.08 + cz);
        g.add(edge);
      }
    }
    const topRim = new THREE.Mesh(new THREE.BoxGeometry(caseW + 0.04, 0.035, caseD + 0.04), brassMat);
    topRim.position.set(-0.5, 1.4 + caseH / 2, -0.08);
    g.add(topRim);

    // Heaped golden puffed pani puris inside the glass counter
    const puriMat = new THREE.MeshStandardMaterial({ color: 0xe6a84c, roughness: 0.72 });
    const puriGeo = new THREE.SphereGeometry(0.048, 8, 6);
    for (let i = 0; i < 36; i++) {
      const col = i % 6;
      const row = Math.floor((i % 18) / 6);
      const layer = Math.floor(i / 18);
      const puri = new THREE.Mesh(puriGeo, puriMat);
      puri.position.set(
        -0.88 + col * 0.14 + (layer * 0.05),
        1.19 + layer * 0.085,
        -0.25 + row * 0.15
      );
      puri.scale.set(1.08, 0.9, 1.0);
      g.add(puri);
    }

    // Stainless steel bowls of spicy water, chutneys & masala
    const bowlColors = [
      0x4f9d3a, // mint jaljeera
      0x6d2c14, // tamarind chutney
      0xe6b543, // spiced potato mash
      0xd93822, // red chili chutney
    ];
    for (let i = 0; i < 4; i++) {
      const bx = 0.28 + (i % 2) * 0.44;
      const bz = -0.18 + Math.floor(i / 2) * 0.4;
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.11, 0.14, 14), steelMat);
      bowl.position.set(bx, 1.21, bz);
      const fill = new THREE.Mesh(
        new THREE.CylinderGeometry(0.142, 0.142, 0.02, 12),
        new THREE.MeshStandardMaterial({ color: bowlColors[i], roughness: 0.35 })
      );
      fill.position.set(bx, 1.275, bz);
      g.add(bowl, fill);
    }

    // 4 Canopy corner poles
    for (const px of [-w * 0.47, w * 0.47]) {
      for (const pz of [-d * 0.44, d * 0.44]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 1.48, 8), brassMat);
        pole.position.set(px, 1.85, pz);
        g.add(pole);
      }
    }

    // Crimson striped arched canopy roof
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(w + 0.48, 0.07, d + 0.52), chaatAwningMat);
    canopy.position.set(0, 2.58, 0);
    g.add(canopy);
    const frontFringe = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.2, 0.04), crimsonMat);
    frontFringe.position.set(0, 2.46, (d + 0.52) * 0.5);
    g.add(frontFringe);
    const backFringe = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.2, 0.04), crimsonMat);
    backFringe.position.set(0, 2.46, -(d + 0.52) * 0.5);
    g.add(backFringe);

    // Signboard & warm hanging bulb
    addSignBoard(g, chaatSignTex, 1.98, 0.58, 0, 2.9, 0.28);
    addHangingLamp(g, 0, 2.52, 0.05, 0.36, phase);

    enableShadow(g);
    return { group: g, w: w + 0.6, d: d + 0.45, h: 3.25 };
  }

  // ── 3. FRESH FRUIT & TENDER COCONUT CART ─────────────────────────────────
  const fruitSignTex = makeSignTexture('FRESH FRUITS', 'MANGO  •  COCONUT  •  WATERMELON', {
    bg: '#1c5429',
    bgBottom: '#103318',
    border: '#ffd24d',
    text: '#fff9e6',
    subColor: '#d9ff8f',
    accent: '#ff8a1f',
  });
  const umbrellaTex = makeStripedTexture('#e64a2e', '#fff2cc', 12);
  const umbrellaMat = new THREE.MeshStandardMaterial({ map: umbrellaTex, roughness: 0.78, side: THREE.DoubleSide });

  function buildFruitCart(phase = 0) {
    const g = new THREE.Group();
    const w = 2.55, d = 1.38;

    // 4 spoked cart wheels
    for (const ax of [-0.9, 0.9]) {
      const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, d + 0.22, 8), ironMat);
      axle.rotation.x = Math.PI / 2;
      axle.position.set(ax, 0.36, 0);
      g.add(axle);
      addSpokedWheel(g, ax, 0.36, d * 0.5 + 0.09, 0.35, 0.055);
      addSpokedWheel(g, ax, 0.36, -d * 0.5 - 0.09, 0.35, 0.055);
    }

    // Slatted wooden cart bed
    const bed = new THREE.Mesh(new THREE.BoxGeometry(w, 0.58, d), woodMat);
    bed.position.y = 0.68;
    g.add(bed);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.12, d + 0.1), darkWoodMat);
    lip.position.y = 0.99;
    g.add(lip);

    // Push handles
    for (const hz of [-0.4, 0.4]) {
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.55, 8), darkWoodMat);
      handle.rotation.z = Math.PI / 2;
      handle.position.set(w * 0.5 + 0.24, 0.92, hz);
      g.add(handle);
    }

    // Helper for angled wooden fruit crate
    function makeCrate(cw, cd, x, y, z, tilt = 0.2) {
      const crate = new THREE.Group();
      crate.position.set(x, y, z);
      crate.rotation.x = tilt;
      const floor = new THREE.Mesh(new THREE.BoxGeometry(cw, 0.06, cd), lightWoodMat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(cw, 0.22, 0.04), darkWoodMat);
      back.position.set(0, 0.1, -cd * 0.5 + 0.02);
      const front = new THREE.Mesh(new THREE.BoxGeometry(cw, 0.15, 0.04), darkWoodMat);
      front.position.set(0, 0.07, cd * 0.5 - 0.02);
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, cd), darkWoodMat);
      l.position.set(-cw * 0.5 + 0.02, 0.08, 0);
      const r = l.clone();
      r.position.x = cw * 0.5 - 0.02;
      crate.add(floor, back, front, l, r);
      g.add(crate);
      return crate;
    }

    // Crate 1: Golden mangoes
    const mangoCrate = makeCrate(0.7, 0.62, -0.78, 1.18, -0.18, 0.22);
    const mangoMat = new THREE.MeshStandardMaterial({ color: 0xffb326, roughness: 0.48 });
    const mangoGeo = new THREE.SphereGeometry(0.07, 10, 8);
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(mangoGeo, mangoMat);
      m.scale.set(1.25, 0.85, 0.92);
      const col = i % 4;
      const row = Math.floor((i % 8) / 4);
      const layer = Math.floor(i / 8);
      m.position.set(-0.2 + col * 0.13 + layer * 0.05, 0.1 + layer * 0.09, -0.12 + row * 0.18 + (layer * 0.03));
      mangoCrate.add(m);
    }

    // Crate 2: Oranges
    const orangeCrate = makeCrate(0.7, 0.62, -0.02, 1.18, -0.18, 0.22);
    const orangeMat = new THREE.MeshStandardMaterial({ color: 0xff6e14, roughness: 0.52 });
    const orangeGeo = new THREE.SphereGeometry(0.068, 10, 8);
    for (let i = 0; i < 14; i++) {
      const o = new THREE.Mesh(orangeGeo, orangeMat);
      const col = i % 4;
      const row = Math.floor((i % 8) / 4);
      const layer = Math.floor(i / 8);
      o.position.set(-0.2 + col * 0.135 + layer * 0.04, 0.1 + layer * 0.095, -0.12 + row * 0.18);
      orangeCrate.add(o);
    }

    // Crate 3: Green tender coconuts
    const cocoCrate = makeCrate(0.78, 0.68, 0.78, 1.16, -0.1, 0.15);
    const cocoMat = new THREE.MeshStandardMaterial({ color: 0x3b8c32, roughness: 0.55 });
    const cocoTipMat = new THREE.MeshStandardMaterial({ color: 0xefe3bd, roughness: 0.75 });
    const cocoGeo = new THREE.SphereGeometry(0.11, 10, 8);
    for (let i = 0; i < 7; i++) {
      const c = new THREE.Mesh(cocoGeo, cocoMat);
      c.scale.set(0.95, 1.22, 0.95);
      const px = -0.22 + (i % 3) * 0.22;
      const pz = i < 3 ? -0.12 : i < 6 ? 0.12 : 0.0;
      const py = i < 6 ? 0.14 : 0.3;
      c.position.set(px, py, pz);
      cocoCrate.add(c);
      if (i === 6) {
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.02, 8), cocoTipMat);
        cap.position.set(px, py + 0.125, pz);
        cocoCrate.add(cap);
      }
    }

    // Front row: Striped watermelons
    const melonMat = new THREE.MeshStandardMaterial({ map: watermelonTex, roughness: 0.45 });
    const melonPositions = [
      [-0.86, 1.18, 0.38], [-0.42, 1.18, 0.38], [0.02, 1.18, 0.38],
      [-0.64, 1.4, 0.34],
    ];
    for (const [mx, my, mz] of melonPositions) {
      const melon = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), melonMat);
      melon.scale.set(1.18, 0.94, 0.96);
      melon.position.set(mx, my, mz);
      g.add(melon);
    }

    // Bright red halved watermelon wedge showing fresh pulp
    const slice = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.06, 12, 1, false, 0, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.42 })
    );
    slice.rotation.z = Math.PI / 2;
    slice.rotation.y = 0.4;
    slice.position.set(0.45, 1.14, 0.42);
    g.add(slice);

    // Central striped umbrella canopy
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 2.35, 10), darkWoodMat);
    mast.position.set(0, 2.1, -0.05);
    g.add(mast);

    const parasol = new THREE.Group();
    parasol.position.set(0, 2.86, -0.05);
    parasol.rotation.x = 0.08;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.75, 0.68, 16, 1, true), umbrellaMat);
    cone.position.y = 0.12;
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), brassMat);
    finial.position.y = 0.5;
    parasol.add(cone, finial);

    // Hanging banana bunch underneath canopy rim
    const bananaMat = new THREE.MeshStandardMaterial({ color: 0xf7cf2d, roughness: 0.52 });
    const bunch = new THREE.Group();
    bunch.position.set(-0.92, -0.22, 0.25);
    for (let b = 0; b < 6; b++) {
      const a = (b / 6) * Math.PI * 2;
      const banana = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.022, 6, 10, Math.PI * 0.78), bananaMat);
      banana.position.set(Math.cos(a) * 0.04, -0.06, Math.sin(a) * 0.04);
      banana.rotation.y = a;
      banana.rotation.z = -0.6;
      bunch.add(banana);
    }
    parasol.add(bunch);
    g.add(parasol);

    // Signboard mounted cleanly on front of cart bed + warm lamp
    addSignBoard(g, fruitSignTex, 1.92, 0.52, 0, 0.76, d * 0.5 + 0.06);
    addHangingLamp(g, 0.62, 2.66, 0.35, 0.3, phase);

    enableShadow(g);
    return { group: g, w: w + 0.6, d: d + 0.55, h: 3.35 };
  }

  // ── 4. MARIGOLD GARLAND & FLOWER SHOP ────────────────────────────────────
  const phoolSignTex = makeSignTexture('PHOOL MANDI', 'MARIGOLD  •  LOTUS  •  PUJA FLOWERS', {
    bg: '#8a3109',
    bgBottom: '#4f1903',
    border: '#ffd659',
    text: '#fff6e3',
    subColor: '#ffda78',
    accent: '#e04884',
  });

  function buildPhoolMandi(phase = 0) {
    const g = new THREE.Group();
    const w = 2.65, d = 1.5;

    // Tiered wooden stand
    const tierHeights = [0.42, 0.78, 1.14];
    tierHeights.forEach((ty, idx) => {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, 0.06, 0.44), lightWoodMat);
      shelf.position.set(0, ty, 0.38 - idx * 0.4);
      g.add(shelf);
    });
    // Sideboard frames
    for (const sx of [-w * 0.48, w * 0.48]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.2, d - 0.08), darkWoodMat);
      side.position.set(sx, 0.6, -0.02);
      g.add(side);
    }

    // Timber pergola frame overhead for hanging garlands
    for (const px of [-w * 0.48, w * 0.48]) {
      for (const pz of [-d * 0.45, d * 0.45]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.056, 2.55, 8), darkWoodMat);
        post.position.set(px, 1.275, pz);
        g.add(post);
      }
      const sideBeam = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, d + 0.15), darkWoodMat);
      sideBeam.position.set(px, 2.55, 0);
      g.add(sideBeam);
    }
    const frontBeam = new THREE.Mesh(new THREE.BoxGeometry(w + 0.25, 0.1, 0.09), darkWoodMat);
    frontBeam.position.set(0, 2.55, d * 0.45);
    const backBeam = frontBeam.clone();
    backBeam.position.z = -d * 0.45;
    g.add(frontBeam, backBeam);

    // Lightweight green bamboo/leaf canopy top
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(w + 0.32, 0.08, d + 0.2), leafGreenMat);
    canopy.position.set(0, 2.63, 0);
    g.add(canopy);

    // Vivid hanging vertical marigold & pink lotus garland strands across front beam
    const puffGeo = new THREE.DodecahedronGeometry(0.068, 0);
    for (let s = 0; s < 11; s++) {
      const gx = -1.1 + s * 0.22;
      const isLotusStrand = s === 2 || s === 5 || s === 8;
      const strandLen = 7 + (s % 3) * 2;
      for (let k = 0; k < strandLen; k++) {
        const mat = isLotusStrand
          ? (k % 2 === 0 ? lotusPinkMat : creamMat)
          : (k % 3 === 0 ? marigoldGoldMat : marigoldOrangeMat);
        const bead = new THREE.Mesh(puffGeo, mat);
        bead.position.set(gx, 2.45 - k * 0.105, d * 0.45 + 0.04);
        bead.scale.setScalar(k === strandLen - 1 ? 1.15 : 0.92);
        g.add(bead);
      }
    }

    // Draped catenary marigold swag across the front arch
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const sx = -1.18 + t * 2.36;
      const sag = Math.sin(t * Math.PI) * 0.36;
      const bead = new THREE.Mesh(puffGeo, i % 2 === 0 ? marigoldOrangeMat : marigoldGoldMat);
      bead.position.set(sx, 2.44 - sag, d * 0.45 + 0.08);
      bead.scale.setScalar(1.05);
      g.add(bead);
    }

    // Brass thalis & terracotta flower pots on the tiered shelves
    const flowerMats = [marigoldOrangeMat, marigoldGoldMat, lotusPinkMat, crimsonMat];
    for (let tier = 0; tier < 3; tier++) {
      const ty = tierHeights[tier] + 0.03;
      const tz = 0.38 - tier * 0.4;
      for (let b = -2; b <= 2; b++) {
        const bx = b * 0.48;
        const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.1, 10), tier === 0 ? brassMat : terracottaMat);
        tray.position.set(bx, ty + 0.05, tz);
        g.add(tray);
        const mound = new THREE.Mesh(new THREE.SphereGeometry(0.135, 8, 6), flowerMats[(b + tier + 4) % 4]);
        mound.scale.set(1.05, 0.65, 1.05);
        mound.position.set(bx, ty + 0.11, tz);
        g.add(mound);
      }
    }

    // Signboard & warm hanging lantern
    addSignBoard(g, phoolSignTex, 2.02, 0.58, 0, 2.94, 0.45);
    addHangingLamp(g, 0, 2.5, 0.05, 0.42, phase);

    enableShadow(g);
    return { group: g, w: w + 0.35, d: d + 0.35, h: 3.3 };
  }

  // ── 5. SPICE & MASALA SACK STALL ─────────────────────────────────────────
  const spiceSignTex = makeSignTexture('SPICE MARKET', 'SAFFRON  •  TURMERIC  •  MASALA', {
    bg: '#4d2312',
    bgBottom: '#2b1208',
    border: '#f0b842',
    text: '#fff4da',
    subColor: '#ffcc66',
    accent: '#c9321e',
  });
  const spiceAwningTex = makeStripedTexture('#c96a1b', '#6b2814', 10);
  const spiceAwningMat = new THREE.MeshStandardMaterial({ name:'spiceAwningMat', map: spiceAwningTex, bumpMap:burlapTex, bumpScale:.008, roughness:.97, side: THREE.DoubleSide });

  function buildSpiceMarket(phase = 0) {
    const g = new THREE.Group();
    const w = 2.6, d = 1.6;

    // Low wooden platform deck
    const deck = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, d), darkWoodMat);
    deck.position.y = 0.08;
    g.add(deck);

    // Back counter table for brass weighing scale & jars
    const table = new THREE.Mesh(new THREE.BoxGeometry(w - 0.16, 0.82, 0.62), woodMat);
    table.position.set(0, 0.56, -0.44);
    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, 0.07, 0.7), lightWoodMat);
    tableTop.position.set(0, 1.0, -0.44);
    g.add(table, tableTop);

    // 4 Corner poles & canvas awning
    for (const px of [-w * 0.46, w * 0.46]) {
      for (const pz of [-d * 0.44, d * 0.42]) {
        const h = pz < 0 ? 2.4 : 2.15;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.052, h, 8), darkWoodMat);
        post.position.set(px, 0.16 + h * 0.5, pz);
        g.add(post);
      }
    }
    const awning = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.45, d + 0.5), spiceAwningMat);
    awning.position.set(0, 2.44, 0.02);
    awning.rotation.x = -Math.PI / 2 + 0.18;
    g.add(awning);

    // 6 Open burlap sacks overflowing with vivid spice cones
    const spices = [
      { x: -0.92, z: 0.36, color: 0xc92616 }, // Kashmiri chili
      { x: -0.52, z: 0.42, color: 0xf0b818 }, // Turmeric (haldi)
      { x: -0.12, z: 0.34, color: 0xe6651c }, // Saffron orange
      { x:  0.28, z: 0.42, color: 0x6ea63a }, // Pistachio green
      { x:  0.68, z: 0.34, color: 0x9c6230 }, // Coriander masala
      { x:  1.02, z: 0.42, color: 0x3b2c25 }, // Black pepper/mustard
    ];
    spices.forEach((sp, idx) => {
      const sack = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.42, 12), burlapMat);
      sack.position.set(sp.x, 0.37, sp.z);
      // Rolled sack collar
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.036, 7, 12), burlapMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(sp.x, 0.56, sp.z);
      // Conical vibrant spice mound
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.165, 0.28 + (idx % 2) * 0.04, 12),
        new THREE.MeshStandardMaterial({ color: sp.color, roughness: 0.92 })
      );
      cone.position.set(sp.x, 0.7 + (idx % 2) * 0.02, sp.z);
      g.add(sack, collar, cone);
    });

    // Brass weighing scale on counter top
    const scale = new THREE.Group();
    scale.position.set(-0.18, 1.04, -0.38);
    const sBase = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.05, 12), brassMat);
    const sPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.026, 0.42, 8), brassMat);
    sPillar.position.y = 0.22;
    const sBeam = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.024, 0.024), brassMat);
    sBeam.position.y = 0.42;
    scale.add(sBase, sPillar, sBeam);
    for (const side of [-0.21, 0.21]) {
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.22, 5), brassMat);
      chain.position.set(side, 0.31, 0);
      const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.055, 0.03, 12), brassMat);
      pan.position.set(side, 0.19, 0);
      scale.add(chain, pan);
    }
    g.add(scale);

    // Ceramic spice jars on counter
    const jarColors = [0xd9532f, 0xe8a82e, 0x2f7d6e, 0xf2e8d5];
    for (let i = 0; i < 4; i++) {
      const jx = 0.35 + i * 0.22;
      const jar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.078, 0.2, 10),
        new THREE.MeshStandardMaterial({ color: jarColors[i], roughness: 0.45 })
      );
      jar.position.set(jx, 1.14, -0.5);
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.068, 0.035, 10), brassMat);
      lid.position.set(jx, 1.255, -0.5);
      g.add(jar, lid);
    }

    // Signboard & warm hanging lamp
    addSignBoard(g, spiceSignTex, 2.02, 0.58, 0, 2.75, 0.38);
    addHangingLamp(g, 0, 2.34, 0.18, 0.34, phase);

    enableShadow(g);
    return { group: g, w: w + 0.35, d: d + 0.35, h: 3.1 };
  }

  // ── 6. SAMOSA & JALEBI SWEET SHOP ────────────────────────────────────────
  const mithaiSignTex = makeSignTexture('MITHAI SHOP', 'SAMOSA  •  JALEBI  •  HOT SWEETS', {
    bg: '#661430',
    bgBottom: '#360818',
    border: '#ffd052',
    text: '#fff6e0',
    subColor: '#ffda7a',
    accent: '#ff8a1f',
  });
  const mithaiAwningTex = makeStripedTexture('#7d183b', '#f2bd4e', 12);
  const mithaiAwningMat = new THREE.MeshStandardMaterial({ name:'mithaiAwningMat', map: mithaiAwningTex, bumpMap:burlapTex, bumpScale:.008, roughness:.97, side: THREE.DoubleSide });

  function buildMithaiShop(phase = 0) {
    const g = new THREE.Group();
    const w = 2.8, d = 1.68;

    // Base plinth
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.14, d + 0.16), stonePlinthMat);
    plinth.position.y = 0.07;
    g.add(plinth);

    // Lower maroon counter body
    const base = new THREE.Mesh(new THREE.BoxGeometry(w, 0.86, d * 0.62), new THREE.MeshStandardMaterial({ color: 0x6b1734, roughness: 0.74 }));
    base.position.set(0, 0.57, -0.18);
    g.add(base);

    const counterTop = new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, 0.08, d * 0.72), creamMat);
    counterTop.position.set(0, 1.04, -0.14);
    g.add(counterTop);

    // 4 Posts + festive striped awning
    for (const px of [-w * 0.46, w * 0.46]) {
      for (const pz of [-d * 0.42, d * 0.34]) {
        const h = pz < 0 ? 2.42 : 2.2;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.058, h, 8), darkWoodMat);
        post.position.set(px, 0.14 + h * 0.5, pz);
        g.add(post);
      }
    }
    const roof = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.55, d + 0.55), mithaiAwningMat);
    roof.position.set(0, 2.48, 0.04);
    roof.rotation.x = -Math.PI / 2 + 0.16;
    g.add(roof);

    // Warm glowing glass display case stacked with trays of sweets
    const caseW = 1.5, caseH = 0.62, caseD = 0.7;
    const caseBox = new THREE.Mesh(new THREE.BoxGeometry(caseW, caseH, caseD), warmGlassMat);
    caseBox.position.set(-0.46, 1.39, -0.08);
    g.add(caseBox);

    // Brass corner trims around display case
    for (const cx of [-caseW / 2, caseW / 2]) {
      for (const cz of [-caseD / 2, caseD / 2]) {
        const trim = new THREE.Mesh(new THREE.BoxGeometry(0.032, caseH + 0.02, 0.032), brassMat);
        trim.position.set(-0.46 + cx, 1.39, -0.08 + cz);
        g.add(trim);
      }
    }

    // Two internal sweet trays
    const samosaMat = new THREE.MeshStandardMaterial({ color: 0xc9832a, roughness: 0.76 });
    const jalebiMat = new THREE.MeshStandardMaterial({ color: 0xff6f00, emissive: 0x662200, emissiveIntensity: 0.28, roughness: 0.35 });
    const ladduMat = new THREE.MeshStandardMaterial({ color: 0xf5b82e, roughness: 0.7 });
    const barfiMat = new THREE.MeshStandardMaterial({ color: 0xf7ecd5, roughness: 0.6 });

    for (let tier = 0; tier < 2; tier++) {
      const ty = 1.14 + tier * 0.28;
      const tray = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.03, 0.52), steelMat);
      tray.position.set(-0.46, ty, -0.08);
      g.add(tray);

      if (tier === 0) {
        // Samosa pyramid (triangular golden cones)
        for (let i = 0; i < 6; i++) {
          const s = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.11, 3), samosaMat);
          s.position.set(-0.98 + (i % 3) * 0.14, ty + 0.07, -0.18 + Math.floor(i / 3) * 0.18);
          g.add(s);
        }
        // Coiled bright orange jalebis
        for (let i = 0; i < 5; i++) {
          const j = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.018, 6, 12), jalebiMat);
          j.rotation.x = Math.PI / 2;
          j.position.set(-0.22 + (i % 3) * 0.14, ty + 0.04, -0.16 + Math.floor(i / 3) * 0.16);
          g.add(j);
        }
      } else {
        // Laddu spheres + barfi squares
        for (let i = 0; i < 5; i++) {
          const ld = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), ladduMat);
          ld.position.set(-0.96 + i * 0.12, ty + 0.06, -0.08);
          g.add(ld);
        }
        for (let i = 0; i < 5; i++) {
          const bf = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.09), barfiMat);
          bf.position.set(-0.32 + i * 0.12, ty + 0.045, -0.08);
          g.add(bf);
        }
      }
    }

    // Wide iron kadhai wok beside display case with shimmering oil & rising steam
    const hearth = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.18, 14), terracottaMat);
    hearth.position.set(0.82, 1.17, -0.1);
    const kadhai = new THREE.Mesh(
      new THREE.SphereGeometry(0.34, 16, 10, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52),
      ironMat
    );
    kadhai.material = kadhai.material.clone();
    kadhai.material.side = THREE.DoubleSide;
    kadhai.position.set(0.82, 1.44, -0.1);
    const oil = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 0.3, 0.02, 14),
      new THREE.MeshStandardMaterial({ color: 0xe89b1e, emissive: 0x4d2200, emissiveIntensity: 0.2, roughness: 0.12, metalness: 0.3 })
    );
    oil.position.set(0.82, 1.36, -0.1);
    // Floating sizzling jalebis in wok
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const j = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.017, 6, 10), jalebiMat);
      j.rotation.x = Math.PI / 2;
      j.position.set(0.82 + Math.cos(a) * 0.12, 1.38, -0.1 + Math.sin(a) * 0.12);
      g.add(j);
    }
    // Slotted metal skimmer resting on wok rim
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.48, 6), steelMat);
    handle.position.set(1.08, 1.54, 0.08);
    handle.rotation.z = -0.78;
    g.add(hearth, kadhai, oil, handle);

    // Rising steam wisps above sizzling kadhai
    addSteamEmitter(g, 0.82, 1.44, -0.1, 6, 1.15, 0.3);

    // Festive hanging fairy lights along front eaves
    const bulbGeo = new THREE.SphereGeometry(0.036, 7, 6);
    for (let i = 0; i < 11; i++) {
      const fx = -1.35 + i * 0.27;
      const sag = Math.sin((i / 10) * Math.PI) * 0.14;
      const fMat = new THREE.MeshStandardMaterial({
        color: 0xfff3c4,
        emissive: i % 2 === 0 ? 0xffaa2b : 0xff6e3b,
        emissiveIntensity: 1.8,
        roughness: 0.2,
      });
      const fb = new THREE.Mesh(bulbGeo, fMat);
      fb.position.set(fx, 2.26 - sag, d * 0.56);
      g.add(fb);
      fairyBulbs.push({ mat: fMat, phase: phase + i * 0.6, baseIntensity: 1.8 });
    }

    // Signboard & warm hanging lamp
    addSignBoard(g, mithaiSignTex, 2.15, 0.62, 0, 2.82, 0.38);
    addHangingLamp(g, -0.45, 2.4, 0.22, 0.36, phase);

    enableShadow(g);
    return { group: g, w: w + 0.35, d: d + 0.35, h: 3.2 };
  }

  // ── Curated Collision-Free Placements ────────────────────────────────────
  // Strictly clear of NPC footpath lane (|x|=11.9..12.8), roads, arches,
  // existing stalls, Piaos, urns, Lotus Ponds, Bal Vatika parks, and Kedarnath Temple.
  const placements = [
    // Rajpath Outer Alcoves (|x| = 15.2)
    { type: 'chai', rival:'mbbs', x:  15.2, z:  49.5, rotY: -Math.PI / 2, baseY: 0.0 },
    { type: 'chaat',  x: -15.2, z:  69.0, rotY:  Math.PI / 2, baseY: 0.0 },
    { type: 'spice',  x:  15.2, z: 126.5, rotY: -Math.PI / 2, baseY: 0.0 },
    { type: 'mithai', x: -15.2, z: 146.0, rotY:  Math.PI / 2, baseY: 0.0 },
    { type: 'phool',  x: -15.2, z:  -2.0, rotY:  Math.PI / 2, baseY: 0.0 },

    // Temple Forecourt Plaza (clear of Piao at x=22, Urn at x=33.5, and Lotus Kund)
    { type: 'phool',  x:  27.8, z: -17.0, rotY:  0,           baseY: 0.24 },

    // Heritage Market Avenue (z = 22, resting flush on outer footpaths y = 0.24)
    { type: 'fruit',  x:  30.8, z:  13.2, rotY:  0,           baseY: 0.24 },
    { type: 'spice',  x: -41.5, z:  30.8, rotY:  Math.PI,     baseY: 0.24 },

    // Garden Ring Road (z = 100, resting flush on outer footpaths y = 0.24)
    { type: 'fruit',  x: -42.5, z:  91.2, rotY:  0,           baseY: 0.24 },
    { type: 'mithai', x:  42.5, z: 108.8, rotY:  Math.PI,     baseY: 0.24 },

    // Outside West & East Bal Vatika Parks (x = ±40, clear of z = 138 entrance paths)
    { type: 'chai',   x: -40.0, z: 142.8, rotY:  Math.PI,     baseY: 0.0 },
    { type: 'chaat',  x:  40.0, z: 142.8, rotY:  Math.PI,     baseY: 0.0 },
    {type:'fruit',x:277.7,z:232,rotY:0,baseY:.195,taj:true},
    {type:'chaat',x:278.2,z:248,rotY:Math.PI,baseY:.195,taj:true},
  ];

  const roadside=[];
  const rows=[
    ['spice',61,14.45,0],['mithai',72,14.45,0],['phool',80,14.45,0],
    ['fruit',64,29.55,Math.PI],['chaat',77,29.55,Math.PI],
    ['chai',-11.2,48],['fruit',11.2,56],['phool',-11.2,130],['chaat',11.2,138],
    ['spice',-11.2,210],['mithai',11.2,268],['fruit',-11.2,348],['chai',11.2,390]
  ];
  for(const [type,x,z,angle] of rows)placements.push({
    type,x,z,rotY:angle??-Math.sign(x)*Math.PI/2,baseY:.24,roadside:true
  });

  placements.push({type:'chai',rival:'jolly',x:15.2,z:53.1,rotY:-Math.PI/2,baseY:0});
  if(courtSite){
    buildCourt(group,courtSite,paving,addCollider);
    for(const p of placements)if(p.rival){
      p.x=courtSite.x+3;
      p.z=courtSite.z+(p.rival==='mbbs'?-1.8:1.8);
      p.baseY=.09;
    }
  }
  const teaShops={};
  const builders = {
    chai: buildChaiTapri,
    chaat: buildChaatCart,
    fruit: buildFruitCart,
    phool: buildPhoolMandi,
    spice: buildSpiceMarket,
    mithai: buildMithaiShop,
  };

  // Animated Anime Shopkeeper Vendors standing behind every thela / food cart!
  const vendorNPCs = [];
  const menu={
    chai:['MASALA CHAI','Rs 20   /   KULHAD'],fruit:['MANGOES','Rs 80   /   KG'],
    chaat:['ALOO CHAAT','Rs 45   /   PLATE'],mithai:['KAJU KATLI','Rs 180   /   BOX'],
    phool:['MARIGOLD','Rs 30   /   MALA'],spice:['GARAM MASALA','Rs 65   /   100 G']
  };
  const tags=new Map();
  function counterDetails(shop,type,idx){
    if(!tags.has(type))tags.set(type,makeSignTexture(...menu[type],{bg:'#243b35',bgBottom:'#101d1b'}));
    const side=idx%2?1:-1;
    const board=addSignBoard(shop,tags.get(type),.86,.31,side*.66,.72,type==='fruit'?.84:.92);
    board.rotation.x=-.09;
    // A folding hardwood easel with brass hinge pins.
    for(const s of [-1,1]){
      for(const tilt of [-.16,.16]){
        const leg=new THREE.Mesh(new THREE.BoxGeometry(.042,.88,.055),woodMat);
        leg.position.set(side*.66+s*.32,.44,board.position.z-.12+tilt*.41);
        leg.rotation.x=-tilt;
        shop.add(leg);
      }
      const pin=new THREE.Mesh(new THREE.SphereGeometry(.026,8,6),brassMat);
      pin.position.set(side*.66+s*.46,.72,board.position.z+.048);
      shop.add(pin);
    }
  }

  placements.forEach((p, idx) => {
    const { group: shop, w, d, h } = builders[p.type](idx * 1.13,p.rival);
    shop.traverse(node=>{
      const m=node.material;
      if(!m?.isMeshStandardMaterial)return;
      if(/wood/i.test(m.name)){m.userData.marketFinish='oak';m.color.setHex(m===darkWoodMat?0x815948:m===woodMat?0xd3aa89:0xffeed7)}
      else if(/brass|iron|steel|copper/i.test(m.name))m.userData.marketFinish='brass';
      else if(/burlap|awning|cloth|fabric/i.test(m.name)||[chaiAwningTex,chaatAwningTex,umbrellaTex,spiceAwningTex,mithaiAwningTex].includes(m.map))
        m.userData.marketFinish='canvas';
    });
    const gy = Math.max(safeH(p.x, p.z), p.baseY || 0);
    shop.position.set(p.x, gy, p.z);
    shop.rotation.y = p.rotY;
    group.add(shop);

    // Place a lively shopkeeper standing right behind the counter facing customers!
    const sk = marketActor(p.type==='fruit',p.taj?null:p.rival==='jolly'?12:idx,p.rival==='mbbs'?13:p.rival==='jolly'?10:null);
    shop.keeperRig=sk.grp;
    if(!p.taj)counterDetails(shop,p.type,idx);
    if(p.roadside){
      shop.userData.breakable='stall';
      roadside.push(shop);
    }
    sk.grp.position.set(0, 0, -Math.max(0.75, d * 0.5 + 0.32));
    if(p.rival){
      dressBrewer(sk,p.rival==='jolly');
      sk.grp.position.z=-.93;
      teaShops[p.rival]={shop,...sk};
    }
    shop.add(sk.grp);
    if(p.taj){
      sk.head.rotation.y=.18;
      sk.grp.position.x=.64;
    }
    vendorNPCs.push({ ...sk, taj:p.taj, phase: idx * 1.37 });

    if (typeof addCollider === 'function') {
      const c = Math.abs(Math.cos(p.rotY));
      const s = Math.abs(Math.sin(p.rotY));
      const aw = c * w + s * d;
      const ad = s * w + c * d;
      const body=addCollider(p.x,p.z,aw,ad,gy+h,false);
      if(p.roadside)shop.cityCollider=body;
    }
  });

  // ── Per-Frame Animation Update ───────────────────────────────────────────
  function update(elapsed) {
    // 1. Gently rising, drifting, fading steam wisps (Chai kettle & Kadhai wok)
    for (let i = 0; i < steamWisps.length; i++) {
      const st = steamWisps[i];
      const t = (elapsed * st.speed + st.phase) % 1.0;
      const sway = Math.sin(elapsed * 1.6 + st.phase * 12.0) * 0.06;
      st.sprite.position.set(
        st.originX + st.driftX * t + sway,
        st.originY + t * st.maxRise,
        st.originZ + st.driftZ * t
      );
      const sc = st.baseScale * (0.65 + t * 1.55);
      st.sprite.scale.set(sc, sc, 1);
      // Smooth fade-in then fade-out
      const alpha = Math.sin(t * Math.PI);
      st.sprite.material.opacity = alpha * 0.42;
    }

    // 2. Subtle warm hanging lamp glow pulse
    for (let i = 0; i < animatedLamps.length; i++) {
      const l = animatedLamps[i];
      const pulse = 0.9 + Math.sin(elapsed * 3.1 + l.phase) * 0.07 + Math.sin(elapsed * 7.3 + l.phase * 2.1) * 0.03;
      l.bulbMat.emissiveIntensity = l.baseIntensity * pulse;
      const hs = l.baseScale * (0.94 + (pulse - 0.9) * 1.2);
      l.halo.scale.set(hs, hs, 1);
      l.halo.material.opacity = 0.48 + (pulse - 0.85) * 0.6;
    }

    // 3. Twinkling festive fairy bulbs on Mithai Shop
    for (let i = 0; i < fairyBulbs.length; i++) {
      const fb = fairyBulbs[i];
      const twinkle = 0.78 + Math.sin(elapsed * 4.2 + fb.phase) * 0.22;
      fb.mat.emissiveIntensity = fb.baseIntensity * twinkle;
    }

    // 4. Subtle lively breathing & welcoming wave on every street vendor shopkeeper
    for (let i = 0; i < vendorNPCs.length; i++) {
      const v = vendorNPCs[i];
      v.torso.scale.y = 1 + Math.sin(elapsed * 2.1 + v.phase) * 0.025;
      v.head.userData.blink?.(elapsed);
      v.expression?.(elapsed,false);
      v.head.rotation.y = Math.sin(elapsed * 0.85 + v.phase) * 0.28;
      v.armR.rotation.x = -0.65 + Math.sin(elapsed * 2.4 + v.phase) * 0.16;
    }
  }

  return { group, update, teaShops, roadside, gateVendors:vendorNPCs.filter(v=>v.taj) };
}
