import {findCourt} from './teaCourt.js';
import {openCafes} from './marketDetails.js';
import {breakableBatch,propBounds} from './breakableBatch.js';
import { finishEnvironment } from './surfaces.js';
import * as THREE from 'three';
import { bake, batchDistricts } from './cityBatches.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import {
  createCarvedSandstoneTexture,
  createEmissiveWindowTexture,
  createRoadTexture,
  createIntersectionTexture,
  createSandstonePavingTexture,
  createTerrainGroundTexture,
  createGrassTuftTexture,
  createNormalMapFromTexture,
  createRoughnessNoiseMap,
} from './textures.js';
import { buildNeighborhoods } from './neighborhoods.js';
import { plantFlowers } from './flowers.js';
import { plantGroves } from './groves.js';
import { decorateRajpath } from './festival.js';
import { createBuildingFactory } from './buildings.js';
import { createWorldParticleSystem } from './particles.js';
import { buildKedarnathTemple } from './kedarnath.js';
import { site, siteBounds } from './tajSite.js';
import { buildTajMahal } from './tajMahal.js';
import { buildCityDistricts } from './districts.js';
import { buildDetailedDistrictBuildings } from './architecture.js';
import {
  createTataNexonEV,
  createTataNano,
  createIndianRickshaw,
  createClassicBike,
  createIndianCityBus,
  createIndianScooter,
  createMiniTruck,
} from './vehicles.js';
import { buildIndianLotusPond } from './lotusPond.js';
import { cityTraffic } from './cityLife.js';
import { createIndianNPCs } from './npcs.js';
import { attachIndianRider } from './riders.js';
import { buildPlayingParks } from './parks.js';
import { buildWorldDetailing } from './detailing.js';
import { applyInteriorMapping } from './interiors.js';
import { buildHimalayanMountains } from './mountains.js';
import { buildAnimeAtmosphere } from './animeVibe.js';
import { createDetailedCarByType } from './vehicles_cars.js';
import { createDetailedTwoWheeler } from './vehicles_scooters.js';
import { createDetailedBus, createDetailedTruck } from './vehicles_heavy.js';
import { buildStreetVendors } from './vendors.js';
import { buildAncientRuins } from './ruins.js';

/**
 * Helper to drop exported Blender .glb/.gltf models directly into the 3D city.
 */
export function loadBlenderAsset(scene, url, { position = [0, 0, 0], rotation = [0, 0, 0], scale = 1 } = {}) {
  const loader = new GLTFLoader();
  return new Promise((resolve, reject) => {
    loader.load(
      url,
      (gltf) => {
        const model = gltf.scene;
        model.position.set(...position);
        model.rotation.set(...rotation);
        if (typeof scale === 'number') model.scale.setScalar(scale);
        else model.scale.set(...scale);
        model.traverse((child) => {
          if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });
        finishEnvironment(model);
        scene.add(model);
        resolve(model);
      },
      undefined,
      reject
    );
  });
}

