import * as THREE from 'three';

/**
 * Community Playing Parks (West & East Bal Vatika)
 * Builds two super-detailed, well-landscaped community parks at:
 *  - West Park: x = -124, z = 218
 *  - East Park: x =  124, z = 218
 *
 * Exports: buildPlayingParks(scene, addCollider, getTerrainHeight) -> { update(elapsed) }
 */

// ── Procedural Canvas Textures ──────────────────────────────────────────────
function makeTurfTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  // Subtle mown lawn stripes
  for (let i = 0; i < 8; i++) {
    g.fillStyle = i % 2 === 0 ? '#3f994a' : '#47a853';
    g.fillRect(0, i * 32, 256, 32);
  }
  // Organic grass speckle
  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const l = Math.random() > 0.5 ? 'rgba(130, 220, 110, 0.22)' : 'rgba(28, 92, 38, 0.22)';
    g.fillStyle = l;
    g.fillRect(x, y, 2, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function makeSandstoneTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#d7c1a3';
  g.fillRect(0, 0, 256, 256);
  const tile = 64;
  for (let y = 0; y < 256; y += tile) {
    const offset = (y / tile) % 2 === 0 ? 0 : tile / 2;
    for (let x = -tile; x < 256 + tile; x += tile) {
      const shade = 200 + Math.floor((Math.random() - 0.5) * 20);
      g.fillStyle = `rgb(${shade + 18}, ${shade}, ${shade - 26})`;
      g.fillRect(x + offset + 2, y + 2, tile - 4, tile - 4);
    }
  }
  g.strokeStyle = 'rgba(110, 88, 66, 0.35)';
  g.lineWidth = 2;
  for (let y = 0; y <= 256; y += tile) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(256, y);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  return tex;
}

function makePitchTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 1024;
  const g = c.getContext('2d');
  // Warm rolled clay / coir pitch base
  g.fillStyle = '#c8aa7a';
  g.fillRect(0, 0, 256, 1024);
  // Subtle worn bowler/batter footmark patches near ends
  g.fillStyle = 'rgba(148, 114, 72, 0.32)';
  g.beginPath();
  g.ellipse(128, 140, 62, 70, 0, 0, Math.PI * 2);
  g.ellipse(128, 884, 62, 70, 0, 0, Math.PI * 2);
  g.fill();
  // Subtle grit grain
  for (let i = 0; i < 1800; i++) {
    g.fillStyle = Math.random() > 0.5 ? 'rgba(255,240,210,0.16)' : 'rgba(90,65,38,0.16)';
    g.fillRect(Math.random() * 256, Math.random() * 1024, 2, 2);
  }
  // Crisp white chalk crease markings at both ends
  g.strokeStyle = '#faf8f2';
  g.lineWidth = 8;
  const drawCrease = (bowlingY, dir) => {
    const poppingY = bowlingY + dir * 72;
    // Bowling crease
    g.beginPath();
    g.moveTo(36, bowlingY);
    g.lineTo(220, bowlingY);
    g.stroke();
    // Popping crease (wider)
    g.beginPath();
    g.moveTo(16, poppingY);
    g.lineTo(240, poppingY);
    g.stroke();
    // Return creases
    g.beginPath();
    g.moveTo(36, bowlingY - dir * 34);
    g.lineTo(36, poppingY + dir * 8);
    g.moveTo(220, bowlingY - dir * 34);
    g.lineTo(220, poppingY + dir * 8);
    g.stroke();
  };
  drawCrease(112, 1);
  drawCrease(912, -1);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSignTexture(label) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const g = c.getContext('2d');
  // Rich cream board with teal-gold decorative border
  g.fillStyle = '#fff6e0';
  g.fillRect(0, 0, 512, 128);
  g.strokeStyle = '#1b6d6b';
  g.lineWidth = 10;
  g.strokeRect(10, 10, 492, 108);
  g.strokeStyle = '#e89d24';
  g.lineWidth = 4;
  g.strokeRect(20, 20, 472, 88);
  g.fillStyle = '#164d4c';
  g.font = 'bold 42px Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(label, 256, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ── Single Community Park Builder ───────────────────────────────────────────
