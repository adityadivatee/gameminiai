import * as THREE from 'three';

/**
 * AAA-feel procedural volumetric VFX system for explosions, smoke plumes,
 * muzzle blasts, impact sparks, embers, and shockwave pressure rings.
 *
 * Uses soft procedural fBM CanvasTexture sprites + shared geometries only
 * (zero custom GLSL shaders) for rock-solid WebGL1/2 & SwiftShader compatibility.
 */
export function createRealisticVFX(scene) {
  const MAX_PARTICLES = 220;
  const GROUND_Y = 0.05;

  const group = new THREE.Group();
  group.name = 'realistic_vfx';
  scene.add(group);

  // ---------------------------------------------------------------------------
  // Lightweight deterministic 2D value noise & fBM for procedural textures
  // ---------------------------------------------------------------------------
  function hash2(ix, iy, seed) {
    let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
    n = (n ^ (n >>> 13)) >>> 0;
    n = Math.imul(n, 1274126177) >>> 0;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  }

  function smoothstep(edge0, edge1, x) {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

  function valueNoise2(x, y, seed) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);

    const a = hash2(ix, iy, seed);
    const b = hash2(ix + 1, iy, seed);
    const c = hash2(ix, iy + 1, seed);
    const d = hash2(ix + 1, iy + 1, seed);

    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }

  function fbm2(x, y, seed, octaves = 4) {
    let val = 0;
    let amp = 0.5;
    let freq = 1;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      val += valueNoise2(x * freq, y * freq, seed + i * 31) * amp;
      norm += amp;
      amp *= 0.5;
      freq *= 2.04;
    }
    return val / norm;
  }

  function configureTexture(canvas) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.needsUpdate = true;
    return tex;
  }

  // ---------------------------------------------------------------------------
  // Procedural CanvasTexture generators (built once at init)
  // ---------------------------------------------------------------------------

  // 1. Soft multi-puff organic smoke cloud (feathered edges, subtle self-shading)
  function createSmokeTexture(size = 256, seed = 11) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(size, size);
    const data = img.data;

    // Overlapping organic sub-puffs inside the sprite
    const puffs = [
      { cx: 0.50, cy: 0.48, r: 0.34, w: 0.95 },
      { cx: 0.37, cy: 0.52, r: 0.25, w: 0.72 },
      { cx: 0.63, cy: 0.50, r: 0.26, w: 0.75 },
      { cx: 0.46, cy: 0.36, r: 0.24, w: 0.68 },
      { cx: 0.56, cy: 0.62, r: 0.23, w: 0.62 },
    ];

    for (let y = 0; y < size; y++) {
      const v = (y + 0.5) / size;
      for (let x = 0; x < size; x++) {
        const u = (x + 0.5) / size;

        // Global circular feather so alpha is strictly 0 well before border
        const gx = (u - 0.5) * 2;
        const gy = (v - 0.5) * 2;
        const gd = Math.sqrt(gx * gx + gy * gy);
        const edgeMask = 1 - smoothstep(0.62, 0.96, gd);
        if (edgeMask <= 0) {
          continue;
        }

        const n1 = fbm2(u * 5.2, v * 5.2, seed, 4);
        const n2 = fbm2(u * 10.5 + 3.1, v * 10.5 + 1.7, seed + 53, 3);
        const warpX = (n1 - 0.5) * 0.09;
        const warpY = (n2 - 0.5) * 0.09;

        let density = 0;
        let shadeAccum = 0;
        let shadeWeight = 0;

        for (let i = 0; i < puffs.length; i++) {
          const p = puffs[i];
          const dx = u + warpX - p.cx;
          const dy = v + warpY - p.cy;
          const dist = Math.sqrt(dx * dx + dy * dy) / p.r;
          if (dist < 1.0) {
            const fall = (1 - dist * dist);
            const puffAlpha = fall * fall * p.w;
            density = Math.max(density, puffAlpha * (0.68 + 0.45 * n1));
            // Subtle directional self-shadowing (top-left lit, bottom-right darker)
            const localLit = 0.55 + (-dx * 1.15 - dy * 1.35) * 1.25;
            shadeAccum += Math.max(0.28, Math.min(1.0, localLit)) * puffAlpha;
            shadeWeight += puffAlpha;
          }
        }

        const sculpted = density * (0.72 + 0.55 * n2);
        const alpha = Math.max(0, Math.min(1, sculpted * edgeMask * 1.15));
        const baseShade = shadeWeight > 0 ? shadeAccum / shadeWeight : 0.7;
        const lum = Math.round(255 * Math.max(0.32, Math.min(1.0, baseShade * 0.85 + 0.18 * n1)));

        const idx = (y * size + x) * 4;
        data[idx] = lum;
        data[idx + 1] = lum;
        data[idx + 2] = lum;
        data[idx + 3] = Math.round(alpha * 255);
      }
    }

    ctx.putImageData(img, 0, 0);
    return configureTexture(canvas);
  }

  // 2. Turbulent fire/flame puff (hot bright center tapering into ragged wisps)
  function createFlameTexture(size = 256, seed = 29) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(size, size);
    const data = img.data;

    for (let y = 0; y < size; y++) {
      const v = (y + 0.5) / size;
      for (let x = 0; x < size; x++) {
        const u = (x + 0.5) / size;
        const dx = (u - 0.5) * 2;
        const dy = (v - 0.5) * 2;
        const r = Math.sqrt(dx * dx + dy * dy);
        if (r >= 0.98) continue;

        const n1 = fbm2(u * 6.0, v * 6.0, seed, 4);
        const n2 = fbm2(u * 13.0 + 4.2, v * 13.0 + 2.8, seed + 71, 3);
        const radial = 1 - smoothstep(0.05, 0.94, r + (n1 - 0.5) * 0.42 + (n2 - 0.5) * 0.22);
        const edgeMask = 1 - smoothstep(0.68, 0.96, r);
        const heat = Math.max(0, Math.min(1, radial * edgeMask * 1.25));
        if (heat <= 0.002) continue;

        // Baked luminance profile so additive blackbody tinting keeps a white-hot core
        const core = Math.pow(heat, 0.55);
        const rCol = Math.min(255, Math.round(255 * Math.min(1, core * 1.35)));
        const gCol = Math.min(255, Math.round(255 * Math.pow(heat, 0.95) * 1.1));
        const bCol = Math.min(255, Math.round(255 * Math.pow(heat, 2.2) * 0.95));

        const idx = (y * size + x) * 4;
        data[idx] = rCol;
        data[idx + 1] = gCol;
        data[idx + 2] = bCol;
        data[idx + 3] = Math.round(heat * 255);
      }
    }

    ctx.putImageData(img, 0, 0);
    return configureTexture(canvas);
  }

  // 3. Blinding soft radial flash core
  function createFlashTexture(size = 128) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const c = size * 0.5;
    const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.18, 'rgba(255, 248, 224, 0.92)');
    grad.addColorStop(0.42, 'rgba(255, 210, 130, 0.42)');
    grad.addColorStop(0.72, 'rgba(255, 150, 60, 0.12)');
    grad.addColorStop(1.0, 'rgba(255, 120, 40, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    return configureTexture(canvas);
  }

  // 4. Elongated glowing spark/ember streak (horizontal axis, rotated in update)
  function createSparkTexture(width = 128, height = 32) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(width, height);
    const data = img.data;

    for (let y = 0; y < height; y++) {
      const ny = ((y + 0.5) / height - 0.5) * 2;
      for (let x = 0; x < width; x++) {
        const nx = (x + 0.5) / width; // 0 = tail, 1 = hot head
        // Taper width along tail -> head
        const taper = Math.sin(Math.pow(nx, 0.72) * Math.PI);
        const yDist = Math.abs(ny) / Math.max(0.08, taper * 0.95);
        if (yDist >= 1) continue;

        const coreY = Math.pow(1 - yDist, 1.9);
        const headGlow = Math.pow(nx, 0.65) * (1 - smoothstep(0.84, 1.0, nx));
        const val = Math.max(0, Math.min(1, coreY * headGlow * 1.45));
        if (val <= 0.002) continue;

        const idx = (y * width + x) * 4;
        data[idx] = 255;
        data[idx + 1] = Math.round(255 * Math.min(1, 0.68 + 0.32 * val));
        data[idx + 2] = Math.round(255 * Math.pow(val, 1.8));
        data[idx + 3] = Math.round(val * 255);
      }
    }

    ctx.putImageData(img, 0, 0);
    return configureTexture(canvas);
  }

  // 5. Soft shockwave pressure / dust ring with organic breakup
  function createShockwaveTexture(size = 256, seed = 47) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(size, size);
    const data = img.data;

    for (let y = 0; y < size; y++) {
      const v = (y + 0.5) / size;
      for (let x = 0; x < size; x++) {
        const u = (x + 0.5) / size;
        const dx = (u - 0.5) * 2;
        const dy = (v - 0.5) * 2;
        const r = Math.sqrt(dx * dx + dy * dy);
        if (r < 0.42 || r > 0.98) continue;

        const n = fbm2(u * 8.0, v * 8.0, seed, 3);
        const outer = 1 - smoothstep(0.79, 0.96, r);
        const inner = smoothstep(0.46, 0.78, r);
        const ridge = Math.pow(inner, 1.8) * outer;
        const alpha = Math.max(0, Math.min(1, ridge * (0.72 + 0.48 * n)));
        if (alpha <= 0.002) continue;

        const idx = (y * size + x) * 4;
        data[idx] = 255;
        data[idx + 1] = 242;
        data[idx + 2] = 220;
        data[idx + 3] = Math.round(alpha * 255);
      }
    }

    ctx.putImageData(img, 0, 0);
    return configureTexture(canvas);
  }

  const smokeTex = createSmokeTexture(256, 11);
  const flameTex = createFlameTexture(256, 29);
  const flashTex = createFlashTexture(128);
  const sparkTex = createSparkTexture(128, 32);
  const shockTex = createShockwaveTexture(256, 47);

  // Shared geometry for horizontal ground-hugging shockwave rings
  const ringPlaneGeo = new THREE.PlaneGeometry(2, 2);
  ringPlaneGeo.rotateX(-Math.PI * 0.5);

  // ---------------------------------------------------------------------------
  // Pre-allocated particle & shockwave ring pools (zero runtime allocations)
  // ---------------------------------------------------------------------------
  const MAX_RINGS = 16;
  const particles = [];
  const freeSprites = [];
  const freeRings = [];

  // Reusable scratch objects (zero per-frame GC pressure)
  const tmpColor = new THREE.Color();
  const tmpColorA = new THREE.Color();
  const tmpColorB = new THREE.Color();
  const tmpPos = new THREE.Vector3();
  const tmpPos2 = new THREE.Vector3();
  const tmpDir = new THREE.Vector3();
  const tmpPerp = new THREE.Vector3();
  const tmpUp = new THREE.Vector3(0, 1, 0);

  // Blackbody ramp colors for fire cooling
  const colWhiteYellow = new THREE.Color(0xfff5d1);
  const colAmber = new THREE.Color(0xffb443);
  const colOrange = new THREE.Color(0xff621a);
  const colCrimson = new THREE.Color(0x8f1a0c);

  // Smoke & spark tint colors
  const colSmokeBase = new THREE.Color(0x2d241f); // warm charcoal-brown at base
  const colSmokeAloft = new THREE.Color(0x6e6a66); // soft grey aloft
  const colDustWarm = new THREE.Color(0x9a8973); // earthy dust plume
  const colGunSmoke = new THREE.Color(0xb8b5b0); // thin light gunsmoke
  const colEmberWarm = new THREE.Color(0xfff0b3);
  const colEmberOrange = new THREE.Color(0xff9230);
  const colSparkCore = new THREE.Color(0xfff6dd);

  function createPooledSprite() {
    // Non-null initial map ensures USE_MAP stays compiled for the sprite's lifetime
    const mat = new THREE.SpriteMaterial({
      map: smokeTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.NormalBlending,
      depthWrite: false,
      depthTest: true,
      rotation: 0,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.visible = false;
    sprite.renderOrder = 2;
    group.add(sprite);
    return {
      isRing: false,
      kind: 'smoke',
      obj: sprite,
      age: 0,
      life: 1,
      vx: 0,
      vy: 0,
      vz: 0,
      drag: 1,
      gravity: 0,
      buoyancy: 0,
      rotSpeed: 0,
      scaleStart: 1,
      scaleEnd: 1,
      aspectY: 1,
      baseOpacity: 1,
      fadeInFrac: 0.08,
      bounce: false,
      curlSeed: 0,
      curlAmp: 0,
      hasColorLerp: false,
      colorStart: new THREE.Color(),
      colorEnd: new THREE.Color(),
      blackbody: false,
      alignVel: false,
    };
  }

  function createPooledRing() {
    const mat = new THREE.MeshBasicMaterial({
      map: shockTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(ringPlaneGeo, mat);
    mesh.visible = false;
    mesh.renderOrder = 1;
    group.add(mesh);
    return {
      isRing: true,
      kind: 'ring',
      obj: mesh,
      age: 0,
      life: 1,
      vx: 0,
      vy: 0,
      vz: 0,
      drag: 0,
      gravity: 0,
      buoyancy: 0,
      rotSpeed: 0,
      scaleStart: 1,
      scaleEnd: 1,
      aspectY: 1,
      baseOpacity: 0.72,
      fadeInFrac: 0.04,
      bounce: false,
      curlSeed: 0,
      curlAmp: 0,
      hasColorLerp: false,
      colorStart: new THREE.Color(),
      colorEnd: new THREE.Color(),
      blackbody: false,
      alignVel: false,
    };
  }

  for (let i = 0; i < MAX_PARTICLES; i++) {
    freeSprites.push(createPooledSprite());
  }
  for (let i = 0; i < MAX_RINGS; i++) {
    freeRings.push(createPooledRing());
  }

  function toVec3(input, out) {
    if (!input) return out.set(0, 0, 0);
    return out.set(input.x || 0, input.y || 0, input.z || 0);
  }

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function releaseParticle(p) {
    p.obj.visible = false;
    if (p.isRing) {
      freeRings.push(p);
    } else {
      freeSprites.push(p);
    }
  }

  function acquireSprite() {
    if (freeSprites.length > 0) {
      return freeSprites.pop();
    }
    // Pool exhausted: evict oldest active sprite (FIFO)
    for (let i = 0; i < particles.length; i++) {
      if (!particles[i].isRing) {
        const oldest = particles[i];
        particles.splice(i, 1);
        oldest.obj.visible = false;
        return oldest;
      }
    }
    return null;
  }

  function acquireRing() {
    if (freeRings.length > 0) {
      return freeRings.pop();
    }
    // Pool exhausted: evict oldest active ring (FIFO)
    for (let i = 0; i < particles.length; i++) {
      if (particles[i].isRing) {
        const oldest = particles[i];
        particles.splice(i, 1);
        oldest.obj.visible = false;
        return oldest;
      }
    }
    return null;
  }

  function addSprite(tex, opts) {
    const p = acquireSprite();
    if (!p) return null;
    const sprite = p.obj;
    const mat = sprite.material;

    mat.map = tex;
    mat.color.setHex(opts.color !== undefined ? opts.color : 0xffffff);
    mat.opacity = opts.opacity !== undefined ? opts.opacity : 1;
    mat.blending = opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending;
    mat.rotation = opts.rotation !== undefined ? opts.rotation : 0;

    sprite.position.set(opts.px, opts.py, opts.pz);
    sprite.scale.set(opts.sx, opts.sy !== undefined ? opts.sy : opts.sx, 1);
    sprite.renderOrder = opts.renderOrder !== undefined ? opts.renderOrder : 2;
    sprite.visible = true;

    p.kind = opts.kind;
    p.age = 0;
    p.life = opts.life;
    p.vx = opts.vx || 0;
    p.vy = opts.vy || 0;
    p.vz = opts.vz || 0;
    p.drag = opts.drag !== undefined ? opts.drag : 1.0;
    p.gravity = opts.gravity || 0;
    p.buoyancy = opts.buoyancy || 0;
    p.rotSpeed = opts.rotSpeed || 0;
    p.scaleStart = opts.sx;
    p.scaleEnd = opts.scaleEnd !== undefined ? opts.scaleEnd : opts.sx;
    p.aspectY = opts.aspectY !== undefined ? opts.aspectY : 1;
    p.baseOpacity = opts.opacity !== undefined ? opts.opacity : 1;
    p.fadeInFrac = opts.fadeInFrac !== undefined ? opts.fadeInFrac : 0.08;
    p.bounce = Boolean(opts.bounce);
    p.curlSeed = opts.curlSeed || Math.random() * 100;
    p.curlAmp = opts.curlAmp || 0;
    if (opts.colorStart && opts.colorEnd) {
      p.hasColorLerp = true;
      p.colorStart.copy(opts.colorStart);
      p.colorEnd.copy(opts.colorEnd);
    } else {
      p.hasColorLerp = false;
    }
    p.blackbody = Boolean(opts.blackbody);
    p.alignVel = Boolean(opts.alignVel);

    particles.push(p);
    return p;
  }

  function addShockwaveRing(px, py, pz, scaleStart, scaleEnd, life, colorHex, opacity = 0.72) {
    const p = acquireRing();
    if (!p) return null;
    const mesh = p.obj;
    const mat = mesh.material;

    mat.color.setHex(colorHex);
    mat.opacity = opacity;

    mesh.position.set(px, Math.max(GROUND_Y + 0.04, py), pz);
    mesh.scale.set(scaleStart, 1, scaleStart);
    mesh.rotation.y = 0;
    mesh.renderOrder = 1;
    mesh.visible = true;

    p.kind = 'ring';
    p.age = 0;
    p.life = life;
    p.vx = 0;
    p.vy = 0;
    p.vz = 0;
    p.drag = 0;
    p.gravity = 0;
    p.buoyancy = 0;
    p.rotSpeed = rand(-0.4, 0.4);
    p.scaleStart = scaleStart;
    p.scaleEnd = scaleEnd;
    p.aspectY = 1;
    p.baseOpacity = opacity;
    p.fadeInFrac = 0.04;
    p.bounce = false;
    p.curlSeed = 0;
    p.curlAmp = 0;
    p.hasColorLerp = false;
    p.blackbody = false;
    p.alignVel = false;

    particles.push(p);
    return p;
  }

  // ---------------------------------------------------------------------------
  // Public emitters
  // ---------------------------------------------------------------------------

  /**
   * Full cinematic explosion:
   * - Blinding white-hot flash core (0.12s)
   * - Multi-stage blackbody fireballs (white-yellow -> amber -> orange -> crimson)
   * - Billowing dark smoke clouds with buoyant curl drift (1.8-3.2s)
   * - Glowing ember & debris sparks with gravity bounce on y = 0.05
   * - Translucent expanding shockwave pressure ring
   */
  function emitExplosion(pos, scale = 1) {
    toVec3(pos, tmpPos);
    const s = Math.max(0.25, scale);
    const ox = tmpPos.x;
    const oy = Math.max(GROUND_Y + 0.08, tmpPos.y);
    const oz = tmpPos.z;

    // 1. Blinding white-hot flash core (0.12s)
    addSprite(flashTex, {
      kind: 'flash',
      px: ox,
      py: oy + 0.12 * s,
      pz: oz,
      sx: 3.4 * s,
      scaleEnd: 5.8 * s,
      life: 0.12,
      color: 0xfff8e6,
      opacity: 1.0,
      additive: true,
      fadeInFrac: 0.0,
      renderOrder: 6,
    });

    // 2. Expanding translucent shockwave pressure ring hugging the blast origin
    addShockwaveRing(ox, oy, oz, 0.55 * s, 5.4 * s, 0.48, 0xffd599, 0.78);
    // Secondary subtle ground dust shockwave
    addShockwaveRing(ox, Math.max(GROUND_Y + 0.02, oy * 0.4), oz, 0.75 * s, 6.2 * s, 0.62, 0xc4a482, 0.34);

    // 3. Multi-stage blackbody fireballs
    const fireCount = Math.round(Math.min(14, Math.max(8, 10 * s)));
    for (let i = 0; i < fireCount; i++) {
      const ang = rand(0, Math.PI * 2);
      const rad = rand(0.08, 0.65) * s;
      const up = rand(0.35, 1.0);
      const spd = rand(1.4, 4.6) * s;
      addSprite(flameTex, {
        kind: 'flame',
        px: ox + Math.cos(ang) * rad,
        py: oy + rand(0.05, 0.45) * s,
        pz: oz + Math.sin(ang) * rad,
        vx: Math.cos(ang) * spd * rand(0.5, 1.0),
        vy: up * spd * rand(0.85, 1.35),
        vz: Math.sin(ang) * spd * rand(0.5, 1.0),
        drag: rand(2.2, 3.6),
        buoyancy: rand(1.2, 2.6) * s,
        sx: rand(1.1, 2.0) * s,
        scaleEnd: rand(2.8, 4.4) * s,
        life: rand(0.38, 0.78),
        rotation: rand(0, Math.PI * 2),
        rotSpeed: rand(-1.6, 1.6),
        color: 0xfff5d1,
        opacity: rand(0.82, 1.0),
        additive: true,
        blackbody: true,
        fadeInFrac: 0.05,
        curlAmp: 0.9 * s,
        renderOrder: 4,
      });
    }

    // 4. Volumetric billowing dark smoke clouds (1.8-3.2s)
    const smokeCount = Math.round(Math.min(16, Math.max(10, 12 * s)));
    for (let i = 0; i < smokeCount; i++) {
      const ang = rand(0, Math.PI * 2);
      const rad = rand(0.2, 1.05) * s;
      const spd = rand(0.8, 2.8) * s;
      tmpColorA.copy(colSmokeBase).lerp(colDustWarm, rand(0.0, 0.25));
      addSprite(smokeTex, {
        kind: 'smoke',
        px: ox + Math.cos(ang) * rad,
        py: oy + rand(0.05, 0.65) * s,
        pz: oz + Math.sin(ang) * rad,
        vx: Math.cos(ang) * spd,
        vy: rand(1.4, 3.2) * s,
        vz: Math.sin(ang) * spd,
        drag: rand(1.3, 2.2),
        buoyancy: rand(0.9, 1.9) * s,
        sx: rand(1.3, 2.2) * s,
        scaleEnd: rand(4.2, 6.4) * s,
        life: rand(1.8, 3.2),
        rotation: rand(0, Math.PI * 2),
        rotSpeed: rand(-0.48, 0.48),
        color: tmpColorA.getHex(),
        colorStart: tmpColorA,
        colorEnd: colSmokeAloft,
        opacity: rand(0.56, 0.78),
        additive: false,
        fadeInFrac: 0.14,
        curlAmp: 1.35 * s,
        renderOrder: 2,
      });
    }

    // 5. Glowing embers & debris sparks with gravity bounce
    const emberCount = Math.round(Math.min(28, Math.max(16, 20 * s)));
    for (let i = 0; i < emberCount; i++) {
      const theta = rand(0, Math.PI * 2);
      const phi = rand(0.15, Math.PI * 0.48);
      const spd = rand(5.5, 14.5) * Math.sqrt(s);
      const vx = Math.cos(theta) * Math.sin(phi) * spd;
      const vy = Math.cos(phi) * spd + rand(1.5, 4.0);
      const vz = Math.sin(theta) * Math.sin(phi) * spd;
      const col = Math.random() < 0.4 ? colEmberWarm : colEmberOrange;
      addSprite(sparkTex, {
        kind: 'spark',
        px: ox + rand(-0.2, 0.2) * s,
        py: oy + rand(0.05, 0.35) * s,
        pz: oz + rand(-0.2, 0.2) * s,
        vx,
        vy,
        vz,
        drag: rand(0.9, 1.8),
        gravity: 17.5,
        bounce: true,
        sx: rand(0.32, 0.62) * Math.sqrt(s),
        aspectY: 0.26,
        scaleEnd: rand(0.10, 0.20) * Math.sqrt(s),
        life: rand(0.45, 1.15),
        rotation: rand(0, Math.PI * 2),
        color: col.getHex(),
        colorStart: col,
        colorEnd: colCrimson,
        opacity: 0.95,
        additive: true,
        fadeInFrac: 0.02,
        alignVel: true,
        renderOrder: 5,
      });
    }
  }

  /**
   * Rising dusty impact smoke burst (Meteor Dive slams, heavy landings, debris).
   */
  function emitSmokePlume(pos, scale = 1) {
    toVec3(pos, tmpPos);
    const s = Math.max(0.25, scale);
    const ox = tmpPos.x;
    const oy = Math.max(GROUND_Y + 0.05, tmpPos.y);
    const oz = tmpPos.z;

    // Ground shockwave dust ring
    addShockwaveRing(ox, Math.max(GROUND_Y + 0.03, oy), oz, 0.5 * s, 4.6 * s, 0.52, 0xd8c3a5, 0.46);

    // Ring of expanding dusty smoke billows
    const count = Math.round(Math.min(16, Math.max(8, 11 * s)));
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + rand(-0.28, 0.28);
      const rad = rand(0.25, 0.85) * s;
      const spd = rand(1.8, 4.2) * s;
      tmpColorA.copy(colDustWarm).lerp(colSmokeBase, rand(0.05, 0.35));
      addSprite(smokeTex, {
        kind: 'smoke',
        px: ox + Math.cos(ang) * rad,
        py: oy + rand(0.05, 0.35) * s,
        pz: oz + Math.sin(ang) * rad,
        vx: Math.cos(ang) * spd,
        vy: rand(0.9, 2.4) * s,
        vz: Math.sin(ang) * spd,
        drag: rand(1.8, 2.8),
        buoyancy: rand(0.55, 1.35) * s,
        sx: rand(1.0, 1.7) * s,
        scaleEnd: rand(3.0, 4.8) * s,
        life: rand(1.3, 2.4),
        rotation: rand(0, Math.PI * 2),
        rotSpeed: rand(-0.55, 0.55),
        color: tmpColorA.getHex(),
        colorStart: tmpColorA,
        colorEnd: colSmokeAloft,
        opacity: rand(0.42, 0.64),
        additive: false,
        fadeInFrac: 0.12,
        curlAmp: 0.95 * s,
        renderOrder: 2,
      });
    }

    // Scattered warm grit sparks
    tmpPos2.set(ox, oy + 0.08, oz);
    emitImpactSparks(tmpPos2, Math.round(6 * Math.min(2, s)), 0xffcf87);
  }

  /**
   * Crisp fiery gun/launcher muzzle blast + lingering thin gunsmoke wisp.
   */
  function emitMuzzleBlast(pos, dir, scale = 1) {
    toVec3(pos, tmpPos);
    const s = Math.max(0.2, scale);
    const ox = tmpPos.x;
    const oy = tmpPos.y;
    const oz = tmpPos.z;

    if (dir && ((dir.x || 0) !== 0 || (dir.y || 0) !== 0 || (dir.z || 0) !== 0)) {
      tmpDir.set(dir.x || 0, dir.y || 0, dir.z || 0).normalize();
    } else {
      tmpDir.set(0, 0, 1);
    }

    // Orthonormal perpendicular vector for lateral spread
    if (Math.abs(tmpDir.y) < 0.92) {
      tmpPerp.crossVectors(tmpDir, tmpUp).normalize();
    } else {
      tmpPerp.set(1, 0, 0);
    }

    // 1. Crisp flash core at barrel tip
    addSprite(flashTex, {
      kind: 'flash',
      px: ox + tmpDir.x * 0.12 * s,
      py: oy + tmpDir.y * 0.12 * s,
      pz: oz + tmpDir.z * 0.12 * s,
      sx: 0.95 * s,
      scaleEnd: 1.45 * s,
      life: 0.075,
      color: 0xfff3cc,
      opacity: 0.95,
      additive: true,
      fadeInFrac: 0.0,
      renderOrder: 6,
    });

    // 2. Fiery directional muzzle puffs
    for (let i = 0; i < 3; i++) {
      const fwd = rand(2.5, 6.0) * s;
      const side = rand(-0.65, 0.65) * s;
      addSprite(flameTex, {
        kind: 'flame',
        px: ox + tmpDir.x * (0.1 + i * 0.14) * s,
        py: oy + tmpDir.y * (0.1 + i * 0.14) * s,
        pz: oz + tmpDir.z * (0.1 + i * 0.14) * s,
        vx: tmpDir.x * fwd + tmpPerp.x * side,
        vy: tmpDir.y * fwd + rand(-0.2, 0.45) * s,
        vz: tmpDir.z * fwd + tmpPerp.z * side,
        drag: 6.5,
        sx: rand(0.45, 0.72) * s,
        scaleEnd: rand(0.75, 1.15) * s,
        life: rand(0.08, 0.14),
        rotation: rand(0, Math.PI * 2),
        rotSpeed: rand(-2.5, 2.5),
        color: 0xffd27a,
        opacity: 0.92,
        additive: true,
        blackbody: true,
        fadeInFrac: 0.0,
        renderOrder: 4,
      });
    }

    // 3. Lingering thin gunsmoke wisp
    addSprite(smokeTex, {
      kind: 'smoke',
      px: ox + tmpDir.x * 0.25 * s,
      py: oy + tmpDir.y * 0.25 * s,
      pz: oz + tmpDir.z * 0.25 * s,
      vx: tmpDir.x * 1.4 * s + rand(-0.35, 0.35),
      vy: tmpDir.y * 1.0 * s + rand(0.45, 0.95),
      vz: tmpDir.z * 1.4 * s + rand(-0.35, 0.35),
      drag: 2.8,
      buoyancy: 0.45 * s,
      sx: 0.32 * s,
      scaleEnd: 1.25 * s,
      life: rand(0.45, 0.85),
      rotation: rand(0, Math.PI * 2),
      rotSpeed: rand(-0.7, 0.7),
      color: colGunSmoke.getHex(),
      colorStart: colGunSmoke,
      colorEnd: colSmokeAloft,
      opacity: 0.26,
      additive: false,
      fadeInFrac: 0.1,
      curlAmp: 0.45 * s,
      renderOrder: 2,
    });
  }

  /**
   * Punchy directional hot sparks burst with gravity bounce.
   */
  function emitImpactSparks(pos, count = 12, colorHex = 0xffc66d) {
    toVec3(pos, tmpPos);
    const ox = tmpPos.x;
    const oy = Math.max(GROUND_Y + 0.02, tmpPos.y);
    const oz = tmpPos.z;
    const n = Math.min(28, Math.max(1, Math.round(count)));

    const startCol = colSparkCore;
    tmpColorB.setHex(colorHex);
    const endCol = tmpColorB;

    // Tiny crisp flash pop
    addSprite(flashTex, {
      kind: 'flash',
      px: ox,
      py: oy,
      pz: oz,
      sx: 0.65,
      scaleEnd: 1.1,
      life: 0.07,
      color: colorHex,
      opacity: 0.85,
      additive: true,
      fadeInFrac: 0.0,
      renderOrder: 6,
    });

    for (let i = 0; i < n; i++) {
      const ang = rand(0, Math.PI * 2);
      const spd = rand(3.5, 9.8);
      const up = rand(0.35, 1.15);
      addSprite(sparkTex, {
        kind: 'spark',
        px: ox,
        py: oy,
        pz: oz,
        vx: Math.cos(ang) * spd,
        vy: up * spd * 0.75 + 1.2,
        vz: Math.sin(ang) * spd,
        drag: rand(1.1, 2.2),
        gravity: 16.5,
        bounce: true,
        sx: rand(0.24, 0.46),
        aspectY: 0.28,
        scaleEnd: rand(0.08, 0.16),
        life: rand(0.22, 0.56),
        rotation: rand(0, Math.PI * 2),
        color: startCol.getHex(),
        colorStart: startCol,
        colorEnd: endCol,
        opacity: 0.96,
        additive: true,
        fadeInFrac: 0.02,
        alignVel: true,
        renderOrder: 5,
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Per-frame update
  // ---------------------------------------------------------------------------
  function update(dt, elapsed = 0) {
    const step = Math.min(Math.max(dt || 0, 0), 0.1);
    if (step <= 0 || particles.length === 0) return;

    const time = elapsed || 0;

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.age += step;
      if (p.age >= p.life) {
        releaseParticle(p);
        particles.splice(i, 1);
        continue;
      }

      const t = p.age / p.life; // 0 -> 1
      const obj = p.obj;
      const mat = obj.material;

      // Kinematics: drag, gravity, buoyancy, turbulent curl drift
      if (p.drag > 0) {
        const damp = Math.exp(-p.drag * step);
        p.vx *= damp;
        p.vy *= damp;
        p.vz *= damp;
      }
      if (p.gravity !== 0) {
        p.vy -= p.gravity * step;
      }
      if (p.buoyancy !== 0) {
        p.vy += p.buoyancy * step * (1 - t * 0.45);
      }
      if (p.curlAmp > 0) {
        const phase = p.curlSeed + time * 1.45;
        p.vx += Math.sin(phase + obj.position.y * 0.65) * p.curlAmp * step;
        p.vz += Math.cos(phase * 0.87 + obj.position.x * 0.55) * p.curlAmp * step;
      }

      if (p.kind !== 'ring') {
        obj.position.x += p.vx * step;
        obj.position.y += p.vy * step;
        obj.position.z += p.vz * step;

        // Ground bounce for embers & sparks
        if (p.bounce && obj.position.y < GROUND_Y) {
          obj.position.y = GROUND_Y;
          p.vy = Math.abs(p.vy) * 0.36;
          p.vx *= 0.68;
          p.vz *= 0.68;
        }
      }

      // Scale curve (ease-out expansion)
      const easeOut = 1 - Math.pow(1 - t, 2.2);
      const scaleVal = p.scaleStart + (p.scaleEnd - p.scaleStart) * easeOut;

      if (p.kind === 'ring') {
        obj.scale.set(scaleVal, 1, scaleVal);
        obj.rotation.y += p.rotSpeed * step;
      } else {
        obj.scale.set(scaleVal, scaleVal * p.aspectY, 1);
        if (p.alignVel) {
          // Orient elongated spark streak along projected 2D screen velocity
          const speedSq = p.vx * p.vx + p.vy * p.vy + p.vz * p.vz;
          if (speedSq > 0.04) {
            mat.rotation = Math.atan2(p.vy, p.vx + p.vz * 0.35);
          }
        } else if (p.rotSpeed !== 0) {
          mat.rotation += p.rotSpeed * step;
        }
      }

      // Opacity envelope (smooth fade-in, smooth fade-out)
      let alpha;
      if (p.fadeInFrac > 0 && t < p.fadeInFrac) {
        alpha = (t / p.fadeInFrac) * p.baseOpacity;
      } else {
        const ft = (t - p.fadeInFrac) / Math.max(0.001, 1 - p.fadeInFrac);
        const fadePow = p.kind === 'smoke' ? 1.55 : p.kind === 'flash' ? 2.4 : 1.7;
        alpha = p.baseOpacity * Math.pow(Math.max(0, 1 - ft), fadePow);
      }
      mat.opacity = alpha;

      // Color evolution
      if (p.blackbody) {
        // White-yellow -> blazing amber -> fiery orange -> deep crimson
        if (t < 0.22) {
          tmpColor.copy(colWhiteYellow).lerp(colAmber, t / 0.22);
        } else if (t < 0.58) {
          tmpColorA.copy(colAmber);
          tmpColorB.copy(colOrange);
          tmpColor.copy(tmpColorA).lerp(tmpColorB, (t - 0.22) / 0.36);
        } else {
          tmpColor.copy(colOrange).lerp(colCrimson, (t - 0.58) / 0.42);
        }
        mat.color.copy(tmpColor);
      } else if (p.hasColorLerp) {
        tmpColor.copy(p.colorStart).lerp(p.colorEnd, t);
        mat.color.copy(tmpColor);
      }
    }
  }

  return {
    emitExplosion,
    emitSmokePlume,
    emitMuzzleBlast,
    emitImpactSparks,
    update,
  };
}
