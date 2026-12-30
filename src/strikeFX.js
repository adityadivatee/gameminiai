import * as T from 'three';

// Ghost of Tsushima + ufotable-inspired blade trails, razor-thin traveling
// ink-brush slash waves, directional wind-slice streaks, and crisp sparks.
export function createStrikeFX(scene) {
  const V = T.Vector3;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const paths = [];
  const palette = {
    neutral: 0x52e3ff,
    left: 0x9f87ff,
    right: 0x31f9fc,
    forward: 0xffad43,
    back: 0xff597b,
  };
  const bladePalette = {
    neutral: 0x3cf4ff,
    left: 0x5588ff,
    right: 0x26f5ff,
    forward: 0xff3b62,
    back: 0xff2850,
  };

  // Higher segment count so sweeping katana arcs hang smoothly in mid-air
  const lineCount = 40;
  function ribbon(k) {
    const geo = new T.BufferGeometry();
    const positions = new Float32Array(lineCount * 6);
    const colors = new Float32Array(lineCount * 6);
    const idx = [];
    for (let i = 0; i < lineCount - 1; i++) {
      const n = 2 * i;
      idx.push(n, n + 1, n + 2, n + 2, n + 1, n + 3);
    }
    geo.setAttribute('position', new T.BufferAttribute(positions, 3).setUsage(T.DynamicDrawUsage));
    geo.setAttribute('color', new T.BufferAttribute(colors, 3).setUsage(T.DynamicDrawUsage));
    geo.setIndex(idx);
    // k=0: deep sumi-e ink contrast back-edge (normal blend)
    // k=1: vibrant anime tint crescent body (normal blend for crisp saturation)
    // k=2: razor-white hot leading blade edge (additive blend)
    // k=3: ultra-fine electric/ink accent thread (additive blend)
    const isAdditive = k === 2 || k === 3;
    const mat = new T.MeshBasicMaterial({
      transparent: true,
      vertexColors: true,
      side: T.DoubleSide,
      depthWrite: false,
      blending: isAdditive ? T.AdditiveBlending : T.NormalBlending,
      opacity: k === 0 ? 0.88 : k === 1 ? 0.84 : k === 2 ? 1.0 : 0.72,
    });
    const mesh = new T.Mesh(geo, mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = 2 + k;
    scene.add(mesh);
    return { mesh, geo, positions, colors };
  }

  for (let i = 0; i < 2; i++) {
    paths.push({
      points: [],
      last: null,
      layers: [ribbon(0), ribbon(1), ribbon(2), ribbon(3)],
    });
  }

  // Reusable temporaries for ribbon drawing and emitters to avoid GC spikes
  const _axis = new V();
  const _toCam = new V();
  const _across = new V();
  const _prevAcross = new V(0, 1, 0);
  const _p = new V();
  const _c = new T.Color();
  const _cMain = new T.Color();
  const _cDeep = new T.Color();
  const _deepTint = new T.Color(0x0a1338);
  const _inkColor = new T.Color(0x060714);
  const _whiteHot = new T.Color(0.95, 0.99, 1.0);
  const _windWhite = new T.Color(1.0, 0.99, 0.97).multiplyScalar(2.0);
  const _flatDir = new V();
  const _right = new V();
  const _up = new V(0, 1, 0);
  const _cutRight = new V();
  const _tmpPos = new V();
  const pointPool = [];

  function draw(path, camera) {
    const pts = path.points;
    const nPts = pts.length;
    for (let k = 0; k < path.layers.length; k++) {
      const layer = path.layers[k];
      const { mesh, geo, colors, positions } = layer;
      mesh.visible = nPts > 1;
      if (!mesh.visible) continue;

      _prevAcross.set(0, 1, 0);
      for (let i = 0; i < nPts; i++) {
        const pt = pts[i];
        const { pos, age, life, color, width, isBlade } = pt;
        const nextPos = pts[Math.min(i + 1, nPts - 1)].pos;
        const prevPos = pts[Math.max(0, i - 1)].pos;
        _axis.subVectors(nextPos, prevPos);
        _toCam.subVectors(camera.position, pos);
        _across.crossVectors(_axis, _toCam);
        if (_across.lengthSq() > 1e-8) {
          _across.normalize();
          // Keep orientation continuous along tight wrist arcs
          if (i > 0 && _across.dot(_prevAcross) < 0) _across.negate();
          _prevAcross.copy(_across);
        } else {
          _across.copy(_prevAcross);
        }

        const lifeFrac = clamp(1 - age / life, 0, 1);
        const headTaper = clamp((i + 0.15) / (isBlade ? 4.5 : 3.0), 0, 1);
        const tipTaper = clamp((nPts - 1 - i + 0.45) / (isBlade ? 3.2 : 2.0), 0, 1);
        const envelope = Math.pow(lifeFrac, isBlade ? 0.85 : 0.72) * Math.pow(headTaper, 0.7) * Math.pow(tipTaper, isBlade ? 0.55 : 0.35);

        let size, shift;
        if (isBlade) {
          // Razor-sharp layered anime katana silhouette:
          // k=0 sumi-e ink edge, k=1 vivid electric color body, k=2 razor-white edge, k=3 crisp offset hair-line
          const wScale = [1.18, 0.92, 0.20, 0.065][k];
          const sOff = [-0.52, 0.0, 0.56, -1.32][k];
          size = width * envelope * wScale;
          shift = width * sOff * envelope;
        } else {
          // Non-blade strikes keep crisp tapered 3-layer streaks
          if (k === 3) {
            size = 0;
            shift = 0;
          } else {
            const wScale = [0.95, 0.28, 0.10][k];
            const sOff = [0.0, 0.30, -1.15][k];
            size = width * envelope * wScale;
            shift = width * sOff * envelope;
          }
        }

        for (let v = 0; v < 2; v++) {
          const index = i * 6 + v * 3;
          _p.copy(pos).addScaledVector(_across, shift + (v ? size : -size));
          positions[index] = _p.x;
          positions[index + 1] = _p.y;
          positions[index + 2] = _p.z;

          if (isBlade) {
            if (k === 0) {
              // Deep obsidian ink contrast stroke (Ghost of Tsushima bite)
              _c.copy(_inkColor).multiplyScalar(v ? 1.0 : 0.65);
            } else if (k === 1) {
              // Rich electric cyan / cobalt / crimson tint body
              _c.copy(color).multiplyScalar(v ? 1.55 * (0.45 + 0.55 * lifeFrac) : 0.32 * lifeFrac);
            } else if (k === 2) {
              // Razor-white incandescent core edge
              _c.copy(_whiteHot).lerp(color, 0.16).multiplyScalar((v ? 2.35 : 0.95) * lifeFrac);
            } else {
              // Hair-thin energized echo thread
              _c.copy(color).lerp(_whiteHot, 0.4).multiplyScalar(1.85 * lifeFrac);
            }
          } else {
            if (k === 0) {
              _c.copy(color).multiplyScalar(v ? 1.48 : 0.28);
            } else if (k === 1) {
              _c.copy(_whiteHot).multiplyScalar(1.75 * lifeFrac);
            } else {
              _c.copy(color).multiplyScalar(1.95 * lifeFrac);
            }
          }
          colors[index] = _c.r;
          colors[index + 1] = _c.g;
          colors[index + 2] = _c.b;
        }
      }
      geo.setDrawRange(0, (nPts - 1) * 6);
      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;
    }
  }

  // Sharp angular anime impact burst
  const fragments = [];
  const flare = new T.BufferGeometry();
  flare.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, 0.21, 0.54, 0, 1, 0, 0, 0.21, -0.54, 0], 3));
  flare.setIndex([0, 1, 2, 0, 2, 3]);
  const ink = new T.MeshBasicMaterial({ color: 0x0a0b1d, side: T.DoubleSide, depthWrite: false });
  const ice = new T.MeshBasicMaterial({ color: new T.Color(2.4, 2.25, 2.0), side: T.DoubleSide, depthWrite: false });
  const hue = new T.MeshBasicMaterial({ side: T.DoubleSide, depthWrite: false });
  const pop = new T.Group();
  scene.add(pop);
  for (let i = 0; i < 16; i++) {
    const part = new T.Mesh(flare, i % 5 === 0 ? ink : i % 2 ? ice : hue);
    part.rotation.z = i * 2.39996;
    pop.add(part);
    fragments.push(part);
  }
  let life = 0, boost = 1;
  pop.visible = false;

  function impact(at, move) {
    pop.position.copy(at);
    pop.visible = true;
    const hex = move.blade
      ? (bladePalette[move.direction] || 0x3cf4ff)
      : (palette[move.direction] || 0x47eaff);
    hue.color.setHex(hex).multiplyScalar(1.65);
    fragments.forEach(p => { p.position.set(0, 0, 0); p.scale.set(0.32, 0.04, 1); });
    life = move.blade ? 0.145 : 0.155;
    boost = move.finisher || move.tech?.slam ? 1.53 : move.tech?.hand ? 0.7 : 1;
  }

  // --- Ultra-Sleek Tapered Razor Crescent Slash Wave (Oriented Forward Along +Z!) ---
  const slashWaves = [];
  const shockRings = [];
  const windStreaks = [];
  const dirtChips = [];
  const glowSparks = [];

  // Build a custom razor-sharp crescent arc in XZ centered on +Z (matches grp.rotation.y = atan2(dir.x, dir.z)).
  // Radial thickness tapers to needle-sharp 0-width points at both tips, with slight 3D blade cupping!
  function buildCrescentGeo(baseRadius, maxThickness, arcHalfAngle, segU = 72, segV = 4) {
    const geo = new T.BufferGeometry();
    const verts = [];
    const uvs = [];
    const indices = [];

    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const ang = (u * 2 - 1) * arcHalfAngle;
      const sinA = Math.sin(ang);
      const cosA = Math.cos(ang);

      // Needle-sharp crescent taper: widest at center (u=0.5), zero width at tips (u=0,1)
      const tipProfile = Math.pow(Math.sin(u * Math.PI), 1.32);
      // Swept-forward apex makes the cut read like a high-velocity blade slice
      const rOuter = baseRadius + 0.09 * Math.sin(u * Math.PI);
      const thickness = maxThickness * tipProfile;
      const rInner = rOuter - thickness;

      for (let iv = 0; iv <= segV; iv++) {
        const v = iv / segV;
        const r = rInner + (rOuter - rInner) * v;
        const x = sinA * r;
        const z = cosA * r;
        // Subtle vertical knife-bevel cupping so it catches the eye at every camera angle
        const y = Math.pow(1 - v, 1.5) * 0.035 * tipProfile * (u - 0.5) * 0.4;
        verts.push(x, y, z);
        uvs.push(u, v);
      }
    }

    const row = segV + 1;
    for (let iu = 0; iu < segU; iu++) {
      for (let iv = 0; iv < segV; iv++) {
        const a = iu * row + iv;
        const b = (iu + 1) * row + iv;
        const c = (iu + 1) * row + (iv + 1);
        const d = iu * row + (iv + 1);
        indices.push(a, b, d, b, c, d);
      }
    }

    geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  // Primary razor-thin blade crescent + ultra-fine secondary trailing arc
  const waveGeo = buildCrescentGeo(1.38, 0.25, 1.18, 72, 4);
  const echoWaveGeo = buildCrescentGeo(1.24, 0.11, 1.02, 56, 3);

  // High-contrast sumi-e brushstroke texture scrolling swiftly along the cut
  const slashTex = (() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, 256, 64);
    for (let i = 0; i < 64; i++) {
      const y = Math.random() * 64;
      const h = 0.8 + Math.random() * 3.4;
      const x = Math.random() * 256;
      const w = 36 + Math.random() * 140;
      const g = ctx.createLinearGradient(x, 0, x + w, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.28, 'rgba(255,255,255,' + (0.5 + Math.random() * 0.5).toFixed(2) + ')');
      g.addColorStop(0.68, 'rgba(200,248,255,' + (0.35 + Math.random() * 0.5).toFixed(2) + ')');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);
      if (x + w > 256) ctx.fillRect(x - 256, y, w, h);
    }
    const t = new T.CanvasTexture(c);
    t.wrapS = T.RepeatWrapping;
    t.wrapT = T.ClampToEdgeWrapping;
    return t;
  })();

  // Razor-thin ignition shockwave ring (oriented perpendicular to +Z forward)
  const shockRingGeo = new T.RingGeometry(0.46, 0.505, 56);

  // Fast directional wind-slice streak needle geometry oriented along +Z
  const windStreakGeo = new T.PlaneGeometry(0.032, 1.85);
  windStreakGeo.rotateX(Math.PI / 2);

  // Fine elongated needle-spark geometry
  const sparkGeo = new T.OctahedronGeometry(0.042, 0);
  sparkGeo.scale(0.55, 0.55, 2.4);

  // Strictly WebGL1/WebGL2 + SwiftShader safe GLSL ES 1.0 shader (no reversed smoothstep edges!)
  const slashVert = /* glsl */`
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;
  const slashFrag = /* glsl */`
    uniform float uTime;
    uniform float uProgress;
    uniform vec3 uColorMain;
    uniform vec3 uColorDeep;
    uniform sampler2D uMap;
    varying vec2 vUv;

    void main() {
      // Needle-sharp tip fade on both arc ends (spec-safe ascending smoothstep)
      float tipLeft = smoothstep(0.0, 0.19, vUv.x);
      float tipRight = 1.0 - smoothstep(0.81, 1.0, vUv.x);
      float arcTip = tipLeft * tipRight;

      // Fast animated ink-brush streaks racing along the blade curve
      vec2 scrollUv1 = vec2(vUv.x * 2.2 - uTime * 7.5, vUv.y);
      vec2 scrollUv2 = vec2(vUv.x * 4.1 - uTime * 11.8 + 0.37, clamp(vUv.y * 0.9 + 0.05, 0.0, 1.0));
      float tex1 = texture2D(uMap, scrollUv1).r;
      float tex2 = texture2D(uMap, scrollUv2).r;
      float streaks = clamp(tex1 * 0.68 + tex2 * 0.58, 0.0, 1.0);

      // Sharp horizontal dry-brush striations along blade sweep
      float fineLine = 0.5 + 0.5 * sin(vUv.y * 34.0 + tex1 * 4.2);
      float brushMask = clamp(streaks * 0.85 + fineLine * 0.25, 0.0, 1.0);

      // Razor incandescent white-hot leading edge (v close to 1.0)
      float crest = smoothstep(0.76, 0.93, vUv.y) * (1.0 - smoothstep(0.95, 1.0, vUv.y));
      // Sleek vibrant anime color ribbon
      float body = smoothstep(0.22, 0.66, vUv.y) * (1.0 - smoothstep(0.88, 0.99, vUv.y));
      // Razor-thin sumi-e dark ink contrast spine along the trailing edge
      float inkEdge = smoothstep(0.04, 0.17, vUv.y) * (1.0 - smoothstep(0.26, 0.42, vUv.y));
      float inkAlpha = inkEdge * (0.55 + 0.45 * brushMask);

      vec3 col = mix(uColorDeep, uColorMain, smoothstep(0.28, 0.78, vUv.y));
      col = mix(col, vec3(1.0, 0.995, 0.98), clamp(crest * 1.35 + streaks * 0.48 * body, 0.0, 1.0));
      col = mix(col, vec3(0.025, 0.03, 0.085), clamp(inkAlpha * 0.92, 0.0, 0.94));

      // Dissolve smoothly with wispy dry-brush tail breakup
      float fadeBase = 1.0 - smoothstep(0.32, 1.0, uProgress);
      float dissolve = smoothstep(uProgress * 0.88, uProgress * 0.88 + 0.28, brushMask * 0.65 + crest * 0.9 + arcTip * 0.35);
      float alpha = arcTip * clamp(body * (0.48 + 0.72 * brushMask) + crest * 1.15 + inkAlpha * 0.68, 0.0, 1.0) * fadeBase * dissolve;

      if (alpha < 0.035) discard;
      gl_FragColor = vec4(col * (1.35 + crest * 1.35), alpha);
    }
  `;

  const chipGeo = new T.DodecahedronGeometry(0.11, 0);
  const chipMat = new T.MeshStandardMaterial({ color: 0x322d2a, roughness: 0.94, metalness: 0.04 });
  const trenchGeo = new T.PlaneGeometry(0.28, 1.35);
  trenchGeo.rotateX(-Math.PI / 2);

  // ---------------------------------------------------------------------------
  // Pre-allocated pools: zero per-slash ShaderMaterial / MeshBasicMaterial churn
  // ---------------------------------------------------------------------------
  const MAX_SLASH_WAVES = 16;
  const MAX_SHOCK_RINGS = 16;
  const MAX_WIND_STREAKS = 64;
  const MAX_DIRT_CHIPS = 48;
  const MAX_TRENCHES = 48;
  const MAX_GLOW_SPARKS = 96;

  const slashFree = [];
  const ringFree = [];
  const windFree = [];
  const chipFree = [];
  const trenchFree = [];
  const sparkFree = [];

  for (let i = 0; i < MAX_SLASH_WAVES; i++) {
    const shaderMat = new T.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uProgress: { value: 0 },
        uColorMain: { value: new T.Color(0x45f2ff) },
        uColorDeep: { value: new T.Color(0x0a1338) },
        uMap: { value: slashTex },
      },
      vertexShader: slashVert,
      fragmentShader: slashFrag,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
    });
    const grp = new T.Group();
    const crescent = new T.Mesh(waveGeo, shaderMat);
    const echoCrescent = new T.Mesh(echoWaveGeo, shaderMat);
    echoCrescent.position.set(0, 0.015, -0.14);
    grp.add(crescent, echoCrescent);
    grp.rotation.order = 'YXZ';
    grp.renderOrder = 6;
    grp.visible = false;
    scene.add(grp);
    slashFree.push({
      grp,
      shaderMat,
      dir: new V(0, 0, 1),
      speed: 31,
      life: 0,
      maxLife: 0.46,
      power: 1,
      colorHex: 0x45f2ff,
      isLowSlice: false,
      carveAccum: 0,
      baseScale: 1,
    });
  }

  for (let i = 0; i < MAX_SHOCK_RINGS; i++) {
    const mat = new T.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.72,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      depthWrite: false,
    });
    const mesh = new T.Mesh(shockRingGeo, mat);
    mesh.rotation.order = 'YXZ';
    mesh.visible = false;
    scene.add(mesh);
    ringFree.push({ mesh, mat, life: 0, maxLife: 0.2, scale: 1 });
  }

  for (let i = 0; i < MAX_WIND_STREAKS; i++) {
    const mat = new T.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.82,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      depthWrite: false,
    });
    const mesh = new T.Mesh(windStreakGeo, mat);
    mesh.rotation.order = 'YXZ';
    mesh.visible = false;
    scene.add(mesh);
    windFree.push({ mesh, mat, dir: new V(0, 0, 1), speed: 34, life: 0, maxLife: 0.28, baseOpacity: 0.82 });
  }

  for (let i = 0; i < MAX_DIRT_CHIPS; i++) {
    const mesh = new T.Mesh(chipGeo, chipMat);
    mesh.visible = false;
    scene.add(mesh);
    chipFree.push({ mesh, vel: new V(), rot: new V(), life: 0, maxLife: 0.9, isTrench: false });
  }

  for (let i = 0; i < MAX_TRENCHES; i++) {
    const mat = new T.MeshBasicMaterial({
      color: 0x100d15,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    });
    const mesh = new T.Mesh(trenchGeo, mat);
    mesh.visible = false;
    scene.add(mesh);
    trenchFree.push({ mesh, mat, vel: new V(), rot: new V(), life: 0, maxLife: 1.4, isTrench: true });
  }

  for (let i = 0; i < MAX_GLOW_SPARKS; i++) {
    const mat = new T.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 1,
      blending: T.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new T.Mesh(sparkGeo, mat);
    mesh.visible = false;
    scene.add(mesh);
    sparkFree.push({ mesh, mat, vel: new V(), life: 0, maxLife: 0.42 });
  }

  function acquireFrom(free, active, matchTrench) {
    if (free.length > 0) return free.pop();
    if (matchTrench === undefined) {
      return active.length > 0 ? active.shift() : null;
    }
    for (let i = 0; i < active.length; i++) {
      if (Boolean(active[i].isTrench) === matchTrench) {
        return active.splice(i, 1)[0];
      }
    }
    return null;
  }

  function spawnDirt(pos, dir, count = 4) {
    for (let i = 0; i < count; i++) {
      const c = acquireFrom(chipFree, dirtChips, false);
      if (!c) return;
      const m = c.mesh;
      m.position.set(pos.x + (Math.random() - 0.5) * 0.75, Math.max(0.05, pos.y + 0.05), pos.z + (Math.random() - 0.5) * 0.75);
      const s = 0.4 + Math.random() * 0.95;
      m.scale.set(s, s * (0.65 + Math.random() * 0.55), s);
      m.visible = true;
      c.vel.set(
        dir.x * (2.2 + Math.random() * 4.5) + (Math.random() - 0.5) * 5.2,
        2.8 + Math.random() * 4.4,
        dir.z * (2.2 + Math.random() * 4.5) + (Math.random() - 0.5) * 5.2
      );
      c.rot.set(Math.random() * 9, Math.random() * 9, Math.random() * 9);
      c.life = 0.48 + Math.random() * 0.42;
      c.maxLife = 0.9;
      dirtChips.push(c);
    }
  }

  function spawnTrench(pos, yaw) {
    const c = acquireFrom(trenchFree, dirtChips, true);
    if (!c) return;
    c.mesh.position.copy(pos);
    c.mesh.rotation.y = yaw;
    c.mat.opacity = 0.56;
    c.mesh.visible = true;
    c.life = 1.4;
    c.maxLife = 1.4;
    dirtChips.push(c);
  }

  function spawnSparks(pos, colorHex, dir, count = 6) {
    _c.setHex(colorHex).lerp(_whiteHot, 0.35).multiplyScalar(2.4);
    for (let i = 0; i < count; i++) {
      const s = acquireFrom(sparkFree, glowSparks);
      if (!s) return;
      s.mat.color.copy(_c);
      s.mat.opacity = 1;
      const m = s.mesh;
      m.position.set(
        pos.x + (Math.random() - 0.5) * 0.85,
        pos.y + (Math.random() - 0.5) * 0.45,
        pos.z + (Math.random() - 0.5) * 0.85
      );
      s.vel.set(
        (dir ? dir.x * (3 + Math.random() * 6) : 0) + (Math.random() - 0.5) * 8.5,
        0.8 + Math.random() * 5.2,
        (dir ? dir.z * (3 + Math.random() * 6) : 0) + (Math.random() - 0.5) * 8.5
      );
      m.scale.set(1, 1, 1);
      m.lookAt(m.position.x + s.vel.x, m.position.y + s.vel.y, m.position.z + s.vel.z);
      m.visible = true;
      s.life = 0.20 + Math.random() * 0.22;
      s.maxLife = 0.42;
      glowSparks.push(s);
    }
  }

  function spawnWindStreaks(origin, dir, tilt, colorHex, power) {
    const yaw = Math.atan2(dir.x, dir.z);
    _right.set(Math.cos(yaw), 0, -Math.sin(yaw));
    // Rotate lateral vector around forward travel axis by tilt
    const cosT = Math.cos(tilt), sinT = Math.sin(tilt);
    _cutRight.copy(_right).multiplyScalar(cosT).addScaledVector(_up, sinT);
    const count = Math.round(4 + 3 * power);
    _cMain.setHex(colorHex).multiplyScalar(1.85);

    for (let i = 0; i < count; i++) {
      const w = acquireFrom(windFree, windStreaks);
      if (!w) return;
      const isWhite = i % 2 === 0;
      const baseOpacity = isWhite ? 0.82 : 0.68;
      w.mat.color.copy(isWhite ? _windWhite : _cMain);
      w.mat.opacity = baseOpacity;
      const m = w.mesh;
      const lateral = (Math.random() - 0.5) * (1.8 + 0.6 * power);
      const fwdOff = (Math.random() - 0.35) * 0.85;
      m.position.copy(origin)
        .addScaledVector(_cutRight, lateral)
        .addScaledVector(dir, fwdOff)
        .addScaledVector(_up, (Math.random() - 0.5) * 0.28);
      m.rotation.y = yaw;
      m.rotation.z = tilt;
      const len = 0.75 + Math.random() * 1.15;
      m.scale.set(0.65 + Math.random() * 0.75, 1, len);
      m.visible = true;
      w.dir.copy(dir);
      w.speed = 34 + Math.random() * 18;
      w.life = 0.16 + Math.random() * 0.12;
      w.maxLife = 0.28;
      w.baseOpacity = baseOpacity;
      windStreaks.push(w);
    }
  }

  function emitSlashWave(origin, dir, tilt = 0, power = 1, colorHex = 0x45f2ff, aerial=false) {
    _flatDir.set(dir.x, 0, dir.z);
    if (_flatDir.lengthSq() < 1e-6) _flatDir.set(0, 0, 1);
    _flatDir.normalize();

    const w = acquireFrom(slashFree, slashWaves);
    if (!w) return;

    _cMain.setHex(colorHex);
    _cDeep.copy(_cMain).multiplyScalar(0.28).lerp(_deepTint, 0.52);

    const uniforms = w.shaderMat.uniforms;
    uniforms.uTime.value = 0;
    uniforms.uProgress.value = 0;
    uniforms.uColorMain.value.copy(_cMain);
    uniforms.uColorDeep.value.copy(_cDeep);

    const grp = w.grp;
    grp.position.copy(origin);
    const yaw = Math.atan2(_flatDir.x, _flatDir.z);
    grp.rotation.order='YXZ';
    grp.rotation.x=aerial?-Math.asin(T.MathUtils.clamp(dir.y,-1,1)):0;
    grp.rotation.y = yaw;
    // Align cleanly along the actual blade cut tilt around the forward travel axis
    grp.rotation.z = tilt;

    const baseScale = aerial?power:0.72 + 0.28 * power;
    grp.scale.set(baseScale, baseScale, baseScale * 1.12);
    grp.visible = true;

    // Crisp razor-thin ignition shockwave flash ring right where the slash launches
    const r = acquireFrom(ringFree, shockRings);
    if (r) {
      r.mat.color.copy(_cMain).lerp(_whiteHot, 0.45).multiplyScalar(2.2);
      r.mat.opacity = 0.72;
      r.mesh.position.copy(origin);
      r.mesh.rotation.y = yaw;
      const rScale = 0.58 + 0.32 * power;
      r.mesh.scale.setScalar(rScale * 0.55);
      r.mesh.visible = true;
      r.life = 0.20;
      r.maxLife = 0.20;
      r.scale = rScale;
      shockRings.push(r);
    }

    // Only carve ground dust/trenches when the tilted crescent actually slices low near the floor
    const lowestArcY = origin.y - Math.abs(Math.sin(tilt)) * 1.38 * baseScale;
    const isLowSlice = lowestArcY <= 0.58 || origin.y <= 0.85;

    w.dir.copy(aerial?dir:_flatDir);
    w.speed = 31 + 11 * power;
    w.life = 0.46 + 0.16 * power;
    w.maxLife = w.life;
    w.power = power;
    w.colorHex = colorHex;
    w.isLowSlice = isLowSlice;
    w.carveAccum = 0;
    w.baseScale = baseScale;
    slashWaves.push(w);

    spawnWindStreaks(origin, _flatDir, tilt, colorHex, power);
    spawnSparks(origin, colorHex, _flatDir, Math.round(6 + 4 * power));
    if (isLowSlice) {
      _tmpPos.set(origin.x, 0.03, origin.z);
      spawnDirt(_tmpPos, _flatDir, Math.round(3 + 2 * power));
    }
  }

  function update(dt, camera, move, probes) {
    // Update crisp ignition shockwave rings
    for (let i = shockRings.length - 1; i >= 0; i--) {
      const r = shockRings[i];
      r.life -= dt;
      if (r.life <= 0) {
        r.mesh.visible = false;
        ringFree.push(r);
        shockRings.splice(i, 1);
        continue;
      }
      const t = 1 - r.life / r.maxLife;
      r.mesh.scale.setScalar(r.scale * (0.55 + t * 2.35));
      r.mat.opacity = 0.72 * Math.pow(1 - t, 2.2);
    }

    // Update fast directional wind-slice streaks
    for (let i = windStreaks.length - 1; i >= 0; i--) {
      const w = windStreaks[i];
      w.life -= dt;
      if (w.life <= 0) {
        w.mesh.visible = false;
        windFree.push(w);
        windStreaks.splice(i, 1);
        continue;
      }
      const t = 1 - w.life / w.maxLife;
      w.mesh.position.addScaledVector(w.dir, w.speed * dt);
      w.mat.opacity = w.baseOpacity * (1 - t);
      w.mesh.scale.x = Math.max(0.15, (1 - t * 0.7));
    }

    // Update razor-thin traveling slash waves
    for (let i = slashWaves.length - 1; i >= 0; i--) {
      const w = slashWaves[i];
      w.life -= dt;
      if (w.life <= 0) {
        w.grp.visible = false;
        slashFree.push(w);
        slashWaves.splice(i, 1);
        continue;
      }
      w.grp.position.addScaledVector(w.dir, w.speed * dt);
      const t = 1 - w.life / w.maxLife;
      w.shaderMat.uniforms.uTime.value += dt;
      w.shaderMat.uniforms.uProgress.value = t;
      const grow = w.baseScale * (1 + t * 0.42);
      w.grp.scale.set(grow, grow * (1 - t * 0.12), grow * 1.12);

      w.carveAccum += w.speed * dt;
      if (w.carveAccum >= 1.35) {
        w.carveAccum = 0;
        spawnSparks(w.grp.position, w.colorHex, w.dir, 2);
        // Carve subtle floor scorch/dust only when slicing low near the floor
        if (w.isLowSlice) {
          _tmpPos.set(w.grp.position.x, 0.025, w.grp.position.z);
          spawnTrench(_tmpPos, Math.atan2(w.dir.x, w.dir.z));
          spawnDirt(_tmpPos, w.dir, 2);
        }
      }
    }

    for (let i = dirtChips.length - 1; i >= 0; i--) {
      const c = dirtChips[i];
      c.life -= dt;
      if (c.life <= 0) {
        c.mesh.visible = false;
        if (c.isTrench) trenchFree.push(c);
        else chipFree.push(c);
        dirtChips.splice(i, 1);
        continue;
      }
      if (c.isTrench) {
        c.mat.opacity = 0.56 * (c.life / c.maxLife);
        continue;
      }
      c.vel.y -= 18.5 * dt;
      c.mesh.position.addScaledVector(c.vel, dt);
      if (c.mesh.position.y < 0.04) {
        c.mesh.position.y = 0.04;
        c.vel.y *= -0.32;
        c.vel.x *= 0.68;
        c.vel.z *= 0.68;
      }
      c.mesh.rotation.x += c.rot.x * dt;
      c.mesh.rotation.y += c.rot.y * dt;
      c.mesh.scale.multiplyScalar(Math.max(0.84, 1 - dt * 0.95));
    }

    for (let i = glowSparks.length - 1; i >= 0; i--) {
      const s = glowSparks[i];
      s.life -= dt;
      if (s.life <= 0) {
        s.mesh.visible = false;
        sparkFree.push(s);
        glowSparks.splice(i, 1);
        continue;
      }
      s.mesh.position.addScaledVector(s.vel, dt);
      s.vel.multiplyScalar(Math.exp(-dt * 4.5));
      const f = Math.max(0.05, s.life / s.maxLife);
      s.mesh.scale.set(f, f, f * 1.15);
    }

    if (pop.visible) {
      pop.quaternion.copy(camera.quaternion);
      const t = 1 - life / 0.155;
      fragments.forEach((p, i) => {
        const a = p.rotation.z;
        const r = 0.037 + t * t * 0.75;
        p.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
        p.scale.set((0.18 + 0.32 * Math.abs(Math.sin(i * 17))) * (1 - t) * boost, (i % 3 ? 0.045 : 0.105) * (1 - t) * boost, 1);
      });
      life -= dt;
      pop.visible = life > 0;
    }

    for (let i = 0; i < paths.length; i++) {
      const path = paths[i];
      const points = path.points;
      for (const p of points) p.age += dt;
      while (points.length && points[0].age >= points[0].life) pointPool.push(points.shift());
      if (probes[i] && move && move.age >= move.contact * 0.24 && move.age <= (move.impactAt ?? move.contact) + 0.18) {
        const pos = probes[i].end;
        if (path.last !== move) {
          path.last = move;
          while (points.length) pointPool.push(points.pop());
        }
        const previous = points.at(-1);
        const minDistSq = move.blade ? 0.00028 : 0.00045;
        if (!previous || previous.pos.distanceToSquared(pos) > minDistSq) {
          const isBlade = !!move.blade;
          const bladeHex = move.descent ? (i?0xffb847:0x41dfff) : move.both
            ? 0x7c6cff
            : (bladePalette[move.direction] || 0x3cf4ff);
          const pt = pointPool.length > 0
            ? pointPool.pop()
            : { pos: new V(), age: 0, life: 0, color: new T.Color(), width: 0, isBlade: false };
          pt.pos.copy(pos);
          pt.age = 0;
          pt.life = move.descent ? .19 : move.hand
            ? 0.136
            : isBlade
              ? (move.finisher ? 0.36 : move.both ? 0.34 : 0.31)
              : 0.234;
          pt.color.setHex(isBlade ? bladeHex : (palette[move.direction] || 0xffb144));
          pt.width = move.descent ? (isBlade?.125:.136) : move.hand
            ? 0.082
            : move.finisher
              ? (isBlade ? 0.25 : 0.24)
              : isBlade
                ? (move.both ? 0.22 : 0.185)
                : 0.139;
          pt.isBlade = isBlade;
          points.push(pt);
          if (points.length > lineCount) pointPool.push(points.shift());
        }
      }
      draw(path, camera);
    }
  }

  return { impact, emitSlashWave, update };
}