function buildSinglePark(scene, addCollider, getTerrainHeight, cfg, shared) {
  const { x: cx, z: cz, name, spinDir = 1, rotY = 0 } = cfg;
  const gy = getTerrainHeight(cx, cz);

  const root = new THREE.Group();
  root.position.set(cx, gy, cz);
  root.rotation.y = rotY;
  scene.add(root);

  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);
  const addLocalCollider = (owner, lx, lz, w, d, h = 2.6) => {
    if (!addCollider) return;
    const rx = lx * cosR + lz * sinR;
    const rz = -lx * sinR + lz * cosR;
    (owner.cityParts??=[]).push(addCollider(cx + rx, cz + rz, w, d, gy + h, false));
  };

  // Animators collected for this park
  const swings = [];
  const carousels = [];
  const seesaws = [];
  const lampGlobes = [];

  const W = 22;
  const D = 20;
  const pathWidth = 2.3;
  const turfW = W - pathWidth * 2; // 17.4
  const turfD = D - pathWidth * 2; // 15.4

  // Shared materials
  const {
    turfMat,
    pavingMat,
    kerbMat,
    pitchMat,
    sandMat,
    mulchMat,
    timberMat,
    teakMat,
    woodLightMat,
    steelBlueMat,
    steelTealMat,
    steelCoralMat,
    steelYellowMat,
    steelCreamMat,
    chromeMat,
    ironDarkMat,
    concreteMat,
    rubberMat,
    leafDarkMat,
    leafMidMat,
    binGreenMat,
    petalMats,
  } = shared;

  // ── 1. Base Sandstone Perimeter Footpath, Dark Stone Kerb & Emerald Turf ──
  // Outer dark stone kerb slab
  const kerbBase = new THREE.Mesh(new THREE.BoxGeometry(W + 0.56, 0.14, D + 0.56), kerbMat);
  kerbBase.position.y = 0.02;
  kerbBase.receiveShadow = true;
  root.add(kerbBase);

  // Wide paved sandstone perimeter walkway
  const paving = new THREE.Mesh(new THREE.BoxGeometry(W, 0.14, D), pavingMat);
  paving.position.y = 0.06;
  paving.receiveShadow = true;
  root.add(paving);

  // Inner kerb frame around the emerald turf
  const innerKerb = new THREE.Mesh(new THREE.BoxGeometry(turfW + 0.36, 0.12, turfD + 0.36), kerbMat);
  innerKerb.position.y = 0.10;
  innerKerb.receiveShadow = true;
  root.add(innerKerb);

  // Soft emerald turf base
  const turf = new THREE.Mesh(new THREE.BoxGeometry(turfW, 0.12, turfD), turfMat);
  turf.position.y = 0.12;
  turf.receiveShadow = true;
  root.add(turf);

  const groundY = 0.18; // Top surface of turf

  // Stepping stone connector from north entry arch into the park interior
  for (let i = 0; i < 4; i++) {
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.45, 0.04, 10), pavingMat);
    stone.position.set(0, groundY + 0.01, -6.9 + i * 0.92);
    stone.receiveShadow = true;
    root.add(stone);
  }

  // ── 1b. Welcoming Painted Park Entry Arch (Road-Facing North Side: z = -9.1) ──
  const archGroup = new THREE.Group();
  archGroup.position.set(0, 0.13, -9.1);
  root.add(archGroup);

  const archSpan = 4.6;
  for (const side of [-1, 1]) {
    const px = side * (archSpan / 2);
    const pBase = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.48, 0.68), kerbMat);
    pBase.position.set(px, 0.24, 0);
    pBase.castShadow = pBase.receiveShadow = true;
    archGroup.add(pBase);

    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 3.1, 0.42), steelTealMat);
    pillar.position.set(px, 1.85, 0);
    pillar.castShadow = pillar.receiveShadow = true;
    archGroup.add(pillar);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.56), steelYellowMat);
    cap.position.set(px, 3.45, 0);
    archGroup.add(cap);

    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), steelCoralMat);
    finial.position.set(px, 3.68, 0);
    finial.castShadow = true;
    archGroup.add(finial);

    addLocalCollider(archGroup, px, -9.1, 0.72, 0.72, 3.6);
  }

  // Upper decorative arch ring
  const archCurve = new THREE.Mesh(
    new THREE.TorusGeometry(archSpan / 2, 0.11, 10, 28, Math.PI),
    steelCoralMat
  );
  archCurve.position.set(0, 3.35, 0);
  archCurve.castShadow = true;
  archGroup.add(archCurve);

  // Horizontal crossbeams holding signboard
  const crossTop = new THREE.Mesh(new THREE.BoxGeometry(archSpan + 0.1, 0.12, 0.16), steelYellowMat);
  crossTop.position.set(0, 3.4, 0);
  archGroup.add(crossTop);

  const crossBot = new THREE.Mesh(new THREE.BoxGeometry(archSpan + 0.1, 0.1, 0.14), steelYellowMat);
  crossBot.position.set(0, 2.75, 0);
  archGroup.add(crossBot);

  // Painted welcome signboard (double-sided so visible from both road and inside park)
  const signTex = makeSignTexture(name);
  const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.48, metalness: 0.05 });
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.78, 0.12), [
    steelYellowMat, steelYellowMat, steelYellowMat, steelYellowMat, signMat, signMat,
  ]);
  signBoard.position.set(0, 3.08, 0);
  signBoard.castShadow = true;
  archGroup.add(signBoard);

  // Festive marigold/flower garland spheres along the curved arch
  for (let i = 1; i < 12; i++) {
    const a = (i / 12) * Math.PI;
    const gx = Math.cos(a) * (archSpan / 2);
    const gyArch = 3.35 + Math.sin(a) * (archSpan / 2);
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), petalMats[i % petalMats.length]);
    bead.position.set(gx, gyArch - 0.15, 0.06);
    archGroup.add(bead);
  }

  // ── 2. Animated Twin Swing Set (NW Quadrant: x = -5.0, z = -3.8) ──
  const swingGroup = new THREE.Group();
  swingGroup.position.set(-5.0, groundY, -3.8);
  root.add(swingGroup);

  const swingPad = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.04, 2.8), mulchMat);
  swingPad.position.y = 0.02;
  swingPad.receiveShadow = true;
  swingGroup.add(swingPad);

  const topY = 3.05;
  const halfSpanX = 2.05;
  const legSplayZ = 1.05;
  const legLen = Math.hypot(topY, legSplayZ);
  const legTilt = Math.atan2(legSplayZ, topY);

  // A-frame end supports
  for (const sx of [-1, 1]) {
    const ax = sx * halfSpanX;
    for (const sz of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, legLen, 10), steelBlueMat);
      leg.position.set(ax, topY / 2, sz * (legSplayZ / 2));
      leg.rotation.x = -sz * legTilt;
      leg.castShadow = true;
      swingGroup.add(leg);

      // Concrete anchor footing
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.14, 8), concreteMat);
      foot.position.set(ax, 0.07, sz * legSplayZ);
      swingGroup.add(foot);
    }
    // Mid-brace bar linking A-frame legs
    const brace = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, legSplayZ * 1.15, 8), steelYellowMat);
    brace.rotation.x = Math.PI / 2;
    brace.position.set(ax, 1.32, 0);
    swingGroup.add(brace);

    // Top corner bracket collar
    const collar = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), steelCoralMat);
    collar.position.set(ax, topY, 0);
    swingGroup.add(collar);

    // Small collider on each A-frame end only
    addLocalCollider(swingGroup, -5.0 + ax, -3.8, 0.5, 2.2, 3.1);
  }

  // Top horizontal crossbar
  const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, halfSpanX * 2 + 0.3, 12), steelBlueMat);
  crossbar.rotation.z = Math.PI / 2;
  crossbar.position.y = topY;
  crossbar.castShadow = true;
  swingGroup.add(crossbar);

  // Two swinging seats with chains
  const swingPositions = [-0.88, 0.88];
  const chainLen = 2.28;
  swingPositions.forEach((sx, idx) => {
    const pivot = new THREE.Group();
    pivot.position.set(sx, topY, 0);
    swingGroup.add(pivot);

    for (const side of [-1, 1]) {
      // Shackle ring on top crossbar
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.018, 6, 12), chromeMat);
      ring.rotation.y = Math.PI / 2;
      ring.position.set(side * 0.25, -0.02, 0);
      pivot.add(ring);

      // Steel chain rod
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, chainLen, 6), chromeMat);
      chain.position.set(side * 0.25, -chainLen / 2, 0);
      chain.castShadow = true;
      pivot.add(chain);
    }

    // Contoured seat
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.06, 0.32), idx === 0 ? steelCoralMat : steelYellowMat);
    seat.position.set(0, -chainLen, 0);
    seat.castShadow = seat.receiveShadow = true;
    pivot.add(seat);

    // Soft side straps/grips
    for (const side of [-1, 1]) {
      const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.1), rubberMat);
      clamp.position.set(side * 0.25, -chainLen + 0.03, 0);
      pivot.add(clamp);
    }

    swings.push({ pivot, phase: idx * 2.15, speed: 1.55 + idx * 0.12, amp: 0.34 - idx * 0.04 });
  });

  // ── 3. Detailed Slide Tower + Golden Sand Pit (NE Quadrant: x = 4.6, z = -3.4) ──
  const slideGroup = new THREE.Group();
  slideGroup.position.set(4.6, groundY, -3.4);
  root.add(slideGroup);

  const deckY = 1.9;
  const deckW = 1.9;
  const deckD = 1.9;

  // Four sturdy tower corner posts
  for (const px of [-deckW / 2, deckW / 2]) {
    for (const pz of [-deckD / 2, deckD / 2]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.25, 0.14), timberMat);
      post.position.set(px, 1.625, pz);
      post.castShadow = post.receiveShadow = true;
      slideGroup.add(post);

      const postFoot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.24), concreteMat);
      postFoot.position.set(px, 0.06, pz);
      slideGroup.add(postFoot);
    }
  }

  // Raised slatted deck platform
  const deck = new THREE.Mesh(new THREE.BoxGeometry(deckW + 0.14, 0.14, deckD + 0.14), teakMat);
  deck.position.y = deckY;
  deck.castShadow = deck.receiveShadow = true;
  slideGroup.add(deck);

  // Under-deck cross skirt beams
  for (const s of [-1, 1]) {
    const skirtX = new THREE.Mesh(new THREE.BoxGeometry(deckW, 0.16, 0.1), timberMat);
    skirtX.position.set(0, deckY - 0.14, s * (deckD / 2 - 0.02));
    slideGroup.add(skirtX);
    const skirtZ = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, deckD), timberMat);
    skirtZ.position.set(s * (deckW / 2 - 0.02), deckY - 0.14, 0);
    slideGroup.add(skirtZ);
  }

  // Safety guardrails on North (-z) and East (+x) sides
  const railNorth = new THREE.Mesh(new THREE.BoxGeometry(deckW, 0.09, 0.09), steelYellowMat);
  railNorth.position.set(0, deckY + 0.72, -deckD / 2);
  const railEast = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, deckD), steelYellowMat);
  railEast.position.set(deckW / 2, deckY + 0.72, 0);
  slideGroup.add(railNorth, railEast);

  for (let i = -2; i <= 2; i++) {
    const balN = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.72, 6), steelTealMat);
    balN.position.set(i * 0.34, deckY + 0.36, -deckD / 2);
    slideGroup.add(balN);
    const balE = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.72, 6), steelTealMat);
    balE.position.set(deckW / 2, deckY + 0.36, i * 0.34);
    slideGroup.add(balE);
  }

  // Colorful pitched pyramid canopy roof
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.75, 0.92, 4), steelCoralMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 3.55;
  roof.castShadow = true;
  slideGroup.add(roof);

  const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.09, 2.38), steelYellowMat);
  roofTrim.position.y = 3.12;
  slideGroup.add(roofTrim);

  const roofFinial = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), steelYellowMat);
  roofFinial.position.y = 4.04;
  slideGroup.add(roofFinial);

  // Rear/West Step Ladder (-x side) climbing up to the deck
  const ladderLen = Math.hypot(deckY, 1.35);
  const ladderAngle = Math.atan2(1.35, deckY);
  for (const lz of [-0.42, 0.42]) {
    const stringer = new THREE.Mesh(new THREE.BoxGeometry(0.08, ladderLen, 0.14), steelTealMat);
    stringer.position.set(-deckW / 2 - 0.68, deckY / 2, lz);
    stringer.rotation.z = -ladderAngle;
    stringer.castShadow = true;
    slideGroup.add(stringer);

    // Chrome safety handrail alongside ladder
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, ladderLen * 0.92, 8), chromeMat);
    rail.position.set(-deckW / 2 - 0.68, deckY / 2 + 0.46, lz * 1.12);
    rail.rotation.z = -ladderAngle;
    slideGroup.add(rail);
  }
  for (let i = 1; i <= 6; i++) {
    const t = i / 7;
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.78), steelYellowMat);
    step.position.set(-deckW / 2 - 1.35 * (1 - t), deckY * t, 0);
    step.castShadow = true;
    slideGroup.add(step);
  }

  // Curved Bright Angled Slide Chute extending South (+z) into the Golden Sand Pit
  const chuteCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, deckY - 0.05, deckD / 2 - 0.05),
    new THREE.Vector3(0, deckY - 0.25, deckD / 2 + 0.55),
    new THREE.Vector3(0, 0.95, deckD / 2 + 1.45),
    new THREE.Vector3(0, 0.34, deckD / 2 + 2.35),
    new THREE.Vector3(0, 0.22, deckD / 2 + 2.85),
  ]);
  // Chute bed (flattened ribbon using segmented boxes following curve for crisp flat sliding surface)
  const chuteSegs = 14;
  for (let i = 0; i < chuteSegs; i++) {
    const t0 = i / chuteSegs;
    const t1 = (i + 1) / chuteSegs;
    const p0 = chuteCurve.getPoint(t0);
    const p1 = chuteCurve.getPoint(t1);
    const mid = p0.clone().lerp(p1, 0.5);
    const segLen = p0.distanceTo(p1) + 0.04;
    const pitch = Math.atan2(p0.y - p1.y, p1.z - p0.z);

    const bed = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.07, segLen), steelYellowMat);
    bed.position.copy(mid);
    bed.rotation.x = pitch;
    bed.castShadow = bed.receiveShadow = true;
    slideGroup.add(bed);

    for (const side of [-1, 1]) {
      const lip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, segLen), steelCoralMat);
      lip.position.set(side * 0.41, mid.y + 0.1, mid.z);
      lip.rotation.x = pitch;
      lip.castShadow = true;
      slideGroup.add(lip);
    }
  }
  // Support leg near end of slide chute
  const chuteLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.65, 8), steelTealMat);
  chuteLeg.position.set(0, 0.32, deckD / 2 + 1.9);
  slideGroup.add(chuteLeg);

  // Recessed Golden Sand Pit beneath slide exit
  const pitZ = deckD / 2 + 2.25;
  const pitW = 2.95;
  const pitD = 2.35;
  const sandBed = new THREE.Mesh(new THREE.BoxGeometry(pitW - 0.24, 0.06, pitD - 0.24), sandMat);
  sandBed.position.set(0, 0.03, pitZ);
  sandBed.receiveShadow = true;
  slideGroup.add(sandBed);

  // Raised timber border edging framing the recessed sand pit
  const borderN = new THREE.Mesh(new THREE.BoxGeometry(pitW, 0.16, 0.18), timberMat);
  borderN.position.set(0, 0.08, pitZ - pitD / 2 + 0.09);
  const borderS = borderN.clone();
  borderS.position.z = pitZ + pitD / 2 - 0.09;
  const borderE = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, pitD - 0.36), timberMat);
  borderE.position.set(pitW / 2 - 0.09, 0.08, pitZ);
  const borderW = borderE.clone();
  borderW.position.x = -pitW / 2 + 0.09;
  [borderN, borderS, borderE, borderW].forEach((m) => {
    m.castShadow = m.receiveShadow = true;
    slideGroup.add(m);
  });

  // Soft collider only on the solid slide tower body (sand pit stays walkable!)
  addLocalCollider(slideGroup, 4.6, -3.4, deckW + 0.3, deckD + 0.3, 3.6);

  // ── 4. Animated Spinning Merry-Go-Round Carousel (SW Quadrant: x = -4.6, z = 2.8) ──
  const mgrGroup = new THREE.Group();
  mgrGroup.position.set(-4.6, groundY, 2.8);
  root.add(mgrGroup);

  const mgrR = 1.78;
  // Flush concrete safety base ring
  const mgrBase = new THREE.Mesh(new THREE.CylinderGeometry(mgrR + 0.22, mgrR + 0.28, 0.06, 24), concreteMat);
  mgrBase.position.y = 0.03;
  mgrBase.receiveShadow = true;
  mgrGroup.add(mgrBase);

  // Fixed center shaft footing
  const mgrHubBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.22, 12), ironDarkMat);
  mgrHubBase.position.y = 0.11;
  mgrGroup.add(mgrHubBase);

  // Rotating platform group
  const mgrSpin = new THREE.Group();
  mgrSpin.position.y = 0.24;
  mgrGroup.add(mgrSpin);

  const wedgeColors = [steelCoralMat, steelYellowMat, steelTealMat, steelCreamMat];
  const numWedges = 8;
  const wedgeAngle = (Math.PI * 2) / numWedges;
  for (let i = 0; i < numWedges; i++) {
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(mgrR, mgrR, 0.1, 4, 1, false, i * wedgeAngle, wedgeAngle),
      wedgeColors[i % wedgeColors.length]
    );
    seg.castShadow = seg.receiveShadow = true;
    mgrSpin.add(seg);
  }

  // Outer rubberized rim bumper ring
  const mgrRim = new THREE.Mesh(new THREE.TorusGeometry(mgrR, 0.055, 8, 32), ironDarkMat);
  mgrRim.rotation.x = Math.PI / 2;
  mgrRim.position.y = 0.01;
  mgrSpin.add(mgrRim);

  // Center spinning steel dome column
  const mgrPole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.96, 12), chromeMat);
  mgrPole.position.y = 0.5;
  mgrSpin.add(mgrPole);
  const mgrCap = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), steelCoralMat);
  mgrCap.position.y = 1.02;
  mgrSpin.add(mgrCap);

  // 4 Curved chrome grab-rail arches dividing the carousel
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const railCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * (mgrR - 0.18), 0.05, Math.sin(a) * (mgrR - 0.18)),
      new THREE.Vector3(Math.cos(a) * (mgrR - 0.18), 0.72, Math.sin(a) * (mgrR - 0.18)),
      new THREE.Vector3(Math.cos(a) * (mgrR * 0.58), 0.92, Math.sin(a) * (mgrR * 0.58)),
      new THREE.Vector3(Math.cos(a) * 0.14, 0.92, Math.sin(a) * 0.14),
    ]);
    const railMesh = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 14, 0.032, 8, false), chromeMat);
    railMesh.castShadow = true;
    mgrSpin.add(railMesh);
  }

  carousels.push({ mesh: mgrSpin, speed: 0.72 * spinDir });
  addLocalCollider(mgrGroup, -4.6, 2.8, 1.4, 1.4, 1.3);

  // ── 5. Animated Seesaw / Teeter-Totter (South-Center: x = 0.0, z = 4.95) ──
  const seesawGroup = new THREE.Group();
  seesawGroup.position.set(0.0, groundY, 4.95);
  root.add(seesawGroup);

  const fulFoot = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.1, 0.72), concreteMat);
  fulFoot.position.y = 0.05;
  seesawGroup.add(fulFoot);

  // Dual steel A-frame fulcrum plates
  for (const fz of [-0.14, 0.14]) {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.68, 0.07), steelBlueMat);
    plate.position.set(0, 0.39, fz);
    plate.castShadow = true;
    seesawGroup.add(plate);
  }
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.42, 10), chromeMat);
  axle.rotation.x = Math.PI / 2;
  axle.position.y = 0.66;
  seesawGroup.add(axle);

  // Rocking beam pivot
  const beamPivot = new THREE.Group();
  beamPivot.position.y = 0.66;
  seesawGroup.add(beamPivot);

  const plank = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.11, 0.28), steelYellowMat);
  plank.castShadow = plank.receiveShadow = true;
  beamPivot.add(plank);

  for (const side of [-1, 1]) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.36), side < 0 ? steelCoralMat : steelTealMat);
    seat.position.set(side * 1.82, 0.09, 0);
    seat.castShadow = true;
    beamPivot.add(seat);

    // Rubber bumper beneath seat
    const bumper = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.14, 8), rubberMat);
    bumper.position.set(side * 1.75, -0.11, 0);
    beamPivot.add(bumper);

    // U-shaped chrome grip handlebar
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.024, 6, 12, Math.PI), chromeMat);
    handle.rotation.y = Math.PI / 2;
    handle.position.set(side * 1.42, 0.18, 0);
    beamPivot.add(handle);
    for (const hz of [-0.14, 0.14]) {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.16, 6), chromeMat);
      stem.position.set(side * 1.42, 0.1, hz);
      beamPivot.add(stem);
    }
  }

  seesaws.push({ pivot: beamPivot, phase: spinDir > 0 ? 0 : 1.7, speed: 1.25, amp: 0.23 });
  addLocalCollider(seesawGroup, 0.0, 4.95, 1.0, 0.85, 0.9);

  // ── 6. Climbing Monkey Bars Frame (SE Quadrant: x = 4.6, z = 3.2) ──
  const monkeyGroup = new THREE.Group();
  monkeyGroup.position.set(4.6, groundY, 3.2);
  root.add(monkeyGroup);

  const mbLen = 3.4;
  const mbW = 1.05;
  const mbH = 2.28;

  const mbPad = new THREE.Mesh(new THREE.BoxGeometry(mbLen + 1.0, 0.04, mbW + 0.9), mulchMat);
  mbPad.position.y = 0.02;
  mbPad.receiveShadow = true;
  monkeyGroup.add(mbPad);

  // Four corner upright posts
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.06, mbH, 10), steelTealMat);
      post.position.set(sx * (mbLen / 2), mbH / 2, sz * (mbW / 2));
      post.castShadow = true;
      monkeyGroup.add(post);

      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.12, 8), concreteMat);
      foot.position.set(sx * (mbLen / 2), 0.06, sz * (mbW / 2));
      monkeyGroup.add(foot);
    }
    // End ladder climbing rungs
    for (let r = 1; r <= 4; r++) {
      const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, mbW, 8), steelYellowMat);
      rung.rotation.x = Math.PI / 2;
      rung.position.set(sx * (mbLen / 2), r * 0.45, 0);
      rung.castShadow = true;
      monkeyGroup.add(rung);
    }
    addLocalCollider(monkeyGroup, 4.6 + sx * (mbLen / 2), 3.2, 0.4, mbW + 0.25, mbH);
  }

  // Top side longitudinal bars
  for (const sz of [-1, 1]) {
    const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, mbLen + 0.08, 10), steelCoralMat);
    topBar.rotation.z = Math.PI / 2;
    topBar.position.set(0, mbH, sz * (mbW / 2));
    topBar.castShadow = true;
    monkeyGroup.add(topBar);
  }

  // 7 overhead monkey-bar rungs
  const numRungs = 7;
  for (let i = 0; i < numRungs; i++) {
    const rx = -mbLen / 2 + ((i + 1) / (numRungs + 1)) * mbLen;
    const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, mbW, 8), chromeMat);
    rung.rotation.x = Math.PI / 2;
    rung.position.set(rx, mbH, 0);
    rung.castShadow = true;
    monkeyGroup.add(rung);
  }

  // ── 7. Mini Cricket Practice Pitch (Center Strip: x = 0.0, z = -0.8) ──
  const pitchGroup = new THREE.Group();
  pitchGroup.position.set(0.0, groundY, -0.8);
  root.add(pitchGroup);

  const pitchW = 1.9;
  const pitchL = 7.4;
  const pitchMesh = new THREE.Mesh(new THREE.BoxGeometry(pitchW, 0.025, pitchL), pitchMat);
  pitchMesh.position.y = 0.012;
  pitchMesh.receiveShadow = true;
  pitchGroup.add(pitchMesh);

  // 3 Wooden stumps with 2 bails on EACH end
  const stumpZOffset = 2.88;
  for (const dir of [-1, 1]) {
    const sz = dir * stumpZOffset;
    for (const sx of [-0.14, 0, 0.14]) {
      const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.72, 8), woodLightMat);
      stump.position.set(sx, 0.36, sz);
      stump.castShadow = true;
      pitchGroup.add(stump);
    }
    // Two bails resting across the top of the stumps
    for (const bx of [-0.07, 0.07]) {
      const bail = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.13, 6), steelYellowMat);
      bail.rotation.z = Math.PI / 2;
      bail.position.set(bx, 0.73, sz);
      pitchGroup.add(bail);
    }
  }

  // Resting wooden cricket bat & leather red ball beside the south wicket
  const bat = new THREE.Group();
  bat.position.set(0.55, 0.28, stumpZOffset - 0.1);
  bat.rotation.set(0.28, -0.35, 0.25);
  const batBlade = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.56, 0.045), woodLightMat);
  const batHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.32, 6), steelTealMat);
  batHandle.position.y = 0.42;
  bat.add(batBlade, batHandle);
  pitchGroup.add(bat);

  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), steelCoralMat);
  ball.position.set(-0.42, 0.06, stumpZOffset - 0.45);
  pitchGroup.add(ball);

  // ── 8. Park Furniture & Landscaping (Benches, Lamps, Bins, Fences, Bushes) ──
  const buildBench = (bx, bz, rotY) => {
    const bench = new THREE.Group();
    bench.position.set(bx, 0.13, bz);
    bench.rotation.y = rotY;
    root.add(bench);

    // Cast-iron scrolled side legs
    for (const sx of [-0.82, 0.82]) {
      const legFront = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, 0.08), ironDarkMat);
      legFront.position.set(sx, 0.23, 0.22);
      const legBack = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.92, 0.08), ironDarkMat);
      legBack.position.set(sx, 0.46, -0.22);
      legBack.rotation.x = -0.14;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.48), ironDarkMat);
      arm.position.set(sx, 0.58, 0);
      bench.add(legFront, legBack, arm);
    }
    // Slatted teak seat planks
    for (let i = 0; i < 3; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.055, 0.14), teakMat);
      slat.position.set(0, 0.46, -0.14 + i * 0.16);
      slat.castShadow = slat.receiveShadow = true;
      bench.add(slat);
    }
    // Slatted teak backrest planks
    for (let i = 0; i < 2; i++) {
      const back = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.15, 0.05), teakMat);
      back.position.set(0, 0.72 + i * 0.18, -0.26 - i * 0.03);
      back.rotation.x = -0.14;
      back.castShadow = true;
      bench.add(back);
    }
    addLocalCollider(bench, bx, bz, Math.abs(Math.cos(rotY)) > 0.5 ? 2.0 : 0.72, Math.abs(Math.cos(rotY)) > 0.5 ? 0.72 : 2.0, 1.0);
  };

  // 4 benches positioned neatly on the sandstone perimeter footpath facing inward
  buildBench(-9.7, -0.6, Math.PI / 2);   // West edge facing East
  buildBench(9.7, -0.6, -Math.PI / 2);   // East edge facing West
  buildBench(-4.2, 8.75, Math.PI);       // South-West edge facing North
  buildBench(4.2, 8.75, Math.PI);        // South-East edge facing North

  // 4 Tall Park Lamps with warm glowing globes near the corners
  const lampCoords = [
    [-9.2, -8.2],
    [9.2, -8.2],
    [-9.2, 8.2],
    [9.2, 8.2],
  ];
  lampCoords.forEach(([lx, lz], idx) => {
    const lamp = new THREE.Group();
    lamp.position.set(lx, 0.13, lz);
    root.add(lamp);

    const lBase = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.46), kerbMat);
    lBase.position.y = 0.18;
    const lPost = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.11, 3.05, 10), ironDarkMat);
    lPost.position.y = 1.88;
    lPost.castShadow = true;
    const lCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.09, 0.16, 10), ironDarkMat);
    lCollar.position.y = 3.42;

    const globeMat = new THREE.MeshStandardMaterial({
      color: 0xfff3cc,
      emissive: 0xffc45a,
      emissiveIntensity: 1.55,
      roughness: 0.25,
    });
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 12), globeMat);
    globe.position.y = 3.68;

    const lCap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.16, 10), ironDarkMat);
    lCap.position.y = 3.98;

    lamp.add(lBase, lPost, lCollar, globe, lCap);
    lampGlobes.push({ mat: globeMat, phase: idx * 1.3 });
    addLocalCollider(lamp, lx, lz, 0.5, 0.5, 3.8);
  });

  // 2 Slatted Park Trash Bins
  const binCoords = [
    [-2.85, -8.35],
    [2.85, -8.35],
  ];
  binCoords.forEach(([bx, bz]) => {
    const bin = new THREE.Group();
    bin.position.set(bx, 0.13, bz);
    root.add(bin);

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.24, 0.72, 12), binGreenMat);
    body.position.y = 0.36;
    body.castShadow = true;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.03, 6, 14), ironDarkMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.72;
    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.45), ironDarkMat);
    lid.position.y = 0.74;
    bin.add(body, rim, lid);
  });

  // Low Decorative Cream Picket Corner Fences wrapping all 4 outer corners
  const buildCornerFence = (sx, sz) => {
    const cornerX = sx * (W / 2 - 0.12);
    const cornerZ = sz * (D / 2 - 0.12);
    const segLen = 3.2;
    const h = 0.78;

    // Along X edge
    const gX = new THREE.Group();
    gX.position.set(cornerX - sx * (segLen / 2), 0.13, cornerZ);
    root.add(gX);
    for (let i = 0; i <= 8; i++) {
      const px = -segLen / 2 + (i / 8) * segLen;
      const isPost = i === 0 || i === 8;
      const picket = new THREE.Mesh(
        new THREE.BoxGeometry(isPost ? 0.14 : 0.08, isPost ? h + 0.16 : h, isPost ? 0.14 : 0.05),
        steelCreamMat
      );
      picket.position.set(px, (isPost ? h + 0.16 : h) / 2, 0);
      picket.castShadow = true;
      gX.add(picket);
    }
    const rX1 = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.06, 0.07), steelCreamMat);
    rX1.position.y = 0.25;
    const rX2 = rX1.clone();
    rX2.position.y = 0.56;
    gX.add(rX1, rX2);

    // Along Z edge
    const gZ = new THREE.Group();
    gZ.position.set(cornerX, 0.13, cornerZ - sz * (segLen / 2));
    root.add(gZ);
    for (let i = 0; i <= 8; i++) {
      const pz = -segLen / 2 + (i / 8) * segLen;
      const isPost = i === 0 || i === 8;
      const picket = new THREE.Mesh(
        new THREE.BoxGeometry(isPost ? 0.14 : 0.05, isPost ? h + 0.16 : h, isPost ? 0.14 : 0.08),
        steelCreamMat
      );
      picket.position.set(0, (isPost ? h + 0.16 : h) / 2, pz);
      picket.castShadow = true;
      gZ.add(picket);
    }
    const rZ1 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, segLen), steelCreamMat);
    rZ1.position.y = 0.25;
    const rZ2 = rZ1.clone();
    rZ2.position.y = 0.56;
    gZ.add(rZ1, rZ2);
  };

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      buildCornerFence(sx, sz);
    }
  }

  // Lush Multi-Petal Flowering Bush Clusters around the border
  const buildFlowerBush = (bx, bz, scale = 1.0, seed = 0) => {
    const bush = new THREE.Group();
    bush.position.set(bx, 0.15, bz);
    root.add(bush);

    const lobes = [
      [0, 0.34 * scale, 0, 0.52 * scale, leafDarkMat],
      [-0.36 * scale, 0.26 * scale, 0.18 * scale, 0.38 * scale, leafMidMat],
      [0.34 * scale, 0.28 * scale, -0.16 * scale, 0.40 * scale, leafMidMat],
      [0.12 * scale, 0.42 * scale, 0.22 * scale, 0.34 * scale, leafDarkMat],
    ];
    lobes.forEach(([x, y, z, r, mat]) => {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), mat);
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = true;
      bush.add(m);
    });

    // Multi-petal blooming flowers dotted across the bush
    const bloomMat = petalMats[seed % petalMats.length];
    const bloomMat2 = petalMats[(seed + 2) % petalMats.length];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + seed * 0.7;
      const dist = (0.28 + (i % 2) * 0.18) * scale;
      const flower = new THREE.Group();
      flower.position.set(Math.cos(a) * dist, (0.48 + (i % 3) * 0.08) * scale, Math.sin(a) * dist);
      // 4 radiating petals + bright yellow center
      const pMat = i % 2 === 0 ? bloomMat : bloomMat2;
      for (let p = 0; p < 4; p++) {
        const pa = (p / 4) * Math.PI * 2;
        const petal = new THREE.Mesh(new THREE.SphereGeometry(0.065 * scale, 6, 5), pMat);
        petal.position.set(Math.cos(pa) * 0.065 * scale, 0, Math.sin(pa) * 0.065 * scale);
        petal.scale.set(1.0, 0.45, 1.0);
        flower.add(petal);
      }
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.045 * scale, 6, 5), steelYellowMat);
      core.position.y = 0.015 * scale;
      flower.add(core);
      bush.add(flower);
    }
  };

  const bushPlacements = [
    // Flanking the welcoming North entry arch
    [-4.2, -7.2, 1.1, 0],
    [4.2, -7.2, 1.1, 1],
    [-6.6, -7.2, 0.95, 2],
    [6.6, -7.2, 0.95, 3],
    // Inside corners near lamps
    [-7.9, -6.5, 1.05, 4],
    [7.9, -6.5, 1.05, 0],
    [-7.9, 6.6, 1.1, 1],
    [7.9, 6.6, 1.1, 2],
    // Framing the South border behind benches
    [-1.8, 7.15, 0.92, 3],
    [1.8, 7.15, 0.92, 4],
    // East & West flank accents
    [-8.0, 2.5, 0.88, 0],
    [8.0, 2.5, 0.88, 2],
  ];
  bushPlacements.forEach(([bx, bz, s, seed]) => buildFlowerBush(bx, bz, s, seed));

  // Keep the paving intact and let each piece of playground equipment fail independently.
  root.updateMatrixWorld(true);
  for(const child of root.children){
    if(!child.isGroup)continue;
    const {min,max}=new THREE.Box3().setFromObject(child);
    if(!Number.isFinite(max.y))continue;
    child.userData.breakable='equipment';
    (child.cityParts??=[]).push({minX:min.x,maxX:max.x,minZ:min.z,maxZ:max.z,minY:min.y,maxY:max.y});
  }
  return {
    update(elapsed) {
      for (let i = 0; i < swings.length; i++) {
        const s = swings[i];
        s.pivot.rotation.x = Math.sin(elapsed * s.speed + s.phase) * s.amp;
      }
      for (let i = 0; i < carousels.length; i++) {
        carousels[i].mesh.rotation.y = elapsed * carousels[i].speed;
      }
      for (let i = 0; i < seesaws.length; i++) {
        const ss = seesaws[i];
        ss.pivot.rotation.z = Math.sin(elapsed * ss.speed + ss.phase) * ss.amp;
      }
      for (let i = 0; i < lampGlobes.length; i++) {
        const l = lampGlobes[i];
        l.mat.emissiveIntensity = 1.45 + Math.sin(elapsed * 2.0 + l.phase) * 0.16;
      }
    },
  };
}

