import * as THREE from 'three';

/**
 * Super-detailed Indian Sacred Lotus Pond (Padma Kund) with:
 * - Stepped sandstone Ghat basin descending into shimmering animated teal water
 * - Wide octagonal paved Parikrama footpath looping completely around the pond
 * - Raised kerbs, carved corner Deepastambha brass lamp pillars & flickering diyas
 * - Floating notched lotus pads, multi-layered pink/white blooming lotus flowers
 * - Floating golden earthen diyas gently drifting across the water
 * - Carved stone benches, arched viewing footbridge, Kalash marigold urns & bushes
 */
export function buildIndianLotusPond(scene, addCollider, getTerrainHeight, { x = 58, z = 60, radius = 6.8 } = {}) {
  const gy = getTerrainHeight(x, z);
  const root = new THREE.Group();
  root.position.set(x, gy, z);
  scene.add(root);

  const sandstone = new THREE.MeshStandardMaterial({ color: 0xe0bc92, roughness: 0.78, metalness: 0.06 });
  const sandstoneDark = new THREE.MeshStandardMaterial({ color: 0xb98d62, roughness: 0.84, metalness: 0.08 });
  const pavingMat = new THREE.MeshStandardMaterial({ color: 0xd8c3a5, roughness: 0.82, metalness: 0.05 });
  const kerbMat = new THREE.MeshStandardMaterial({ color: 0x5c4738, roughness: 0.85, metalness: 0.08 });
  const brass = new THREE.MeshStandardMaterial({ name:'brass', color: 0xf2c249, roughness: 0.26, metalness: 0.84 });
  const padMat = new THREE.MeshStandardMaterial({ name:'padMat', color: 0x2f7e42, roughness: 0.65, metalness: 0.04, side: THREE.DoubleSide });
  const pinkPetalMat = new THREE.MeshStandardMaterial({ name:'pinkPetalMat', color: 0xff8bb4, roughness: 0.48, side: THREE.DoubleSide });
  const whitePetalMat = new THREE.MeshStandardMaterial({ name:'whitePetalMat', color: 0xfff5f8, roughness: 0.45, side: THREE.DoubleSide });
  const marigoldMat = new THREE.MeshStandardMaterial({ name:'marigoldMat', color: 0xff9f1a, roughness: 0.58 });
  const leafMat = new THREE.MeshStandardMaterial({ name:'leafMat', color: 0x2a6f35, roughness: 0.78 });
  const flameMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffcc55).multiplyScalar(2.1) });

  // Animated shimmering lotus pond water shader
  const waterTime = { value: 0 };
  const waterMat = new THREE.ShaderMaterial({
    uniforms: { uTime: waterTime },
    vertexShader: /* glsl */`
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float r = length(p.xy);
        p.z += sin(r * 3.8 - uTime * 2.2) * 0.025 + cos(p.x * 2.4 + uTime * 1.4) * 0.015;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vec2 c = vUv - 0.5;
        float d = length(c) * 2.0;
        float ripple = 0.5 + 0.5 * sin(d * 20.0 - uTime * 3.2);
        vec3 deep = vec3(0.05, 0.28, 0.34);
        vec3 mid = vec3(0.10, 0.56, 0.58);
        vec3 glint = vec3(0.72, 0.96, 0.98);
        vec3 col = mix(mid, deep, smoothstep(0.15, 1.0, d));
        col = mix(col, glint, smoothstep(0.88, 1.0, ripple) * 0.35);
        gl_FragColor = vec4(col, 0.88);
      }
    `,
    transparent: true,
    depthWrite: false,
  });

  function createOctRingGeometry(rIn, rOut, height) {
    const shape = new THREE.Shape();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const px = Math.cos(a) * rOut;
      const py = Math.sin(a) * rOut;
      if (i === 0) shape.moveTo(px, py);
      else shape.lineTo(px, py);
    }
    shape.closePath();
    const hole = new THREE.Path();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const px = Math.cos(a) * rIn;
      const py = Math.sin(a) * rIn;
      if (i === 0) hole.moveTo(px, py);
      else hole.lineTo(px, py);
    }
    hole.closePath();
    shape.holes.push(hole);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    return geo;
  }

  // 1. Wide Octagonal Parikrama Footpath Looping Completely Around the Pond
  const pathOuterR = radius + 3.4;
  const pathGeo = createOctRingGeometry(radius + 0.15, pathOuterR, 0.22);
  const footpath = new THREE.Mesh(pathGeo, pavingMat);
  footpath.position.y = 0.02;
  footpath.receiveShadow = true;
  root.add(footpath);

  // Outer carved dark kerb ring seated flush on the footpath top (y = 0.24m)
  const outerKerb = new THREE.Mesh(
    createOctRingGeometry(pathOuterR - 0.15, pathOuterR + 0.28, 0.08),
    kerbMat
  );
  outerKerb.position.y = 0.24;
  outerKerb.castShadow = true;
  outerKerb.receiveShadow = true;
  root.add(outerKerb);

  // 2. Stepped Sandstone Ghat Basin Descending Into Water (solid extruded rims)
  const stepThickness = 0.18;
  for (let step = 0; step < 3; step++) {
    const rOut = radius + 0.4 - step * 0.48;
    const rIn = rOut - 0.52;
    const stepTopY = 0.34 - step * 0.14;
    const rimMesh = new THREE.Mesh(
      createOctRingGeometry(rIn, rOut, stepThickness),
      step === 0 ? sandstone : sandstoneDark
    );
    rimMesh.position.y = stepTopY - stepThickness;
    rimMesh.castShadow = true;
    rimMesh.receiveShadow = true;
    root.add(rimMesh);
  }

  // Shimmering animated teal lotus pond water surface
  const waterDisc = new THREE.Mesh(new THREE.CircleGeometry(radius - 0.55, 32), waterMat);
  waterDisc.rotation.x = -Math.PI / 2;
  waterDisc.position.y = 0.16;
  root.add(waterDisc);

  // 3. Central Sculpted Brass-and-Marble Lotus Fountain Pedestal
  const centerBase = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.25, 0.65, 12), sandstone);
  centerBase.position.y = 0.22;
  const centerStem = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, 1.15, 10), sandstoneDark);
  centerStem.position.y = 0.92;
  const centerBowl = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.45, 0.38, 12), brass);
  centerBowl.position.y = 1.52;
  const centerGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), flameMat);
  centerGem.position.y = 2.02;
  root.add(centerBase, centerStem, centerBowl, centerGem);

  // 4. Floating Notched Lotus Pads & Multi-Petal Blooming Lotus Flowers
  const bobbers = [];
  const padGeo = new THREE.CircleGeometry(0.46, 14, 0.18, Math.PI * 2 - 0.36);
  const petalGeo = new THREE.SphereGeometry(0.14, 7, 5);

  function addLotusFlower(fx, fz, scale = 1, isWhite = false) {
    const f = new THREE.Group();
    f.position.set(fx, 0.20, fz);
    f.scale.setScalar(scale);
    const mat = isWhite ? whitePetalMat : pinkPetalMat;
    // Outer ring of 8 cupped petals
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const p = new THREE.Mesh(petalGeo, mat);
      p.position.set(Math.cos(a) * 0.20, 0.05, Math.sin(a) * 0.20);
      p.scale.set(1.35, 0.38, 0.72);
      p.rotation.y = -a;
      p.rotation.z = 0.35;
      f.add(p);
    }
    // Inner ring of 6 upright petals
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.25;
      const p = new THREE.Mesh(petalGeo, mat);
      p.position.set(Math.cos(a) * 0.11, 0.12, Math.sin(a) * 0.11);
      p.scale.set(1.05, 0.42, 0.62);
      p.rotation.y = -a;
      p.rotation.z = 0.78;
      f.add(p);
    }
    const core = new THREE.Mesh(petalGeo, brass);
    core.position.y = 0.12;
    core.scale.setScalar(0.68);
    f.add(core);
    root.add(f);
    bobbers.push({ mesh: f, baseY: 0.20, phase: fx * 1.1 + fz * 0.7, amp: 0.025 });
  }

  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + (i % 3) * 0.22;
    const rad = 1.9 + (i % 4) * 0.98;
    const px = Math.cos(a) * rad;
    const pz = Math.sin(a) * rad;
    const pad = new THREE.Mesh(padGeo, padMat);
    pad.rotation.x = -Math.PI / 2;
    pad.rotation.z = a;
    pad.position.set(px, 0.18, pz);
    pad.scale.setScalar(0.75 + (i % 3) * 0.28);
    root.add(pad);
    if (i % 2 === 0) addLotusFlower(px, pz, 0.85 + (i % 3) * 0.22, i % 4 === 0);
  }

  // 5. Floating Glowing Golden Diyas drifting softly on the water
  const diyas = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const rad = 2.6 + (i % 2) * 1.4;
    const diya = new THREE.Group();
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.09, 0.08, 8), sandstoneDark);
    const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), flameMat);
    flame.position.y = 0.11;
    diya.add(bowl, flame);
    diya.position.set(Math.cos(a) * rad, 0.20, Math.sin(a) * rad);
    root.add(diya);
    diyas.push({ mesh: diya, angle: a, rad, speed: 0.08 + (i % 3) * 0.03 });
  }

  // 6. 4 Corner Deepastambha Brass Lamp Pillars + Carved Stone Benches + Kalash Marigold Urns
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const lx = Math.cos(a) * (radius + 2.2);
    const lz = Math.sin(a) * (radius + 2.2);
    // Deepastambha Lamp Pillar
    const lamp = new THREE.Group();
    lamp.position.set(lx, 0.22, lz);
    const lBase = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.48, 0.78), sandstoneDark);
    lBase.position.y = 0.24;
    const lShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 2.35, 8), sandstone);
    lShaft.position.y = 1.65;
    lShaft.castShadow = true;
    const lDish = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.22, 0.22, 10), brass);
    lDish.position.y = 2.88;
    const lFlame = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), flameMat);
    lFlame.position.y = 3.22;
    lamp.add(lBase, lShaft, lDish, lFlame);
    root.add(lamp);
    bobbers.push({ mesh: lFlame, baseY: 3.22, phase: i * 1.4, amp: 0.03 });

    // Carved Stone Garden Bench facing the pond between lamp pillars
    const ba = a + Math.PI / 4;
    const bx = Math.cos(ba) * (radius + 2.35);
    const bz = Math.sin(ba) * (radius + 2.35);
    const bench = new THREE.Group();
    bench.position.set(bx, 0.22, bz);
    bench.rotation.y = -ba;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.14, 2.15), sandstone);
    seat.position.y = 0.52;
    seat.castShadow = true;
    const leg1 = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.46, 0.22), sandstoneDark);
    leg1.position.set(0, 0.23, 0.82);
    const leg2 = leg1.clone();
    leg2.position.z = -0.82;
    bench.add(seat, leg1, leg2);
    root.add(bench);

    // Ornamental Kalash Urn overflowing with marigolds & green foliage beside each bench!
    const ux = Math.cos(ba + 0.24) * (radius + 2.85);
    const uz = Math.sin(ba + 0.24) * (radius + 2.85);
    const urn = new THREE.Group();
    urn.position.set(ux, 0.22, uz);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.58, 12), sandstoneDark);
    pot.position.y = 0.29;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.05, 8, 14), brass);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.58;
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 1), leafMat);
    bush.position.y = 0.72;
    const bloom = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), marigoldMat);
    bloom.position.set(0.14, 0.96, 0.08);
    const bloom2 = bloom.clone();
    bloom2.position.set(-0.15, 0.92, -0.06);
    urn.add(pot, rim, bush, bloom, bloom2);
    root.add(urn);
  }

  // Soft collider only for the central water basin so player walks freely all around the footpath!
  if (addCollider) addCollider(x, z, radius - 0.8, radius - 0.8, 0.9, false);

  function update(elapsed) {
    waterTime.value = elapsed;
    for (let i = 0; i < bobbers.length; i++) {
      const b = bobbers[i];
      b.mesh.position.y = b.baseY + Math.sin(elapsed * 2.2 + b.phase) * b.amp;
    }
    for (let i = 0; i < diyas.length; i++) {
      const d = diyas[i];
      d.angle += d.speed * 0.016;
      d.mesh.position.set(Math.cos(d.angle) * d.rad, 0.20 + Math.sin(elapsed * 3.0 + i) * 0.02, Math.sin(d.angle) * d.rad);
    }
  }

  return { update };
}
