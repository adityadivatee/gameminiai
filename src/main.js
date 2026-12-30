import {chaiQuest} from './chai.js';
import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { edgeFilter } from './edgeFilter.js';
import {cameraMesh} from './cameraChunks.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { buildIndianTempleWorld } from './world.js';
import { createKit } from './kit.js';
import { createImpacts } from './impacts.js';
import { site, siteBounds } from './tajSite.js';
import {supplyStands} from './incursion.js';
import {skyWorm} from './myth.js';
import {voice,chaiLevel,chaiVoice,stopVoice,bindKeeperSpeech} from './voice.js';
import {createStory} from './borrowedSecond.js';
import {createChapter} from './chapter.js';
import { firstMission, entrance } from './mission.js';
import { createCombat } from './combat.js';
import { createAnimeCharacter } from './player.js';
import { createSpiderVersePass } from './spiderverse.js';
import { createStoryPortal } from './portal.js';
import { createTimeGate } from './timeGate.js';
import { createWukongMenu } from './wukongMenu.js';
import { createRealisticVFX } from './vfx.js';
import { prepareCity, stabilizeLighting, terrainCameraProxy } from './performance.js';
import { createWorldLODManager } from './lod.js';

const container = document.getElementById('game-container');
const startOverlay = document.getElementById('start-overlay');
const startBtn = document.getElementById('start-btn');
import {createAmmo} from './ammo.js';
const hud = document.getElementById('hud');
const mission=firstMission(hud);
let missionStamp=0;
document.addEventListener('visibilitychange',()=>missionStamp=0);
const locationNameEl = document.getElementById('location-name');
const moodPillEl = document.getElementById('mood-pill');
const storySubtitleEl = document.getElementById('story-subtitle');
const storySubTextEl = document.getElementById('story-sub-text');
const animeHpFillEl = document.getElementById('anime-hp-fill');
const animeHpTrailEl = document.getElementById('anime-hp-trail');
const animeHpTextEl = document.getElementById('anime-hp-text');
const animeChargeFillEl = document.getElementById('anime-charge-fill');
const deadOverlayEl = document.getElementById('dead-overlay');
const deadFlashEl = document.getElementById('dead-flash');
const deadBandEl = document.getElementById('dead-band');
const deadSubEl = document.getElementById('dead-sub');
const deadFadeEl = document.getElementById('dead-fade');
const crosshairEl = document.getElementById('crosshair');

let playerMaxHp = 100;
let playerHp = 100;
let isDead = false;
let deathWallTime = 0;
let deathSimTime = 0;
let deadBannerShown = false;
let deadRespawning = false;
let deadRespawnTimer = 0;
let ragdollFwd = -1;
let ragdollSide = 0.35;
let ragdollGroundBounced = false;
let pendingKnockX = 0;
let pendingKnockZ = 0;
let hasPendingKnock = false;

const damageVeil=document.createElement('div');
damageVeil.id='damage-veil';
damageVeil.setAttribute('aria-hidden','true');
document.getElementById('hud').prepend(damageVeil);
let hitPulse;
function updateAnimeHealthUI(hp = playerHp, maxHp = playerMaxHp) {
  const lost=playerHp-Math.max(0,hp);
  if(lost>0&&!isDead){
    const severity=THREE.MathUtils.clamp(lost/Math.max(1,maxHp)*4,0,1);
    const intensity=(.4+.55*severity)*(reducedCamera.matches?.53:1);
    hitPulse?.cancel();
    hitPulse=damageVeil.animate([
      {opacity:intensity},{opacity:intensity*.58,offset:.22},{opacity:0}
    ],{duration:360+400*severity,easing:'ease-out'});
  }else if(hp>playerHp)hitPulse?.cancel();
  playerHp = THREE.MathUtils.clamp(hp, 0, maxHp);
  playerMaxHp = maxHp;
  const pct = (playerHp / Math.max(1, playerMaxHp)) * 100;
  if (animeHpFillEl) animeHpFillEl.style.width = `${pct}%`;
  if (animeHpTrailEl) animeHpTrailEl.style.width = `${pct}%`;
  if (animeHpTextEl) animeHpTextEl.textContent = `${Math.ceil(playerHp)} / ${playerMaxHp}`;
  if (playerHp <= 0 && !isDead && typeof triggerPlayerDeath === 'function') {
    triggerPlayerDeath();
  }
}
window.setPlayerHealth = updateAnimeHealthUI;
updateAnimeHealthUI(100, 100);

// Standalone Spacebar Bionic Supercharge Jump State:
// - Quick tap Space (< 0.22s): instant normal jump
// - Hold Space (0.55s..3.55s): coiled ground-locked bionic charge (or forward run-charge stride while moving!)
// - Release Space: explosive bionic arm slam-push launching 18-22m high (clearing city buildings!) -> fall -> weighted landing!
let spaceDown = false;
let spaceHoldTime = 0;
let hyperCharging = false;
let hyperCharge = 0;
let hyperAirborne = false;
let hyperLaunchTimer = 0;
let hyperLandTimer = 0;
let landRollTimer = 0;
let backflipTimer = 0;     // Z key / S+LMB: Gymnastic 360° Aerial Backflip Kick!
let dashTimer = 0;         // Q directional dash
let dashLocalFwd = 1;
let dashLocalRight = 0;
let grenadeKickTimer = 0;  // Left-hand Grenade Launcher recoil kick from robo_root_pole!
const airDodge={time:0,side:1,x:0,z:0};
const rollDuration=.52;

const LAND_ROLL_DUR = 0.48; // Crisp 0.48s Spider-Man forward parkour roll straight into sprinting!
let isGliding = false;
let isRocketFlying = false; // Press F outside of a charge jump or hold F while gliding -> Powered Rocket Flight!
let rocketFuel = 1.0;       // Rocket thruster fuel lifeline (0..1): 90s flight, auto-glides on empty, recharges cleanly!
let glideArmed = false; // Early F press while ascending auto-deploys Cyber-Glider right at apex!
let fKeyDown = false;
let fHoldTime = 0;
let fStartedWhileGliding = false;
let glideBank = 0;
let glidePitch = 0; // Real aerodynamic dive (-pitch) / pull-up swoop (+pitch) angle!
let glideAirspeed = 14.0;
let prevYaw = 0;

function updateChargeUI(pct, isLowFuel = false) {
  if (!animeChargeFillEl) return;
  animeChargeFillEl.style.width = `${Math.round(THREE.MathUtils.clamp(pct, 0, 1) * 100)}%`;
  animeChargeFillEl.style.background = isLowFuel
    ? 'linear-gradient(90deg, #ff3b3b, #ff9a2e)'
    : 'linear-gradient(90deg, #22b8ff, #63f7ff 70%, #ffe07d 100%)';
}

import {unlock,mixAudio,sound,quiet,resetSounds} from './soundscape.js';
let sharedAudioCtx = null;
function unlockGameAudio(){unlock(getSharedAudioCtx())}
window.addEventListener('pointerdown',unlockGameAudio,{capture:true});
window.addEventListener('keydown',unlockGameAudio,{capture:true});
document.addEventListener('visibilitychange',()=>quiet(document.hidden||!isPlaying));
function getSharedAudioCtx() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx) sharedAudioCtx = new AudioCtx();
    if (sharedAudioCtx.state === 'suspended') sharedAudioCtx.resume().catch(() => {});
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function playGliderTransformSound(deploying) {
  try {
    const ctx = getSharedAudioCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    const now = ctx.currentTime;
    osc.frequency.setValueAtTime(deploying ? 180 : 540, now);
    osc.frequency.exponentialRampToValueAtTime(deploying ? 620 : 160, now + 0.24);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.30);
  } catch {
    // AudioContext optional
  }
}
updateChargeUI(1.0, false);

// Renderer (pixelRatio locked to 1 for crisp 60fps performance with bloom & comic post-processing)
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.91;
container.appendChild(renderer.domElement);

// Scene & Camera
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.1, 950);
// Start on Rajpath Boulevard in Third-Person Over-the-Shoulder view facing the city & Ajanta-Ellora Temple!
const playerPos = new THREE.Vector3(0, 0.02, 42);
let yaw = 0; // Camera orbit yaw (0 looks down -Z toward the temple)
let pitch = 0.14; // Grounded cinematic action-RPG camera pitch
let charFacing = Math.PI;
let thirdPerson = true;
let invertMouse = true; // Inverted mouse movement enabled by default (toggle with [I])
let velY = 0;
let isGrounded = true;
let jumpCooldown = 0;
let camLandDip = 0;
const velXZ = new THREE.Vector2(0, 0);
let turnBank = 0;
camera.rotation.order = 'YXZ';

// Bloom in linear space before the final ink and color pass.
const composer = new EffectComposer(renderer);
for (const target of [composer.renderTarget1, composer.renderTarget2]) {
  target.depthTexture=new THREE.DepthTexture(target.width,target.height);
}
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(
    Math.max(1, Math.floor(window.innerWidth / 2)),
    Math.max(1, Math.floor(window.innerHeight / 2))
  ),
  0.14,
  0.45,
  0.88
);
// EffectComposer resizes passes on registration as well as on resize.
const resizeBloom = bloomPass.setSize.bind(bloomPass);
bloomPass.setSize = (w,h) => resizeBloom(Math.max(1,w >> 1), Math.max(1,h >> 1));
composer.addPass(bloomPass);
const spiderVersePass = createSpiderVersePass(camera);
const drawInk=spiderVersePass.render.bind(spiderVersePass);
spiderVersePass.render=(renderer,write,read,...args)=>{
  spiderVersePass.uniforms.toneMappingExposure.value=renderer.toneMappingExposure;
  spiderVersePass.uniforms.sceneDepth.value=read.depthTexture;
  drawInk(renderer,write,read,...args);
};
// ShaderPass clones its uniforms. Follow lens changes during flight and cinematics.
spiderVersePass.uniforms.inverseProjection.value = camera.projectionMatrixInverse;
composer.addPass(spiderVersePass);
const fxaa = new ShaderPass(edgeFilter);
composer.addPass(fxaa);
function updateScreenUniforms() {
  const size = renderer.getDrawingBufferSize(spiderVersePass.uniforms.uResolution.value);
  fxaa.uniforms.resolution.value.set(1 / size.x, 1 / size.y);
}
updateScreenUniforms();

// Build 3D World (with Real-Time PMREM Global Illumination!), Overhead Chapter I Portal & Third-Person Anime Character
const world = buildIndianTempleWorld(scene, renderer);
prepareCity(scene);
const realVFX = createRealisticVFX(scene);
world.mission=mission;
supplyStands(scene);
world.impacts=createImpacts(scene,world,realVFX);
world.worm=skyWorm(scene,world);
const lodManager = createWorldLODManager(scene, camera);
window.lodManager = lodManager;
const portalOrigin = new THREE.Vector3(0, 7.6, 42.0);
const storyPortal = createStoryPortal(scene, portalOrigin);
// Only the arrival timeline controls visibility, including after preview.
storyPortal.group.userData.noCull=true;
// Keep shader variants stable as the portal light opens and fades.
stabilizeLighting(scene);
storyPortal.group.visible = false;
const character = createAnimeCharacter();
character.root.userData.noCull=true;
const combat = createCombat(scene,playerPos,world,(x,z,r,y)=>collides(x,z,r,y,world.colliders,false),{
  heal: n => updateAnimeHealthUI(playerHp+n),
  hurt: n => updateAnimeHealthUI(playerHp-n),
  empty: () => playerHp<=0,
  full: () => playerHp>=playerMaxHp,
});
const dashVector = new THREE.Vector2();
const lmbSpecialCooldownMs = { Launch: 1800, Vault: 1150, Cyclone: 1500, U: 2650, K: 2350, Finish: 2200 };
const lmbSpecialReadyAt = { Launch: 0, Vault: 0, Cyclone: 0, U: 0, K: 0, Finish: 0 };
let lmbMixStep = 0;
let lastLmbMove = '';
let lastLmbTime = 0;
let lastAttackJumpRef = null;
function useAbility(key, force = false, rockAim = null, wheelId = null) {
  if (!isPlaying || isDead || introActive  || !character.ready || (!force && typeof wukongMenu !== 'undefined' && wukongMenu.isOpen())) return;
  if (key in lmbSpecialCooldownMs) {
    const cd = key === 'K' && (isGliding || isRocketFlying) ? 1700 : lmbSpecialCooldownMs[key];
    lmbSpecialReadyAt[key] = Math.max(lmbSpecialReadyAt[key], performance.now() + cd);
  }
  combat.action(key,{
    yaw,rockAim,wheelId,flightAim:camera.getWorldDirection(new THREE.Vector3()),
    get grounded(){return isGrounded;},
    get flying(){return isGliding||isRocketFlying;},
    get side(){return Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));},
    get forward(){return keys.has('KeyW')||keys.has('ArrowUp');},
    get back(){return keys.has('KeyS')||keys.has('ArrowDown');},
    boost(vertical) {
      landRollTimer=hyperLandTimer=hyperLaunchTimer=0;
      hyperCharging=spaceDown=false;
      if(vertical>1.1 || isGliding || isRocketFlying) {
        isGrounded=false;
        velY=Math.max(0,Math.min(9,vertical*2));
      }
      if(isGliding || isRocketFlying) {
        isGliding=isRocketFlying=glideArmed=false;
        hyperAirborne=false;
      }
    },
    dash() {
      dashTimer=.3;
      const side=this.side, forward=Number(this.forward)-Number(this.back);
      const fallback=combat.focus(yaw)?-1:1;
      dashVector.set(side,forward || (side?0:fallback)).normalize();
      const {x,y}=dashVector;
      dashLocalFwd=y;
      dashLocalRight=x;
      dashVector.set(x*Math.cos(yaw)-y*Math.sin(yaw),-x*Math.sin(yaw)-y*Math.cos(yaw));
      camLandDip=-.12;
    },
    dive() {
      isRocketFlying=isGliding=glideArmed=hyperAirborne=false;
      fKeyDown=spaceDown=false;
      hyperLaunchTimer=0;
      velY=-36; velXZ.multiplyScalar(.23);
    },
  });
}
character.root.rotation.order = 'YXZ';
character.root.position.copy(playerPos);
character.root.rotation.y = charFacing;
scene.add(character.root);