// Deterministic pseudo-random helper so vegetation & rocks place consistently
function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Smooth 2D value noise + 4-octave FBM for genuine non-repeating procedural terrain relief
function hash2D(ix, iz) {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise2D(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2D(ix, iz);
  const b = hash2D(ix + 1, iz);
  const c = hash2D(ix, iz + 1);
  const d = hash2D(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm2D(x, z) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1.0;
  for (let i = 0; i < 4; i++) {
    sum += valueNoise2D(x * freq, z * freq) * amp;
    freq *= 2.04;
    amp *= 0.5;
  }
  return sum;
}

/**
 * Continuous sculpted terrain height function (520m x 520m world).
 * Flat inside the ~244m x 262m city valley so roads/houses/plazas sit flush;
 * smoothly rises into procedural FBM Deccan hills & temple mountain ridges around the perimeter.
 */
export function getTerrainHeight(x, z) {
  // Distance outside the expanded 600m-long flat society valley (x in [-278, +278], z in [-72, +520])
  const extension=158*(1-THREE.MathUtils.smoothstep(Math.abs(z-site.z),86,173));
  const dx = Math.max(0, Math.abs(x) - 278 - (x>0?extension:0));
  const dzNorth = Math.max(0, -72 - z);
  const dzSouth = Math.max(0, z - 520);
  const dz = Math.max(dzNorth, dzSouth);
  const edgeDist = Math.hypot(dx, dz);

  if (edgeDist <= 0.001) return 0;

  const smooth = THREE.MathUtils.smoothstep(edgeDist, 0, 72);
  // Multi-octave procedural FBM noise + ridged erosion for organic non-repeating Deccan hills
  const nMacro = (fbm2D(x * 0.018 + 3.1, z * 0.018 - 1.7) - 0.35) * 28.0;
  const nRidge = (1.0 - Math.abs(valueNoise2D(x * 0.045 - 4.2, z * 0.045 + 2.3) * 2.0 - 1.0)) * 10.5;
  const nDetail = (valueNoise2D(x * 0.12, z * 0.12) - 0.5) * 3.2;
  const ridge = Math.max(0, edgeDist * 0.24 + nMacro + nRidge + nDetail + 3.5);

  // Extra dramatic mountain rise directly behind the Ajanta-Ellora rock-cut temple
  const northBoost = dzNorth > 0 ? THREE.MathUtils.smoothstep(dzNorth, 0, 48) * 26 : 0;
  return smooth * ridge + northBoost;
}

export function buildIndianTempleWorld(scene, renderer = null) {
  const rand = mulberry32(20261224);
  const colliders = []; // { minX, maxX, minZ, maxZ }
  const animatedFlames = [];
  const floatingDiyas = [];
  const streetLights = [];
  const templeUplights = [];
  const skyTime = { value: 0 };

  function addCollider(cx, cz, w, d, maxY = 999, walkableRoof = false) {
    const col = {
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
      maxY,
    };
    colliders.push(col);
    if (walkableRoof && maxY > 0 && maxY < 80) {
      // Loaded models refine these bounds after the initial placeholder is created.
      walkablePlatforms.push({
        collider:col,
        get minX() { return col.minX - 0.15; },
        get maxX() { return col.maxX + 0.15; },
        get minZ() { return col.minZ - 0.15; },
        get maxZ() { return col.maxZ + 0.15; },
        get y() { return col.maxY; },
      });
    }
    return col;
  }

  // Shared PBR + Anime Material Builders:
  // - makePBR: True PBR MeshStandardMaterial with procedural tangent-space Normal Maps, Roughness Noise,
  //   World-Space Procedural 3D FBM Noise, Ground-Contact Ambient Occlusion, and Fresnel Rim Light!
  const sharedStoneRough = createRoughnessNoiseMap(0.93, 0.12, 2, 2);
  const sharedRoadRough = createRoughnessNoiseMap(0.84, 0.11, 1, 18);
  const sharedSunDirUniform = { value: new THREE.Vector3(72, 68, 56).normalize() };
  const sharedRimColorUniform = { value: new THREE.Color(0xfff1cc) };
  const sharedGiSkyUniform = { value: new THREE.Color(0x9edbff) };
  const sharedGiGroundUniform = { value: new THREE.Color(0xd99660) };

  // World-Space Procedural 3D FBM Noise + Ambient Occlusion + Fresnel Rim Light Shader Injection
  function injectProceduralNoise(mat, { strength = 0.14, scale = 0.55, grainStrength = 0.07, aoStrength = 0.22, rimStrength = 0.26 } = {}) {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uRimColor = sharedRimColorUniform;
      shader.uniforms.uSunDir = sharedSunDirUniform;
      shader.uniforms.uGiSky = sharedGiSkyUniform;
      shader.uniforms.uGiGround = sharedGiGroundUniform;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vProcWorldPos;
          varying vec3 vProcWorldNormal;`
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
          vProcWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
          vProcWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform vec3 uRimColor;
          uniform vec3 uSunDir;
          uniform vec3 uGiSky;
          uniform vec3 uGiGround;
          varying vec3 vProcWorldPos;
          varying vec3 vProcWorldNormal;
          float procHash3(vec3 p) {
            p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
            p *= 17.0;
            return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
          }
          float procNoise3(vec3 x) {
            vec3 i = floor(x);
            vec3 f = fract(x);
            f = f * f * (3.0 - 2.0 * f);
            return mix(
              mix(mix(procHash3(i + vec3(0,0,0)), procHash3(i + vec3(1,0,0)), f.x),
                  mix(procHash3(i + vec3(0,1,0)), procHash3(i + vec3(1,1,0)), f.x), f.y),
              mix(mix(procHash3(i + vec3(0,0,1)), procHash3(i + vec3(1,0,1)), f.x),
                  mix(procHash3(i + vec3(0,1,1)), procHash3(i + vec3(1,1,1)), f.x), f.y),
              f.z
            );
          }
          float procFbm3(vec3 p) {
            // Fast 1-octave 3D noise + cheap harmonic detail (3x faster GPU shader with rich stone grain!)
            float n1 = procNoise3(p);
            float n2 = 0.5 + 0.5 * sin(p.x * 4.7 + p.z * 3.9) * cos(p.y * 4.3 - p.x * 2.1);
            return mix(n1, n2, 0.25);
          }`
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float nMacro = procFbm3(vProcWorldPos * ${scale.toFixed(3)});
          float nMicro = procNoise3(vProcWorldPos * ${(scale * 5.2).toFixed(3)});
          float noiseShade = 1.0 + (nMacro - 0.5) * ${(strength * 2.0).toFixed(3)} + (nMicro - 0.5) * ${(grainStrength * 2.0).toFixed(3)};
          // Ground-contact & crevice Ambient Occlusion (darkens base plinths & recessed stone seams)
          float groundAO = mix(${(1.0 - aoStrength).toFixed(3)}, 1.0, smoothstep(0.05, 0.95, vProcWorldPos.y));
          float cavityAO = mix(${(1.0 - aoStrength * 0.55).toFixed(3)}, 1.0, smoothstep(0.22, 0.65, nMacro));
          diffuseColor.rgb *= noiseShade * groundAO * cavityAO;`
        )
        .replace(
          '#include <opaque_fragment>',
          `// Real-Time Indirect Global Illumination (hemispherical sky-fill + warm sandstone ground bounce!)
          vec3 rimV = normalize(cameraPosition - vProcWorldPos + vec3(1e-5));
          vec3 rimN = normalize(vProcWorldNormal + vec3(0.0, 1e-5, 0.0));
          float giHemi = clamp(rimN.y * 0.5 + 0.5, 0.0, 1.0);
          float bounceUnder = clamp(-rimN.y * 0.85 + 0.25, 0.0, 1.0);
          vec3 giBounce = mix(uGiGround, uGiSky, giHemi) * 0.035 + uGiGround * bounceUnder * 0.04;
          outgoingLight += giBounce * diffuseColor.rgb;
          // View-dependent Fresnel Rim Light along sunlit architectural silhouettes (NaN-safe clamped pow!)
          float fresnel = pow(clamp(1.0 - max(dot(rimN, rimV), 0.0), 0.0, 1.0), 3.4);
          float sunMask = smoothstep(-0.25, 0.65, dot(rimN, normalize(uSunDir)) + 0.35);
          outgoingLight += 0.28 * uRimColor * fresnel * sunMask * ${rimStrength.toFixed(3)};
          #include <opaque_fragment>`
        );
    };
    mat.customProgramCacheKey = () => `procNoiseRimAO_${strength}_${scale}_${grainStrength}_${aoStrength}_${rimStrength}`;
    return mat;
  }

  // View-dependent Backlit Subsurface Scattering (SSS) + Fresnel Rim Light for foliage & grass
  function injectFoliageSSS(mat, { sssColor = 0xa8ff5e, sssStrength = 0.42, rimStrength = 0.22 } = {}) {
    const prevCompile = mat.onBeforeCompile;
    const sssVec = new THREE.Color(sssColor);
    mat.onBeforeCompile = (shader) => {
      if (prevCompile) prevCompile(shader);
      shader.uniforms.uSunDir = sharedSunDirUniform;
      shader.uniforms.uRimColor = sharedRimColorUniform;
      shader.uniforms.uSssColor = { value: sssVec };
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vSssWorldPos;
          varying vec3 vSssWorldNormal;`
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
          vSssWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
          vSssWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform vec3 uSunDir;
          uniform vec3 uRimColor;
          uniform vec3 uSssColor;
          varying vec3 vSssWorldPos;
          varying vec3 vSssWorldNormal;`
        )
        .replace(
          '#include <opaque_fragment>',
          `vec3 sssV = normalize(cameraPosition - vSssWorldPos + vec3(1e-5));
          vec3 sssL = normalize(uSunDir);
          vec3 sssN = normalize(vSssWorldNormal + vec3(0.0, 1e-5, 0.0));
          // Translucency when sunlight passes through leaves/grass toward the camera (NaN-safe!)
          float backLight = pow(clamp(dot(sssV, -sssL + sssN * 0.35), 0.0, 1.0), 2.8);
          float wrapLight = max(0.0, (dot(sssN, sssL) + 0.5) / 1.5);
          float sssFresnel = pow(clamp(1.0 - abs(dot(sssN, sssV)), 0.0, 1.0), 3.0);
          outgoingLight += 0.65 * uSssColor * (backLight * ${sssStrength.toFixed(3)} + wrapLight * ${(sssStrength * 0.22).toFixed(3)});
          outgoingLight += 0.35 * uRimColor * sssFresnel * ${rimStrength.toFixed(3)};
          #include <opaque_fragment>`
        );
    };
    mat.customProgramCacheKey = () => `foliageSSS_${sssColor}_${sssStrength}_${rimStrength}`;
    return mat;
  }

  const makePBR = ({ map = null, normalScale = 1.25, roughness = 0.94, metalness = 0, roughnessMap = sharedStoneRough, proceduralNoise = true, ...rest }) => {
    const opts = { roughness, metalness, ...rest };
    if (map) {
      opts.map = map;
      opts.normalMap = createNormalMapFromTexture(map, 2.4, 0.09);
      opts.normalScale = new THREE.Vector2(normalScale, normalScale);
    }
    if (roughnessMap) opts.roughnessMap = roughnessMap;
    // The environment pass adds metric grain to untextured stone.
    const mat = new THREE.MeshStandardMaterial(opts);
    if (proceduralNoise) {
      injectProceduralNoise(mat, { strength: 0.12, scale: 0.48, grainStrength: 0.06, aoStrength: 0.20, rimStrength: 0.22 });
    }
    return mat;
  };

  // Shared vibrant PBR carved stone & architectural materials
  const templeStoneTex = createCarvedSandstoneTexture({
    base: '#dfa26c',
    dark: '#794127',
    highlight: '#fce0b6',
    repeatX: 2,
    repeatY: 2,
    frieze: true,
  });
  const basaltTex = createCarvedSandstoneTexture({
    base: '#75666e',
    dark: '#3e3440',
    highlight: '#a696a0',
    repeatX: 3,
    repeatY: 2,
    frieze: false,
  });

  const templeStoneMat = makePBR({ map: templeStoneTex, normalScale: 1.45, roughness: 0.98, metalness: 0 });
  const darkCarvedStoneMat = makePBR({ map: basaltTex, normalScale: 1.5, roughness: 0.98, metalness: 0 });

  // True PBR Noise-Displaced Mossy Rock Material (normalMap + roughnessMap + world-space procedural noise + moss!)
  const rockAlbedoTex = createCarvedSandstoneTexture({
    base: '#7a7074',
    dark: '#3c3439',
    highlight: '#a69ba0',
    repeatX: 2,
    repeatY: 2,
    frieze: false,
  });
  const mossyRockMat = new THREE.MeshStandardMaterial({
    color: 0x857b80,
    map: rockAlbedoTex,
    normalMap: createNormalMapFromTexture(rockAlbedoTex, 3.2, 0.14),
    normalScale: new THREE.Vector2(1.85, 1.85),
    roughnessMap: sharedStoneRough,
    roughness: 0.90,
    metalness: 0.04,
  });
  mossyRockMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vMossWorldNormal;
         varying vec3 vMossWorldPos;`
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
         vMossWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         vMossWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vMossWorldNormal;
         varying vec3 vMossWorldPos;
         float rHash(vec3 p) {
           p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
           p *= 17.0;
           return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
         }
         float rNoise(vec3 x) {
           vec3 i = floor(x);
           vec3 f = fract(x);
           f = f * f * (3.0 - 2.0 * f);
           return mix(
             mix(mix(rHash(i), rHash(i + vec3(1,0,0)), f.x), mix(rHash(i + vec3(0,1,0)), rHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(rHash(i + vec3(0,0,1)), rHash(i + vec3(1,0,1)), f.x), mix(rHash(i + vec3(0,1,1)), rHash(i + vec3(1,1,1)), f.x), f.y),
             f.z
           );
         }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         float nMacro = rNoise(vMossWorldPos * 0.28);
         float nMicro = rNoise(vMossWorldPos * 1.65);
         float strata = sin(vMossWorldPos.y * 1.9 + nMacro * 3.2) * 0.08;
         diffuseColor.rgb *= (0.86 + nMacro * 0.24 + (nMicro - 0.5) * 0.14 + strata);
         float mossMask = smoothstep(0.42, 0.78, vMossWorldNormal.y + (nMacro - 0.45) * 0.38);
         vec3 mossColor = vec3(0.22, 0.48, 0.22);
         diffuseColor.rgb = mix(diffuseColor.rgb, mossColor, mossMask * 0.82);`
      );
  };
  mossyRockMat.customProgramCacheKey = () => 'pbrMossyRockFbm_v1';

  // Helper to displace any BufferGeometry organically with 3D FBM noise (eliminates sharp blocks!)
  function displaceRockGeometry(geo, amp = 0.38, freq = 0.72, seed = 0) {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const n1 = Math.sin(vx * freq + seed) * Math.cos(vy * freq * 0.85 - seed * 0.7) * Math.sin(vz * freq * 1.1 + seed * 0.4);
      const n2 = Math.sin(vx * freq * 2.1 - vz * freq * 1.9 + seed) * 0.45;
      const n3 = Math.cos(vy * freq * 3.0 + vx * freq * 2.4 - seed) * 0.25;
      const disp = (n1 + n2 + n3) * amp;
      const len = Math.max(1e-4, Math.hypot(vx, vy, vz));
      pos.setXYZ(i, vx + (vx / len) * disp, vy + (vy / len) * disp * 0.75, vz + (vz / len) * disp);
    }
    geo.computeVertexNormals();
    return geo;
  }
  const warmSandstoneMat = makePBR({ color: 0xe6ad74, roughness: 0.98, metalness: 0 });
  const redSandstoneMat = makePBR({ color: 0xc95f42, roughness: 0.98, metalness: 0 });
  const creamStoneMat = makePBR({ color: 0xf2dfc2, roughness: 0.98, metalness: 0 });
  const goldMat = new THREE.MeshStandardMaterial({ name:'goldMat',
    color: 0xffd66b,
    roughness: 0.24,
    metalness: 0.88,
    emissive: 0x8f5610,
    emissiveIntensity: 0.025,
  });
  const brassMat = new THREE.MeshStandardMaterial({ name:'brassMat', color: 0xe6ac48, roughness: 0.28, roughnessMap:sharedStoneRough, metalness: 0.96 });
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0xffdf80,
    emissive: 0xff9828,
    emissiveIntensity: 2.1,
    roughness: 0.25,
  });
  const { map: winMap, emissiveMap: winEmissiveMap } = createEmissiveWindowTexture();
  const warmGlassMat = new THREE.MeshStandardMaterial({ name:'warmGlassMat',
    map: winMap,
    emissiveMap: winEmissiveMap,
    emissive: new THREE.Color(0xff9b3a),
    emissiveIntensity: 1.05,
    roughness: 0.16,
    metalness: 0.24,
  });
  const modernGlassMat = new THREE.MeshPhysicalMaterial({ name:'modernGlassMat',
    color: 0x365d70,
    clearcoat: 1, clearcoatRoughness: 0.09,
    emissiveMap: winEmissiveMap,
    emissive: new THREE.Color(0xffb45c),
    emissiveIntensity: 0.32,
    roughness: 0.16,
    metalness: 0,
  });

  // =========================================================================
  // 1. ANIME GRADIENT SKY DOME + BILLOWING GHIBLI CLOUDS
  // =========================================================================
  const skyUniforms = {
    topColor: { value: new THREE.Color(0x2e7de0) },
    midColor: { value: new THREE.Color(0x83c8f8) },
    horizonColor: { value: new THREE.Color(0xffe7c2) },
    sunDir: { value: new THREE.Vector3(0.5, 0.45, 0.35).normalize() },
    sunColor: { value: new THREE.Color(0xfff5d6) },
    starOpacity: { value: 0.0 },
    eclipse:{value:0}, cosmosTime:{value:0},
    storm:{value:0}, stormHdr:{value:null}, hasStormHdr:{value:0},
    portrait:{value:null},presence:{value:0},magnify:{value:0},
    cloudColor: { value: new THREE.Color() },
    skyTime,
  };

  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 sunDir;
      uniform vec3 sunColor;
      uniform float starOpacity, eclipse, cosmosTime, storm, hasStormHdr, presence, magnify;
      uniform sampler2D portrait, stormHdr;
      uniform float skyTime;
      uniform vec3 cloudColor;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      float vapor(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f*f*(3.0-2.0*f);
        return mix(mix(hash(i), hash(i+vec2(1.,0.)), f.x),
                   mix(hash(i+vec2(0.,1.)), hash(i+1.), f.x), f.y);
      }

      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.28, h));
        col = mix(col, topColor, smoothstep(0.22, 0.85, h));

        // Crisp anime sun / moon disc + soft halo
        float sunAmt = max(dot(d, normalize(sunDir)), 0.0);
        col += sunColor * pow(sunAmt, 16.0) * 0.38;
        col += sunColor * smoothstep(0.9965, 0.9985, sunAmt) * 1.1;

        // Two-tone cloud banks with a sunlit scalloped edge, projected onto the sky.
        float cover = 0.;
        if (h > 0.02) {
          vec2 p = d.xz / (h + 0.18) * 1.65 + vec2(skyTime * 0.013, 0.);
          float n = vapor(p) * 0.58 + vapor(p*2.7) * 0.26
                  + vapor(p*6.3) * 0.11 + vapor(p*15.) * 0.05;
          cover = smoothstep(0.53,0.55,n) * smoothstep(0.02,0.16,h);
          vec3 shade = mix(midColor, cloudColor, 0.52);
          float light = smoothstep(0.59,0.62,n + h*0.09);
          vec3 bank = mix(shade, cloudColor * 1.45, light);
          bank += cloudColor * 0.6 * (1.0-smoothstep(0.54,0.565,n));
          col = mix(col, bank, cover * 0.94);
        }
        // Subtle anime stars in upper sky at twilight/night
        if (starOpacity > 0.01 && h > 0.08) {
          vec2 uv = floor(d.xz / (d.y + 0.15) * 95.0);
          float s = hash(uv);
          if (s > 0.992 && cover < 0.5) {
            col += vec3(1.0, 0.96, 0.88) * starOpacity * smoothstep(0.08, 0.35, h);
          }
        }
        if(eclipse>0.0 || storm>0.0){
          vec2 q=d.xz/(h+.22);
          float t=cosmosTime*.026;
          float n=vapor(q*3.+t)*.57+vapor(q*7.-t)*.27+vapor(q*22.+t)*.16;
          float band=exp(-abs(q.y+.38*q.x-.33+n*.6-.34)*4.);
          vec3 space=mix(vec3(.094,.043,.18),vec3(.002,.003,.025),smoothstep(.0,.44,h));
          space+=band*pow(n,3.)*mix(vec3(.16,.6,1.),vec3(.75,.11,1.),vapor(q*5.));
          vec2 cell=q*76.;
          float seed=hash(floor(cell));
          float stars=step(.86,seed)*(1.-smoothstep(.0,.06+.11*pow(seed,28.),length(fract(cell)-.5)));
          space+=stars*(.7+.3*sin(seed*122.+cosmosTime*2.))*smoothstep(.06,.35,h)*(1.0-storm*0.92);
          if(presence>0. && d.x<-.01){
            // Face west across the city, away from the monument.
            vec2 plane=vec2(-d.z, .81*d.y+.586*d.x)/max(.01,-.81*d.x+.586*d.y);
            vec2 uv=vec2(.5,.505)+plane*mix(.48,.34,magnify);
            if(all(greaterThan(uv,vec2(0.)))&&all(lessThan(uv,vec2(1.)))){
              vec4 god=texture2D(portrait,uv);
              float fade=smoothstep(.38,.505,uv.y)*presence*(1.-smoothstep(.95,1.,uv.y));
              space=mix(space,god.rgb,fade*god.a*.96);
              space+=vec3(.033,.115,.28)*fade*(1.-god.a)*exp(-length(uv-vec2(.5,.69))*8.);
            }
          }

          // Pitch-Black Poly Haven HDR Supercell Tempest after Time Fabric Tear!
          float cloud=vapor(q*2.2+vec2(t*2.6,-t*1.4)+n*.95);
          float detailCloud=vapor(q*6.5-vec2(t*3.8,t*2.1));
          float anvil=smoothstep(.24,.82,cloud*.72+detailCloud*.28);

          // Sample real Poly Haven storm sky HDR equirectangular cloudscape
          vec3 hdrBase=vec3(0.005,0.006,0.011);
          if(hasStormHdr>0.5){
            vec2 hdrUv=vec2(atan(d.z,d.x)*0.15915494+0.5+cosmosTime*0.0035, asin(clamp(d.y,-1.0,1.0))*0.31830988+0.5);
            vec3 hdrSample=texture2D(stormHdr,vec2(fract(hdrUv.x),clamp(hdrUv.y,0.01,0.99))).rgb;
            float hdrLum=dot(hdrSample,vec3(0.2126,0.7152,0.0722));
            // Crush bright sky exposure into pitch-black obsidian & dark charcoal storm clouds!
            float stormStructure=clamp(pow(hdrLum/(hdrLum+0.65),1.55),0.0,1.0);
            hdrBase=mix(vec3(0.0015,0.0018,0.0035),vec3(0.024,0.028,0.044),stormStructure);
          }

          // Multi-cell thunderhead sheet lightning + jagged fork lightning veins
          float boltA=pow(max(0.,sin(cosmosTime*1.93)*cos(cosmosTime*.71)),16.);
          float boltB=pow(max(0.,cos(cosmosTime*2.87+1.9)*sin(cosmosTime*1.13+.4)),22.);
          float bolt=clamp(boltA+boltB*1.25,0.,1.4);
          float ridge=1.0-abs(vapor(q*5.2+vec2(floor(cosmosTime*2.5)*1.7,n*2.2))*2.0-1.0);
          float fork=pow(clamp(ridge,0.,1.),18.0)*bolt*smoothstep(0.06,0.55,h);

          vec3 badStorm=hdrBase*mix(0.45,1.35,anvil);
          // Deep pitch-black void zenith with subtle ominous crimson-violet rift horizon bruise
          badStorm=mix(badStorm+vec3(0.018,0.004,0.016)*(1.0-smoothstep(0.0,0.22,h)), badStorm*0.42, smoothstep(0.25,0.92,h));
          // Internal cloud sheet-lightning illumination & razor-bright electric fork bolts
          badStorm+=vec3(0.16,0.22,0.44)*bolt*smoothstep(0.32,0.78,anvil)*(1.0-smoothstep(0.65,0.98,h));
          badStorm+=vec3(0.75,0.86,1.35)*fork;

          vec3 preTearSpace=mix(badStorm,space,presence);
          vec3 finalDarkSky=mix(preTearSpace,badStorm,storm);
          col=mix(col,finalDarkSky,max(eclipse,storm));
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(430, 32, 20), skyMat);
  scene.add(skyDome);

  // =========================================================================
  // 2. CONTINUOUS SCULPTED 960m x 960m TERRAIN (600m x 560m FLAT SOCIETY VALLEY!)
  // =========================================================================
  const terrainSize = 960;
  const terrainSegs = 160;
  const terrainGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, terrainSegs, terrainSegs);
  terrainGeo.rotateX(-Math.PI / 2);
  terrainGeo.translate(0, 0, 210);

  const posAttr = terrainGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const cMeadow = new THREE.Color(0x69b555);
  const cSunGrass = new THREE.Color(0x8bc957);
  const cEarth = new THREE.Color(0xcfa170);
  const cHill = new THREE.Color(0x4c8c58);
  const cRock = new THREE.Color(0x6d616b);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const h = getTerrainHeight(vx, vz);
    posAttr.setY(i, h - 0.04);

    // Blend vertex colors smoothly by proximity to roads/plazas and elevation
    const nearMainRoad = Math.abs(vx) < 16 && vz > -55 && vz < 196;
    const nearCross1 = Math.abs(vz - 22) < 12 && Math.abs(vx) < 130;
    const nearCross2 = Math.abs(vz - 100) < 12 && Math.abs(vx) < 130;
    const nearCross3 = Math.abs(vz - 168) < 12 && Math.abs(vx) < 120;
    const nearPlaza = Math.abs(vx) < 40 && vz > -68 && vz < -12;

    if (h > 14) {
      tmpColor.copy(cHill).lerp(cRock, THREE.MathUtils.clamp((h - 14) / 20, 0, 1));
    } else if (h > 2.0) {
      tmpColor.copy(cMeadow).lerp(cHill, THREE.MathUtils.clamp((h - 2) / 12, 0, 1));
    } else if (nearMainRoad || nearCross1 || nearCross2 || nearCross3 || nearPlaza) {
      tmpColor.copy(cEarth).lerp(cMeadow, 0.38);
    } else {
      const patch = 0.5 + 0.5 * Math.sin(vx * 0.07) * Math.cos(vz * 0.07);
      tmpColor.copy(cMeadow).lerp(cSunGrass, patch * 0.65);
    }

    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = injectProceduralNoise(
    makePBR({
      map: createTerrainGroundTexture(48),
      vertexColors: true,
      normalScale: 1.15,
      roughness: 0.88,
      metalness: 0.02,
      proceduralNoise: false,
    }),
    { strength: 0.15, scale: 0.14, grainStrength: 0.07, aoStrength: 0.06, rimStrength: 0.08 }
  );
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  scene.add(terrainMesh);

  // =========================================================================
  // 3. EXPANSIVE 240m BOULEVARD, TWO CROSS AVENUES, INTERSECTIONS & PLAZAS (PBR)
  // =========================================================================
  const roadMainMat = makePBR({ map: createRoadTexture(26), normalScale: 0.34, roughness: 0.96, metalness: 0, roughnessMap: sharedRoadRough });
  const roadCrossMat = makePBR({ map: createRoadTexture(18), normalScale: 0.34, roughness: 0.96, metalness: 0, roughnessMap: sharedRoadRough });
  const intersectionMat = makePBR({ map: createIntersectionTexture(), normalScale: 0.34, roughness: 0.96, metalness: 0, roughnessMap: sharedRoadRough });

  // Main North-South Rajpath Boulevard: z = -15 to z = +220 (235m straight avenue!)
  const mainRoad = new THREE.Mesh(new THREE.PlaneGeometry(14, 236), roadMainMat);
  mainRoad.rotation.x = -Math.PI / 2;
  mainRoad.position.set(0, 0.02, 102);
  mainRoad.receiveShadow = true;
  scene.add(mainRoad);

  // Three full East-West Cross Avenues (Market Avenue z=22, Garden Ring z=100, Southern Heritage Ring z=168)
  for (const cz of [22, 100, 168]) {
    const roadLen = 324;
    const cross = new THREE.Mesh(new THREE.PlaneGeometry(12, roadLen), roadCrossMat);
    cross.rotation.x = -Math.PI / 2;
    cross.rotation.z = Math.PI / 2;
    cross.position.set(0, 0.015, cz);
    cross.receiveShadow = true;
    scene.add(cross);

    // Clean intersection asphalt patch so centerlines don't overlap
    const junction = new THREE.Mesh(new THREE.PlaneGeometry(14.4, 12.4), intersectionMat);
    junction.rotation.x = -Math.PI / 2;
    junction.position.set(0, 0.03, cz);
    junction.receiveShadow = true;
    scene.add(junction);
  }

  // Expanded Society Side Avenues (Inner x = ±54, Mid x = ±104, Outer Ring x = ±144)
  const sideRoadMat = makePBR({ map: createRoadTexture(18), normalScale: 0.34, roughness: 0.96, metalness: 0, roughnessMap: sharedRoadRough });
  const roadFiltering = Math.min(4, renderer?.capabilities?.getMaxAnisotropy() ?? 1);
  for (const surface of [roadMainMat, roadCrossMat, intersectionMat, sideRoadMat]) {
    for (const tex of [surface.map, surface.normalMap, surface.roughnessMap]) {
      if (tex) tex.anisotropy = roadFiltering;
    }
  }
  for (const sx of [-144, -104, -54, 54, 104, 144]) {
    const isOuter = Math.abs(sx) > 80;
    const sideRoad = new THREE.Mesh(new THREE.PlaneGeometry(10, isOuter ? 196 : 206), sideRoadMat);
    sideRoad.rotation.x = -Math.PI / 2;
    sideRoad.position.set(sx, 0.014, isOuter ? 90 : 88);
    sideRoad.receiveShadow = true;
    scene.add(sideRoad);

    for (const cz of [22, 100, 168]) {
      const sideJunc = new THREE.Mesh(new THREE.PlaneGeometry(10.6, 12.4), intersectionMat);
      sideJunc.rotation.x = -Math.PI / 2;
      sideJunc.position.set(sx, 0.032, cz);
      sideJunc.receiveShadow = true;
      scene.add(sideJunc);
    }
  }

  // Crosswalk stripes at all intersections & temple approach
  const stripeMat = new THREE.MeshStandardMaterial({ roughness:.67, color: 0xfff8ea });
  for (const zPos of [-13.5, 14.5, 29.5, 92.5, 107.5, 160.5, 175.5]) {
    for (let x = -5.5; x <= 5.5; x += 1.55) {
      const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 2.8), stripeMat);
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(x, 0.04, zPos);
      stripe.receiveShadow = true;
      scene.add(stripe);
    }
  }

  // Raised Carved Sandstone Footpaths (Edge-to-Edge CAD layout with PBR Normal Maps!)
  const walkablePlatforms = [];
  const sidewalkMat = makePBR({ map: createSandstonePavingTexture(2, 18), normalScale: 1.35, roughness: 0.78 });
  const sidewalkCrossMat = makePBR({ map: createSandstonePavingTexture(16, 2), normalScale: 1.35, roughness: 0.78 });
  const cornerTileMat = makePBR({ map: createSandstonePavingTexture(2, 2), normalScale: 1.35, roughness: 0.78 });
  const kerbMat = makePBR({ color: 0x5c4f49, roughness: 0.85, metalness: 0.08 });

  function addFootpath(x, z, w, d, style = 'vertical') {
    const mat = style === 'horizontal' ? sidewalkCrossMat : style === 'corner' ? cornerTileMat : sidewalkMat;
    const sw = new THREE.Mesh(new THREE.BoxGeometry(w, 0.24, d), mat);
    sw.position.set(x, 0.12, z);
    sw.receiveShadow = true;
    scene.add(sw);
    // Register exact raised walking surface (y = 0.24m) so character legs NEVER clip under any footpath!
    walkablePlatforms.push({
      minX: x - w * 0.5 - 0.12,
      maxX: x + w * 0.5 + 0.12,
      minZ: z - d * 0.5 - 0.12,
      maxZ: z + d * 0.5 + 0.12,
      y: 0.24,
    });
    // Basalt kerb sits cleanly below the 0.24m top surface (top at 0.16m) so it never Z-fights
    const kerb = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.16, d + 0.16), kerbMat);
    kerb.position.set(x, 0.08, z);
    kerb.receiveShadow = true;
    scene.add(kerb);
  }

  // 1. Main Rajpath Boulevard footpaths (butt cleanly edge-to-edge against cross-avenue corners!)
  // Cross-avenue footpath bands are z in [11.8, 16.0], [28.0, 32.2], [89.8, 94.0], [106.0, 110.2], [157.8, 162.0], [174.0, 178.2]
  const rajpathSegs = [
    { z: -1.6, len: 26.8 },   // z: -15.0 .. 11.8 (connects cleanly to expanded Kund Plaza at z=-15!)
    { z: 61.0, len: 57.6 },   // z:  32.2 .. 89.8
    { z: 134.0, len: 47.6 },  // z: 110.2 .. 157.8
    { z: 185.1, len: 13.8 },  // z: 178.2 .. 192.0
  ];
  for (const side of [-1, 1]) {
    rajpathSegs.forEach((seg) => addFootpath(side * 9.7, seg.z, 5.4, seg.len, 'vertical'));
  }

  // 2. Market Avenue (z = 22), Garden Ring (z = 100) & Southern Heritage Ring (z = 168) footpaths (edge-to-edge!)
  for (const cz of [22, 100, 168]) {
    for (const side of [-1, 1]) {
      const fz = cz + side * 8.1;
      addFootpath(-118.85, fz, 12.3, 4.2, 'horizontal'); // x: -125.0 .. -112.7
      addFootpath(-79.0, fz, 32.6, 4.2, 'horizontal');   // x:  -95.3 .. -62.7
      addFootpath(-28.85, fz, 32.9, 4.2, 'horizontal');  // x:  -45.3 .. -12.4
      addFootpath(28.85, fz, 32.9, 4.2, 'horizontal');   // x:   12.4 ..  45.3
      addFootpath(79.0, fz, 32.6, 4.2, 'horizontal');    // x:   62.7 ..  95.3
      addFootpath(118.85, fz, 12.3, 4.2, 'horizontal');  // x:  112.7 .. 125.0
    }
  }

  // 3. Inner (x = ±54) & Outer (x = ±104) Society Avenue footpaths (edge-to-edge!)
  for (const sx of [-104, -54, 54, 104]) {
    for (const side of [-1, 1]) {
      const fx = sx + side * 6.9;
      addFootpath(fx, -0.1, 3.6, 23.8, 'vertical');   // z: -12.0 .. 11.8
      addFootpath(fx, 61.0, 3.6, 57.6, 'vertical');   // z:  32.2 .. 89.8
      addFootpath(fx, 134.0, 3.6, 47.6, 'vertical');  // z: 110.2 .. 157.8
    }
  }

  // 4. Exact non-overlapping corner tiles filling every intersection corner cleanly!
  for (const cz of [22, 100, 168]) {
    for (const sideZ of [-1, 1]) {
      const fz = cz + sideZ * 8.1;
      for (const sideX of [-1, 1]) {
        addFootpath(sideX * 9.7, fz, 5.4, 4.2, 'corner');
        addFootpath(sideX * 54 - 6.9, fz, 3.6, 4.2, 'corner');
        addFootpath(sideX * 54 + 6.9, fz, 3.6, 4.2, 'corner');
        addFootpath(sideX * 104 - 6.9, fz, 3.6, 4.2, 'corner');
        addFootpath(sideX * 104 + 6.9, fz, 3.6, 4.2, 'corner');
      }
    }
  }

  // Grand Expanded Temple & Sacred Fountain Forecourt Plaza (74m wide x 56m deep, PBR carved sandstone!)
  // Gives generous, wide promenade footpaths all around the Sacred Lotus Kund (z = -26)!
  const plazaMat = makePBR({ map: createSandstonePavingTexture(16, 12), normalScale: 1.35, roughness: 0.78 });
  const templePlaza = new THREE.Mesh(new THREE.BoxGeometry(74, 0.24, 56), plazaMat);
  templePlaza.position.set(0, 0.12, -43);
  templePlaza.receiveShadow = true;
  scene.add(templePlaza);
  walkablePlatforms.push({ minX: -37.2, maxX: 37.2, minZ: -71.2, maxZ: -14.8, y: 0.24 });

  // Decorative dark basalt promenade border & inlaid carved courtyard ring around the fountain plaza
  const plazaKerb = new THREE.Mesh(new THREE.BoxGeometry(74.6, 0.16, 56.6), kerbMat);
  plazaKerb.position.set(0, 0.08, -43);
  plazaKerb.receiveShadow = true;
  scene.add(plazaKerb);

  // Wide Ornamental Sandstone Promenade Apron directly surrounding the Sacred Lotus Kund (28m x 22m)
  const kundApronMat = makePBR({ map: createSandstonePavingTexture(8, 6), normalScale: 1.4, roughness: 0.74 });
  const kundApron = new THREE.Mesh(new THREE.BoxGeometry(28.0, 0.06, 21.6), kundApronMat);
  kundApron.position.set(0, 0.27, -26);
  kundApron.receiveShadow = true;
  scene.add(kundApron);

  // Carved Red Sandstone Ceremonial Border Frame around the 28m x 21.6m Fountain Promenade
  const frameN = new THREE.Mesh(new THREE.BoxGeometry(28.4, 0.08, 0.45), redSandstoneMat);
  frameN.position.set(0, 0.28, -26 - 10.8);
  const frameS = frameN.clone();
  frameS.position.set(0, 0.28, -26 + 10.8);
  const frameW = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 22.0), redSandstoneMat);
  frameW.position.set(-14.2, 0.28, -26);
  const frameE = frameW.clone();
  frameE.position.set(14.2, 0.28, -26);
  scene.add(frameN, frameS, frameW, frameE);

  // =========================================================================
  // 4. SOUTHERN GRAND TORANA GATEWAY (CARVED HERITAGE CITY ARCH AT z = +136)
  // =========================================================================
  const gateGroup = new THREE.Group();
  gateGroup.position.set(0, 0, 136);
  gateGroup.cityParts=[propBounds(0,136,24,4,16,11)];
  for (const side of [-1, 1]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(3.2, 12, 3.6), templeStoneMat);
    pier.position.set(side * 10.2, 6, 0);
    pier.castShadow = true;
    pier.receiveShadow = true;
    gateGroup.add(pier);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.2, 4.4), redSandstoneMat);
    cap.position.set(side * 10.2, 12.4, 0);
    gateGroup.add(cap);

    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.65, 2.0, 8), goldMat);
    finial.position.set(side * 10.2, 14.0, 0);
    gateGroup.add(finial);
    (gateGroup.cityParts??=[]).push(addCollider(side*10.2,136,3.6,4,15.2,true));
  }
  const lintel1 = new THREE.Mesh(new THREE.BoxGeometry(24.5, 1.8, 3.0), templeStoneMat);
  lintel1.position.set(0, 10.8, 0);
  lintel1.castShadow = true;
  gateGroup.add(lintel1);
  const lintel2 = new THREE.Mesh(new THREE.BoxGeometry(26.5, 1.1, 3.8), redSandstoneMat);
  lintel2.position.set(0, 12.2, 0);
  gateGroup.add(lintel2);
  const gateCrest = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.45, 10, 24, Math.PI), goldMat);
  gateCrest.position.set(0, 12.7, 0);
  gateGroup.add(gateCrest);
  scene.add(gateGroup);

  // =========================================================================
  // 5. AJANTA & ELLORA INSPIRED ROCK-CUT & CARVED TEMPLE COMPLEX
  // =========================================================================
  const templeGroup = new THREE.Group();
  templeGroup.position.set(0, 0.24, -48);
  scene.add(templeGroup);

  // Carved Ellora rock cliff backdrop integrated organically with noise-displaced PBR rock faces!
  const cliffGroup = new THREE.Group();
  const cliffSegments = [
    { x: 0, z: -22, w: 72, h: 32, d: 16, seed: 1.2 },
    { x: -36, z: -8, w: 16, h: 24, d: 36, seed: 3.7 },
    { x: 36, z: -8, w: 16, h: 24, d: 36, seed: 6.1 },
  ];
  cliffSegments.forEach((seg) => {
    const cg = new THREE.BoxGeometry(seg.w, seg.h, seg.d, 14, 10, 6);
    displaceRockGeometry(cg, 1.35, 0.22, seg.seed);
    const mesh = new THREE.Mesh(cg, mossyRockMat);
    mesh.position.set(seg.x, seg.h / 2 - 0.5, seg.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    cliffGroup.add(mesh);
  });

  // Carved Ajanta cave horseshoe arches in the side rock cliffs
  for (const side of [-1, 1]) {
    for (let z = -14; z <= 2; z += 8) {
      const archFrame = new THREE.Mesh(
        new THREE.TorusGeometry(2.3, 0.45, 10, 24, Math.PI),
        templeStoneMat
      );
      archFrame.position.set(side * 27.8, 4.6, z);
      archFrame.rotation.y = side * (Math.PI / 2);
      cliffGroup.add(archFrame);

      const caveGlow = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 5.2), warmGlassMat);
      caveGlow.position.set(side * 27.85, 3.0, z);
      caveGlow.rotation.y = -side * (Math.PI / 2);
      cliffGroup.add(caveGlow);
    }
  }
  templeGroup.add(cliffGroup);

  // Stepped Temple Plinth
  const plinth1 = new THREE.Mesh(new THREE.BoxGeometry(28, 1.4, 24), darkCarvedStoneMat);
  plinth1.position.set(0, 0.7, -2);
  plinth1.castShadow = true;
  plinth1.receiveShadow = true;
  templeGroup.add(plinth1);

  const plinth2 = new THREE.Mesh(new THREE.BoxGeometry(24, 1.1, 20), templeStoneMat);
  plinth2.position.set(0, 1.95, -2.5);
  plinth2.castShadow = true;
  plinth2.receiveShadow = true;
  templeGroup.add(plinth2);

  // Ceremonial Staircase
  for (let i = 0; i < 8; i++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.32, 0.65), warmSandstoneMat);
    step.position.set(0, 0.16 + i * 0.31, 12.2 - i * 0.55);
    step.castShadow = true;
    step.receiveShadow = true;
    templeGroup.add(step);
  }
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.6, 5.2), redSandstoneMat);
    rail.position.set(side * 4.1, 1.2, 10.2);
    rail.rotation.x = -0.34;
    rail.castShadow = true;
    templeGroup.add(rail);
  }

  // Pillared Mandapa
  const mandapaY = 2.5;
  const pillarPositions = [
    [-8, 5], [-4.2, 5], [4.2, 5], [8, 5],
    [-8, 0.5], [8, 0.5],
    [-8, -4], [8, -4],
  ];
  pillarPositions.forEach(([px, pz]) => {
    const colGroup = new THREE.Group();
    colGroup.position.set(px, mandapaY, pz);

    const base = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.7, 1.15), darkCarvedStoneMat);
    base.position.y = 0.35;
    colGroup.add(base);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 4.8, 12), templeStoneMat);
    shaft.position.y = 3.1;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    colGroup.add(shaft);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 1.5), redSandstoneMat);
    cap.position.y = 5.75;
    cap.castShadow = true;
    colGroup.add(cap);

    templeGroup.add(colGroup);
  });

  const mandapaRoof = new THREE.Mesh(new THREE.BoxGeometry(20.5, 1.4, 15.5), templeStoneMat);
  mandapaRoof.position.set(0, mandapaY + 6.7, -0.5);
  mandapaRoof.castShadow = true;
  mandapaRoof.receiveShadow = true;
  templeGroup.add(mandapaRoof);

  const roofCornice = new THREE.Mesh(new THREE.BoxGeometry(22, 0.55, 17), redSandstoneMat);
  roofCornice.position.set(0, mandapaY + 6.0, -0.5);
  templeGroup.add(roofCornice);

  // Iconic Ajanta Horseshoe Chaitya Arch
  const chaityaGroup = new THREE.Group();
  chaityaGroup.position.set(0, mandapaY + 7.2, 7.3);
  const outerArch = new THREE.Mesh(
    new THREE.TorusGeometry(3.5, 0.58, 14, 32, Math.PI * 1.18),
    redSandstoneMat
  );
  outerArch.rotation.z = -Math.PI * 0.09;
  outerArch.castShadow = true;
  chaityaGroup.add(outerArch);

  const innerArch = new THREE.Mesh(
    new THREE.TorusGeometry(2.65, 0.32, 12, 28, Math.PI * 1.16),
    goldMat
  );
  innerArch.rotation.z = -Math.PI * 0.08;
  chaityaGroup.add(innerArch);

  const chaityaWindow = new THREE.Mesh(new THREE.CircleGeometry(2.35, 24, 0, Math.PI), warmGlassMat);
  chaityaWindow.position.z = -0.15;
  chaityaGroup.add(chaityaWindow);

  const archCrown = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), goldMat);
  archCrown.position.y = 4.25;
  chaityaGroup.add(archCrown);
  templeGroup.add(chaityaGroup);

  // Sanctum & Glowing Inner Shrine
  const sanctumBody = new THREE.Mesh(new THREE.BoxGeometry(12, 7.2, 10), templeStoneMat);
  sanctumBody.position.set(0, mandapaY + 3.6, -7.2);
  sanctumBody.castShadow = true;
  sanctumBody.receiveShadow = true;
  templeGroup.add(sanctumBody);

  const sanctumDoorGlow = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 5.0), warmGlassMat);
  sanctumDoorGlow.position.set(0, mandapaY + 2.6, -2.14);
  templeGroup.add(sanctumDoorGlow);

  const sanctumLight = new THREE.PointLight(0xffb454, 36, 30, 1.5);
  sanctumLight.position.set(0, mandapaY + 3.6, -0.5);
  templeGroup.add(sanctumLight);
  templeUplights.push(sanctumLight);

  // Multi-Tiered Ellora Kailasa Shikhara
  let curY = mandapaY + 7.2;
  const tiers = [
    { w: 12.2, h: 2.6, d: 10.6 },
    { w: 9.8, h: 2.5, d: 8.6 },
    { w: 7.6, h: 2.4, d: 6.8 },
    { w: 5.5, h: 2.2, d: 5.0 },
    { w: 3.6, h: 1.9, d: 3.4 },
  ];
  tiers.forEach((t, idx) => {
    const tierMesh = new THREE.Mesh(
      new THREE.BoxGeometry(t.w, t.h, t.d),
      idx % 2 === 0 ? templeStoneMat : redSandstoneMat
    );
    tierMesh.position.set(0, curY + t.h / 2, -7.2);
    tierMesh.castShadow = true;
    tierMesh.receiveShadow = true;
    templeGroup.add(tierMesh);

    const kutaSize = Math.max(0.55, 1.15 - idx * 0.14);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const kuta = new THREE.Mesh(
          new THREE.ConeGeometry(kutaSize * 0.72, kutaSize * 1.4, 4),
          warmSandstoneMat
        );
        kuta.rotation.y = Math.PI / 4;
        kuta.position.set(
          sx * (t.w / 2 - kutaSize * 0.25),
          curY + t.h + kutaSize * 0.45,
          -7.2 + sz * (t.d / 2 - kutaSize * 0.25)
        );
        templeGroup.add(kuta);
      }
    }
    curY += t.h;
  });

  const amalaka = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.55, 10, 18), warmSandstoneMat);
  amalaka.rotation.x = Math.PI / 2;
  amalaka.position.set(0, curY + 0.55, -7.2);
  templeGroup.add(amalaka);

  const kalasha = new THREE.Mesh(new THREE.ConeGeometry(0.65, 2.4, 12), goldMat);
  kalasha.position.set(0, curY + 2.1, -7.2);
  templeGroup.add(kalasha);

  for (const side of [-1, 1]) {
    const upLight = new THREE.PointLight(0xffa848, 30, 34, 1.4);
    upLight.position.set(side * 9.5, mandapaY + 8.5, 4.5);
    templeGroup.add(upLight);
    templeUplights.push(upLight);
  }

  // Twin Deepstambh (Lamp Pillars)
  for (const side of [-1, 1]) {
    const pillar = new THREE.Group();
    pillar.position.set(side * 12.5, 0, 12);

    const pBase = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.2, 2.2), darkCarvedStoneMat);
    pBase.position.y = 0.6;
    pBase.castShadow = true;
    pillar.add(pBase);

    const pShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.72, 7.6, 8), templeStoneMat);
    pShaft.position.y = 5.0;
    pShaft.castShadow = true;
    pillar.add(pShaft);

    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.5, 0.8, 12), brassMat);
    bowl.position.y = 9.0;
    pillar.add(bowl);

    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.35, 8), flameMat);
    flame.position.y = 9.95;
    pillar.add(flame);
    animatedFlames.push({ mesh: flame, baseY: 9.95, phase: side * 1.7 });

    const pLight = new THREE.PointLight(0xffaa44, 24, 28, 1.6);
    pLight.position.y = 10.4;
    pillar.add(pLight);
    streetLights.push(pLight);

    templeGroup.add(pillar);
    addCollider(side * 12.5, -36, 2.6, 2.6, 10.9, true);
  }
  addCollider(0, -52, 29, 21, curY + 3.54, true);

  // =========================================================================
  // 6. SACRED LOTUS KUND FOUNTAIN & ANIMATED ANIME SHADER WATER + PARK PONDS
  // =========================================================================
  const waterTimeUniform = { value: 0 };
  const animeWaterMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: waterTimeUniform,
      uDeepColor: { value: new THREE.Color(0x0f5870) },
      uShallowColor: { value: new THREE.Color(0x3fd4e6) },
      uFoamColor: { value: new THREE.Color(0xeefcff) },
    },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec3 p = position;
        // Subtle gentle surface wave displacement
        float wave = sin(p.x * 2.2 + uTime * 2.4) * cos(p.y * 2.0 - uTime * 1.9) * 0.028;
        p.z += wave;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uFoamColor;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      float ripple(vec2 p, float t) {
        float w1 = sin(p.x * 3.8 + t * 2.1 + sin(p.y * 2.6 - t * 1.4));
        float w2 = cos(p.y * 4.2 - t * 1.8 + cos(p.x * 3.1 + t * 1.6));
        return (w1 + w2) * 0.25 + 0.5;
      }

      void main() {
        // Radial depth gradient + animated dual-layer anime water caustics
        vec2 centered = (vUv - 0.5) * 2.0;
        float edgeDist = max(abs(centered.x), abs(centered.y));
        float c1 = ripple(vWorldPos.xz * 0.85, uTime);
        float c2 = ripple(vWorldPos.xz * 1.35 + vec2(3.1, -1.7), -uTime * 0.85);
        float caustic = smoothstep(0.64, 0.88, (c1 + c2) * 0.5);

        vec3 col = mix(uDeepColor, uShallowColor, smoothstep(0.0, 0.95, edgeDist * 0.7 + c1 * 0.45));
        // Crisp anime specular caustic sparkles
        col = mix(col, uFoamColor, caustic * 0.52);
        // Subtle foam ring hugging the sandstone basin rim
        float rimFoam = smoothstep(0.84, 0.96, edgeDist + sin(vWorldPos.x * 4.0 + uTime * 3.0) * 0.03);
        col = mix(col, uFoamColor, rimFoam * 0.65);

        // Crisp dual-layer animated water caustics + Fresnel grazing reflection shimmer
        vec3 viewDirW = normalize(cameraPosition - vWorldPos + vec3(1e-5));
        float waterFresnel = pow(clamp(1.0 - max(viewDirW.y, 0.0), 0.0, 1.0), 3.0);
        float c3 = ripple(vWorldPos.xz * 2.15 + vec2(-1.4, 2.8), uTime * 1.15);
        float causticNet = smoothstep(0.60, 0.88, (c1 + c2 + c3 * 0.65) / 2.65);
        col = mix(col, uFoamColor, causticNet * 0.64);
        col = mix(col, vec3(0.86, 0.96, 1.0), waterFresnel * 0.36);

        // Ambient occlusion darkening right along the inner stone edge
        float ao = smoothstep(1.0, 0.72, edgeDist);
        col *= mix(0.72, 1.0, ao);

        // Concentric expanding splash ripple rings radiating from the central Lotus Fountain
        float rDist = length(vWorldPos.xz - vec2(0.0, -26.0));
        if (rDist < 5.2) {
          float ringWave = sin(rDist * 9.5 - uTime * 5.2);
          float ringMask = smoothstep(0.72, 0.96, ringWave) * (1.0 - smoothstep(1.4, 4.9, rDist));
          float splashRing = exp(-pow((rDist - 2.45) * 4.5, 2.0)) * (0.45 + 0.35 * sin(uTime * 6.0 + rDist * 8.0));
          col = mix(col, uFoamColor, clamp(ringMask * 0.44 + splashRing * 0.58, 0.0, 0.88));
        }

        // Translucent over the real-time Planar Reflector so reflections gleam through the caustics!
        float waterAlpha = clamp(0.56 + causticNet * 0.21 + rimFoam * 0.3 - waterFresnel * 0.29, 0.24, 0.9);
        gl_FragColor = vec4(col, waterAlpha);
      }
    `,
    transparent: true,
  });

  const kundGroup = new THREE.Group();
  kundGroup.position.set(0, 0.30, -26);
  scene.add(kundGroup);

  // 3-Tier Stepped Carved Sandstone Ghat Basin with Dark Basalt Coping Bevels
  const basinOuterW = 13.4;
  const basinOuterD = 10.8;
  const ghatSpecs = [
    { w: basinOuterW, d: basinOuterD, h: 0.24, y: 0.12, mat: darkCarvedStoneMat },
    { w: basinOuterW - 0.75, d: basinOuterD - 0.75, h: 0.42, y: 0.21, mat: templeStoneMat },
    { w: basinOuterW - 1.35, d: basinOuterD - 1.35, h: 0.60, y: 0.30, mat: redSandstoneMat },
  ];
  // Build hollow stepped rim walls (North, South, West, East) so the sunken water sits cleanly inside
  ghatSpecs.forEach((g, idx) => {
    const thick = idx === 2 ? 0.58 : 0.48;
    const nWall = new THREE.Mesh(new THREE.BoxGeometry(g.w, g.h, thick), g.mat);
    nWall.position.set(0, g.y, -(g.d / 2 - thick / 2));
    nWall.castShadow = true;
    nWall.receiveShadow = true;
    const sWall = nWall.clone();
    sWall.position.set(0, g.y, g.d / 2 - thick / 2);

    const wWall = new THREE.Mesh(new THREE.BoxGeometry(thick, g.h, g.d - thick * 2), g.mat);
    wWall.position.set(-(g.w / 2 - thick / 2), g.y, 0);
    wWall.castShadow = true;
    wWall.receiveShadow = true;
    const eWall = wWall.clone();
    eWall.position.set(g.w / 2 - thick / 2, g.y, 0);
    kundGroup.add(nWall, sWall, wWall, eWall);
  });

  // Carved Basalt Coping Cap running atop the inner rim
  const copeN = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.09, 0.72), darkCarvedStoneMat);
  copeN.position.set(0, 0.64, -4.45);
  const copeS = copeN.clone();
  copeS.position.set(0, 0.64, 4.45);
  const copeW = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.09, 9.6), darkCarvedStoneMat);
  copeW.position.set(-5.75, 0.64, 0);
  const copeE = copeW.clone();
  copeE.position.set(5.75, 0.64, 0);
  kundGroup.add(copeN, copeS, copeW, copeE);

  // 4 Ceremonial Ghat Steps (North, South, East, West) descending to the basin edge
  const stepDirs = [
    { x: 0, z: 5.75, rotY: 0 },
    { x: 0, z: -5.75, rotY: Math.PI },
    { x: 7.05, z: 0, rotY: Math.PI / 2 },
    { x: -7.05, z: 0, rotY: -Math.PI / 2 },
  ];
  stepDirs.forEach((sd) => {
    const sg = new THREE.Group();
    sg.position.set(sd.x, 0, sd.z);
    sg.rotation.y = sd.rotY;
    for (let s = 0; s < 3; s++) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(3.2 - s * 0.25, 0.16, 0.45), warmSandstoneMat);
      st.position.set(0, 0.08 + (2 - s) * 0.15, -0.35 + s * 0.40);
      st.receiveShadow = true;
      sg.add(st);
    }
    kundGroup.add(sg);
  });

  // 4 Carved Sandstone Courtyard Benches around the wide promenade (facing the fountain)
  const benchSpecs = [
    { x: -9.8, z: -4.2, rotY: Math.PI / 2 },
    { x: -9.8, z: 4.2, rotY: Math.PI / 2 },
    { x: 9.8, z: -4.2, rotY: -Math.PI / 2 },
    { x: 9.8, z: 4.2, rotY: -Math.PI / 2 },
  ];
  benchSpecs.forEach((b) => {
    const bg = new THREE.Group();
    bg.position.set(b.x, 0, b.z);
    bg.rotation.y = b.rotY;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 0.82), warmSandstoneMat);
    seat.position.y = 0.56;
    seat.castShadow = true;
    seat.receiveShadow = true;
    bg.add(seat);
    for (const lx of [-0.95, 0.95]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.52, 0.72), redSandstoneMat);
      leg.position.set(lx, 0.26, 0);
      leg.castShadow = true;
      bg.add(leg);
    }
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.44, 0.14), templeStoneMat);
    back.position.set(0, 0.84, -0.34);
    back.castShadow = true;
    bg.add(back);
    kundGroup.add(bg);
  });

  // Dark carved sandstone pool floor beneath the translucent water
  const poolFloor = new THREE.Mesh(new THREE.PlaneGeometry(11.2, 8.6), darkCarvedStoneMat);
  poolFloor.rotation.x = -Math.PI / 2;
  poolFloor.position.y = 0.05;
  kundGroup.add(poolFloor);

  // Real-Time Planar Reflection mirror right beneath the animated caustic water surface!
  // Auto-culled when player is > 38m away so the rest of the city stays silky 60 FPS!
  const waterReflector = new Reflector(new THREE.PlaneGeometry(11.2, 8.6), {
    clipBias: 0.003,
    textureWidth: 512,
    textureHeight: 512,
    color: 0x6cb8cc,
  });
  waterReflector.rotation.x = -Math.PI / 2;
  waterReflector.position.y = 0.36;
  waterReflector.visible = false; // Spawn is outside the reflection zone.
  kundGroup.add(waterReflector);

  // Subdivided water plane so vertex waves, caustics & fountain splash ripples shimmer over the planar reflection
  const water = new THREE.Mesh(new THREE.PlaneGeometry(11.2, 8.6, 32, 26), animeWaterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.39;
  kundGroup.add(water);

  // Load Blender 5.3 Sculpted 3-Tier Ajanta-Ellora Royal Lotus Fountain right at the center!
  const fountainNormalMap = createNormalMapFromTexture(templeStoneTex, 2.2, 0.08);
  const fountainLoader = new GLTFLoader();
  fountainLoader.load(
    './assets/sacred_fountain.glb?v=1',
    (gltf) => {
      const fModel = gltf.scene;
      fModel.position.set(0, 0.06, 0);
      fModel.traverse((child) => {
        if (child.isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
          if (child.material && child.material.isMeshStandardMaterial) {
            child.material.roughnessMap = sharedStoneRough;
            child.material.normalMap = fountainNormalMap;
            child.material.normalScale = new THREE.Vector2(0.85, 0.85);
            injectProceduralNoise(child.material, { strength: 0.10, scale: 1.4, grainStrength: 0.05, aoStrength: 0.18, rimStrength: 0.28 });
          }
        }
      });
      finishEnvironment(fModel);
      kundGroup.add(fModel);
    },
    undefined,
    (err) => console.error('Failed to load sacred_fountain.glb:', err)
  );

  // Reserve these lights before the asynchronous pillar asset arrives.
  const cornerLights=Array.from({length:4},()=>{
    const lamp=new THREE.PointLight(0xffb454,14,18,1.6);
    lamp.visible=false;
    kundGroup.add(lamp);
    return lamp;
  });
  // Load 4 Blender 5.3 Sculpted Corner Deepstambh Lamp Pillars on the 4 corners of the Kund!
  fountainLoader.load(
    './assets/kund_lamp_pillar.glb?v=1',
    (gltf) => {
      finishEnvironment(gltf.scene);
      const cornerCoords = [
        [-6.35, -5.05],
        [6.35, -5.05],
        [-6.35, 5.05],
        [6.35, 5.05],
      ];
      cornerCoords.forEach(([cx, cz], idx) => {
        const pillar = gltf.scene.clone(true);
        pillar.position.set(cx, 0.14, cz);
        pillar.traverse((child) => {
          if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });
        kundGroup.add(pillar);

        // Flickering sacred diya flame + warm golden glow atop each corner pillar
        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.20, 0.56, 8), flameMat);
        flame.position.set(cx, 3.04, cz);
        kundGroup.add(flame);
        animatedFlames.push({ mesh: flame, baseY: 3.04, phase: idx * 1.45 });

        const cLight = cornerLights[idx];
        cLight.position.set(cx, 3.35, cz);
        cLight.visible=true;
        streetLights.push(cLight);
      });
    },
    undefined,
    (err) => console.error('Failed to load kund_lamp_pillar.glb:', err)
  );

  // Animated Scrolling Water-Stream Shader for the 12 Parabolic Cascading Fountain Arcs!
  const waterArcMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: waterTimeUniform,
      uColorA: { value: new THREE.Color(0x88f0ff) },
      uColorB: { value: new THREE.Color(0xffffff) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec2 vUv;
      void main() {
        float streak = sin(vUv.x * 22.0 - uTime * 16.0) * 0.5 + 0.5;
        float foam = smoothstep(0.55, 0.92, streak);
        vec3 col = mix(uColorA, uColorB, foam * 0.85);
        float alpha = mix(0.62, 0.94, foam) * smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
  });

  function addParabolicStream(angle, rStart, yStart, rEnd, yEnd, arcPeak, tubeRadius) {
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const rMid = (rStart + rEnd) * 0.5;
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(cosA * rStart, yStart, sinA * rStart),
      new THREE.Vector3(cosA * rMid, arcPeak, sinA * rMid),
      new THREE.Vector3(cosA * rEnd, yEnd, sinA * rEnd)
    );
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, tubeRadius, 6, false), waterArcMat);
    kundGroup.add(tube);
  }

  // 4 Upper Tier Water Arcs cascading from upper brass spouts into the lower lotus bowl
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
    addParabolicStream(ang, 1.18, 3.04, 1.42, 1.56, 3.22, 0.036);
  }

  // 8 Lower Tier Water Arcs cascading from lower brass Makara spouts into the Kund pool + splash rings
  const splashRingMat = new THREE.MeshBasicMaterial({
    color: 0xeefcff,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const fountainSplashRings = [];
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const rHit = 2.65;
    addParabolicStream(ang, 1.88, 1.58, rHit, 0.40, 1.88, 0.044);

    const ring = new THREE.Mesh(new THREE.RingGeometry(0.10, 0.24, 16), splashRingMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(Math.cos(ang) * rHit, 0.41, Math.sin(ang) * rHit);
    kundGroup.add(ring);
    fountainSplashRings.push({ mesh: ring, phase: i * 0.78 });
  }

  // Sparkling animated central water jet plume & crown mist rising from the Golden Kalasha!
  const jetMat = new THREE.MeshBasicMaterial({ color: 0xe6fdff, transparent: true, opacity: 0.82 });
  const fountainJet = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.28, 1.45, 12, 1, true), jetMat);
  fountainJet.position.y = 4.65;
  kundGroup.add(fountainJet);

  // Floating emerald lily pads & multi-petal pink/white lotus blossoms around the fountain
  const lilyPadMat = new THREE.MeshStandardMaterial({ name:'petal', roughness:.64, color: 0x2c8c4a });
  const whiteLotusMat = new THREE.MeshStandardMaterial({ name:'petal', roughness:.64, color: 0xfff2f6, emissive: 0xffe0eb, emissiveIntensity: 0.2 });
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2 + (rand() - 0.5) * 0.25;
    const rad = 3.1 + rand() * 1.45;
    const lx = Math.cos(ang) * rad;
    const lz = Math.sin(ang) * rad * 0.82;
    if (Math.abs(lx) > 5.0 || Math.abs(lz) > 3.7) continue;

    const pad = new THREE.Mesh(new THREE.CircleGeometry(0.32 + rand() * 0.16, 10, 0, Math.PI * 1.85), lilyPadMat);
    pad.rotation.x = -Math.PI / 2;
    pad.rotation.z = rand() * Math.PI * 2;
    pad.position.set(lx, 0.40, lz);
    kundGroup.add(pad);

    if (i % 2 === 0) {
      const blossom = new THREE.Group();
      blossom.position.set(lx, 0.42, lz);
      const bMat = i % 4 === 0 ? whiteLotusMat : new THREE.MeshStandardMaterial({ name:'petal',roughness:.64, color: 0xff8ab8, emissive: 0x992b56, emissiveIntensity: 0.28 });
      for (let p = 0; p < 6; p++) {
        const pa = (p / 6) * Math.PI * 2;
        const pet = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 4), bMat);
        pet.position.set(Math.cos(pa) * 0.10, 0.08, Math.sin(pa) * 0.10);
        pet.rotation.z = -Math.cos(pa) * 0.65;
        pet.rotation.x = Math.sin(pa) * 0.65;
        blossom.add(pet);
      }
      kundGroup.add(blossom);
      floatingDiyas.push({ group: blossom, baseY: 0.42, phase: i * 0.9 });
    }
  }

  // =========================================================================
  // 6C. VOLUMETRIC SUN GOD-RAYS (SOFT ADDITIVE LIGHT SHAFTS ACROSS THE TEMPLE)
  // =========================================================================
  const godRayColorUniform = { value: new THREE.Color(0xffe7b8) };
  const godRayOpacityUniform = { value: 0.16 };
  const godRayMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: godRayColorUniform,
      uOpacity: godRayOpacityUniform,
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float fresnel = pow(abs(dot(vNormal, vViewDir)), 1.6);
        float verticalFade = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.35, vUv.y);
        gl_FragColor = vec4(uColor, fresnel * verticalFade * uOpacity);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const godRaySpecs = [
    { x: -16, y: 24, z: -38, rTop: 2.2, rBot: 11.5, h: 52 },
    { x: 10,  y: 26, z: -34, rTop: 2.5, rBot: 13.0, h: 56 },
    { x: 0,   y: 24, z: 10,  rTop: 2.8, rBot: 14.0, h: 54 }, // Rajpath avenue beam!
  ];
  const godRayMeshes = godRaySpecs.map((s) => {
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(s.rTop, s.rBot, s.h, 16, 1, true),
      godRayMat
    );
    beam.position.set(s.x, s.y, s.z);
    beam.rotation.set(0.18, 0, -0.34); // Slanted diagonal sunlight angle
    scene.add(beam);
    return beam;
  });

  const lotusMat = new THREE.MeshStandardMaterial({ name:'petal', roughness:.64, color: 0xff8ab8, emissive: 0x992b56, emissiveIntensity: 0.28 });
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2 + 0.3;
    const rad = 3.2 + (i % 2) * 0.9;
    const dx = Math.cos(ang) * rad;
    const dz = Math.sin(ang) * rad * 0.75;
    const diya = new THREE.Group();
    diya.position.set(dx, 0.42, dz);
    diya.add(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.16, 0.08, 7), lotusMat));
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.24, 6), flameMat);
    f.position.y = 0.16;
    diya.add(f);
    kundGroup.add(diya);
    floatingDiyas.push({ group: diya, baseY: 0.42, phase: i * 0.85 });
  }
  const kundLight = new THREE.PointLight(0x88f4ff, 14, 18, 1.6);
  kundLight.position.set(0, 2.2, 0);
  kundGroup.add(kundLight);
  streetLights.push(kundLight);
  // Separate the low pool rim from the fountain so wings can clear the water.
  addCollider(0, -26, 13.4, 10.8, 1.05, true);
  addCollider(0, -26, 3.6, 3.6, 4.15, true);

  // Ornate Royal Botanical Chhatri Pavilions & Shimmering Lotus Ponds (centered at x = ±79, z = 60 -> 6.7m clear of ALL footpaths!)
  const chhatriWaterMat = animeWaterMat.clone();
  chhatriWaterMat.uniforms = THREE.UniformsUtils.clone(animeWaterMat.uniforms);
  chhatriWaterMat.uniforms.uTime = waterTimeUniform;
  const chhatriBrassMat = makePBR({ color: 0xd9a848, metalness: 0.72, roughness: 0.28 });
  const chhatriGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffd27a,
    emissive: 0xff9a2e,
    emissiveIntensity: 1.6,
    roughness: 0.25,
  });
  const chhatriStreamMat = new THREE.MeshStandardMaterial({
    color: 0xbef5ff,
    emissive: 0x3ba8c4,
    emissiveIntensity: 0.35,
    roughness: 0.15,
    transparent: true,
    opacity: 0.78,
  });

  for (const side of [-1, 1]) {
    const px = side * 79;
    const pz = 60;
    const parkGroup = new THREE.Group();
    parkGroup.position.set(px, 0, pz);

    // 1. Wide carved sandstone garden promenade apron + 2-tier stepped basalt & sandstone pond basin (zero footpath collision!)
    const apron = new THREE.Mesh(new THREE.CylinderGeometry(11.4, 11.7, 0.16, 32), creamStoneMat);
    apron.position.y = 0.08;
    apron.receiveShadow = true;
    parkGroup.add(apron);

    const outerBasin = new THREE.Mesh(new THREE.CylinderGeometry(9.65, 9.95, 0.42, 32), darkCarvedStoneMat);
    outerBasin.position.y = 0.21;
    outerBasin.receiveShadow = true;
    parkGroup.add(outerBasin);

    // Carved coping ring around the water edge
    const copingRing = new THREE.Mesh(new THREE.TorusGeometry(9.35, 0.34, 12, 48), warmSandstoneMat);
    copingRing.rotation.x = Math.PI / 2;
    copingRing.position.y = 0.48;
    copingRing.castShadow = true;
    copingRing.receiveShadow = true;
    parkGroup.add(copingRing);

    const innerLip = new THREE.Mesh(new THREE.TorusGeometry(9.02, 0.14, 8, 48), creamStoneMat);
    innerLip.rotation.x = Math.PI / 2;
    innerLip.position.y = 0.54;
    parkGroup.add(innerLip);

    // Deep recessed stone pool floor + shimmering circular caustic water surface
    const basinFloor = new THREE.Mesh(
      new THREE.CircleGeometry(9.05, 48),
      makePBR({ color: 0x164c56, roughness: 0.85, metalness: 0.05 })
    );
    basinFloor.rotation.x = -Math.PI / 2;
    basinFloor.position.y = 0.26;
    parkGroup.add(basinFloor);

    const pondWater = new THREE.Mesh(new THREE.CircleGeometry(9.0, 48), chhatriWaterMat);
    pondWater.rotation.x = -Math.PI / 2;
    pondWater.position.y = 0.44;
    parkGroup.add(pondWater);
    const pondSky = new THREE.Mesh(new THREE.CircleGeometry(8.98,48),
      new THREE.MeshStandardMaterial({color:0x7dbecb,metalness:.83,roughness:.12,envMapIntensity:1.55}));
    pondSky.rotation.x=-Math.PI/2;
    pondSky.position.y=.408;
    parkGroup.add(pondSky);

    // 8 Carved Perimeter Lotus Bollards with Warm Glowing Brass Lanterns
    for (let b = 0; b < 8; b++) {
      const ba = (b / 8) * Math.PI * 2 + Math.PI / 8;
      const bx = Math.cos(ba) * 9.5;
      const bz = Math.sin(ba) * 9.5;
      const bollard = new THREE.Group();
      bollard.position.set(bx, 0.44, bz);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.22, 8), darkCarvedStoneMat);
      base.position.y = 0.11;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.88, 8), warmSandstoneMat);
      post.position.y = 0.62;
      post.castShadow = true;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.20, 0.16, 8), creamStoneMat);
      cap.position.y = 1.12;
      const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.28, 6), chhatriGlowMat);
      lantern.position.y = 1.32;
      const finial = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.24, 6), chhatriBrassMat);
      finial.position.y = 1.56;
      bollard.add(base, post, cap, lantern, finial);
      parkGroup.add(bollard);
    }

    // 2. Central Ornate Multi-Tiered Royal Rajasthani Chhatri Pavilion
    const pav = new THREE.Group();
    pav.position.y = 0.24;

    // 3-tier octagonal carved lotus island pedestal
    const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(4.35, 4.75, 0.34, 8), darkCarvedStoneMat);
    tier1.position.y = 0.17;
    tier1.receiveShadow = true;
    const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(3.95, 4.2, 0.36, 8), warmSandstoneMat);
    tier2.position.y = 0.52;
    tier2.receiveShadow = true;
    const tier3 = new THREE.Mesh(new THREE.CylinderGeometry(3.55, 3.72, 0.22, 8), creamStoneMat);
    tier3.position.y = 0.81;
    tier3.receiveShadow = true;
    pav.add(tier1, tier2, tier3);

    // 4 Carved stone water-spout ledges + shimmering parabolic fountain jets arching into the pond!
    for (let s = 0; s < 4; s++) {
      const sa = (s / 4) * Math.PI * 2;
      const spout = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.28, 1.15), warmSandstoneMat);
      spout.position.set(Math.cos(sa) * 4.35, 0.52, Math.sin(sa) * 4.35);
      spout.rotation.y = -sa + Math.PI / 2;
      pav.add(spout);

      const pts = [];
      for (let t = 0; t <= 12; t++) {
        const u = t / 12;
        const r = 4.65 + u * 2.4;
        const y = 0.62 + Math.sin(u * Math.PI) * 0.72 - u * 0.42;
        pts.push(new THREE.Vector3(Math.cos(sa) * r, y, Math.sin(sa) * r));
      }
      const arcCurve = new THREE.CatmullRomCurve3(pts);
      const jet = new THREE.Mesh(new THREE.TubeGeometry(arcCurve, 12, 0.055, 6, false), chhatriStreamMat);
      pav.add(jet);
    }

    // 8 Fluted Carved Pillars with Pedestals, Lotus Capitals & Scalloped Arch Brackets
    const pillarR = 2.95;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const cx = Math.cos(a) * pillarR;
      const cz = Math.sin(a) * pillarR;
      const pGrp = new THREE.Group();
      pGrp.position.set(cx, 0.92, cz);

      const pBase = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.32, 0.52), darkCarvedStoneMat);
      pBase.position.y = 0.16;
      const pPlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.22, 8), creamStoneMat);
      pPlinth.position.y = 0.42;
      const pShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 3.1, 10), warmSandstoneMat);
      pShaft.position.y = 2.08;
      pShaft.castShadow = true;
      const pNeck = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.045, 6, 12), chhatriBrassMat);
      pNeck.rotation.x = Math.PI / 2;
      pNeck.position.y = 3.55;
      const pCap = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.18, 0.28, 8), creamStoneMat);
      pCap.position.y = 3.74;
      pGrp.add(pBase, pPlinth, pShaft, pNeck, pCap);
      pav.add(pGrp);

      // Decorative carved arch lintel beam connecting adjacent pillars
      const nextA = ((k + 1) / 8) * Math.PI * 2;
      const mx = (cx + Math.cos(nextA) * pillarR) * 0.5;
      const mz = (cz + Math.sin(nextA) * pillarR) * 0.5;
      const beamLen = 2 * pillarR * Math.sin(Math.PI / 8);
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(beamLen, 0.34, 0.26), warmSandstoneMat);
      lintel.position.set(mx, 4.78, mz);
      lintel.rotation.y = -(a + Math.PI / 8) + Math.PI / 2;
      lintel.castShadow = true;
      pav.add(lintel);
    }

    // Overhanging carved Rajasthani Chhajja eaves + octagonal frieze drum
    const chhajja = new THREE.Mesh(new THREE.CylinderGeometry(3.45, 4.25, 0.42, 8), redSandstoneMat);
    chhajja.position.y = 5.08;
    chhajja.castShadow = true;
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(3.05, 3.25, 0.65, 16), creamStoneMat);
    drum.position.y = 5.58;
    const drumBand = new THREE.Mesh(new THREE.TorusGeometry(3.15, 0.10, 8, 24), chhatriBrassMat);
    drumBand.rotation.x = Math.PI / 2;
    drumBand.position.y = 5.88;
    pav.add(chhajja, drum, drumBand);

    // Richly ribbed Royal Chhatri Dome + inverted lotus cap + 3-tier golden Kalash finial
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(3.08, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.54),
      redSandstoneMat
    );
    dome.position.y = 5.82;
    dome.scale.set(1, 1.08, 1);
    dome.castShadow = true;
    pav.add(dome);

    for (let r = 0; r < 12; r++) {
      const ra = (r / 12) * Math.PI * 2;
      const rib = new THREE.Mesh(
        new THREE.TorusGeometry(3.08, 0.055, 6, 16, Math.PI * 0.52),
        creamStoneMat
      );
      rib.position.y = 5.82;
      rib.rotation.y = ra;
      rib.scale.set(1, 1.08, 1);
      pav.add(rib);
    }

    const lotusCap = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.95, 0.34, 12), creamStoneMat);
    lotusCap.position.y = 9.12;
    const kalash1 = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), chhatriBrassMat);
    kalash1.position.y = 9.50;
    const kalash2 = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), chhatriBrassMat);
    kalash2.position.y = 9.94;
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.72, 8), chhatriBrassMat);
    spire.position.y = 10.46;
    pav.add(lotusCap, kalash1, kalash2, spire);

    // Warm glowing central hanging temple lantern inside the Chhatri
    const innerChain = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.2, 6), chhatriBrassMat);
    innerChain.position.y = 4.35;
    const innerLantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), chhatriGlowMat);
    innerLantern.position.y = 3.55;
    pav.add(innerChain, innerLantern);

    // Floating sculpted pink lotus blossoms & glowing diyas on the pond surface
    for (let i = 0; i < 8; i++) {
      const la = (i / 8) * Math.PI * 2 + 0.25;
      const lr = 6.2 + (i % 2) * 1.4;
      const lx = Math.cos(la) * lr;
      const lz = Math.sin(la) * lr;
      const blossom = new THREE.Group();
      blossom.position.set(lx, 0.47, lz);
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(0.46, 0.46, 0.03, 10),
        new THREE.MeshStandardMaterial({ name:'hedge', color:0x2e7d47,roughness:.86 })
      );
      blossom.add(pad);
      const flower = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.18, 6), lotusMat);
      flower.rotation.x = Math.PI;
      flower.position.y = 0.09;
      blossom.add(flower);
      if (i % 2 === 0) {
        const fl = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 5), flameMat);
        fl.position.y = 0.16;
        blossom.add(fl);
      }
      parkGroup.add(blossom);
      floatingDiyas.push({ group: blossom, baseY: 0.47, phase: i * 1.1 + side });
    }

    parkGroup.add(pav);
    scene.add(parkGroup);
    parkGroup.cityParts=[addCollider(px,pz,8,8,11.7,true),addCollider(px,pz,19.6,19.6,.98,true)];
  }

  // =========================================================================
  // 7. EXPANDED SOCIETY: 56 DIVERSE BUILDINGS ACROSS 10 ARCHITECTURAL TYPES
  // =========================================================================
  const facadeWindows=[];
  const spawnBuilding = createBuildingFactory({
    facadeWindows,
    templeStoneMat,
    darkCarvedStoneMat,
    warmSandstoneMat,
    redSandstoneMat,
    creamStoneMat,
    goldMat,
    warmGlassMat,
    modernGlassMat,
  });

  const cityBuildings = [
    // --- RAJPATH BOULEVARD (NORTH BLOCK: z = -10 to 6) ---
    { type: 'haveli', x: -19.5, z: -9, rotY: Math.PI / 2, palette: 0 },
    { type: 'wind_palace', x: -19.5, z: 5, rotY: Math.PI / 2, palette: 1 },
    { type: 'courtyard_inn', x: 19.5, z: -9, rotY: -Math.PI / 2, palette: 2 },
    { type: 'lotus_theatre', x: 19.5, z: 5, rotY: -Math.PI / 2, palette: 0 },

    // --- RAJPATH BOULEVARD (CENTRAL BLOCK: z = 36 to 86) ---
    { type: 'clock_tower', x: -19.5, z: 36, rotY: Math.PI / 2, palette: 0 },
    { type: 'sky_garden', x: -19.5, z: 52, rotY: Math.PI / 2, palette: 4 },
    { type: 'heritage_tower', x: -19.5, z: 68, rotY: Math.PI / 2, palette: 1 },
    { type: 'bazaar_shop', x: -19.5, z: 84, rotY: Math.PI / 2, palette: 3 },

    { type: 'library_hall', x: 22.5, z: 40, rotY: -Math.PI / 2, palette: 2 },
    { type: 'signal_spire', x: 20.5, z: 60, rotY: -Math.PI / 2, palette: 5 },
    { type: 'haveli', x: 19.5, z: 76, rotY: -Math.PI / 2, palette: 0 },
    { type: 'tea_house', x: 35, z: 122, rotY: -Math.PI / 2, palette: 2 },

    // --- SOUTHERN RAJPATH BOULEVARD (z = 114 to 156) ---
    { type: 'heritage_tower', x: -20, z: 116, rotY: Math.PI / 2, palette: 2 },
    { type: 'artisan_studio', x: -20, z: 152, rotY: Math.PI / 2, palette: 1 },
    { type: 'modern_villa', x: 20, z: 116, rotY: -Math.PI / 2, palette: 4 },
    { type: 'terrace_mansion', x: 20, z: 152, rotY: -Math.PI / 2, palette: 3 },

    // --- MARKET CROSS-AVENUE (z = 22, facing road) ---
    { type: 'monsoon_baths', x: -35, z: 5, rotY: 0, palette: 0 },
    { type: 'scribes_court', x: -69, z: 5, rotY: 0, palette: 1 },
    { type: 'tea_house', x: -83, z: 5, rotY: 0, palette: 2 },
    { type: 'silk_exchange', x: 35, z: 5, rotY: 0, palette: 2 },
    { type: 'river_inn', x: 69, z: 5, rotY: 0, palette: 3 },
    { type: 'haveli', x: 84, z: 5, rotY: 0, palette: 0 },

    { type: 'bell_foundry', x: -36, z: 39, rotY: Math.PI, palette: 0 },
    { type: 'bazaar_shop', x: -70, z: 39, rotY: Math.PI, palette: 3 },
    { type: 'courtyard_inn', x: -86, z: 39, rotY: Math.PI, palette: 1 },
    { type: 'rail_depot', x: 38, z: 39, rotY: Math.PI, palette: 1 },
    { type: 'bazaar_shop', x: 70, z: 39, rotY: Math.PI, palette: 2 },
    { type: 'modern_villa', x: 85, z: 39, rotY: Math.PI, palette: 4 },

    // --- WEST ARTISAN LANE (x = -54, z = -4 to 128) ---
    { type: 'modern_villa', x: -38, z: -10, rotY: -Math.PI / 2, palette: 4 },
    { type: 'terrace_mansion', x: -70, z: -10, rotY: Math.PI / 2, palette: 0 },
    { type: 'haveli', x: -38, z: 54, rotY: -Math.PI / 2, palette: 1 },
    { type: 'courtyard_inn', x: -38, z: 72, rotY: -Math.PI / 2, palette: 3 },
    { type: 'modern_villa', x: -69, z: 52, rotY: Math.PI / 2, palette: 4 },
    { type: 'artisan_studio', x: -69, z: 70, rotY: Math.PI / 2, palette: 2 },
    { type: 'heritage_tower', x: -38, z: 118, rotY: -Math.PI / 2, palette: 5 },
    { type: 'haveli', x: -70, z: 118, rotY: Math.PI / 2, palette: 0 },
    { type: 'tea_house', x: -38, z: 134, rotY: -Math.PI / 2, palette: 1 },
    { type: 'modern_villa', x: -70, z: 134, rotY: Math.PI / 2, palette: 4 },

    // --- EAST HERITAGE AVENUE (x = +54, z = -4 to 128) ---
    { type: 'terrace_mansion', x: 38, z: -10, rotY: Math.PI / 2, palette: 2 },
    { type: 'modern_villa', x: 70, z: -10, rotY: -Math.PI / 2, palette: 4 },
    { type: 'heritage_tower', x: 38, z: 56, rotY: Math.PI / 2, palette: 0 },
    { type: 'artisan_studio', x: 38, z: 74, rotY: Math.PI / 2, palette: 3 },
    { type: 'haveli', x: 69, z: 52, rotY: -Math.PI / 2, palette: 1 },
    { type: 'terrace_mansion', x: 69, z: 70, rotY: -Math.PI / 2, palette: 5 },
    { type: 'courtyard_inn', x: 38, z: 118, rotY: Math.PI / 2, palette: 2 },
    { type: 'modern_villa', x: 70, z: 118, rotY: -Math.PI / 2, palette: 4 },
    { type: 'artisan_studio', x: 38, z: 134, rotY: Math.PI / 2, palette: 0 },
    { type: 'haveli', x: 70, z: 134, rotY: -Math.PI / 2, palette: 3 },

    // --- GARDEN RING ROAD OUTER BLOCKS (z = 100) ---
    { type: 'tea_house', x: -36, z: 83, rotY: 0, palette: 0 },
    { type: 'bazaar_shop', x: -72, z: 83, rotY: 0, palette: 2 },
    { type: 'clock_tower', x: -86, z: 83, rotY: 0, palette: 1 },
    { type: 'bazaar_shop', x: 36, z: 83, rotY: 0, palette: 1 },
    { type: 'tea_house', x: 72, z: 83, rotY: 0, palette: 3 },
    { type: 'library_hall', x: 88, z: 120, rotY: Math.PI, palette: 0 },
    { type: 'terrace_mansion', x: -86, z: 117, rotY: Math.PI, palette: 2 },
    { type: 'heritage_tower', x: 86, z: 83, rotY: 0, palette: 5 },

    // --- EXPANDED WEST LOTUS BOULEVARD OUTER SOCIETY (x = -104, outer side x = -119) ---
    // Leave the granite approach to Kedarnath clear through the gate at z=13.
    { type: 'modern_villa', x: -117, z: 38, rotY: Math.PI / 2, palette: 4 },
    { type: 'heritage_tower', x: -117, z: 58, rotY: Math.PI / 2, palette: 1 },
    { type: 'terrace_mansion', x: -117, z: 78, rotY: Math.PI / 2, palette: 3 },
    { type: 'bazaar_shop', x: -117, z: 116, rotY: Math.PI / 2, palette: 2 },
    { type: 'courtyard_inn', x: -117, z: 138, rotY: Math.PI / 2, palette: 0 },
    { type: 'artisan_studio', x: -88, z: 138, rotY: -Math.PI / 2, palette: 1 },
    { type: 'modern_villa', x: -88, z: 152, rotY: -Math.PI / 2, palette: 4 },

    // --- EXPANDED EAST SURYA BOULEVARD OUTER SOCIETY (x = +104, outer side x = +119) ---
    { type: 'modern_villa', x: 117, z: 6, rotY: -Math.PI / 2, palette: 4 },
    { type: 'haveli', x: 117, z: 38, rotY: -Math.PI / 2, palette: 2 },
    { type: 'terrace_mansion', x: 117, z: 58, rotY: -Math.PI / 2, palette: 5 },
    { type: 'heritage_tower', x: 117, z: 78, rotY: -Math.PI / 2, palette: 0 },
    { type: 'tea_house', x: 117, z: 116, rotY: -Math.PI / 2, palette: 1 },
    { type: 'bazaar_shop', x: 117, z: 138, rotY: -Math.PI / 2, palette: 3 },
    { type: 'haveli', x: 88, z: 138, rotY: Math.PI / 2, palette: 0 },
    { type: 'terrace_mansion', x: 88, z: 152, rotY: Math.PI / 2, palette: 2 },

    // --- SOUTHERN HERITAGE RING EXPANSION (z = 168, facing southern cross-avenue) ---
    { type: 'haveli', x: -36, z: 154, rotY: 0, palette: 1 },
    { type: 'bazaar_shop', x: -70, z: 154, rotY: 0, palette: 0 },
    { type: 'modern_villa', x: 36, z: 154, rotY: 0, palette: 4 },
    { type: 'tea_house', x: 70, z: 154, rotY: 0, palette: 2 },
    { type: 'courtyard_inn', x: -24, z: 184, rotY: Math.PI, palette: 3 },
    { type: 'heritage_tower', x: -72, z: 184, rotY: Math.PI, palette: 5 },
    { type: 'library_hall', x: 24, z: 184, rotY: Math.PI, palette: 1 },
    { type: 'modern_villa', x: 72, z: 184, rotY: Math.PI, palette: 4 },

    // --- GRAND OUTER WEST & EAST SOCIETY RINGS (x = ±144, inner x = ±128, outer x = ±158) ---
    { type: 'haveli', x: -131, z: 39, rotY: -Math.PI / 2, palette: 2 },
    { type: 'modern_villa', x: -131, z: 58, rotY: -Math.PI / 2, palette: 4 },
    { type: 'terrace_mansion', x: -131, z: 80, rotY: -Math.PI / 2, palette: 0 },
    { type: 'heritage_tower', x: -131, z: 118, rotY: -Math.PI / 2, palette: 3 },
    { type: 'bazaar_shop', x: -131, z: 142, rotY: -Math.PI / 2, palette: 1 },
    { type: 'courtyard_inn', x: -158, z: 36, rotY: Math.PI / 2, palette: 1 },
    { type: 'haveli', x: -158, z: 62, rotY: Math.PI / 2, palette: 0 },
    { type: 'modern_villa', x: -158, z: 84, rotY: Math.PI / 2, palette: 4 },
    { type: 'tea_house', x: -158, z: 118, rotY: Math.PI / 2, palette: 2 },
    { type: 'heritage_tower', x: -158, z: 144, rotY: Math.PI / 2, palette: 5 },

    { type: 'modern_villa', x: 131, z: 39, rotY: Math.PI / 2, palette: 4 },
    { type: 'haveli', x: 131, z: 58, rotY: Math.PI / 2, palette: 1 },
    { type: 'heritage_tower', x: 131, z: 80, rotY: Math.PI / 2, palette: 5 },
    { type: 'terrace_mansion', x: 131, z: 118, rotY: Math.PI / 2, palette: 2 },
    { type: 'artisan_studio', x: 131, z: 142, rotY: Math.PI / 2, palette: 0 },
    { type: 'haveli', x: 158, z: 36, rotY: -Math.PI / 2, palette: 3 },
    { type: 'terrace_mansion', x: 158, z: 62, rotY: -Math.PI / 2, palette: 0 },
    { type: 'bazaar_shop', x: 158, z: 84, rotY: -Math.PI / 2, palette: 2 },
    { type: 'modern_villa', x: 158, z: 118, rotY: -Math.PI / 2, palette: 4 },
    { type: 'courtyard_inn', x: 158, z: 144, rotY: -Math.PI / 2, palette: 1 },

    // --- FAR SOUTH SOCIETY AVENUES (z = 184..210) ---
    { type: 'haveli', x: -22, z: 204, rotY: Math.PI / 2, palette: 0 },
    { type: 'modern_villa', x: 22, z: 204, rotY: -Math.PI / 2, palette: 4 },
    { type: 'bazaar_shop', x: -116, z: 184, rotY: Math.PI, palette: 1 },
    { type: 'haveli', x: 116, z: 184, rotY: Math.PI, palette: 2 },
    { type: 'terrace_mansion', x: -37, z: 206, rotY: 0, palette: 3 },
    { type: 'heritage_tower', x: 37, z: 206, rotY: 0, palette: 5 },
  ];

  cityBuildings.forEach((b) => spawnBuilding(scene, addCollider, b));

  // =========================================================================
  // 7B. 600m SOCIETY EXPANSION: NEW ROADS, 10 NEW BUILDING TYPES, PLAYGROUNDS & PROPS
  // =========================================================================
  // Extend Rajpath Boulevard far south to z = +500m (total city length > 570m!)
  const extRoad = new THREE.Mesh(new THREE.PlaneGeometry(14, 310), roadMainMat);
  extRoad.rotation.x = -Math.PI / 2;
  extRoad.position.set(0, 0.012, 345);
  extRoad.receiveShadow = true;
  scene.add(extRoad);

  for (const side of [-1, 1]) {
    for (const [lo,hi] of [[192,234],[246,286],[354,394],[406,474],[486,500]]) {
      addFootpath(side * 9.7, (lo+hi)/2, 5.4, hi-lo, 'vertical');
    }
  }

  // New Grand Southern Cross-Avenues (z = 240, 320, 400, 480) spanning 520m wide!
  for (const cz of [240, 320, 400, 480]) {
    const cRoad = new THREE.Mesh(new THREE.PlaneGeometry(12, 520), roadCrossMat);
    cRoad.rotation.z = Math.PI/2;
    cRoad.rotation.x = -Math.PI / 2;
    cRoad.position.set(0, 0.015, cz);
    cRoad.receiveShadow = true;
    scene.add(cRoad);
    const cJunc = new THREE.Mesh(new THREE.PlaneGeometry(14.4, 12.6), intersectionMat);
    cJunc.rotation.x = -Math.PI / 2;
    cJunc.position.set(0, 0.032, cz);
    scene.add(cJunc);
    // Leave openings for traffic, with flush junctions across each north-south lane.
    for(const sign of [-1,1]) {
      let start=cz===320?23.75:12.4;
      for(const lane of [54,104,144,192,248]) {
        const width=lane-5-start;
        for (const side of [-1,1]) {
          addFootpath(sign*(start+width/2),cz+side*8.1,width,4.2,'horizontal');
        }
        const junction=new THREE.Mesh(new THREE.PlaneGeometry(10.1,12.1),intersectionMat);
        junction.rotation.x=-Math.PI/2;
        junction.position.set(sign*lane,.034,cz);
        junction.receiveShadow=true;
        scene.add(junction);
        start=lane+5;
      }
    }
  }

  // New Outer Residential Avenues (x = ±192, ±248) running the full length of the expanded society!
  for (const sx of [-248, -192, 192, 248]) {
    const sRoad = new THREE.Mesh(new THREE.PlaneGeometry(10, 490), sideRoadMat);
    sRoad.rotation.x = -Math.PI / 2;
    sRoad.position.set(sx, 0.014, 245);
    sRoad.receiveShadow = true;
    scene.add(sRoad);
  }
  for (const sx of [-144, -104, -54, 54, 104, 144]) {
    const sExt = new THREE.Mesh(new THREE.PlaneGeometry(10, 310), sideRoadMat);
    sExt.rotation.x = -Math.PI / 2;
    sExt.position.set(sx, 0.014, 340);
    sExt.receiveShadow = true;
    scene.add(sExt);
  }

  // 70+ New Standalone Houses & 10 New Building Types filling the 600m x 560m society!
  const newSocietyBuildings = [
    // South Rajpath Boulevard Hero Civic & Residential Strip (z = 212..470)
    { type: 'community_hall', x: -24, z: 222, rotY: Math.PI / 2, palette: 0 },
    { type: 'school_campus', x: 25, z: 222, rotY: -Math.PI / 2, palette: 2 },
    { type: 'clinic_center', x: -23, z: 264, rotY: Math.PI / 2, palette: 4 },
    { type: 'market_pavilion', x: 22, z: 262, rotY: -Math.PI / 2, palette: 1 },
    { type: 'apartment_block', x: -24, z: 298, rotY: Math.PI / 2, palette: 0 },
    { type: 'observatory_tower', x: 24, z: 298, rotY: -Math.PI / 2, palette: 2 },
    { type: 'courtyard_bungalow', x: -24, z: 344, rotY: Math.PI / 2, palette: 1 },
    { type: 'stepped_duplex', x: 24, z: 344, rotY: -Math.PI / 2, palette: 4 },
    { type: 'kerala_villa', x: -24, z: 374, rotY: Math.PI / 2, palette: 3 },
    { type: 'garden_cottage', x: 24, z: 374, rotY: -Math.PI / 2, palette: 2 },
    { type: 'apartment_block', x: -24, z: 424, rotY: Math.PI / 2, palette: 5 },
    { type: 'school_campus', x: 25, z: 424, rotY: -Math.PI / 2, palette: 0 },
    { type: 'community_hall', x: -24, z: 458, rotY: Math.PI / 2, palette: 2 },
    { type: 'clinic_center', x: 24, z: 458, rotY: -Math.PI / 2, palette: 4 },
  ];

  // Auto-populate residential standalone-house neighborhoods across the wide 600m x 560m grid!
  const houseTypes = [
    'courtyard_bungalow', 'stepped_duplex', 'garden_cottage', 'kerala_villa',
    'apartment_block', 'haveli', 'modern_villa', 'terrace_mansion', 'courtyard_inn', 'artisan_studio',
  ];
  houseTypes.push('wind_palace','monsoon_baths','sky_garden','lotus_theatre','bell_foundry',
    'river_inn','silk_exchange','signal_spire','rail_depot','scribes_court');
  // The four grid roads carry traffic. The old diagonal strips crossed
  // the pond, pavilion and inhabited blocks without connecting to a junction.
  const square=new THREE.Group();
  square.name='LotusSquare';
  square.position.z=320;
  scene.add(square);
  function stone(geo,material,y,x=0,z=0){
    const mesh=new THREE.Mesh(geo,material);
    mesh.position.set(x,y,z);
    mesh.receiveShadow=true;
    mesh.castShadow=y>.3;
    square.add(mesh);
    return mesh;
  }
  function band(inner,outer,y,mat,start=0,arc=Math.PI*2){
    const m=stone(new THREE.RingGeometry(inner,outer,Math.max(4,Math.ceil(arc*16)),1,start,arc),mat,y);
    m.rotation.x=-Math.PI/2;
  }
  const asphalt=makePBR({color:0x474655,roughness:.89});
  // Pave the shoulders swept by the long buses as they turn onto the ring.
  for(const sign of [-1,1])for(const side of [-1,1]){
    const apron=new THREE.Shape();
    apron.moveTo(0,0);
    apron.lineTo(18,0);
    apron.bezierCurveTo(16,6,7,11,7,18);
    apron.lineTo(0,18);apron.closePath();
    const g=new THREE.ShapeGeometry(apron).rotateX(-Math.PI/2);
    g.scale(side,1,-sign);
    if(side===sign){
      const idx=g.index.array;
      for(let j=0;j<idx.length;j+=3)[idx[j],idx[j+1]]=[idx[j+1],idx[j]];
    }
    stone(g,asphalt,.039,0,sign*16);
    // Follow the bend with a raised pavement rather than a dead end at the lawn.
    const curb=new THREE.Shape();
    curb.moveTo(7.06,18);
    curb.bezierCurveTo(7.06,11,16.06,6,18.06,0);
    curb.lineTo(22,0);curb.bezierCurveTo(20,6,12.4,11,12.4,18);curb.closePath();
    const paving=new THREE.ExtrudeGeometry(curb,{depth:.23,bevelEnabled:false});
    paving.rotateX(-Math.PI/2);
    const pathMesh=stone(paving,creamStoneMat,0,0,sign*16);
    for(let i=0;i<18;i++){
      const t=(i+.5)/18,q=1-t;
      const inner=18.06*q**3+3*16.06*q*q*t+3*7.06*q*t*t+7.06*t**3;
      const outer=22*q**3+3*20*q*q*t+3*12.4*q*t*t+12.4*t**3;
      const dz=16+18*q*q*t+33*q*t*t+18*t**3;
      walkablePlatforms.push({minX:Math.min(side*inner,side*outer),maxX:Math.max(side*inner,side*outer),
        minZ:320+sign*dz-.55,maxZ:320+sign*dz+.55,y:.23});
    }
    pathMesh.scale.set(side,1,-sign);
  }
  band(15.9,23.8,.045,asphalt);
  band(16.36,16.5,.052,stripeMat);
  for(let i=0;i<4;i++)band(23.42,23.6,.052,stripeMat,i*Math.PI/2+.33,.91);
  for(let i=0;i<48;i++)band(19.93,20.07,.055,stripeMat,i*Math.PI/24,.066);
  stone(new THREE.CylinderGeometry(16,16.2,.24,96),plazaMat,.12);
  band(15.45,16,.245,redSandstoneMat);
  band(14.9,15.1,.248,brassMat);
  band(4.7,5.2,.248,redSandstoneMat);
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16;
    stone(new THREE.BoxGeometry(.32,.02,1.1),redSandstoneMat,.25,13.7*Math.sin(a),13.7*Math.cos(a)).rotation.y=a;
  }
  // A stepped, fluted sandstone beacon with a lotus crown.
  for(const [rt,rb,h,y,mat] of [
    [4,4.3,.35,.415,redSandstoneMat],[3.5,3.8,.38,.78,creamStoneMat],
    [2.75,3,.6,1.27,redSandstoneMat],[2.9,2.9,.17,1.655,brassMat],
    [1.38,2.15,6.3,4.89,warmSandstoneMat],[1.7,1.46,.36,8.22,brassMat],
    [2.45,1.65,.68,8.74,redSandstoneMat],[2.6,2.6,.2,9.18,creamStoneMat],
    [1.85,2.35,.34,9.45,brassMat],[.34,.75,1.55,10.38,warmGlassMat]
  ])stone(new THREE.CylinderGeometry(rt,rb,h,16),mat,y);
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8,x=Math.sin(a),z=Math.cos(a);
    const rib=stone(new THREE.CylinderGeometry(.085,.15,6.33,8),creamStoneMat,4.88,x*1.76,z*1.76);
    rib.rotation.set(-.12,a,0,'YXZ');
    const petal=stone(new THREE.SphereGeometry(1,12,8),i%2?goldMat:redSandstoneMat,10.19,x*1.42,z*1.42);
    petal.scale.set(.32,i%2?1.02:.86,.21);
    petal.rotation.set(.52,a,0,'YXZ');
  }
  stone(new THREE.OctahedronGeometry(1.06),goldMat,11.5).scale.y=1.4;
  square.updateMatrixWorld(true);
  bake(square,true,false);
  square.cityCollider=addCollider(0,320,5.45,5.45,13);
  for(let i=-15;i<=15;i++){
    const span=Math.sqrt(256-i*i);
    walkablePlatforms.push({minX:-span,maxX:span,minZ:319.48+i,maxZ:320.52+i,y:.24});
  }

  // Organic Randomized Neighborhood Clusters (natural jitter, varied angles & open pocket parks — ZERO square grid!)
  const placedOrganic = [];
  function isOrganicClear(x, z, minGap = 20) {
    // Keep main roads, cross avenues, roundabout & playgrounds clean
    if (Math.abs(x) < 18 || newSocietyBuildings.some(b=>Math.hypot(x-b.x,z-b.z)<19)) return false;
    if (Math.hypot(x, z - 320) < 28) return false;
    if (Math.abs(z - 240) < 16 || Math.abs(z - 320) < 16 || Math.abs(z - 400) < 16 || Math.abs(z - 480) < 16) return false;
    if (Math.abs(Math.abs(x) - 54) < 14 || Math.abs(Math.abs(x) - 104) < 14 || Math.abs(Math.abs(x) - 144) < 14 || Math.abs(Math.abs(x) - 192) < 14 || Math.abs(Math.abs(x) - 248) < 14) return false;
    // Leave big open green spaces for both Community Playgrounds & Badminton Court
    if (Math.abs(Math.abs(x) - 76) < 22 && Math.abs(z - 280) < 22) return false;
    if (Math.abs(x + 46) < 16 && Math.abs(z - 280) < 18) return false;
    // Exclude relocated Bal Vatika Playing Parks (±124, 218) & Lotus Ponds (±79, 208)
    if (Math.abs(x) >= 110 && Math.abs(x) <= 138 && z >= 205 && z <= 231) return false;
    if (Math.abs(x) >= 64 && Math.abs(x) <= 94 && z >= 192 && z <= 224) return false;
    for (const b of placedOrganic) {
      if (Math.hypot(x - b.x, z - b.z) < minGap) return false;
    }
    return true;
  }

  let hIdx = 0;
  for (let attempt = 0; attempt < 900 && placedOrganic.length < 72; attempt++) {
    // Cluster around 6 organic neighborhood centers rather than uniform square rows
    const clusterCenters = [
      [-165, 225], [165, 225], [-125, 360], [125, 360],
      [-218, 355], [218, 355], [-82, 438], [82, 438],
      [-172, 445], [172, 445], [-218, 265], [218, 265],
    ];
    const [ccx, ccz] = clusterCenters[attempt % clusterCenters.length];
    const ang = rand() * Math.PI * 2;
    const rad = 8 + rand() * 58;
    const bx = ccx + Math.cos(ang) * rad;
    const bz = ccz + Math.sin(ang) * rad;
    if (Math.abs(bx) > 258 || bz < 208 || bz > 498) continue;
    if (!isOrganicClear(bx, bz, 22)) continue;

    // Face roughly toward the roundabout/center with natural organic street rotation jitter!
    const faceAngle = Math.atan2(-bx, 320 - bz) + (rand() - 0.5) * 0.85;
    const snappedRot = Math.round(faceAngle / (Math.PI / 8)) * (Math.PI / 8);
    const tName = rand() < 0.08 ? 'market_pavilion' : houseTypes[hIdx % houseTypes.length];
    const b = { type: tName, x: bx, z: bz, rotY: snappedRot, palette: hIdx % 6 };
    placedOrganic.push(b);
    newSocietyBuildings.push(b);
    hIdx++;
  }
  newSocietyBuildings.forEach((b) => spawnBuilding(scene, addCollider, b));

  // =========================================================================
  // 7C. COMMUNITY PLAYGROUNDS, SPORTS COURT & VIBRANT STREET PROPS
  // =========================================================================
  const pgRedMat = makePBR({ color: 0xd94b3d, roughness: 0.48, metalness: 0.18 });
  const pgBlueMat = makePBR({ color: 0x2e86de, roughness: 0.48, metalness: 0.18 });
  const pgYellowMat = makePBR({ color: 0xf4c430, roughness: 0.45, metalness: 0.18 });
  const pgGreenMat = makePBR({ color: 0x3eb489, roughness: 0.50, metalness: 0.15 });
  const pgSteelMat = makePBR({ color: 0xbac4cf, roughness: 0.35, metalness: 0.80 });
  const pgWoodMat = makePBR({ name:'wood', color: 0x8f5d38, roughness: 0.82, metalness: 0.04 });

  function buildPlayground(cx, cz) {
    const pg = new THREE.Group();
    pg.position.set(cx, 0, cz);

    // Rubberized sandstone play-court pad + low border curb
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(28, 0.16, 28),
      makePBR({ color: 0xd9b382, roughness: 0.90, metalness: 0.02 })
    );
    pad.position.y = 0.08;
    pad.receiveShadow = true;
    pg.add(pad);
    const innerMat = new THREE.Mesh(
      new THREE.BoxGeometry(18, 0.19, 18),
      makePBR({ color: 0x4ca66b, roughness: 0.92, metalness: 0.01 })
    );
    innerMat.position.y = 0.095;
    innerMat.receiveShadow = true;
    pg.add(innerMat);
    walkablePlatforms.push({ minX: cx - 14.2, maxX: cx + 14.2, minZ: cz - 14.2, maxZ: cz + 14.2, y: 0.19 });

    // 1. Dual-Bay Swing Set
    const swing = new THREE.Group();
    swing.position.set(-5.5, 0.19, -4.5);
    const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 5.2, 8), pgSteelMat);
    topBar.rotation.z = Math.PI / 2;
    topBar.position.y = 3.2;
    swing.add(topBar);
    for (const sx of [-2.4, 2.4]) {
      for (const sz of [-0.9, 0.9]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.4, 8), pgRedMat);
        leg.position.set(sx, 1.6, sz * 0.55);
        leg.rotation.x = sz > 0 ? -0.28 : 0.28;
        leg.castShadow = true;
        swing.add(leg);
      }
    }
    for (const seatX of [-1.0, 1.0]) {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.08, 0.42), pgYellowMat);
      seat.position.set(seatX, 0.85, 0);
      swing.add(seat);
      for (const cx2 of [-0.34, 0.34]) {
        const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 2.35, 5), pgSteelMat);
        chain.position.set(seatX + cx2, 2.02, 0);
        swing.add(chain);
      }
    }
    pg.add(swing);

    // 2. Tall Slide Tower with Ladder & Chute
    const slide = new THREE.Group();
    slide.position.set(5.2, 0.19, -4.0);
    const plat = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.18, 2.0), pgBlueMat);
    plat.position.y = 2.6;
    slide.add(plat);
    for (const lx of [-0.9, 0.9]) {
      for (const lz of [-0.9, 0.9]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.6, 8), pgYellowMat);
        post.position.set(lx, 1.8, lz);
        post.castShadow = true;
        slide.add(post);
      }
    }
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.75, 1.2, 4), pgRedMat);
    canopy.rotation.y = Math.PI / 4;
    canopy.position.y = 4.1;
    slide.add(canopy);
    const chute = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.14, 4.4), pgYellowMat);
    chute.position.set(0, 1.38, 2.75);
    chute.rotation.x = 0.54;
    chute.castShadow = true;
    slide.add(chute);
    pg.add(slide);

    // 3. Seesaw / Teeter-Totter
    const seesaw = new THREE.Group();
    seesaw.position.set(-4.8, 0.19, 4.6);
    const fulcrum = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.72, 6), pgBlueMat);
    fulcrum.position.y = 0.36;
    seesaw.add(fulcrum);
    const plank = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.14, 0.42), pgRedMat);
    plank.position.y = 0.78;
    plank.rotation.z = 0.18;
    seesaw.add(plank);
    pg.add(seesaw);

    // 4. Spinning Merry-Go-Round
    const mgr = new THREE.Group();
    mgr.position.set(5.2, 0.19, 4.8);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.18, 16), pgGreenMat);
    disc.position.y = 0.25;
    mgr.add(disc);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 1.25, 10), pgYellowMat);
    hub.position.y = 0.78;
    mgr.add(hub);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const bar = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.05, 6, 12, Math.PI * 0.65), pgSteelMat);
      bar.rotation.y = a;
      bar.position.y = 0.45;
      mgr.add(bar);
    }
    pg.add(mgr);

    // 5. Park Benches & Perimeter Fence Posts
    for (const bx of [-11.5, 11.5]) {
      const bench = new THREE.Group();
      bench.position.set(bx, 0.19, 0);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.12, 2.6), pgWoodMat);
      seat.position.y = 0.52;
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.55, 2.6), pgWoodMat);
      back.position.set(bx > 0 ? 0.32 : -0.32, 0.92, 0);
      bench.add(seat, back);
      pg.add(bench);
    }
    pg.userData.breakable="park";pg.cityCollider=propBounds(cx,cz,17,14,4);
    scene.add(pg);
  }
  buildPlayground(-76, 280);
  buildPlayground(76, 280);

  // West court sits clear of the side road and the fountain terrace.
  const court = new THREE.Group();
  court.position.set(-40.7, 0.10, 280);
  const cSurface = new THREE.Mesh(
    new THREE.BoxGeometry(10.5, 0.10, 18.0),
    makePBR({ color: 0x2c6f8a, roughness: 0.78, metalness: 0.06 })
  );
  cSurface.receiveShadow = true;
  court.add(cSurface);
  const lineMat = new THREE.MeshStandardMaterial({ color: 0xffffff,roughness:.7 });
  for (const lx of [-4.6, 4.6]) {
    const ln = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 16.5), lineMat);
    ln.rotation.x = -Math.PI / 2;
    ln.position.set(lx, 0.06, 0);
    court.add(ln);
  }
  const net = new THREE.Mesh(
    new THREE.PlaneGeometry(9.6, 1.0),
    new THREE.MeshBasicMaterial({ color: 0xeef5ff, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
  );
  net.position.set(0, 1.4, 0);
  court.add(net);
  for (const nx of [-4.8, 4.8]) {
    const np = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.9, 6), pgSteelMat);
    np.position.set(nx, 0.95, 0);
    court.add(np);
  }
  scene.add(court);

  // Roadside Bazaar Stalls & Parked Heritage Auto-Rickshaws along Rajpath & Market Avenues
  const rickYellowMat = makePBR({ color: 0xf4c430, roughness: 0.40, metalness: 0.25 });
  const rickGreenMat = makePBR({ color: 0x1e8449, roughness: 0.42, metalness: 0.25 });
  const tireMat = makePBR({ name:'rubber', color: 0x1b1c20, roughness: 0.88, metalness: 0.05 });

  const carGlassMat = new THREE.MeshStandardMaterial({ name:'carGlassMat', color: 0x182538, roughness: 0.12, metalness: 0, emissive: 0x142840, emissiveIntensity: 0.35 });
  const tailLightMat = new THREE.MeshBasicMaterial({ color: 0xff2b3a });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe6edf5, roughness: 0.18, metalness: 0.9 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x2c2420, roughness: 0.82 });
  const trafficVehicles = [];

  function buildWheel(r = 0.26, w = 0.16) {
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 16), tireMat);
    tire.rotation.z = Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.62, r * 0.62, w + 0.02, 10), chromeMat);
    rim.rotation.z = Math.PI / 2;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.22, r * 0.22, w + 0.04, 8), rickYellowMat);
    hub.rotation.z = Math.PI / 2;
    wg.add(tire, rim, hub);
    return wg;
  }

  // Sculpted High-Detail Anime Auto-Rickshaw (rounded front cowl, glass windshield, canopy frame, handlebars, spoked wheels)
  function createDetailedAutoRickshaw(x, z, rotY = 0) {
    const r = new THREE.Group();
    r.position.set(x, 0.02, z);
    r.rotation.y = rotY;
    // Rounded green lower chassis + curved front cowl
    const floorPan = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.22, 2.55), rickGreenMat);
    floorPan.position.y = 0.38;
    floorPan.castShadow = true;
    const rearBody = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.68, 1.35), rickGreenMat);
    rearBody.position.set(0, 0.72, -0.58);
    rearBody.castShadow = true;
    const frontCowl = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.72, 0.88, 14, 1, false, 0, Math.PI), rickGreenMat);
    frontCowl.rotation.y = Math.PI / 2;
    frontCowl.position.set(0, 0.68, 0.65);
    frontCowl.castShadow = true;
    // Rounded yellow canopy roof + chrome support pillars + sloped glass windshield
    const canopyTop = new THREE.Mesh(new THREE.CylinderGeometry(0.71, 0.73, 2.28, 14, 1, false, 0, Math.PI), rickYellowMat);
    canopyTop.rotation.x = Math.PI / 2;
    canopyTop.rotation.z = Math.PI / 2;
    canopyTop.scale.set(1, 0.56, 1);
    canopyTop.position.set(0, 1.72, -0.10);
    canopyTop.castShadow = true;
    const windshield = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 0.64), carGlassMat);
    windshield.position.set(0, 1.38, 0.96);
    windshield.rotation.x = -0.22;
    const seatBench = new THREE.Mesh(new THREE.BoxGeometry(1.20, 0.32, 0.55), seatMat);
    seatBench.position.set(0, 0.78, -0.78);
    const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.68, 8), chromeMat);
    handlebar.rotation.z = Math.PI / 2;
    handlebar.position.set(0, 1.05, 0.68);
    for (const sx of [-0.66, 0.66]) {
      const pFront = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.78, 8), chromeMat);
      pFront.position.set(sx, 1.36, 0.82);
      const pBack = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.78, 8), chromeMat);
      pBack.position.set(sx, 1.36, -1.08);
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.10, 0.06), tailLightMat);
      tail.position.set(sx * 0.75, 0.72, -1.27);
      r.add(pFront, pBack, tail);
    }
    const headlamp = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), chhatriGlowMat);
    headlamp.position.set(0, 0.78, 1.32);
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.10, 0.14), chromeMat);
    bumper.position.set(0, 0.38, 1.28);
    r.add(floorPan, rearBody, frontCowl, canopyTop, windshield, seatBench, handlebar, headlamp, bumper);
    const wF = buildWheel(0.24, 0.15);
    wF.position.set(0, 0.24, 0.96);
    const wL = buildWheel(0.25, 0.16);
    wL.position.set(-0.68, 0.25, -0.82);
    const wR = buildWheel(0.25, 0.16);
    wR.position.set(0.68, 0.25, -0.82);
    r.add(wF, wL, wR);
    scene.add(r);
    return { group: r, wheels: [wF, wL, wR] };
  }

  // Sculpted High-Detail Anime Sedan Car (sloped glass, cabin, side mirrors, alloy rims, glowing headlights & taillights)
  function createDetailedCar(x, z, rotY = 0, paintHex = 0xd94336) {
    const c = new THREE.Group();
    c.position.set(x, 0.02, z);
    c.rotation.y = rotY;
    const paintMat = makePBR({ color: paintHex, roughness: 0.26, metalness: 0.55 });
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.58, 4.25), paintMat);
    chassis.position.y = 0.58;
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.58, 2.15), paintMat);
    cabin.position.set(0, 1.12, -0.18);
    cabin.castShadow = true;
    const wShield = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.56, 0.08), carGlassMat);
    wShield.position.set(0, 1.10, 0.96);
    wShield.rotation.x = -0.58;
    const rGlass = new THREE.Mesh(new THREE.BoxGeometry(1.50, 0.52, 0.08), carGlassMat);
    rGlass.position.set(0, 1.10, -1.32);
    rGlass.rotation.x = 0.56;
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(1.70, 0.42, 1.72), carGlassMat);
    sideGlass.position.set(0, 1.12, -0.18);
    const fBumper = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.20, 0.28), chromeMat);
    fBumper.position.set(0, 0.36, 2.08);
    const rBumper = fBumper.clone();
    rBumper.position.z = -2.08;
    for (const sx of [-1, 1]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.08), chhatriGlowMat);
      hl.position.set(sx * 0.62, 0.68, 2.13);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.08), tailLightMat);
      tl.position.set(sx * 0.62, 0.68, -2.13);
      const mir = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.14), paintMat);
      mir.position.set(sx * 1.00, 0.98, 0.72);
      c.add(hl, tl, mir);
    }
    const wheels = [];
    for (const [wx, wz] of [[-0.94, 1.32], [0.94, 1.32], [-0.94, -1.32], [0.94, -1.32]]) {
      const w = buildWheel(0.34, 0.22);
      w.position.set(wx, 0.34, wz);
      c.add(w);
      wheels.push(w);
    }
    c.add(chassis, cabin, wShield, rGlass, sideGlass, fBumper, rBumper);
    scene.add(c);
    return { group: c, wheels };
  }

  function addAutoRickshaw(x, z, rotY = 0) {
    createDetailedAutoRickshaw(x, z, rotY);
    addCollider(x, z, 1.5, 2.6, 2.0, false);
  }

  // Spawn Live Moving High-Poly Sculpted Indian Traffic (8 cars + 8 scooters/bikes + 4 buses + 3 trucks + 2 rickshaws = 25 distinct archetypes!)
  const trafficSpecs = [
    { kind: 'car',   type: 0, laneX:  4.0, z:  16, dir: -1, speed: 7.4 }, // EV Coupe-SUV
    { kind: 'two',   type: 0, laneX: -2.8, z:  34, dir:  1, speed: 7.1 }, // Pod EV Scooter
    { kind: 'bus',   type: 0, laneX:  4.0, z:  54, dir: -1, speed: 5.7 }, // City Transit Bus
    { kind: 'car',   type: 1, laneX: -4.0, z:  72, dir:  1, speed: 6.4 }, // Urban Microcar
    { kind: 'two',   type: 6, laneX:  2.8, z:  90, dir: -1, speed: 8.8 }, // Retro Cruiser Bike
    { kind: 'truck', type: 0, laneX: -4.0, z: 109, dir:  1, speed: 5.3 }, // Mini-Truck Tempo
    { kind: 'car',   type: 3, laneX:  4.0, z: 128, dir: -1, speed: 7.8 }, // Executive Sedan
    { kind: 'two',   type: 1, laneX: -2.8, z: 146, dir:  1, speed: 6.7 }, // Family Step-Through Scooter
    { kind: 'erick',          laneX:  4.0, z: 164, dir: -1, speed: 5.2 }, // Electric E-Rickshaw
    { kind: 'car',   type: 4, laneX: -4.0, z: 182, dir:  1, speed: 7.6 }, // Sporty Hatchback
    { kind: 'two',   type: 2, laneX:  2.8, z: 200, dir: -1, speed: 7.5 }, // Maxi-Scooter
    { kind: 'bus',   type: 1, laneX: -4.0, z: 220, dir:  1, speed: 5.9 }, // Electric AC Feeder Bus
    { kind: 'car',   type: 5, laneX:  4.0, z: 239, dir: -1, speed: 6.9 }, // Rugged 4x4 SUV
    { kind: 'two',   type: 3, laneX: -2.8, z: 257, dir:  1, speed: 6.5 }, // Retro Classic Scooter
    { kind: 'truck', type: 1, laneX:  4.0, z: 277, dir: -1, speed: 5.1 }, // Highway Cargo Truck
    { kind: 'car',   type: 2, laneX: -4.0, z: 296, dir:  1, speed: 6.1 }, // Sliding-Door Micro-Van
    { kind: 'two',   type: 7, laneX:  2.8, z: 314, dir: -1, speed: 9.0 }, // Streetfighter Bike
    { kind: 'bus',   type: 2, laneX: -4.0, z: 334, dir:  1, speed: 6.2 }, // Highway Sleeper Coach
    { kind: 'car',   type: 6, laneX:  4.0, z: 354, dir: -1, speed: 7.2 }, // 7-Seat Family SUV
    { kind: 'two',   type: 4, laneX: -2.8, z: 372, dir:  1, speed: 6.3 }, // Utility EV Delivery Scooter
    { kind: 'rick',           laneX:  4.0, z: 390, dir: -1, speed: 5.2 }, // Classic Auto-Rickshaw
    { kind: 'car',   type: 7, laneX: -4.0, z: 408, dir:  1, speed: 6.6 }, // Heritage Classic Sedan
    { kind: 'two',   type: 5, laneX:  2.8, z: 426, dir: -1, speed: 6.9 }, // Adventure Commuter Scooter
    { kind: 'bus',   type: 3, laneX: -4.0, z: 446, dir:  1, speed: 5.6 }, // Heritage School Bus
    { kind: 'truck', type: 2, laneX:  4.0, z: 465, dir: -1, speed: 5.0 }, // Stainless Tanker Truck
  ];
  const riderUpdaters = [];
  trafficSpecs.forEach((s, i) => {
    const ry = s.dir > 0 ? 0 : Math.PI;
    const v =
      s.kind === 'car'   ? createDetailedCarByType(scene, s.type, s.laneX, s.z, ry, s.color ?? null) :
      s.kind === 'two'   ? createDetailedTwoWheeler(scene, s.type, s.laneX, s.z, ry, s.color ?? null) :
      s.kind === 'bus'   ? createDetailedBus(scene, s.type, s.laneX, s.z, ry, s.color ?? null) :
      s.kind === 'truck' ? createDetailedTruck(scene, s.type, s.laneX, s.z, ry, s.color ?? null) :
                           createIndianRickshaw(scene, s.laneX, s.z, ry, s.kind === 'erick');
    if (v.kind === 'scooter' || v.kind === 'bike') {
      v.group.userData.hasRider=true;
      riderUpdaters.push(attachIndianRider(v.group, v.kind, i));
    }
    trafficVehicles.push({ ...v, typeCode:s.kind, dir: s.dir, speed: s.speed });
  });



  const autoSpots = [
    [5.8, 62, 0], [-5.8, 124, Math.PI], [5.8, 202, 0],
    [-5.8, 256, Math.PI], [5.8, 336, 0], [-5.8, 412, Math.PI],
  ];
  autoSpots.forEach(([x, z, r]) => addAutoRickshaw(x, z, r));

  // =========================================================================
  // 8. HERITAGE STREET LAMPS ALONG THE ENTIRE BOULEVARD
  // =========================================================================
  const lightFestival = decorateRajpath(scene, creamStoneMat, redSandstoneMat, brassMat, skyTime, addCollider);
  const lampPostMat = new THREE.MeshStandardMaterial({ metalness:.77,roughness:.44, color: 0x322b30 });
  function createHeritageLamp(x, z, addPointLight = false) {
    const lamp = new THREE.Group();
    lamp.userData.breakable='lamp';
    lamp.position.set(x, 0.22, z);

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 0.8, 8), redSandstoneMat);
    plinth.position.y = 0.4;
    lamp.add(plinth);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 5.2, 8), lampPostMat);
    pole.position.y = 3.2;
    pole.castShadow = true;
    lamp.add(pole);

    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.22, 0.74, 6), warmGlassMat);
    lantern.position.y = 6.0;
    lamp.add(lantern);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.45, 6), brassMat);
    cap.position.y = 6.55;
    lamp.add(cap);

    if (addPointLight) {
      const pt = new THREE.PointLight(0xffbd63, 18, 26, 1.6);
      pt.position.y = 5.9;
      lamp.add(pt);
      streetLights.push(pt);
    }
    scene.add(lamp);
  }

  for (let z = -14; z <= 156; z += 18) {
    if (Math.abs(z - 22) < 9 || Math.abs(z - 100) < 9) continue;
    createHeritageLamp(-8.2, z, z === -14 || z === 40 || z === 76 || z === 130);
    createHeritageLamp(8.2, z, z === 4 || z === 58 || z === 112 || z === 148);
  }
  // Streetlamps extending all along southern Rajpath Boulevard (z = 178..490)
  for (let z = 178; z <= 490; z += 26) {
    if (Math.abs(z - 240) < 9 || Math.abs(z - 320) < 35 || Math.abs(z - 400) < 9 || Math.abs(z - 480) < 9) continue;
    createHeritageLamp(-8.2, z, false);
    createHeritageLamp(8.2, z, false);
  }

  // =========================================================================
  // 9. FORTNITE / ANIME STYLIZED SCULPTED VOLUMETRIC TREES & SWAYING GRASS
  // =========================================================================
  // These later-built plazas reserve land, not solid walls. Share the same
  // footprints with the house generator and grass/flower placement.
  const courtyards=[-1,1].flatMap(side=>[
    {minX:side*79-11,maxX:side*79+11,minZ:197,maxZ:219},
    {minX:side*124-14,maxX:side*124+14,minZ:204,maxZ:232}
  ]);
  buildDetailedDistrictBuildings(scene, addCollider, getTerrainHeight,colliders,courtyards);
  const district=buildNeighborhoods(scene,colliders,addCollider,walkablePlatforms,mulberry32(301),courtyards);
  const plantingExclusions=[...district.paving,...courtyards,
    ...[-76,76].map(x=>({minX:x-14,maxX:x+14,minZ:266,maxZ:294})),
    {minX:-46,maxX:-35.4,minZ:271,maxZ:289}
  ];
  // Keep the streamed grass and wildflower placement queries local to one cell.
  const vegetationCells=new Map();
  const vegetationKey=(x,z)=>Math.floor(x/16)*128+Math.floor(z/16);
  function reserveGround(c) {
    for(let x=Math.floor((c.minX-7)/16);x<=Math.floor((c.maxX+7)/16);x++)
      for(let z=Math.floor((c.minZ-7)/16);z<=Math.floor((c.maxZ+7)/16);z++){
        const key=x*128+z;
        if(!vegetationCells.has(key))vegetationCells.set(key,[]);
        vegetationCells.get(key).push(c);
      }
  }
  [...plantingExclusions,...colliders].forEach(reserveGround);
  // The raised temple path is built after vegetation. Reserve its full width now.
  const onTempleWalk=(x,z,pad)=>Math.abs(x+118)<6.45+pad && z>-15-pad && z<15+pad;
  function isClearForVegetation(x, z, pad = 2.0) {
    if(onTempleWalk(x,z,pad))return false;
    // Keep roads, all society footpaths, intersections, Taj Mahal promenade & expanded temple plaza clean
    if(x>251.5-pad && x<siteBounds.maxX+pad && Math.abs(z-site.z)<79+pad)return false;
    if (Math.hypot(x,z-320)<26.9+pad || (Math.abs(x)<16+pad && Math.abs(z-320)<34+pad)) return false;
    if (Math.abs(x) < 12.8 + pad && z > -64 && z < 510) return false;
    if (z > 0 && [54,104,144,192,248].some(lane => Math.abs(Math.abs(x)-lane)<7+pad)) return false;
    if ([240,320,400,480].some(cross => Math.abs(z-cross)<10.2+pad)) return false;
    if (Math.abs(z - 22) < 10.6 + pad && Math.abs(x) < 164) return false;
    if (Math.abs(z - 100) < 10.6 + pad && Math.abs(x) < 164) return false;
    if (Math.abs(z - 168) < 10.6 + pad && Math.abs(x) < 164) return false;
    if (Math.abs(Math.abs(x) - 54) < 9.0 + pad && z > -14 && z < 194) return false;
    if (Math.abs(Math.abs(x) - 104) < 9.0 + pad && z > -14 && z < 194) return false;
    if (Math.abs(Math.abs(x) - 144) < 9.0 + pad && z > -14 && z < 194) return false;
    if (Math.abs(x) < 38 + pad && z > -72 && z < -14) return false;
    // Keep Lotus Ponds (±79, 208) & Bal Vatika Parks (±124, 218) 100% free of grass blades!
    if (Math.hypot(Math.abs(x) - 79, z - 208) < 8.6 + pad) return false;
    if (Math.abs(x) > 109 - pad && Math.abs(x) < 139 + pad && z > 203 - pad && z < 233 + pad) return false;

    for (const c of vegetationCells.get(vegetationKey(x,z)) || []) {
      if (x > c.minX - pad && x < c.maxX + pad && z > c.minZ - pad && z < c.maxZ + pad) {
        return false;
      }
    }
    return true;
  }

  const treeTransforms = [];
  const curatedTrees = [
    [-10.8, 35, 1, 3], [10.8, 35, 1.04, 3],
    [-10.8, 1, .92, 1], [10.8, 1, .98, 3],
    [-11.5, -10, 1.15, 2], [11.5, -10, 1.1, 0],
    [-11.5, 9, 1.05, 0], [11.5, 9, 1.15, 2],
    [-11.5, 45, 1.1, 3], [11.5, 45, 1.15, 0],
    [-11.5, 62, 1.05, 1], [11.5, 62, 1.1, 2],
    [-11.5, 78, 1.15, 0], [11.5, 78, 1.05, 3],
    [-11.5, 122, 1.2, 2], [11.5, 122, 1.2, 0],
    [-11.5, 148, 1.15, 3], [11.5, 148, 1.15, 1],
    [-26, -32, 1.3, 0], [26, -32, 1.3, 2],
  ];
  for (const z of [54,72,118,155,186,211,229,254,276,307,334,358,388,414,444,467,492]) {
    for (const side of [-1,1]) curatedTrees.push([side*10.8,z,.92+rand()*.25,Math.floor(rand()*4)]);
  }
  curatedTrees.push(...district.trees);
  curatedTrees.forEach(([tx, tz, s, type]) => {
    if(onTempleWalk(tx,tz,3*s))return;
    if(Math.hypot(tx,tz-320)<25 || (Math.abs(tx)<16 && Math.abs(tz-320)<35))return;
    treeTransforms.push({ x: tx, y: getTerrainHeight(tx, tz), z: tz, s, type });
    const tree=treeTransforms.at(-1);
    tree.collider=addCollider(tx,tz,1.1,1.1,tree.y+5.1*s,true);
    reserveGround(tree.collider);
  });

  for (let i = 0; i < 1250 && treeTransforms.length < 306+district.trees.length; i++) {
    const tx = (rand() - 0.5) * 520;
    const tz = -74 + rand() * 569;
    const h = getTerrainHeight(tx, tz);
    if (h > 22) continue;
    const s = 0.9 + rand() * 0.95;
    if (!isClearForVegetation(tx, tz, Math.max(3.4,s*2.65))) continue;
    const r = rand();
    const type = r < 0.48 ? 0 : r < 0.74 ? 1 : r < 0.88 ? 2 : 3;
    treeTransforms.push({ x: tx, y: h, z: tz, s, type });
  }

  plantGroves(scene, treeTransforms, skyTime, mulberry32(712));
  const seeds=mulberry32(825);
  for(const t of treeTransforms) {
    for(let i=0;i<18;i++){
      const a=seeds()*6.28, r=1.28+seeds()*.83;
      const x=t.x+Math.sin(a)*r,z=t.z+Math.cos(a)*r;
      if(!isClearForVegetation(x,z,.2))continue;
      district.flowers.push([x,getTerrainHeight(x,z),z,i%2?0xffdd70:0xff92b5]);
    }
  }
  plantFlowers(scene,district.flowers,skyTime,seeds);
  const dummy = new THREE.Object3D();

  // Tall Tropical / Heritage Palm Trees along the Southern Gateway approach (Chhatri Parks use lush sculpted anime trees!)
  const palmPositions = [];
  for (let z = 128; z <= 170; z += 10) {
    palmPositions.push([-11.2, z], [11.2, z]);
  }
  const palmTrunkGeo = new THREE.CylinderGeometry(0.18, 0.32, 8.2, 7);
  palmTrunkGeo.translate(0, 4.1, 0);
  const palmTrunkInst = new THREE.InstancedMesh(palmTrunkGeo, new THREE.MeshStandardMaterial({ name:'trunk', color:0x8a6144,roughness:.93 }), palmPositions.length);
  palmTrunkInst.castShadow = true;
  const frondGeo = new THREE.ConeGeometry(0.95, 3.8, 5);
  frondGeo.rotateX(Math.PI * 0.42);
  frondGeo.translate(0, 0, 1.5);
  const frondInst = new THREE.InstancedMesh(
    frondGeo,
    new THREE.MeshStandardMaterial({ name:'leaf', color:0x4db853,roughness:.76 }),
    palmPositions.length * 6
  );
  let fIdx = 0;
  palmPositions.forEach(([px, pz], idx) => {
    const py = getTerrainHeight(px, pz);
    const palm=breakableBatch(scene,px,py,pz,'tree',[propBounds(px,pz,5,5,py+9,py+6),propBounds(px,pz,.7,.7,py+8,py)]);
    palm.bindInstances(palmTrunkInst,idx);palm.bindInstances(frondInst,fIdx,6);
    dummy.position.set(px, py, pz);
    dummy.rotation.set((rand() - 0.5) * 0.1, rand() * Math.PI * 2, (rand() - 0.5) * 0.1);
    dummy.scale.setScalar(0.9 + rand() * 0.3);
    dummy.updateMatrix();
    palmTrunkInst.setMatrixAt(idx, dummy.matrix);

    for (let k = 0; k < 6; k++) {
      dummy.position.set(px, py + 7.9, pz);
      dummy.rotation.set(0.18, (k / 6) * Math.PI * 2 + idx * 0.3, 0);
      dummy.scale.set(1, 0.32, 1.15);
      dummy.updateMatrix();
      frondInst.setMatrixAt(fIdx++, dummy.matrix);
    }
  });
  scene.add(palmTrunkInst, frondInst);

  // =========================================================================
  // RADIUS-STREAMED 3D CURVED ANIME GRASS FIELD (RENDERS ONLY ~46m AROUND PLAYER!)
  // =========================================================================
  // Build a real 3D multi-blade curved grass cluster geometry (5 tapered curved blades per clump)
  const grassClumpGeo = new THREE.BufferGeometry();
  const gPos = [];
  const gNorm = [];
  const gCol = [];
  const bladeConfigs = [
    { ox: 0.00, oz: 0.00, rot: 0.00, h: 0.62, lean: 0.19, w: 0.048 },
    { ox: 0.15, oz: 0.07, rot: 0.85, h: 0.48, lean: 0.22, w: 0.040 },
    { ox: -0.14, oz: 0.10, rot: 1.75, h: 0.55, lean: 0.20, w: 0.044 },
    { ox: 0.08, oz: -0.15, rot: 2.65, h: 0.44, lean: 0.18, w: 0.038 },
    { ox: -0.12, oz: -0.11, rot: 3.55, h: 0.52, lean: 0.21, w: 0.042 },
    { ox: 0.20, oz: -0.06, rot: 4.35, h: 0.40, lean: 0.24, w: 0.036 },
    { ox: -0.05, oz: 0.18, rot: 5.15, h: 0.58, lean: 0.17, w: 0.044 },
    { ox: 0.04, oz: 0.06, rot: 5.85, h: 0.36, lean: 0.15, w: 0.034 },
  ];
  const cRoot = new THREE.Color(0x26441e);
  const cMid = new THREE.Color(0x4f8a36);
  const cTip = new THREE.Color(0xa9cf5b);

  bladeConfigs.forEach(({ ox, oz, rot, h, lean, w }) => {
    const cosR = Math.cos(rot);
    const sinR = Math.sin(rot);
    const pt = (lx, ly, lz) => [
      ox + lx * cosR - lz * sinR,
      ly,
      oz + lx * sinR + lz * cosR,
    ];
    // 3-tier curved tapered blade (base -> mid -> pointed tip)
    const bL = pt(-w, 0, 0);
    const bR = pt(w, 0, 0);
    const mL = pt(-w * 0.55, h * 0.52, lean * 0.35);
    const mR = pt(w * 0.55, h * 0.52, lean * 0.35);
    const tip = pt(0, h, lean);

    const pushTri = (a, b, c, ca, cb, cc) => {
      gPos.push(...a, ...b, ...c);
      gNorm.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
      gCol.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b);
    };
    pushTri(bL, bR, mR, cRoot, cRoot, cMid);
    pushTri(bL, mR, mL, cRoot, cMid, cMid);
    pushTri(mL, mR, tip, cMid, cMid, cTip);
  });
  grassClumpGeo.setAttribute('position', new THREE.Float32BufferAttribute(gPos, 3));
  grassClumpGeo.setAttribute('normal', new THREE.Float32BufferAttribute(gNorm, 3));
  grassClumpGeo.setAttribute('color', new THREE.Float32BufferAttribute(gCol, 3));

  const grassWindUniform = { value: 0 };
  const grassMat = new THREE.MeshStandardMaterial({ name:'grass', roughness:.83,
    vertexColors: true,
    side: THREE.DoubleSide,
  });
  grassMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = grassWindUniform;
    // Sample light as a meadow surface on both faces of the ribbon blades.
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
      `#include <normal_fragment_begin>
       normal=normalize(mat3(viewMatrix)*vec3(0.,1.,0.));`);
    shader.vertexShader = 'uniform float uWindTime;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       float wf = clamp(position.y / 0.60, 0.0, 1.0);
       vec4 orig = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
       float gust = sin(uWindTime * 1.45 + orig.x * 0.12 + orig.z * 0.09) * 0.12;
       float ripple = sin(uWindTime * 3.1 + orig.x * 0.42 - orig.z * 0.34) * 0.09;
       float flutter = cos(uWindTime * 5.2 + orig.x * 1.3 + orig.z * 1.1) * 0.03;
       float sway = (gust + ripple + flutter) * wf * wf;
       transformed.x += sway;
       transformed.z += sway * 0.62;
       transformed.y -= abs(sway) * 0.22;`
    );
  };

  // Streaming grass ring: lush waving 3D clumps covering a 34m radius around the player (~65% fewer GPU tris)
  const MAX_GRASS = 9500;
  const GRASS_RADIUS = 34;
  const GRASS_STEP = 0.78;
  const grassInst = new THREE.InstancedMesh(grassClumpGeo, grassMat, MAX_GRASS);
  grassInst.frustumCulled = false;
  grassInst.castShadow = false;
  grassInst.receiveShadow = true;
  grassInst.count = 0;
  scene.add(grassInst);

  let lastGrassPosX = 99999;
  let lastGrassPosZ = 99999;
  // A rolling 128 x 128 grid covers the entire 90-cell streaming window.
  // Cache rejected cells too. The player-dependent edge fade stays live.
  const grassCells=new Float64Array(128*128*8);
  grassCells.fill(NaN);
  grassInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  function hash2D(ix, iz) {
    const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453;
    return n - Math.floor(n);
  }

  function updateStreamingGrass(playerPos) {
    // Only rebuild grass instances when the player moves >= 3.0m (zero per-frame CPU load!)
    const dxMove = playerPos.x - lastGrassPosX;
    const dzMove = playerPos.z - lastGrassPosZ;
    if (dxMove * dxMove + dzMove * dzMove < 9.0) return;
    lastGrassPosX = playerPos.x;
    lastGrassPosZ = playerPos.z;

    const minIx = Math.floor((playerPos.x - GRASS_RADIUS) / GRASS_STEP);
    const maxIx = Math.ceil((playerPos.x + GRASS_RADIUS) / GRASS_STEP);
    const minIz = Math.floor((playerPos.z - GRASS_RADIUS) / GRASS_STEP);
    const maxIz = Math.ceil((playerPos.z + GRASS_RADIUS) / GRASS_STEP);

    let count = 0;
    const r2Max = GRASS_RADIUS * GRASS_RADIUS;
    for (let ix = minIx; ix <= maxIx && count < MAX_GRASS; ix++) {
      for (let iz = minIz; iz <= maxIz && count < MAX_GRASS; iz++) {
        const k=((ix&127)*128+(iz&127))*8;
        const a=grassCells;
        if(a[k]!==ix||a[k+1]!==iz){
          a[k]=ix;a[k+1]=iz;
          a[k+2]=ix*GRASS_STEP+(hash2D(ix,iz)-.5)*GRASS_STEP*.9;
          a[k+3]=iz*GRASS_STEP+(hash2D(ix+19,iz-7)-.5)*GRASS_STEP*.9;
          a[k+4]=NaN;
        }
        if(a[k+4]===Infinity)continue;
        const gx=a[k+2],gz=a[k+3];

        const dx = gx - playerPos.x;
        const dz = gz - playerPos.z;
        const d2 = dx * dx + dz * dz;
        if (d2 > r2Max) continue;

        if(Number.isNaN(a[k+4])){
          const gy=isClearForVegetation(gx,gz,.25)?getTerrainHeight(gx,gz):Infinity;
          if(gy>24){a[k+4]=Infinity;continue}
          a[k+4]=gy;
          const patch=.5+.5*Math.sin(gx*.49)*Math.cos(gz*.44-gx*.13);
          a[k+5]=.47+patch*.54+hash2D(ix*3,iz*5)*.29;
          a[k+6]=hash2D(ix+5,iz+11)*Math.PI*2;
          a[k+7]=.58+hash2D(ix-3,iz+2)*.32;
        }

        // Smooth distance scale fade near the 46m streaming boundary so grass never pops harshly
        const dist = Math.sqrt(d2);
        const edgeFade = dist > GRASS_RADIUS - 8 ? Math.max(0.05, (GRASS_RADIUS - dist) / 8) : 1.0;
        const s=a[k+5]*edgeFade;

        dummy.position.set(gx,a[k+4]-.012,gz);
        dummy.rotation.set(0,a[k+6],0);
        dummy.scale.set(s,s*a[k+7],s);
        dummy.updateMatrix();
        grassInst.setMatrixAt(count++, dummy.matrix);
      }
    }
    grassInst.count = count;
    grassInst.instanceMatrix.clearUpdateRanges();
    if(count)grassInst.instanceMatrix.addUpdateRange(0,count*16);
    grassInst.instanceMatrix.needsUpdate = true;
  }

  // Initial population around spawn
  updateStreamingGrass(new THREE.Vector3(0, 0, 42));

  // 180+ Noise-Displaced Organic PBR Mossy Rocks & Boulders (NO sharp blocks!)
  const rockGeo = displaceRockGeometry(new THREE.IcosahedronGeometry(1.55, 2), 0.42, 0.85, 2.4);
  const rockList = [];
  for (let i = 0; i < 380 && rockList.length < 180; i++) {
    const rx = (rand() - 0.5) * 620;
    const rz = -110 + rand() * 680;
    const rh = getTerrainHeight(rx, rz);
    const size=.75+rand()*2.4;
    if (!isClearForVegetation(rx, rz, Math.max(2.4,2*size))) continue;
    if (rh < 0.8 && Math.abs(rx) < 60 && rz > -30 && rz < 480) continue;
    rockList.push({ x: rx, y: rh, z: rz, s: size });
  }
  const rockInst = new THREE.InstancedMesh(rockGeo, mossyRockMat, rockList.length);
  rockInst.castShadow = false;
  rockInst.receiveShadow = true;
  rockList.forEach((r, idx) => {
    dummy.position.set(r.x, r.y + r.s * 0.25, r.z);
    dummy.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    dummy.scale.set(r.s * 1.3, r.s * 0.75, r.s);
    dummy.updateMatrix();
    rockInst.setMatrixAt(idx, dummy.matrix);
    const rock=breakableBatch(scene,r.x,r.y,r.z,'rock',
      [propBounds(r.x,r.z,3.5*r.s,3.2*r.s,r.y+1.6*r.s,r.y)]);
    rock.bindInstances(rockInst,idx);
  });
  scene.add(rockInst);

  // =========================================================================
  // 11. ANIME MULTI-MOOD LIGHTING SYSTEM
  // =========================================================================
  const hemiLight = new THREE.HemisphereLight(0x9ee0ff, 0x5c7d48, 0.95);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff1d0, 2.3);
  sunLight.position.set(68, 62, 52);
  sunLight.castShadow = true;
  const shadowSize = Math.min(renderer?.capabilities?.maxTextureSize ?? 2048, 2048);
  sunLight.shadow.mapSize.set(shadowSize, shadowSize);
  const shadowSpan = 132;
  const half = shadowSpan / 2;
  Object.assign(sunLight.shadow.camera, {near:4, far:300, left:-half, right:half, top:half, bottom:-half});
  sunLight.shadow.camera.updateProjectionMatrix();
  sunLight.shadow.bias = -0.00007;
  sunLight.shadow.normalBias = 0.028;

  // Keep the shadow grid fixed in light space as the camera travels.
  const shadowRight = new THREE.Vector3(), shadowUp = new THREE.Vector3();
  function followSun(pos) {
    const dir = skyUniforms.sunDir.value;
    const anchor = sunLight.target.position;
    shadowRight.crossVectors(sunLight.up, dir).normalize();
    shadowUp.crossVectors(dir, shadowRight);
    anchor.set(pos.x, THREE.MathUtils.clamp(pos.y * .45, 0, 32), pos.z);
    const step = shadowSpan / shadowSize;
    const x = anchor.dot(shadowRight), y = anchor.dot(shadowUp);
    anchor.addScaledVector(shadowRight, Math.round(x / step) * step - x);
    anchor.addScaledVector(shadowUp, Math.round(y / step) * step - y);
    sunLight.position.copy(anchor).addScaledVector(dir, 145);
  }
  scene.add(sunLight,sunLight.target);

  const moods = [
    {
      name: 'Anime Daylight',
      top: 0x2675e0,
      mid: 0x7bc6fa,
      horizon: 0xfff0d4,
      sunColor: 0xfff7e0,
      starOpacity: 0.0,
      fogColor: 0x91bbdb,
      fogRange: [115, 515],
      sunIntensity: 2.35,
      sunPos: [72, 68, 56],
      hemiSky: 0x9edbff,
      hemiGround: 0x5d824b,
      hemiIntensity: 0.88,
      lampIntensity: 6,
      templeIntensity: 16,
      cloudColor: 0xffffff,
      cloudEmissive: 0xfff2e0,
    },
    {
      name: 'Golden Hour',
      top: 0x44428a,
      mid: 0xd9735b,
      horizon: 0xffc67d,
      sunColor: 0xffd58a,
      starOpacity: 0.18,
      fogColor: 0xe6a173,
      fogRange: [95, 485],
      sunIntensity: 2.45,
      sunPos: [62, 26, 44],
      hemiSky: 0xffcfa3,
      hemiGround: 0x593a2a,
      hemiIntensity: 0.85,
      lampIntensity: 16,
      templeIntensity: 30,
      cloudColor: 0xffd8b5,
      cloudEmissive: 0xff9966,
    },
    {
      name: 'Sacred Twilight',
      top: 0x13163b,
      mid: 0x3b2c68,
      horizon: 0xc96872,
      sunColor: 0xff9870,
      starOpacity: 0.72,
      fogColor: 0x2e2348,
      fogRange: [90, 470],
      sunIntensity: 0.95,
      sunPos: [-52, 18, -50],
      hemiSky: 0x7068b8,
      hemiGround: 0x36221c,
      hemiIntensity: 0.62,
      lampIntensity: 28,
      templeIntensity: 48,
      cloudColor: 0x9b74a8,
      cloudEmissive: 0x4c2d5c,
    },
    {
      name: 'Moonlit Night',
      top: 0x070d24,
      mid: 0x13224a,
      horizon: 0x253e6e,
      sunColor: 0xcce0ff,
      starOpacity: 1.0,
      fogColor: 0x142240,
      fogRange: [78, 440],
      sunIntensity: 0.75,
      sunPos: [38, 62, -38],
      hemiSky: 0x3d5c94,
      hemiGround: 0x1c1824,
      hemiIntensity: 0.48,
      lampIntensity: 34,
      templeIntensity: 56,
      cloudColor: 0x445882,
      cloudEmissive: 0x192542,
    },
  ];

  // Upward Warm Sandstone Ground-Bounce GI Fill Light (illuminates shadowed overhangs, arches & character underside)
  const giBounceLight = new THREE.DirectionalLight(0xe8a86b, 0.45);
  giBounceLight.position.set(-45, -35, -40);
  giBounceLight.castShadow = false;
  scene.add(giBounceLight);

  // Real-Time PMREM Global Illumination Environment Probe (sky + sun + warm sandstone ground bounce!)
  let pmremGen = null;
  let giProbeScene = null;
  let giProbeMat = null;
  let giEnvRT = null;
  let stormEnvRT = null;
  if (renderer) {
    pmremGen = new THREE.PMREMGenerator(renderer);
    pmremGen.compileEquirectangularShader();
    // Load real CC0 Poly Haven 1K dark storm cloudscape HDR for the post-tear temporal tempest!
    new RGBELoader().load(
      './assets/storm_sky_1k.hdr',
      (hdrTex) => {
        hdrTex.mapping = THREE.EquirectangularReflectionMapping;
        hdrTex.wrapS = THREE.RepeatWrapping;
        hdrTex.wrapT = THREE.ClampToEdgeWrapping;
        skyUniforms.stormHdr.value = hdrTex;
        skyUniforms.hasStormHdr.value = 1.0;
        if (pmremGen) {
          stormEnvRT = pmremGen.fromEquirectangular(hdrTex);
        }
      },
      undefined,
      () => {
        // Procedural pitch-black supercell fallback remains active if offline
      }
    );
    giProbeScene = new THREE.Scene();
    giProbeMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        uTop: { value: new THREE.Color(0x2675e0) },
        uHorizon: { value: new THREE.Color(0xfff0d4) },
        uGround: { value: new THREE.Color(0xd99660) },
        uSunDir: { value: new THREE.Vector3(0.65, 0.65, 0.45).normalize() },
        uSunCol: { value: new THREE.Color(0xfff7e0) },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uTop;
        uniform vec3 uHorizon;
        uniform vec3 uGround;
        uniform vec3 uSunDir;
        uniform vec3 uSunCol;
        varying vec3 vDir;
        void main() {
          vec3 d = normalize(vDir);
          vec3 col = d.y >= 0.0
            ? mix(uHorizon, uTop, smoothstep(0.0, 0.75, d.y))
            : mix(uHorizon * 0.85, uGround, smoothstep(0.0, 0.55, -d.y));
          float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
          // Bake a distant skyline into the reflection probe once per lighting preset.
          float az = (atan(d.z, d.x) / 6.2831853 + 0.5) * 64.0;
          float seed = fract(sin(floor(az) * 71.29) * 426.19);
          float roof = 0.02 + seed * seed * 0.21;
          float skyline = 1.0 - smoothstep(roof - 0.004, roof + 0.004, d.y);
          float panes = step(0.43, fract(az * 4.0)) * step(0.48, fract(d.y * 42.0));
          vec3 facade = mix(uGround, uHorizon, seed) * (0.16 + panes * 0.32);
          col = mix(col, facade, skyline * smoothstep(-0.22, -0.02, d.y));
          col += uSunCol * (0.55 * pow(sunDot, 16.0) + 14.0 * pow(sunDot, 1200.0)) * (1.0 - skyline);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    giProbeScene.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), giProbeMat));
  }

  function updateGlobalIllumination(m) {
    const warmBounce = new THREE.Color(m.hemiGround).lerp(new THREE.Color(m.horizon), 0.48);
    sharedGiSkyUniform.value.setHex(m.hemiSky);
    sharedGiGroundUniform.value.copy(warmBounce);
    giBounceLight.color.copy(warmBounce);
    giBounceLight.intensity = m.sunIntensity * 0.09;
    giBounceLight.position.set(-m.sunPos[0] * 0.6, -28, -m.sunPos[2] * 0.6);

    if (pmremGen && giProbeScene && giProbeMat) {
      giProbeMat.uniforms.uTop.value.setHex(m.top);
      giProbeMat.uniforms.uHorizon.value.setHex(m.horizon);
      giProbeMat.uniforms.uGround.value.copy(warmBounce);
      giProbeMat.uniforms.uSunDir.value.set(...m.sunPos).normalize();
      giProbeMat.uniforms.uSunCol.value.setHex(m.sunColor).multiplyScalar(Math.min(1, m.sunIntensity * .45));
      if (giEnvRT) giEnvRT.dispose();
      giEnvRT = pmremGen.fromScene(giProbeScene, 0.012);
      scene.environment = giEnvRT.texture;
      scene.environmentIntensity = m.sunIntensity > 1.5 ? 0.62 : 0.42;
    }
  }

  // One local day lasts twelve minutes of free exploration. The two night
  // keys keep the moon moving between dusk and dawn, including at midnight.
  const keys=[[0,3],[5,2],[7,1],[12,0],[17,1],[19,2],[24,3]];
  const presetHours=[12,17,19,0];
  const skyKeys=['top','mid','horizon','sunColor','cloudColor','hemiSky','hemiGround','fogColor'];
  const palettes=moods.map(m=>Object.fromEntries(skyKeys.map(k=>[k,new THREE.Color(m[k])])));
  const glowLevels=[[.12,.96,1.92,2.55],[.045,.48,.88,1.14],[.04,.6,1.35,1.84],[.1,.16,.07,.07]];
  const currentLight={};
  let moodIndex=0, hour=12, minute=-1, label='';
  function daylight(){
    let i=0;
    while(hour>=keys[i+1][0])i++;
    const [from,a]=keys[i], [to,b]=keys[i+1];
    const f=THREE.MathUtils.smoothstep(hour,from,to);
    const first=moods[a], last=moods[b];
    const mix=(x,y)=>x+(y-x)*f;
    const channel=k=>mix(first[k],last[k]);
    const shade=(target,k)=>target.lerpColors(palettes[a][k],palettes[b][k],f);
    const level=values=>mix(values[a],values[b]);
    const next=f<.5?a:b;
    if(next!==moodIndex)particles.setMoodBoost(next);
    moodIndex=next;
    shade(skyUniforms.topColor.value,'top');
    shade(skyUniforms.midColor.value,'mid');
    shade(skyUniforms.horizonColor.value,'horizon');
    shade(skyUniforms.cloudColor.value,'cloudColor');
    shade(skyUniforms.sunColor.value,'sunColor');
    skyUniforms.starOpacity.value=channel('starOpacity');
    const angle=(hour-12)*Math.PI/12;
    const dir=skyUniforms.sunDir.value;
    dir.set(Math.sin(angle),.12+.95*Math.abs(Math.cos(angle)),.42*Math.cos(angle)+.21).normalize();
    sharedSunDirUniform.value.copy(dir);
    sharedRimColorUniform.value.copy(skyUniforms.sunColor.value);
    sunLight.color.copy(sharedRimColorUniform.value);
    sunLight.intensity=currentLight.sunIntensity=channel('sunIntensity');
    shade(hemiLight.color,'hemiSky');
    shade(hemiLight.groundColor,'hemiGround');
    hemiLight.intensity=channel('hemiIntensity');
    sharedGiSkyUniform.value.copy(hemiLight.color);
    sharedGiGroundUniform.value.copy(hemiLight.groundColor).lerp(skyUniforms.horizonColor.value,.48);
    giBounceLight.color.copy(sharedGiGroundUniform.value);
    giBounceLight.position.set(-dir.x*60,-28,-dir.z*60);
    giBounceLight.intensity=sunLight.intensity*.09;
    shade(scene.fog.color,'fogColor');
    scene.fog.near=mix(first.fogRange[0],last.fogRange[0]);
    scene.fog.far=mix(first.fogRange[1],last.fogRange[1]);
    // Modulate the cached probe instead of rebuilding reflection maps every frame.
    scene.environmentIntensity=level([.62,.44,.19,.095]);
    currentLight.lampIntensity=channel('lampIntensity');
    currentLight.templeIntensity=channel('templeIntensity');
    for(const l of streetLights)l.intensity=currentLight.lampIntensity;
    for(const l of templeUplights)l.intensity=currentLight.templeIntensity;
    warmGlassMat.emissiveIntensity=level(glowLevels[0]);
    modernGlassMat.emissiveIntensity=level(glowLevels[1]);
    for(const mat of facadeWindows)mat.emissiveIntensity=level(glowLevels[2]);
    godRayColorUniform.value.copy(sunLight.color);
    godRayOpacityUniform.value=currentLight.rays=level(glowLevels[3]);
    lightFestival(a,b,f);
    district.setMood(a,b,f);
    const now=Math.floor(hour*60);
    if(now!==minute){
      minute=now;
      const name=hour<10 && next===1?'Sunrise':hour<7 && next===2?'Dawn':moods[next].name;
      label=name+'  '+String(Math.floor(hour)).padStart(2,'0')+':'+String(now%60).padStart(2,'0');
    }
    return label;
  }
  function applyMood(index){
    hour=presetHours[((index%4)+4)%4];
    return daylight();
  }
  function advanceDay(dt){
    hour=(hour+dt/30)%24;
    return daylight();
  }

  // Multi-layer GPU-accelerated anime particle system (petals, fireflies, fountain spray, temple embers & footstep bursts)
  const particles = createWorldParticleSystem(scene);

  scene.fog = new THREE.Fog(moods[0].fogColor,...moods[0].fogRange);
  updateGlobalIllumination(moods[0]);
  applyMood(0); // Start in vibrant Anime Daylight so the lush vegetation & architecture pop!

  function update(dt, elapsed, playerPos, particleState = null) {
    grassWindUniform.value = elapsed;
    waterTimeUniform.value = elapsed;
    if (districtsRef) districtsRef.update(elapsed);
    if (westPond) westPond.update(elapsed);
    if (eastPond) eastPond.update(elapsed);
    if (indianNPCs) indianNPCs.update(dt, elapsed, playerPos);
    if (parksRef) parksRef.update(elapsed);
    if (detailingRef) detailingRef.update(dt, elapsed);
    if (interiorsRef) interiorsRef.update(elapsed);
    if (mountainsRef) mountainsRef.update(elapsed);
    const stormAmt = skyUniforms.storm.value;
    const tCos = skyUniforms.cosmosTime.value;
    const boltPulse = stormAmt > 0.01
      ? Math.min(
          1.4,
          Math.pow(Math.max(0, Math.sin(tCos * 1.93) * Math.cos(tCos * 0.71)), 16) +
            Math.pow(Math.max(0, Math.cos(tCos * 2.87 + 1.9) * Math.sin(tCos * 1.13 + 0.4)), 22) * 1.25
        )
      : 0;
    if (animeAtmoRef) animeAtmoRef.update(dt, elapsed, playerPos, stormAmt, boltPulse);
    if (tajMahalRef) tajMahalRef.update(elapsed,playerPos);
    if (vendorsRef) vendorsRef.update(elapsed);
    updateCafes(elapsed);
    if (ruinsRef) ruinsRef.update(elapsed);
    for (let i = 0; i < riderUpdaters.length; i++) {
      riderUpdaters[i].update(elapsed, playerPos);
    }
    // Animate high-detail anime auto-rickshaws & cars driving smoothly along Rajpath Boulevard!
    traffic.update(dt);
    fountainJet.scale.y = 0.92 + Math.sin(elapsed * 8.0) * 0.12;
    fountainJet.rotation.y = elapsed * 2.2;
    fountainSplashRings.forEach((sr) => {
      const pulse = ((elapsed * 1.45 + sr.phase) % 1);
      const s = 0.65 + pulse * 1.35;
      sr.mesh.scale.set(s, s, 1);
    });
    if (playerPos) {
      updateStreamingGrass(playerPos);
      // Only render the expensive planar Reflector mirror when near the Sacred Lotus Kund plaza!
      const dxK = playerPos.x;
      const dzK = playerPos.z + 26;
      waterReflector.visible = (dxK * dxK + dzK * dzK) < 38 * 38;
    }
    particles.update(dt, elapsed, { playerPos, ...(particleState || {}) });
    animatedFlames.forEach((f) => {
      const flick = 0.92 + Math.sin(elapsed * 9 + f.phase) * 0.1;
      f.mesh.scale.set(flick, 0.9 + Math.cos(elapsed * 11 + f.phase) * 0.16, flick);
    });

    floatingDiyas.forEach((d) => {
      d.group.position.y = d.baseY + Math.sin(elapsed * 2.2 + d.phase) * 0.03;
      d.group.rotation.y = elapsed * 0.35 + d.phase;
    });

    skyTime.value = elapsed;
    if (kedarnathRef && kedarnathRef.flagMesh) {
      const fPos = kedarnathRef.flagMesh.geometry.attributes.position;
      const base = kedarnathRef.flagBasePos;
      for (let i = 0; i < fPos.count; i++) {
        const bx = base[i * 3];
        const by = base[i * 3 + 1];
        const wave = Math.sin(elapsed * 4.6 - bx * 2.1) * 0.14 * (bx / 2.6);
        fPos.setXYZ(i, bx, by + wave * 0.25, wave);
      }
      fPos.needsUpdate = true;
    }
    skyDome.position.copy(playerPos);
    // Move the shadow frustum with the player while preserving the sky's sun direction.
    followSun(playerPos);
  }

  function getLocationName(pos) {
    if (Math.hypot(pos.x - (-118), pos.z - (-34)) < 32) return 'Kedarnath Himalayan Shrine';
    if (pos.x>259 && Math.abs(pos.z-site.z)<72) return 'Taj Mahal Heritage Gardens';
    if (pos.z < -34) return 'Kailasa Rock-Cut Temple Complex';
    if (pos.z < -18) return 'Sacred Lotus Kund Plaza';
    if (Math.abs(Math.abs(pos.x)-54)<43 && Math.abs(pos.z-280)<29) return 'Blossom Court';
    if(Math.hypot(pos.x,pos.z-320)<24)return "Lotus Square";
    if (pos.z>320 && pos.z<400) return 'Skyline Bazaar';
    if (pos.z > 200) return 'Southern Gardens';
    if (pos.z > 128) return 'Grand Torana Southern Gateway';
    if (pos.x < -36 && pos.z > 35 && pos.z < 85) return 'West Botanical Chhatri Park';
    if (pos.x > 36 && pos.z > 35 && pos.z < 85) return 'East Botanical Chhatri Park';
    if (Math.abs(pos.z - 22) < 10 && Math.abs(pos.x) > 14) return 'Heritage Market Avenue';
    if (Math.abs(pos.z - 100) < 10 && Math.abs(pos.x) > 14) return 'Garden Ring Road';
    return 'Rajpath Heritage Boulevard';
  }

  const kedarnathRef = buildKedarnathTemple(scene, addCollider, { x: -118, z: -34, groundY: getTerrainHeight(-118, -34) });
  const tajMahalRef = buildTajMahal(scene, addCollider, { platforms:walkablePlatforms });
  const districtsRef = buildCityDistricts(scene, addCollider, getTerrainHeight);
  for(const sign of [-1,1]){
    for(let i=-7;i<=7;i++){
      const half=Math.min(7.39,10.45-Math.abs(i));
      walkablePlatforms.push({minX:sign*79-half,maxX:sign*79+half,minZ:207.49+i,maxZ:208.51+i,y:.24});
    }
  }
  const westPond = buildIndianLotusPond(scene, addCollider, getTerrainHeight, { x: -79, z: 208, radius: 4.6 });
  const eastPond = buildIndianLotusPond(scene, addCollider, getTerrainHeight, { x: 79, z: 208, radius: 4.6 });
  const indianNPCs = createIndianNPCs(scene, getTerrainHeight);
  const parksRef = buildPlayingParks(scene, addCollider, getTerrainHeight);
  const detailingRef = buildWorldDetailing(scene, addCollider, getTerrainHeight);
  const interiorsRef = applyInteriorMapping(scene);
  const mountainsRef = buildHimalayanMountains(scene, getTerrainHeight);
  const animeAtmoRef = buildAnimeAtmosphere(scene, getTerrainHeight);
  const ruinsRef = buildAncientRuins(scene, addCollider, getTerrainHeight);
  const courtSite=findCourt((x,z,r)=>{
    if(!isClearForVegetation(x,z,r))return false;
    if(colliders.some(c=>x+r>c.minX&&x-r<c.maxX&&z+r>c.minZ&&z-r<c.maxZ))return false;
    return ![48,56,130,138,210,268,348,390].some(row=>Math.abs(x)<14+r&&Math.abs(row-z)<r+2);
  },treeTransforms.concat(rockList),getTerrainHeight);
  if(courtSite){
    const {x,z}=courtSite;
    const pad={minX:x-5.3,maxX:x+5.3,minZ:z-5.3,maxZ:z+5.3};
    plantingExclusions.push(pad);reserveGround(pad);
    walkablePlatforms.push({...pad,y:.09});
  }
  const vendorsRef = buildStreetVendors(scene, addCollider, getTerrainHeight,courtSite,
    courtSite?makePBR({map:createSandstonePavingTexture(2,2),normalScale:1.2,roughness:.86}):null);
  batchDistricts(scene,trafficVehicles,kedarnathRef.group,vendorsRef.group,kedarnathRef.flagMesh);

  function setStormAtmosphere(amount, bolt = 0) {
    const m = currentLight;
    giBounceLight.intensity = m.sunIntensity * 0.09 * (1 - .9 * amount);
    const baseGodRay = m.rays;
    godRayOpacityUniform.value = baseGodRay * Math.max(0, 1 - amount * 1.25);
    const lampTarget = THREE.MathUtils.lerp(m.lampIntensity, 36, amount);
    const templeTarget = THREE.MathUtils.lerp(m.templeIntensity, 58, amount);
    for (let i = 0; i < streetLights.length; i++) streetLights[i].intensity = lampTarget;
    for (let i = 0; i < templeUplights.length; i++) templeUplights[i].intensity = templeTarget;
    if (stormEnvRT && amount > 0.35) {
      scene.environment = stormEnvRT.texture;
      scene.environmentIntensity = 0.10 + bolt * 0.22;
    } else if (giEnvRT && amount <= 0.02) {
      scene.environment = giEnvRT.texture;
    }
  }

  // Destruction tracks street stalls as independent roots after batching.
  for(const stall of vendorsRef.roadside)scene.add(stall);
  const traffic=cityTraffic(scene,trafficVehicles);
  const updateCafes=openCafes(scene,addCollider,colliders,plantingExclusions,treeTransforms,rockList,reserveGround);
  grassCells.fill(NaN); // Market and cafe reservations were added after spawn.
  lastGrassPosX=99999;
  finishEnvironment(scene);
  return {
    teaShops:vendorsRef.teaShops,updateVendors:vendorsRef.update,
    court:{panic:indianNPCs.panic,locals:indianNPCs.locals,vendors:vendorsRef.gateVendors,skyUniforms,sunLight,hemiLight,setStormAtmosphere},
    vehicles:traffic.vehicles,
    terrainMesh,
    lots: district.lotCount,
    colliders,
    walkablePlatforms,
    particles,
    update,
    advanceDay,
    cycleMood: () => applyMood(moodIndex + 1),
    setMood: applyMood,
    getLocationName,
    getTerrainHeight,
  };
}
