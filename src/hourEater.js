import * as T from 'three';
import { isTajSanctuary } from './impacts.js';

import {sound} from './soundscape.js';
const V = T.Vector3;
const mouthAccuracy=.60;
// Pick a fair lane once per attack so skilled dodging always beats the worm!
function aimLane(){
  return Math.random()<mouthAccuracy ? 0 : (Math.random()<.5?-1:1);
}

function safeArenaPoint(v, world, minY = 2.8) {
  if (v.x > 234 && Math.abs(v.z - 240) < 92) v.x = 234;
  v.x = T.MathUtils.clamp(v.x, -255, 234);
  v.z = T.MathUtils.clamp(v.z, -52, 488);
  const gy = world.getTerrainHeight ? world.getTerrainHeight(v.x, v.z) : 0;
  if (v.y < gy + minY) v.y = gy + minY;
  return v;
}

// Chain nearby roofs into one continuous charge without doubling back or
// destroying a distant district when the player fights in an open field.
function planRampage(origin,from,world){
  const candidates=world.impacts.entranceTargets([origin],36)
    .filter(e=>e.dist<106 && e.pos.x<=234 && e.pos.x>=-255 && e.pos.z>=-52 && e.pos.z<=488);
  const dir=origin.clone().sub(from).setY(0);
  if(dir.lengthSq()<.01)dir.set(origin.x>0?-1:1,0,0);
  dir.normalize();
  const targets=[],path=[];
  let last=origin;
  while(targets.length<7){
    let best=null,cost=Infinity;
    for(const entry of candidates){
      if(targets.includes(entry))continue;
      const delta=entry.pos.clone().sub(last).setY(0),dist=delta.length();
      const dot=delta.normalize().dot(dir);
      if(dist<(targets.length?7:15) || dist>(targets.length?45:68) || (targets.length && dot<-.08))continue;
      const score=dist+(1-dot)*15;
      if(score<cost){cost=score;best=entry}
    }
    if(!best)break;
    dir.subVectors(best.pos,last).setY(0).normalize();
    if(!targets.length)path.push(origin.clone().addScaledVector(dir,9).setY(3.5));
    last=best.pos;targets.push(best);path.push(last.clone().setY(Math.max(3.6,last.y-1)));
  }
  if(!targets.length){
    if(Math.abs(origin.x+dir.x*35)>230 || origin.z+dir.z*35>480 || origin.z+dir.z*35<-47)
      dir.set(-origin.x,0,218-origin.z).normalize();
    path.push(origin.clone().addScaledVector(dir,10).setY(3.5));
  }
  path.push(last.clone().addScaledVector(dir,targets.length?12:34).setY(8));
  for(const pt of path)safeArenaPoint(pt,world,3.5);
  const curve=new T.CatmullRomCurve3(path);
  return {path,curve,length:Math.max(1,curve.getLength()),targets};
}

/**
 * High-Intensity Multi-Phase Boss AI & 6 Multi-Hit Monster Combo Attacks for The Hour Eater:
 *  0: TRIPLE FANG-SNAP RUSH (Left-hook bite -> Right-hook whip-bite -> Corkscrew Devour Lunge + Ground Sprawl)
 *  1: SUBTERRANEAN BURROW AMBUSH (Underground tracking -> Geyser Maw Eruption -> Colossal Body Slam + Shockwave Ring)
 *  2: 360° CONSTRICTOR COIL SWEEP (Tightening body-whip cyclone around player -> Viper Center Snap)
 *  3: TWIN PLASMA FANG BARRAGE + CORKSCREW DIVE (2 aimed 3D plasma fans -> diagonal dive-bite)
 *  4: ABYSSAL CATACLYSM 4-HIT FRENZY (Phase 2/3 Enrage: Twin Blitz Bites -> Skyward Meteor Rain -> Cataclysm Slam)
 *  5: ECLIPSE CROSSFIRE (Flanking volleys -> locked diving bite)
 */