// Contact shadow stays on the local floor during jumps.
const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.95, 1.25), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { opacity: { value: 0 } },
  vertexShader: `varying vec2 v;
    void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
  fragmentShader: `varying vec2 v; uniform float opacity;
    void main(){ float r = length(v-0.5); gl_FragColor = vec4(.015,.009,.037,opacity*(1.-smoothstep(.02,.5,r))); }`
}));
shadow.rotation.x = -Math.PI/2;
scene.add(shadow);
moodPillEl.textContent = 'Anime Daylight';

// Chapter I Overhead Sky-Portal Arrival Cutscene State (6 Cinematic Shots + English Voiceover!)
const INTRO_DIALOGUE_LINE =
  "It worked. I went back. This is the old world.";

let introActive = true;
let timeGate=null;
let introTimer = 0;
let introBurstOpenFired = false;
let introLandImpactFired = false;
let introBurstCloseFired = false;
let introVoiceFired = false;
let subtitleTimer = 0;

function speakEnglishDialogue(text,keeper=false,speaker='Kailasa'){
  voice(text,()=>fallbackVoice(text,keeper,speaker),getSharedAudioCtx());
}
function fallbackVoice(text,keeper,speaker,after) {
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'en-US';
      utter.rate = keeper ? .84 : .96;
      const role=speaker.startsWith('Tara')?'Tara':speaker;
      utter.pitch=keeper?.58:role==='Kailasa'?.92:role==='Tara'?1.17:role==='Saira'?1.02:.89;
      utter.rate=keeper?.84:/!/.test(text)?1.08:/…|\.\.\./.test(text)?.86:.96;
      utter.volume = 1.0;
      const voices = window.speechSynthesis.getVoices();
      const options=voices.filter(v=>/^en/i.test(v.lang));
      const cast={Tara:0,Saira:1,'Woman in red':2};
      const preferred =
        (role in cast && options[cast[role]%options.length]) ||
        ((keeper || speaker==='Kailasa') && voices.find(v=>/^en/i.test(v.lang)&&/david|mark|daniel|guy|george/i.test(v.name))) ||
        voices.find((v) => /en/i.test(v.lang) && /(aria|jenny|zira|samantha|google us english|natural)/i.test(v.name)) ||
        voices.find((v) => /en-US/i.test(v.lang)) ||
        voices.find((v) => /en/i.test(v.lang));
      const vendor=role==='MBBS Chai Vala'||role==='Jolly Ki Chai';
      const men=options.filter(v=>/david|mark|daniel|guy|george|ravi|prabhat|rishi|fred/i.test(v.name));
      const chosen=vendor?(men[role==='Jolly Ki Chai'?1:0]||men[0]||preferred):preferred;
      if(chosen){utter.voice=chosen;utter.lang=chosen.lang}
      if(vendor)utter.pitch=role==='Jolly Ki Chai'?1.14:.81;
      if(after)utter.onend=after;
      if(keeper)bindKeeperSpeech(utter);
      window.speechSynthesis.speak(utter);
    }
  } catch {
    // Gracefully ignore if browser blocks speechSynthesis
  }
}

function playLandingThump() {
  try {
    const ctx = getSharedAudioCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(34, ctx.currentTime + 0.35);
    gain.gain.setValueAtTime(0.32, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.42);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  } catch {
    // AudioContext optional
  }
}

function startPortalArrivalIntro() {
  airDodge.time=0;
  ammo.reset();
  resetSounds();
  story.reset();
  mission.reset();
  world.impacts.reset();
  updateAnimeHealthUI(playerMaxHp);
  combat.end();
  introActive = true;
  hud.classList.add('cinematic');
  isGliding = isRocketFlying = glideArmed = hyperCharging = hyperAirborne = false;
  spaceDown = fKeyDown = false;
  rocketFuel = 1;
  jumpCooldown = hyperCharge = spaceHoldTime = turnBank = camLandDip = 0;
  updateChargeUI(1);
  hyperLaunchTimer = hyperLandTimer = landRollTimer = glideBank = glidePitch = 0;
  camera.fov = 56;
  camera.updateProjectionMatrix();
  smoothTarget.set(0.42, 1.5, 42);
  smoothSpringDist = currentCamDist = 3.35;
  introTimer = 0;
  introBurstOpenFired = false;
  introLandImpactFired = false;
  introBurstCloseFired = false;
  introVoiceFired = false;
  subtitleTimer = 0;
  playerPos.set(0, 7.6, 42.0);
  velXZ.set(0, 0);
  velY = 0;
  isGrounded = false;
  yaw = 0;
  pitch = 0.14;
  charFacing = Math.PI;
  character.root.visible = false;
  storySubtitleEl.classList.add('hidden');
}

// Input & State (starts directly into Chapter I Portal Arrival on load!)
const keys = new Set();
let isPlaying = true;
let isDragging = false;

function tryPointerLock() {
  try {
    const res = renderer.domElement.requestPointerLock?.();
    if (res && typeof res.catch === 'function') {
      res.catch(() => {});
    }
  } catch {
    // Fallback to click-and-drag look when pointer lock is unavailable
  }
}

startBtn.addEventListener('click', () => {
  isPlaying = true;
  startOverlay.classList.add('hidden');
  hud.classList.remove('hidden');
  tryPointerLock();
});

function finishArrival() {
  tips.reset();
  mission.start();missionStamp=performance.now();
  introActive = false;
  hud.classList.remove('cinematic');
  storySubtitleEl.classList.add('hidden');
  stopVoice();
  storyPortal.setState(simulationTime, 0);
  playerPos.set(0, 0.02, 42);
  isGrounded = true;
  velY = 0;
  character.root.visible = thirdPerson;
}

window.addEventListener('blur', () => {
  keys.clear();
  spaceDown = fKeyDown = hyperCharging = isDragging = false;
  spaceHoldTime = hyperCharge = 0;
});

// Meteor Dive Impact Crater System (3D jagged ground cracks + erupted rubble bumps, fades out after 10s!)
const meteorCraters = [];
let crackTexCache = null;
function getMeteorCrackTexture() {
  if (crackTexCache) return crackTexCache;
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 512;
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, 512, 512);
  const cx = 256, cy = 256;
  // Scorched crater center
  const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, 220);
  grad.addColorStop(0, 'rgba(18, 12, 10, 0.92)');
  grad.addColorStop(0.28, 'rgba(34, 24, 18, 0.65)');
  grad.addColorStop(0.75, 'rgba(24, 18, 14, 0.18)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, 225, 0, Math.PI * 2);
  ctx.fill();
  // Branching jagged fracture cracks + warm glowing fissure highlights
  const rays = 11;
  for (let r = 0; r < rays; r++) {
    let ang = (r / rays) * Math.PI * 2 + (Math.random() - 0.5) * 0.28;
    let x = cx, y = cy;
    ctx.beginPath();
    ctx.moveTo(x, y);
    const segs = 7;
    const pts = [];
    for (let s = 1; s <= segs; s++) {
      const dist = s * (28 + Math.random() * 8);
      ang += (Math.random() - 0.5) * 0.38;
      x = cx + Math.cos(ang) * dist;
      y = cy + Math.sin(ang) * dist;
      pts.push([x, y]);
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = 'rgba(12, 9, 8, 0.95)';
    ctx.lineWidth = 7.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 130, 38, 0.42)';
    ctx.lineWidth = 2.0;
    ctx.stroke();
    // Secondary branch off middle segment
    if (pts[2]) {
      const [bx, by] = pts[2];
      const bang = ang + (Math.random() < 0.5 ? 0.6 : -0.6);
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + Math.cos(bang) * 48, by + Math.sin(bang) * 48);
      ctx.strokeStyle = 'rgba(14, 10, 9, 0.85)';
      ctx.lineWidth = 3.5;
      ctx.stroke();
    }
  }
  crackTexCache = new THREE.CanvasTexture(cv);
  return crackTexCache;
}

function spawnMeteorCrater(pos) {
  const grp = new THREE.Group();
  grp.position.set(pos.x, pos.y + 0.045, pos.z);
  const decalMat = new THREE.MeshBasicMaterial({
    map: getMeteorCrackTexture(),
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
  });
  const decal = new THREE.Mesh(new THREE.PlaneGeometry(7.8, 7.8), decalMat);
  decal.rotation.x = -Math.PI / 2;
  grp.add(decal);

  // 14 raised 3D erupted rubble bumps & shattered asphalt chunks around the crater ring
  const bumpMat = new THREE.MeshStandardMaterial({
    color: 0x453b36,
    roughness: 0.92,
    metalness: 0.04,
    transparent: true,
    opacity: 1.0,
  });
  const bumpGeo = new THREE.DodecahedronGeometry(0.42, 0);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + (Math.random() - 0.5) * 0.28;
    const rad = 1.15 + Math.random() * 1.95;
    const chunk = new THREE.Mesh(bumpGeo, bumpMat);
    const sx = 0.75 + Math.random() * 1.25;
    const sy = 0.35 + Math.random() * 0.55;
    const sz = 0.65 + Math.random() * 1.1;
    chunk.scale.set(sx, sy, sz);
    chunk.position.set(Math.cos(a) * rad, sy * 0.22, Math.sin(a) * rad);
    chunk.rotation.set(Math.random() * 0.6, a, Math.random() * 0.6);
    chunk.castShadow = true;
    chunk.receiveShadow = true;
    grp.add(chunk);
  }
  scene.add(grp);
  meteorCraters.push({ grp, decalMat, bumpMat, age: 0, life: 10.0 });
}

// Dual Bionic Gun Mode Projectiles (Right-Hand Gatling Machine Gun + Left-Hand Bionic Grenade Launcher!)
let lmbHeld = false;
import {createCombatTips} from './combatTips.js';
const tips=createCombatTips(hud);
const ammo=createAmmo(hud);
let mgCooldown = 0;
const mgBullets = [];
const grenades = [];
const mgGeo = new THREE.CylinderGeometry(0.032, 0.018, 1.85, 6);
mgGeo.rotateX(Math.PI / 2);
const mgMat = new THREE.MeshBasicMaterial({ color: 0xffe484 });
const grenGeo = new THREE.SphereGeometry(0.16, 10, 8);
const grenMat = new THREE.MeshStandardMaterial({ color: 0x3b4252, emissive: 0xff6a1a, emissiveIntensity: 0.95, metalness: 0.6, roughness: 0.3 });

const _gunCamDir = new THREE.Vector3();
const _gunCamRight = new THREE.Vector3();
const _gunOrigin = new THREE.Vector3();
const _gunTarget = new THREE.Vector3();
const _gunSpread = new THREE.Vector3();
const _gunUp = new THREE.Vector3(0, 1, 0);

const gunRay=new THREE.Ray(), gunHit=new THREE.Vector3(), gunBox=new THREE.Box3();
function getCrosshairWorldPoint(dist = 55, out = _gunTarget) {
  camera.getWorldDirection(_gunCamDir);
  // Resolve the centre ray against the world and drone hulls before
  // converging the offset gun mount onto that same point.
  const ray=gunRay.set(camera.position,_gunCamDir);
  let range=dist;
  for(const c of world.colliders){
    if(c.disabled)continue;
    gunBox.min.set(c.minX,c.minY??0,c.minZ);
    gunBox.max.set(c.maxX,c.maxY??999,c.maxZ);
    if(ray.intersectBox(gunBox,gunHit)){
      const t=gunHit.distanceTo(camera.position);
      if(t>1)range=Math.min(range,t);
    }
  }
  if(_gunCamDir.y<0)range=Math.min(range,Math.max(0,camera.position.y/(-_gunCamDir.y)));
  range=combat.aimRange(ray,range);
  const minimum=playerPos.distanceTo(camera.position)+1.35;
  return ray.at(Math.max(minimum,range),out);
}

function fireMachineGun() {
  if(!ammo.spend())return;
  sound('gun',.45,null,.15,.105);
  camera.getWorldDirection(_gunCamDir);
  _gunCamRight.crossVectors(_gunCamDir, _gunUp).normalize();
  const exactMuzzle = character.getMuzzleWorldPos?.(_gunOrigin);
  if (!exactMuzzle) {
    _gunOrigin.copy(playerPos);
    _gunOrigin.y += 1.32;
    _gunOrigin.addScaledVector(_gunCamRight, 0.52).addScaledVector(_gunCamDir, 0.95);
  }
  const target = getCrosshairWorldPoint(55, _gunTarget);
  const dir = _gunSpread.subVectors(target, _gunOrigin).normalize();
  const mesh = new THREE.Mesh(mgGeo, mgMat);
  mesh.position.copy(_gunOrigin);
  _gunTarget.copy(_gunOrigin).add(dir);
  mesh.lookAt(_gunTarget);
  scene.add(mesh);
  // Emit crisp flame-spark muzzle burst right at the exact nozzle tip!
  realVFX.emitMuzzleBlast(_gunOrigin, dir, 0.75);
  mgBullets.push({ mesh, vel: dir.clone().multiplyScalar(96), age: 0, life: 1.0 });
  world.particles.emitBurst(_gunOrigin, 6, 'portal');
}

function launchGrenade(wheel=false) {
  if(!wheel&&!ammo.grenade())return;
  sound('scatter',.54);
  camera.getWorldDirection(_gunCamDir);
  _gunCamRight.crossVectors(_gunCamDir, _gunUp).normalize();
  const hasMuzzle = character.grenadeMuzzle(_gunOrigin);
  if (!hasMuzzle) {
    _gunOrigin.copy(playerPos);
    _gunOrigin.y += 1.35;
    _gunOrigin.addScaledVector(_gunCamRight, -0.54).addScaledVector(_gunCamDir, 0.72);
  }
  const target = getCrosshairWorldPoint(38, _gunTarget);
  // Low ballistic arc to the reticle with the same gravity as the projectile.
  const dir=_gunSpread.subVectors(target,_gunOrigin);
  const flat=Math.hypot(dir.x,dir.z), speedSq=28*28;
  const det=speedSq*speedSq-20*(20*flat*flat+2*dir.y*speedSq);
  if(flat>.01)dir.y=(speedSq-Math.sqrt(Math.max(0,det)))/20;
  dir.normalize();
  const mesh = new THREE.Mesh(grenGeo, grenMat);
  mesh.position.copy(_gunOrigin);
  scene.add(mesh);
  if(wheel)combat.special.decorate(mesh,'grenade');
  grenades.push({ mesh, wheel, vel: dir.clone().multiplyScalar(28), age: 0, life: 2.5 });
  grenadeKickTimer = 0.28; // Punchy whole-arm grenade launcher recoil kick!
  playGliderTransformSound(true);
  world.particles.emitBurst(_gunOrigin, 8, 'portal');
}

// Active Bionic Arm Weapon Cycle (mouse wheel scrolls cleanly: Bionic Hand -> Energy Blade -> Transforming Gun!)
const WEAPON_CYCLE = ['hand', 'blade', 'gun'];
let weaponModeIndex = 0, pendingWeapon = null;
const armPicker=document.getElementById('arm-picker');
const armCards=WEAPON_CYCLE.map((mode,i)=>{
  const card=document.createElement('div');
  const icon=document.querySelector('#weapon-slot .w-'+mode).cloneNode(true);
  icon.removeAttribute('class');
  const text=document.createElement('span'),key=document.createElement('kbd');
  text.textContent=['Hand','Blades','Guns'][i];
  key.textContent=String(i+6);
  card.append(icon,text,key);
  armPicker.querySelector('.arm-track').append(card);
  return card;
});
let pickerIndex;
function showArms(index){
  if(index===pickerIndex)return;
  for(const [i,card] of armCards.entries()){
    const row=(i-index+4)%3;
    const previous=Number(card.dataset.row);
    card.dataset.row=row;
    card.setAttribute('aria-current',String(i===index));
    // Wrap the outgoing card behind the clipped edge, never across the selection.
    if(Number.isFinite(previous) && !reducedCamera.matches){
      const wrap=Math.abs(previous-row)===2;
      const offset=wrap?(row===0?-1:1):previous-row;
      card.animate([{translate:'0 '+offset*112+'%',opacity:wrap?0:1},{translate:'0 0'}],{duration:185,easing:'ease-out'});
    }
  }
  pickerIndex=index;
}
showArms(0);
function setWeaponMode(idx) {
  const next=(idx + WEAPON_CYCLE.length) % WEAPON_CYCLE.length;
  showArms(next);
  // Finish an existing contact before the weapon folds. Keep scroll input.
  if (combat.detached || combat.rush || combat.dive || combat.pose?.impact || !character.ready) {
    pendingWeapon=next;
    if(armPicker.lastElementChild.textContent!=='SWITCH QUEUED')armPicker.lastElementChild.textContent='SWITCH QUEUED';
    return;
  }
  pendingWeapon=null;
  armPicker.lastElementChild.textContent='↕　SCROLL TO SWITCH';
  lmbHeld=plasmaHeld=false;
  weaponModeIndex=next;
  kit.setArm(next);
  const mode = WEAPON_CYCLE[weaponModeIndex];
  const equipment = {
    hand: ['Attack','WASD + J　 ·　B Blades　 ·　K Rockets','<kbd>J</kbd> Bionic　<kbd>B</kbd> Blade'],
    blade:['Slash','WASD + LMB　 ·　B Fold　 ·　K Rockets','<kbd>LMB</kbd> Slash　<kbd>RMB</kbd> Rush'],
    gun:  ['Gatling','RMB Grenade　 ·　K Rockets','<kbd>LMB</kbd> Gatling　<kbd>RMB</kbd> Grenade']
  }[mode];
  document.getElementById('primary-label').textContent=equipment[0];
  document.getElementById('combat-weapon').textContent=equipment[1];
  document.getElementById('gear-hint').innerHTML=equipment[2];
  const wantBlade = mode === 'blade';
  if (combat.blades !== wantBlade) useAbility('B', true);
  playGliderTransformSound(mode !== 'hand');
  world.particles.emitBurst(playerPos.clone().add(new THREE.Vector3(0, 1.1, 0)), 8, 'portal');
}

const kit=createKit(world,playerPos,camera,composer,renderer,combat.recharge);
const wukongMenu = createWukongMenu({
  onToggle: (open) => {
    resetControls();
    if (open) {
      if (document.pointerLockElement) document.exitPointerLock();
    } else if (isPlaying && !introActive && !kit.mode) {
      tryPointerLock();
    }
  },
  onEquipWeapon: (idx) => setWeaponMode(idx),
});
window.wukongMenu = wukongMenu;
let attackHeld=0,plasmaHeld=false,middleDown=null;
let bufferedArm=null;
function closeArmWheel(cast){
  const held=middleDown!==null;
  middleDown=null;
  kit.openWheel(false,!cast);
  if(held && cast)fireGadget();
}
function fireGadget() {
  if(!character.ready || !isPlaying || introActive  || kit.mode || wukongMenu.isOpen())return;
  if(combat.pose || combat.rush || combat.detached){
    bufferedArm={skill:kit.gadget,mode:weaponModeIndex};
    return;
  }
  castArm(kit.gadget);
}
function castArm(skill){
  combat.cast(skill,{ammo,
    camera,rig:character,grounded:isGrounded,mode:weaponModeIndex,flying:isGliding||isRocketFlying,
    aim:getCrosshairWorldPoint(['wave','rain'].includes(skill[0])?90:55,new THREE.Vector3()),
    use:(key,rockAim,id)=>useAbility(key,false,rockAim,id),
    grenade:()=>launchGrenade(true),crater:spawnMeteorCrater,
    muzzle:(p,d,size)=>realVFX.emitMuzzleBlast(p,d,size)
  });
}
function resetControls(){
  bufferedArm=null;
  closeArmWheel(false);kit.aiming(false);
  lmbHeld=plasmaHeld=isDragging=false;attackHeld=0;middleDown=null;
  spaceDown=fKeyDown=false;
  keys.clear();
}
function pauseGame(){
  resetControls();
  isPlaying=false;
  startOverlay.classList.remove('hidden');
  hud.classList.add('hidden');
  if(document.pointerLockElement)document.exitPointerLock();
}
document.addEventListener('pointerlockchange',()=>{
  if(!document.pointerLockElement)resetControls();
});
window.addEventListener('blur',resetControls);
window.addEventListener('wheel', (e) => {
  if(isPlaying && (e.ctrlKey || e.metaKey) && !typingInField(e.target))e.preventDefault();
  if (tea.active || !isPlaying || introActive || wukongMenu.isOpen() || !e.deltaY) return;
  e.preventDefault();
  if(middleDown!==null && !kit.wheeling)kit.openWheel(true);
  if (kit.mode || kit.wheeling)kit.scroll(Math.sign(e.deltaY));
  else setWeaponMode((pendingWeapon ?? weaponModeIndex)+Math.sign(e.deltaY));
}, { passive:false });
renderer.domElement.addEventListener('contextmenu', e=>e.preventDefault());
renderer.domElement.addEventListener('auxclick', e=>e.preventDefault());
renderer.domElement.addEventListener('mousedown',e=>{
  if (!isPlaying || isDead  || introActive || wukongMenu.isOpen()) return;
  e.preventDefault();
  if(kit.mode) {
    if(e.button===0 && ['photo','camera'].includes(kit.mode))kit.capture();
    return;
  }
  if(kit.wheeling){
    if(e.button===0 || e.button===2)closeArmWheel(e.button===0);
    return;
  }
  if (document.pointerLockElement !== renderer.domElement) {
    tryPointerLock();
    isDragging=true;
  }
  if(e.button===1){
    lmbHeld=plasmaHeld=false;
    middleDown=performance.now();
    return;
  }
  if(kit.wheeling)return;
  if(e.button===3){
    if(isGliding||isRocketFlying)airTrick();else useAbility('Q');
    return;
  }
  if(e.button===4 && !isGrounded){airTrick();return;}
  const gun=weaponModeIndex===2;
  const flying = isGliding || isRocketFlying;
  if(e.button===2){
    if(gun) { if(grenadeKickTimer<=0)launchGrenade(); }
    else if(flying && combat.blades) {

      useAbility('J');
    } else {
      // In Rocket/Glider flight with Fist mode, combat.action('U') cleanly informs player instead of dealing invisible fist damage!
      useAbility('U');
    }
    return;
  }
  if(e.button!==0)return;
  if(gun){
    plasmaHeld=true;
    if(mgCooldown<=0){fireMachineGun();mgCooldown=.089;}
    return;
  }
  if(flying){
    // In Rocket/Glider flight:
    // - Blade mode: perform an animated 360° Wing-Blade Barrel-Roll Slash + Crescent Air-Slash Wave!
    // - Fist/Hand mode: block invisible no-animation fist punches!
    if(combat.blades){

      useAbility('J');
    } else {
      useAbility('H');
    }
    return;
  }
  const airborne = flying || !isGrounded;
  const shift = e.shiftKey || keys.has('ShiftLeft') || keys.has('ShiftRight');
  const now = performance.now();
  if (now - lastLmbTime > 2200) {
    lmbMixStep = 0;
    lastLmbMove = '';
  }
  lastLmbTime = now;
  lmbMixStep++;

  const isSpecialReady = m => now >= (lmbSpecialReadyAt[m] ?? 0);
  let move = combat.blades || shift ? 'J' : 'H';
  if (combat.blades) {
    // Blade mode stays almost exclusively pure blade swings (rare acrobatic Vault/Launch accent only!)
    const bladeAccents = ['Vault', 'Launch'].filter(m => isSpecialReady(m) && m !== lastLmbMove);
    if (!airborne && bladeAccents.length && lmbMixStep % 5 === 0 && Math.random() < 0.55) {
      move = bladeAccents[Math.floor(Math.random() * bladeAccents.length)];
    } else {
      move = 'J';
    }
  } else if (airborne) {
    const canU = isSpecialReady('U') && lastLmbMove !== 'U';
    if (lmbMixStep % 3 === 0 && canU) move = 'U';
    else if (!flying && lmbMixStep % 2 === 0) move = lastLmbMove === 'J' ? 'H' : 'J';
    else move = lastLmbMove === 'J' && !flying ? 'H' : 'J';
  } else if (!combat.blades) {
      const specials = ['Launch', 'Vault', 'Cyclone'].filter(
        m => isSpecialReady(m) && m !== lastLmbMove
      );
      if (specials.length && (lmbMixStep % 3 === 0 || (lmbMixStep >= 2 && Math.random() < 0.45))) {
        move = specials[Math.floor(Math.random() * specials.length)];
      } else if (lmbMixStep % 2 === 0) {
        move = lastLmbMove === 'J' ? 'H' : 'J';
      }
  }
  lastLmbMove = move;
  lmbHeld = !combat.blades && !shift && move === 'H';
  attackHeld = 0;
  useAbility(move);
});
window.addEventListener('mouseup',e=>{
  if(e.button===0)lmbHeld=plasmaHeld=false;
  if(e.button===1){
    closeArmWheel(true);
  }
  isDragging=false;
});
window.addEventListener('mousemove',e=>{
  if(!isPlaying  || introActive || wukongMenu.isOpen())return;
  if(middleDown!==null && !kit.wheeling){
    if(Math.hypot(e.movementX,e.movementY)<5)return;
    kit.openWheel(true);
  }
  if(kit.wheeling || kit.paused){kit.mouse(e.movementX,e.movementY,e.clientX,e.clientY);return;}
  if(document.pointerLockElement===renderer.domElement || isDragging) {
    const speed=kit.aimingNow?.0012:.0024;
    yaw-=e.movementX*speed;
    if(Math.abs(e.movementX)+Math.abs(e.movementY)>3)manualLook=.62;
    pitch=THREE.MathUtils.clamp(pitch+e.movementY*speed*.92*(invertMouse?1:-1),-1.18,1.12);
  }
});
function airTrick() {
  if(isGrounded)return;
  if(!isGliding&&!isRocketFlying){
    if(!combat.pose && backflipTimer<=0)backflipTimer=.56;
    return;
  }
  if(airDodge.time>0 || !combat.roll())return;
  const left=keys.has('KeyA')||keys.has('ArrowLeft');
  const right=keys.has('KeyD')||keys.has('ArrowRight');
  const fwd=keys.has('KeyW')||keys.has('ArrowUp');
  const back=keys.has('KeyS')||keys.has('ArrowDown');
  let dx=0,dz=0;
  if(left!==right){
    airDodge.side=left?-1:1;
    dx+=Math.cos(yaw)*airDodge.side;
    dz+=-Math.sin(yaw)*airDodge.side;
  } else {
    airDodge.side=glideBank<-.1?-1:1;
  }
  if(fwd!==back){
    const s=fwd?1:-1;
    dx+=-Math.sin(yaw)*s*0.85;
    dz+=-Math.cos(yaw)*s*0.85;
  }
  if(Math.hypot(dx,dz)<0.1){
    dx=Math.cos(yaw)*airDodge.side;
    dz=-Math.sin(yaw)*airDodge.side;
  }
  const len=Math.hypot(dx,dz)||1;
  airDodge.x=dx/len;
  airDodge.z=dz/len;
  airDodge.time=rollDuration;

  world.particles.emitBurst(playerPos,18,'portal');
  realVFX.emitImpactSparks(playerPos,10);
  sound('takeoff',.44,null,.16,.48);
}

function moveAirDodge(dt){
  if(!airDodge.time)return;
  if(!isGliding&&!isRocketFlying){airDodge.time=0;return}
  // Integrate the lateral push separately to preserve thrust.
  const progress=t=>THREE.MathUtils.smoothstep(rollDuration-t,0,isRocketFlying?rollDuration*0.88:.42);
  const from=progress(airDodge.time);
  airDodge.time=Math.max(0,airDodge.time-dt);
  const travel=(progress(airDodge.time)-from)*(isRocketFlying?20:13);
  for(let left=travel;left>0;left-=.24){
    const step=Math.min(left,.24);
    const x=playerPos.x+airDodge.x*step,z=playerPos.z+airDodge.z*step;
    if(collides(x,z))break;
    playerPos.x=x;playerPos.z=z;
  }
}
const screens={Tab:'map',F2:'photo',F3:'camera',F4:'objectives'};
const combatKeys={KeyG:'G',KeyN:'Cyclone',KeyQ:'Q',KeyX:'Vault',KeyR:'R',Digit4:'Throw',
  Digit1:'Heal',Digit2:'Finish',Digit3:'Suit',KeyH:'H',KeyJ:'J',KeyK:'K',KeyL:'L',KeyU:'U'};
const taps=new Map();
function typingInField(target){
  return target?.isContentEditable || target?.matches?.('input, textarea, select');
}
const fullscreenButton=document.getElementById('fullscreen-toggle');
function syncFullscreen(){
  const active=!!document.fullscreenElement;
  fullscreenButton.setAttribute('aria-pressed',String(active));
  fullscreenButton.textContent=active?'F11　 Exit fullscreen':'F11　 Fullscreen';
}
async function toggleFullscreen(){
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  }catch{
    fullscreenButton.textContent='Use browser fullscreen';
  }
}
document.addEventListener('fullscreenchange',syncFullscreen);
fullscreenButton.addEventListener('click',()=>{fullscreenButton.blur();toggleFullscreen()});
// Some browser shortcuts bypass page input entirely. Guard only a live fight
// with unsaved progress and let the browser handle the leave confirmation.
window.addEventListener('beforeunload',e=>{
  if(!combat.active || isDead)return;
  e.preventDefault();
  e.returnValue=true;
});
window.addEventListener('keydown',e=>{
  if(tea.active)return;
  if(e.code==='F11'){
    if(document.fullscreenEnabled && e.cancelable){
      e.preventDefault();
      if(!e.repeat)toggleFullscreen();
    }
    return;
  }
  if(!isPlaying || e.code==='Escape' || typingInField(e.target))return;
  const shortcut=e.ctrlKey || e.metaKey || e.altKey || /^F\d+$/.test(e.code);
  if(shortcut || (!wukongMenu.isOpen() && (!kit.mode || e.code==='Tab')))e.preventDefault();
},{capture:true});
window.addEventListener('keydown',e=>{
  const code=e.code;
  if(tea.active||code==='F11'||typingInField(e.target))return;
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  if(timeGate){timeGate.keyDown(e);return}
  if(code==='F1')e.preventDefault();
  if(e.repeat)return;
  if(kit.wheeling && ['Escape','KeyE','Enter'].includes(code)){
    closeArmWheel(code!=='Escape');return;
  }
  if(code==='Escape' || code==='F1'){
    if(code==='F1' && wukongMenu.isOpen()){wukongMenu.close();return;}
    if(kit.mode){kit.toggle('');resetControls();tryPointerLock();return;}
    if(!isPlaying){startBtn.click();return;}
    pauseGame();
    return;
  }
  if(!isPlaying)return;
  if(isDead){
    if((code==='Space'||code==='Enter') && deathWallTime>=0.85)beginDeadRespawn();
    return;
  }
  if(introActive){
    if(code==='Enter'||code==='Space'){
      if(story.cut)finishStoryScene();
      else if(chapter.active)finishChapter();
      else finishArrival();
    }
    return;
  }
  if(code==='Digit9'&&!kit.mode&&!wukongMenu.isOpen()){tea.openList();return;}
  if(screens[code]){resetControls();kit.toggle(screens[code]);return;}
  if(code==='KeyV'){wukongMenu.toggle();return;}
  if(wukongMenu.isOpen())return;
  if(kit.paused)return;
  keys.add(code);
  if(kit.wheeling)return;
  if(code==='F7' && story.state==='idle' && !combat.active && !combat.pose){
    resetControls();
    e.preventDefault();
    playerPos.copy(entrance);
    isRocketFlying=isGliding=hyperAirborne=hyperCharging=glideArmed=false;
    hyperLaunchTimer=hyperLandTimer=landRollTimer=velY=0;
    isGrounded=true;velXZ.set(0,0);yaw=site.yaw;pitch=-.27;charFacing=yaw+Math.PI;
    smoothTarget.copy(playerPos).y+=1.5;
    return;
  }
  if(code==='F6'){document.body.classList.toggle('contrast');return;}
  if(code==='Digit5'){story.cycle();return;}
  if(/^Digit[678]$/.test(code)){setWeaponMode(Number(code.slice(-1))-6);return;}
  if(code==='KeyE'){
    if(!kit.mode&&tea.interact())return;
    if(story.canRescue())story.rescue();
    else fireGadget();
    return;
  }
  if(code==='KeyB'){setWeaponMode(combat.blades?0:1);return;}
  if(code==='KeyC' && !isRocketFlying && !isGliding){useAbility('X');return;}
  if(code==='KeyT' && story.state==='idle' && !chapter.active){moodPillEl.textContent=world.cycleMood();return;}
  if(code==='KeyM'){
    thirdPerson=!thirdPerson;character.root.visible=thirdPerson;
    pitch=thirdPerson?.14:.04;return;
  }
  if(code==='KeyI'){invertMouse=!invertMouse;return;}
  if(code==='KeyP' || code==='Home'){resetControls();startPortalArrivalIntro();return;}
  if(combatKeys[code]){
    if(combatKeys[code]==='G'&&story.state==='travel')return;
    if(isRocketFlying || isGliding){
      if(code==='KeyQ'){airTrick();return;}
    }
    useAbility(combatKeys[code]);return;
  }
  if(/^Key[WASD]$/.test(code)) {
    const now=performance.now();
    if(now-(taps.get(code)??-1000)<205 && !combat.hands && !combat.pose && !isGliding && !isRocketFlying)useAbility('Q');
    taps.set(code,now);
  }
  if (code === 'KeyZ' && isPlaying && !introActive && !isGliding && !isRocketFlying && backflipTimer <= 0) {
    backflipTimer = 0.56;
    const camDir = new THREE.Vector3();
    camera.getWorldDirection(camDir);
    camDir.y = 0;
    if (camDir.lengthSq() < 1e-4) camDir.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    camDir.normalize();
    charFacing = Math.atan2(camDir.x, camDir.z);
    velXZ.set(-camDir.x * 6.5, -camDir.z * 6.5);
    velY = Math.max(velY, 11.5);
    isGrounded = false;
    combatBeatFov = Math.max(combatBeatFov, 3.8);
    playLandingThump();
    world.particles.emitBurst(playerPos.clone().add(new THREE.Vector3(0, 0.85, 0)), 10, 'portal');
  }
  if (code === 'KeyF' || code === 'KeyY') {
    if (combat.dive || combat.rush) return;
    const groundYNow = getGroundHeight(playerPos.x, playerPos.z);
    if (isRocketFlying) {
      // Shut down rocket boosters & fold back into bionic arms!
      isRocketFlying = false;
      playGliderTransformSound(false);
    } else if (isGliding) {
      // Track F hold while gliding: quick tap (< 0.24s) folds glider; HOLD (>= 0.24s) ignites Twin Backpack Boosters!
      fKeyDown = true;
      fHoldTime = 0;
      fStartedWhileGliding = true;
    } else if (hyperAirborne && !isGrounded) {
      // During a Supercharge Jump -> deploy/arm unpowered Cyber-Glider!
      if (velY <= -0.35 && playerPos.y > groundYNow + 1.1) {
        isGliding = true;
        glideArmed = false;
        glideAirspeed = Math.min(11.0, Math.max(8.5, velXZ.length()));
        glidePitch = 0;
        playGliderTransformSound(true);
        world.particles.emitBurst(playerPos, 14, 'portal');
      } else {
        glideArmed = true;
      }
    } else if (rocketFuel >= 0.20) {
      // Outside of a Supercharge Jump (on ground or normal jump) -> Deploy Rocket-Thruster Powered Flight Mode!
      combat.takeFlight();lmbHeld=false;bufferedArm=null;
      isRocketFlying = true;
      hyperCharging = false;
      hyperCharge = 0;
      spaceDown = false;
      isGrounded = false;
      if (playerPos.y <= groundYNow + 0.5) {
        velY = 6.2; // Smooth rocket liftoff off the ground!
      } else {
        velY = Math.max(velY, 2.0);
      }
      playGliderTransformSound(true);
      world.particles.emitBurst(playerPos, 18, 'landing');
    }
  }
  if (code === 'Space') {
    e.preventDefault();
    if (e.repeat) return;
    if (isGrounded && jumpCooldown <= 0 && !introActive) {
      spaceDown = true;
      spaceHoldTime = 0;
      hyperCharging = false;
      hyperCharge = 0;
    }
  }
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
  if(e.code==='KeyE')plasmaHeld=false;
  if ((e.code==='KeyF' || e.code==='KeyY') && fKeyDown) {
    // Quick tap F while gliding (< 0.24s) folds the glider back into bionic arms!
    if (fStartedWhileGliding && isGliding && fHoldTime < 0.24) {
      isGliding = false;
      glideArmed = false;
      playGliderTransformSound(false);
    }
    fKeyDown = false;
    fHoldTime = 0;
    fStartedWhileGliding = false;
  }
  if (e.code === 'Space' && spaceDown) {
    spaceDown = false;
    if (isPlaying && !introActive && isGrounded && jumpCooldown <= 0) {
      if (hyperCharging) {
        // EXPLOSIVE HIGH-ALTITUDE BIONIC HYPER JUMP LAUNCH (~38m peak altitude soaring high above the temple & city!)
        const pwr = Math.max(0.25, hyperCharge);
        sound('jump',.72,null,.15,.6);
        sound('launch',.33+.32*pwr,null,.3,.85);
        velY = THREE.MathUtils.lerp(22.0, 44.0, pwr);
        isGrounded = false;
        hyperAirborne = true;
        hyperLaunchTimer = 0.65;
        hyperLandTimer = 0;
        // Forward momentum boost when holding W/Up or charging while walking/running!
        const curSpd = velXZ.length();
        const holdingFwd = keys.has('KeyW') || keys.has('ArrowUp');
        if (holdingFwd) {
          const fwdBoost = 12.0 + 16.0 * pwr;
          const fx = -Math.sin(yaw);
          const fz = -Math.cos(yaw);
          velXZ.x = fx * Math.max(curSpd, fwdBoost);
          velXZ.y = fz * Math.max(curSpd, fwdBoost);
        } else if (curSpd > 0.4) {
          const boost = 6.5 + 10.5 * pwr;
          velXZ.x += (velXZ.x / curSpd) * boost;
          velXZ.y += (velXZ.y / curSpd) * boost;
        }
        camLandDip = -0.22 * pwr;
        playLandingThump();
        world.particles.emitBurst(playerPos, 24, 'landing');
      } else {
        // Quick tap Space (< 0.22s): crisp normal jump!
        sound('jump',.56,null,.15,.56);
        velY = 7.4;
        isGrounded = false;
        world.particles.emitBurst(playerPos, 10, 'landing');
      }
    }
    hyperCharging = false;
    hyperCharge = 0;
    spaceHoldTime = 0;
    updateChargeUI(1.0);
  }
});

window.addEventListener('resize', () => {
  const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w,h);
  composer.setSize(w,h);
  updateScreenUniforms();
});

// True 3D AABB collision check (respects building roof heights so you can soar OVER or land ON rooftops!)
function inFootprint(shape,x,z,radius){
  if(!shape)return true;
  const dx=x-shape.x,dz=z-shape.z;
  const u=Math.max(0,Math.abs(dx*shape.c-dz*shape.s)-shape.halfW);
  const v=Math.max(0,Math.abs(dx*shape.s+dz*shape.c)-shape.halfD);
  return u*u+v*v<=radius*radius;
}

function collides(x, z, radius = 0.58, y = playerPos.y, obstacles=world.colliders, includeWorm=true) {
  if (x < -275 || x > siteBounds.maxX || (x>275 && (z<siteBounds.minZ || z>siteBounds.maxZ)) || z < -68 || z > 510) return true;
  if (includeWorm && obstacles === world.colliders && world.wormCollide?.(x, z, radius, y)) return true;
  for (const c of obstacles) {
    if(c.disabled)continue;
    if(c.floorOnly || (c.minY!==undefined && y+(radius>=.5?1.78:radius)<c.minY))continue;
    if (c.maxY !== undefined && y >= c.maxY - 0.35) continue;
    if (
      x + radius > c.minX &&
      x - radius < c.maxX &&
      z + radius > c.minZ &&
      z - radius < c.maxZ && inFootprint(c.footprint,x,z,radius)
    ) {
      return true;
    }
  }
  return false;
}

// Compute ground height (follows sculpted hills, climbs temple steps, footpaths & walkable building rooftops!)
function getGroundHeight(x, z, refY = playerPos.y, platforms=world.walkablePlatforms) {
  if (Math.abs(x) < 4.2 && z < -35.4 && z > -40.5) {
    const t = THREE.MathUtils.clamp((-35.4 - z) / 4.6, 0, 1);
    return 0.24 + t * 2.5;
  }
  const terrainY = world.getTerrainHeight(x, z);
  let bestY = z <= -40.5 && Math.abs(x) < 11 ? 2.74 : Math.max(0.02, terrainY);
  // Check EVERY raised sandstone footpath, plaza & walkable building rooftop below/near current elevation!
  if (platforms) {
    for (let i = 0; i < platforms.length; i++) {
      const p = platforms[i];
      if (x >= p.minX && x <= p.maxX && z >= p.minZ && z <= p.maxZ) {
        if (p.y <= refY + 0.65 && p.y > bestY && inFootprint(p.collider?.footprint,x,z,.1)) {
          bestY = p.y;
        }
      }
    }
  }
  // Walkable & Runnable 37-Segment Worm Body Dorsal Carapace!
  if (platforms === world.walkablePlatforms && world.wormSurface) {
    const ws = world.wormSurface(x, z, refY);
    if (ws && ws.y > bestY) {
      bestY = ws.y;
    }
  }
  return bestY;
}

// Main Loop
const clock = new THREE.Clock();
document.addEventListener('visibilitychange', () => clock.start());
let simulationTime = 0;
const camTarget = new THREE.Vector3();
const smoothTarget = new THREE.Vector3(0, 1.5, 42);
const desiredCamPos = new THREE.Vector3(0.5, 2.2, 46);
const camRight = new THREE.Vector3();
const camRaycaster = new THREE.Raycaster();
const camRayDir = new THREE.Vector3();
let currentCamDist = 3.35;
let smoothSpringDist = 3.35;

// Reusable scratch vectors for animate() hot loop (zero per-frame GC allocations)
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _move = new THREE.Vector3();
const _tmpA = new THREE.Vector3();
const _tmpB = new THREE.Vector3();
const _tmpC = new THREE.Vector3();
const _aimDir = new THREE.Vector3();
const _crosshairTarget = new THREE.Vector3();
const _bulletStart = new THREE.Vector3();
const _camMeshCenter = new THREE.Vector3();
const _camMeshScale = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const nearbyCamMeshes = [],camPlatforms=[],camSolids=[];
function gatherNearby(items,results,range){
  results.length=0;
  const {x,z}=smoothTarget;
  for(const b of items){
    if(b.minX<=x+range && b.maxX>=x-range && b.minZ<=z+range && b.maxZ>=z-range)results.push(b);
  }
}

// Collect solid architectural & terrain meshes once with cached bounding spheres for fast Spring-Arm raycasting
const movingVehicles=new Set(world.vehicles.map(v=>v.group));
const cameraCollisionMeshes = [];
scene.traverse((obj) => {
  if (!obj.isMesh || obj.isInstancedMesh) return;
  if (obj.geometry?.type === 'SphereGeometry' && obj.geometry.parameters?.radius > 100) return; // Skip sky dome
  let p = obj;
  while (p) {
    if (p === character.root || movingVehicles.has(p) || p.name==='RajpathIndianNPCs') return;
    p = p.parent;
  }
  if (obj !== shadow && !obj.material?.transparent) {
    obj.updateWorldMatrix(true, false);
    if (obj.geometry && !obj.geometry.boundingSphere) {
      obj.geometry.computeBoundingSphere();
    }
    const bs = obj.geometry?.boundingSphere;
    if (bs) {
      _camMeshCenter.copy(bs.center).applyMatrix4(obj.matrixWorld);
      obj.matrixWorld.decompose(_tmpA, _tmpQuat, _camMeshScale);
      const maxScale = Math.max(Math.abs(_camMeshScale.x), Math.abs(_camMeshScale.y), Math.abs(_camMeshScale.z));
      const worldRadius = bs.radius * maxScale;
      // Skip tiny decorative items (< 0.35m radius) that cannot meaningfully block the camera
      if (worldRadius < 0.35) return;
      const mesh=obj===world.terrainMesh?terrainCameraProxy(obj):cameraMesh(obj);
      cameraCollisionMeshes.push({ mesh, cx: _camMeshCenter.x, cy: _camMeshCenter.y, cz: _camMeshCenter.z, r: worldRadius });
    } else {
      cameraCollisionMeshes.push({ mesh: obj, cx: 0, cy: 0, cz: 0, r: 9999 });
    }
  }
});

// Reuse a conservative neighbourhood until the spring arm moves beyond it.
// A 12 m query includes the full arm plus any movement inside the cache.
const cameraCandidates=[],cameraAnchor=new THREE.Vector3(Infinity,0,0);
function gatherCameraMeshes(point,distance){
  const travel=12-distance;
  if(travel<=0||cameraAnchor.distanceToSquared(point)>travel*travel){
    cameraAnchor.copy(point);
    cameraCandidates.length=0;
    for(const entry of cameraCollisionMeshes){
      const x=entry.cx-point.x,y=entry.cy-point.y,z=entry.cz-point.z;
      const r=entry.r+Math.max(12,distance);
      if(x*x+y*y+z*z<=r*r)cameraCandidates.push(entry);
    }
  }
  nearbyCamMeshes.length=0;
  for(const entry of cameraCandidates){
    const x=entry.cx-point.x,y=entry.cy-point.y,z=entry.cz-point.z;
    const r=entry.r+distance;
    if(x*x+y*y+z*z<=r*r&&!entry.mesh.userData.destroyed)nearbyCamMeshes.push(entry.mesh);
  }
}

function shortestAngleDiff(current, target) {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

// Real-time impact feedback and a damped side view for close exchanges.
let combatExtraShake = 0, combatBeatFov = 0, prevCombatShake = 0;
const reducedCamera=window.matchMedia('(prefers-reduced-motion: reduce)');
let finOrbit=0,finRoll=0,finElevation=0,finLift=0;
let fightView=0,manualLook=0,breachView=0,breachPitch=0;

let impactAudio;

function playCombatImpactBeat(strength = 1.0) {
  try {
    const ctx = getSharedAudioCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const now = ctx.currentTime;
    osc.frequency.setValueAtTime(140 + strength * 55, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.16);
    gain.gain.setValueAtTime(Math.min(0.45, 0.18 * strength), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.20);
  } catch {
    // AudioContext optional
  }
}

function triggerCombatBeat(strength = 1, heavy = false) {
  combatExtraShake = Math.max(combatExtraShake, (heavy ? .17 : .13) * strength);
  combatBeatFov = Math.max(combatBeatFov, 2.3 * strength);
  playCombatImpactBeat(strength);
}

function playDeathImpactSound() {
  try {
    const ctx = getSharedAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.42);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(480, now);
    filter.frequency.exponentialRampToValueAtTime(85, now + 0.42);
    gain.gain.setValueAtTime(0.38, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.46);
  } catch {
    // AudioContext optional
  }
}

function playDeadBannerBoom() {
  try {
    const ctx = getSharedAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Signature GTA V heavy low cinematic thud + dark brass sub-chord when "DEAD" slams onto screen
    for (const [freq, endFreq, type, vol, dur] of [
      [88, 28, 'triangle', 0.46, 0.95],
      [55, 51.5, 'sawtooth', 0.22, 1.35],
      [82.4, 78.0, 'sawtooth', 0.16, 1.25],
    ]) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(260, now);
      filter.frequency.exponentialRampToValueAtTime(72, now + dur);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.04);
    }
  } catch {
    // AudioContext optional
  }
}

function triggerPlayerDeath() {
  if (isDead || (typeof introActive !== 'undefined' && introActive)) return;
  isDead = true;
  deathWallTime = 0;
  deathSimTime = 0;
  deadBannerShown = false;
  deadRespawning = false;
  deadRespawnTimer = 0;
  ragdollGroundBounced = false;

  // Cancel active flight, charging, aiming & weapon triggers cleanly
  isRocketFlying = false;
  isGliding = false;
  glideArmed = false;
  hyperCharging = false;
  hyperAirborne = false;
  hyperCharge = 0;
  spaceDown = false;
  fKeyDown = false;
  lmbHeld = false;
  plasmaHeld = false;
  bufferedArm = null;
  airDodge.time=0;
  backflipTimer = 0;
  dashTimer = 0;
  landRollTimer = 0;
  hyperLandTimer = 0;
  hyperLaunchTimer = 0;
  if (kit.wheeling) closeArmWheel(false);
  kit.aiming(false);

  // Compute physical knockback & local ragdoll fall direction relative to character facing
  const faceX = Math.sin(charFacing);
  const faceZ = Math.cos(charFacing);
  let kx = hasPendingKnock ? pendingKnockX : -faceX * 4.6;
  let kz = hasPendingKnock ? pendingKnockZ : -faceZ * 4.6;
  hasPendingKnock = false;

  if (Math.hypot(kx, kz) < 0.4) {
    kx = -faceX * 4.2;
    kz = -faceZ * 4.2;
  }
  velXZ.set(kx, kz);
  velY = Math.max(velY, 2.8);
  isGrounded = false;

  // Dot with character forward/right determines supine (-1) vs prone (+1) ragdoll collapse!
  const kLen = Math.max(0.001, Math.hypot(kx, kz));
  ragdollFwd = (kx * faceX + kz * faceZ) / kLen;
  ragdollSide = (kx * faceZ - kz * faceX) / kLen;
  if (Math.abs(ragdollSide) < 0.18) ragdollSide = (Math.random() < 0.5 ? -1 : 1) * 0.35;

  combatExtraShake = Math.max(combatExtraShake, 0.34);
  combatBeatFov = Math.max(combatBeatFov, 4.5);
  playDeathImpactSound();

  if (crosshairEl) crosshairEl.classList.add('hidden');
  if (deadOverlayEl) deadOverlayEl.classList.remove('hidden');
  if (deadBandEl) deadBandEl.classList.remove('active');
  if (deadSubEl) deadSubEl.classList.remove('visible');
  if (deadFadeEl) deadFadeEl.classList.remove('blackout');
  if (deadFlashEl) {
    deadFlashEl.style.opacity = '0.92';
    requestAnimationFrame(() => {
      if (deadFlashEl) deadFlashEl.style.opacity = '0';
    });
  }
}

function beginDeadRespawn() {
  if (!isDead || deadRespawning) return;
  deadRespawning = true;
  deadRespawnTimer = 0;
  if (deadFadeEl) deadFadeEl.classList.add('blackout');
}

function completeDeadRespawn() {
  ammo.reset();
  isDead = false;
  deadRespawning = false;
  deathWallTime = 0;
  deathSimTime = 0;
  deadBannerShown = false;
  velXZ.set(0, 0);
  velY = 0;

  // Respawn upright on solid ground at current safe plaza/street spot (or boulevard origin if out of bounds)
  let rx = playerPos.x;
  let rz = playerPos.z;
  if (collides(rx, rz) || Math.abs(rx) > 430 || rz < -70 || rz > 515) {
    rx = 0;
    rz = 42;
  }
  const gy = getGroundHeight(rx, rz);
  playerPos.set(rx, gy + 0.02, rz);
  isGrounded = true;
  character.root.rotation.set(0, charFacing, 0);
  if(story.state==='boss'){rocketFuel=1;updateChargeUI(rocketFuel)}
  story.retry();
  updateAnimeHealthUI(playerMaxHp, playerMaxHp);
  spiderVersePass.uniforms.uDeadAmount.value = 0;
  spiderVersePass.uniforms.uDeadFlash.value = 0;

  if (crosshairEl) crosshairEl.classList.remove('hidden');
  if (deadBandEl) deadBandEl.classList.remove('active');
  if (deadSubEl) deadSubEl.classList.remove('visible');
  if (deadFadeEl) deadFadeEl.classList.remove('blackout');
  setTimeout(() => {
    if (!isDead && deadOverlayEl) deadOverlayEl.classList.add('hidden');
  }, 460);
}

function animate() {
  const frameDt=Math.min(clock.getDelta(),.18);
  const rawDt = Math.min(frameDt, 0.05);
  if(timeGate){
    if(!document.hidden && timeGate.frame(rawDt)){
      timeGate.dispose();
      timeGate=null;
      resetControls();
      startPortalArrivalIntro();
      hud.classList.remove('hidden');
    }else return;
  }
  if(tea.active){
    missionStamp=0;
    if(!document.hidden){
      tea.frame(rawDt,simulationTime);
      composer.render();
    }
    return;
  }
  tea.update(isPlaying&&!isDead&&!introActive&&!kit.mode&&!kit.wheeling&&!wukongMenu.isOpen());
  const storm=chapter.active?chapter.time>=31.79:!['idle','peace'].includes(story.state);
  const paused=!isPlaying||kit.paused||kit.wheeling||document.hidden;
  mixAudio(camera,isRocketFlying,storm,paused,keys.has('ShiftLeft')||keys.has('ShiftRight'),
    chapter.active?chapter.time:story.frozen?16:-1,combat.active,story.cut||isDead||(introActive&&!chapter.active),hyperCharging,isGliding);
  if(!paused&&!story.frozen)world.fires.update(frameDt,storm);
  if (!isPlaying ){missionStamp=0;return;}

  if(story.cut){
    missionStamp=0;
    if(document.hidden)return;
    if(!story.frozen){
      simulationTime+=frameDt;
      world.update(frameDt,simulationTime,playerPos,{isGrounded:true});
      world.impacts.update(frameDt,null);
    }
    const done=story.cinematic(frameDt,simulationTime);
    if(story.cut==='dawn')chapter.render(renderer);
    lodManager.update(frameDt,simulationTime,camera.position);
    composer.render();
    if(done)finishStoryScene();
    return;
  }
  if(chapter.active){
    missionStamp=0;
    if(document.hidden)return;
    const step=chapter.advance(frameDt);
    simulationTime+=step;
    if(step)world.update(step,simulationTime,playerPos,{isGrounded:true});
    const done=chapter.update(frameDt,step,simulationTime);
    lodManager.update(frameDt,simulationTime,camera.position);
    chapter.render(renderer);
    composer.render();
    if(done)finishChapter();
    return;
  }

  if(!isDead && middleDown!==null && !kit.wheeling && performance.now()-middleDown>=210)kit.openWheel(true);
  if(kit.paused || kit.wheeling){missionStamp=0;return;}

  // GTA V Slow-Motion Time Dilation & "DEAD" Banner Director while dead!
  let dt = rawDt;
  if (isDead) {
    deathWallTime += rawDt;
    const slowMo = THREE.MathUtils.lerp(0.32, 0.17, THREE.MathUtils.smoothstep(deathWallTime, 0.0, 1.35));
    dt = rawDt * slowMo;
    deathSimTime += dt;

    if (!deadBannerShown && deathWallTime >= 0.48) {
      deadBannerShown = true;
      if (deadBandEl) deadBandEl.classList.add('active');
      playDeadBannerBoom();
    }
    if (deathWallTime >= 1.35 && deadSubEl && !deadSubEl.classList.contains('visible')) {
      deadSubEl.classList.add('visible');
    }
    if (!deadRespawning && deathWallTime >= 4.6) {
      beginDeadRespawn();
    }
    if (deadRespawning) {
      deadRespawnTimer += rawDt;
      if (deadRespawnTimer >= 0.48) {
        completeDeadRespawn();
      }
    }
  }
  if(pendingWeapon!==null)setWeaponMode(pendingWeapon);
  if(bufferedArm && !combat.pose && !combat.rush && !combat.detached){
    const request=bufferedArm;bufferedArm=null;
    if(request.mode===weaponModeIndex)castArm(request.skill);
  }
  if(lmbHeld && !combat.blades && !isRocketFlying && !isGliding){
    attackHeld+=dt;
    if(attackHeld>.34){lmbHeld=false;useAbility('Launch');}
  }
  manualLook = Math.max(0,manualLook-dt);
  combatExtraShake *= Math.exp(-dt*13);
  combatBeatFov *= Math.exp(-dt*12);
  simulationTime += dt;
  const elapsed = simulationTime;

  let isMoving = false;
  let isSprinting = false;
  let justLanded = false;
  let localFwd = 0;
  let localRight = 0;
  let cinematicPose = null;
  let cinematicBlend = 0;

  if (introActive) {
    // Chapter I 6-Shot Overhead Glitch Portal -> Sky-Drop -> Superhero Landing -> Hands/Bionic Close-Up -> Face Close-Up & English Voiceover!
    // Hold the portal open until the VRM has arrived, even on a slow connection.
    if (introTimer < 0.95 || character.ready) introTimer += dt;
    let portalOpen = 0;

    if (introTimer < 1.1) {
      // Shot 1: Realistic fiery & electric overhead portal rips open high in the sky facing downward!
      portalOpen = THREE.MathUtils.smoothstep(introTimer, 0.0, 0.75);
      character.root.visible = false;
      playerPos.set(0, 7.6, 42.0);
      if (!introBurstOpenFired && introTimer > 0.15) {
        introBurstOpenFired = true;
        world.particles.emitBurst(portalOrigin, 36, 'portal');
      }
    } else if (introTimer < 1.95) {
      // Shot 2: Character leaps/drops straight OUT of the overhead sky portal toward the road!
      portalOpen = 1.0;
      const dropT = THREE.MathUtils.clamp((introTimer - 1.1) / 0.85, 0, 1);
      const gravityEase = dropT * dropT; // Accelerating gravity fall!
      playerPos.set(0, THREE.MathUtils.lerp(7.5, 0.02, gravityEase), 42.0);
      charFacing = Math.PI;
      character.root.visible = true;
      isGrounded = false;
      cinematicPose = 'skyfall';
      cinematicBlend = dropT;
    } else if (introTimer < 3.7) {
      // Shot 3: Multi-stage 3-Point Superhero Landing -> Head-Lift -> Push-Off & Sequential Uncoil!
      const landT = THREE.MathUtils.clamp((introTimer - 1.95) / 1.75, 0, 1);
      playerPos.set(0, 0.02, 42.0);
      charFacing = Math.PI;
      character.root.visible = true;
      isGrounded = true;
      cinematicPose = 'superhero_land';
      cinematicBlend = landT;
      portalOpen = 1.0 - THREE.MathUtils.smoothstep(introTimer, 2.35, 3.45);

      if (!introLandImpactFired) {
        introLandImpactFired = true;
        justLanded = true;
        world.particles.emitLandingSmoke(playerPos, 1.35);
        world.particles.emitBurst(playerPos, 38, 'landing');
        world.particles.emitBurst(playerPos, 24, 'portal');
        playLandingThump();
      }
      if (!introBurstCloseFired && introTimer > 2.45) {
        introBurstCloseFired = true;
        sound('deep',.53);
        world.particles.emitBurst(portalOrigin, 30, 'portal');
      }
    } else if (introTimer < 5.5) {
      // Shot 4: Fluid 2-Beat Close-Up Showcase of Hands & Dual High-Fidelity Bionic Arms!
      portalOpen = 0;
      playerPos.set(0, 0.02, 42.0);
      charFacing = Math.PI;
      character.root.visible = true;
      isGrounded = true;
      cinematicPose = 'inspect_hands';
      cinematicBlend = THREE.MathUtils.clamp((introTimer - 3.7) / 1.8, 0, 1);
    } else if (introTimer < 9.7) {
      // Shot 5: Cinematic Face Close-Up + Spoken English Voiceover & Expressive Gesturing!
      portalOpen = 0;
      playerPos.set(0, 0.02, 42.0);
      charFacing = Math.PI;
      character.root.visible = true;
      isGrounded = true;
      cinematicPose = 'speak';
      cinematicBlend = THREE.MathUtils.clamp((introTimer - 5.5) / 4.2, 0, 1);

      if (!introVoiceFired) {
        introVoiceFired = true;
        subtitleTimer = 5.2;
        storySubTextEl.textContent = `“${INTRO_DIALOGUE_LINE}”`;
        storySubtitleEl.classList.remove('hidden');
        speakEnglishDialogue(INTRO_DIALOGUE_LINE);
      }
    } else if (introTimer < 10.9) {
      // Shot 6: Smooth glide behind her shoulder into full playable third-person control!
      portalOpen = 0;
      playerPos.set(0, 0.02, 42.0);
      charFacing = Math.PI;
      character.root.visible = true;
      isGrounded = true;
      cinematicPose = null;
    } else {
      portalOpen = 0;
      finishArrival();
    }

    storyPortal.setState(elapsed, portalOpen);
    locationNameEl.textContent = world.getLocationName(playerPos);
  } else if (isPlaying && isDead) {
    // Slow-Motion Physical Ragdoll Trajectory: Knockback Momentum, Gravity, Ground Bounce & Asphalt Slide!
    storyPortal.setState(elapsed, 0);
    if (velXZ.lengthSq() > 0.002) {
      const nextX = playerPos.x + velXZ.x * dt;
      const nextZ = playerPos.z + velXZ.y * dt;
      if (!collides(nextX, playerPos.z)) playerPos.x = nextX;
      else velXZ.x *= -0.3;
      if (!collides(playerPos.x, nextZ)) playerPos.z = nextZ;
      else velXZ.y *= -0.3;
    }
    const groundY = getGroundHeight(playerPos.x, playerPos.z);
    if (!isGrounded || playerPos.y > groundY + 0.03 || velY > 0.05) {
      velY -= 25.0 * dt;
      playerPos.y += velY * dt;
      if (playerPos.y <= groundY) {
        playerPos.y = groundY;
        if (!ragdollGroundBounced && velY < -1.8) {
          ragdollGroundBounced = true;
          velY = -velY * 0.28;
          isGrounded = false;
          playLandingThump();
          world.particles.emitLandingSmoke(playerPos, 0.65);
        } else {
          velY = 0;
          isGrounded = true;
        }
      }
    } else {
      playerPos.y = groundY;
      velY = 0;
      isGrounded = true;
    }
    velXZ.multiplyScalar(Math.max(0, 1 - dt * (isGrounded ? 3.8 : 0.9)));
  } else if (isPlaying && !wukongMenu.isOpen()) {
    storyPortal.setState(elapsed, 0);
    const forward = _fwd.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    const right = _right.set(Math.cos(yaw), 0, -Math.sin(yaw));

    const inputFwd = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    const inputRight = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);

    const move = _move.set(0, 0, 0)
      .addScaledVector(forward, inputFwd)
      .addScaledVector(right, inputRight);

    isSprinting = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const hasInput = move.lengthSq() > 0 && !(combat.pose?.gap && isGrounded);

    // Update standalone Spacebar Supercharge Hold state
    if (spaceDown && isGrounded && jumpCooldown <= 0) {
      spaceHoldTime += dt;
      if (spaceHoldTime >= 0.55) {
        hyperCharging = true;
        hyperCharge = THREE.MathUtils.clamp((spaceHoldTime - 0.55) / 3.0, 0, 1);
        updateChargeUI(hyperCharge);
      }
    }
    if (hyperLaunchTimer > 0) hyperLaunchTimer = Math.max(0, hyperLaunchTimer - dt);
    if (landRollTimer > 0) landRollTimer = Math.max(0, landRollTimer - dt);
    if (hyperLandTimer > 0) {
      hyperLandTimer = Math.max(0, hyperLandTimer - dt);
      // Instant responsive cancel into walking/sprinting whenever movement keys are pressed!
      if (hasInput) {
        hyperLandTimer = 0;
      }
    }

    const isPureStrafe = !isSprinting && inputFwd === 0 && inputRight !== 0;
    const baseMaxSpeed = keys.has('KeyO')?.88:isSprinting ? 9.0 : (isPureStrafe ? 1.45 : (inputFwd < 0 ? 1.4 : 1.75));
    const maxSpeed = hyperLandTimer > 1.15 && !hasInput ? 0.0 : (hyperCharging ? baseMaxSpeed * 0.65 : baseMaxSpeed);

    // True Aerodynamic Airplane Glider Flight:
    // - A/D or Mouse: smooth curved banked turns (wings roll up to ±36°!)
    // - W: pitch nose down to dive & build massive airspeed (up to 25 m/s!)
    // - S: pull nose up to convert stored airspeed into upward aerodynamic lift (dive-and-swoop!)
    const yawRate = THREE.MathUtils.clamp((yaw - prevYaw) / Math.max(0.008, dt), -6, 6);
    prevYaw = yaw;

    // Hold F (>= 0.24s) while gliding -> seamlessly bring out Twin Backpack Rocket Boosters mid-air!
    if (fKeyDown && fStartedWhileGliding && isGliding) {
      fHoldTime += dt;
      if (fHoldTime >= 0.24 && rocketFuel >= 0.20) {
        fKeyDown = false;
        fStartedWhileGliding = false;
        fHoldTime = 0;
        isGliding = false;
        combat.takeFlight();lmbHeld=false;bufferedArm=null;
      isRocketFlying = true;
        glideArmed = false;
        const noseX = Math.sin(charFacing);
        const noseZ = Math.cos(charFacing);
        velXZ.x = noseX * 16.5;
        velXZ.y = noseZ * 16.5;
        velY = Math.max(velY, 3.6);
        playGliderTransformSound(true);
        world.particles.emitBurst(playerPos, 24, 'portal');
      }
    }

    if (isRocketFlying) {
      // Drain rocket fuel lifeline (90s cruise, 65s Shift turbo); auto-glides safely when fuel runs dry!
      const drainRate = isSprinting ? 1/65 : 1/90;
      rocketFuel = Math.max(0, rocketFuel - drainRate * dt);
      updateChargeUI(rocketFuel, rocketFuel < 0.25);
      document.getElementById('flight-time').textContent = Math.ceil(rocketFuel/drainRate)+'s';
      if (rocketFuel <= 0) {
        isRocketFlying = false;
        isGliding = true; // Safety transition into unpowered gliding when rocket fuel runs out!
        glideAirspeed = Math.min(11.0, Math.max(8.5, velXZ.length()));
        glidePitch = 0;
        playGliderTransformSound(false);
      }
    } else if (!hyperCharging) {
      // Recharge rocket fuel smoothly when not firing boosters (faster on ground!)
      const rechargeRate = isGrounded ? 0.28 : 0.08;
      if (rocketFuel < 1.0) {
        rocketFuel = Math.min(1.0, rocketFuel + rechargeRate * dt);
      }
      updateChargeUI(rocketFuel, rocketFuel < 0.22);
    }

    if (isRocketFlying) {
      // True Mouse-Guided Airplane Rocket Flight (HIGH-SPEED Shift Afterburner Turbo = 38 m/s!):
      const isBraking = inputFwd < 0;
      const flySpeed = isBraking ? 2.0 : (isSprinting ? 38.0 : (inputFwd > 0 ? 18.5 : 12.5));
      const camHeading = Math.atan2(forward.x, forward.z);
      const diffToCam = shortestAngleDiff(charFacing, camHeading);

      // Smooth curved airplane heading turn following mouse aim + A/D roll-turn
      const turnCmd = THREE.MathUtils.clamp(-diffToCam * 1.95 + inputRight * 1.25, -1.5, 1.5);
      charFacing -= turnCmd * 1.85 * dt;

      // Follow vertical mouse aim (look up -> pitch nose up & climb; look down -> pitch nose down & dive!)
      const aimPitch = isBraking ? 0.0 : THREE.MathUtils.clamp(-pitch, -0.78, 0.78);
      glidePitch = THREE.MathUtils.lerp(glidePitch, aimPitch, Math.min(1, dt * 7.5));

      // Propel along her 3D nose direction (snappy afterburner acceleration!)
      const cosP = Math.cos(glidePitch);
      const noseX = Math.sin(charFacing) * cosP;
      const noseZ = Math.cos(charFacing) * cosP;
      const accelResp = isSprinting ? 9.5 : 7.0;
      velXZ.x = THREE.MathUtils.lerp(velXZ.x, noseX * flySpeed, Math.min(1, dt * accelResp));
      velXZ.y = THREE.MathUtils.lerp(velXZ.y, noseZ * flySpeed, Math.min(1, dt * accelResp));

      const climbUp = keys.has('Space') ? 1 : 0;
      const climbDown = keys.has('KeyC') ? 1 : 0;
      const targetRocketVy = Math.sin(glidePitch) * flySpeed + (climbUp - climbDown) * (isSprinting ? 14.0 : 10.5);
      velY = THREE.MathUtils.lerp(velY, targetRocketVy, Math.min(1, dt * accelResp));

      // Real fighter-jet wing roll banking into mouse & A/D turns (+glideBank = right wing dips down!)
      const steerBank = THREE.MathUtils.clamp(-diffToCam * 2.2 - yawRate * 0.42 + inputRight * 0.85, -1, 1);
      glideBank = THREE.MathUtils.lerp(glideBank, steerBank, Math.min(1, dt * 7.0));
      turnBank = glideBank;
    } else if (isGliding && !isGrounded) {
      let turnCmd = 0;
      if (inputRight !== 0) {
        turnCmd = inputRight; // +1 = carve right, -1 = carve left
      } else {
        const camHeading = Math.atan2(forward.x, forward.z);
        const diffToCam = shortestAngleDiff(charFacing, camHeading);
        turnCmd = THREE.MathUtils.clamp(-diffToCam * 1.15, -1, 1);
      }
      const turnRate = 0.95; // Gentle, graceful sailplane turn curve (never spins body around!)
      charFacing -= turnCmd * turnRate * dt;

      // Pitch control: W = gentle dive (-0.28 rad), S = gentle pull-up swoop (+0.26 rad), neutral = level cruise
      const targetPitch = inputFwd > 0 ? -0.28 : (inputFwd < 0 ? 0.26 : 0.0);
      glidePitch = THREE.MathUtils.lerp(glidePitch, targetPitch, Math.min(1, dt * 4.5));

      // Relaxed, cinematic sailplane airspeed (8.5 m/s cruise, 11 m/s boost, 15.5 m/s max dive!)
      const cruiseSpeed = isSprinting ? 11.0 : 8.5;
      const pitchAccel = -Math.sin(glidePitch) * 11.0;
      const drag = (glideAirspeed - cruiseSpeed) * 1.15;
      glideAirspeed = THREE.MathUtils.clamp(glideAirspeed + (pitchAccel - drag) * dt, 6.2, 15.5);

      const noseX = Math.sin(charFacing);
      const noseZ = Math.cos(charFacing);
      velXZ.x = THREE.MathUtils.lerp(velXZ.x, noseX * glideAirspeed, Math.min(1, dt * 6.0));
      velXZ.y = THREE.MathUtils.lerp(velXZ.y, noseZ * glideAirspeed, Math.min(1, dt * 6.0));

      // Gentle, realistic airplane wing tilt into turns (+glideBank = right wing dips cleanly down!)
      const steerBank = THREE.MathUtils.clamp(turnCmd * 0.85 - yawRate * 0.18, -1, 1);
      glideBank = THREE.MathUtils.lerp(glideBank, steerBank, Math.min(1, dt * 5.5));
      turnBank = glideBank;
    } else if (hasInput) {
      glideBank = THREE.MathUtils.lerp(glideBank, 0, Math.min(1, dt * 9));
      glidePitch = THREE.MathUtils.lerp(glidePitch, 0, Math.min(1, dt * 9));
      move.normalize();
      const targetVx = move.x * maxSpeed;
      const targetVz = move.z * maxSpeed;
      // Weighty physical inertia: deliberate grounded acceleration & low air control
      const accelRate = isGrounded ? (isSprinting ? 6.4 : 7.5) : 2.6;
      velXZ.x = THREE.MathUtils.lerp(velXZ.x, targetVx, Math.min(1, dt * accelRate));
      velXZ.y = THREE.MathUtils.lerp(velXZ.y, targetVz, Math.min(1, dt * accelRate));

      if (isSprinting) {
        // Free-turn into sprint direction with smooth banking lean!
        const targetFacing = Math.atan2(move.x, move.z);
        const angleDiff = shortestAngleDiff(charFacing, targetFacing);
        charFacing += angleDiff * Math.min(1, dt * 12);
        turnBank = THREE.MathUtils.lerp(turnBank, THREE.MathUtils.clamp(angleDiff * 0.9, -1, 1), Math.min(1, dt * 10));
        localFwd = 1;
        localRight = 0;
      } else {
        // Over-the-shoulder Strafe & Backpedal Locomotion: face camera forward while strafing/backpedaling!
        const camForwardFacing = Math.atan2(forward.x, forward.z);
        const angleDiff = shortestAngleDiff(charFacing, camForwardFacing);
        charFacing += angleDiff * Math.min(1, dt * 14);
        turnBank = THREE.MathUtils.lerp(turnBank, 0, Math.min(1, dt * 10));
        localFwd = inputFwd;
        localRight = inputRight;
      }
    } else {
      // Grounded momentum deceleration when keys are released
      velXZ.multiplyScalar(Math.max(0, 1 - dt * (isGrounded ? 7.6 : 1.5)));
      turnBank = THREE.MathUtils.lerp(turnBank, 0, Math.min(1, dt * 8));
    }

    if (combat.rush) {
      // Sweep in short increments to respect even the narrow street posts.
      const rush=combat.rush;
      const to=_tmpA.subVectors(rush.aim, playerPos);
      to.y-=1;
      const distance=to.length();
      const travel=Math.min(48*dt,Math.max(0,distance-1.26));
      to.normalize();
      for(let left=travel;left>0;left-=.25) {
        const step=Math.min(.25,left);
        const x=playerPos.x+to.x*step,z=playerPos.z+to.z*step;
        const y=Math.max(getGroundHeight(x,z),playerPos.y+to.y*step);
        if(collides(x,z,.56,y))break;
        playerPos.set(x,y,z);
      }
      velXZ.set(0,0);
      if(!isGrounded)velY=1.25;
    } else if (combat.evade && !combat.dive) {
      // A short dodge in a fight, a longer traversal dash outside combat.
      const speed=combat.active ? 1.5+12.5*combat.dodge : 17;
      velXZ.copy(dashVector).multiplyScalar(speed);
    }
    const punch=combat.pose;
    // Hands use physical takeoff. Blade swings use the blade rig's own lift.
    if (punch && !punch.descent && !punch.blade && punch !== lastAttackJumpRef && !isGliding && !isRocketFlying && !combat.dive && !combat.rush) {
      lastAttackJumpRef = punch;
      const isAirMove = punch.cyclone || punch.tech?.vault || punch.direction === 'back' || punch.hand === 4;
      if (isGrounded) {
        if (isAirMove) {
          velY = Math.max(velY, punch.cyclone ? 6.6 : punch.direction === 'back' ? 6.2 : 5.4);
          isGrounded = false;
        } else if (punch.tech || punch.arm || punch.step >= 3) {
          velY = Math.max(velY, 3.6);
          isGrounded = false;
        }
      } else if (isAirMove) {
        velY = Math.max(velY, 3.2);
      }
    } else if (!punch) {
      lastAttackJumpRef = null;
    }
    if (punch?.gap && isGrounded && !combat.evade) {
      // Keep the rear foot planted through impact. A held movement key must
      // not push the player through the target or add a second dash.
      velXZ.set(0,0);
    }
    if((punch?.tech || punch?.arm || punch?.cyclone) && !punch.skill && !combat.evade && punch.age<punch.contact) {
      // Travel on a short arc around a locked target, or carry the flip in
      // the chosen direction in open space. Sweep every step against walls.
      const progress=t=>THREE.MathUtils.smoothstep(t,0,punch.contact*.82);
      const ds=progress(punch.age+dt)-progress(punch.age);
      const to=_tmpA.subVectors(punch.aim, playerPos);to.y=0;
      if(!punch.reach)to.set(-Math.sin(yaw),0,-Math.cos(yaw));
      const locked=punch.reach?.hp>0;
      const shift=locked ? Math.min(1.65,to.length())*punch.orbit : punch.slip*1.54;
      const advance=locked ? 0 : punch.direction==='forward'?1.84:punch.direction==='back'?-.94:.12;
      to.normalize();
      _tmpC.set(-to.z,0,to.x);
      const offset=_tmpB.copy(to).multiplyScalar(advance).addScaledVector(_tmpC,shift);
      const n=Math.max(1,Math.ceil(offset.length()*ds/.18));
      offset.multiplyScalar(ds/n);
      for(let i=0;i<n;i++){
        const x=playerPos.x+offset.x,z=playerPos.z+offset.z;
        if(collides(x,z))break;
        playerPos.x=x;playerPos.z=z;
      }
    }
    if (punch?.gap && punch.reach?.hp>0 && isGrounded && !combat.evade && punch.age<punch.contact) {
      const dx=punch.aim.x-playerPos.x, dz=punch.aim.z-playerPos.z;
      const dist=Math.hypot(dx,dz);
      const remaining=Math.max(0,dist-punch.gap);
      if(remaining>.001) {
        const stride=t=>THREE.MathUtils.smoothstep(t,0,punch.contact*.9);
        const progress=stride(punch.age);
        const fraction=progress>=1 ? 1 : (stride(punch.age+dt)-progress)/(1-progress);
        const travel=Math.min(remaining*fraction,dt*34);
        for(let left=travel;left>0;left-=.18) {
          const step=Math.min(.18,left)/dist;
          const x=playerPos.x+dx*step,z=playerPos.z+dz*step;
          if(collides(x,z))break;
          playerPos.x=x;playerPos.z=z;
        }
      }
    }
    moveAirDodge(dt);
    const curSpeed = velXZ.length();
    isMoving = curSpeed > 0.35;
    if (curSpeed > 0.02) {
      const nextX = playerPos.x + velXZ.x * dt;
      const nextZ = playerPos.z + velXZ.y * dt;
      if (!collides(nextX, playerPos.z)) playerPos.x = nextX;
      else velXZ.x = 0;
      if (!collides(playerPos.x, nextZ)) playerPos.z = nextZ;
      else velXZ.y = 0;
    }

    // Weighty vertical jump & gravity physics + subtle landing camera thump
    if (jumpCooldown > 0) jumpCooldown = Math.max(0, jumpCooldown - dt);
    camLandDip = THREE.MathUtils.lerp(camLandDip, 0, Math.min(1, dt * 9));
    const groundY = getGroundHeight(playerPos.x, playerPos.z);
    if (isRocketFlying) {
      playerPos.y = Math.min(95, playerPos.y + velY * dt);
      if (playerPos.y <= groundY) {
        playerPos.y = groundY;
        velY = Math.max(0, velY);
      }
      isGrounded = false;
    } else if (!isGrounded || playerPos.y > groundY + 0.04) {
      // Auto-deploy Cyber-Glider strictly AFTER she completes the peak altitude and starts descending (velY <= -0.35)!
      if (glideArmed && !isGliding && velY <= -0.35 && playerPos.y > groundY + 1.1) {
        isGliding = true;
        glideArmed = false;
        glideAirspeed = Math.min(11.0, Math.max(8.5, velXZ.length()));
        glidePitch = 0;
        playGliderTransformSound(true);
        world.particles.emitBurst(playerPos, 14, 'portal');
      }
      if (isGliding) {
        // Real aerodynamic lift vs dive sink tuned for relaxed 8.5-15.5 m/s gliding
        const speedLiftRatio = THREE.MathUtils.clamp((glideAirspeed - 6.5) / 7.5, 0, 1.25);
        const targetVelY =
          glidePitch >= 0
            ? -1.5 + Math.sin(glidePitch) * 11.5 * speedLiftRatio
            : -1.5 + Math.sin(glidePitch) * 10.0;
        velY = THREE.MathUtils.lerp(velY, targetVelY, Math.min(1, dt * 5.2));
      } else {
        velY -= 25.0 * dt; // Grounded gravity so jumps feel weighty, not floaty
      }
      playerPos.y += velY * dt;
      if (playerPos.y <= groundY) {
        const impact = Math.min(1, Math.abs(velY) / 10);
        const wasHyper = hyperAirborne && !isGliding;
        glideArmed = false;
        if (isGliding) {
          isGliding = false;
          playGliderTransformSound(false);
        }
        camLandDip = wasHyper ? -0.34 : -0.16 * impact; // Heavy weighty camera thump on Hyper Jump touchdown!
        playerPos.y = groundY;
        velY = 0;
        isGrounded = true;
        justLanded = true;
        const wasDive = combat.dive;
        world.particles.emitLandingSmoke(playerPos, wasDive ? 1.65 : wasHyper ? 1.36 : .18 + impact*.55);
        if (wasDive) {
          spawnMeteorCrater(playerPos);
        world.impacts.damage(playerPos,6,155);
          playLandingThump();
          triggerCombatBeat(1.75, true); // Massive slow-mo beat & heavy shake on Meteor Dive slam!
        }
        combat.land(wasHyper);
        hyperAirborne = false;
        hyperLaunchTimer = 0;
        if (wasHyper || (impact >= 0.85 && hasInput)) {
          playLandingThump();
          sound(wasHyper?'rumble':'kick',.46,null,.42,.76);
          realVFX.emitSmokePlume(playerPos, 1.4);
          world.particles.emitBurst(playerPos, 20, 'landing');
          if (hasInput) {
            // Holding movement (e.g. Shift + W) on touchdown -> Spider-Man parkour forward roll straight into sprint (ZERO pause!)
            hyperLandTimer = 0;
            landRollTimer = LAND_ROLL_DUR;
            jumpCooldown = 0.25;
            const spd = velXZ.length();
            const rollSpd = Math.max(isSprinting ? 9.6 : 5.2, spd * 0.92);
            if (spd > 0.2) {
              velXZ.set((velXZ.x / spd) * rollSpd, (velXZ.y / spd) * rollSpd);
            }
          } else {
            // Stationary touchdown -> full heavy weighted superhero impact crouch & recovery!
            hyperLandTimer = 1.65;
            jumpCooldown = 0.55;
            velXZ.multiplyScalar(0.25);
          }
        } else {
          jumpCooldown = 0.28;
          velXZ.multiplyScalar(hasInput ? 0.92 : 0.72);
        }
      } else {
        isGrounded = false;
      }
    } else {
      playerPos.y = THREE.MathUtils.lerp(playerPos.y, groundY, Math.min(1, dt * 14));
      velY = 0;
      isGrounded = true;
    }
    locationNameEl.textContent = world.getLocationName(playerPos);

  }

  if (subtitleTimer > 0) {
    subtitleTimer -= dt;
    if (subtitleTimer <= 0) {
      storySubtitleEl.classList.add('hidden');
    }
  }

  if (!introActive) {
    if(!isRocketFlying&&!isGliding)combat.foldWings();
    combat.update(dt, elapsed, yaw);
    if (!isDead) {
      // Push player smoothly aside/upward if a low Worm segment sweeps into them,
      // and carry grounded players gently along when standing/running on the Worm's moving back!
      world.wormPushOut?.(playerPos, 0.58);
      if (isGrounded && !isRocketFlying && !isGliding && world.wormSurface) {
        const ws = world.wormSurface(playerPos.x, playerPos.z, playerPos.y);
        if (ws && Math.abs(playerPos.y - ws.y) < 1.55) {
          const cx = playerPos.x + ws.dx * 0.72;
          const cz = playerPos.z + ws.dz * 0.72;
          if (!collides(cx, cz, 0.58, ws.y)) {
            playerPos.x = cx;
            playerPos.z = cz;
          }
          // Resample after carry, especially on a rolling or climbing section.
          playerPos.y = world.wormSurface(playerPos.x,playerPos.z,ws.y)?.y??ws.y;
          world.wormPushOut(playerPos,.58);
        }
      }
    }
  }
  if (!combat.blades && weaponModeIndex===1) {weaponModeIndex=0;kit.setArm(0);showArms(pendingWeapon??0)}
  if(!introActive && !isDead && !wukongMenu.isOpen() && story.state==='idle'){
    const skyLabel=world.advanceDay(rawDt);
    if(moodPillEl.textContent!==skyLabel)moodPillEl.textContent=skyLabel;
  }
  world.update(dt, elapsed, playerPos, {
    isMoving,
    isSprinting,
    isGrounded,
    justLanded,
  });
  world.impacts.update(dt,(introActive||isDead||wukongMenu.isOpen())?null:playerPos,velXZ,(damage,x,z,distance)=>{
    pendingKnockX = x * 8;
    pendingKnockZ = z * 8;
    hasPendingKnock = true;
    triggerCombatBeat(1.2,true);
    const nx=playerPos.x+x*distance,nz=playerPos.z+z*distance;
    if(!collides(nx,nz)){playerPos.x=nx;playerPos.z=nz}
    velXZ.set(x*8,z*8);velY=3.8;isGrounded=false;
    updateAnimeHealthUI(playerHp-damage);
  });
  realVFX.update(dt, elapsed);

  // Determine active Hyper Jump Blender animation phase
  let hyperState = null;
  if (!introActive) {
    if (hyperCharging) {
      hyperState = isMoving ? 'run_charge' : 'charge';
    } else if (hyperAirborne) {
      hyperState = (hyperLaunchTimer > 0 || velY > 2.5) ? 'launch' : 'fall';
    } else if (hyperLandTimer > 0) {
      hyperState = 'land';
    }
  }

  // Update Bottom-Left Square Active Bionic Weapon HUD (custom SVG vector icons)
  const wSlot = document.getElementById('weapon-slot');
  const wLabel = document.getElementById('weapon-slot-label');
  if (wSlot && wLabel) {
    const selected = WEAPON_CYCLE[weaponModeIndex];
    const wMode = isRocketFlying || combat.rush
      ? 'rocket'
      : isGliding
        ? 'glider'
        : combat.blades
          ? 'blade'
          : selected === 'gun'
            ? 'gun'
            : 'hand';
    if (wSlot.dataset.mode !== wMode) {
      wSlot.dataset.mode = wMode;
      wLabel.textContent =
        wMode === 'blade' ? 'ENERGY BLADE' :
        wMode === 'gun' ? 'PLASMA GUN' :
        wMode === 'rocket' ? 'ROCKET BOOST' :
        wMode === 'glider' ? 'CYBER GLIDER' : 'BIONIC HAND';
    }
  }

  // Rapid Gatling Machine Gun fire while holding LMB in 'gun' mode (works on ground AND while jet/glider flying!)
  if(isPlaying&&!introActive&&!isDead&&!kit.mode&&!wukongMenu.isOpen())
    tips.update(dt,combat,yaw,isGrounded,isRocketFlying,isGliding,rocketFuel,weaponModeIndex===2);
  else tips.hide();
  ammo.update(dt,weaponModeIndex===2&&!introActive&&!isDead);
  const isFiringGun = Boolean(ammo.ready && isPlaying && !introActive && plasmaHeld && WEAPON_CYCLE[weaponModeIndex] === 'gun');
  if (mgCooldown > 0) mgCooldown -= dt;
  if (isFiringGun && mgCooldown <= 0) {
    fireMachineGun();
    mgCooldown = 0.088;
  }
  for (let i = mgBullets.length - 1; i >= 0; i--) {
    const b = mgBullets[i];
    b.age += dt;
    const start=_bulletStart.copy(b.mesh.position);
    b.mesh.position.addScaledVector(b.vel, dt);
    const struck=(combat.active && combat.bullet(start,b.mesh.position)) ||
      world.impacts.trace(start,b.mesh.position,9);
    const hitFloor = b.mesh.position.y <= getGroundHeight(b.mesh.position.x, b.mesh.position.z);
    if (struck || b.age >= b.life || hitFloor || collides(b.mesh.position.x, b.mesh.position.z, 0.15, b.mesh.position.y)) {
      if (struck || hitFloor || b.age < b.life) realVFX.emitImpactSparks(b.mesh.position, 8);
      if (hitFloor) world.particles.emitBurst(b.mesh.position, 4, 'landing');
      scene.remove(b.mesh);
      mgBullets.splice(i, 1);
    }
  }
  // Left-Hand Arcing Bionic Grenade physics + explosive detonation!
  for (let i = grenades.length - 1; i >= 0; i--) {
    const g = grenades[i];
    g.age += dt;
    if(g.wheel)combat.special.trail('grenade',g.mesh.position,g.mesh.position.clone().addScaledVector(g.vel,dt));
    g.mesh.position.addScaledVector(g.vel, dt);
    g.mesh.position.y-=10*dt*dt;
    g.vel.y -= 20.0 * dt;
    g.mesh.rotation.x += dt * 10;
    g.mesh.rotation.z += dt * 7;
    const gY = getGroundHeight(g.mesh.position.x, g.mesh.position.z);
    if (g.mesh.position.y <= gY + 0.16 || collides(g.mesh.position.x,g.mesh.position.z,.16,g.mesh.position.y)) {
      combat.grenade(g.mesh.position,g.wheel);
      if(g.wheel)combat.special.impact('grenade',g.mesh.position,2.15);
      world.impacts.damage(g.mesh.position,5,g.wheel?142:78);
      // Detonate with huge glowing explosion, smoke plume & crater!
      realVFX.emitExplosion(g.mesh.position, 1.35);
      world.particles.emitLandingSmoke(g.mesh.position, 1.35);
      world.particles.emitBurst(g.mesh.position, 28, 'portal');
      if (g.mesh.position.y <= gY+.16) spawnMeteorCrater(g.mesh.position);
      playLandingThump();
      // Distance-based blast camera shake falloff (strong inside 6m, zero beyond 32m!)
      sound('blast',.79,g.mesh.position);
      const blastDist = g.mesh.position.distanceTo(playerPos);
      const blastFalloff = THREE.MathUtils.clamp(1.0 - (blastDist - 6.0) / 26.0, 0.0, 1.0);
      if (blastFalloff > 0.05) {
        triggerCombatBeat(1.55 * blastFalloff, false);
        camLandDip = -0.24 * blastFalloff;
      }
      // Close-range grenade blast self-damage & ragdoll knockback (< 3.8m)
      if (blastDist < 3.8 && !isDead && !introActive) {
        const selfDmg = Math.max(12, Math.round((1 - blastDist / 3.8) * 55));
        const dx = playerPos.x - g.mesh.position.x;
        const dz = playerPos.z - g.mesh.position.z;
        const dLen = Math.hypot(dx, dz) || 1;
        pendingKnockX = (dx / dLen) * 6.8;
        pendingKnockZ = (dz / dLen) * 6.8;
        hasPendingKnock = true;
        updateAnimeHealthUI(playerHp - selfDmg);
      }
      scene.remove(g.mesh);
      grenades.splice(i, 1);
    } else if (g.age >= g.life) {
      world.particles.emitBurst(g.mesh.position, 22, 'portal');
      scene.remove(g.mesh);
      grenades.splice(i, 1);
    }
  }

  // Advance & smoothly fade out Meteor Dive impact craters after 10 seconds
  for (let i = meteorCraters.length - 1; i >= 0; i--) {
    const cr = meteorCraters[i];
    cr.age += dt;
    if (cr.age >= cr.life) {
      scene.remove(cr.grp);
      cr.decalMat.dispose();
      cr.bumpMat.dispose();
      meteorCraters.splice(i, 1);
    } else if (cr.age > 7.8) {
      const fade = THREE.MathUtils.clamp(1 - (cr.age - 7.8) / 2.2, 0, 1);
      cr.decalMat.opacity = 0.96 * fade;
      cr.bumpMat.opacity = fade;
      cr.grp.scale.set(1, 0.2 + 0.8 * fade, 1);
    }
  }

  // Update third-person anime character transform & speed-synced 8-directional locomotion
  // Trigger Spider-Man style ground parkour roll on BOTH high-speed landings AND ground dodges!
  const dodgeRoll = (combat.evade && isGrounded && !combat.dive) ? THREE.MathUtils.clamp(1 - combat.dodge, 0, 1) : 0;
  const rollProgress = landRollTimer > 0 ? THREE.MathUtils.clamp(1 - landRollTimer / LAND_ROLL_DUR, 0, 1) : dodgeRoll;
  character.root.position.copy(playerPos);
  if (rollProgress > 0 && velXZ.lengthSq() > 0.04) {
    // Lock facing straight along forward momentum vector during the roll (zero weird sideways spinning!)
    charFacing = Math.atan2(velXZ.x, velXZ.y);
  }
  const opponent = combat.focus(yaw);
  if (combat.pose && !isGliding && !isRocketFlying) {
    // Continue collecting a held Space charge through the end of a combo.
    // Eliminate unrealistic ice-skate sliding while holding W during grounded melee attacks!
    if (isGrounded) {
      velXZ.multiplyScalar(Math.exp(-dt * 14.0));
    }
    const aim = (combat.pose.tech || combat.pose.arm || combat.pose.cyclone) && !combat.pose.reach ?
      _tmpA.set(playerPos.x - Math.sin(yaw), playerPos.y, playerPos.z - Math.cos(yaw)) : combat.pose.aim;
    const target = Math.atan2(aim.x-playerPos.x,aim.z-playerPos.z);
    charFacing += shortestAngleDiff(charFacing,target)*(1-Math.exp(-dt*30));
  } else if (WEAPON_CYCLE[weaponModeIndex] === 'gun' && !isDead && !isGliding && !isRocketFlying && !introActive) {
    // ONLY when gun is equipped, face straight along the crosshair yaw!
    camera.getWorldDirection(_aimDir);
    const targetYaw = Math.atan2(_aimDir.x, _aimDir.z);
    charFacing += shortestAngleDiff(charFacing, targetYaw) * (1 - Math.exp(-dt * 16));
  }
  if(!isDead && opponent && !combat.pose && !isMoving && isGrounded && !rollProgress && WEAPON_CYCLE[weaponModeIndex]!=='gun') {
    const facing=Math.atan2(opponent.x-playerPos.x,opponent.z-playerPos.z);
    charFacing+=shortestAngleDiff(charFacing,facing)*(1-Math.exp(-dt*9));
  }
  character.root.rotation.y = charFacing;
  // True airplane-style pitch (dive/climb) & bank roll into turns (±38° in Rocket Flight, ±22° in Glider!)
  document.getElementById('flight-time').hidden = !isRocketFlying;
  const inAirFlight = (isGliding && !isGrounded) || isRocketFlying;
  const maxBankRad = isRocketFlying ? 0.66 : 0.38;
  const targetRollZ = inAirFlight ? glideBank * maxBankRad : 0;
  const targetPitchX = inAirFlight ? -glidePitch * 0.85 : 0;
  const jet=inAirFlight && combat.pose?.jet;
  const beat=jet?Math.min(1,combat.pose.age/combat.pose.length):0;
  const drive=Math.sin(Math.PI*beat);
  const bank=airDodge.time&&inAirFlight?airDodge.side*.74*Math.sin(Math.PI*airDodge.time/rollDuration):jet?jet.bank*drive:0;
  const lean=THREE.MathUtils.clamp(targetRollZ+bank*(reducedCamera.matches ? .35 : 1),-1.06,1.06);
  character.root.rotation.z=THREE.MathUtils.damp(character.root.rotation.z,lean,17,dt);
  character.root.rotation.x=THREE.MathUtils.damp(character.root.rotation.x,targetPitchX+(jet?jet.pitch*drive:0),14,dt);
  // Rotate around the chest instead of sweeping the torso around the feet.
  if(inAirFlight){
    const pivot=_tmpC.set(0,1.06,0).applyQuaternion(character.root.quaternion);
    character.root.position.sub(pivot);character.root.position.y+=1.06;
  }
  camera.getWorldDirection(_crosshairTarget);
  if(weaponModeIndex===2)getCrosshairWorldPoint(55,_crosshairTarget);
  else _crosshairTarget.multiplyScalar(32).add(camera.position);
  const crosshairWorldTarget = _crosshairTarget;
  if (backflipTimer > 0) backflipTimer = Math.max(0, backflipTimer - dt);
  if (dashTimer > 0) dashTimer = Math.max(0, dashTimer - dt);
  if (grenadeKickTimer > 0) grenadeKickTimer = Math.max(0, grenadeKickTimer - dt);
  const grenadeRecoil = grenadeKickTimer > 0 ? Math.sin((grenadeKickTimer / 0.28) * Math.PI * 0.5) : 0;
  const backflipProgress = backflipTimer > 0 ? THREE.MathUtils.clamp(1 - backflipTimer / 0.56, 0, 1) : 0;
  character.update(dt, elapsed, {
    isMoving,
    isSprinting,
    isGrounded,
    velY,
    localFwd,
    localRight,
    turnBank,
    moveSpeed: introActive ? (isMoving ? 1.85 : 0) : velXZ.length(),
    cinematicPose,
    cinematicBlend,
    hyperState: combat.pose ? null : hyperState,
    combatPose: combat.pose,
    blades: combat.blades,
    weaponMode: WEAPON_CYCLE[weaponModeIndex],
    isFiringGun,
    grenadeRecoil,
    crosshairAim: crosshairWorldTarget,
    cycloneActive: !!combat.pose?.cyclone,
    vaultKickActive: !!combat.pose?.tech?.vault,
    backflipProgress,
    dashProgress: dashTimer > 0 ? THREE.MathUtils.clamp(1 - dashTimer / 0.30, 0, 1) : 0,
    dashLocalFwd,
    dashLocalRight,
    battling: combat.active || combat.hands || combat.guarding,
    guarding: combat.guarding,
    dodge: combat.dodge,
    hurt: combat.hurt,
    diving: combat.dive,
    hyperCharge,
    isGliding,
    isRocketFlying,
    glideBank,
    rollProgress,
    isDead,
    deathTime: deathSimTime,
    ragdollFwd,
    ragdollSide,
  });
  if (!introActive) combat.resolveContact(character.contacts,dt,camera);
  if(combat.detached)character.hidePalm();
  const impact = combat.shake;
  const worm=combat.wormView;
  const seismic=worm?.blast||0;
  const watch=worm && !isDead && !kit.aimingNow && !manualLook && !plasmaHeld && !reducedCamera.matches;
  breachView=THREE.MathUtils.damp(breachView,watch?worm.breach:0,watch?7:12,rawDt);
  const lookDown=worm?.underground ? (isRocketFlying||isGliding?1.08:.76) : .61;
  breachPitch=THREE.MathUtils.damp(breachPitch,lookDown,6,rawDt);
  spiderVersePass.uniforms.uSeismic.value=seismic*(reducedCamera.matches?.23:1);
  if (impact > prevCombatShake + .04) triggerCombatBeat(impact/.125, impact>.12);
  prevCombatShake=impact;

  if (isPlaying && introActive) {
    // 6-Shot Cinematic Camera Director:
    if (introTimer < 1.1) {
      // Shot 1: Low hero angle looking UP at the overhead glitch portal ripping open in the sky!
      camera.position.set(3.4, 1.35, 36.2);
      camera.lookAt(0, 7.2, 42.0);
    } else if (introTimer < 1.95) {
      // Shot 2: Dynamic tracking shot following her sky-drop out of the portal down to the road!
      const dropT = THREE.MathUtils.clamp((introTimer - 1.1) / 0.85, 0, 1);
      camera.position.set(3.2 - dropT * 0.6, THREE.MathUtils.lerp(2.4, 1.05, dropT), 36.8 + dropT * 1.4);
      camera.lookAt(0, playerPos.y + 1.0, 42.0);
    } else if (introTimer < 3.7) {
      // Shot 3: Low-angle Superhero Landing Impact + Camera Shake + Slow Hero Orbit!
      const landT = THREE.MathUtils.clamp((introTimer - 1.95) / 1.75, 0, 1);
      const shake = landT < 0.25 ? (1 - landT / 0.25) * 0.18 : 0;
      const sx = (Math.sin(elapsed * 55) * shake);
      const sy = (Math.cos(elapsed * 63) * shake);
      const orbitAng = -0.55 + landT * 0.75;
      camera.position.set(
        Math.sin(orbitAng) * 3.1 + sx,
        0.72 + landT * 0.55 + sy,
        42.0 - Math.cos(orbitAng) * 3.1
      );
      camera.lookAt(0, 0.85 + landT * 0.45, 42.0);
    } else if (introTimer < 5.5) {
      // Shot 4: Close-Up Orbit of Hands & Dual High-Fidelity Bionic Arms!
      const armT = THREE.MathUtils.clamp((introTimer - 3.7) / 1.8, 0, 1);
      const ang = THREE.MathUtils.lerp(-0.85, 0.85, armT);
      camera.position.set(
        Math.sin(ang) * 1.65,
        1.15 + Math.sin(armT * Math.PI) * 0.18,
        42.0 - Math.cos(ang) * 1.65
      );
      camera.lookAt(0, 1.12, 42.0);
    } else if (introTimer < 9.7) {
      // Shot 5: Intimate Anime Face Close-Up while speaking her English arrival dialogue!
      const faceT = THREE.MathUtils.clamp((introTimer - 5.5) / 4.2, 0, 1);
      camera.position.set(
        THREE.MathUtils.lerp(0.38, -0.32, faceT),
        1.56,
        40.82 - faceT * 0.12
      );
      camera.lookAt(0, 1.54, 42.0);
    } else {
      // Shot 6: Smooth glide from close-up behind her shoulder into full playable third-person view!
      const glideT = THREE.MathUtils.smoothstep(introTimer, 9.7, 10.85);
      // Orbit outside the body and match the spring arm's position and gaze on the final frame.
      const angle = THREE.MathUtils.lerp(Math.atan2(-0.32, -1.30), 0, glideT);
      const radius = THREE.MathUtils.lerp(Math.hypot(0.32, 1.30), 3.35 * Math.cos(pitch), glideT);
      const shoulder = 0.42 * glideT;
      camera.position.set(shoulder + Math.sin(angle) * radius,
        THREE.MathUtils.lerp(1.56, 1.5 + 3.35 * Math.sin(pitch), glideT) + 0.36 * Math.sin(Math.PI * glideT),
        42 + Math.cos(angle) * radius);
      camera.lookAt(shoulder, 1.54 - 0.04 * glideT, 42);
    }
  } else if (thirdPerson) {
    // True AAA Spring-Arm Camera + Spider-Man Remastered Charge Focus, Tension Shake & Launch FOV Punch!
    const chargeW = hyperCharging ? hyperCharge : 0;
    const launchPunch = hyperLaunchTimer > 0 ? THREE.MathUtils.clamp(hyperLaunchTimer / 0.65, 0, 1) : 0;

    let targetDist = isMoving && isSprinting ? 3.55 : 3.35;
    let targetFov = isMoving && isSprinting ? 59 : 56;
    if (hyperCharging) {
      targetDist = THREE.MathUtils.lerp(3.35, 2.22, chargeW);
      targetFov = THREE.MathUtils.lerp(56, 45, chargeW);
    } else if (launchPunch > 0.05) {
      targetDist = THREE.MathUtils.lerp(3.45, 3.95, launchPunch);
      targetFov = THREE.MathUtils.lerp(58, 68, launchPunch);
    } else if (isRocketFlying) {
      targetDist = isSprinting && isMoving ? 4.65 : 3.85;
      targetFov = isSprinting && isMoving ? 79 : 64;
    } else if (isGliding) {
      const speedNorm = THREE.MathUtils.clamp((glideAirspeed - 12) / 14, 0, 1);
      targetDist = THREE.MathUtils.lerp(3.65, 4.15, speedNorm);
      targetFov = THREE.MathUtils.lerp(61, 70, speedNorm);
    }

    if(airDodge.time&&!reducedCamera.matches){
      const burst=Math.sin(Math.PI*airDodge.time/rollDuration);
      targetFov+=8*burst;targetDist+=.55*burst;
    }
    if (combat.rush)targetFov=73;
    if (combat.active && !hyperCharging && !isDead) {
      targetDist += combat.dive ? 2.4 : 1.06;
      targetFov = Math.max(61,targetFov) + (combat.evade ? 8 : 0);
    }
    if (isDead) {
      // GTA V Cinematic Slow-Motion Death Camera: slow pull-back & tightening cinema lens
      const deadCamT = THREE.MathUtils.smoothstep(deathWallTime, 0.0, 2.6);
      targetDist = THREE.MathUtils.lerp(3.45, 5.25, deadCamT);
      targetFov = THREE.MathUtils.lerp(56, 49, deadCamT);
    }
    // Direct the lens around the line of action. Leave input yaw and the
    // collision-tested spring arm in control of the return to gameplay.
    const fin=combat.pose;
    const showcase=fin?.finisher && (fin.descent||fin.jet||fin.tech) &&
      thirdPerson && !isDead && !kit.aimingNow && !reducedCamera.matches && (!manualLook || fin.descent);
    const ease=THREE.MathUtils.smoothstep;
    const phase=showcase?Math.min(1,fin.age/fin.length):0;
    const beatAt=showcase?fin.contact/fin.length:.6;
    const liftOff=ease(phase,.1,.41)*(1-ease(phase,.44,beatAt+.04));
    const impact=ease(phase,beatAt-.14,beatAt)*(1-ease(phase,beatAt+.015,beatAt+.19));
    const sweep=ease(phase,.19,.76);
    // Keep the fighter in frame during a long approach before turning side-on.
    const approach=showcase && fin.descent?Math.hypot(fin.aim.x-playerPos.x,fin.aim.z-playerPos.z):0;
    const swing=showcase?(1-.84*ease(approach,2.4,8))*ease(phase,0,.24)*(1-ease(phase,beatAt+.065,1)):0;
    fightView=THREE.MathUtils.damp(fightView,swing,showcase?25:16,rawDt);
    if(showcase){
      if(fin.cameraArc===undefined){
        const dx=playerPos.x-fin.aim.x,dz=playerPos.z-fin.aim.z;
        const angle=Math.atan2(dx,dz)-yaw;
        const side=fin.cutSide||Math.sign(fin.jet?.bank||1);
        const arc=fin.jet?side*.69:angle+side*1.19;
        fin.cameraArc=Math.atan2(Math.sin(arc),Math.cos(arc));
      }
      const sign=Math.sign(fin.cameraArc)||1;
      const spinning=fin.tech?.spinFinish;
      finOrbit=fin.cameraArc*(spinning?.49+.85*sweep:.72+.4*sweep);
      finRoll=sign*(.068*liftOff-.046*impact);
      finElevation=fin.jet?.14*liftOff:spinning?.24*liftOff-.12*impact:-.19*liftOff+.23*impact;
      finLift=fin.descent?fin.tech.hop*.55*liftOff-.22*impact:0;
    }
    targetDist+=fightView*(fin?.jet?1.25-.54*impact:.48*liftOff-.31*impact+.32*Math.max(0,approach-2));
    const sweepView=breachView*(worm?.sweepView||0);
    targetDist+=breachView*16+sweepView*26;
    targetFov+=breachView*12+seismic*(reducedCamera.matches?0:7);
    targetFov-=fightView*(3+impact*6);
    targetFov -= combatBeatFov;
    if(kit.aimingNow && !isDead){targetFov=36;targetDist=2.38;}
    currentCamDist = THREE.MathUtils.lerp(currentCamDist, targetDist, Math.min(1, rawDt * (isDead ? 2.8 : hyperCharging ? 7 : 10)));
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, Math.min(1, rawDt * (launchPunch > 0 || combatBeatFov > 0 ? 18 : 8)));
      camera.updateProjectionMatrix();
    }

    const deadPitchBias = isDead ? THREE.MathUtils.lerp(0, 0.24, THREE.MathUtils.smoothstep(deathWallTime, 0, 1.8)) : 0;
    const clampedPitch = THREE.MathUtils.clamp(THREE.MathUtils.lerp(pitch,breachPitch,breachView) + deadPitchBias + finElevation*fightView, -1.25, 1.15);
    camRight.set(Math.cos(yaw), 0, -Math.sin(yaw));

    const focusOffsetY = -0.26 * chargeW;
    const deadTargetDrop = isDead ? THREE.MathUtils.lerp(1.48, 0.56, THREE.MathUtils.smoothstep(deathWallTime, 0.0, 1.1)) : 1.48;
    // Lift the orbit pivot above market awnings before the worm surfaces.
    const lift=breachView*2.5+sweepView*8+finLift*fightView;
    const targetY = THREE.MathUtils.lerp(smoothTarget.y, playerPos.y + deadTargetDrop + camLandDip + focusOffsetY + lift, Math.min(1, (isDead ? rawDt * 6 : dt * 18)));
    smoothTarget
      .set(playerPos.x, targetY, playerPos.z)
      .addScaledVector(camRight, .42 * (1-fightView) * (1 - chargeW * .45) * (isDead ? 0.35 : 1));
    if(fightView>.001 && fin?.reach && !fin.jet){
      const enemy=fin.aim;
      smoothTarget.x+=(enemy.x-playerPos.x)*fightView*.32;
      smoothTarget.z+=(enemy.z-playerPos.z)*fightView*.32;
    }
    if(breachView>.001 && worm && !worm.underground){
      const head=worm.body.position;
      smoothTarget.x+=THREE.MathUtils.clamp(head.x-playerPos.x,-24,24)*sweepView*.38;
      smoothTarget.z+=THREE.MathUtils.clamp(head.z-playerPos.z,-24,24)*sweepView*.38;
    }
    const orbit = yaw + fightView*finOrbit;
    const dirX = Math.sin(orbit) * Math.cos(clampedPitch);
    const dirY = Math.sin(clampedPitch);
    const dirZ = Math.cos(orbit) * Math.cos(clampedPitch);
    camRayDir.set(dirX, dirY, dirZ).normalize();

    // 1. Check spring arm against road/terrain floor & building colliders
    let hitDist = currentCamDist;
    gatherNearby(world.walkablePlatforms,camPlatforms,hitDist+.01);
    gatherNearby(world.colliders,camSolids,hitDist+.3);
    const minClearance = 0.24;
    for (let d = 0.65; d <= currentCamDist; d += 0.14) {
      const tx = smoothTarget.x + camRayDir.x * d;
      const ty = smoothTarget.y + camRayDir.y * d;
      const tz = smoothTarget.z + camRayDir.z * d;
      if (ty <= getGroundHeight(tx, tz, ty,camPlatforms) + minClearance || collides(tx, tz, 0.28, ty,camSolids)) {
        hitDist = Math.max(0.68, d - 0.16);
        break;
      }
    }

    // 2. Raycast only against cached world meshes whose bounding sphere is within spring-arm reach
    gatherCameraMeshes(smoothTarget,hitDist+.5);
    if (nearbyCamMeshes.length > 0) {
      camRaycaster.set(smoothTarget, camRayDir);
      camRaycaster.near = 0.35;
      camRaycaster.far = hitDist;
      const hits = camRaycaster.intersectObjects(nearbyCamMeshes, false);
      if (hits.length > 0 && hits[0].distance < hitDist) {
        hitDist = Math.max(0.68, hits[0].distance - 0.22);
      }
    }

    // A short spring arm puts the lens inside the rising jaws. Crane over
    // stalls and rubble instead, keeping the same horizontal viewing direction.
    if(breachView>.05 && hitDist<currentCamDist){
      const clearance=THREE.MathUtils.smoothstep(breachView,.05,.86);
      const crane=clearance*THREE.MathUtils.smoothstep(currentCamDist-hitDist,0,8);
      const angle=THREE.MathUtils.lerp(clampedPitch,1.10,crane);
      camRayDir.set(Math.sin(orbit)*Math.cos(angle),Math.sin(angle),Math.cos(orbit)*Math.cos(angle));
      hitDist=THREE.MathUtils.lerp(hitDist,currentCamDist,clearance);
    }
    // Snap inward quickly on collision so it never clips, ease smoothly back out when clear
    const springSpeed = hitDist < smoothSpringDist ? 24 : 8;
    smoothSpringDist = THREE.MathUtils.lerp(smoothSpringDist, hitDist, Math.min(1, dt * springSpeed));

  // Multi-octave procedural trauma noise shake (squared falloff + 3 non-harmonic frequencies + subtle roll!)
  const shakeAmp = Math.min(1.0, combatExtraShake +
      (hyperCharging ? (chargeW * chargeW * 0.08) : 0) +
      (launchPunch > 0.55 ? (launchPunch - 0.55) * 0.22 : 0));
  const trauma = shakeAmp * shakeAmp * 1.45;
  const st = performance.now() * 0.001;
  const nX = Math.sin(st * 47.3) * 0.52 + Math.sin(st * 113.7 + 1.3) * 0.31 + Math.sin(st * 211.1 + 4.1) * 0.17;
  const nY = Math.cos(st * 53.9 + 0.7) * 0.50 + Math.cos(st * 127.3 + 2.5) * 0.32 + Math.sin(st * 197.7 + 3.2) * 0.18;
  const nZ = Math.sin(st * 61.1 + 2.1) * 0.55 + Math.cos(st * 149.3 + 0.4) * 0.45;
  const shakeX = trauma * nX;
  const shakeY = trauma * nY * 0.90;
  const shakeZ = trauma * nZ * 0.65;

  const finalX = smoothTarget.x + camRayDir.x * smoothSpringDist + shakeX;
  const finalY = smoothTarget.y + camRayDir.y * smoothSpringDist + shakeY;
  const finalZ = smoothTarget.z + camRayDir.z * smoothSpringDist + shakeZ;
  const floorY = getGroundHeight(finalX, finalZ, finalY) + minClearance;

  camera.position.set(finalX, Math.max(floorY, finalY), finalZ);
  camera.lookAt(smoothTarget);
  camera.rotation.z+=finRoll*fightView;
  if (trauma > 0.001) {
    camera.rotation.z += trauma * nZ * 0.12; // Punchy organic blast roll tilt!
  }
  if (isDead) {
    // GTA V subtle slow-motion Dutch camera roll tilt as the ragdoll settles
    const dutch = Math.sin(Math.min(1, deathWallTime * 0.65) * Math.PI * 0.5) * 0.125 * (ragdollSide >= 0 ? 1 : -1);
    camera.rotation.z += dutch;
  }
  } else {
    camera.position.set(playerPos.x, playerPos.y + 1.72, playerPos.z);
    camera.rotation.set(-pitch, yaw, 0, 'YXZ');
  }

  // A short vertical impulse over a slower lateral rumble, independent of damage.
  const tremor=combat.tremor;
  if(tremor>.005 && !reducedCamera.matches && !introActive){
    camera.position.y+=tremor*(.4*Math.sin(elapsed*42)+.16*Math.sin(elapsed*73));
    camera.rotateX(tremor*.058*Math.sin(elapsed*31));
    camera.rotateY(tremor*.031*Math.cos(elapsed*43));
    camera.rotateZ(tremor*.039*Math.cos(elapsed*19));
  }

  const floor = getGroundHeight(playerPos.x, playerPos.z);
  shadow.position.set(playerPos.x, floor + 0.018, playerPos.z);
  shadow.visible = character.root.visible;
  shadow.material.uniforms.opacity.value = 0.54 * (1 - THREE.MathUtils.smoothstep(playerPos.y - floor, 0, 4));
  // High-speed jet-simulator radial edge lens blur during Rocket Flight, Gliding & Dash!
  const curHorizSpd = velXZ.length();
  const targetBlur = isRocketFlying
    ? .31 * THREE.MathUtils.smoothstep(curHorizSpd, 5, 31)
    : isGliding
      ? THREE.MathUtils.clamp((curHorizSpd - 8.0) / 10.0, 0, 0.78)
      : (dashTimer > 0 ? 0.52 : 0.0);
  spiderVersePass.uniforms.uSpeedBlur.value = THREE.MathUtils.lerp(
    spiderVersePass.uniforms.uSpeedBlur.value,
    isDead ? 0 : Math.max(targetBlur,reducedCamera.matches?0:seismic),
    Math.min(1, rawDt * 8.0)
  );
  spiderVersePass.uniforms.uDeadAmount.value = isDead
    ? THREE.MathUtils.smoothstep(deathWallTime, 0.0, 0.85)
    : THREE.MathUtils.lerp(spiderVersePass.uniforms.uDeadAmount.value, 0, Math.min(1, rawDt * 10));
  spiderVersePass.uniforms.uDeadFlash.value = isDead
    ? Math.max(0, 1.0 - deathWallTime / 0.38)
    : 0;

  const nowMs=performance.now();
  if(!introActive && !isDead && !kit.mode && !document.hidden && !wukongMenu.isOpen()){
    if(mission.update(missionStamp?(nowMs-missionStamp)/1000:0,playerPos,camera))startChapter();
    else{
      const next=story.update(frameDt,isGrounded);
      if(next)startStoryScene(next);
    }
  }
  if(!introActive&&!isDead)tea.ambient(simulationTime);
  missionStamp=nowMs;
  lodManager.update(dt, elapsed, playerPos);
  combat.special.render(camera,composer);
}

const chapter=createChapter(scene,world,character,camera,hud,speakEnglishDialogue,playLandingThump);
function chime(index){
  const ctx=getSharedAudioCtx();
  if(!ctx)return;
  for(const harmonic of [1,2.76,4.12]){
    const oscillator=ctx.createOscillator(),volume=ctx.createGain(),at=ctx.currentTime;
    oscillator.frequency.value=[465,628,873][index]*harmonic;
    volume.gain.setValueAtTime(.076/harmonic,at);
    volume.gain.exponentialRampToValueAtTime(.0001,at+1.4);
    oscillator.connect(volume);volume.connect(ctx.destination);
    oscillator.start(at);oscillator.stop(at+1.42);
  }
}
const story=createStory({chapter,scene,camera,world,character,player:playerPos,combat,mission,hud,speak:speakEnglishDialogue,chime,thump:playLandingThump});

const tea=chaiQuest({scene,composer,world,chaiLevel,
  playLine:(i,text,speaker,after)=>chaiVoice(i,getSharedAudioCtx(),after),
  stopLine:stopVoice,player:playerPos,hero:character.root,character,camera,hud,chime,reset:resetControls,lock:tryPointerLock});
function stageHero(x,facing,z=240){
  airDodge.time=0;
  ammo.update(0,false);
  resetControls();
  combat.end();
  introActive=true;
  isRocketFlying=isGliding=hyperAirborne=hyperCharging=glideArmed=false;
  hyperLaunchTimer=hyperLandTimer=landRollTimer=velY=dashTimer=backflipTimer=hyperCharge=turnBank=0;
  isGrounded=true;
  velXZ.set(0,0);
  playerPos.set(x,.22,z);
  character.root.position.copy(playerPos);
  character.root.rotation.set(0,facing,0);
  character.root.visible=true;
  spiderVersePass.uniforms.uSpeedBlur.value=0;
}
function startChapter(){
  stageHero(277,Math.PI/2);
  chapter.start();
}
function startStoryScene(cut){
  stageHero(80,-Math.PI/2,22);
  story.start(cut,1-playerHp/Math.max(1,playerMaxHp));
}
function finishStoryScene(){
  if(story.cut==='hunt'){
    rocketFuel=1;updateChargeUI(rocketFuel);
  }
  story.finish();
  if(story.state==='peace')tea.endList();
  resumeStory(true);
}
function finishChapter(){
  story.begin(chapter.end());
  resumeStory(false);
}
function resumeStory(marketReturn){
  introActive=false;
  resetControls();
  if(marketReturn)playerPos.set(80,.22,22);
  else playerPos.set(277,.22,240);
  yaw=Math.PI/2;pitch=.14;charFacing=yaw+Math.PI;
  smoothTarget.copy(playerPos).y+=1.5;
  camera.fov=56;camera.updateProjectionMatrix();
  character.root.visible=thirdPerson;
  missionStamp=performance.now();
}

// Use the real render pipeline so shadows, post passes, particle materials
// and GPU buffers are ready before the shots that need them. No simulation,
// audio or story events run here. Draw one offscreen view per loading frame.
const arrivalViews=[
  [3.4,1.35,36.2,0,7.2,42],
  [-1.62,.72,39.36,0,.85,42],
  [1.2,1.2,40.9,0,1.12,42],
  [-2.4,1.85,42,0,1.5,42],
  [.42,1.97,45.32,.42,1.5,42]
];
function prepareArrival(index){
  const root=character.root,home=root.parent,position=root.position.clone();
  const oldEye=camera.position.clone(),oldLook=camera.quaternion.clone();
  const screen=composer.renderToScreen,visible=root.visible;
  const [x,y,z,tx,ty,tz]=arrivalViews[index];
  try{
    camera.position.set(x,y,z);
    camera.lookAt(tx,ty,tz);
    scene.add(root);
    root.visible=index!==0;
    root.position.set(0,.02,42);
    storyPortal.setState(.8,index<2?1:0);
    lodManager.update(1,0,playerPos);
    composer.renderToScreen=false;
    if(index===1)world.particles.previewLanding(()=>composer.render(0));
    else composer.render(0);
    if(index===arrivalViews.length-1){
      // Build lazy triangle partitions for the first playable camera pose.
      const target=new THREE.Vector3(tx,ty,tz);
      gatherCameraMeshes(target,5);
      camRaycaster.set(target,camRayDir.subVectors(camera.position,target).normalize());
      camRaycaster.near=.35;camRaycaster.far=4.5;
      camRaycaster.intersectObjects(nearbyCamMeshes,false);
    }
  }finally{
    composer.renderToScreen=screen;
    storyPortal.setState(0,0);
    camera.position.copy(oldEye);camera.quaternion.copy(oldLook);
    camera.updateMatrixWorld();
    home.add(root);root.visible=visible;root.position.copy(position);
  }
  return (index+1)/arrivalViews.length;
}
timeGate=createTimeGate(renderer,character,scene,reducedCamera.matches,prepareArrival);
renderer.setAnimationLoop(animate);
