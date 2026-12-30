import {heroSpeech} from './voice.js';
import * as THREE from 'three';
import { createFighter } from './fighter.js';
import { suitDetails } from './armor.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
import { createToonGradientMap } from './textures.js';

/**
 * Smooth periodic Catmull-Rom / cosine keyframe sampler over normalized phase u in [0, 1).
 */
function sampleCycle(keys, u) {
  const n = keys.length;
  const wrapped = ((u % 1) + 1) % 1;
  const scaled = wrapped * n;
  const i0 = Math.floor(scaled) % n;
  const i1 = (i0 + 1) % n;
  const f = scaled - Math.floor(scaled);
  // Periodic Hermite slopes maintain velocity through contact without overshooting joints.
  const a = keys[i0], b = keys[i1];
  const slope = (x, y) => x * y <= 0 ? 0 : 2 * x * y / (x + y);
  const m0 = slope(a - keys[(i0 + n - 1) % n], b - a);
  const m1 = slope(b - a, keys[(i1 + 1) % n] - b);
  return a + (b - a) * f*f*(3 - 2*f) + f*(1-f)*((1-f)*m0 - f*m1);
}

/**
 * 8-phase biomechanical curves (Contact -> Down -> Passing -> Up -> Opp Contact -> Opp Down -> Opp Passing -> Opp Up).
 * VRM 1.0 normalized humanoid axes:
 *   +X = left, +Y = up, +Z = forward
 *   - UpperLeg.x: negative = forward flexion, positive = backward extension
 *   - LowerLeg.x: positive = backward knee bend
 *   - Foot.x: negative = dorsiflexion (toes up), positive = plantarflexion (toes down)
 *   - UpperArm.x: negative = forward swing, positive = backward swing
 *   - LowerArm.y: positive = left elbow bend forward, negative = right elbow bend forward
 */
const WALK_CURVES = {
  // Grounded, expressive human walk: crisp forward step, clear rear heel lift, ankle push-off & natural arm swing
  hipX:  [-0.56, -0.32,  0.04,  0.34,  0.48,  0.18, -0.34, -0.62],
  kneeX: [ 0.12,  0.34,  0.16,  0.14,  0.54,  1.12,  0.92,  0.22],
  footX: [-0.22,  0.04,  0.04,  0.18,  0.42,  0.22, -0.06, -0.18],
  armX:  [ 0.44,  0.26, -0.02, -0.32, -0.50, -0.28,  0.04,  0.30],
  elbow: [ 0.42,  0.48,  0.58,  0.74,  0.88,  0.72,  0.54,  0.44],
  pelvisY: [-0.032, -0.048, 0.022, 0.036, -0.032, -0.048, 0.022, 0.036],
};

// Satoru Gojo / Jujutsu Kaisen dynamic anime sprint:
// Aggressive forward torso lean, explosive high-knee drive, deep rear heel kick, sharp bent-elbow pump!
const GOJO_RUN_CURVES = {
  hipX:  [-0.96, -0.42,  0.22,  0.82,  0.94,  0.30, -0.58, -1.16],
  kneeX: [ 0.22,  0.54,  0.28,  0.72,  1.58,  1.65,  1.32,  0.46],
  footX: [-0.16,  0.08,  0.30,  0.42,  0.28,  0.12, -0.05, -0.18],
  armX:  [ 0.98,  0.52, -0.20, -0.84, -1.04, -0.46,  0.28,  0.86],
  elbow: [ 1.38,  1.48,  1.62,  1.78,  1.86,  1.68,  1.52,  1.40],
  pelvisY: [-0.075, -0.095, -0.015, 0.055, -0.075, -0.095, -0.015, 0.055],
};

/**
 * Loads the studio-sculpted anime VRM character (assets/Seed-san.vrm) via @pixiv/three-vrm
 * with dual bionic arms, realistic 8-phase human walk gait, Satoru Gojo-inspired anime sprint,
 * airborne jump pose, SpringBone hair/cloth physics, and subtle Gojo cursed-energy speed aura.
 */