export function hourEater(scene, world, hud, origin, thump) {
  const body = new T.Group();
  const effects = new T.Group();
  body.userData.noCull = effects.userData.noCull = true;
  body.name = 'Hour Eater • maw';
  const safeOrigin = safeArenaPoint(origin.clone(), world, 14);
  body.position.copy(safeOrigin);
  scene.add(body, effects);

  const maxHealth=2100;
  const d = {
    body,
    bar: new T.Object3D(),
    hp: maxHealth,
    max: maxHealth,
    tremor: 0,
    breach:0,
    blast:0,
    underground:false,
    monster: true,
    elite: true,
    flash: 0,
    stun: 0,
    pull: 0,
    fire: 0,
    slot: 0,
    phase: 0,
    tell: 'The Hour Eater',
  };

  const panel = document.createElement('div');
  panel.style.cssText =
    'position:absolute;top:11%;left:25%;width:50%;text-align:center;color:#fff3cb;font:700 14px Georgia;letter-spacing:2px;text-shadow:0 2px 3px black;pointer-events:none';
  panel.innerHTML =
    'THE HOUR EATER<div style="margin:5px;border:1px solid #d5b680;background:#1b0e21;padding:2px"><div style="height:7px;background:linear-gradient(90deg,#8a1338,#ff714b);transition:width .12s"></div></div><div style="height:3px;background:#ffdc72;transition:width .12s"></div>';
  panel.id='hour-eater';
  hud.append(panel);
  const prompt = document.createElement('small');
  prompt.style.cssText = 'display:block;font:600 12px system-ui;letter-spacing:1px;margin-top:7px';
  panel.append(prompt);

  const warningMat = new T.MeshBasicMaterial({
    color: new T.Color(4, 0.24, 0.08),
    transparent: true,
    opacity: 0.84,
    depthWrite: false,
  });
  const shockMat = new T.MeshBasicMaterial({
    color: new T.Color(4.5, 1.35, 0.18),
    transparent: true,
    opacity: 0.78,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });

  const ring = new T.Mesh(new T.TorusGeometry(1, 0.032, 8, 72), warningMat);
  const shockRing = new T.Mesh(new T.TorusGeometry(1, 0.065, 10, 80), shockMat);
  shockRing.rotation.x = Math.PI / 2;
  shockRing.visible = false;

  const shell = new T.Mesh(
    new T.IcosahedronGeometry(5.62, 1),
    new T.MeshBasicMaterial({
      wireframe: true,
      transparent: true,
      opacity: 0.22,
      color: 0xffae4a,
      depthWrite: false,
    })
  );
  effects.add(ring, shockRing, shell);

  const balls = Array.from({ length: 18 }, () => {
    const m = new T.Mesh(new T.IcosahedronGeometry(0.74, 1), warningMat);
    m.visible = false;
    effects.add(m);
    return { m, v: new V(), life: 0, gravity: 0 };
  });

  // Predict the intercept until the tell locks. Keep the final approach dodgeable.
  const velocity=new V(),lastHero=new V(),oldHead=new V(),delta=new V();
  const sweep=new T.Line3(),zero=new V(),closest=new V(),oldBolt=new V();
  let tracking=false,invuln=0;
  function crosses(from,to,hero,radius){
    sweep.start.subVectors(from,lastHero);
    sweep.end.subVectors(to,hero);
    if(sweep.start.distanceToSquared(sweep.end)<1e-8)return sweep.end.lengthSq()<radius*radius;
    return sweep.closestPointToPoint(zero,true,closest).lengthSq()<radius*radius;
  }
  let age = 0;
  let round = 0;
  let phase = 1;
  let poise = 0;
  let flash = 0;
  let open = false;
  let stagger = 0,rest=0;
  function recover(){
    rest=5;
    open=true;
    ring.visible=false;
    for(const b of balls)b.m.visible=false;
    wave.active=shockRing.visible=false;
  }
  let stageHit = -1;
  let waveFired = 0;
  let roaredRound = -1;
  let flinchTimer = 0;
  const flinchVec = new V();

  // Expanding ground shockwave state
  const wave = { active: false, center: new V(), r: 0, maxR: 25, speed: 24, hitPlayer: false };

  const start = safeOrigin.clone();
  const lock = new V();
  const anchor = new V();
  const sideVec = new V();
  const fwdVec = new V();
  const p = body.position;
  const _up = new V(0, 1, 0);
  let t = 18;
  const quiet = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const comboSchedules = [
    [1, 0, 5, 1, 3, 2],
    [1, 5, 3, 2, 1, 4, 0],
    [4, 1, 0, 5, 1, 2, 3],
  ];

  const pose={gape:0,charge:0,roll:0,face:null};
  // Wind up the jaw ahead of contact and snap it closed at each bite.
  const teeth=[[1.08,1.86,2.91],[.8,2.67,3.66],[3.32],[2.77],[.81,1.52,3.54],[3.67]];
  const spits=[[],[],[],[.85,1.38],[2.41],[1.1,2.32]];
  function animateAttack(combo,hero){
    const ramp=(at,duration)=>T.MathUtils.smoothstep(age,at-duration,at)*(1-T.MathUtils.smoothstep(age,at,at+.14));
    pose.gape=.1;pose.charge=0;pose.roll=0;pose.face=null;
    if(open)return;
    for(const at of teeth[combo])pose.gape=Math.max(pose.gape,ramp(at-.1,.46));
    for(const at of spits[combo])pose.charge=Math.max(pose.charge,ramp(at,.41));
    pose.gape=Math.max(pose.gape,pose.charge);
    if(combo===0)pose.roll=.51*Math.sin(age*4);
    if(combo===2)pose.roll=-.67*Math.sin(age*.9);
    if(combo===3 && age>=1.75)pose.roll=2*Math.PI*T.MathUtils.smoothstep(age,1.75,2.95);
    if(combo===5)pose.roll=.65*Math.sin(age*2.25);
    if(combo===3 && age<1.75 || combo===5 && age<2.8 || combo===0 && age<.65)pose.face=hero;
  }

  // Scale both health and stagger damage so rapid hits cannot keep the maw
  // exposed for most of the fight. Other enemies use their own damage rules.
  const incomingDamageScale = .6;
  d.receive = (damage, segIndex = 0, source = null, surge = false) => {
    const resisted = source === 'bullet' || source === 'grenade' || source === 'jetBlade';
    const resistance = resisted ? 1 / 5 : 1;
    damage *= incomingDamageScale;
    flash = 0.19;
    flinchTimer = 0.22;
    flinchVec.set((Math.random() - 0.5) * 1.4, 0.9, (Math.random() - 0.5) * 1.4);
    const isRidingWeakSpot = segIndex > 0 && segIndex <= 6;
    if (!open && !tunneling) poise += damage * resistance * (isRidingWeakSpot ? 1.45 : 1.12);
    if (poise >= 145 && !tunneling && !open) {
      poise = 0;
      stagger = 3.6;
      open = true;
      sound('worm', 1.15, p, 1.5);
      thump();
    }
    const mult = open ? 2.15 : isRidingWeakSpot ? 1.25 : segIndex > 6 ? 0.68 : 0.60;
    // Apply armour last so a minimum-one clamp cannot inflate rapid fire.
    const base = Math.max(1, Math.round(damage * mult));
    const dealt = surge ? Math.round(base * 1.45) : base;
    return resisted ? dealt / 5 : dealt;
  };

  function dealDamage(stageId, value, evade, guard, hurt) {
    if(stageHit===stageId)return;
    stageHit=stageId;
    if(evade||invuln>0)return;
    invuln=.39;
    hurt(guard ? Math.ceil(value * 0.28) : value);
    thump();
  }

  function spawnShockwave(at, maxR = 24, speed = 22) {
    const gy = world.getTerrainHeight ? world.getTerrainHeight(at.x, at.z) : 0;
    sound('rumble',.65,at,.5,1.2);
    wave.active = true;
    wave.center.set(at.x, gy + 0.32, at.z);
    wave.r = 2.2;
    wave.maxR = maxR;
    wave.speed = speed;
    wave.hitPlayer = false;
    shockRing.visible = true;
    shockRing.position.copy(wave.center);
    shockRing.scale.setScalar(wave.r);
    if (!isTajSanctuary(at.x, at.z, 8)) {
      world.impacts.damage(at, 8, 175);
    }
    world.particles.emitBurst(wave.center, 28, 'landing');
    quake(at,.44);
    thump();
  }

  function firePlasmaFan(originPos, targetPos, count, speed, spread = 0.18, arcGravity = 0) {
    sound('breath',.64,originPos,.32);
    const fairSpeed = Math.min(24, speed * 0.78);
    const rel=targetPos.clone().sub(originPos);
    const approach=rel.dot(velocity),k=fairSpeed*fairSpeed-velocity.lengthSq();
    const rawLead=k>1?(approach+Math.sqrt(Math.max(0,approach*approach+k*rel.lengthSq())))/k:rel.length()/fairSpeed;
    // Cap velocity prediction strictly so dodging/strafing reliably breaks projectile lock!
    const lead=Math.min(0.32,Math.max(0,rawLead*0.42));
    const dir=rel.addScaledVector(velocity,lead);
    if (dir.lengthSq() < 0.01) dir.set(0, -0.2, 1);
    dir.normalize();
    // Put even the inner edge of a missed fan well beside the predicted path.
    const lane=aimLane();
    const axis=_up.clone().addScaledVector(dir,-dir.y);
    if(axis.lengthSq()<.0001)axis.set(1,0,0);
    axis.normalize();
    const fanEdge=(count-1)*spread*.5;
    const aimOffset=lane*(fanEdge+.28);
    let spawned = 0;
    for (let i = 0; i < balls.length && spawned < count; i++) {
      const b = balls[i];
      if (b.m.visible) continue;
      const offset = aimOffset+(spawned - (count - 1) * 0.5) * spread;
      b.m.visible = true;
      b.life = 4.2;
      b.gravity = arcGravity;
      b.m.position.copy(originPos);
      b.v.copy(dir).applyAxisAngle(axis, offset).multiplyScalar(fairSpeed);
      b.m.position.addScaledVector(dir,Math.min(8,originPos.distanceTo(targetPos)*.4));
      b.m.scale.set(.74,.74,1.55);
      if (arcGravity > 0) b.v.y += 6.2 + Math.abs(offset) * 3.8;
      spawned++;
    }
  }

  const biteOffset=new V();
  let biteStage=-1;
  let tunneling=false,run=null,trailAt=0;
  const surface=new V(),flightDir=new V(),liftOff=new V();
  function quake(at,strength){
    const distance=at.distanceTo(lastHero);
    const impulse=strength/(1+(distance/80)**2);
    if(strength>.3)d.blast=Math.max(d.blast,impulse);
    if(!quiet)d.tremor=Math.max(d.tremor,impulse);
  }
  function rise(dt){
    ring.visible=false;
    const floor=world.getTerrainHeight(p.x,p.z);
    p.y=T.MathUtils.damp(p.y,Math.max(floor+13,p.y-3),1.8,dt);
  }
  function resetCombo() {
    run=null;tunneling=false;trailAt=0;
    biteStage=-1;
    age = 0;
    stageHit = -1;
    ring.visible=false;
    waveFired = 0;
    start.copy(p);
  }

  d.worm = (dt, hero, evade, guard, hurt) => {
    t += dt;
    d.tremor*=Math.exp(-dt*3.3);
    d.blast*=Math.exp(-dt*5.4);
    d.breach=0;
    d.sweepView=0;
    d.underground=false;
    flash -= dt;
    invuln-=dt;
    if(!tracking){lastHero.copy(hero);tracking=true}
    oldHead.copy(p);
    if(dt>0)velocity.lerp(delta.subVectors(hero,lastHero).divideScalar(dt).clampLength(0,24),1-Math.exp(-dt*11));

    const nextPhase = d.hp < d.max * 0.34 ? 3 : d.hp < d.max * 0.68 ? 2 : 1;
    if (nextPhase !== phase && !rest && stagger<=0 && age===0) {
      phase = nextPhase;
      round = 0;
      resetCombo();
      thump();
    }

    const sched = comboSchedules[phase - 1];
    const combo = sched[round % sched.length];
    if(!rest && roaredRound!==round && stagger<=0){roaredRound=round;sound('worm',1.05,null,4.0);}
    const speedMult = 1 + (phase - 1) * 0.11;
    const predict=(seconds,bite=0)=>{
      // Fair velocity lead capped to 0.30s so player can weave & counter-attack!
      lock.copy(hero).addScaledVector(velocity,Math.min(0.30,seconds*0.52)/speedMult);
      if(!bite)return lock;
      if(biteStage!==bite){
        biteStage=bite;
        biteOffset.set(hero.z-p.z,0,p.x-hero.x);
        if(biteOffset.lengthSq()<.01)biteOffset.set(1,0,0);
        biteOffset.normalize().multiplyScalar(aimLane()*14.5);
      }
      return lock.add(biteOffset);
    };

    // Only a poise break grounds the worm. Normal recovery is a slow,
    // non-attacking bank with an exposed maw and a rideable spine.
    if(rest>0){
      if(rest===5){
        liftOff.copy(p);
        flightDir.set(hero.z-p.z,0,p.x-hero.x);
        if(flightDir.lengthSq()<.01)flightDir.set(1,0,0);
        flightDir.normalize();
        if(p.x*flightDir.x+(p.z-220)*flightDir.z>0)flightDir.negate();
      }
      rest=Math.max(0,rest-dt);
      open=true;
      const u=T.MathUtils.smoothstep(5-rest,0,5);
      const altitude=Math.max(world.getTerrainHeight(p.x,p.z)+16,Math.min(hero.y+5,42));
      p.copy(liftOff).addScaledVector(flightDir,30*u);
      p.x-=flightDir.z*Math.sin(u*Math.PI)*7;
      p.z+=flightDir.x*Math.sin(u*Math.PI)*7;
      p.y=T.MathUtils.lerp(liftOff.y,altitude,T.MathUtils.smoothstep(5-rest,0,2))+Math.sin(u*Math.PI)*4;
      safeArenaPoint(p,world,3);
      if(!rest){round++;resetCombo()}
    }else if (stagger > 0) {
      stagger -= dt;
      if(stagger<=0){round++;resetCombo()}
      open = true;
      const gy = world.getTerrainHeight ? world.getTerrainHeight(p.x, p.z) : 0;
      p.y = T.MathUtils.lerp(p.y, gy + 3.0, Math.min(1, dt * 6));
      safeArenaPoint(p, world, 2.8);
      ring.visible = false;
      start.copy(p);
    } else {
      const before=age;
      // Capture the actual last position only once, including at low frame rates.
      if(combo===0){
        if(before<1.45 && before+dt*speedMult>=1.45){start.copy(p);safeArenaPoint(predict(.45,2),world,2.6)}
        if(before<2.25 && before+dt*speedMult>=2.25){start.copy(p);safeArenaPoint(predict(.62,3),world,2.8)}
      }
      if(combo===2 && before<2.85 && before+dt*speedMult>=2.85){
        start.copy(p);safeArenaPoint(predict(.25,21),world,2.9);
      }
      age += dt * speedMult;
      if(combo===0&&[.65,1.45,2.25].some(at=>before<at&&age>=at))sound('bite',.88,p,.32);
      if(combo===2&&before<.75&&age>=.75)sound('claw',.72,p,.6);

      // =======================================================================
      // COMBO 0: TRIPLE FANG-SNAP RUSH (3-Hit Serpentine Ground/Air Chain!)
      // =======================================================================
      if (combo === 0) {
        open = age > 3.25;
        if (age < 0.65) {
          // Coiling telegraph before Bite 1
          predict(0.46,1);
          lock.y = Math.max(2.6, lock.y);
          safeArenaPoint(lock, world, 2.6);
          fwdVec.copy(lock).sub(start).setY(0);
          if (fwdVec.lengthSq() < 0.01) fwdVec.set(-1, 0, 0);
          fwdVec.normalize();
          sideVec.set(-fwdVec.z, 0, fwdVec.x);

          const u = T.MathUtils.smoothstep(age, 0, 0.65);
          anchor.copy(lock).addScaledVector(fwdVec, -18).addScaledVector(sideVec, -10);
          anchor.y = Math.max(4.5, hero.y + 3.6);
          safeArenaPoint(anchor, world, 3.2);
          p.lerpVectors(start, anchor, u);
          ring.visible = true;
          ring.rotation.set(0, 0, 0);
          ring.position.copy(lock);
          ring.lookAt(p);
          ring.scale.setScalar(2.0 + 3.5 * (1 - u));
        } else if (age < 1.45) {
          // HIT 1: Left-Hook Fang Snap across player!
          ring.visible = false;
          const u = T.MathUtils.smoothstep(age, 0.65, 1.45);
          const end1 = lock.clone().addScaledVector(fwdVec, 10).addScaledVector(sideVec, 11);
          end1.y = Math.max(2.7, lock.y);
          safeArenaPoint(end1, world, 2.7);
          p.lerpVectors(anchor, end1, u);
          p.y += Math.sin(u * Math.PI) * 1.8;
          if (crosses(oldHead,p,hero,5.8)) dealDamage(1, 16 + phase * 2, evade, guard, hurt);

        } else if (age < 2.25) {
          // HIT 2: Whip-Back Right-Hook Snap!
          const u = T.MathUtils.smoothstep(age, 1.45, 2.25);
          const dir2 = lock.clone().sub(start).setY(0);
          if (dir2.lengthSq() < 0.01) dir2.copy(fwdVec);
          dir2.normalize();
          const end2 = lock.clone().addScaledVector(dir2, 11).addScaledVector(sideVec, -10);
          end2.y = Math.max(2.7, lock.y);
          safeArenaPoint(end2, world, 2.7);
          p.lerpVectors(start, end2, u);
          if (crosses(oldHead,p,hero,5.8)) dealDamage(2, 18 + phase * 2, evade, guard, hurt);

        } else if (age < 3.25) {
          // HIT 3: Corkscrew Devour Lunge Finisher + Ground Skid!
          const u = T.MathUtils.smoothstep(age, 2.25, 3.25);
          if (u < 0.3) {
            ring.visible = true;
            ring.position.copy(lock);
            ring.lookAt(p);
            ring.scale.setScalar(2.6 * (1 - u / 0.3) + 1.4);
          } else {
            ring.visible = false;
          }
          const dir3 = lock.clone().sub(start).setY(0).normalize();
          const end3 = lock.clone().addScaledVector(dir3, 13);
          end3.y = Math.max(3,lock.y);
          safeArenaPoint(end3, world, 2.9);
          p.lerpVectors(start, end3, T.MathUtils.smoothstep(u, 0.18, 1.0));
          p.y += Math.sin(u * Math.PI) * 3.5;
          if (u > 0.22 && crosses(oldHead,p,hero,6.2)) dealDamage(3, 22 + phase * 3, evade, guard, hurt);
          if (u >= 0.96 && waveFired < 3) {
            waveFired = 3;
            spawnShockwave(p, 18, 20);
          }
        } else if (age < 6.75) {
          rise(dt);
        } else {
          recover();
        }
      }

      // =======================================================================
      // COMBO 1: SUBTERRANEAN BURROW AMBUSH -> GEYSER ERUPTION -> BODY SLAM!
      // =======================================================================
      else if (combo === 1) {
        // Give the player a fixed escape window even in the fastest phase.
        const breach=2.46,crest=3.14,impact=3.93;
        open=age>=impact;
        // A full stagger meter must not cancel the slam on the first hit
        // after emergence. The exposed sweep remains vulnerable to damage.
        tunneling=age<impact;
        d.breach=T.MathUtils.smoothstep(age,0,.68)*(1-T.MathUtils.smoothstep(age,impact+1.3,impact+2.7));
        d.sweepView=T.MathUtils.smoothstep(age,1.98,2.72)*(1-T.MathUtils.smoothstep(age,impact+1.1,impact+2.4));
        d.underground=age>=.9 && age<breach;
        ring.visible=false;
        if(age<.9){
          anchor.copy(start);
          anchor.y=world.getTerrainHeight(start.x,start.z)-16;
          p.lerpVectors(start,anchor,T.MathUtils.smoothstep(age,0,.9));
        }
        if(!waveFired && (age>=.9 || p.y<world.getTerrainHeight(p.x,p.z)+4)){
          waveFired=1;
          surface.copy(start);surface.y=world.getTerrainHeight(start.x,start.z)+.26;
          world.impacts.fissure(surface,1);
          sound('deep',.79,surface,.5,1.6);quake(surface,.49);thump();
        }
        if(age>=.9 && age<breach){
          if(before<1.58){
            lock.copy(hero);
            safeArenaPoint(lock,world,1);
          }
          const floor=world.getTerrainHeight(lock.x,lock.z);
          p.lerpVectors(start,lock,T.MathUtils.smoothstep(age,.9,2.08));
          p.y=world.getTerrainHeight(p.x,p.z)-16;
          ring.visible=true;
          ring.position.set(lock.x,floor+.32,lock.z);
          ring.rotation.set(Math.PI/2,0,0);
          ring.scale.setScalar(7.4+4*(1-T.MathUtils.smoothstep(age,.9,1.7))+.28*Math.sin(age*28));
          if(age>=trailAt){
            trailAt=age+.115;
            surface.set(p.x,p.y+16.3,p.z);
            world.impacts.fissure(surface,.22);
            quake(surface,.15+.12*(age-.9));
          }
          if(before<1.58&&age>=1.58){
            sound('rumble',.9,ring.position,.2,1.2);
            world.impacts.warning(ring.position);
          }
        }else if(age>=breach){
          const gy=world.getTerrainHeight(lock.x,lock.z);
          const top=Math.max(gy+32,lock.y+10);
          const up=T.MathUtils.clamp((age-breach)/(crest-breach),0,1);
          if(age<crest){
            p.set(lock.x,T.MathUtils.lerp(gy-16,top,Math.sin(up*Math.PI*.5)),lock.z);
            if(waveFired<2 && p.y>=gy-6){
              waveFired=2;
              surface.set(lock.x,gy+.32,lock.z);
              world.impacts.fissure(surface,1.65);
              sound('worm',1.15,surface,.8,2.5);quake(surface,.78);thump();
            }
            if(crosses(oldHead,p,hero,7.4))dealDamage(10,26+phase*4,evade,guard,hurt);
          }else{
            if(!run)run=planRampage(lock,start,world);
            if(age<impact){
              const u=(age-crest)/(impact-crest);
              p.lerpVectors(lock,run.path[0],u*u*(2-u));
              p.y=T.MathUtils.lerp(top,run.path[0].y,u*u);
              if(u>.55 && crosses(oldHead,p,hero,8))dealDamage(11,28+phase*4,evade,guard,hurt);
            }else{
              const travel=(age-impact)*34;
              if(waveFired<3){
                waveFired=3;
                quake(run.path[0],.68);thump();
                world.impacts.fissure(run.path[0],1.15);
                spawnShockwave(run.path[0],28,24);
              }
              if(travel<=run.length){
                run.curve.getPointAt(travel/run.length,p);
                if(travel>7 && crosses(oldHead,p,hero,6.6))dealDamage(12,18+phase*2,evade,guard,hurt);
                if(age>=trailAt){
                  trailAt=age+.15;
                  surface.set(p.x,world.getTerrainHeight(p.x,p.z)+.35,p.z);
                  world.particles.emitLandingSmoke?.(surface,1.3);
                }
              }else if(travel<run.length+30)rise(dt);
              else recover();
            }
            // Process only buildings actually crossed by the descending head or belly.
            for(const entry of run.targets){
              if(entry.done)continue;
              sweep.set(oldHead,p).closestPointToPoint(entry.pos,true,closest);
              if(closest.distanceToSquared(entry.pos)>8*8)continue;
              entry.done=true;
              if(world.impacts.destroyEntryBuilding(entry))quake(entry.pos,.54);
            }
          }
        }
      }

      // =======================================================================
      // COMBO 2: 360° CONSTRICTOR TAIL-WHIP & COIL CRUSH (2-Hit Sweeping Vortex!)
      // =======================================================================
      else if (combo === 2) {
        open = age > 3.5;
        if (age < 0.75) {
          predict(0);
          safeArenaPoint(lock, world, 2.8);
          const u = T.MathUtils.smoothstep(age, 0, 0.75);
          anchor.set(lock.x + 20, Math.max(3.1, hero.y + 1.5), lock.z);
          safeArenaPoint(anchor, world, 3.0);
          p.lerpVectors(start, anchor, u);
          ring.visible = true;
          ring.position.set(lock.x, Math.max(0.35, hero.y + 0.2), lock.z);
          ring.rotation.set(Math.PI / 2, 0, 0);
          ring.scale.setScalar(18 * (1 - u * 0.35));
        } else if (age < 2.85) {
          // HIT 1: High-speed tightening 420° body coil around the player!
          ring.visible = false;
          const u = (age - 0.75) / 2.1;
          const theta = u * Math.PI * 2.35;
          const rad = T.MathUtils.lerp(20, 8.5, u);
          lock.lerp(hero, Math.min(1, dt * 1.8));
          p.set(
            lock.x + Math.cos(theta) * rad,
            Math.max(3.0, T.MathUtils.lerp(p.y, hero.y + 1.4, Math.min(1, dt * 6))),
            lock.z + Math.sin(theta) * rad
          );
          safeArenaPoint(p, world, 2.9);
          // Sweeping head OR close body coil check (jumping onto its back avoids damage!)
          const bodyNear = world.wormClosest ? world.wormClosest(hero) : null;
          const onTopOfWorm = hero.y > p.y + 2.1;
          if (!onTopOfWorm && (crosses(oldHead,p,hero,6.8) || (bodyNear && bodyNear.dist < bodyNear.radius + 0.75 && bodyNear.index < 14))) {
            dealDamage(20, 21 + phase * 3, evade, guard, hurt);
          }
          if (u >= 0.97 && waveFired < 1) {
            waveFired = 1;
            start.copy(p);
          }
        } else if (age < 3.5) {
          // HIT 2: Inward Viper Jaw Snap straight through the center of the coil!
          const u = T.MathUtils.smoothstep(age, 2.85, 3.5);
          const centerSnap = lock.clone();
          centerSnap.y = Math.max(2.9, lock.y);
          safeArenaPoint(centerSnap, world, 2.9);
          p.lerpVectors(start, centerSnap, u);
          if (crosses(oldHead,p,hero,7.2)) dealDamage(21, 26 + phase * 3, evade, guard, hurt);
          if (u >= 0.95 && waveFired < 2) {
            waveFired = 2;
            spawnShockwave(p, 16, 19);
          }
        } else if (age < 5.6) {
          rise(dt);
        } else {
          recover();
        }
      }

      // =======================================================================
      // COMBO 3: TWIN PLASMA FANG BARRAGE + CORKSCREW DIVE
      // =======================================================================
      else if (combo === 3) {
        open = age > 2.95;
        if (age < 1.75) {
          // Rear high like a King Cobra & fire 2 aimed 3D plasma fang volleys straight at player elevation!
          const pull = hero.clone().sub(start).setY(0);
          if (pull.lengthSq() < 0.01) pull.set(-1, 0, 0);
          pull.normalize();
          anchor.copy(hero).addScaledVector(pull, -26);
          anchor.y = Math.max(15, hero.y + 12);
          safeArenaPoint(anchor, world, 12);
          if(age<.85)p.lerpVectors(start, anchor, T.MathUtils.smoothstep(age, 0, 0.85));
          ring.visible = false;

          const aimHero = hero.clone();
          aimHero.y += 1.05;
          if (age >= 0.85 && waveFired < 1) {
            waveFired = 1;
            firePlasmaFan(p, aimHero, 5 + phase * 2, 27 + phase * 3, 0.13);
            thump();
          }
          if (age >= 1.38 && waveFired < 2) {
            waveFired = 2;
            firePlasmaFan(p, aimHero, 3 + phase * 2, 31 + phase * 3, 0.09);
            start.copy(p);
            predict(1.24,30);
            lock.y = Math.max(2.9, lock.y);
            safeArenaPoint(lock, world, 2.9);
          }
        } else if (age < 2.95) {
          // Diagonal Corkscrew Maw Dive right onto player!
          const u = T.MathUtils.smoothstep(age, 1.75, 2.95);
          ring.visible = u < 0.55;
          ring.rotation.set(0, 0, 0);
          ring.position.copy(lock);
          ring.lookAt(p);
          ring.scale.setScalar(1.6 + 4.5 * (1 - u));
          p.lerpVectors(start, lock, u);
          p.x += Math.sin(u * Math.PI * 4) * (1 - u) * 3.5;
          if (u > 0.35 && crosses(oldHead,p,hero,7.4)) dealDamage(30, 25 + phase * 4, evade, guard, hurt);
          if (u >= 0.96 && waveFired < 3) {
            waveFired = 3;
            spawnShockwave(p, 20, 21);
          }
        } else if (age < 5.1) {
          rise(dt);
        } else {
          recover();
        }
      }

      // =======================================================================
      // Pass two opposite flanks, spit across the escape lane, then commit
      // to a diving bite. Freeze the aim before accelerating through it.
      else if(combo===5){
        open=age>=4.05;
        if(age<1.1){
          predict(.32);
          fwdVec.subVectors(lock,start).setY(0);
          if(fwdVec.lengthSq()<.01)fwdVec.set(0,0,1);
          fwdVec.normalize();
          sideVec.set(-fwdVec.z,0,fwdVec.x);
          anchor.copy(lock).addScaledVector(sideVec,-24).addScaledVector(fwdVec,-12);
          anchor.y+=10;
          safeArenaPoint(anchor,world,9);
          p.lerpVectors(start,anchor,T.MathUtils.smoothstep(age,0,1.1));
          ring.visible=false;
        }else if(age<2.8){
          const u=T.MathUtils.smoothstep(age,1.1,2.8);
          p.copy(anchor).addScaledVector(sideVec,48*u).addScaledVector(fwdVec,-13*Math.sin(Math.PI*u));
          p.y+=7*Math.sin(Math.PI*u);
          safeArenaPoint(p,world,8);
          if(waveFired<1){
            waveFired=1;firePlasmaFan(p,hero,5,30,.15);thump();
          }
          if(age>=2.32 && waveFired<2){
            waveFired=2;firePlasmaFan(p,hero,5,34,.12);thump();
          }
          if(age<2.66)predict(1,50);
          safeArenaPoint(lock,world,3);
          ring.visible=age>2.32;
          ring.position.copy(lock);ring.lookAt(p);
          ring.scale.setScalar(6-4*u);
          start.copy(p);
        }else if(age<4.05){
          const u=T.MathUtils.smoothstep(age,2.95,4.05);
          ring.visible=u<.35;
          const through=delta.subVectors(lock,start).normalize();
          anchor.copy(lock).addScaledVector(through,12);
          safeArenaPoint(anchor,world,3);
          p.lerpVectors(start,anchor,u);
          if(u>.25 && crosses(oldHead,p,hero,6.4))dealDamage(50,24+phase*4,evade,guard,hurt);
          if(waveFired<3 && age>3.36){waveFired=3;sound('bite',.9,p,.4)}
          if(waveFired<4 && u>.95){waveFired=4;spawnShockwave(p,22,22)}
        }else{
          rise(dt);
          if(age>6.1)recover();
        }
      }

      // COMBO 4 (PHASE 2 & 3 ENRAGE): ABYSSAL CATACLYSM 4-HIT FRENZY!
      // =======================================================================
      else {
        open = age > 3.7;
        if (age < 0.95) {
          // HIT 1: High-velocity Blitz Bite 1
          if (waveFired < 1) {
            waveFired = 1;
            predict(0.55,40);
            lock.y = Math.max(2.9, lock.y);
            safeArenaPoint(lock, world, 2.9);
          }
          const u = T.MathUtils.smoothstep(age, 0.15, 0.95);
          p.lerpVectors(start, lock, u);
          if (u > 0.25 && crosses(oldHead,p,hero,7.3)) dealDamage(40, 22 + phase * 3, evade, guard, hurt);
        } else if (age < 1.8) {
          if(waveFired<2){
            waveFired = 2;
            start.copy(p);
            fwdVec.copy(hero).sub(p).setY(0);
            if (fwdVec.lengthSq() < 0.01) fwdVec.set(1, 0, 0);
            fwdVec.normalize();
            predict(0,41).addScaledVector(fwdVec, 10);
            lock.y = Math.max(2.9, lock.y);
            safeArenaPoint(lock, world, 2.9);
          }
          // HIT 2: Cross-Slash Blitz Bite 2
          const u = T.MathUtils.smoothstep(age, 0.95, 1.8);
          p.lerpVectors(start, lock, u);
          if (crosses(oldHead,p,hero,7.3)) dealDamage(41, 24 + phase * 3, evade, guard, hurt);
        } else if (age < 2.65) {
          if(waveFired<3){
            waveFired = 3;
            start.copy(p);
          }
          // HIT 3: Skyward Spiral Ascent + 360° Arcing Plasma Meteor Shower!
          const u = (age - 1.8) / 0.85;
          p.set(
            start.x + Math.cos(u * Math.PI * 2) * 8*u,
            T.MathUtils.lerp(start.y, Math.max(28, hero.y + 24), u),
            start.z + Math.sin(u * Math.PI * 2) * 8*u
          );
          safeArenaPoint(p, world, 6);
          if (u >= 0.72 && waveFired < 4) {
            waveFired = 4;
            const aimHero = hero.clone();
            aimHero.y += 1.0;
            firePlasmaFan(p, aimHero, 8, 25, 0.24, 11.0);
            predict(0.95);
            lock.y = 3.0;
            safeArenaPoint(lock, world, 2.9);
            thump();
          }
        } else if (age < 3.7) {
          if(before<2.65)start.copy(p);
          // HIT 4: Cataclysmic Meteor Maw Slam!
          const u = T.MathUtils.smoothstep(age, 2.65, 3.7);
          ring.visible = u < 0.75;
          const gy = world.getTerrainHeight ? world.getTerrainHeight(lock.x, lock.z) : 0;
          ring.position.set(lock.x, gy + 0.3, lock.z);
          ring.rotation.set(Math.PI / 2, 0, 0);
          ring.scale.setScalar(2.4 + 9.0 * (1 - u));
          p.lerpVectors(start, lock, u * u);
          if (u > 0.6 && crosses(oldHead,p,hero,9.2)) dealDamage(42, 34 + phase * 4, evade, guard, hurt);
          if (u >= 0.96 && waveFired < 5) {
            waveFired = 5;
            spawnShockwave(p, 28, 25);
          }
        } else if (age < 6.8) {
          rise(dt);
        } else {
          recover();
        }
      }
    }

    // Update active plasma fang projectiles (with optional arcing gravity)
    for (const b of balls) {
      if (!b.m.visible) continue;
      const a = b.m.position;
      if (b.gravity > 0) b.v.y -= b.gravity * dt;
      oldBolt.copy(a);a.addScaledVector(b.v, dt);
      b.m.lookAt(delta.copy(a).add(b.v));
      if (crosses(oldBolt,a,hero,1.92)) {
        if (!evade && invuln<=0) {
          invuln=.39;
          hurt(guard ? 6 : 16 + phase * 2);
          thump();
        }
        b.life = 0;
      }
      const gy = world.getTerrainHeight ? world.getTerrainHeight(a.x, a.z) : 0;
      if ((b.life -= dt) <= 0 || a.y < gy + 0.25) {
        b.m.visible = false;
        world.particles.emitBurst(a, 6, 'landing');
      }
    }

    // Update expanding 3D Ground Shockwave Ring (jump over or dodge!)
    if (wave.active) {
      wave.r += wave.speed * dt;
      shockRing.scale.setScalar(wave.r);
      shockMat.opacity = 0.82 * Math.max(0, 1 - wave.r / wave.maxR);
      const hDist = Math.hypot(hero.x - wave.center.x, hero.z - wave.center.z);
      if (!wave.hitPlayer && Math.abs(hDist - wave.r) < 1.45 && hero.y < wave.center.y + 1.55) {
        wave.hitPlayer = true;
        if (!evade && invuln<=0) {
          invuln=.39;
          hurt(guard ? 5 : 17);
          thump();
        }
      }
      if (wave.r >= wave.maxR) {
        wave.active = false;
        shockRing.visible = false;
      }
    }

    lastHero.copy(hero);
    // Physical hit-flinch jolt on the Worm's head & shell whenever the player lands hits!
    if (flinchTimer > 0) {
      flinchTimer = Math.max(0, flinchTimer - dt);
      const kick = Math.sin((flinchTimer / 0.22) * Math.PI) * 1.15;
      p.addScaledVector(flinchVec, kick * dt * 12);
    }
    shell.position.copy(p);
    shell.rotation.y = quiet ? 0 : t * 0.62;
    shell.visible = flash > 0;
    shell.material.opacity = .62*Math.max(0,flash/.19);

    animateAttack(combo,hero);
    if (flinchTimer > 0) pose.roll += Math.sin(flinchTimer * 48) * 0.22;
    pose.rest=stagger>0;
    pose.cruise=rest>0;
    pose.burrow=d.underground;
    pose.crush=quake;
    world.worm(t,p,open?1:0,pose);

    panel.children[0].firstChild.style.width = Math.max(0, (100 * d.hp) / d.max) + '%';
    panel.children[1].style.width = Math.min(100, (100 * poise) / 145) + '%';

    const comboNames = [
      'TRIPLE FANG-SNAP RUSH  ·  DODGE 3-HIT CHAIN',
      age<1.58?'FAULTLINE  ·  WATCH THE GROUND':age<2.46?'LOCKED  ·  DODGE SIDEWAYS!':age<3.93?'BREACH  ·  JUMP THE SLAM':'RAMPAGE  ·  CLEAR THE STREET',
      'CONSTRICTOR COIL  ·  JUMP ONTO ITS BACK!',
      'PLASMA FANG BARRAGE  ·  STRAFE & COUNTER',
      'ABYSSAL CATACLYSM  ·  4-HIT ENRAGE FRENZY!',
      age<2.32?'ECLIPSE CROSSFIRE  ·  STRAFE THE VOLLEYS':'ECLIPSE DIVE  ·  DODGE THE BITE',
    ];
    d.tell =
      ['I', 'II', 'III'][phase - 1] +
      '   ◆   ' +
      (stagger > 0
        ? 'STAGGERED  ·  CLIMB ITS BACK & SLASH THE MAW!'
        : combo===1 && !rest && run && (age-3.93)*34<run.length
          ? comboNames[1]
        : open
          ? 'MAW EXPOSED  ·  RUN UP ITS SPINE OR FIRE!'
          : comboNames[combo]);
    panel.firstChild.nodeValue='THE HOUR EATER   ·   '+Math.ceil(d.hp)+' / '+d.max;
    prompt.textContent = d.underground ? (age<1.58?'TUNNELING BELOW YOU':'A / D + Q   DODGE NOW') : rest>0 ? 'RECOVERING  ·  '+rest.toFixed(1)+' s   ·   F  FLY AND STRIKE THE MAW' : open
      ? 'MAW EXPOSED   ·   F  FOLD WINGS ON ITS BACK   /   STRIKE WITH BLADES'
      : 'A / D + Q   DODGE   ·   ARMOR RESISTS BULLETS, GRENADES & ROCKET BLADES';
  };

  d.dispose = () => {
    panel.remove();
    scene.remove(body, effects);
    effects.traverse((m) => m.geometry?.dispose());
    warningMat.dispose();
    shockMat.dispose();
    shell.material.dispose();
  };
  return d;
}