// ── Public Entrypoint ───────────────────────────────────────────────────────
export function buildPlayingParks(scene, addCollider, getTerrainHeight) {
  const turfTex = makeTurfTexture();
  const pavingTex = makeSandstoneTexture();
  const pitchTex = makePitchTexture();

  const shared = {
    turfMat: new THREE.MeshStandardMaterial({ name:'turfMat', map: turfTex, roughness: 0.9, metalness: 0.02 }),
    pavingMat: new THREE.MeshStandardMaterial({ name:'pavingMat', map: pavingTex, roughness: 0.82, metalness: 0.05 }),
    kerbMat: new THREE.MeshStandardMaterial({ name:'kerbMat', color: 0x4d433b, roughness: 0.86, metalness: 0.06 }),
    pitchMat: new THREE.MeshStandardMaterial({ name:'pitchMat', map: pitchTex, roughness: 0.88, metalness: 0.02 }),
    sandMat: new THREE.MeshStandardMaterial({ name:'sandMat', color: 0xe6c87d, roughness: 0.94, metalness: 0.02 }),
    mulchMat: new THREE.MeshStandardMaterial({ name:'mulchMat', color: 0x7e5438, roughness: 0.95, metalness: 0.02 }),
    timberMat: new THREE.MeshStandardMaterial({ name:'timberMat', color: 0x7c4f2a, roughness: 0.82, metalness: 0.04 }),
    teakMat: new THREE.MeshStandardMaterial({ name:'teakMat', color: 0x9c6535, roughness: 0.72, metalness: 0.05 }),
    woodLightMat: new THREE.MeshStandardMaterial({ name:'woodLightMat', color: 0xdcb981, roughness: 0.68, metalness: 0.04 }),
    steelBlueMat: new THREE.MeshStandardMaterial({ name:'steelBlueMat', color: 0x2e7bb8, roughness: 0.36, metalness: 0.55 }),
    steelTealMat: new THREE.MeshStandardMaterial({ name:'steelTealMat', color: 0x1e8c84, roughness: 0.36, metalness: 0.52 }),
    steelCoralMat: new THREE.MeshStandardMaterial({ name:'steelCoralMat', color: 0xe85a4f, roughness: 0.36, metalness: 0.42 }),
    steelYellowMat: new THREE.MeshStandardMaterial({ name:'steelYellowMat', color: 0xf4b632, roughness: 0.34, metalness: 0.4 }),
    steelCreamMat: new THREE.MeshStandardMaterial({ name:'steelCreamMat', color: 0xf5efe0, roughness: 0.65, metalness: 0.05 }),
    chromeMat: new THREE.MeshStandardMaterial({ name:'chromeMat', color: 0xe6edf2, roughness: 0.18, metalness: 0.92 }),
    ironDarkMat: new THREE.MeshStandardMaterial({ name:'ironDarkMat', color: 0x283034, roughness: 0.48, metalness: 0.72 }),
    concreteMat: new THREE.MeshStandardMaterial({ name:'concreteMat', color: 0xb7b2a6, roughness: 0.88, metalness: 0.04 }),
    rubberMat: new THREE.MeshStandardMaterial({ name:'rubberMat', color: 0x242628, roughness: 0.85, metalness: 0.08 }),
    leafDarkMat: new THREE.MeshStandardMaterial({ name:'leafDarkMat', color: 0x226630, roughness: 0.82 }),
    leafMidMat: new THREE.MeshStandardMaterial({ name:'leafMidMat', color: 0x35883e, roughness: 0.78 }),
    binGreenMat: new THREE.MeshStandardMaterial({ name:'binGreenMat', color: 0x2a6f44, roughness: 0.52, metalness: 0.32 }),
    petalMats: [
      new THREE.MeshStandardMaterial({ name:'flower', color: 0xff6b8b, roughness: 0.48 }), // rose pink
      new THREE.MeshStandardMaterial({ name:'flower', color: 0xff9f1a, roughness: 0.48 }), // marigold
      new THREE.MeshStandardMaterial({ name:'flower', color: 0xdc4c9e, roughness: 0.48 }), // magenta
      new THREE.MeshStandardMaterial({ name:'flower', color: 0xfff3f0, roughness: 0.45 }), // jasmine white
      new THREE.MeshStandardMaterial({ name:'flower', color: 0xff7043, roughness: 0.48 }), // coral orange
    ],
  };

  const westPark = buildSinglePark(
    scene,
    addCollider,
    getTerrainHeight,
    { x: -124, z: 218, name: 'WEST BAL VATIKA', spinDir: 1, rotY: Math.PI },
    shared
  );
  const eastPark = buildSinglePark(
    scene,
    addCollider,
    getTerrainHeight,
    { x: 124, z: 218, name: 'EAST BAL VATIKA', spinDir: -1, rotY: Math.PI },
    shared
  );

  function update(elapsed) {
    westPark.update(elapsed);
    eastPark.update(elapsed);
  }

  return { update };
}
