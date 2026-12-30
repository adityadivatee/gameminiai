import * as THREE from 'three';

/**
 * Multi-layer GPU-accelerated anime particle system for Kailasa Nagari:
 * 1. Drifting Sakura / Marigold / Gulmohar petals (custom curved petal shader, streams around player)
 * 2. Soft bokeh-glowing golden fireflies & spirit motes (mood-responsive)
 * 3. Ballistic Sacred Lotus Fountain water spray & mist droplets
 * 4. Rising warm ember sparks from temple & Kund Deepstambh lamp pillars
 * 5. Dynamic player footstep dust puffs, jump landing dust bursts & subtle sprint kinetic sparks
 */
export function createWorldParticleSystem(scene) {
  const timeUniform = { value: 0 };
  const playerPosUniform = { value: new THREE.Vector3(0, 0, 42) };
  const nightBoostUniform = { value: 0.45 };

  // =========================================================================
  // 1. DRIFTING ANIME PETALS (360 tumbling custom-shaped blossoms streaming around player)
  // =========================================================================
  const petalCount = 360;
  const petalGeo = new THREE.BufferGeometry();
  const petalPos = new Float32Array(petalCount * 3);
  const petalSeed = new Float32Array(petalCount * 4); // speed, phase, size, colorIndex
  for (let i = 0; i < petalCount; i++) {
    petalPos[i * 3] = (Math.random() - 0.5) * 90;
    petalPos[i * 3 + 1] = Math.random() * 22;
    petalPos[i * 3 + 2] = (Math.random() - 0.5) * 90;
    petalSeed[i * 4] = 0.65 + Math.random() * 0.9;
    petalSeed[i * 4 + 1] = Math.random() * Math.PI * 2;
    petalSeed[i * 4 + 2] = 10.0 + Math.random() * 14.0;
    petalSeed[i * 4 + 3] = Math.random();
  }
  petalGeo.setAttribute('position', new THREE.BufferAttribute(petalPos, 3));
  petalGeo.setAttribute('aSeed', new THREE.BufferAttribute(petalSeed, 4));

  const petalMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: timeUniform,
      uPlayerPos: playerPosUniform,
    },
    vertexShader: `
      attribute vec4 aSeed;
      uniform float uTime;
      uniform vec3 uPlayerPos;
      varying float vRot;
      varying float vColIdx;
      varying float vAlpha;

      void main() {
        float speed = aSeed.x;
        float phase = aSeed.y;
        float size = aSeed.z;
        vColIdx = aSeed.w;

        // Stream smoothly within a 90m x 22m x 90m volume centered on the player
        vec3 p = position;
        p.x += uTime * (1.35 * speed) + sin(uTime * 1.1 + phase) * 2.2;
        p.y -= uTime * (0.85 * speed);
        p.z += cos(uTime * 0.9 + phase * 1.3) * 1.8;

        vec3 rel = p - uPlayerPos;
        rel.x = mod(rel.x + 45.0, 90.0) - 45.0;
        rel.z = mod(rel.z + 45.0, 90.0) - 45.0;
        float h = mod(p.y, 22.0);
        vec3 worldPos = vec3(uPlayerPos.x + rel.x, h + 0.35, uPlayerPos.z + rel.z);

        vRot = uTime * (1.8 + speed * 1.4) + phase;
        float distFade = 1.0 - smoothstep(30.0, 44.0, length(rel.xz));
        float groundFade = smoothstep(0.35, 1.4, worldPos.y) * smoothstep(22.0, 19.0, worldPos.y);
        vAlpha = distFade * groundFade;

        vec4 mvPos = modelViewMatrix * vec4(worldPos, 1.0);
        gl_PointSize = clamp(size * (24.0 / max(1.0, -mvPos.z)), 2.5, 22.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying float vRot;
      varying float vColIdx;
      varying float vAlpha;

      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float c = cos(vRot);
        float s = sin(vRot);
        vec2 r = vec2(uv.x * c - uv.y * s, uv.x * s + uv.y * c);
        // Sculpted curved anime blossom petal silhouette (pointed oval with gentle notch)
        r.x *= 1.55;
        r.y += abs(r.x) * 0.25;
        float d = length(r);
        float mask = smoothstep(0.46, 0.30, d);
        if (mask < 0.05 || vAlpha < 0.02) discard;

        // Sakura pink, marigold gold, and gulmohar coral blossom palette
        vec3 colA = vec3(1.0, 0.68, 0.82); // Sakura pink
        vec3 colB = vec3(1.0, 0.78, 0.30); // Sacred marigold gold
        vec3 colC = vec3(1.0, 0.45, 0.32); // Gulmohar flame
        vec3 col = vColIdx < 0.48 ? colA : (vColIdx < 0.82 ? colB : colC);
        col += vec3(0.18) * smoothstep(0.35, 0.0, d);

        gl_FragColor = vec4(col, mask * vAlpha * 0.9);
      }
    `,
    transparent: true,
    depthWrite: false,
  });
  const petalPoints = new THREE.Points(petalGeo, petalMat);
  petalPoints.frustumCulled = false;
  scene.add(petalPoints);

  // =========================================================================
  // 2. GLOWING BOKEH FIREFLIES & SACRED SPIRIT MOTES (240 soft orbs)
  // =========================================================================
  const flyCount = 240;
  const flyGeo = new THREE.BufferGeometry();
  const flyPos = new Float32Array(flyCount * 3);
  const flySeed = new Float32Array(flyCount * 3); // phase, size, hueMix
  for (let i = 0; i < flyCount; i++) {
    flyPos[i * 3] = (Math.random() - 0.5) * 80;
    flyPos[i * 3 + 1] = 0.7 + Math.random() * 11.5;
    flyPos[i * 3 + 2] = (Math.random() - 0.5) * 80;
    flySeed[i * 3] = Math.random() * Math.PI * 2;
    flySeed[i * 3 + 1] = 10.0 + Math.random() * 16.0;
    flySeed[i * 3 + 2] = Math.random();
  }
  flyGeo.setAttribute('position', new THREE.BufferAttribute(flyPos, 3));
  flyGeo.setAttribute('aSeed', new THREE.BufferAttribute(flySeed, 3));

  const flyMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: timeUniform,
      uPlayerPos: playerPosUniform,
      uBoost: nightBoostUniform,
    },
    vertexShader: `
      attribute vec3 aSeed;
      uniform float uTime;
      uniform vec3 uPlayerPos;
      varying float vPulse;
      varying float vHue;
      varying float vAlpha;

      void main() {
        float phase = aSeed.x;
        float size = aSeed.y;
        vHue = aSeed.z;

        vec3 p = position;
        p.x += sin(uTime * 0.65 + phase) * 2.4;
        p.y += sin(uTime * 0.95 + phase * 1.7) * 0.9;
        p.z += cos(uTime * 0.58 + phase * 1.2) * 2.4;

        vec3 rel = p - uPlayerPos;
        rel.x = mod(rel.x + 40.0, 80.0) - 40.0;
        rel.z = mod(rel.z + 40.0, 80.0) - 40.0;
        vec3 worldPos = vec3(uPlayerPos.x + rel.x, max(0.5, p.y), uPlayerPos.z + rel.z);

        vPulse = 0.45 + 0.55 * sin(uTime * 2.8 + phase * 3.0);
        vAlpha = 1.0 - smoothstep(26.0, 39.0, length(rel.xz));

        vec4 mvPos = modelViewMatrix * vec4(worldPos, 1.0);
        gl_PointSize = clamp(size * (0.7 + 0.45 * vPulse) * (20.0 / max(1.0, -mvPos.z)), 3.0, 26.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uBoost;
      varying float vPulse;
      varying float vHue;
      varying float vAlpha;

      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        // Soft bokeh halo + bright warm/cyan star core
        float core = exp(-d * d * 28.0);
        float halo = smoothstep(0.5, 0.08, d) * 0.48;
        vec3 gold = vec3(1.0, 0.84, 0.42);
        vec3 cyan = vec3(0.42, 0.92, 1.0);
        vec3 col = mix(gold, cyan, step(0.76, vHue));
        col = mix(col, vec3(1.0, 0.98, 0.92), core * 0.75);
        float a = (core + halo) * vPulse * vAlpha * uBoost;
        gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const flyPoints = new THREE.Points(flyGeo, flyMat);
  flyPoints.frustumCulled = false;
  scene.add(flyPoints);

  // =========================================================================
  // 3. SACRED LOTUS FOUNTAIN WATER SPRAY & SHIMMERING MIST (220 ballistic droplets)
  // =========================================================================
  const sprayCount = 220;
  const sprayGeo = new THREE.BufferGeometry();
  const sprayPos = new Float32Array(sprayCount * 3);
  const sprayVel = new Float32Array(sprayCount * 4); // vx, vy, vz, phase
  for (let i = 0; i < sprayCount; i++) {
    const isApex = i < 90;
    const ang = Math.random() * Math.PI * 2;
    if (isApex) {
      // Sparkling droplets bursting upward from the Golden Kalasha spire
      sprayPos[i * 3] = Math.cos(ang) * 0.12;
      sprayPos[i * 3 + 1] = 4.95;
      sprayPos[i * 3 + 2] = -26.0 + Math.sin(ang) * 0.12;
      const spd = 0.55 + Math.random() * 0.95;
      sprayVel[i * 4] = Math.cos(ang) * spd;
      sprayVel[i * 4 + 1] = 1.65 + Math.random() * 1.45;
      sprayVel[i * 4 + 2] = Math.sin(ang) * spd;
    } else {
      // Fine splashing spray droplets rising around the 8 water-jet landing zones
      const jetIdx = i % 8;
      const jAng = (jetIdx / 8) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const r = 2.55 + (Math.random() - 0.5) * 0.45;
      sprayPos[i * 3] = Math.cos(jAng) * r;
      sprayPos[i * 3 + 1] = 0.72;
      sprayPos[i * 3 + 2] = -26.0 + Math.sin(jAng) * r;
      sprayVel[i * 4] = Math.cos(jAng) * (0.3 + Math.random() * 0.6);
      sprayVel[i * 4 + 1] = 0.9 + Math.random() * 1.1;
      sprayVel[i * 4 + 2] = Math.sin(jAng) * (0.3 + Math.random() * 0.6);
    }
    sprayVel[i * 4 + 3] = Math.random();
  }
  sprayGeo.setAttribute('position', new THREE.BufferAttribute(sprayPos, 3));
  sprayGeo.setAttribute('aVel', new THREE.BufferAttribute(sprayVel, 4));

  const sprayMat = new THREE.ShaderMaterial({
    uniforms: { uTime: timeUniform },
    vertexShader: `
      attribute vec4 aVel;
      uniform float uTime;
      varying float vLife;

      void main() {
        float life = fract(uTime * 0.95 + aVel.w);
        vLife = life;
        vec3 p = position + aVel.xyz * life + vec3(0.0, -3.4 * life * life, 0.0);
        p.y = max(0.68, p.y);
        vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
        float sz = mix(9.0, 22.0, life);
        gl_PointSize = clamp(sz * (14.0 / max(1.0, -mvPos.z)), 2.0, 24.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying float vLife;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float soft = smoothstep(0.5, 0.05, d);
        float fade = sin(vLife * 3.14159);
        vec3 col = mix(vec3(0.75, 0.96, 1.0), vec3(1.0), soft * 0.7);
        gl_FragColor = vec4(col, soft * fade * 0.55);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  scene.add(new THREE.Points(sprayGeo, sprayMat));

  // =========================================================================
  // 4. RISING TEMPLE & LAMP PILLAR GOLDEN EMBER SPARKS (140 rising embers)
  // =========================================================================
  const emberSources = [
    [-12.5, 10.3, -36.0],
    [12.5, 10.3, -36.0],
    [-6.35, 3.25, -31.05],
    [6.35, 3.25, -31.05],
    [-6.35, 3.25, -20.95],
    [6.35, 3.25, -20.95],
  ];
  const emberCount = 140;
  const emberGeo = new THREE.BufferGeometry();
  const emberPos = new Float32Array(emberCount * 3);
  const emberSeed = new Float32Array(emberCount * 3); // phase, driftX, driftZ
  for (let i = 0; i < emberCount; i++) {
    const src = emberSources[i % emberSources.length];
    emberPos[i * 3] = src[0] + (Math.random() - 0.5) * 0.35;
    emberPos[i * 3 + 1] = src[1];
    emberPos[i * 3 + 2] = src[2] + (Math.random() - 0.5) * 0.35;
    emberSeed[i * 3] = Math.random();
    emberSeed[i * 3 + 1] = (Math.random() - 0.5) * 1.4;
    emberSeed[i * 3 + 2] = (Math.random() - 0.5) * 1.4;
  }
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  emberGeo.setAttribute('aSeed', new THREE.BufferAttribute(emberSeed, 3));

  const emberMat = new THREE.ShaderMaterial({
    uniforms: { uTime: timeUniform },
    vertexShader: `
      attribute vec3 aSeed;
      uniform float uTime;
      varying float vLife;

      void main() {
        float life = fract(uTime * 0.42 + aSeed.x);
        vLife = life;
        vec3 p = position;
        p.y += life * 4.4;
        p.x += sin(uTime * 2.2 + aSeed.x * 12.0) * 0.35 * life + aSeed.y * life * 0.5;
        p.z += cos(uTime * 1.9 + aSeed.x * 9.0) * 0.35 * life + aSeed.z * life * 0.5;
        vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp((1.0 - life * 0.6) * 12.0 * (14.0 / max(1.0, -mvPos.z)), 2.0, 14.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying float vLife;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float glow = exp(-d * d * 22.0);
        vec3 col = mix(vec3(1.0, 0.92, 0.55), vec3(1.0, 0.38, 0.12), vLife);
        gl_FragColor = vec4(col, glow * (1.0 - vLife) * 0.92);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  scene.add(new THREE.Points(emberGeo, emberMat));

  // =========================================================================
  // 5. DYNAMIC PLAYER FOOTSTEP DUST, LANDING BURST & SPRINT KINETIC MOTES
  // =========================================================================
  const burstMax = 180;
  const bPos = new Float32Array(burstMax * 3);
  const bVel = new Float32Array(burstMax * 3);
  const bCol = new Float32Array(burstMax * 3);
  const bAge = new Float32Array(burstMax);
  const bLife = new Float32Array(burstMax);
  const bSize = new Float32Array(burstMax);
  bAge.fill(99);
  bLife.fill(1);

  const burstGeo = new THREE.BufferGeometry();
  burstGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
  burstGeo.setAttribute('aColor', new THREE.BufferAttribute(bCol, 3));
  burstGeo.setAttribute('aAlpha', new THREE.BufferAttribute(new Float32Array(burstMax), 1));
  burstGeo.setAttribute('aSize', new THREE.BufferAttribute(bSize, 1));

  const burstMat = new THREE.ShaderMaterial({
    vertexShader: `
      attribute vec3 aColor;
      attribute float aAlpha;
      attribute float aSize;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vColor = aColor;
        vAlpha = aAlpha;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(aSize * (5.0 / max(1.0, -mvPos.z)), 1.5, 11.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        if (vAlpha <= 0.01) discard;
        vec2 p = gl_PointCoord - 0.5;
        float d = length(p);
        if (d > 0.5) discard;
        // Soft matte dust grain (zero emissive core / zero bloom!)
        float soft = smoothstep(0.5, 0.14, d);
        gl_FragColor = vec4(vColor, soft * vAlpha * 0.55);
      }
    `,
    transparent: true,
    depthWrite: false,
  });
  const burstPoints = new THREE.Points(burstGeo, burstMat);
  burstPoints.frustumCulled = false;
  scene.add(burstPoints);

  // =========================================================================
  // Soft billowing dust and heavier grit have separate drag and lifetimes.
  const plume=document.createElement('canvas');
  plume.width=plume.height=128;
  const ctx=plume.getContext('2d');
  for(let i=0;i<68;i++) {
    const a=Math.random()*6.283,r=Math.random()*42;
    const x=64+r*Math.cos(a), y=64+r*Math.sin(a);
    const fade=ctx.createRadialGradient(x,y,0,x,y,10+Math.random()*14);
    fade.addColorStop(0,'rgba(255,255,255,.38)');
    fade.addColorStop(1,'rgba(255,255,255,0)');
    ctx.fillStyle=fade;
    ctx.fillRect(0,0,128,128);
  }
  const fogMap=new THREE.CanvasTexture(plume);
  const clouds=Array.from({length:52},()=>{
    const sprite=new THREE.Sprite(new THREE.SpriteMaterial({
      map:fogMap,color:0xd9b789,transparent:true,depthWrite:false
    }));
    sprite.visible=false;
    scene.add(sprite);
    return {sprite,v:new THREE.Vector3(),life:0,age:0};
  });
  const grit=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),
    new THREE.MeshLambertMaterial(),240);
  grit.frustumCulled=false;
  grit.count=0;
  // Allocate the colour attribute before the first draw, not on impact.
  grit.setColorAt(0,new THREE.Color());
  scene.add(grit);
  const specks=Array.from({length:240},()=>({p:new THREE.Vector3(),v:new THREE.Vector3(),life:0}));
  const pebble=new THREE.Object3D();
  const tint=new THREE.Color();
  let puffIndex=0,sandIndex=0;
  function emitLandingSmoke(origin,intensity=1) {
    const strength=THREE.MathUtils.clamp(intensity,.2,1.7);
    for(let i=0;i<22*strength;i++) {
      const puff=clouds[puffIndex++%clouds.length], angle=Math.random()*6.283;
      const speed=(1.4+Math.random()*6.8)*strength;
      puff.sprite.position.copy(origin);
      puff.sprite.position.y+=.065;
      puff.v.set(Math.cos(angle)*speed,.17+Math.random()*.44,Math.sin(angle)*speed);
      puff.age=0; puff.life=.48+Math.random()*.58+strength*.22;
      puff.size=(1.1+Math.random()*1.45)*strength;
      // Keep the feathered lower fringe near the ground so the surface
      // doesn't slice through the opaque middle of the dust sprite.
      puff.sprite.center.set(.5,.18);
      puff.sprite.material.rotation=(Math.random()-.5)*.26;
      puff.sprite.material.color.setHex(i%3===0?0xb68758:0xd9bf95);
      puff.sprite.visible=true;
    }
    for(let i=0;i<105*strength;i++) {
      const s=specks[sandIndex++%specks.length], a=Math.random()*6.283;
      const speed=(1+Math.random()*4.7)*strength;
      s.p.copy(origin); s.floor=origin.y+.022; s.p.y=s.floor+.03;
      s.v.set(Math.cos(a)*speed,(.85+Math.random()*3.3)*strength,Math.sin(a)*speed);
      s.life=.48+Math.random()*.56;
      s.size=.009+Math.random()**3*.036;
      s.color=i%3===0?0x835439:i%3===1?0xffcf8b:0xd5aa77;
    }
  }
  let cursor = 0;
  let stepEmitTimer = 0;

  function emitOne(x, y, z, vx, vy, vz, r, g, b, life, size) {
    const idx = cursor;
    cursor = (cursor + 1) % burstMax;
    bPos[idx * 3] = x;
    bPos[idx * 3 + 1] = y;
    bPos[idx * 3 + 2] = z;
    bVel[idx * 3] = vx;
    bVel[idx * 3 + 1] = vy;
    bVel[idx * 3 + 2] = vz;
    bCol[idx * 3] = r;
    bCol[idx * 3 + 1] = g;
    bCol[idx * 3 + 2] = b;
    bAge[idx] = 0;
    bLife[idx] = life;
    bSize[idx] = size;
  }

  function emitBurst(origin, count = 16, style = 'landing') {
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      if (style === 'portal') {
        const spd = 1.4 + Math.random() * 3.4;
        const isCyan = i % 2 === 0;
        emitOne(
          origin.x + (Math.random() - 0.5) * 1.4,
          origin.y + 0.5 + Math.random() * 2.2,
          origin.z + (Math.random() - 0.5) * 0.6,
          Math.cos(ang) * spd,
          0.6 + Math.random() * 2.2,
          Math.sin(ang) * spd,
          isCyan ? 0.35 : 1.0,
          isCyan ? 0.95 : 0.78,
          isCyan ? 1.0 : 0.32,
          0.7 + Math.random() * 0.6,
          12 + Math.random() * 14
        );
      } else {
        const spd = 0.8 + Math.random() * 1.1;
        const shade = 0.44 + Math.random() * 0.10;
        emitOne(
          origin.x + Math.cos(ang) * 0.22,
          origin.y + 0.06,
          origin.z + Math.sin(ang) * 0.22,
          Math.cos(ang) * spd,
          0.35 + Math.random() * 0.55,
          Math.sin(ang) * spd,
          shade * 1.05,
          shade * 0.96,
          shade * 0.84,
          0.36 + Math.random() * 0.22,
          3.2 + Math.random() * 2.8
        );
      }
    }
  }

  function setMoodBoost(moodIndex) {
    // Daylight: subtle warm pollen; Golden Hour/Twilight/Night: brighter magical fireflies
    nightBoostUniform.value = moodIndex === 0 ? 0.52 : moodIndex === 1 ? 0.78 : 1.0;
  }

  function update(dt, elapsed, state = {}) {
    timeUniform.value = elapsed;
    const { playerPos, isMoving = false, isSprinting = false, isGrounded = true, justLanded = false } = state;

    if (playerPos) {
      playerPosUniform.value.copy(playerPos);

      if (justLanded) {
        emitBurst(playerPos, 18, 'landing');
      }

      if (isMoving && isGrounded) {
        stepEmitTimer -= dt;
        if (stepEmitTimer <= 0) {
          stepEmitTimer = isSprinting ? 0.065 : 0.20;
          // Small, fine, matte non-emissive road dust specks kicked up low behind feet
          const dustCount = isSprinting ? 3 : 2;
          for (let d = 0; d < dustCount; d++) {
            const shade = 0.42 + Math.random() * 0.10;
            emitOne(
              playerPos.x + (Math.random() - 0.5) * 0.34,
              playerPos.y + 0.04 + Math.random() * 0.06,
              playerPos.z + (Math.random() - 0.5) * 0.34,
              (Math.random() - 0.5) * 0.45,
              0.22 + Math.random() * 0.32,
              (Math.random() - 0.5) * 0.45,
              shade * 1.06,
              shade * 0.97,
              shade * 0.85,
              0.30 + Math.random() * 0.18,
              isSprinting ? (3.0 + Math.random() * 2.4) : (2.2 + Math.random() * 1.8)
            );
          }
        }
      }
    }

    // Advance pooled burst particles
    const alphaAttr = burstGeo.attributes.aAlpha;
    for (let i = 0; i < burstMax; i++) {
      if (bAge[i] < bLife[i]) {
        bAge[i] += dt;
        const t = bAge[i] / bLife[i];
        if (t >= 1) {
          alphaAttr.array[i] = 0;
        } else {
          bPos[i * 3] += bVel[i * 3] * dt;
          bPos[i * 3 + 1] += bVel[i * 3 + 1] * dt;
          bPos[i * 3 + 2] += bVel[i * 3 + 2] * dt;
          bVel[i * 3] *= 0.95;
          bVel[i * 3 + 1] -= 1.2 * dt;
          bVel[i * 3 + 2] *= 0.95;
          alphaAttr.array[i] = Math.sin(t * Math.PI) * 0.72;
        }
      } else {
        alphaAttr.array[i] = 0;
      }
    }
    burstGeo.attributes.position.needsUpdate = true;
    burstGeo.attributes.aColor.needsUpdate = true;
    burstGeo.attributes.aSize.needsUpdate = true;
    alphaAttr.needsUpdate = true;

    for(const puff of clouds) {
      if(!puff.sprite.visible)continue;
      puff.age+=dt;
      const t=puff.age/puff.life;
      if(t>=1){puff.sprite.visible=false;continue;}
      puff.sprite.position.addScaledVector(puff.v,dt);
      puff.v.x*=Math.exp(-3.4*dt); puff.v.z*=Math.exp(-3.4*dt);
      const size=puff.size*(.21+Math.sqrt(t));
      puff.sprite.scale.set(size,size*(.43+.31*t),1);
      puff.sprite.material.opacity=.43*(1-t)**2;
      puff.sprite.material.rotation+=dt*.07;
    }
    let n=0;
    for(const s of specks) {
      if(s.life<=0)continue;
      s.life-=dt;
      s.v.y-=14*dt; s.p.addScaledVector(s.v,dt);
      if(s.p.y<s.floor) {
        s.p.y=s.floor;
        s.v.y=Math.abs(s.v.y)*.29;
        s.v.x*=.6; s.v.z*=.6;
      }
      const scale=s.size*THREE.MathUtils.smoothstep(s.life,0,.23);
      pebble.position.copy(s.p);
      pebble.rotation.set(s.life*6,n,s.p.x);
      pebble.scale.set(scale,scale*.62,scale*1.28);
      pebble.updateMatrix();
      grit.setMatrixAt(n,pebble.matrix);
      grit.setColorAt(n++,tint.setHex(s.color));
    }
    grit.count=n;
    if(n)grit.instanceMatrix.needsUpdate=grit.instanceColor.needsUpdate=true;
  }

  function previewLanding(draw){
    const puff=clouds[0].sprite;
    const old=puff.position.clone(),visible=puff.visible;
    puff.position.set(0,.5,42);
    puff.visible=true;
    try{draw()}finally{puff.visible=visible;puff.position.copy(old)}
  }
  return { update, emitBurst, emitLandingSmoke, setMoodBoost, previewLanding };
}
