import * as THREE from 'three';

const SKIP_NAME_RE =
  /lamp|lantern|flame|fire|diya|candle|lotus|flower|petal|spark|particle|headlight|taillight|brake|blinker|wheel|car|bike|auto|rickshaw|vehicle|npc|hero|player|seed|character|fighter|rider|blade|gun|armor|bionic|clock|dial|fountain|water|pond|pool|portal|sky|cloud|sun|moon|aura|bulb|neon|banner|flag|ribbon|cape|dupatta|vfx|effect/i;

const WINDOW_NAME_RE = /window|pane|\bwin\b|jharokha|archwin|shopfront|chaitya/i;

const SKIP_GEOM_TYPES = new Set([
  'SphereGeometry',
  'IcosahedronGeometry',
  'OctahedronGeometry',
  'DodecahedronGeometry',
  'TorusGeometry',
  'TorusKnotGeometry',
  'ConeGeometry',
  'CapsuleGeometry',
  'CylinderGeometry',
  'LatheGeometry',
  'TubeGeometry',
]);

const VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vRoomSeed;

  void main() {
    vUv = uv;

    vec4 localPos = vec4(position, 1.0);
    vec3 localNormal = normal;
    vec4 anchorLocal = vec4(0.0, 0.0, 0.0, 1.0);

    #ifdef USE_INSTANCING
      mat4 instMat = modelMatrix * instanceMatrix;
      vec4 worldPos = instMat * localPos;
      vWorldNormal = normalize(mat3(instMat) * localNormal);
      vRoomSeed = (instMat * anchorLocal).xyz;
    #else
      vec4 worldPos = modelMatrix * localPos;
      vWorldNormal = normalize(mat3(modelMatrix) * localNormal);
      vRoomSeed = (modelMatrix * anchorLocal).xyz;
    #endif

    vWorldPos = worldPos.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uSeedOffset;
  uniform float uRoomDepth;
  uniform vec3 uSkyTop;
  uniform vec3 uSkyHorizon;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vRoomSeed;

  // NaN-safe deterministic hashes
  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float hash13(vec3 p3) {
    p3 = fract(p3 * 0.1031);
    p3 += dot(p3, p3.zyx + 31.32);
    return fract((p3.x + p3.y) * p3.z);
  }

  float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash12(i);
    float b = hash12(i + vec2(1.0, 0.0));
    float c = hash12(i + vec2(0.0, 1.0));
    float d = hash12(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  void main() {
    // Normalize basis safely (works for Plane, Box, Shape, Circle, GLB meshes)
    float nLen = length(vWorldNormal);
    vec3 N = nLen > 0.0001 ? (vWorldNormal / nLen) : vec3(0.0, 0.0, 1.0);
    if (!gl_FrontFacing) N = -N;

    vec3 upRef = abs(N.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
    vec3 T = normalize(cross(upRef, N));
    vec3 B = normalize(cross(N, T));

    // Per-window room seed from coarse world anchor
    vec3 cell = floor((vRoomSeed + vec3(uSeedOffset * 1.37)) * 1.15);
    float seedA = hash13(cell + vec3(0.13, 2.41, 7.17));
    float seedB = hash13(cell + vec3(5.31, 1.19, 3.73));
    float seedC = hash13(cell + vec3(9.07, 4.83, 0.61));
    float seedD = hash13(cell + vec3(2.91, 8.27, 4.11));

    // Room lighting state: mostly warm lit, some dim cozy, a few dark/cool
    float litLevel = 1.0;
    if (seedA < 0.14) {
      litLevel = 0.22; // dark / resting room
    } else if (seedA < 0.36) {
      litLevel = 0.56; // soft dim room
    } else {
      litLevel = 0.92 + 0.18 * seedB; // warmly lit room
    }

    // Subtle candle/lamp breathing
    float flicker = 0.96 + 0.04 * sin(uTime * (1.8 + seedC * 1.9) + seedD * 25.0);
    litLevel *= flicker;

    // Light temperature palette: warm amber, honey gold, soft peach, occasional cool cyan
    vec3 lightColor;
    if (seedB < 0.42) {
      lightColor = vec3(1.00, 0.74, 0.38); // warm amber
    } else if (seedB < 0.74) {
      lightColor = vec3(1.00, 0.85, 0.56); // honey gold
    } else if (seedB < 0.88) {
      lightColor = vec3(1.00, 0.68, 0.52); // rose-peach lantern
    } else {
      lightColor = vec3(0.62, 0.91, 0.98); // cool cyan study/modern lamp
    }

    // Wall plaster palette
    vec3 wallBase;
    if (seedC < 0.25) {
      wallBase = vec3(0.92, 0.82, 0.66); // warm cream plaster
    } else if (seedC < 0.50) {
      wallBase = vec3(0.86, 0.68, 0.46); // saffron ochre
    } else if (seedC < 0.75) {
      wallBase = vec3(0.82, 0.59, 0.49); // dusty terracotta blush
    } else {
      wallBase = vec3(0.64, 0.67, 0.62); // soft heritage sage-stone
    }

    // Incoming camera ray in room-local space (x=right, y=up, z=into room)
    vec3 toFrag = vWorldPos - cameraPosition;
    float dist = max(length(toFrag), 0.001);
    vec3 V = toFrag / dist;

    float rx = dot(V, T);
    float ry = dot(V, B);
    float rz = max(dot(V, -N), 0.10); // strictly positive & NaN-safe

    // Entry point on the glass quad mapped to [-1, 1] x [-1, 1]
    vec2 uvClamped = clamp(vUv, 0.001, 0.999);
    vec2 p0 = uvClamped * 2.0 - 1.0;

    // Ray-AABB intersection against virtual 3D room planes
    float depth = max(uRoomDepth * (0.85 + 0.35 * seedD), 0.6);
    float tx = (rx >= 0.0)
      ? ((1.0 - p0.x) / max(rx, 0.0001))
      : ((-1.0 - p0.x) / min(rx, -0.0001));
    float ty = (ry >= 0.0)
      ? ((1.0 - p0.y) / max(ry, 0.0001))
      : ((-1.0 - p0.y) / min(ry, -0.0001));
    float tz = depth / rz;

    float tHit = min(min(tx, ty), tz);
    vec3 hit = vec3(p0, 0.0) + vec3(rx, ry, rz) * tHit;

    // Determine hit surface and shade with procedural detail
    vec3 col = wallBase;
    vec3 lampPos = vec3((seedA - 0.5) * 0.25, 1.0, depth * 0.52);
    float dLamp = length(hit - lampPos);
    float lampFalloff = 1.0 / (1.0 + dLamp * dLamp * 0.85);

    if (tHit == tz) {
      // BACK WALL
      float plaster = 0.92 + 0.14 * valueNoise(hit.xy * 6.5 + seedB * 11.0);
      col = wallBase * plaster;

      // Lower dado / wainscot paneling
      float dado = smoothstep(-0.36, -0.32, hit.y);
      col = mix(wallBase * vec3(0.56, 0.44, 0.36), col, dado);

      // Decorative arched niche or framed artwork silhouette
      if (seedD > 0.30) {
        vec2 frameCenter = vec2((seedA - 0.5) * 0.48, 0.14);
        vec2 f = abs(hit.xy - frameCenter);
        float insideArt = step(f.x, 0.26) * step(f.y, 0.30);
        float borderArt = step(f.x, 0.31) * step(f.y, 0.35) - insideArt;
        vec3 artTint = mix(vec3(0.45, 0.24, 0.18), vec3(0.24, 0.36, 0.46), seedC);
        col = mix(col, artTint, insideArt * 0.65);
        col = mix(col, vec3(0.22, 0.14, 0.09), borderArt * 0.85);
      }

      // Soft ambient occlusion near wall edges
      float edgeX = 1.0 - smoothstep(0.68, 1.0, abs(hit.x));
      float edgeY = 1.0 - smoothstep(0.72, 1.0, abs(hit.y));
      float ao = mix(0.52, 1.0, edgeX * edgeY);
      col *= ao * (0.48 + 0.95 * lampFalloff);

      // Warm sconce/ceiling glow gradient on back wall
      float backGlow = exp(-length((hit.xy - vec2(lampPos.x, 0.62)) * vec2(0.85, 1.15)) * 1.45);
      col += lightColor * backGlow * 0.42;
    } else if (tHit == ty && ry > 0.0) {
      // CEILING + recessed glowing lamp / hanging lantern
      float cGrain = 0.94 + 0.10 * valueNoise(hit.xz * 5.0 + seedA * 7.0);
      col = mix(wallBase, vec3(0.95, 0.90, 0.82), 0.45) * cGrain;

      float ceilAO = mix(0.58, 1.0, (1.0 - smoothstep(0.68, 1.0, abs(hit.x))) * smoothstep(0.0, 0.28, hit.z));
      col *= ceilAO * (0.55 + 0.65 * lampFalloff);

      // Glowing ceiling fixture
      vec2 ld = hit.xz - lampPos.xz;
      float rLamp = length(ld);
      float fixtureCore = smoothstep(0.22, 0.06, rLamp);
      float fixtureHalo = smoothstep(0.62, 0.10, rLamp);
      col = mix(col, lightColor * 1.35 + vec3(0.35), fixtureHalo * 0.55);
      col = mix(col, vec3(1.0, 0.97, 0.88) * 1.8, fixtureCore);
    } else if (tHit == ty && ry <= 0.0) {
      // FLOOR: tiled marble/terracotta OR wooden planks
      if (seedB > 0.45) {
        // Checkerboard heritage tiles
        vec2 tUv = hit.xz * 3.0;
        float checker = mod(floor(tUv.x) + floor(tUv.y), 2.0);
        vec3 tileA = vec3(0.58, 0.44, 0.34);
        vec3 tileB = vec3(0.36, 0.26, 0.20);
        col = mix(tileA, tileB, checker);
      } else {
        // Warm teakwood floorboards
        float plank = hash12(vec2(floor(hit.x * 5.5), floor(hit.z * 1.5)));
        float seam = smoothstep(0.0, 0.07, abs(fract(hit.x * 5.5) - 0.5));
        col = mix(vec3(0.28, 0.17, 0.10), vec3(0.46, 0.29, 0.17), plank) * (0.72 + 0.28 * seam);
      }
      float floorAO = mix(0.48, 1.0, 1.0 - smoothstep(0.70, 1.0, abs(hit.x)));
      col *= floorAO * (0.36 + 0.72 * lampFalloff);
    } else {
      // SIDE WALLS
      float sGrain = 0.92 + 0.14 * valueNoise(hit.zy * 6.0 + seedC * 13.0);
      col = wallBase * 0.82 * sGrain;
      float baseboard = smoothstep(-0.84, -0.78, hit.y);
      col = mix(vec3(0.24, 0.15, 0.10), col, baseboard);
      float sAO = mix(0.50, 1.0, (1.0 - smoothstep(0.72, 1.0, abs(hit.y))) * smoothstep(0.0, 0.22, hit.z));
      col *= sAO * (0.45 + 0.85 * lampFalloff);
    }

    // Apply room light temperature & brightness
    vec3 roomColor = col * mix(vec3(0.36, 0.42, 0.56), lightColor * 1.28, clamp(litLevel, 0.0, 1.0));
    roomColor *= (0.35 + 0.95 * litLevel);

    // Mid-depth hanging lantern cord & pendant glow
    float tPendant = min(tz, (depth * 0.52) / rz);
    vec2 pPend = p0 + vec2(rx, ry) * tPendant;
    float cordMask = smoothstep(0.022, 0.008, abs(pPend.x - lampPos.x)) * step(0.42, pPend.y);
    float bulbDist = length((pPend - vec2(lampPos.x, 0.38)) * vec2(1.0, 1.15));
    float bulbMask = smoothstep(0.11, 0.03, bulbDist);
    roomColor = mix(roomColor, vec3(0.16, 0.10, 0.07), cordMask * 0.80);
    roomColor = mix(roomColor, lightColor * 1.9 + vec3(0.35), bulbMask * clamp(litLevel * 1.15, 0.15, 1.0));

    // Mid-depth furniture silhouette (bookshelf / low table / potted plant)
    float tFurn = min(tz, (depth * 0.62) / rz);
    vec2 pFurn = p0 + vec2(rx, ry) * tFurn;
    float furnMask = 0.0;
    if (seedA > 0.25) {
      // Side bookshelf
      float sideSign = seedD > 0.5 ? 1.0 : -1.0;
      float shelf = step(0.48, pFurn.x * sideSign) * step(pFurn.y, 0.25);
      furnMask = max(furnMask, shelf * 0.72);
    }
    if (seedC > 0.22) {
      // Low table / desk silhouette near center-bottom
      float tableTop = step(abs(pFurn.x + (seedB - 0.5) * 0.35), 0.36) * step(-0.56, pFurn.y) * step(pFurn.y, -0.44);
      float tableLegL = step(abs(pFurn.x + (seedB - 0.5) * 0.35 + 0.28), 0.045) * step(pFurn.y, -0.44);
      float tableLegR = step(abs(pFurn.x + (seedB - 0.5) * 0.35 - 0.28), 0.045) * step(pFurn.y, -0.44);
      furnMask = max(furnMask, max(tableTop, max(tableLegL, tableLegR)) * 0.78);
    }
    roomColor = mix(roomColor, vec3(0.11, 0.07, 0.05), furnMask * 0.82);

    // Foreground window dressing (draped curtains or jharokha lattice/blinds)
    float tDress = min(tz, 0.05 / rz);
    vec2 pDress = p0 + vec2(rx, ry) * tDress;
    if (seedD < 0.42) {
      // Sheer side curtains swaying slightly
      float wave = 0.04 * sin(pDress.y * 5.0 + seedA * 6.0);
      float curtainEdge = 0.66 + wave + 0.08 * pDress.y;
      float cMask = smoothstep(curtainEdge, curtainEdge + 0.10, abs(pDress.x));
      float fold = 0.78 + 0.22 * sin(pDress.x * 38.0);
      vec3 curtainCol = mix(wallBase * 0.55, lightColor * 0.65, 0.35) * fold;
      roomColor = mix(roomColor, curtainCol, cMask * 0.58);
    } else if (seedD > 0.74) {
      // Horizontal wood blind slats on upper window
      float slat = smoothstep(0.60, 0.82, sin(pDress.y * 42.0));
      float upper = smoothstep(0.05, 0.25, pDress.y);
      roomColor = mix(roomColor, vec3(0.16, 0.10, 0.07), slat * upper * 0.48);
    } else {
      // Subtle carved jharokha mullion lattice
      float vBar = smoothstep(0.036, 0.012, abs(pDress.x));
      float hBar = smoothstep(0.036, 0.012, abs(pDress.y + 0.08));
      roomColor = mix(roomColor, vec3(0.18, 0.11, 0.07), max(vBar, hBar) * 0.52);
    }

    // Crisp dark perimeter frame AO so the pane nests inside the architecture
    float frameEdge = max(
      smoothstep(0.86, 1.0, abs(p0.x)),
      smoothstep(0.86, 1.0, abs(p0.y))
    );
    roomColor = mix(roomColor, vec3(0.10, 0.07, 0.05), frameEdge * 0.72);

    // Subtle exterior Fresnel sky reflection so glass reads as glass at oblique angles
    vec3 viewToCam = -V;
    float ndotv = clamp(dot(N, viewToCam), 0.0, 1.0);
    float fresnel = pow(max(1.0 - ndotv, 0.0001), 3.0);
    vec3 reflDir = reflect(V, N);
    float skyGrad = clamp(reflDir.y * 0.5 + 0.5, 0.0001, 1.0);
    vec3 skyRefl = mix(uSkyHorizon, uSkyTop, pow(skyGrad, 0.75));
    vec3 finalColor = mix(roomColor, skyRefl, fresnel * 0.42);

    gl_FragColor = vec4(clamp(finalColor, 0.0, 1.45), 1.0);
  }
`;

/**
 * Creates a lightweight shared GLSL Parallax Interior Mapping ShaderMaterial.
 * Casts a camera ray into a virtual 3D furnished room behind each flat window quad.
 */
export function createInteriorWindowMaterial({ seedOffset = 0 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSeedOffset: { value: seedOffset },
      uRoomDepth: { value: 1.35 },
      uSkyTop: { value: new THREE.Color(0x2e7de0) },
      uSkyHorizon: { value: new THREE.Color(0xffdfa8) },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    side: THREE.DoubleSide,
    toneMapped: true,
  });
}

function hasSkippedAncestor(obj) {
  let cur = obj;
  while (cur) {
    if (cur.name && SKIP_NAME_RE.test(cur.name)) return true;
    cur = cur.parent;
  }
  return false;
}

function isFlatWindowGeometry(mesh) {
  const geom = mesh.geometry;
  if (!geom || !geom.attributes || !geom.attributes.uv) return false;
  if (SKIP_GEOM_TYPES.has(geom.type)) return false;

  if (!geom.boundingBox) {
    geom.computeBoundingBox();
  }
  const bb = geom.boundingBox;
  if (!bb) return false;

  const size = new THREE.Vector3();
  bb.getSize(size);
  const scale = mesh.scale;
  const sx = Math.abs(size.x * scale.x);
  const sy = Math.abs(size.y * scale.y);
  const sz = Math.abs(size.z * scale.z);
  const minDim = Math.min(sx, sy, sz);
  const maxDim = Math.max(sx, sy, sz);

  if (maxDim < 0.25) return false; // skip tiny bulbs, jewels, trim pieces
  if (minDim > 0.65) return false; // skip whole building blocks
  if (maxDim > 0.001 && minDim / maxDim > 0.42) return false; // must read as a flat pane

  return true;
}

function isWarmWindowMaterial(mat) {
  if (!mat) return false;
  // Never replace toon building facades, lotus flowers, or characters
  if (mat.isMeshToonMaterial || mat.isShaderMaterial || mat.isSpriteMaterial || mat.isPointsMaterial) {
    return false;
  }
  if (mat.blending === THREE.AdditiveBlending) return false;
  if (mat.transparent && mat.opacity < 0.72) return false;
  if (mat.name && SKIP_NAME_RE.test(mat.name)) return false;

  const intensity = mat.emissiveIntensity;
  const emissive = mat.emissive;
  if (typeof intensity !== 'number' || intensity < 0.4 || !emissive) return false;

  // Warm yellow/amber range in linear space (e.g. glassGlow 0xffb84d, warmGlassMat 0xff9b3a)
  const r = emissive.r;
  const g = emissive.g;
  const b = emissive.b;
  const isWarm = r > 0.60 && g > 0.22 && b < 0.72 && r >= g && g >= b * 0.85;
  return isWarm;
}

/**
 * Traverses `scene` once and replaces flat glowing window pane materials with a
 * single shared GLSL parallax interior mapping ShaderMaterial.
 * Strictly skips lamps, lanterns, flames, headlights/taillights, diyas, lotuses,
 * particles, clock dials, whole-building facade walls, and characters.
 */
export function applyInteriorMapping(scene) {
  const material = createInteriorWindowMaterial({ seedOffset: 0 });
  let replacedCount = 0;

  if (!scene || typeof scene.traverse !== 'function') {
    return {
      material,
      update() {},
      replacedCount,
    };
  }

  scene.traverse((obj) => {
    if (!obj || !obj.isMesh || obj.isPoints || obj.isLine || obj.isSprite) return;
    if (hasSkippedAncestor(obj)) return;
    if (!isFlatWindowGeometry(obj)) return;

    const mat = obj.material;
    if (!mat || Array.isArray(mat)) return;

    const namedWindow = Boolean(obj.name && WINDOW_NAME_RE.test(obj.name));
    const skipMat =
      mat.isMeshToonMaterial ||
      mat.isShaderMaterial ||
      (mat.transparent && mat.opacity < 0.72) ||
      mat.blending === THREE.AdditiveBlending ||
      Boolean(mat.name && SKIP_NAME_RE.test(mat.name));

    if (skipMat) return;

    if (isWarmWindowMaterial(mat) || (namedWindow && mat.isMeshStandardMaterial)) {
      obj.material = material;
      replacedCount += 1;
    }
  });

  return {
    material,
    update(elapsed = 0) {
      material.uniforms.uTime.value = elapsed;
    },
    replacedCount,
  };
}