export function createAnimeCharacter() {
  const root = new THREE.Group();
  const armor = suitDetails();
  let vrm = null;
  let fighter;
  let gaitPhase = 0;
  let moveBlend = 0;
  let sprintBlend = 0;
  let smoothFwd = 0;
  let smoothStrafe = 0;
  let landCompression = 0;
  let wasGrounded = true;
  let jumpType = 'standing'; // 'standing' | 'moving'
  let jumpLeadLeft = true;
  let rightRoboArmModel = null;
  let roboRootPoleRef = null;
  let roboRootBaseQuat = null;
  let roboRootBaseScale = null;
  let roboMirrorParentRef = null;
  let leftRoboMeshRef = null;
  let gliderGroup = null;
  let gliderWings = null; // { left: { root, main, flap, energy }, right: { root, main, flap, energy }, core }
  let glideMorph = 0; // 0 = full bionic arms, 1 = full Transformers cyber-glider wings!
  let blasterGroup = null;
  let blasterMorph = 0;
  let gatlingParts = null;   // { shroud, barrels, coil, flash, muzzle }
  let grenadeGroup = null;
  let grenadeParts = null;   // { housing, tube, drum, ring }
  let currentHoverWeight = 0;
  let jumpPushWeight = 0;
  const tmpHoverQ = new THREE.Quaternion();
  const tmpHoverEuler = new THREE.Euler();
  let roboMirrorPairs = []; // { leftBone, rightBone, history: THREE.Quaternion[], savedLeftQ: THREE.Quaternion, restQ: THREE.Quaternion }
  let hasSavedHoverQuats = false;
  const tmpBraceQ = new THREE.Quaternion();
  const tmpBraceEuler = new THREE.Euler();
  const _ikGoal = new THREE.Vector3();
  const _ikAxis = new THREE.Vector3();
  const _ikWorld = new THREE.Vector3();
  const _ikAim = new THREE.Vector3();
  const _ikOffset = new THREE.Vector3();
  const _ikUp = new THREE.Vector3(0, 1, 0);
  const _ikDeltaQ = new THREE.Quaternion();
  const _ikAuxQ = new THREE.Quaternion();
  const _ikAuxE = new THREE.Euler();
  const ROBO_HISTORY_LEN = 40; // Frame-rate-independent half-stride buffer (covers slow walks at 60fps+)
  let lastStrideRate = 1.1;
  let avgDt = 1 / 60;
  let smoothedDelayFrames = 0;
  let prevSprintBlend = 0;
  let prevMoveBlend = 0;
  let transitionDamp = 0;
  const tmpDelayedQ = new THREE.Quaternion();
  const tmpInvParentMat = new THREE.Matrix4();
  const tmpRelMat = new THREE.Matrix4();
  let blinkTimer = 2.5;
  let baseHipsY = 0;

  // Approved Blender 5.3 Unified Dual-Bionic Animation Suite (assets/Seed_DualBionic_Animated.glb)
  // Includes Idle_Breathing, Idle_BionicHover, Jump_HyperCharge, Jump_HyperRunCharge, Jump_HyperFall, Jump_HyperLand!
  let blenderIdleModel = null;
  let blenderIdleMixer = null;
  const blenderActions = {};
  let activeBlenderKey = null;
  let blenderIdleActive = false;
  let blenderExitTimer = 0; // Smooth 0.24s crossfade back to standing before handing off to VRM walk/run!
  const BLENDER_EXIT_DUR = 0.24;

  function playBlenderAction(key, { loop = THREE.LoopOnce, fade = 0.20, startTime = 0, timeScale = 1.0 } = {}) {
    const next = blenderActions[key];
    if (!next || !blenderIdleMixer) return false;
    next.setLoop(loop, loop === THREE.LoopRepeat ? Infinity : 1);
    next.clampWhenFinished = loop !== THREE.LoopRepeat;
    // Charge and launch share a clip. Jump to the push-off even after a partial charge.
    if (activeBlenderKey === key && next.timeScale === 0 && startTime > 0) {
      next.time = startTime;
      next.paused = false;
    }
    next.timeScale = timeScale;
    if (activeBlenderKey !== key) {
      next.reset();
      if (startTime > 0) next.time = startTime;
      next.enabled = true;
      next.setEffectiveWeight(1);
      next.play();
      const prev = activeBlenderKey ? blenderActions[activeBlenderKey] : null;
      if (prev && prev !== next && blenderIdleActive) {
        prev.crossFadeTo(next, fade, false);
      }
      activeBlenderKey = key;
    }
    return true;
  }

  // Lively Anime Idle Flourish State Machine (fallback if GLB is still loading)
  const IDLE_FLOURISHES = ['bionic_hover', 'fix_hair', 'look_around', 'check_gauntlet'];
  let idleWaitTimer = 3.2; // Natural pause before first idle animation
  let lastFlourish = null;
  let activeFlourish = null;
  let flourishTimer = 0;
  let flourishDuration = 5.8;

  const loader = new GLTFLoader();
  loader.register((parser) => new VRMLoaderPlugin(parser));

  loader.load(
    './assets/Seed-san.vrm',
    (gltf) => {
      const loadedVrm = gltf.userData.vrm;
      if (!loadedVrm) return;

      VRMUtils.removeUnnecessaryVertices(gltf.scene);
      VRMUtils.combineSkeletons(gltf.scene);

      loadedVrm.scene.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          obj.frustumCulled = false;
          if (obj.name.toLowerCase().includes('robo')) {
            leftRoboMeshRef = obj;
          }
        }
      });

      VRMUtils.rotateVRM0(loadedVrm);
      loadedVrm.scene.scale.setScalar(1.12);

      const hips = loadedVrm.humanoid?.getNormalizedBoneNode('hips');
      if (hips) baseHipsY = hips.position.y;

      const toonGrad = createToonGradientMap();
      const energyCyan = new THREE.MeshBasicMaterial({ color: 0x4ef2ff });
      armor.attach(loadedVrm.scene);

      // Mount the exact mirrored high-fidelity studio robotic arm (assets/right_robo_arm.glb)
      // directly onto robo_root_pole (the exact parent of robo_shoulder.L!)
      const roboRootPole =
        loadedVrm.scene.getObjectByName('robo_root_pole') ||
        loadedVrm.scene.getObjectByName('bagpack') ||
        loadedVrm.humanoid?.getRawBoneNode('chest');

      const leftBonesByNorm = new Map();
      loadedVrm.scene.traverse((n) => {
        if (n.isBone && n.name.toLowerCase().includes('robo') && n.name !== 'robo_root_pole') {
          const key = n.name.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
          leftBonesByNorm.set(key, n);
        }
      });

      if (roboRootPole) {
        roboRootPoleRef = roboRootPole;
        roboRootBaseQuat = roboRootPole.quaternion.clone();
        roboRootBaseScale = roboRootPole.scale.clone();
        const armLoader = new GLTFLoader();
        armLoader.load(
          './assets/right_robo_arm.glb?v=5',
          (armGltf) => {
            const armModel = armGltf.scene;
            armModel.traverse((child) => {
              if (child.isMesh) {
                child.castShadow = true;
                child.receiveShadow = true;
                child.frustumCulled = false;
                const srcMat = child.material;
                if (srcMat) {
                  child.material = new THREE.MeshToonMaterial({
                    color: srcMat.color ? srcMat.color.clone() : new THREE.Color(0xffffff),
                    map: srcMat.map || null,
                    gradientMap: toonGrad,
                    side: THREE.DoubleSide,
                  });
                }
              }
            });
            armor.attach(armModel,true);
            // Zero out inner robo_root_pole so armModel itself IS the exact robo_root_pole frame
            // (now includes the studio rotary ball-joint & neck socket joined cleanly in Blender 5.3!)
            const innerPole = armModel.getObjectByName('robo_root_pole');
            if (innerPole) {
              innerPole.position.set(0, 0, 0);
              innerPole.quaternion.identity();
            }

            // Mount mirrorGroup directly on chestRaw (rigidly attached to her torso & backpack!)
            // so the right robotic arm moves 100% rigidly with the backpack during idle, walk, sprint & jump
            // and NEVER dislocates from the socket!
            const chestParent =
              loadedVrm.humanoid?.getRawBoneNode('chest') ||
              loadedVrm.humanoid?.getRawBoneNode('upperChest') ||
              loadedVrm.scene;
            roboMirrorParentRef = chestParent;

            const mirrorGroup = new THREE.Group();
            mirrorGroup.scale.set(-1, 1, 1);
            mirrorGroup.add(armModel);
            chestParent.add(mirrorGroup);
            rightRoboArmModel = armModel;
            // Mount as soon as the mirrored skeleton arrives, including on
            // slower machines where the arm takes several frames to load.
            attachGatlingToRightBionic();

            // Build Transformers-Style Articulated Bionic-to-Glider Cyber-Wing Assembly on chestParent!
            // Matches Seed-san's exact white ceramic / dark titanium / cyan-gold bionic arm aesthetic!
            const whiteArmorMat = new THREE.MeshToonMaterial({ color: 0xf0f3f8, gradientMap: toonGrad });
            const darkTitaniumMat = new THREE.MeshToonMaterial({ color: 0x222836, gradientMap: toonGrad });
            const goldTrimMat = new THREE.MeshToonMaterial({ color: 0xf2bf49, gradientMap: toonGrad });
            const energyWingMat = new THREE.MeshBasicMaterial({
              color: 0x4ef2ff,
              transparent: true,
              opacity: 0.48,
              blending: THREE.AdditiveBlending,
              side: THREE.DoubleSide,
              depthWrite: false,
            });

            const gRoot = new THREE.Group();
            gRoot.position.set(0, 0.14, -0.18); // Mounted cleanly onto her backpack hub!
            // Counter-pitch so wings slice HORIZONTALLY & aerodynamically through the air when her body pitches forward!
            gRoot.rotation.x = -1.28;
            gRoot.visible = false;

            // Sleek central dorsal thruster core
            const corePod = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.34), darkTitaniumMat);
            const corePlate = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.24), whiteArmorMat);
            const coreThruster = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.075, 0.14, 10), energyCyan);
            coreThruster.rotation.x = Math.PI / 2;
            coreThruster.position.set(0, 0, -0.20);
            corePod.add(corePlate, coreThruster);
            gRoot.add(corePod);

            // Helper for razor-sharp swept-back delta airfoil wing blades (2D +Y -> 3D +Z forward, 2D -Y -> 3D -Z backward!)
            function makeSweptBladeGeo(pts, depth = 0.036) {
              const shape = new THREE.Shape();
              shape.moveTo(pts[0][0], pts[0][1]);
              for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
              shape.closePath();
              const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
              geo.rotateX(Math.PI / 2);
              geo.translate(0, depth * 0.5, 0);
              return geo;
            }

            function buildTransformWing(sideSign) {
              const s = sideSign;
              const wRoot = new THREE.Group();
              wRoot.position.set(s * 0.11, 0.02, 0.02);

              // Stage 1: Armored Swept-Back Shoulder Pylon (welded flush into dorsal core!)
              const pylon = new THREE.Mesh(
                makeSweptBladeGeo([[0, 0.12], [s * 0.36, 0.04], [s * 0.34, -0.14], [0, -0.16]], 0.068),
                darkTitaniumMat
              );
              wRoot.add(pylon);

              // Stage 2: Razor-Sharp Swept-Back White Ceramic Delta Main Wing + Gold Accent Rib
              const mainPivot = new THREE.Group();
              mainPivot.position.set(s * 0.32, 0.0, -0.02);
              const mainBlade = new THREE.Mesh(
                makeSweptBladeGeo([[0, 0.08], [s * 0.92, -0.20], [s * 0.84, -0.38], [0, -0.20]], 0.042),
                whiteArmorMat
              );
              const leadingEdge = new THREE.Mesh(
                makeSweptBladeGeo([[0, 0.10], [s * 0.94, -0.18], [s * 0.90, -0.24], [0, 0.03]], 0.052),
                darkTitaniumMat
              );
              const goldRib = new THREE.Mesh(
                makeSweptBladeGeo([[s * 0.04, -0.01], [s * 0.86, -0.26], [s * 0.83, -0.30], [s * 0.04, -0.06]], 0.054),
                goldTrimMat
              );
              mainPivot.add(mainBlade, leadingEdge, goldRib);

              // Stage 3: Telescoping Swept-Back Wingtip Feather-Flap (welded 100% flush onto mainBlade outer edge!)
              const flapPivot = new THREE.Group();
              flapPivot.position.set(s * 0.86, 0.0, -0.24);
              const flapBlade = new THREE.Mesh(
                makeSweptBladeGeo([[0, 0.04], [s * 0.62, -0.20], [s * 0.50, -0.32], [0, -0.14]], 0.032),
                whiteArmorMat
              );
              const tipFin = new THREE.Mesh(
                makeSweptBladeGeo([[s * 0.36, -0.10], [s * 0.64, -0.21], [s * 0.52, -0.32], [s * 0.28, -0.21]], 0.042),
                darkTitaniumMat
              );
              const tipGlow = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), energyCyan);
              tipGlow.position.set(s * 0.60, 0.0, -0.24);
              flapPivot.add(flapBlade, tipFin, tipGlow);
              mainPivot.add(flapPivot);

              // Stage 4: Sleek Swept-Back Translucent Cyan Holographic Energy Aero-Foil (welded behind trailing edge!)
              const energyGeo = makeSweptBladeGeo(
                [[0, -0.18], [s * 1.36, -0.46], [s * 1.18, -0.70], [0, -0.38]],
                0.012
              );
              const energyMesh = new THREE.Mesh(energyGeo, energyWingMat);
              mainPivot.add(energyMesh);

              wRoot.add(mainPivot);
              return { root: wRoot, main: mainPivot, flap: flapPivot, energy: energyMesh };
            }

            const wingL = buildTransformWing(1);
            const wingR = buildTransformWing(-1);
            gRoot.add(wingL.root, wingR.root);

            // Twin Dorsal Armored Rocket-Thruster Boosters + Organic Volumetric Plasma-Fire Exhaust Shader!
            const rocketGroup = new THREE.Group();
            rocketGroup.visible = false;
            const exhaustTimeU = { value: 0 };
            const exhaustThrustU = { value: 1.0 };
            const plasmaExhaustMat = new THREE.ShaderMaterial({
              uniforms: {
                uTime: exhaustTimeU,
                uThrust: exhaustThrustU,
              },
              vertexShader: `
                uniform float uTime;
                uniform float uThrust;
                varying vec2 vUv;
                varying vec3 vNorm;
                varying vec3 vView;
                void main() {
                  vUv = uv;
                  vec3 p = position;
                  // vUv.y: 1.0 at nozzle exit -> 0.0 at feathered tail tip
                  float tail = 1.0 - uv.y;
                  float turb = sin(uv.y * 18.0 - uTime * 38.0 + position.x * 12.0) * 0.022 * tail;
                  float turb2 = cos(uv.y * 14.0 - uTime * 29.0 + position.z * 12.0) * 0.018 * tail;
                  p.x += turb;
                  p.z += turb2;
                  p.y *= (0.75 + 0.55 * uThrust);
                  vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
                  vNorm = normalize(normalMatrix * normal);
                  vView = normalize(-mvPos.xyz);
                  gl_Position = projectionMatrix * mvPos;
                }
              `,
              fragmentShader: `
                uniform float uTime;
                uniform float uThrust;
                varying vec2 vUv;
                varying vec3 vNorm;
                varying vec3 vView;
                float hash2(vec2 p) {
                  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
                }
                float noise2(vec2 p) {
                  vec2 i = floor(p);
                  vec2 f = fract(p);
                  f = f * f * (3.0 - 2.0 * f);
                  return mix(
                    mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
                    mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x),
                    f.y
                  );
                }
                void main() {
                  float along = 1.0 - vUv.y; // 0 at nozzle -> 1 at tip
                  float scroll = noise2(vec2(vUv.x * 5.0, along * 6.5 - uTime * 11.5));
                  float detail = noise2(vec2(vUv.x * 10.0 + 3.1, along * 14.0 - uTime * 19.0));
                  float turb = scroll * 0.65 + detail * 0.35;

                  // Soft cylindrical edge falloff visible from both straight-behind AND banked side angles!
                  float ndv = abs(dot(normalize(vNorm), normalize(vView)));
                  float edgeFade = smoothstep(0.02, 0.36, ndv);
                  // Feathered longitudinal fade + pulsing Mach shock-diamonds near nozzle!
                  float mach = 0.5 + 0.5 * sin(along * 26.0 - uTime * 22.0);
                  float shockDiamond = smoothstep(0.65, 0.0, along) * mach * 0.55;
                  float tailFade = smoothstep(1.0, 0.08, along + (turb - 0.5) * 0.30) * smoothstep(0.0, 0.06, along);

                  // Blackbody jet-plasma gradient: white-cyan core -> blazing gold -> fiery orange-red tip
                  vec3 coreCol = vec3(0.88, 0.98, 1.0);
                  vec3 midCol = vec3(1.0, 0.68, 0.18);
                  vec3 tipCol = vec3(0.95, 0.24, 0.06);
                  vec3 col = mix(coreCol, midCol, smoothstep(0.05, 0.48, along));
                  col = mix(col, tipCol, smoothstep(0.45, 0.92, along));
                  col += vec3(0.55, 0.85, 1.0) * shockDiamond * (0.65 + 0.5 * uThrust);

                  float alpha = edgeFade * tailFade * (0.68 + 0.32 * turb) * clamp(0.75 + 0.40 * uThrust, 0.0, 1.0);
                  if (alpha < 0.02) discard;
                  gl_FragColor = vec4(col * (1.25 + 0.35 * uThrust), alpha);
                }
              `,
              transparent: true,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
              side: THREE.DoubleSide,
            });

            const rocketFlames = [];
            for (const s of [-1, 1]) {
              const pod = new THREE.Group();
              pod.position.set(s * 0.24, -0.02, -0.10);
              const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 0.42, 10), darkTitaniumMat);
              housing.rotation.x = Math.PI / 2;
              const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.088, 0.10, 10), goldTrimMat);
              stripe.rotation.x = Math.PI / 2;
              stripe.position.z = 0.06;
              const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.09, 0.12, 10), whiteArmorMat);
              nozzle.rotation.x = Math.PI / 2;
              nozzle.position.z = -0.24;

              // Open-ended tapered plasma exhaust cylinder extending straight BEHIND the nozzle (-Z)!
              const plumeGeo = new THREE.CylinderGeometry(0.088, 0.016, 1.15, 14, 12, true);
              plumeGeo.translate(0, -0.575, 0);
              const plume = new THREE.Mesh(plumeGeo, plasmaExhaustMat);
              plume.rotation.x = Math.PI / 2;
              plume.position.z = -0.28;

              pod.add(housing, stripe, nozzle, plume);
              rocketGroup.add(pod);
              rocketFlames.push(plume);
            }
            gRoot.add(rocketGroup);

            // High-Speed Directional Wind Slipstream Streaks rushing past her wings & trailing behind her back!
            const windGroup = new THREE.Group();
            windGroup.visible = false;
            const windMat = new THREE.MeshBasicMaterial({
              color: 0xdcf7ff,
              transparent: true,
              opacity: 0.38,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            });
            const windStreaks = [];
            for (let i = 0; i < 16; i++) {
              const len = 0.85 + (i % 4) * 0.35;
              const streak = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.001, len, 5), windMat);
              streak.rotation.x = Math.PI / 2;
              const sideX = (i % 2 === 0 ? 1 : -1) * (0.28 + ((i * 37) % 100) / 100 * 1.45);
              const offY = (((i * 53) % 100) / 100 - 0.5) * 0.75;
              const phase = ((i * 71) % 100) / 100;
              windGroup.add(streak);
              windStreaks.push({ mesh: streak, x: sideX, y: offY, phase, speed: 1.8 + (i % 5) * 0.35 });
            }
            gRoot.add(windGroup);

            chestParent.add(gRoot);
            gliderGroup = gRoot;
            // High-Fidelity Anime Jet-Pod Wingtip Weapons (matching ground Gatling & 6-Chamber Grenade Launcher!)
            const wtMetal = new THREE.MeshStandardMaterial({ color: 0x1e2430, metalness: 0.80, roughness: 0.28 });
            const wtCeramic = new THREE.MeshStandardMaterial({ color: 0xedf1f8, metalness: 0.35, roughness: 0.26 });
            const wtGold = new THREE.MeshStandardMaterial({ color: 0xf2bf49, metalness: 0.82, roughness: 0.24 });
            const wtGlowC = new THREE.MeshBasicMaterial({ color: 0x38f6ff });
            const wtGlowO = new THREE.MeshBasicMaterial({ color: 0xff8a24 });
            const wtFlashMat = new THREE.MeshBasicMaterial({ color: 0xffe484, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false });

            // RIGHT WINGTIP -> High-Fidelity 6-Barrel Jet Gatling Minigun Pod!
            const wingGunR = new THREE.Group();
            wingGunR.position.set(1.52, -0.05, -0.14);
            // Aerodynamic pylon fairing attaching flush beneath wingtip
            const wPylonR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.38), wtCeramic);
            wPylonR.position.set(-0.04, 0.08, -0.02);
            const wPylonCollarR = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.04, 0.30), wtGold);
            wPylonCollarR.position.set(-0.04, 0.14, -0.02);
            // Armored receiver housing + side cooling fins
            const wHousingR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.19, 0.48), wtCeramic);
            const wCoreTrimR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.34), wtMetal);
            wCoreTrimR.position.set(0, -0.03, 0.02);
            const wFinROut = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.16, 0.34), wtMetal);
            wFinROut.position.set(0.125, 0.0, 0.02);
            const wFinRIn = wFinROut.clone();
            wFinRIn.position.x = -0.125;
            // Side ammo drum pod with gold rim + glowing cyan energy rail
            const wAmmoDrumR = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 16), wtMetal);
            wAmmoDrumR.rotation.z = Math.PI / 2;
            wAmmoDrumR.position.set(-0.17, -0.02, -0.04);
            const wAmmoRimR = new THREE.Mesh(new THREE.TorusGeometry(0.108, 0.015, 8, 18), wtGold);
            wAmmoRimR.rotation.y = Math.PI / 2;
            wAmmoRimR.position.set(-0.23, -0.02, -0.04);
            const wCoilR = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.46, 12), wtGlowC);
            wCoilR.rotation.x = Math.PI / 2;
            wCoilR.position.set(0, 0.115, 0.10);
            const wSightR = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.045, 0.14), wtMetal);
            wSightR.position.set(0, 0.125, -0.06);
            // 6-barrel rotating Gatling cluster with 3 machined clamps (base/mid/tip)
            const wBarrels = new THREE.Group();
            wBarrels.position.set(0, 0, 0.24);
            for (let i = 0; i < 6; i++) {
              const a = (i / 6) * Math.PI * 2;
              const br = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.84, 10), wtMetal);
              br.rotation.x = Math.PI / 2;
              br.position.set(Math.cos(a) * 0.056, Math.sin(a) * 0.056, 0.36);
              wBarrels.add(br);
            }
            const wBandBase = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.092, 0.055, 16), wtCeramic);
            wBandBase.rotation.x = Math.PI / 2;
            wBandBase.position.z = 0.10;
            const wBandMid = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.052, 16), wtGold);
            wBandMid.rotation.x = Math.PI / 2;
            wBandMid.position.z = 0.38;
            const wBandTip = new THREE.Mesh(new THREE.CylinderGeometry(0.094, 0.094, 0.058, 16), wtCeramic);
            wBandTip.rotation.x = Math.PI / 2;
            wBandTip.position.z = 0.68;
            wBarrels.add(wBandBase, wBandMid, wBandTip);
            // Flared titanium muzzle brake nozzle + gold lip + exact spawn anchor
            const wNozzleR = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.086, 0.16, 16), wtMetal);
            wNozzleR.rotation.x = Math.PI / 2;
            wNozzleR.position.set(0, 0, 1.02);
            const wNozzleRingR = new THREE.Mesh(new THREE.TorusGeometry(0.102, 0.015, 10, 18), wtGold);
            wNozzleRingR.position.set(0, 0, 1.09);
            const wMuzzleR = new THREE.Object3D();
            wMuzzleR.position.set(0, 0, 1.14);
            const wFlashR = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.56, 8), wtFlashMat);
            wFlashR.rotation.x = Math.PI / 2;
            wFlashR.position.set(0, 0, 1.38);
            wFlashR.visible = false;
            wingGunR.add(
              wPylonR, wPylonCollarR, wHousingR, wCoreTrimR, wFinROut, wFinRIn,
              wAmmoDrumR, wAmmoRimR, wCoilR, wSightR, wBarrels, wNozzleR, wNozzleRingR, wFlashR, wMuzzleR
            );
            wingGunR.visible = false;
            wingR.root.add(wingGunR);

            // LEFT WINGTIP -> High-Fidelity 6-Chamber Revolving Jet Grenade / Missile Launcher Pod!
            const wingGunL = new THREE.Group();
            wingGunL.position.set(-1.52, -0.05, -0.14);
            const wPylonL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.38), wtCeramic);
            wPylonL.position.set(0.04, 0.08, -0.02);
            const wPylonCollarL = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.04, 0.30), wtGold);
            wPylonCollarL.position.set(0.04, 0.14, -0.02);
            const wHousingL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.32), wtMetal);
            wHousingL.position.set(0, 0, -0.06);
            const wCapL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.09, 0.36), wtCeramic);
            wCapL.position.set(0, 0.11, 0.02);
            // 6-Chamber Revolving Grenade/Missile Cylinder with glowing amber warheads peeking forward!
            const wDrumL = new THREE.Group();
            wDrumL.position.set(0, 0, 0.18);
            const wDrumCoreL = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.24, 16), wtCeramic);
            wDrumCoreL.rotation.x = Math.PI / 2;
            wDrumL.add(wDrumCoreL);
            for (let i = 0; i < 6; i++) {
              const a = (i / 6) * Math.PI * 2;
              const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.040, 0.040, 0.26, 10), wtMetal);
              ch.rotation.x = Math.PI / 2;
              ch.position.set(Math.cos(a) * 0.088, Math.sin(a) * 0.088, 0);
              const tip = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), wtGlowO);
              tip.position.set(Math.cos(a) * 0.088, Math.sin(a) * 0.088, 0.125);
              wDrumL.add(ch, tip);
            }
            // Ribbed titanium launch tube + gold/ceramic shroud ribs + laser targeting pod
            const wTubeL = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.106, 0.56, 16), wtMetal);
            wTubeL.rotation.x = Math.PI / 2;
            wTubeL.position.z = 0.54;
            const wRibL1 = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.118, 0.048, 14), wtGold);
            wRibL1.rotation.x = Math.PI / 2;
            wRibL1.position.z = 0.36;
            const wRibL2 = new THREE.Mesh(new THREE.CylinderGeometry(0.114, 0.114, 0.045, 14), wtCeramic);
            wRibL2.rotation.x = Math.PI / 2;
            wRibL2.position.z = 0.62;
            const wLaserPodL = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.28, 10), wtCeramic);
            wLaserPodL.rotation.x = Math.PI / 2;
            wLaserPodL.position.set(0.115, -0.095, 0.36);
            const wLaserLensL = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), wtGlowC);
            wLaserLensL.position.set(0.115, -0.095, 0.50);
            const wSightRailL = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.044, 0.42), wtCeramic);
            wSightRailL.position.set(0, 0.128, 0.46);
            const wRingL = new THREE.Mesh(new THREE.TorusGeometry(0.100, 0.022, 10, 20), wtGlowO);
            wRingL.position.z = 0.82;
            wingGunL.add(
              wPylonL, wPylonCollarL, wHousingL, wCapL, wDrumL, wTubeL,
              wRibL1, wRibL2, wLaserPodL, wLaserLensL, wSightRailL, wRingL
            );
            wingGunL.visible = false;
            wingL.root.add(wingGunL);

            // Sculpted Cyber-Katana Energy Wing-Blades (armored hilt, gold guard, tapered core & glowing aura halo!)
            const buildWingKatana = (side) => {
              const g = new THREE.Group();
              g.position.set(side * 1.48, -0.02, 0.08);
              const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.14), wtMetal);
              hilt.position.set(side * 0.12, 0, 0);
              const collar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.22), wtGold);
              collar.position.set(side * 0.28, 0, 0);
              // Swept beveled katana energy blade pointing slightly forward for aggressive silhouette
              const bladeShape = new THREE.Shape();
              bladeShape.moveTo(0, -0.08);
              bladeShape.lineTo(1.65, -0.14);
              bladeShape.lineTo(2.05, 0.0);
              bladeShape.lineTo(1.52, 0.12);
              bladeShape.lineTo(0, 0.09);
              bladeShape.closePath();
              const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.032, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.014, bevelSegments: 1 });
              bladeGeo.rotateX(Math.PI / 2);
              if (side < 0) bladeGeo.scale(-1, 1, 1);
              const coreMat = new THREE.MeshBasicMaterial({ color: 0xeaffff, side: THREE.DoubleSide });
              const coreBlade = new THREE.Mesh(bladeGeo, coreMat);
              coreBlade.position.set(side * 0.30, 0.016, 0.04);
              const auraMat = new THREE.MeshBasicMaterial({
                color: 0x26ecff,
                transparent: true,
                opacity: 0.56,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                side: THREE.DoubleSide,
              });
              const auraBlade = new THREE.Mesh(bladeGeo, auraMat);
              auraBlade.position.set(side * 0.30, 0.018, 0.04);
              auraBlade.scale.set(1.06, 1.5, 1.85);
              g.add(hilt, collar, coreBlade, auraBlade);
              g.visible = false;
              return g;
            };
            const wingBladeR = buildWingKatana(1);
            wingR.root.add(wingBladeR);
            const wingBladeL = buildWingKatana(-1);
            wingL.root.add(wingBladeL);

            gliderWings = {
              left: wingL,
              right: wingR,
              core: corePod,
              energyMat: energyWingMat,
              rocketGroup,
              rocketFlames,
              exhaustTimeU,
              exhaustThrustU,
              windGroup,
              windStreaks,
              windMat,
              wingGunR,
              wingGunL,
              wBarrels,
              wDrumL,
              wFlashR,
              wMuzzleR,
              wMuzzleL: wRingL,
              wingBladeR,
              wingBladeL,
            };

            roboMirrorPairs = [];
            armModel.traverse((node) => {
              if (!node.isBone || node.name === 'robo_root_pole') return;
              const norm = node.name.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
              const leftBone = leftBonesByNorm.get(norm);
              if (leftBone) {
                const history = Array.from({ length: ROBO_HISTORY_LEN }, () => leftBone.quaternion.clone());
                roboMirrorPairs.push({
                  leftBone,
                  rightBone: node,
                  history,
                  savedLeftQ: leftBone.quaternion.clone(),
                  restQ: leftBone.quaternion.clone(),
                  nameLower: norm,
                });
              }
            });
          },
          undefined,
          (err) => console.error('Failed to load right_robo_arm.glb:', err)
        );
      }

      // Relaxed standing arm pose (negative Y bends left elbow forward, positive Y bends right elbow forward!)
      const lArm = loadedVrm.humanoid?.getNormalizedBoneNode('leftUpperArm');
      const rArm = loadedVrm.humanoid?.getNormalizedBoneNode('rightUpperArm');
      const lFore = loadedVrm.humanoid?.getNormalizedBoneNode('leftLowerArm');
      const rFore = loadedVrm.humanoid?.getNormalizedBoneNode('rightLowerArm');
      const lHand = loadedVrm.humanoid?.getNormalizedBoneNode('leftHand');
      const rHand = loadedVrm.humanoid?.getNormalizedBoneNode('rightHand');
      if (lArm) lArm.rotation.set(0.05, 0, -1.24);
      if (rArm) rArm.rotation.set(0.05, 0, 1.24);
      if (lFore) lFore.rotation.set(0, -0.34, 0);
      if (rFore) rFore.rotation.set(0, 0.34, 0);
      if (lHand) lHand.rotation.set(0, 0, 0.14);
      if (rHand) rHand.rotation.set(0, 0, -0.14);

      // Build Transformers weapons ONCE, then mount directly onto her GIANT BIONIC HANDS (robo_hand.L & robo_hand.R)!
      const metalD = new THREE.MeshStandardMaterial({ color: 0x222836, metalness: 0.65, roughness: 0.32 });
      const metalL = new THREE.MeshStandardMaterial({ color: 0xd9e0ec, metalness: 0.45, roughness: 0.28 });
      const goldT = new THREE.MeshStandardMaterial({ color: 0xf2bf49, metalness: 0.78, roughness: 0.28 });
      const glowA = new THREE.MeshBasicMaterial({ color: 0xff8c2b });
      const glowC = new THREE.MeshBasicMaterial({ color: 0x4ef2ff });
      const flashMat = new THREE.MeshBasicMaterial({ color: 0xffe48a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });

      // LEFT BIONIC ARM -> High-Fidelity Anime Revolving 6-Chamber Grenade Launcher!
      const gGrp = new THREE.Group();
      gGrp.visible = false;
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.24), metalD);
      housing.position.set(0, 0.14, 0);
      const receiverCap = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.28), metalL);
      receiverCap.position.set(0, 0.24, 0.02);
      const drum = new THREE.Group();
      drum.position.set(0, 0.34, 0.03);
      const drumCore = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.20, 14), metalL);
      drum.add(drumCore);
      // 6 sculpted chamber flutes with glowing amber warheads peeking through!
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.215, 8), metalD);
        ch.position.set(Math.cos(a) * 0.095, 0, Math.sin(a) * 0.095);
        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 6), glowA);
        tip.position.set(Math.cos(a) * 0.095, 0.105, Math.sin(a) * 0.095);
        drum.add(ch, tip);
      }
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.118, 0.52, 16), metalD);
      tube.position.set(0, 0.58, 0.03);
      const shroudRib1 = new THREE.Mesh(new THREE.CylinderGeometry(0.128, 0.128, 0.045, 14), goldT);
      shroudRib1.position.set(0, 0.44, 0.03);
      const shroudRib2 = new THREE.Mesh(new THREE.CylinderGeometry(0.122, 0.122, 0.042, 14), metalL);
      shroudRib2.position.set(0, 0.62, 0.03);
      const gSightRail = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.36, 0.048), metalL);
      gSightRail.position.set(0, 0.50, 0.145);
      const gRing = new THREE.Mesh(new THREE.TorusGeometry(0.108, 0.024, 10, 20), glowA);
      gRing.rotation.x = Math.PI / 2;
      gRing.position.set(0, 0.84, 0.03);
      gGrp.add(housing, receiverCap, drum, shroudRib1, shroudRib2, tube, gSightRail, gRing);
      let leftRoboHandBone = null;
      loadedVrm.scene.traverse((n) => {
        if (n.isBone && n.name.replace(/[^a-zA-Z0-9]/g, '').toLowerCase() === 'robohandl') leftRoboHandBone = n;
      });
      gGrp.scale.setScalar(0.95);
      gGrp.position.set(0, 0.04, 0);
      if (leftRoboHandBone) leftRoboHandBone.add(gGrp);
      grenadeGroup = gGrp;
      grenadeParts = { housing, drum, tube, ring: gRing };

      // RIGHT BIONIC ARM -> High-Fidelity Anime 6-Barrel Gatling Machine Gun!
      const gunGrp = new THREE.Group();
      gunGrp.visible = false;
      const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.38, 0.26), metalL);
      shroud.position.set(0, 0.18, 0.02);
      const sideFinL = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.30, 0.20), metalD);
      sideFinL.position.set(-0.135, 0.19, 0.02);
      const sideFinR = sideFinL.clone();
      sideFinR.position.x = 0.135;
      // Side ammo feed drum + brass belt!
      const ammoDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.12, 14), metalD);
      ammoDrum.rotation.z = Math.PI / 2;
      ammoDrum.position.set(0.17, 0.16, -0.02);
      const ammoRim = new THREE.Mesh(new THREE.TorusGeometry(0.122, 0.016, 8, 16), goldT);
      ammoRim.rotation.y = Math.PI / 2;
      ammoRim.position.set(0.23, 0.16, -0.02);
      // Top holographic reflex sight
      const sightMount = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 0.06), metalD);
      sightMount.position.set(0, 0.22, 0.16);
      const sightGlass = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.015, 0.055), glowC);
      sightGlass.position.set(0, 0.29, 0.175);
      // 6-barrel rotating Gatling cluster with 3 machined clamps!
      const barrelCluster = new THREE.Group();
      barrelCluster.position.set(0, 0.52, 0.03);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.78, 10), metalD);
        b.position.set(Math.cos(a) * 0.064, 0, Math.sin(a) * 0.064);
        barrelCluster.add(b);
      }
      const bandBase = new THREE.Mesh(new THREE.CylinderGeometry(0.104, 0.104, 0.065, 16), metalL);
      bandBase.position.y = -0.18;
      const bandMid = new THREE.Mesh(new THREE.CylinderGeometry(0.100, 0.100, 0.062, 16), goldT);
      bandMid.position.y = 0.08;
      const bandTip = new THREE.Mesh(new THREE.CylinderGeometry(0.104, 0.104, 0.066, 16), metalL);
      bandTip.position.y = 0.34;
      barrelCluster.add(bandBase, bandMid, bandTip);
      const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.32, 12), glowC);
      coil.position.set(0, 0.22, 0.13);
      const muzzleFlash = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.48, 8), flashMat);
      muzzleFlash.position.set(0, 1.15, 0.03);
      muzzleFlash.visible = false;
      // Flared Steel Muzzle Brake Nozzle + Exact World-Space Bullet Spawn Anchor!
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.126, 0.098, 0.15, 16), metalD);
      nozzle.position.set(0, 0.92, 0.03);
      const nozzleRing = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.018, 10, 18), goldT);
      nozzleRing.rotation.x = Math.PI / 2;
      nozzleRing.position.set(0, 0.985, 0.03);
      const muzzleAnchor = new THREE.Object3D();
      muzzleAnchor.position.set(0, 1.02, 0.03);
      gunGrp.add(shroud, sideFinL, sideFinR, ammoDrum, ammoRim, sightMount, sightGlass, barrelCluster, coil, nozzle, nozzleRing, muzzleFlash, muzzleAnchor);
      // NEVER attach onto human right hand (rHand)! Wait strictly for rightRoboArmModel's bionic hand bone.
      blasterGroup = gunGrp;
      gatlingParts = { shroud, barrels: barrelCluster, coil, flash: muzzleFlash, muzzle: muzzleAnchor };
      function attachGatlingToRightBionic() {
        const hand = rightRoboArmModel.getObjectByName('robo_handL');
        if (!hand) return;
        blasterGroup.scale.setScalar(1.28);
        blasterGroup.position.set(0, 0.04, 0);
        hand.add(blasterGroup);
      }

      root.add(loadedVrm.scene);
      vrm = loadedVrm;
      fighter = createFighter(root,vrm);

      // Load the approved Blender 5.3 unified dual-bionic animation suite (Idle + Weighted Hyper Jump!)
      const animLoader = new GLTFLoader();
      animLoader.load(
        './assets/Seed_DualBionic_Animated.glb?v=11',
        (animGltf) => {
          const model = animGltf.scene;
          model.scale.setScalar(1.12);
          model.visible = false;
          model.traverse((child) => {
            if (child.isMesh) {
              child.castShadow = true;
              child.receiveShadow = true;
              child.frustumCulled = false;
              const srcMat = child.material;
              if (srcMat && !Array.isArray(srcMat)) {
                child.material = new THREE.MeshToonMaterial({
                  color: srcMat.color ? srcMat.color.clone() : new THREE.Color(0xffffff),
                  map: srcMat.map || null,
                  transparent: srcMat.transparent || false,
                  alphaTest: srcMat.alphaTest || (srcMat.transparent ? 0.35 : 0),
                  gradientMap: toonGrad,
                  side: THREE.DoubleSide,
                });
              }
            }
          });

          armor.attach(model);
          const mixer = new THREE.AnimationMixer(model);
          animGltf.animations.forEach((clip) => {
            blenderActions[clip.name] = mixer.clipAction(clip);
          });

          root.add(model);
          blenderIdleModel = model;
          blenderIdleMixer = mixer;
        },
        undefined,
        (err) => console.error('Failed to load Seed_DualBionic_Animated.glb:', err)
      );
    },
    undefined,
    (err) => {
      console.error('Failed to load studio VRM character:', err);
    }
  );

  function lerpBone(name, tx, ty, tz, alpha) {
    const b = vrm?.humanoid?.getNormalizedBoneNode(name);
    if (!b) return;
    b.rotation.x = THREE.MathUtils.lerp(b.rotation.x, tx, alpha);
    b.rotation.y = THREE.MathUtils.lerp(b.rotation.y, ty, alpha);
    b.rotation.z = THREE.MathUtils.lerp(b.rotation.z, tz, alpha);
  }

  // Articulated 2nd-Order Physics Ragdoll State for Death Collapse & Ground Bounce
  const ragdoll = {
    active: false,
    fallDir: -1,
    sideSign: 1,
    pitch: 0,
    pitchVel: 0,
    roll: 0,
    rollVel: 0,
    limbBounce: 0,
    bounced: false,
  };

  function update(dt, elapsed, {
    isMoving,
    isSprinting,
    isGrounded = true,
    velY = 0,
    localFwd = 1,
    localRight = 0,
    turnBank = 0,
    moveSpeed = 0,
    teaTarget = null, teaBalance = null, teaSip = 0, teaTilt = 0,
    cinematicPose = null, // null | 'skyfall' | 'superhero_land' | 'inspect_hands' | 'speak'
    cinematicBlend = 0,
    acting = null,
    lookUp = 0,
    hyperState = null,    // null | 'charge' | 'run_charge' | 'launch' | 'fall' | 'land'
    combatPose = null,
    blades = false,
    weaponMode = 'hand',
    isFiringGun = false,
    grenadeRecoil = 0,
    crosshairAim = null,
    cycloneActive = false,
    vaultKickActive = false,
    backflipProgress = 0,
    dashProgress = 0,
    dashLocalFwd = 1,
    dashLocalRight = 0,
    battling = false,
    guarding = false,
    dodge = 0,
    hurt = 0,
    diving = false,
    hyperCharge = 0,
    isGliding = false,
    isRocketFlying = false,
    glideBank = 0,
    rollProgress = 0,     // 0..1 Spider-Man parkour forward roll on high-speed landing!
    isDead = false,
    deathTime = 0,
    ragdollFwd = -1,
    ragdollSide = 0.35,
  }) {
    if (!vrm) return;
    fighter.restore();

    // =========================================================================
    // ARTICULATED PHYSICS RAGDOLL & DEATH COLLAPSE SIMULATION
    // =========================================================================
    if (isDead) {
      if (!ragdoll.active) {
        ragdoll.active = true;
        ragdoll.fallDir = ragdollFwd >= 0.15 ? 1 : -1;
        ragdoll.sideSign = ragdollSide >= 0 ? 1 : -1;
        ragdoll.pitch = 0.10 * ragdoll.fallDir;
        ragdoll.pitchVel = (2.55 + Math.min(1.4, Math.abs(ragdollFwd))) * ragdoll.fallDir;
        ragdoll.roll = 0;
        ragdoll.rollVel = ragdoll.sideSign * (1.15 + Math.min(0.8, Math.abs(ragdollSide)));
        ragdoll.limbBounce = 0;
        ragdoll.bounced = false;
        if (blenderIdleActive && blenderIdleMixer) {
          blenderIdleMixer.stopAllAction();
          blenderIdleActive = false;
          activeBlenderKey = null;
          blenderExitTimer = 0;
        }
        if (blenderIdleModel) blenderIdleModel.visible = false;
        vrm.scene.visible = true;
      }

      if (gatlingParts?.flash) gatlingParts.flash.visible = false;
      if (gliderWings?.windGroup) gliderWings.windGroup.visible = false;
      glideMorph = THREE.MathUtils.lerp(glideMorph, 0, Math.min(1, dt * 8));
      armor.update(elapsed, null, 0, blades, dt);

      // Integrate rotational gravity torque + floor restitution bounce at ±85° (1.48 rad)
      const rDt = Math.min(0.05, Math.max(0.001, dt));
      const gravTorque = 11.2 * Math.sin(Math.min(Math.PI * 0.5, Math.abs(ragdoll.pitch) + 0.24)) * ragdoll.fallDir;
      ragdoll.pitchVel += gravTorque * rDt;
      ragdoll.pitch += ragdoll.pitchVel * rDt;

      const maxPitch = 1.48;
      if (Math.abs(ragdoll.pitch) >= maxPitch) {
        ragdoll.pitch = maxPitch * ragdoll.fallDir;
        if (!ragdoll.bounced || Math.abs(ragdoll.pitchVel) > 0.65) {
          ragdoll.limbBounce = Math.min(1.0, Math.abs(ragdoll.pitchVel) * 0.22 + 0.42);
          ragdoll.pitchVel = -ragdoll.pitchVel * 0.28;
          ragdoll.bounced = true;
        } else {
          ragdoll.pitchVel = 0;
        }
      }

      ragdoll.roll += ragdoll.rollVel * rDt;
      ragdoll.rollVel *= Math.exp(-rDt * 4.8);
      ragdoll.roll = THREE.MathUtils.clamp(ragdoll.roll, -0.38, 0.38);
      ragdoll.limbBounce *= Math.exp(-rDt * 5.6);

      const collapseT = THREE.MathUtils.clamp(Math.abs(ragdoll.pitch) / maxPitch, 0, 1);
      const stagger = Math.sin(THREE.MathUtils.clamp(deathTime / 0.32, 0, 1) * Math.PI) * (1 - collapseT * 0.72);
      const whip = ragdoll.limbBounce * Math.sin(deathTime * 21.0);
      const fd = ragdoll.fallDir; // -1 = supine (on back), +1 = prone (on front)
      const sd = ragdoll.sideSign;
      const rSmooth = Math.min(1, rDt * 18 + 0.16);

      // Pivot body onto the ground cushion (y = 0.15m when flat so torso, head & limbs rest ON asphalt, never underground!)
      vrm.scene.rotation.order = 'YXZ';
      vrm.scene.rotation.x = ragdoll.pitch;
      vrm.scene.rotation.z = ragdoll.roll * (1 - collapseT * 0.45);
      vrm.scene.position.set(0, 0.15 * collapseT, 0);

      if (vrm.expressionManager) {
        vrm.expressionManager.setValue('blink', THREE.MathUtils.clamp(deathTime * 3.0, 0, 1));
      }

      // Legs: asymmetric knee buckle during fatal stagger -> natural splayed limp ragdoll on pavement
      const buckleKnee = stagger * 1.15;
      lerpBone(
        'leftUpperLeg',
        (-0.22 * fd - stagger * 0.55 + whip * 0.16) * (fd < 0 ? 1 : 0.45),
        0.18 * collapseT,
        0.26 * collapseT + 0.08 * stagger,
        rSmooth
      );
      lerpBone('leftLowerLeg', Math.max(0.08, buckleKnee + 0.46 * collapseT + Math.max(0, whip) * 0.32), 0, 0, rSmooth);
      lerpBone('leftFoot', 0.28 * collapseT, 0, 0.12 * collapseT, rSmooth);

      lerpBone(
        'rightUpperLeg',
        (-0.10 * fd - stagger * 0.32 - whip * 0.14) * (fd < 0 ? 1 : 0.45),
        -0.22 * collapseT,
        -0.22 * collapseT - 0.06 * stagger,
        rSmooth
      );
      lerpBone('rightLowerLeg', Math.max(0.06, buckleKnee * 0.72 + 0.20 * collapseT + Math.max(0, -whip) * 0.24), 0, 0, rSmooth);
      lerpBone('rightFoot', 0.34 * collapseT, 0, -0.10 * collapseT, rSmooth);

      // Arms: fling open from impact -> settle limp & sprawled across the pavement
      const fling = (1 - collapseT) * 0.65;
      lerpBone(
        'leftUpperArm',
        (-0.35 * fd - fling * 0.55 + whip * 0.20),
        -0.24 * collapseT,
        -0.52 - 0.38 * collapseT - fling * 0.25,
        rSmooth
      );
      lerpBone('leftLowerArm', 0, -0.62 * collapseT - fling * 0.45 - Math.abs(whip) * 0.22, 0, rSmooth);
      lerpBone('leftHand', 0.18 * collapseT, 0, 0.22 * collapseT, rSmooth);

      lerpBone(
        'rightUpperArm',
        (-0.20 * fd - fling * 0.45 - whip * 0.18),
        0.28 * collapseT,
        0.56 + 0.46 * collapseT + fling * 0.25,
        rSmooth
      );
      lerpBone('rightLowerArm', 0, 0.48 * collapseT + fling * 0.40 + Math.abs(whip) * 0.20, 0, rSmooth);
      lerpBone('rightHand', 0.15 * collapseT, 0, -0.20 * collapseT, rSmooth);

      for (const side of [1, -1]) {
        const prefix = side === 1 ? 'left' : 'right';
        for (const finger of ['Index', 'Middle', 'Ring', 'Little']) {
          for (const segment of ['Proximal', 'Intermediate', 'Distal']) {
            lerpBone(prefix + finger + segment, 0, 0, -side * 0.14, rSmooth);
          }
        }
      }

      // Spine, Chest, Neck & Head: snap back on hit -> limp sideways head roll on pavement
      lerpBone('hips', -0.14 * stagger * fd, 0.12 * sd * collapseT, 0.08 * sd * stagger, rSmooth);
      lerpBone('spine', (-0.18 * fd * stagger) + 0.08 * fd * collapseT + whip * 0.10, 0.14 * sd * collapseT, 0, rSmooth);
      lerpBone('chest', (-0.14 * fd * stagger) + 0.06 * fd * collapseT - whip * 0.08, 0.12 * sd * collapseT, 0, rSmooth);
      lerpBone('neck', (-0.28 * fd * stagger) + 0.10 * fd * collapseT, 0.28 * sd * collapseT, 0.12 * sd * collapseT, rSmooth);
      lerpBone('head', (-0.34 * fd * stagger) + 0.14 * fd * collapseT + whip * 0.14, 0.56 * sd * collapseT, 0.18 * sd * collapseT, rSmooth);

      const hipsNode = vrm.humanoid?.getNormalizedBoneNode('hips');
      if (hipsNode) {
        hipsNode.position.y = THREE.MathUtils.lerp(hipsNode.position.y, baseHipsY - 0.14 * stagger, rSmooth);
      }

      vrm.update(rDt);

      // Power-down both Giant Bionic Arms so they collapse limp onto the pavement alongside her shoulders!
      if (roboRootPoleRef && roboRootBaseQuat) {
        _ikAuxE.set(0.18 * fd * collapseT + whip * 0.08, 0, 0);
        _ikAuxQ.setFromEuler(_ikAuxE);
        roboRootPoleRef.quaternion.slerp(tmpBraceQ.copy(roboRootBaseQuat).multiply(_ikAuxQ), rSmooth);
      }
      for (let i = 0; i < roboMirrorPairs.length; i++) {
        const pair = roboMirrorPairs[i];
        const n = pair.nameLower;
        if (n === 'roboshoulderl') {
          tmpBraceEuler.set(0.12 * fd * collapseT, 0, 0.36 * collapseT);
        } else if (n === 'roboupperarml') {
          tmpBraceEuler.set(-0.28 * fd * collapseT + whip * 0.14, 0.18 * collapseT, 0.48 * collapseT);
        } else if (n === 'roboforearml') {
          tmpBraceEuler.set(0.22 * collapseT - whip * 0.12, 0, 0.32 * collapseT);
        } else {
          tmpBraceEuler.set(0.16 * collapseT, 0, 0.25 * collapseT);
        }
        tmpBraceQ.copy(pair.restQ).multiply(tmpHoverQ.setFromEuler(tmpBraceEuler));
        pair.leftBone.quaternion.slerp(tmpBraceQ, rSmooth);
        pair.rightBone.quaternion.slerp(tmpBraceQ, rSmooth);
      }
      if (rightRoboArmModel && roboRootPoleRef && roboMirrorParentRef) {
        roboMirrorParentRef.updateMatrixWorld(true);
        tmpInvParentMat.copy(roboMirrorParentRef.matrixWorld).invert();
        tmpRelMat.multiplyMatrices(tmpInvParentMat, roboRootPoleRef.matrixWorld);
        tmpRelMat.decompose(rightRoboArmModel.position, rightRoboArmModel.quaternion, rightRoboArmModel.scale);
      }
      return;
    } else if (ragdoll.active) {
      ragdoll.active = false;
      ragdoll.pitch = 0;
      ragdoll.pitchVel = 0;
      ragdoll.roll = 0;
      ragdoll.rollVel = 0;
      ragdoll.limbBounce = 0;
      ragdoll.bounced = false;
      vrm.scene.rotation.set(0, 0, 0);
      vrm.scene.position.set(0, 0, 0);
      if (vrm.expressionManager) {
        vrm.expressionManager.setValue('blink', 0);
      }
      if (roboRootPoleRef && roboRootBaseQuat) {
        roboRootPoleRef.quaternion.copy(roboRootBaseQuat);
      }
    }

    const bladesOpen=blades && !isRocketFlying && !isGliding && !cinematicPose && !rollProgress;
    armor.update(elapsed,combatPose,hyperCharge,bladesOpen,dt);

    // Staggered Transformers-Style Mechanical Unfold:
    // - RIGHT BIONIC ARM -> 6-Barrel Spinning Gatling Machine Gun
    // - LEFT BIONIC ARM  -> Heavy Ribbed Grenade Launcher!
    // Stow the barrels for a melee strike or a crossed-arm block. The gun
    // stays selected and deploys again as soon as the wrists are free.
    // Animate wheel shots on their own clock without starting automatic fire.
    const special=weaponMode==='gun' && combatPose?.salvo && combatPose.skill;
    const sinceShot=special ? combatPose.age-combatPose.contact : -1;
    const charge=special==='rail' && sinceShot<0 ? combatPose.age/combatPose.contact : 0;
    const kick=special && sinceShot>=0 ? Math.sin(Math.PI*Math.min(1,sinceShot/.21)) : 0;
    if(special && special!=='grenade' && sinceShot>=0 && sinceShot<(special==='burst'?.32:.1))isFiringGun=true;
    const stowGun = !isFiringGun && (guarding || combatPose && !combatPose.salvo);
    const wantGun = weaponMode === 'gun' && !stowGun && !isRocketFlying && !isGliding && !cinematicPose && !hyperState && !rollProgress;
    blasterMorph = THREE.MathUtils.lerp(blasterMorph, wantGun ? 1 : 0, Math.min(1, dt * (wantGun ? 6.5 : stowGun ? 22 : 10.0)));
    const showGun = blasterMorph > 0.04;
    if (blasterGroup && gatlingParts) {
      blasterGroup.visible = showGun;
      if (showGun) {
        const s1 = THREE.MathUtils.smoothstep(blasterMorph, 0.0, 0.42);   // Armor shroud unfolds
        const s2 = THREE.MathUtils.smoothstep(blasterMorph, 0.25, 0.78);  // 6 barrels telescope forward
        const s3 = THREE.MathUtils.smoothstep(blasterMorph, 0.55, 1.0);   // Energy coil locks & spins!
        gatlingParts.shroud.scale.set(0.25 + 0.75 * s1, 0.2 + 0.8 * s1, 0.25 + 0.75 * s1);
        gatlingParts.barrels.scale.set(0.2 + 0.8 * s2, 0.1 + 0.9 * s2, 0.2 + 0.8 * s2);
        const recoilKick = (isFiringGun && s3 > 0.8) ? Math.abs(Math.sin(elapsed * 58.0)) * 0.065 : 0;
        gatlingParts.barrels.position.y = 0.24 + 0.28 * s2 - recoilKick - kick*(special==='rail'?.16:.08); // Full deploy = 0.52 (exact match to shroud!)
        gatlingParts.shroud.position.z = 0.02 - recoilKick * 0.25;
        gatlingParts.barrels.rotation.y += dt * (isFiringGun ? 28.0 : 1.8) * s3;
        const coilPulse = charge ? 1+.42*charge : isFiringGun ? (1.0 + Math.sin(elapsed * 75.0) * 0.25) : 1.0;
        gatlingParts.coil.scale.set(Math.max(0.01, s3 * coilPulse), Math.max(0.01, s3), Math.max(0.01, s3 * coilPulse));
        gatlingParts.flash.visible = Boolean(isFiringGun && s3 > 0.80 && Math.sin(elapsed * 95.0) > -0.35);
        if (gatlingParts.flash.visible) {
          const fl = 1.15 + Math.random() * 1.15;
          gatlingParts.flash.scale.set(fl * 0.95, fl * 1.55, fl * 0.95);
          gatlingParts.flash.rotation.y = Math.random() * Math.PI * 2;
        }
      }
    }
    if (grenadeGroup && grenadeParts) {
      grenadeGroup.visible = showGun;
      if (showGun) {
        const s1 = THREE.MathUtils.smoothstep(blasterMorph, 0.05, 0.48);
        const s2 = THREE.MathUtils.smoothstep(blasterMorph, 0.30, 0.85);
        const s3 = THREE.MathUtils.smoothstep(blasterMorph, 0.60, 1.0);
        grenadeParts.housing.scale.setScalar(0.2 + 0.8 * s1);
        grenadeParts.drum.scale.set(0.2 + 0.8 * s2, 0.2 + 0.8 * s2, 0.2 + 0.8 * s2);
        grenadeParts.tube.scale.set(0.2 + 0.8 * s2, 0.1 + 0.9 * s2, 0.2 + 0.8 * s2);
        grenadeParts.tube.position.y = 0.28 + 0.30 * s2; // Full deploy = 0.58 (exact match to drum!)
        grenadeParts.ring.scale.setScalar(Math.max(0.01, s3) * (1 + Math.sin(elapsed * 8.0) * 0.08));
      }
    }

    const smooth = 1 - Math.exp(-dt * (18 + 9 * sprintBlend));
    const damp = THREE.MathUtils.damp;
    const stride = isMoving ? THREE.MathUtils.smoothstep(moveSpeed, 0.12, 1.3) : 0;
    moveBlend = damp(moveBlend, stride, 13, dt);
    sprintBlend = damp(sprintBlend, THREE.MathUtils.smoothstep(moveSpeed, 2.2, 6.8), 12, dt);
    const length = Math.max(1, Math.hypot(localFwd, localRight));
    smoothFwd = damp(smoothFwd, isMoving ? localFwd / length : 0, 14, dt);
    smoothStrafe = damp(smoothStrafe, isMoving ? localRight / length : 0, 14, dt);

    // Smooth Transformers mechanical morph weight (0 = bionic arms, 1 = deployed cyber-glider / rocket-flight wings!)
    const wantsWings = (isGliding || isRocketFlying) && !cinematicPose;
    const targetGlideMorph = wantsWings ? 1 : 0;
    glideMorph = THREE.MathUtils.lerp(glideMorph, targetGlideMorph, Math.min(1, dt * (wantsWings ? 7.5 : 10.5)));

    // Center-of-mass forward parkour roll OR Gymnastic 360° Aerial Backflip Kick on vrm.scene!
    if (rollProgress > 0 && !cinematicPose) {
      const ease = rollProgress * rollProgress * (3 - 2 * rollProgress);
      const theta = ease * Math.PI * 2;
      const C = 0.56; // Tucked body center-of-mass radius above road
      vrm.scene.rotation.order = 'YXZ';
      vrm.scene.rotation.x = theta;
      vrm.scene.rotation.z = Math.sin(rollProgress * Math.PI) * 0.16; // Subtle right-shoulder parkour tilt
      vrm.scene.position.set(0, C * (1 - Math.cos(theta)), C * Math.sin(theta) * 0.45);
    } else if (backflipProgress > 0 && !cinematicPose) {
      const ease = backflipProgress * backflipProgress * (3 - 2 * backflipProgress);
      const theta = -ease * Math.PI * 2; // Crisp backward 360° gymnastic somersault!
      const C = 0.68;
      vrm.scene.rotation.order = 'YXZ';
      vrm.scene.rotation.x = theta;
      vrm.scene.rotation.z = 0;
      vrm.scene.position.set(0, C * (1 - Math.cos(theta)) * 0.4, 0);
    } else if (dashProgress > 0 && !cinematicPose) {
      // Crisp Omnidirectional Ground Dash & Mid-Air Jump-Dash tilt along exact direction (W/A/S/D)!
      const env = Math.sin(dashProgress * Math.PI);
      const dLen = Math.max(1, Math.hypot(dashLocalFwd, dashLocalRight));
      vrm.scene.rotation.order = 'YXZ';
      vrm.scene.rotation.x = (dashLocalFwd / dLen) * 0.44 * env;
      vrm.scene.rotation.z = -(dashLocalRight / dLen) * 0.40 * env;
      vrm.scene.position.set(0, 0.08 * env, 0);
    } else if (vrm.scene.rotation.x !== 0 || vrm.scene.position.y !== 0 || vrm.scene.position.z !== 0) {
      vrm.scene.rotation.x = 0;
      vrm.scene.rotation.z = 0;
      vrm.scene.position.set(0, 0, 0);
    }

    // Keep every attack on one skeleton, including free swings between targets.
    const hasBlenderRig=Boolean(blenderIdleModel && blenderIdleMixer);
    const wantDashBlender = Boolean(
      hasBlenderRig &&
      dashProgress > 0 &&
      !combatPose &&
      !isGliding && !isRocketFlying && !cinematicPose &&
      (blenderActions.Dash_Forward || blenderActions.Dash_Air)
    );
    const wantHyperBlender = Boolean(
      hasBlenderRig &&
      !wantDashBlender &&
      hyperState &&
      hyperState !== 'run_charge' &&
      !isGliding &&
      !isRocketFlying &&
      glideMorph < 0.06 &&
      rollProgress <= 0 &&
      !cinematicPose
    );
    const wantHoverBlender = Boolean(
      hasBlenderRig &&
      !wantHyperBlender &&
      blenderActions.Idle_BionicHover &&
      !blades && !battling && !combatPose && weaponMode !== 'gun' && !isFiringGun && activeFlourish === 'bionic_hover' &&
      !isMoving &&
      moveBlend < 0.08 &&
      isGrounded &&
      !cinematicPose
    );

    if (wantDashBlender) {
      blenderExitTimer = 0;
      activeFlourish = null;
      if (!blenderIdleActive) {
        blenderIdleActive = true;
        activeBlenderKey = null;
      }
      vrm.scene.visible = false;
      blenderIdleModel.visible = true;
      let dashKey = 'Dash_Forward';
      if (!isGrounded && blenderActions.Dash_Air) dashKey = 'Dash_Air';
      else if (Math.abs(dashLocalRight) > Math.abs(dashLocalFwd)) {
        dashKey = dashLocalRight < 0 ? 'Dash_Left' : 'Dash_Right';
      } else if (dashLocalFwd < 0) {
        dashKey = 'Dash_Backward';
      }
      if (!blenderActions[dashKey]) dashKey = 'Dash_Forward';
      playBlenderAction(dashKey, { loop: THREE.LoopOnce, fade: 0.06, timeScale: 1.75 });
      blenderIdleMixer.update(dt);
      return;
    } else if (wantHyperBlender) {
      blenderExitTimer = 0;
      activeFlourish = null;
      if (!blenderIdleActive) {
        blenderIdleActive = true;
        activeBlenderKey = null;
      }
      vrm.scene.visible = false;
      blenderIdleModel.visible = true;

      if (hyperState === 'charge') {
        playBlenderAction('Jump_HyperCharge', { loop: THREE.LoopOnce, fade: 0.16, timeScale: 0 });
        const act = blenderActions.Jump_HyperCharge;
        if (act) {
          // Scrub smoothly across the coiled charge hold (Frames 1..48 = 0.0s..1.60s) as charge builds!
          const targetTime = 0.18 + hyperCharge * 1.42;
          act.time = THREE.MathUtils.lerp(act.time, targetTime, Math.min(1, dt * 14));
        }
      } else if (hyperState === 'run_charge') {
        playBlenderAction('Jump_HyperRunCharge', { loop: THREE.LoopRepeat, fade: 0.16, timeScale: 1.15 });
        const act = blenderActions.Jump_HyperRunCharge;
        // Loop only the low forward charge-stride portion (0.0s..0.95s) while holding Space on the move!
        if (act && act.time > 0.92) act.time = 0.05;
      } else if (hyperState === 'launch') {
        playBlenderAction('Jump_HyperCharge', { loop: THREE.LoopOnce, fade: 0.10, startTime: 1.66, timeScale: 1.35 });
      } else if (hyperState === 'fall') {
        playBlenderAction('Jump_HyperFall', { loop: THREE.LoopRepeat, fade: 0.22, timeScale: 1.0 });
      } else if (hyperState === 'land') {
        playBlenderAction('Jump_HyperLand', { loop: THREE.LoopOnce, fade: 0.10, timeScale: 1.05 });
      }
      blenderIdleMixer.update(dt);
      return;
    } else if (wantHoverBlender) {
      blenderExitTimer = 0;
      if (!blenderIdleActive) {
        blenderIdleActive = true;
        activeBlenderKey = null;
      }
      playBlenderAction('Idle_BionicHover', { loop: THREE.LoopOnce, fade: 0.18, timeScale: 1.0 });
      flourishTimer += dt;
      vrm.scene.visible = false;
      blenderIdleModel.visible = true;
      blenderIdleMixer.update(dt);
      if (flourishTimer >= 6.0) {
        activeFlourish = null;
        blenderExitTimer = BLENDER_EXIT_DUR;
        playBlenderAction('Idle_Breathing', { loop: THREE.LoopRepeat, fade: BLENDER_EXIT_DUR, timeScale: 1.0 });
        idleWaitTimer = 3.2 + Math.random() * 2.8;
      }
      return;
    } else if (blenderIdleActive) {
      // Smooth 0.24s crossfade into standing Idle_Breathing BEFORE swapping back to VRM walk/sprint (ZERO cut-off!)
      if (!cinematicPose && !combatPose && !battling && !blades && weaponMode !== 'gun' && !diving && blenderActions.Idle_Breathing) {
        if (blenderExitTimer <= 0) {
          blenderExitTimer = BLENDER_EXIT_DUR;
          playBlenderAction('Idle_Breathing', { loop: THREE.LoopRepeat, fade: BLENDER_EXIT_DUR, timeScale: 1.0 });
        }
        blenderExitTimer -= dt;
        blenderIdleMixer.update(dt);
        if (blenderExitTimer > 0) {
          vrm.scene.visible = false;
          blenderIdleModel.visible = true;
          return;
        }
      }
      blenderIdleMixer.stopAllAction();
      blenderIdleActive = false;
      activeBlenderKey = null;
      blenderExitTimer = 0;
      if (blenderIdleModel) blenderIdleModel.visible = false;
      vrm.scene.visible = true;
    }

    // Detect takeoff to choose between Standing Jump vs Running/Walking Leap,
    // trigger the bionic-arm downward launch thrust, and trigger knee compression on touchdown!
    if (!isGrounded && wasGrounded) {
      jumpType = (isMoving || moveBlend > 0.35) ? 'moving' : 'standing';
      jumpLeadLeft = gaitPhase < 0.5;
      jumpPushWeight = 1.0; // Instant bionic-arm downward push-off on takeoff!
    }
    if (isGrounded && !wasGrounded) {
      landCompression = 1.0;
      jumpPushWeight = 0;
    }
    wasGrounded = isGrounded;
    landCompression = Math.max(0, landCompression - dt * 4.8);
    // Hold bionic launch thrust while ascending, then smoothly release into natural SpringBone physics after apex
    if (!isGrounded && !cinematicPose) {
      const targetPush = velY > 1.5 ? 1.0 : 0.0;
      jumpPushWeight = THREE.MathUtils.lerp(jumpPushWeight, targetPush, Math.min(1, dt * (targetPush > 0.5 ? 16 : 6)));
    } else {
      jumpPushWeight = THREE.MathUtils.lerp(jumpPushWeight, 0, Math.min(1, dt * 12));
    }

    if (moveBlend > 0.02 && isGrounded) {
      // Single continuous gaitPhase (smoothly blending walk -> sprint cadence with ZERO phase snap!)
      const isStrafing = !isSprinting && Math.abs(smoothStrafe) > Math.abs(smoothFwd);
      const isBackpedaling = !isSprinting && smoothFwd < -0.25 && Math.abs(smoothFwd) >= Math.abs(smoothStrafe);
      const cycleMeters = isStrafing ? 1.25 : (isBackpedaling ? 1.45 : 1.65);
      const strideLength = THREE.MathUtils.lerp(cycleMeters, 4.5, sprintBlend);
      const rate = THREE.MathUtils.clamp(moveSpeed / strideLength, 0.32, 2.35);
      lastStrideRate = rate;
      const phaseDir = isBackpedaling ? -1 : 1;
      gaitPhase = (gaitPhase + dt * rate * phaseDir + 1) % 1;
    }

    const breath = Math.sin(elapsed * 1.45);
    const sway = Math.sin(elapsed * 0.65);
    const lookYaw = Math.sin(elapsed * 0.34) * 0.20;
    const idleW = 1 - moveBlend;

    if (cinematicPose === 'skyfall') {
      // Dynamic mid-air descent: knees tuck -> arms brace downward for impact as she approaches the road!
      const t = THREE.MathUtils.clamp(cinematicBlend, 0, 1);
      lerpBone('leftUpperLeg', THREE.MathUtils.lerp(-0.95, -0.65, t), 0.12, 0.14, smooth);
      lerpBone('leftLowerLeg', THREE.MathUtils.lerp(1.55, 0.95, t), 0, 0, smooth);
      lerpBone('leftFoot', THREE.MathUtils.lerp(0.45, -0.15, t), 0, 0, smooth);
      lerpBone('rightUpperLeg', THREE.MathUtils.lerp(-0.25, -0.35, t), -0.08, -0.12, smooth);
      lerpBone('rightLowerLeg', THREE.MathUtils.lerp(0.85, 0.45, t), 0, 0, smooth);
      lerpBone('rightFoot', 0.25, 0, 0, smooth);
      // Arms sweep from high wind-drag to bracing forward for the 3-point impact
      lerpBone('leftUpperArm', THREE.MathUtils.lerp(-0.95, 0.25, t), 0, THREE.MathUtils.lerp(-0.45, -0.82, t), smooth);
      lerpBone('leftLowerArm', 0, THREE.MathUtils.lerp(-1.25, -0.85, t), 0, smooth);
      lerpBone('rightUpperArm', THREE.MathUtils.lerp(-1.15, -0.85, t), 0, THREE.MathUtils.lerp(0.45, 0.72, t), smooth);
      lerpBone('rightLowerArm', 0, THREE.MathUtils.lerp(1.25, 0.55, t), 0, smooth);
      lerpBone('hips', THREE.MathUtils.lerp(0.28, 0.16, t), 0, 0, smooth);
      lerpBone('spine', THREE.MathUtils.lerp(0.35, 0.28, t), 0, 0, smooth);
      lerpBone('chest', THREE.MathUtils.lerp(0.26, 0.22, t), 0, 0, smooth);
      lerpBone('neck', -0.28, 0, 0, smooth);
      lerpBone('head', -0.34, 0, 0, smooth);
      const hipsNode = vrm.humanoid?.getNormalizedBoneNode('hips');
      if (hipsNode) hipsNode.position.y = THREE.MathUtils.lerp(hipsNode.position.y, baseHipsY, smooth);
    } else if (cinematicPose === 'superhero_land') {
      // Multi-stage biomechanical 3-Point Superhero Landing -> Dramatic Head-Lift -> Weighty Push-Off & Uncoil!
      // cinematicBlend = normalized landT in [0, 1]
      const t = THREE.MathUtils.clamp(cinematicBlend, 0, 1);
      // Stage 1 (0.00..0.28): Slam impact & deep springy absorption
      // Stage 2 (0.28..0.56): Hold crouch while lifting head heroically & planting left hand on knee
      // Stage 3 (0.56..1.00): Sequential weighty uncoil (legs -> hips -> spine -> shoulders -> follow-through!)
      const slamBounce = t < 0.18 ? Math.sin((t / 0.18) * Math.PI) * 0.14 : 0;
      const crouchW = 1.0 - THREE.MathUtils.smoothstep(t, 0.52, 0.96);
      const headLift = THREE.MathUtils.smoothstep(t, 0.26, 0.55);
      const uncoilSpine = 1.0 - THREE.MathUtils.smoothstep(t, 0.60, 1.0); // Delayed spine follow-through!
      const armSweep = THREE.MathUtils.smoothstep(t, 0.56, 0.92);

      // Left leg forward kneeling lunge -> planted cleanly ON TOP of asphalt!
      lerpBone('leftUpperLeg', THREE.MathUtils.lerp(-0.14, -1.16 - slamBounce * 0.35, crouchW), 0.18 * crouchW, 0.22 * crouchW, smooth);
      lerpBone('leftLowerLeg', THREE.MathUtils.lerp(0.22, 1.48 + slamBounce * 0.35, crouchW), 0, 0, smooth);
      lerpBone('leftFoot', THREE.MathUtils.lerp(-0.08, -0.32, crouchW), 0, 0, smooth);

      // Right leg trailing knee poised cleanly ABOVE road (never sinking underground!)
      lerpBone('rightUpperLeg', THREE.MathUtils.lerp(0.08, -0.44 - slamBounce * 0.25, crouchW), -0.14 * crouchW, -0.16 * crouchW, smooth);
      lerpBone('rightLowerLeg', THREE.MathUtils.lerp(0.06, 1.24 + slamBounce * 0.25, crouchW), 0, 0, smooth);
      lerpBone('rightFoot', THREE.MathUtils.lerp(-0.04, 0.36, crouchW), 0, 0, smooth);

      // Right fist slammed on asphalt -> sweeps up with natural wrist follow-through as she rises
      const rArmX = THREE.MathUtils.lerp(-1.26, -0.06, armSweep) + Math.sin(armSweep * Math.PI) * 0.28;
      const rArmZ = THREE.MathUtils.lerp(0.58, 1.34, armSweep);
      lerpBone('rightUpperArm', rArmX, 0.20 * crouchW, rArmZ, smooth);
      lerpBone('rightLowerArm', 0, THREE.MathUtils.lerp(0.22, 0.42, armSweep) + Math.sin(armSweep * Math.PI) * 0.55, 0, smooth);
      lerpBone('rightHand', 0.25 * crouchW, 0, -0.18, smooth);

      // Left arm: flung back on impact -> braces forward on knee during push-off -> relaxes down
      const pushBrace = Math.sin(THREE.MathUtils.clamp((t - 0.30) / 0.45, 0, 1) * Math.PI);
      const lArmX = THREE.MathUtils.lerp(0.76, 0.08, armSweep) - pushBrace * 0.95;
      const lArmZ = THREE.MathUtils.lerp(-0.72, -1.34, armSweep);
      lerpBone('leftUpperArm', lArmX, -0.16 * crouchW, lArmZ, smooth);
      lerpBone('leftLowerArm', 0, -THREE.MathUtils.lerp(0.85, 0.46, armSweep) - pushBrace * 0.35, 0, smooth);
      lerpBone('leftHand', 0, 0, 0.16, smooth);

      // Sequential torso uncoil + dramatic chin lift before standing up!
      lerpBone('hips', 0.22 * crouchW, -0.24 * crouchW, 0.06 * crouchW, smooth);
      lerpBone('spine', 0.62 * uncoilSpine + slamBounce * 0.4, 0.20 * crouchW, 0, smooth);
      lerpBone('chest', 0.46 * uncoilSpine + slamBounce * 0.3, 0.14 * crouchW, 0, smooth);
      lerpBone('neck', THREE.MathUtils.lerp(0.18, -0.42, headLift) * uncoilSpine, 0.10 * crouchW, 0, smooth);
      lerpBone('head', THREE.MathUtils.lerp(0.24, -0.48, headLift) * uncoilSpine, 0.12 * crouchW, 0, smooth);

      const hipsNode = vrm.humanoid?.getNormalizedBoneNode('hips');
      if (hipsNode) {
        // Keep hips safely elevated so boots & knees sit flush ON the road (never underground!)
        const dropY = Math.min(0.28, (0.24 + slamBounce * 0.14) * crouchW);
        hipsNode.position.y = THREE.MathUtils.lerp(hipsNode.position.y, Math.max(baseHipsY - 0.28, baseHipsY - dropY), smooth);
      }
    } else if (cinematicPose === 'inspect_hands') {
      // Fluid 2-Beat Hand & Bionic-Arm Showcase (raises right hand, rotates wrist examining palm, clenches fist!)
      const t = THREE.MathUtils.clamp(cinematicBlend, 0, 1);
      const raise = THREE.MathUtils.smoothstep(t, 0.0, 0.32) * (1.0 - THREE.MathUtils.smoothstep(t, 0.78, 1.0));
      const wristFlip = Math.sin(THREE.MathUtils.clamp((t - 0.18) / 0.52, 0, 1) * Math.PI);
      const fistClench = THREE.MathUtils.smoothstep(t, 0.55, 0.78);

      lerpBone('leftUpperLeg', -0.14, 0.14, 0.05, smooth);
      lerpBone('leftLowerLeg', 0.22, 0, 0, smooth);
      lerpBone('rightUpperLeg', 0.08, -0.08, -0.04, smooth);
      lerpBone('rightLowerLeg', 0.06, 0, 0, smooth);

      // Right arm rises smoothly into close-up, rotates forearm to inspect palm & bionic wrist, then clenches!
      lerpBone('rightUpperArm', THREE.MathUtils.lerp(-0.08, -0.82, raise), -0.22 * raise, THREE.MathUtils.lerp(1.32, 0.92, raise), smooth);
      lerpBone('rightLowerArm', 0.25 * wristFlip, THREE.MathUtils.lerp(0.45, 1.48, raise), 0.35 * wristFlip, smooth);
      lerpBone('rightHand', 0.28 * wristFlip - 0.18 * fistClench, 0.45 * wristFlip, -0.24, smooth);

      // Left arm lifts slightly in natural counter-balance
      lerpBone('leftUpperArm', THREE.MathUtils.lerp(0.08, -0.44, raise * 0.75), 0.14 * raise, THREE.MathUtils.lerp(-1.32, -1.06, raise * 0.75), smooth);
      lerpBone('leftLowerArm', 0, -THREE.MathUtils.lerp(0.44, 1.05, raise * 0.75), 0, smooth);
      lerpBone('leftHand', 0.12 * raise, -0.22 * raise, 0.16, smooth);

      // Torso & head track her raised hand naturally, then look up toward the temple!
      lerpBone('hips', 0, 0.14 - 0.10 * raise, -0.04, smooth);
      lerpBone('spine', 0.05 * raise, -0.08 * raise, 0.03 * raise, smooth);
      lerpBone('chest', 0.06 * raise + breath * 0.03, -0.10 * raise, 0.03 * raise, smooth);
      lerpBone('neck', 0.14 * raise, -0.18 * raise, 0.04 * raise, smooth);
      lerpBone('head', 0.20 * raise - 0.08 * fistClench, -0.24 * raise + 0.12 * fistClench, 0.06 * raise, smooth);

      const hipsNode = vrm.humanoid?.getNormalizedBoneNode('hips');
      if (hipsNode) hipsNode.position.y = THREE.MathUtils.lerp(hipsNode.position.y, baseHipsY, smooth);
    } else if (cinematicPose === 'speak' || cinematicPose === 'watch') {
      const {time:beat=elapsed,tired=0,hurt=0,alarm=0,resolve=0,relief=0}=acting||{};
      const lift=lookUp;
      const heave=tired*(.5+.5*Math.sin(beat*4.4+.19*Math.sin(beat*7)));
      const wince=hurt*(.78+.22*Math.sin(beat*7.8));
      const nod=resolve*.09*Math.sin(beat*4)+relief*.16;
      const lean=.22*tired+.09*heave+.11*wince;
      // Expressive Anime Face & Upper-Body Dialogue Performance: gazes left-to-right across Kailasa Nagari in wonder!
      const t = THREE.MathUtils.clamp(cinematicBlend, 0, 1);
      const panGaze = Math.sin(t * Math.PI * 1.65) * 0.24;
      const gestureWave = Math.sin(t * Math.PI * 2.2) * 0.16;

      lerpBone('leftUpperLeg', -0.12, 0.12, 0.05, smooth);
      lerpBone('leftLowerLeg', 0.20, 0, 0, smooth);
      lerpBone('rightUpperLeg', 0.08, -0.08, -0.04, smooth);
      lerpBone('rightLowerLeg', 0.06, 0, 0, smooth);
      lerpBone('leftUpperArm', 0.06 + breath * 0.03 - Math.max(0, gestureWave) * 0.6+.17*heave, .16*wince, -1.28-.15*tired, smooth);
      lerpBone('leftLowerArm', 0, -0.55 - Math.max(0, gestureWave) * 0.8, 0, smooth);
      lerpBone('rightUpperArm', -0.16 + gestureWave * 0.7-.43*wince, -0.08+.24*wince, 1.24+.21*wince, smooth);
      lerpBone('rightLowerArm', -.21*wince, 0.72 + Math.abs(gestureWave) * 0.7+1.13*wince, .24*wince, smooth);
      lerpBone('hips', 0, 0.08 + panGaze * 0.15, -0.03, smooth);
      lerpBone('spine', -.02+lean, panGaze*.22+.15*wince,-.12*wince, smooth);
      lerpBone('chest', -.02+breath*.04-.1*heave-.07*alarm,panGaze*.28-.08*wince,.065*wince, smooth);
      lerpBone('neck', -0.08-lift*.23, panGaze * 0.45, 0.03 * Math.sin(t * Math.PI), smooth);
      lerpBone('head', -.10-lift*.32+breath*.03+.13*wince+nod-.09*alarm-.13*lift*tired,panGaze*.65+.09*Math.sin(beat*1.9)*alarm,.05*Math.cos(t*Math.PI)-.13*wince, smooth);
      const hipsNode = vrm.humanoid?.getNormalizedBoneNode('hips');
      if (hipsNode) hipsNode.position.y = THREE.MathUtils.lerp(hipsNode.position.y, baseHipsY, smooth);
    } else if (rollProgress > 0) {
      // Compact Spider-Man Parkour Forward Shoulder-Roll Tuck (smoothly uncurls straight into full sprint!)
      const tuck = Math.sin(rollProgress * Math.PI);
      const rSmooth = Math.min(1, dt * 26);
      lerpBone('hips', 0.45 * tuck, 0, 0, rSmooth);
      lerpBone('spine', 0.62 * tuck, 0, 0.14 * tuck, rSmooth);
      lerpBone('chest', 0.55 * tuck, 0, 0.12 * tuck, rSmooth);
      lerpBone('neck', 0.45 * tuck, 0, 0, rSmooth);
      lerpBone('head', 0.55 * tuck, 0, 0, rSmooth);
      // Knees tucked tight into chest during roll, then extending straight into next running stride
      lerpBone('leftUpperLeg', -1.42 * tuck, 0.08 * tuck, 0.12 * tuck, rSmooth);
      lerpBone('leftLowerLeg', 2.05 * tuck, 0, 0, rSmooth);
      lerpBone('leftFoot', 0.45 * tuck, 0, 0, rSmooth);
      lerpBone('rightUpperLeg', -1.28 * tuck, -0.08 * tuck, -0.12 * tuck, rSmooth);
      lerpBone('rightLowerLeg', 1.95 * tuck, 0, 0, rSmooth);
      lerpBone('rightFoot', 0.45 * tuck, 0, 0, rSmooth);
      // Arms tucked across shoulder/chest to absorb the parkour roll
      lerpBone('leftUpperArm', -1.05 * tuck, 0.35 * tuck, -0.78, rSmooth);
      lerpBone('leftLowerArm', 0, -1.65 * tuck, 0, rSmooth);
      lerpBone('rightUpperArm', -1.15 * tuck, -0.35 * tuck, 0.78, rSmooth);
      lerpBone('rightLowerArm', 0, 1.65 * tuck, 0, rSmooth);
      const hipsNode = vrm.humanoid?.getNormalizedBoneNode('hips');
      if (hipsNode) hipsNode.position.y = THREE.MathUtils.lerp(hipsNode.position.y, baseHipsY - 0.32 * tuck, rSmooth);
    } else if (isGliding || isRocketFlying || glideMorph > 0.15) {
      // Multi-State Anime Superhero / Jet Flight Locomotion:
      // Smoothly blends Hover Idle <-> Forward Cruise <-> High-Speed Rocket Boost + Climb/Dive Pitch + Banking Roll!
      const boost = isRocketFlying && isSprinting ? moveBlend : 0;
      const climbNorm = THREE.MathUtils.clamp(velY / 10.0, -1, 1); // +1 climbing, -1 diving
      const bank = THREE.MathUtils.clamp(glideBank, -1, 1);
      const speedNorm = THREE.MathUtils.clamp(moveSpeed / 22.0, 0, 1);
      const hoverW = isRocketFlying ? (1.0 - moveBlend) : 0;
      const airFlutter = Math.sin(elapsed * (3.6 + speedNorm * 8.0)) * (0.025 + speedNorm * 0.028);
      const hoverBob = Math.sin(elapsed * 2.2) * 0.055 * hoverW;

      // Dynamic pitch: upright hover -> forward cruise -> bullet-horizontal boost, tilted by climb/dive!
      const basePitch = isRocketFlying ? THREE.MathUtils.lerp(0.12, 0.92, moveBlend) : 0.92;
      const flyPitch = basePitch + boost * 0.28 - climbNorm * 0.34;
      const flyRoll = -bank * (0.28 + moveBlend * 0.26);
      const flyYaw = -bank * 0.16;

      lerpBone('hips', flyPitch + airFlutter * 0.5, flyYaw, flyRoll, smooth);
      lerpBone('spine', 0.08 + flyPitch * 0.12 - climbNorm * 0.08, -flyYaw * 0.35, -flyRoll * 0.18, smooth);
      lerpBone('chest', 0.06 + flyPitch * 0.10 - climbNorm * 0.06, -flyYaw * 0.35, -flyRoll * 0.18, smooth);
      lerpBone('neck', -0.44 * THREE.MathUtils.clamp(flyPitch / 0.95, 0.2, 1.3), -bank * 0.16, -flyRoll * 0.32, smooth);
      lerpBone('head', -0.56 * THREE.MathUtils.clamp(flyPitch / 0.95, 0.2, 1.3), -bank * 0.26, -flyRoll * 0.28, smooth);

      // Legs: graceful bent superhero hover -> trailing cruise -> tight streamlined boost!
      const lHipHover = -0.34 + Math.sin(elapsed * 1.9) * 0.05;
      const rHipHover = -0.06 - Math.sin(elapsed * 1.9) * 0.04;
      const lKneeHover = 0.72 + Math.sin(elapsed * 1.9) * 0.06;
      const rKneeHover = 0.28;
      const cruiseLegL = 0.24 + airFlutter + bank * 0.10;
      const cruiseLegR = 0.14 - airFlutter - bank * 0.10;
      const lHip = THREE.MathUtils.lerp(cruiseLegL, lHipHover, hoverW) + boost * 0.12;
      const rHip = THREE.MathUtils.lerp(cruiseLegR, rHipHover, hoverW) + boost * 0.14;
      const lKnee = THREE.MathUtils.lerp(0.38 - boost * 0.24 - airFlutter, lKneeHover, hoverW);
      const rKnee = THREE.MathUtils.lerp(0.24 - boost * 0.12 + airFlutter, rKneeHover, hoverW);

      lerpBone('leftUpperLeg', lHip, 0.05 - bank * 0.08, 0.08 * (1 - boost * 0.6) + bank * 0.06, smooth);
      lerpBone('leftLowerLeg', Math.max(0.06, lKnee), 0, 0, smooth);
      lerpBone('leftFoot', THREE.MathUtils.lerp(0.56, 0.38, hoverW) + boost * 0.12, 0, 0, smooth);
      lerpBone('rightUpperLeg', rHip, -0.05 - bank * 0.08, -0.08 * (1 - boost * 0.6) + bank * 0.06, smooth);
      lerpBone('rightLowerLeg', Math.max(0.06, rKnee), 0, 0, smooth);
      lerpBone('rightFoot', THREE.MathUtils.lerp(0.54, 0.36, hoverW) + boost * 0.12, 0, 0, smooth);

      // Arms: balanced poised hover -> swept airstream cruise -> tight jet-boost tuck along flanks!
      const armSweepX = isRocketFlying && blades ? 0.78 + airFlutter * 0.8 : THREE.MathUtils.lerp(0.56, 0.14, hoverW) + boost * 0.38 + airFlutter * 0.8;
      const armFlareZ = THREE.MathUtils.lerp(0.68, 0.96, hoverW) - boost * 0.32 + (isRocketFlying && blades ? 0.34 : 0);
      const elbowBend = THREE.MathUtils.lerp(0.32, 0.56, hoverW) - boost * 0.18;
      lerpBone('leftUpperArm', armSweepX - bank * 0.14, -0.22, -armFlareZ, smooth);
      lerpBone('leftLowerArm', 0, -elbowBend, 0, smooth);
      lerpBone('leftHand', 0.08 * boost, 0, 0.16, smooth);
      lerpBone('rightUpperArm', armSweepX + bank * 0.14, 0.22, armFlareZ, smooth);
      lerpBone('rightLowerArm', 0, elbowBend, 0, smooth);
      lerpBone('rightHand', 0.08 * boost, 0, -0.16, smooth);

      const hipsNode = vrm.humanoid?.getNormalizedBoneNode('hips');
      if (hipsNode) hipsNode.position.y = THREE.MathUtils.lerp(hipsNode.position.y, baseHipsY + hoverBob, smooth);
    } else if (!isGrounded) {
      const rise = THREE.MathUtils.clamp(velY / 8.5, -1, 1);

      if (jumpType === 'standing') {
        // 1. STANDING STILL JUMP: vertical symmetric tuck, upright torso, both arms lifting for vertical impulse
        const tuck = Math.max(0, 0.35 + rise * 0.65); // Tucks cleanly on ascent/apex, extends legs down on descent
        lerpBone('leftUpperLeg', -0.58 * tuck - 0.12, 0.06, 0.06, smooth);
        lerpBone('leftLowerLeg', 1.05 * tuck + 0.18, 0, 0, smooth);
        lerpBone('leftFoot', 0.35 * tuck, 0, 0, smooth);

        lerpBone('rightUpperLeg', -0.58 * tuck - 0.12, -0.06, -0.06, smooth);
        lerpBone('rightLowerLeg', 1.05 * tuck + 0.18, 0, 0, smooth);
        lerpBone('rightFoot', 0.35 * tuck, 0, 0, smooth);

        // Both arms lift upward/outward on takeoff, then lower slightly to brace for landing
        const armLift = 0.62 - rise * 0.48;
        lerpBone('leftUpperArm', -0.35 - rise * 0.45, 0, -armLift, smooth);
        lerpBone('leftLowerArm', 0, -0.75 - rise * 0.3, 0, smooth);
        lerpBone('leftHand', 0, 0, 0.14, smooth);

        lerpBone('rightUpperArm', -0.35 - rise * 0.45, 0, armLift, smooth);
        lerpBone('rightLowerArm', 0, 0.75 + rise * 0.3, 0, smooth);
        lerpBone('rightHand', 0, 0, -0.14, smooth);

        lerpBone('hips', 0.02, 0, 0, smooth);
        lerpBone('spine', 0.06 - rise * 0.08, 0, 0, smooth);
        lerpBone('chest', 0.05 - rise * 0.06, 0, 0, smooth);
        lerpBone('neck', 0.04, 0, 0, smooth);
        lerpBone('head', -0.06 + rise * 0.08, 0, 0, smooth);
      } else {
        // 2. RUNNING / WALKING JUMP: smooth 3-phase arc (Ascent drive -> Apex hang -> Descent landing reach!)
        const asc = THREE.MathUtils.clamp((rise + 0.15) / 1.15, 0, 1);  // 1 on takeoff, 0 on landing
        const desc = THREE.MathUtils.clamp((-rise - 0.1) / 0.9, 0, 1); // 0 on takeoff, 1 before touchdown

        // Ascent: lead knee drives high, trail leg trails cleanly; Descent: both legs reach smoothly down to land
        const leadHip = THREE.MathUtils.lerp(-0.34, -0.96, asc);
        const leadKnee = THREE.MathUtils.lerp(0.32, 1.08, asc);
        const trailHip = THREE.MathUtils.lerp(-0.14, 0.48, asc);
        const trailKnee = THREE.MathUtils.lerp(0.38, 0.95, asc);

        const lHip = jumpLeadLeft ? leadHip : trailHip;
        const lKnee = jumpLeadLeft ? leadKnee : trailKnee;
        const rHip = jumpLeadLeft ? trailHip : leadHip;
        const rKnee = jumpLeadLeft ? trailKnee : leadKnee;

        lerpBone('leftUpperLeg', lHip, 0, 0.04, smooth);
        lerpBone('leftLowerLeg', lKnee, 0, 0, smooth);
        lerpBone('leftFoot', THREE.MathUtils.lerp(0.12, 0.34, asc), 0, 0, smooth);

        lerpBone('rightUpperLeg', rHip, 0, -0.04, smooth);
        lerpBone('rightLowerLeg', rKnee, 0, 0, smooth);
        lerpBone('rightFoot', THREE.MathUtils.lerp(0.12, 0.34, asc), 0, 0, smooth);

        // Split arm drive on launch -> balanced outward brace on descent
        const lArmX = (jumpLeadLeft ? 0.55 : -0.82) * asc - 0.2 * desc;
        const rArmX = (jumpLeadLeft ? -0.82 : 0.55) * asc - 0.2 * desc;
        const armFlare = THREE.MathUtils.lerp(0.76, 0.96, asc);
        lerpBone('leftUpperArm', lArmX, 0, -armFlare, smooth);
        lerpBone('leftLowerArm', 0, -THREE.MathUtils.lerp(0.65, 1.25, asc), 0, smooth);
        lerpBone('leftHand', 0, 0, 0.16, smooth);

        lerpBone('rightUpperArm', rArmX, 0, armFlare, smooth);
        lerpBone('rightLowerArm', 0, THREE.MathUtils.lerp(0.65, 1.25, asc), 0, smooth);
        lerpBone('rightHand', 0, 0, -0.16, smooth);

        lerpBone('hips', 0.08 * asc, (jumpLeadLeft ? -0.12 : 0.12) * asc, 0, smooth);
        lerpBone('spine', 0.22 * asc + 0.08 * desc, (jumpLeadLeft ? 0.10 : -0.10) * asc, 0, smooth);
        lerpBone('chest', 0.18 * asc + 0.06 * desc, (jumpLeadLeft ? 0.10 : -0.10) * asc, 0, smooth);
        lerpBone('neck', -0.14 * asc, 0, 0, smooth);
        lerpBone('head', -0.20 * asc, 0, 0, smooth);
      }
    } else {
      // Continuous unified phase across walk & sprint (no split-second direction twitch!)
      const phase = gaitPhase;
      const oppPhase = (phase + 0.5) % 1;

      const wHipL = sampleCycle(WALK_CURVES.hipX, phase);
      const wHipR = sampleCycle(WALK_CURVES.hipX, oppPhase);
      const wKneeL = sampleCycle(WALK_CURVES.kneeX, phase);
      const wKneeR = sampleCycle(WALK_CURVES.kneeX, oppPhase);
      const wFootL = sampleCycle(WALK_CURVES.footX, phase);
      const wFootR = sampleCycle(WALK_CURVES.footX, oppPhase);
      const wArmL = sampleCycle(WALK_CURVES.armX, phase);
      const wArmR = sampleCycle(WALK_CURVES.armX, oppPhase);
      const wElbowL = sampleCycle(WALK_CURVES.elbow, phase);
      const wElbowR = sampleCycle(WALK_CURVES.elbow, oppPhase);
      const wPelvisY = sampleCycle(WALK_CURVES.pelvisY, phase);

      const rHipL = sampleCycle(GOJO_RUN_CURVES.hipX, phase);
      const rHipR = sampleCycle(GOJO_RUN_CURVES.hipX, oppPhase);
      const rKneeL = sampleCycle(GOJO_RUN_CURVES.kneeX, phase);
      const rKneeR = sampleCycle(GOJO_RUN_CURVES.kneeX, oppPhase);
      const rFootL = sampleCycle(GOJO_RUN_CURVES.footX, phase);
      const rFootR = sampleCycle(GOJO_RUN_CURVES.footX, oppPhase);
      const rArmL = sampleCycle(GOJO_RUN_CURVES.armX, phase);
      const rArmR = sampleCycle(GOJO_RUN_CURVES.armX, oppPhase);
      const rElbowL = sampleCycle(GOJO_RUN_CURVES.elbow, phase);
      const rElbowR = sampleCycle(GOJO_RUN_CURVES.elbow, oppPhase);
      const rPelvisY = sampleCycle(GOJO_RUN_CURVES.pelvisY, phase);

      // 2D Locomotion Blendspace weights: Forward, Backward (Backpedal), Left Strafe, Right Strafe!
      const strafeMag = Math.min(1, Math.abs(smoothStrafe)) * (1 - sprintBlend);
      const backMag = Math.max(0, -smoothFwd) * (1 - sprintBlend);
      const fwdWalkScale = Math.min(1, Math.abs(smoothFwd)) * (1 - backMag * 0.15);

      // Clean alternating lateral side-step cycle for Left/Right Strafe (never clips legs!)
      // phase in [0,1): first half = leg A lifts & steps out sideways; second half = leg B lifts & draws in!
      const sAngle = phase * Math.PI * 2;
      const liftL = Math.max(0, Math.sin(sAngle));
      const liftR = Math.max(0, -Math.sin(sAngle));
      const spread = 0.5 + 0.5 * Math.cos(sAngle); // 0 = feet together, 1 = wide lateral athletic stance!

      // In VRM (+X = left): positive Z opens left leg OUTWARD (left), negative Z opens right leg OUTWARD (right)
      const strafeHipZL = (0.04 + spread * 0.34) * strafeMag * moveBlend;
      const strafeHipZR = -(0.04 + spread * 0.34) * strafeMag * moveBlend;
      const strafeLiftHipL = (-0.28 * liftL - 0.12) * strafeMag * moveBlend;
      const strafeLiftHipR = (-0.28 * liftR - 0.12) * strafeMag * moveBlend;
      const strafeKneeL = (0.18 + liftL * 0.68) * strafeMag * moveBlend;
      const strafeKneeR = (0.18 + liftR * 0.68) * strafeMag * moveBlend;
      const strafeFootL = (liftL * 0.22 - 0.06) * strafeMag * moveBlend;
      const strafeFootR = (liftR * 0.22 - 0.06) * strafeMag * moveBlend;

      const hipL =
        THREE.MathUtils.lerp(wHipL * fwdWalkScale, rHipL, sprintBlend) * moveBlend +
        strafeLiftHipL +
        (-0.14 + sway * 0.02) * idleW;
      const hipR =
        THREE.MathUtils.lerp(wHipR * fwdWalkScale, rHipR, sprintBlend) * moveBlend +
        strafeLiftHipR +
        (0.08 - sway * 0.02) * idleW;
      const kneeL =
        THREE.MathUtils.lerp(wKneeL * fwdWalkScale, rKneeL, sprintBlend) * moveBlend +
        strafeKneeL +
        0.24 * idleW +
        landCompression * 0.48;
      const kneeR =
        THREE.MathUtils.lerp(wKneeR * fwdWalkScale, rKneeR, sprintBlend) * moveBlend +
        strafeKneeR +
        0.06 * idleW +
        landCompression * 0.48;
      const footL =
        THREE.MathUtils.lerp(wFootL * fwdWalkScale, rFootL, sprintBlend) * moveBlend +
        strafeFootL +
        (-0.08) * idleW -
        landCompression * 0.22;
      const footR =
        THREE.MathUtils.lerp(wFootR * fwdWalkScale, rFootR, sprintBlend) * moveBlend +
        strafeFootR +
        (-0.04) * idleW -
        landCompression * 0.22;

      const armL = THREE.MathUtils.lerp(wArmL * Math.max(fwdWalkScale, 0.35 * strafeMag), rArmL, sprintBlend) * moveBlend + (0.08 + breath * 0.03) * idleW;
      const armR = THREE.MathUtils.lerp(wArmR * Math.max(fwdWalkScale, 0.35 * strafeMag), rArmR, sprintBlend) * moveBlend + (-0.06 - breath * 0.03) * idleW;
      const elbowL = THREE.MathUtils.lerp(0.46 + breath * 0.05, THREE.MathUtils.lerp(wElbowL, rElbowL, sprintBlend), moveBlend) + strafeMag * 0.25;
      const elbowR = THREE.MathUtils.lerp(0.38 - breath * 0.04, THREE.MathUtils.lerp(wElbowR, rElbowR, sprintBlend), moveBlend) + strafeMag * 0.25;

      // Lively Randomized Anime Idle Flourish State Machine (slow, graceful & auto-cancels when you move/jump!)
      let fFixHair = 0;
      let fLook = 0;
      let fHover = 0;
      let fGauntlet = 0;
      let fT = 0;
      if (idleW > 0.88 && isGrounded && !cinematicPose && !blades && !battling && !combatPose && weaponMode !== 'gun' && !isFiringGun) {
        if (!activeFlourish) {
          idleWaitTimer -= dt;
          if (idleWaitTimer <= 0) {
            // Randomly pick any idle animation (avoiding repeating the exact same one twice in a row)
            const candidates = IDLE_FLOURISHES.filter((f) => f !== lastFlourish);
            activeFlourish = candidates[Math.floor(Math.random() * candidates.length)];
            lastFlourish = activeFlourish;
            flourishTimer = 0;
            flourishDuration =
              activeFlourish === 'bionic_hover' ? 6.0 :
              activeFlourish === 'look_around' ? 6.4 :
              activeFlourish === 'fix_hair' ? 5.6 : 5.4;
          }
        } else {
          flourishTimer += dt;
          fT = THREE.MathUtils.clamp(flourishTimer / flourishDuration, 0, 1);
          const env = THREE.MathUtils.smoothstep(fT, 0.0, 0.22) * (1.0 - THREE.MathUtils.smoothstep(fT, 0.78, 1.0));
          if (activeFlourish === 'fix_hair') fFixHair = env;
          else if (activeFlourish === 'look_around') fLook = env;
          else if (activeFlourish === 'bionic_hover') fHover = env;
          else if (activeFlourish === 'check_gauntlet') fGauntlet = env;

          if (flourishTimer >= flourishDuration) {
            activeFlourish = null;
            idleWaitTimer = 4.2 + Math.random() * 3.2;
          }
        }
      } else {
        activeFlourish = null;
        idleWaitTimer = 3.2;
      }

      // 1. Slow graceful hair brush behind ear ('fix_hair')
      const hairSweep = Math.sin(fT * Math.PI * 2.0) * 0.14 * fFixHair;
      // 2. Slow curious sightseeing gaze ('look_around')
      const gazeYaw = Math.sin(fT * Math.PI * 2.0) * 0.58 * fLook;
      const gazePitch = -Math.sin(fT * Math.PI) * 0.14 * fLook;
      // 3. Bionic-Arm Ground-Push Mid-Air Perch ('bionic_hover'):
      //    Phase A (0.00..0.24): Bionic arms plant firmly down onto the road
      //    Phase B (0.24..0.76): Bionic arms push & hold her suspended while her knees tuck & legs dangle slowly!
      //    Phase C (0.76..1.00): Bionic arms smoothly set her back down
      currentHoverWeight = THREE.MathUtils.lerp(currentHoverWeight, fHover, Math.min(1, dt * 4.5));
      const legDangle = Math.sin(elapsed * 2.1) * 0.22 * currentHoverWeight;
      // 4. Slow cybernetic gauntlet inspection ('check_gauntlet')
      const gauntTurn = Math.sin(fT * Math.PI * 2.0) * 0.32 * fGauntlet;

      // Natural contrapposto stance in idle -> clean alternating side-step strafe -> crisp walk/run
      const strafeTurnYaw = -smoothStrafe * 0.24 * strafeMag;
      const lLegX = THREE.MathUtils.lerp(hipL - landCompression * 0.25, -1.28 + legDangle, currentHoverWeight);
      const lKneeX = THREE.MathUtils.lerp(kneeL, 1.98 - legDangle * 0.6, currentHoverWeight);
      const rLegX = THREE.MathUtils.lerp(hipR - landCompression * 0.25, -1.04 - legDangle, currentHoverWeight);
      const rKneeX = THREE.MathUtils.lerp(kneeR, 1.78 + legDangle * 0.6, currentHoverWeight);

      lerpBone('leftUpperLeg', lLegX, 0.14 * idleW + strafeTurnYaw - 0.18 * currentHoverWeight, 0.06 * idleW + strafeHipZL - 0.10 * currentHoverWeight, smooth);
      lerpBone('leftLowerLeg', lKneeX, 0, 0, smooth);
      lerpBone('leftFoot', THREE.MathUtils.lerp(footL, 0.52, currentHoverWeight), 0, -strafeHipZL * 0.65, smooth);

      lerpBone('rightUpperLeg', rLegX, -0.08 * idleW + strafeTurnYaw + 0.18 * currentHoverWeight, -0.04 * idleW + strafeHipZR + 0.10 * currentHoverWeight, smooth);
      lerpBone('rightLowerLeg', rKneeX, 0, 0, smooth);
      lerpBone('rightFoot', THREE.MathUtils.lerp(footR, 0.48, currentHoverWeight), 0, -strafeHipZR * 0.65, smooth);

      // Arms tucked naturally down by sides -> layered smoothly with visible breathing & idle flourishes!
      const armDrop = THREE.MathUtils.lerp(1.38, THREE.MathUtils.lerp(1.36 - strafeMag * 0.14, 1.06, sprintBlend), moveBlend);
      lerpBone('leftShoulder', -0.02 * breath * idleW, 0, (0.04 + breath * 0.06) * idleW + 0.08 * fHover, smooth);
      lerpBone('rightShoulder', -0.02 * breath * idleW, 0, (-0.04 - breath * 0.06) * idleW - 0.08 * fHover - 0.14 * fFixHair, smooth);

      // Left arm (normal idle + check_gauntlet lift + relaxed hover flare + AAA expressive walk/sprint swing OR rigid ninja blade sweep!)
      const ninjaRunW = bladesOpen && isGrounded && !combatPose && !guarding && !wantsWings && !cinematicPose && !rollProgress
        ? moveBlend * THREE.MathUtils.clamp(0.65 + sprintBlend * 0.35, 0, 1)
        : 0;
      const armSwingBoost = THREE.MathUtils.lerp(1.48, 1.28, sprintBlend) * moveBlend;
      const wristLagL = Math.sin((phase + 0.14) * Math.PI * 2) * (0.14 + 0.10 * sprintBlend) * moveBlend;
      const wristLagR = Math.sin((phase + 0.64) * Math.PI * 2) * (0.14 + 0.10 * sprintBlend) * moveBlend;
      const pumpElbowL = Math.max(0, Math.sin(phase * Math.PI * 2)) * (0.28 + 0.22 * sprintBlend) * moveBlend;
      const pumpElbowR = Math.max(0, Math.sin((phase + 0.5) * Math.PI * 2)) * (0.28 + 0.22 * sprintBlend) * moveBlend;
      const baseLArmX = THREE.MathUtils.lerp(armL * (moveBlend > 0.05 ? armSwingBoost : 1), -0.74, fGauntlet) - 0.12 * fHover;
      const baseLArmZ = -armDrop + breath * 0.035 * idleW + 0.34 * fGauntlet + 0.26 * fHover;
      const baseLElbow = THREE.MathUtils.lerp(elbowL + pumpElbowL, 1.38, fGauntlet) + 0.28 * fHover;
      const lArmTargetX = THREE.MathUtils.lerp(baseLArmX, 1.12, ninjaRunW);
      const lArmTargetZ = THREE.MathUtils.lerp(baseLArmZ, -0.78, ninjaRunW);
      const lElbowTarget = THREE.MathUtils.lerp(baseLElbow, 0.24, ninjaRunW);
      lerpBone('leftUpperArm', lArmTargetX, 0.18 * fGauntlet - 0.18 * ninjaRunW, lArmTargetZ, smooth);
      lerpBone('leftLowerArm', gauntTurn * 0.4, -lElbowTarget, -gauntTurn * 0.5, smooth);
      lerpBone('leftHand', 0.18 * fGauntlet + wristLagL * (1 - ninjaRunW), -0.14 * moveBlend - 0.35 * fGauntlet, 0.18, smooth);

      // Right arm (normal idle + fix_hair brush behind ear + relaxed hover balance + AAA expressive walk/sprint swing OR rigid ninja blade sweep!)
      const baseRArmX = THREE.MathUtils.lerp(armR * (moveBlend > 0.05 ? armSwingBoost : 1), -1.28 + hairSweep, fFixHair) - 0.12 * fHover;
      const baseRArmZ = THREE.MathUtils.lerp(armDrop - breath * 0.035 * idleW, 0.38, fFixHair) - 0.26 * fHover;
      const baseRElbow = THREE.MathUtils.lerp(elbowR + pumpElbowR, 2.08 + hairSweep * 0.8, fFixHair) + 0.28 * fHover;
      const rArmTargetX = THREE.MathUtils.lerp(baseRArmX, 1.12, ninjaRunW);
      const rArmTargetZ = THREE.MathUtils.lerp(baseRArmZ, 0.78, ninjaRunW);
      const rElbowTarget = THREE.MathUtils.lerp(baseRElbow, 0.24, ninjaRunW);
      lerpBone('rightUpperArm', rArmTargetX, -0.28 * fFixHair + 0.18 * ninjaRunW, rArmTargetZ, smooth);
      lerpBone('rightLowerArm', 0.22 * fFixHair, rElbowTarget, 0, smooth);
      lerpBone('rightHand', 0.25 * fFixHair + wristLagR * (1 - ninjaRunW), 0.14 * moveBlend + 0.32 * fFixHair, -0.18, smooth);

      // Keep hips.rotation.y tight so both legs drive STRAIGHT forward without zig-zagging!
      const runChargeCrouch = hyperState === 'run_charge' ? hyperCharge : 0;
      const walkLean = THREE.MathUtils.lerp(0.06, -0.10, backMag);
      const forwardLean = THREE.MathUtils.lerp(walkLean, 0.52, sprintBlend) * moveBlend + landCompression * 0.12 + runChargeCrouch * 0.24 + ninjaRunW * 0.34;
      const strideSin = Math.sin(phase * Math.PI * 2);
      const strafeLeanZ = smoothStrafe * 0.045 * strafeMag * moveBlend + turnBank * 0.12;
      const hipTwist =
        -strideSin * THREE.MathUtils.lerp(0.045, 0.065, sprintBlend) * moveBlend +
        (0.14 + sway * 0.05) * idleW +
        gazeYaw * 0.18 -
        smoothStrafe * 0.12 * strafeMag;
      const upperTwist = -strideSin * THREE.MathUtils.lerp(0.06, 0.13, sprintBlend) * moveBlend;
      const hipRoll =
        Math.cos(phase * Math.PI * 2) * THREE.MathUtils.lerp(0.04, 0.05, sprintBlend) * moveBlend +
        (-0.05 + sway * 0.025) * idleW +
        strafeLeanZ;

      lerpBone('hips', forwardLean * 0.15 - 0.16 * fHover, hipTwist, hipRoll, smooth);
      lerpBone('spine', forwardLean * 0.50 + breath * 0.055 * idleW - 0.14 * fHover, -hipTwist * 0.5 + upperTwist * 0.5 + gazeYaw * 0.24, strafeLeanZ * 0.35 - hipRoll * 0.25 - 0.06 * fFixHair, smooth);
      lerpBone('chest', forwardLean * 0.45 + breath * 0.065 * idleW - 0.10 * fHover, -hipTwist * 0.5 + upperTwist * 0.5 + gazeYaw * 0.32, strafeLeanZ * 0.25 - hipRoll * 0.2 - 0.08 * fFixHair, smooth);
      lerpBone('neck', -forwardLean * 0.42 - breath * 0.025 * idleW + gazePitch * 0.4 + 0.14 * fGauntlet + 0.08 * fHover, lookYaw * 0.35 * idleW + gazeYaw * 0.45 + 0.16 * fGauntlet, -0.10 * fFixHair, smooth);
      lerpBone('head', -forwardLean * 0.52 - breath * 0.03 * idleW + gazePitch * 0.6 + 0.22 * fGauntlet + 0.10 * fHover, lookYaw * 0.65 * idleW + gazeYaw * 0.68 + 0.24 * fGauntlet - 0.14 * fFixHair, sway * 0.04 * idleW - 0.16 * fFixHair, smooth);

      const hipsNode = vrm.humanoid?.getNormalizedBoneNode('hips');
      if (hipsNode) {
        const pelvisBounce =
          THREE.MathUtils.lerp(wPelvisY, rPelvisY, sprintBlend) * moveBlend +
          (breath * 0.012 - 0.018) * idleW -
          landCompression * 0.12 -
          runChargeCrouch * 0.10 -
          currentHoverWeight * (0.28 - Math.sin(elapsed * 2.2) * 0.02); // Drops -0.28m so vertical bionic palms plant SOLIDLY on y=0 road!
        hipsNode.position.y = THREE.MathUtils.lerp(hipsNode.position.y, baseHipsY + pelvisBounce, smooth);
      }
    }

    // Natural anime eye blinking + expressive lip-sync/smile during spoken dialogue!
    blinkTimer -= dt;
    if (vrm.expressionManager) {
      if (blinkTimer < 0) {
        const close = THREE.MathUtils.smoothstep(-blinkTimer, 0, 0.055);
        const open = THREE.MathUtils.smoothstep(-blinkTimer, 0.075, 0.18);
        vrm.expressionManager.setValue('blink', close - open);
        if (blinkTimer < -0.18) {
          vrm.expressionManager.setValue('blink', 0.0);
          blinkTimer = 2.6 + Math.random() * 2.8;
        }
      }
      if(acting){
        const {tired=0,hurt=0,wonder=0,alarm=0,resolve=0,relief=0}=acting;
        const voice=heroSpeech();
        const face=vrm.expressionManager;
        face.setValue('aa',.62*voice+.11*tired+.08*alarm);
        face.setValue('happy',.29*wonder+.25*relief);
        face.setValue('surprised',.33*wonder+.52*alarm);
        face.setValue('sad',.32*tired+.34*hurt);
        face.setValue('angry',.47*resolve+.21*hurt);
        face.setValue('relaxed',.42*relief);
      }else if (cinematicPose === 'speak') {
        const talkWave = Math.max(0, Math.sin(elapsed * 14.0) * 0.55 + Math.sin(elapsed * 23.0) * 0.35);
        vrm.expressionManager.setValue('aa', talkWave * 0.65);
        vrm.expressionManager.setValue('happy', 0.38);
      } else {
        vrm.expressionManager.setValue('aa', 0.0);
        vrm.expressionManager.setValue('happy', activeFlourish === 'bionic_hover' || activeFlourish === 'look_around' ? 0.32 : 0.0);
      }
    }

    if(!acting&&vrm.expressionManager){
      for(const name of ['sad','angry','surprised','relaxed'])vrm.expressionManager.setValue(name,0);
    }
    // When not in idle (moving/airborne/cinematic), smoothly decay hover weight so bionic arms retract cleanly
    if (moveBlend > 0.12 || !isGrounded || cinematicPose) {
      currentHoverWeight = THREE.MathUtils.lerp(currentHoverWeight, 0, Math.min(1, dt * 12));
    }

    // Restore SpringBone leftBone quaternions BEFORE vrm.update(dt) so our hover brace NEVER causes feedback-loop spinning!
    if (hasSavedHoverQuats) {
      for (let i = 0; i < roboMirrorPairs.length; i++) {
        roboMirrorPairs[i].leftBone.quaternion.copy(roboMirrorPairs[i].savedLeftQ);
      }
      hasSavedHoverQuats = false;
    }

    // Transformers-Style Mechanical Bionic-Arm <-> Cyber-Glider Wing Transformation!
    if (roboRootPoleRef && roboRootBaseQuat && roboRootBaseScale) {
      roboRootPoleRef.quaternion.copy(roboRootBaseQuat);
      if (glideMorph > 0.01) {
        // Phase 1 (0 -> 0.55): Bionic arms swing wide & mechanically fold/retract into the armored wing housings!
        const armFold = THREE.MathUtils.smoothstep(glideMorph, 0.0, 0.55);
        const armScale = Math.max(0.001, 1.0 - armFold);
        roboRootPoleRef.scale.copy(roboRootBaseScale).multiplyScalar(armScale);
        if (leftRoboMeshRef) leftRoboMeshRef.visible = armFold < 0.92;
        if (rightRoboArmModel) rightRoboArmModel.visible = armFold < 0.92;
      } else {
        roboRootPoleRef.scale.copy(roboRootBaseScale);
        if (leftRoboMeshRef) leftRoboMeshRef.visible = true;
        if (rightRoboArmModel) rightRoboArmModel.visible = true;
      }
    }

    if (gliderGroup && gliderWings) {
      const showGlider = glideMorph > 0.04;
      gliderGroup.visible = showGlider;
      if (showGlider) {
        // Staggered Transformers mechanical unfold: core -> shoulder pylons -> swept wings -> split wingtip flaps -> cyan energy!
        const s1 = THREE.MathUtils.smoothstep(glideMorph, 0.05, 0.45);
        const s2 = THREE.MathUtils.smoothstep(glideMorph, 0.25, 0.72);
        const s3 = THREE.MathUtils.smoothstep(glideMorph, 0.50, 0.95);
        const energyGlow = THREE.MathUtils.smoothstep(glideMorph, 0.65, 1.0);
        const aeroFlutter = Math.sin(elapsed * 9.0) * 0.025 * s3;

        gliderWings.core.scale.setScalar(0.2 + 0.8 * s1);
        gliderWings.left.root.rotation.set(0, -1.25 * (1 - s1), -0.95 * (1 - s1) + aeroFlutter);
        gliderWings.right.root.rotation.set(0, 1.25 * (1 - s1), 0.95 * (1 - s1) - aeroFlutter);

        gliderWings.left.main.scale.set(0.15 + 0.85 * s2, 1, 0.3 + 0.7 * s2);
        gliderWings.right.main.scale.set(0.15 + 0.85 * s2, 1, 0.3 + 0.7 * s2);
        gliderWings.left.main.rotation.z = -0.75 * (1 - s2) + 0.08 * s2;
        gliderWings.right.main.rotation.z = 0.75 * (1 - s2) - 0.08 * s2;

        gliderWings.left.flap.scale.set(0.05 + 0.95 * s3, 1, 1);
        gliderWings.right.flap.scale.set(0.05 + 0.95 * s3, 1, 1);
        gliderWings.left.flap.rotation.z = -0.85 * (1 - s3) + aeroFlutter * 1.4;
        gliderWings.right.flap.rotation.z = 0.85 * (1 - s3) - aeroFlutter * 1.4;

        gliderWings.left.energy.scale.set(Math.max(0.01, energyGlow), 1, Math.max(0.01, energyGlow));
        gliderWings.right.energy.scale.set(Math.max(0.01, energyGlow), 1, Math.max(0.01, energyGlow));
        gliderWings.energyMat.opacity = (0.42 + Math.sin(elapsed * 7.5) * 0.08) * energyGlow;

        // Twin Dorsal Rocket-Thruster Boosters + Organic Volumetric Plasma-Fire Exhaust Shader!
        if (gliderWings.rocketGroup) {
          gliderWings.rocketGroup.visible = isRocketFlying;
          if (isRocketFlying) {
            gliderWings.exhaustTimeU.value = elapsed;
            const targetThrust = isSprinting ? 1.55 : (moveSpeed > 6 ? 1.05 : 0.60);
            gliderWings.exhaustThrustU.value = THREE.MathUtils.lerp(
              gliderWings.exhaustThrustU.value,
              targetThrust,
              Math.min(1, dt * 10)
            );
          }
        }

        // Wingtip Jet Guns & Energy Blades active while flying!
        const aerialGun = (isRocketFlying || isGliding) && weaponMode === 'gun';
        const aerialBlade = (isRocketFlying || isGliding) && weaponMode === 'blade';
        if (gliderWings.wingGunR && gliderWings.wingGunL) {
          gliderWings.wingGunR.visible = aerialGun;
          gliderWings.wingGunL.visible = aerialGun;
          if (aerialGun) {
            gliderWings.wBarrels.rotation.z += dt * (isFiringGun ? 32.0 : 1.5);
            if (gliderWings.wDrumL) {
              gliderWings.wDrumL.rotation.z += dt * (grenadeRecoil > 0.05 ? 14.0 : 0.45);
            }
            gliderWings.wFlashR.visible = Boolean(isFiringGun && Math.sin(elapsed * 95.0) > -0.35);
            if (gliderWings.wFlashR.visible) {
              const fl = 1.05 + Math.random() * 0.95;
              gliderWings.wFlashR.scale.set(fl, fl, fl * 1.45);
              gliderWings.wFlashR.rotation.z = Math.random() * Math.PI * 2;
            }
          }
        }
        if (gliderWings.wingBladeR && gliderWings.wingBladeL) {
          gliderWings.wingBladeR.visible = aerialBlade;
          gliderWings.wingBladeL.visible = aerialBlade;
          if (aerialBlade) {
            // Sweep cyber-katana wing blades aggressively forward & swing during aerial blade attacks!
            const slashing = !!combatPose?.jet;
            const swingT = slashing ? Math.sin(Math.min(1, combatPose.age / Math.max(0.08, combatPose.length)) * Math.PI) : 0;
            const sideR = slashing && combatPose.side === -1 && !combatPose.both ? 0.15 : 1.0;
            const sideL = slashing && combatPose.side === 1 && !combatPose.both ? 0.15 : 1.0;
            gliderWings.wingBladeR.rotation.y = THREE.MathUtils.lerp(
              gliderWings.wingBladeR.rotation.y,
              -0.32 - swingT * 1.15 * sideR,
              Math.min(1, dt * 18)
            );
            gliderWings.wingBladeL.rotation.y = THREE.MathUtils.lerp(
              gliderWings.wingBladeL.rotation.y,
              0.32 + swingT * 1.15 * sideL,
              Math.min(1, dt * 18)
            );
            const jet=combatPose?.jet;
            const tilt=jet?.angles[0]??0;
            const flare=jet?.angles.length===3?1.4:1;
            gliderWings.wingBladeR.rotation.z = swingT * (.38+tilt) * sideR;
            gliderWings.wingBladeL.rotation.z = swingT * (-.38+(jet?.angles[1]??tilt)) * sideL;
            gliderWings.wingBladeR.rotation.x=swingT*sideR*(jet?.pitch??0)*flare;
            gliderWings.wingBladeL.rotation.x=swingT*sideL*(jet?.pitch??0)*flare;
          }
        }

        // High-Speed Wind Slipstream Streaks rushing past her wings & behind her back!
        if (gliderWings.windGroup) {
          const speedRatio = THREE.MathUtils.clamp((moveSpeed - 7.5) / 13.0, 0, 1);
          const showWind = (isRocketFlying || isGliding) && speedRatio > 0.08;
          gliderWings.windGroup.visible = showWind;
          if (showWind) {
            gliderWings.windMat.opacity = 0.14 + speedRatio * 0.42;
            for (let i = 0; i < gliderWings.windStreaks.length; i++) {
              const st = gliderWings.windStreaks[i];
              const zFlow = ((elapsed * st.speed * (1.2 + speedRatio * 1.8) + st.phase) % 1.0);
              st.mesh.position.set(st.x, st.y, 0.85 - zFlow * 4.2);
              st.mesh.scale.set(1, 0.7 + speedRatio * 0.9, 1);
            }
          }
        }
      }
    }

    for (const side of [1,-1]) {
      const prefix = side===1?'left':'right';
      for(const finger of ['Index','Middle','Ring','Little']) {
        for(const segment of ['Proximal','Intermediate','Distal']) {
          const relax = segment === 'Proximal' ? .26 : segment === 'Intermediate' ? .36 : .24;
          lerpBone(prefix+finger+segment,0,0,-side*(relax+.14*sprintBlend),smooth);
        }
      }
    }
    const bladeNinjaRunning = Boolean(bladesOpen && isMoving && moveBlend > 0.08 && isGrounded && !combatPose && !guarding && !wantsWings && !cinematicPose && !rollProgress);
    fighter.pose(dt,elapsed,{
      enabled:!wantsWings && !cinematicPose && !diving && !rollProgress && !hyperState && !backflipProgress,
      move:combatPose, grounded:isGrounded, speed:moveSpeed, guard:wantGun ? guarding : battling || (bladesOpen && !bladeNinjaRunning),
      dodge, hurt, guarding
    });
    if (diving) {
      lerpBone('spine',.66,0,0,smooth);
      lerpBone('leftUpperLeg',-1.25,0,.13,smooth);
      lerpBone('leftLowerLeg',1.63,0,0,smooth);
      lerpBone('rightUpperLeg',.32,0,-.08,smooth);
      lerpBone('rightLowerLeg',.54,0,0,smooth);
    }
    if(teaBalance){
      const {lean,panic,clock}=teaBalance;
      const wave=Math.sin(clock*14)*panic;
      const weight=1-Math.exp(-15*dt);
      lerpBone('spine',.06+panic*.19,0,-lean*.19,weight);
      lerpBone('head',.13-.34*panic,.11*Math.sin(clock*3),lean*.13,weight);
      for(const side of [-1,1]){
        const arm=side<0?'left':'right';
        lerpBone(arm+'UpperArm',-.22+side*wave*.64,side*.13,side*(.36-.78*panic)+lean*.41,weight);
        lerpBone(arm+'LowerArm',-.09,side*(.32+.47*panic),wave*.21,weight);
        if(panic>0){
          lerpBone(arm+'UpperLeg',-.33+side*wave*.68,0,side*.24,weight*panic);
          lerpBone(arm+'LowerLeg',.82+side*.45*wave,0,0,weight*panic);
        }
      }
    }
    if(!teaTarget&&root.userData.sipping){
      vrm.expressionManager?.setValue('ou',0);
      root.userData.sipping=false;
    }
    if(teaTarget){
      if(teaTarget)root.userData.sipping=true;
      // Solve only the tasting hand, in world space, after the cinematic pose.
      const bone=name=>vrm.humanoid.getNormalizedBoneNode(name);
      const head=bone('head');
      if(head&&teaTarget){
        head.rotation.set(.12-.16*teaSip-.16*teaTilt,0,-.035*teaTilt);
        bone('neck').rotation.x=-.08*teaTilt;
        // Seed-san's lip centre relative to the normalized head pivot.
        const lip=head.localToWorld(new THREE.Vector3(0,.021,.125));
        lip.x+=.08*Math.sin(teaTilt)+.081*Math.cos(teaTilt);
        lip.y+=.081*Math.sin(teaTilt)-.08*Math.cos(teaTilt);
        teaTarget.lerp(lip,teaSip);
        vrm.expressionManager?.setValue('ou',teaSip*.42);
        vrm.expressionManager?.setValue('blink',teaTilt*.82);
      }
      const hand=bone('rightHand'),elbow=bone('rightLowerArm'),shoulder=bone('rightUpperArm');
      if(hand&&elbow&&shoulder){
        const p=new THREE.Vector3(),a=p.clone(),b=p.clone(),q=new THREE.Quaternion(),parent=q.clone();
        const grip=teaTarget.clone().add(new THREE.Vector3(.005,-.04,.105));
        hand.rotation.set(.12,teaTilt*.36,-.22-.32*teaTilt);
        for(let n=0;n<7;n++)for(const joint of [elbow,shoulder]){
          joint.getWorldPosition(p);
          hand.getWorldPosition(a).sub(p).normalize();
          b.subVectors(grip,p).normalize();
          joint.parent.getWorldQuaternion(parent).invert();
          q.setFromUnitVectors(a.applyQuaternion(parent),b.applyQuaternion(parent));
          joint.quaternion.premultiply(q).normalize();
        }
      }
    }
    vrm.update(dt);

    // Save clean SpringBone outputs, then during 'bionic_hover' actively unfold & brace BOTH bionic arms
    // straight downward onto the asphalt so they visibly support her entire suspended body!
    if (roboMirrorPairs.length > 0) {
      for (let i = 0; i < roboMirrorPairs.length; i++) {
        roboMirrorPairs[i].savedLeftQ.copy(roboMirrorPairs[i].leftBone.quaternion);
      }
      hasSavedHoverQuats = true;

      const pushW = diving ? 1 : Math.max(currentHoverWeight, jumpPushWeight);
      if (pushW > 0.005) {
        const hw = pushW;
        // Confirmed visually: restQ already hangs straight down vertically; positive Z splayed arms outward into an M!
        // Keeping roboupperarml & roboforearml tight at vertical restQ (with slight -0.14 Z inward lock)
        // plants BOTH giant bionic arms straight down onto the asphalt road while her tucked feet float in mid-air!
        for (let i = 0; i < roboMirrorPairs.length; i++) {
          const pair = roboMirrorPairs[i];
          const n = pair.nameLower;
          if (n === 'roboshoulderl') {
            pair.leftBone.quaternion.slerp(pair.restQ, hw);
          } else if (n === 'roboupperarml') {
            tmpBraceEuler.set(0.0, 0, -0.14);
            tmpBraceQ.copy(pair.restQ).multiply(tmpHoverQ.setFromEuler(tmpBraceEuler));
            pair.leftBone.quaternion.slerp(tmpBraceQ, hw);
          } else if (n === 'roboforearml') {
            tmpBraceEuler.set(0.0, 0, -0.06);
            tmpBraceQ.copy(pair.restQ).multiply(tmpHoverQ.setFromEuler(tmpBraceEuler));
            pair.leftBone.quaternion.slerp(tmpBraceQ, hw);
          } else if (n === 'robohandl') {
            tmpBraceEuler.set(0.0, 0, 0.55);
            tmpBraceQ.copy(pair.restQ).multiply(tmpHoverQ.setFromEuler(tmpBraceEuler));
            pair.leftBone.quaternion.slerp(tmpBraceQ, hw);
          }
        }
      }
    }

    // Sync rightRoboArmModel rigidly to chestRaw, and replay left SpringBone quaternions
    // with a smooth half-stride phase delay while moving so the two bionic arms alternate
    // forward/backward naturally with ZERO artificial twisting or spinning!
    if (rightRoboArmModel && roboRootPoleRef && roboMirrorParentRef) {
      roboMirrorParentRef.updateMatrixWorld(true);
      tmpInvParentMat.copy(roboMirrorParentRef.matrixWorld).invert();
      tmpRelMat.multiplyMatrices(tmpInvParentMat, roboRootPoleRef.matrixWorld);
      tmpRelMat.decompose(
        rightRoboArmModel.position,
        rightRoboArmModel.quaternion,
        rightRoboArmModel.scale
      );

      // Smooth, glitch-free half-stride delay across Idle / Walk / Sprint / Jump transitions:
      // 1. EMA-filter dt so frame-time micro-jitter never jumps the read cursor.
      // 2. Detect locomotion state transitions (e.g. Sprint -> Walk) and temporarily pull
      //    the delay toward 0 while flushing stale sprint poses out of the ring buffer.
      // 3. Use fractional quaternion slerp between adjacent buffer slots for silky motion.
      const clampedDt = Math.min(0.05, Math.max(0.008, dt));
      avgDt = THREE.MathUtils.lerp(avgDt, clampedDt, 0.12);

      const sprintRateChange = Math.abs(sprintBlend - prevSprintBlend) / clampedDt;
      const moveRateChange = Math.abs(moveBlend - prevMoveBlend) / clampedDt;
      prevSprintBlend = sprintBlend;
      prevMoveBlend = moveBlend;

      const stateChanging = !isGrounded || sprintRateChange > 0.35 || moveRateChange > 0.45;
      if (stateChanging) {
        transitionDamp = Math.min(1, transitionDamp + clampedDt * 6.5);
      } else {
        transitionDamp = Math.max(0, transitionDamp - clampedDt * 2.8);
      }

      const halfStrideSec = 0.36 / Math.max(0.85, lastStrideRate);
      const rawIdealFrames = halfStrideSec / avgDt;
      const targetDelayFrames = Math.min(
        Math.min(ROBO_HISTORY_LEN - 1, 14),
        Math.max(0, moveBlend * (1 - transitionDamp) * rawIdealFrames)
      );
      const cursorSpeed = targetDelayFrames < smoothedDelayFrames ? 12 : 5;
      smoothedDelayFrames = THREE.MathUtils.lerp(
        smoothedDelayFrames,
        targetDelayFrames,
        Math.min(1, clampedDt * cursorSpeed)
      );

      const idx0 = Math.min(ROBO_HISTORY_LEN - 1, Math.floor(smoothedDelayFrames));
      const idx1 = Math.min(ROBO_HISTORY_LEN - 1, idx0 + 1);
      const frac = smoothedDelayFrames - idx0;
      const flushAlpha = transitionDamp > 0.12 ? Math.min(1, clampedDt * 10 * transitionDamp) : 0;
      const outSlerp = Math.min(1, clampedDt * THREE.MathUtils.lerp(14, 9, transitionDamp));

      // Rock-Steady Rigid Blade-Mode Lock (ZERO shaking, ZERO ground clipping!):
      // Solve exact world-space target pose directly from restQ (never tug-of-war slerping back & forth!)
      const bladeIdleGuard = Boolean(bladesOpen && !bladeNinjaRunning && !combatPose && !guarding && !wantsWings && !cinematicPose && !rollProgress);
      if (bladeNinjaRunning || bladeIdleGuard) {
        // Set neutral reference ONCE, solve exact steady target, and flush history buffer cleanly
        for (let i = 0; i < roboMirrorPairs.length; i++) {
          const pair = roboMirrorPairs[i];
          pair.leftBone.quaternion.copy(pair.restQ);
          pair.rightBone.quaternion.copy(pair.restQ);
        }
        root.updateMatrixWorld(false);
        for (const key of ['leftBone', 'rightBone']) {
          const side = key === 'leftBone' ? 1 : -1;
          if (bladeNinjaRunning) _ikGoal.set(side * 0.82, 1.24, -1.25);
          else _ikGoal.set(side * 0.94, 1.38, 0.34);
          _ikGoal.applyMatrix4(root.matrixWorld);
          for (const [start, end] of [['roboupperarml', 'roboforearml'], ['roboforearml', 'robohandl']]) {
            const pair = roboMirrorPairs.find((p) => p.nameLower === start);
            const child = roboMirrorPairs.find((p) => p.nameLower === end)?.[key];
            const joint = pair?.[key];
            if (!child || !joint || !joint.parent) continue;
            joint.parent.updateMatrixWorld(false);
            child.getWorldPosition(_ikWorld);
            _ikAxis.copy(_ikWorld);
            joint.parent.worldToLocal(_ikAxis).sub(joint.position);
            _ikAim.copy(_ikGoal);
            joint.parent.worldToLocal(_ikAim).sub(joint.position);
            if (_ikAxis.lengthSq() < 1e-9 || _ikAim.lengthSq() < 1e-9) continue;
            _ikDeltaQ.setFromUnitVectors(_ikAxis.normalize(), _ikAim.normalize());
            joint.quaternion.premultiply(_ikDeltaQ);
          }
        }
        for (let i = 0; i < roboMirrorPairs.length; i++) {
          const pair = roboMirrorPairs[i];
          for (let h = 0; h < ROBO_HISTORY_LEN; h++) {
            pair.history[h].copy(pair.leftBone.quaternion);
          }
        }
      } else {
        for (let i = 0; i < roboMirrorPairs.length; i++) {
          const { leftBone, rightBone, history } = roboMirrorPairs[i];
          const oldest = history.pop();
          oldest.copy(leftBone.quaternion);
          history.unshift(oldest);

          // During a sprint <-> walk transition, gently flush stale poses from the older state
          if (flushAlpha > 0) {
            for (let h = 1; h < ROBO_HISTORY_LEN; h++) {
              history[h].slerp(leftBone.quaternion, flushAlpha);
            }
          }

          tmpDelayedQ.slerpQuaternions(history[idx0], history[idx1], frac);
          if (roboMirrorPairs[i].beforeStrike) {
            rightBone.quaternion.copy(roboMirrorPairs[i].beforeStrike);
            roboMirrorPairs[i].beforeStrike = null;
          }
          rightBone.quaternion.slerp(tmpDelayedQ, outSlerp);
        }
      }
    }
    // Bionic Cyclone Wheel (Q), Vault Kick (X), and whole-arm Gun/Grenade Recoil from robo_root_pole!
    if (roboRootPoleRef && roboRootBaseQuat && roboRootBaseScale && !wantsWings) {
      if (cycloneActive) {
        const t=THREE.MathUtils.smoothstep(combatPose.age,0,combatPose.length);
        _ikAuxE.set(.24*Math.sin(Math.PI*t), 0, t*Math.PI*2);
        _ikAuxQ.setFromEuler(_ikAuxE);
        roboRootPoleRef.quaternion.copy(roboRootBaseQuat).multiply(_ikAuxQ);
      } else if (vaultKickActive) {
        // Plant/brace bionic arms rearward as she rockets forward into a high-velocity dropkick!
        _ikAuxE.set(-0.75, 0, 0);
        _ikAuxQ.setFromEuler(_ikAuxE);
        roboRootPoleRef.quaternion.copy(roboRootBaseQuat).multiply(_ikAuxQ);
      } else if (wantGun && blasterMorph > 0.6 && (isFiringGun || grenadeRecoil > 0.01 || kick || charge)) {
        // Realistic heavy-duty recoil driven straight from the backpack robo_root_pole anchor!
        let rx = 0, ry = 0, rz = 0;
        if (isFiringGun) {
          rx += Math.sin(elapsed * 64.0) * 0.032 - 0.022;
          ry += Math.cos(elapsed * 92.0) * 0.026;
          rz += Math.sin(elapsed * 78.0) * 0.020;
        }
        rx+=charge*.13-kick*(special==='rail'||special==='scatter'?.31:.14);
        rz+=kick*.065;
        if (grenadeRecoil > 0.01) {
          rx -= grenadeRecoil * 0.22; // Heavy backward cannon kick from the root pole!
          ry += grenadeRecoil * 0.09; // Left-side torque from left grenade launcher
          rz -= grenadeRecoil * 0.06;
        }
        _ikAuxE.set(rx, ry, rz);
        _ikAuxQ.setFromEuler(_ikAuxE);
        roboRootPoleRef.quaternion.copy(roboRootBaseQuat).multiply(_ikAuxQ);
      }
    }
    // The vault kick's full-body pose comes from the same clock as the foot hitboxes.
    // Apply combat after spring sampling so it cannot feed back through the mirror.
    const gunAimActive = wantGun && blasterMorph > .15 && crosshairAim && glideMorph < .1 && (!combatPose || combatPose.skill && combatPose.salvo) && !guarding;
    if (!gunAimActive) {
      fighter.mechanical(roboMirrorPairs,combatPose,bladesOpen,elapsed);
    } else if (roboMirrorPairs.length) {
      // Exact laser-accurate crosshair aim for BOTH bionic guns (no stale matrixWorld or mirror skew!)
      root.updateMatrixWorld(true);
      for (const key of ['leftBone','rightBone']) {
        const side=key==='leftBone'?1:-1;
        _ikAim.copy(crosshairAim);
        const boneWeight = Math.min(1, blasterMorph * 1.6);
        for (const [start,end] of [['roboupperarml','roboforearml'],['roboforearml','robohandl']]) {
          const pair=roboMirrorPairs.find(p=>p.nameLower===start);
          const child=roboMirrorPairs.find(p=>p.nameLower===end)?.[key];
          const joint=pair?.[key];
          if (!child || !joint || !joint.parent) continue;
          joint.parent.updateMatrixWorld(false);
          child.updateMatrixWorld(false);
          child.getWorldPosition(_ikWorld);
          _ikAxis.copy(_ikWorld);
          joint.parent.worldToLocal(_ikAxis).sub(joint.position);
          _ikGoal.copy(_ikAim);
          joint.parent.worldToLocal(_ikGoal).sub(joint.position);
          if (_ikAxis.lengthSq()<1e-9 || _ikGoal.lengthSq()<1e-9) continue;
          _ikDeltaQ.setFromUnitVectors(_ikAxis.normalize(),_ikGoal.normalize());
          joint.quaternion.slerp(_ikDeltaQ.multiply(joint.quaternion.clone()), boneWeight);
          joint.updateMatrixWorld(false);
          if (side === -1 && isFiringGun && blasterMorph > 0.6) {
            _ikAuxE.set(Math.sin(elapsed * 68.0) * 0.022, Math.cos(elapsed * 98.0) * 0.014, 0);
            _ikAuxQ.setFromEuler(_ikAuxE);
            joint.quaternion.multiply(_ikAuxQ);
          }
        }
        // Align the weapon barrel (+Y axis inside handBone) dead-center onto the crosshair!
        const hPair = roboMirrorPairs.find(p=>p.nameLower==='robohandl');
        const handBone = hPair?.[key];
        if (handBone && handBone.parent) {
          handBone.parent.updateMatrixWorld(false);
          _ikGoal.copy(_ikAim);
          handBone.parent.worldToLocal(_ikGoal).sub(handBone.position);
          if (_ikGoal.lengthSq() > 1e-9) {
            _ikDeltaQ.setFromUnitVectors(_ikUp, _ikGoal.normalize());
            handBone.quaternion.slerp(_ikDeltaQ, boneWeight);
          }
          if (side === 1 && grenadeRecoil > 0.01 && blasterMorph > 0.6) {
            _ikAuxE.set(-grenadeRecoil * 0.14, 0, 0);
            _ikAuxQ.setFromEuler(_ikAuxE);
            handBone.quaternion.multiply(_ikAuxQ);
          }
        }
      }
    }
  }

  function getMuzzleWorldPos(out) {
    if (gliderWings?.wingGunR?.visible && gliderWings.wMuzzleR) {
      return gliderWings.wMuzzleR.getWorldPosition(out);
    }
    if (blasterGroup?.visible && blasterGroup.parent && gatlingParts?.muzzle) {
      return gatlingParts.muzzle.getWorldPosition(out);
    }
    return null;
  }

  function grenadeMuzzle(out) {
    if(gliderWings?.wingGunL?.visible)return gliderWings.wMuzzleL.getWorldPosition(out);
    return grenadeGroup?.visible && grenadeParts?.ring ? grenadeParts.ring.getWorldPosition(out) : null;
  }
  const contacts = move => fighter?.contact(move,roboMirrorPairs) || [];
  function palm(out){
    const joint=roboMirrorPairs.find(p=>p.nameLower==='robohandl')?.rightBone;
    return joint ? joint.getWorldPosition(out) : out.copy(root.position).add(new THREE.Vector3(0,1,0));
  }
  // The blade cassette restores the wrist's authored scale each animation frame.
  function hidePalm(){
    const joint=roboMirrorPairs.find(p=>p.nameLower==='robohandl')?.rightBone;
    if(joint)joint.scale.setScalar(.001);
  }
  return { root, update, teaBone:name=>vrm?.humanoid.getNormalizedBoneNode(name), contacts, palm, hidePalm, grenadeMuzzle, getMuzzleWorldPos, get ready() { return Boolean(vrm); } };
}
