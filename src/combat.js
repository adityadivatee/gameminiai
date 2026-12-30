import {damageLabels} from './skyHunter.js';
import {createArmPowers} from './armPowers.js';
import * as T from 'three';
import { routes, routeOf, launcher, finisher, vault } from './acrobatics.js';
import { armRoutes, armFlight } from './bionic.js';
import { createStrikeFX } from './strikeFX.js';

const V = T.Vector3;
const up = new V(0,1,0);
const cyan = 0x48eaff, amber = 0xffb43a, red = 0xff3359;
const sphere = new T.SphereGeometry(1,14,10);
const ring = new T.TorusGeometry(1,.035,5,48);
const beam = new T.CylinderGeometry(.5,1,1,8);
const arc=new T.RingGeometry(.92,1,40,1,-1.32,2.64);
arc.rotateZ(Math.PI/2);
arc.rotateX(Math.PI/2);
const plate = new T.BoxGeometry(1,1,1);
const armor = new T.MeshStandardMaterial({color:0x27314d,metalness:.45,roughness:.33});
const enamel = new T.MeshStandardMaterial({color:0xe8e2cf});
const glow = color => new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(2.1)});
const gold = glow(amber), scarlet = glow(red), plasma = glow(cyan);

function mesh(parent,geo,mat,x,y,z,w,h=w,d=w) {
  const obj=new T.Mesh(geo,mat);
  obj.position.set(x,y,z); obj.scale.set(w,h,d);
  parent.add(obj);
  return obj;
}

const vent = new T.MeshStandardMaterial({color:0x101222,roughness:.48,metalness:.62});
const rim = new T.MeshStandardMaterial({color:0x91704b,roughness:.3,metalness:.76});
const stone=new T.MeshStandardMaterial({color:0x8b7664,roughness:1,flatShading:true});
const rockShape=new T.IcosahedronGeometry(1,1);
const rockPoints=rockShape.attributes.position;
for(let i=0;i<rockPoints.count;i++){
  const p=new V().fromBufferAttribute(rockPoints,i);
  p.multiplyScalar(1+.15*Math.sin(p.x*17+p.z*6+p.y*11)).toArray(rockPoints.array,i*3);
}
rockShape.computeVertexNormals();
const hull = new T.DodecahedronGeometry(1,0);
const nozzle = new T.CylinderGeometry(.16,.12,.28,10);

function sentinel(scene,elite) {
  const body=new T.Group();
  scene.add(body);
  const core=mesh(body,hull,armor,0,0,-.015,.57,.505,.5);
  mesh(body,sphere,vent,0,0,.29,.44,.35,.205);
  mesh(body,ring,rim,0,0,.386,.4,.32,.61);
  mesh(body,ring,enamel,0,0,.416,.344,.26,.92);
  mesh(body,sphere,armor,0,0,.395,.29,.194,.123);
  const eye=mesh(body,sphere,scarlet,0,0,.49,.221,.083,.055);
  mesh(body,sphere,gold,0,0,.538,.052,.055,.02);
  // Armoured brow, lower intake and exposed cooling ribs.
  for (const s of [-1,1]) {
    mesh(body,hull,elite?rim:enamel,0,.336*s,.108,.487,.155,.35);
    for(let i=-2;i<=2;i++)mesh(body,plate,vent,.058*i,s*.34,.407,.031,.075,.046);
  }
  const halo=mesh(body,ring,elite?gold:scarlet,0,0,-.158,.643);
  const pods=[];
  for(const s of [-1,1]) {
    const pod=new T.Group();
    body.add(pod);
    pod.position.set(s*.472,.04,-.05);
    pods.push(pod);
    mesh(pod,sphere,rim,.028*s,0,0,.155);
    mesh(pod,hull,armor,.151*s,.097,-.05,.207,.511,.242);
    mesh(pod,hull,elite?rim:enamel,.215*s,.155,.054,.161,.535,.194);
    mesh(pod,plate,vent,.218*s,.172,.195,.159,.304,.035);
    for(let i=0;i<3;i++)mesh(pod,plate,plasma,.215*s,.104+.076*i,.215,.093,.022,.012);
    mesh(pod,nozzle,vent,.164*s,-.301,-.061,1);
    mesh(pod,nozzle,rim,.164*s,-.394,-.061,1.07,.22,1.07);
    mesh(pod,sphere,plasma,.164*s,-.461,-.061,.102,.068,.102);
    mesh(pod,plate,armor,.263*s,.54,-.034,.126,.334,.159);
    mesh(pod,plate,elite?gold:enamel,.263*s,.684,-.034,.133,.05,.165);
  }
  mesh(body,plate,armor,0,.952,0,1.22,.065,.04);
  const bar=mesh(body,plate,scarlet,0,.952,.026,1.18,.035,.024);
  if(elite) body.scale.setScalar(1.2);
  const hp=elite?190:74;
  return {body,core,eye,halo,bar,pods,hp,max:hp,elite,stun:0,flash:0,pull:0};
}

import {sound} from './soundscape.js';
export function createCombat(scene,player,world,blocked,health) {
  const hud=document.querySelector('#combat');
  const notice=document.querySelector('#combat-event');
  const hints=document.querySelector('#controls-hint');
  const drones=[], shots=[], effects=[];
  const numbers=damageLabels(scene);
  const shield=mesh(scene,new T.IcosahedronGeometry(1,3),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec3 n; varying vec3 v;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        n=normalMatrix*normal; v=-p.xyz;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`varying vec3 n; varying vec3 v;
      void main(){
        float rim=pow(1.-abs(dot(normalize(n),normalize(v))),2.);
        float bands=smoothstep(.95,.99,cos(n.y*34.));
        gl_FragColor=vec4(.08+rim,1.4,2.6,.045+rim*.82+bands*.18);
      }`
  }),0,0,0,1.52);
  shield.visible=false;
  const cooldown={U:0,H:0,J:0,K:0,L:0,Q:0,R:0,X:0,Throw:0,Cyclone:0,Vault:0};
  let airEvade=0;
  let wave=0,score=0,nextWave=0,combo=0,comboLife=0,guard=0,evade=0,shock=0,noticeLife=0;
  let strike=null,diving=false,carried=null;
  let blades=false, rush=null, airLink=0, dodgeLink=0, hitCount=0, hitTime=0;
  const weapon=document.getElementById('weapon');
  const counter=document.getElementById('hits');
  let handStep=0,handWindow=0,links=0,stanceTime=0,hurtTime=0;
  const queue=[];
  const chain=document.getElementById('chain');
  const fx=createStrikeFX(scene);
  let windowLength=1,lastRoute='neutral',focusPoints=0,surge=0;
  let armWindow=0,armRoute='neutral';
  const focusMeter=document.getElementById('focus-meter');
  function resetHands() {
    links=handStep=handWindow=0;
    chain.hidden=true;
  }
  const center=()=>player.clone().add(up);
  const direction=yaw=>new V(-Math.sin(yaw),0,-Math.cos(yaw));
  const emit=(p,n=12)=>world.particles.emitBurst(p,n,'portal');
  function message(text,duration=1.1) {
    notice.textContent=text;
    noticeLife=duration;
    notice.hidden=false;
  }
  function effect(geo,origin,color,life,update) {
    const mat=glow(color);
    mat.transparent=true; mat.depthWrite=false;
    const obj=new T.Mesh(geo,mat);
    obj.position.copy(origin);
    scene.add(obj);
    update(obj,0);
    effects.push({obj,life,age:0,update});
  }
  function pulse(origin,radius,color=cyan) {
    effect(ring,origin,color,.44,(obj,t)=>{
      obj.rotation.x=Math.PI/2;
      obj.scale.setScalar(.1+radius*(1-(1-t)**3));
    });
    emit(origin);
  }
  function streak(a,b,color,width=.085,life=.17) {
    const delta=b.clone().sub(a);
    const len=delta.length();
    if(len<.001)return;
    effect(beam,a.clone().lerp(b,.5),color,life,(obj,t)=>{
      obj.quaternion.setFromUnitVectors(up,delta.normalize());
      obj.scale.set(width*(1-t),len,width*(1-t));
    });
  }
  function clearPath(a,b) {
    const n=Math.ceil(a.distanceTo(b)/.7);
    const p=new V();
    for(let i=1;i<n;i++) {
      p.lerpVectors(a,b,i/n);
      if(blocked(p.x,p.z,.09,p.y))return false;
    }
    return true;
  }
  function target(yaw,range) {
    const from=center(),forward=direction(yaw);
    let best=null,cost=Infinity;
    for(const d of drones) {
      const delta=d.body.position.clone().sub(from);
      const distance=delta.length(), angle=forward.dot(delta.normalize());
      const weight=distance+(1-angle)*6;
      if(d.hp>0 && distance<range && (angle>-.15 || distance<4) && weight<cost && clearPath(from,d.body.position)){
        best=d; cost=weight;
      }
    }
    return best;
  }
  // Keep a staggered opponent through a string. Steering toward a different
  // opponent can outweigh that preference, particularly after a knockdown.
  let comboLock=null,lockTime=0;
  function meleeTarget(state,forFinisher=false){
    if(!state.grounded)return target(state.yaw,4.5);
    const from=center(),forward=direction(state.yaw);
    const steering=state.side||state.back||state.forward;
    if(steering){
      const right=new V(-forward.z,0,forward.x);
      forward.multiplyScalar(state.back?-1:state.forward?1:0).addScaledVector(right,state.side||0).normalize();
    }
    let best=null,cost=Infinity;
    for(const enemy of drones){
      if(enemy.hp<=0 || enemy.worm)continue;
      const pos=enemy.body.position,delta=pos.clone().sub(from);
      if(Math.abs(delta.y)>1.55)continue;
      delta.y=0;
      const dist=delta.length(),dot=forward.dot(delta.normalize());
      const sticky=lockTime>0 && enemy===comboLock;
      const extended=forFinisher || lockTime>0;
      if(dist>(extended?13:10) || (dist>4 && dot<-.12 && !extended))continue;
      const score=dist+(1-dot)*(steering?5:3)-(sticky?(steering?3:8):0);
      if(score>=cost || !clearPath(from,pos))continue;
      // Check the full player width along the approach, including low cover.
      const steps=Math.ceil((dist-1.3)/.35);
      let open=true;
      for(let i=1;i<=steps;i++){
        const s=(dist-1.3)*i/steps;
        if(blocked(player.x+delta.x*s,player.z+delta.z*s,.58,player.y)){open=false;break}
      }
      if(open){best=enemy;cost=score}
    }
    return best;
  }
  function hit(d,damage,segIndex=d._hitSeg??0,source=null,contactPoint=null) {
    d._hitSeg=0;
    if(d.hp<=0)return;
    if(d.worm){damage=d.receive(damage,segIndex,source,surge>0);sound('metal',.46,d.body.position,.14)}
    else if(surge>0) damage=Math.round(damage*1.45);
    const dealt=Math.min(d.hp,d.worm?damage:Math.round(damage));
    // Keep fifths of a hit without leaving a fractional HP ghost at death.
    d.hp=Math.max(0,d.worm?Math.round((d.hp-damage)*10)/10:d.hp-damage);
    numbers.pop(d,dealt,contactPoint);
    if(d.monster&&!d.worm){
      // Clear unmistakable hit reaction: cancel attack, knock back + mini pop, shake/tilt & roar/yelp!
      d.beam?.cancel();
      sparks(d.body.position,1.45);
      world.particles.emitBurst(d.body.position,8,'landing');
      d.heavy=!d.crown && damage>=44;
      d.impact=d.hitDuration=d.heavy?.76:.36;
      d.hurtDir=(hitCount%2?1:-1);
      d.stun=Math.max(d.stun,d.heavy?.77:.3);
      const kick=d.body.position.clone().sub(player).setY(0).normalize().multiplyScalar(d.crown?2.4:d.heavy?17:4+Math.min(4,damage*.1));
      if(!d.recoil||d.recoil.lengthSq()<kick.lengthSq())d.recoil=kick;
      if(d.hp>0)sound(d.crown?'roar':d.beam?'dragon':'growl',d.crown?.48:.34,d.body.position,.28);
      if(activeMelee===d){activeMelee=null;meleeDelay=Math.max(meleeDelay,.45)}
    } else if(!d.monster) {
      // Sentinels also visibly recoil, tilt, spark & flinch on every single hit!
      sparks(d.body.position,1.1);
      d.impact=.24;
      d.roll=(hitCount%2?1:-1)*0.45;
      d.pitch=0.38;
      d.stun=Math.max(d.stun,.26);
      const kick=d.body.position.clone().sub(player).setY(.18).normalize().multiplyScalar(3.6);
      if(!d.recoil||d.recoil.lengthSq()<kick.lengthSq())d.recoil=kick;
      sound('clang',.38,d.body.position,.16);
      if(activeMelee===d){activeMelee=null;meleeDelay=Math.max(meleeDelay,.45)}
    }
    if(d.crown?.visible && d.hp<=d.max*.5){
      d.crown.visible=false;
      drones.push(...d.summon());
      sound('roar',.85,d.body.position,.4);
      pulse(d.body.position,5,amber);
      sparks(d.body.position,2.3);
      shock=.155;
      message('Crown broken   ·   Reinforcements',1.6);
    }
    focusPoints=Math.min(100,focusPoints+Math.min(17,6+damage*.18));
    hitCount=hitTime>0?hitCount+1:1;
    hitTime=2;
    counter.textContent=hitCount+' HIT'+(hitCount>1?'S':'');
    d.flash=d.monster?.22:.16;
    d.ram=null;d.mark=null;d.chainIndex=0;
    d.bar.scale.x=1.18*d.hp/d.max;
    d.bar.position.x=(d.bar.scale.x-1.18)/2;
    if(!d.hp)emit(d.body.position,12);
    if(!d.hp) {
      if(activeMelee===d)activeMelee=null;
      pulse(d.body.position,3.2,amber);
      world.particles.emitBurst(d.body.position,24,'landing');
      if(d.worm)sound('worm',1.2,d.body.position,.5);
      else if(d.beam)sound('dragon',.68,d.body.position,.3);
      else if(d.monster)sound('roar',.64,d.body.position,.28);
      else sound('blast',.58,d.body.position,.2);
      d.beam?.remove();
      if(d.monster&&!d.worm&&!d.crown){
        d.bar.visible=false;
        const start=d.body.position.clone(),size=d.body.scale.x;
        const away=start.clone().sub(player).setY(0).normalize();
        const floor=world.getTerrainHeight(start.x,start.z)+.46;
        d.body.lookAt(player.x,start.y,player.z);
        const facing=d.body.quaternion.clone();
        // Keep the defeated rig only for the fall, outside the live target list.
        effects.push({obj:d.body,shared:true,age:0,life:d.beam?.85:.62,update:(obj,t)=>{
          const slide=2.4*t*(2-t);
          const x=start.x+away.x*slide,z=start.z+away.z*slide;
          if(!blocked(x,z,.52,obj.position.y)){obj.position.x=x;obj.position.z=z}
          obj.position.y=T.MathUtils.lerp(start.y,floor,Math.min(1,t*t*1.85))+.55*Math.sin(Math.min(1,t/.74)*Math.PI);
          obj.quaternion.copy(facing);
          obj.rotateX(-.52*Math.sin(Math.PI*t));
          obj.rotateZ(d.hurtDir*1.54*T.MathUtils.smoothstep(t,.08,.74));
          d.pose(t,0,0,0,t<.09,0,0,.8,1);
          if(t>=.74&&!d.landed){d.landed=true;world.particles.emitLandingSmoke?.(obj.position,1.15)}
          obj.scale.setScalar(size*(1-T.MathUtils.smoothstep(t,.84,1)));
        }});
      }else scene.remove(d.body);
      score+=d.elite?300:100;
      health.heal(6);
    }
  }
  function blast(p,radius,damage,color,source=null) {
    if(color!=null)pulse(p,radius,color);
    for(const d of drones) {
      if(d.worm && world.wormClosest){
        const seg=world.wormClosest(p);
        if(p.distanceTo(d.body.position)<=radius+5.6){
          hit(d,damage,0,source,p);
        } else if(seg && seg.dist<=radius+seg.radius){
          hit(d,damage,seg.index,source,p);
        }
        continue;
      }
      if(p.distanceTo(d.body.position)<=radius+(d.worm?5:0) && clearPath(p,d.body.position)) hit(d,damage,undefined,source);
    }
  }
  function projectile(start,dir,enemy,lock,power,wheelId=null) {
    sound(enemy?'growl':'launch',enemy?.37:.54,start,.2);
    const obj=mesh(scene,sphere,enemy?scarlet:gold,0,0,0,.135,.135,.31);
    obj.position.copy(start);
    obj.userData.noCull=true;
    if(wheelId)powers.special.decorate(obj,wheelId);
    shots.push({obj,dir,enemy,lock,power,wheelId,life:enemy?4:2.2});
  }
  function spawn(yaw) {
    const forward=direction(yaw), side=new V(Math.cos(yaw),0,-Math.sin(yaw));
    for(let i=0;i<=wave;i++) {
      const elite=wave===3 && !i;
      const d=sentinel(scene,elite);
      // The lead sentry survives a full four-punch launch for the aerial follow-up.
      if(!elite && i===0)d.hp=d.max=106;
      d.slot=i; d.fire=2.2+i*1.04; d.phase=i*2.4;
      const p=d.body.position;
      for(let step=0;step<20;step++){
        p.copy(center()).addScaledVector(forward,(i?10+i:5)*(1-step/22))
          .addScaledVector(side,i?(i%2?1:-1)*(2+i*.78)*(1-step/22):0);
        p.y+=.45+i*.43+step*.13;
        if(!blocked(p.x,p.z,.7,p.y)&&clearPath(center(),p))break;
      }
      drones.push(d);
      emit(p);
    }
    message('WAVE '+wave+' / 3'+(wave===3?'   ·   COMMANDER':''),1.6);
  }
  const powers=createArmPowers({scene,world,player,drones,shots,blocked,clearPath,hit,blast,
    pulse,streak,sparks,emit,message,cooldown,fx,shake:value=>shock=Math.max(shock,value)});
  function cast(skill,ctx){
    if(strike || rush || diving){message('Finish the current move first',.5);return}
    powers.cast(skill,ctx,move=>{
      strike=move;stanceTime=move.length+.32;
    });
  }
  function invade(pack){
    end();
    score=0;wave=pack[0].crown?-2:-1;focusPoints=25;
    hud.querySelector('#training-exit').hidden=true;
    for(const d of pack){
      d.bar.visible=true;
      if(d.monster&&!d.worm&&!d.beam){
        d.fire=.35+.23*d.slot;
        d.nextCall=2.6+1.53*d.slot;
      }
    }
    drones.push(...pack);
    if(pack[0].worm)sound('worm',1.15,pack[0].body.position,1.0);
    else if(pack.every(d=>d.beam))sound('dragon',.72,pack[0].body.position,.4);
    else if(wave===-2)sound('roar',.88,pack[0].body.position,.4);
    else sound('roar',.95,pack[0].body.position,.4,2.1);
    message(pack[0].worm?'Break the glowing maw':pack.every(d=>d.beam)?'Sunwings   ·   Dodge the beam':wave===-2?'The Collector':'Rift breach   ·   Defend the city',2.4);
  }
  function end(label) {
    comboLock=null;lockTime=0;
    powers.reset();
    for(const key in cooldown)cooldown[key]=0;
    numbers.clear();
    for(const d of drones){d.beam?.remove();scene.remove(d.body)}
    for(const s of shots)scene.remove(s.obj);
    if(carried){scene.remove(carried);carried=null;}
    shots.length=drones.length=0;
    volleyDelay=meleeDelay=grace=0;activeMelee=null;
    wave=nextWave=surge=0;
    hud.querySelector('#training-exit').hidden=false;
    rush=null;airLink=dodgeLink=hitTime=0;
    counter.hidden=true;
    weapon.hidden=!blades;
    jetWindow=jetStep=airEvade=guard=evade=comboLife=stanceTime=hurtTime=shock=0; strike=null; diving=false;
    queue.length=0;
    resetHands();
    shield.visible=false;
    hud.hidden=true; hints.hidden=false;
    if(label)message(label,3);
    else notice.hidden=true;
  }
  // A strike owns its approach, contact and recovery. A longer step costs
  // time, but does not stretch the recoil or cancel the next buffered move.
  function prepare(move,state,gap,contact,recovery) {
    if(move.reach && state.grounded){
      comboLock=move.reach;
      lockTime=contact+recovery+1.5;
    }
    const aim=move.aim;
    const distance=Math.hypot(aim.x-player.x,aim.z-player.z);
    move.gap=gap+(move.reach?.elite?.115:0);
    move.travel=move.reach && state.grounded ? Math.max(0,distance-move.gap) : 0;
    move.contact=Math.max(contact,move.travel/23+.085);
    move.length=move.contact+recovery;
    move.slip=state.side || 0;
    move.direction=state.back?'back':state.side<0?'left':state.side>0?'right':null;
    stanceTime=move.length+1.12;
    strike=move;
  }

  // Test actual knuckles or the segment along each deployed blade. Check
  // the line to the torso as well, so a limb cannot reach through a wall.
  function touch(d,probes) {
    if (!d?.hp)return null;
    if (d.worm && world.wormClosest) {
      const mawR=6.85;
      for(const {start,end,radius:padding} of probes) {
        const point=start.clone();
        if (!start.equals(end))new T.Line3(start,end).closestPointToPoint(d.body.position,true,point);
        if (point.distanceTo(d.body.position)<=mawR+padding) {
          d._hitSeg=0;
          return point;
        }
        const mid=start.clone().lerp(end,0.5);
        const seg=world.wormClosest(mid);
        if (seg && seg.dist<=seg.radius+padding+0.45) {
          d._hitSeg=seg.index;
          return seg.point.clone();
        }
      }
      // A downward strike can land on the same armor plate supporting the feet.
      const surface=world.wormSurface(player.x,player.z,player.y);
      if(surface && Math.abs(surface.y-player.y)<1.15 && probes.length){
        d._hitSeg=surface.seg;
        return new V(player.x,surface.y+.18,player.z);
      }
      return null;
    }
    if (!clearPath(center(),d.body.position))return null;
    const radius=d.worm?5.65:d.elite?.71:.56;
    for(const {start,end,radius:padding} of probes) {
      const point=start.clone();
      if (!start.equals(end))new T.Line3(start,end).closestPointToPoint(d.body.position,true,point);
      if (point.distanceTo(d.body.position)<=radius+padding) return point;
    }
    return null;
  }
  function recoil(d,move,power) {
    if(!d.hp)return;
    const dir=d.body.position.clone().sub(player);
    dir.y=0;
    dir.normalize();
    const sideways=move.hand===3?-.92:move.both?0:-move.side*(move.arm?.sweep ?? .21);
    if(d.monster && !d.worm){
      if(power===0){d.recoil=null;return}
      if(!d.crown && (power>=7 || move.finisher || move.arm?.slam)){
        d.heavy=true;d.impact=d.hitDuration=.76;
      }
      power=d.crown?Math.min(power,3):Math.max(power,d.heavy?17:power<1?power:6.5);
      d.hurtDir=move.side||1;
    }
    d.recoil=dir.clone().addScaledVector(new V(dir.z,0,-dir.x),sideways).normalize().multiplyScalar(power);
    d.roll=move.side*Math.min(.58,.17+power*.06);
    d.pitch=Math.min(.53,.11+power*.065);
    d.aim=null;
    d.fire=Math.max(.86,d.fire);
    d.pull=0;
  }
  function sparks(point,power) {
    for(let i=0;i<Math.round(5+power*4);i++) {
      const a=i*2.4, l=(.13+Math.random()*.28)*power;
      const tail=new V(Math.cos(a)*l,Math.sin(a)*l+.045,Math.sin(3*a)*l*.51);
      streak(point,point.clone().add(tail),i%3?amber:0xffeed5,.012+.012*power,.091+.029*power);
    }
  }
  // Start with the equipped weapon's signature move. Only a committed
  // finisher advances the rotation, even if the player buffers the input.
  let nextSpin=null;
  function strikeRoute(state,extra) {
    const route=routeOf(state);
    const step=handWindow>0 ? handStep%4+1 : 1;
    let tech=extra || routes[route][step-1];
    const d=meleeTarget(state,extra===finisher);
    if(extra===finisher) {
      if(!d){message('Move closer to an enemy');return;}
      if(focusPoints<50){message('Build 50 focus to finish');return;}
      focusPoints-=50;
      const spin=nextSpin ?? blades;
      nextSpin=!spin;
      tech={...finisher,spinFinish:spin,
        name:spin?'Eclipse scissors':'Nova descent',
        limb:spin||blades?'robot':'boots',
        hop:spin?.96:1.42,range:blades?1.48:spin?1.32:1.16,
        time:spin?1.46:1.62};
    }
    comboLife=0;
    handStep=extra?4:step;
    lastRoute=route;
    const aim=d ? d.body.position.clone() : center().addScaledVector(direction(state.yaw),2.5).addScaledVector(up,.38);
    const move={age:0,aim,side:tech.side,hand:tech.hand,tech,reach:d,finisher:extra===finisher,
      both:tech.limb==='boots',step:handStep,assist:tech.hand===2 || tech.hand===4};
    if(move.finisher){
      move.descent=true;
      move.cutSide=state.side || (tech.spinFinish?-1:1);
      move.both=true;
      move.blade=blades;
      if(tech.spinFinish)move.arm={sweep:1.24,lift:blades?-.78:-.23,slam:true};
      else if(blades)move.arm={sweep:.23,lift:-1.34,slam:true};
      // Keep the selected victim in the exchange without stopping the crowd.
      d.stun=Math.max(d.stun||0,tech.time*tech.at+.08);
      d.ram=d.mark=d.recoil=null;
      if(activeMelee===d){activeMelee=null;meleeDelay=.64}
    }
    prepare(move,state,tech.range,tech.at*tech.time,(1-tech.at)*tech.time);
    move.direction=route;
    move.orbit=move.descent ? (tech.spinFinish?.71:.19)*move.cutSide:(route==='left'?-1:route==='right'?1:0)*.54;
    handWindow=move.length+.68;
    windowLength=handWindow;
    cooldown.H=move.length;
    message(tech.name,move.length+.12);
    move.impact=probes=>{
      const victim=d||drones.find(enemy=>enemy.worm);
      let point=touch(victim,probes);
      if(victim?.worm && !d){
        if(point){hit(victim,tech.damage);sparks(point,1.2);fx.impact(point,move)}
        return;
      }
      // The landing shock of Nova Descent reaches the locked target just
      // outside the boot sweep, but cannot reach through cover.
      if(!point && move.finisher && d?.hp>0){
        const from=center(),enemy=d.body.position;
        if(from.distanceToSquared(enemy)<2.45**2 && clearPath(from,enemy)){
          point=enemy.clone();
          world.particles.emitLandingSmoke?.(player,1.4);
        }
      }
      if(!point){links=0;return;}
      links++;
      hit(d,tech.damage);
      if(move.finisher){
        sound(move.blade?'metal':'heavy',.72);
        world.particles.emitLandingSmoke?.(player,.65);
        world.particles.emitBurst(point,18,'landing');
      }
      // The opposite mechanical fist closes the opening on a cross or uppercut.
      // It adds contact effects without counting the same hit twice.
      if(move.assist && d.hp){
        const partner=touch(d,probes.filter(p=>p.assist));
        if(partner)sparks(partner,.85);
      }
      const power=tech.launch?0:tech.slam?11:[0,1,1.32,1.83,4][step];
      recoil(d,move,power);
      d.stun=tech.launch?.93:.56;
      if(tech.launch && d.hp>0){
        d.lift=.49;airLink=1.3;cooldown.U=0;
        message('Air launch  ·  U to chase',1);
      }
      if(tech.slam){
        const floor=point.clone();floor.y=player.y;
        world.particles.emitLandingSmoke?.(floor,1.05);
      }
      fx.impact(point,move);
      sparks(point,tech.slam?1.65:1.05);
      shock=tech.slam?.176:tech.launch?.14:[0,.065,.084,.095,.134][step];
    };
  }
  function swordFlash(yaw,side,scale) {
    const anchor=center().addScaledVector(up,.28);
    effect(arc,anchor,cyan,.23,(obj,t)=>{
      obj.material.side=T.DoubleSide;
      obj.rotation.set(-.18,yaw+Math.PI,side*(.58-t*.94),'YXZ');
      obj.scale.setScalar(scale*(.58+.47*t));
    });
  }
  function rocketPunch(state,locked=null) {
    const d=locked || target(state.yaw,23);
    const follow=airLink>0 || dodgeLink>0;
    const p=center(),aim=d?d.body.position.clone():p.clone().addScaledVector(direction(state.yaw),7);
    const distance=p.distanceTo(aim);
    const contact=T.MathUtils.clamp((distance-1.5)/42+.08,.16,.55);
    const move={age:0,aim,rocket:true,reach:d,contact,length:contact+.26,both:true,side:1,blade:blades,finisher:true};
    strike=rush=move;
    stanceTime=move.length+1.12;
    cooldown.U=follow?1.4:2.55;
    airLink=dodgeLink=0;
    evade=contact;
    state.boost?.(aim.y-p.y);
    if(state.flying)move.blade=false;
    move.impact=probes=>{
      rush=null;
      const point=touch(d,probes);
      if(state.wheelId){
        const at=point||probes[0]?.end||center();
        powers.special.impact(state.wheelId,at,1.65);
        world.impacts.damage(at,2.2,100);
        if(!point)blast(at,2.1,75,null);
      }
      if(!point)return;
      hit(d,state.wheelId?138:follow?114:64);
      recoil(d,move,24);
      d.stun=.79;
      d.lift=0;
      if(move.blade)swordFlash(state.yaw,-1,2.45);
      fx.impact(point,move);
      sparks(point,2.2);
      shock=.19;
    };
    message(follow?'Sky breaker':move.blade?'Piercing rush':'Rocket punch',.74);
  }
  function throwDebris(state) {
    if(cooldown.Throw>0)return;
    cooldown.Throw=1.2;
    const d=state.rockAim ? state.rockAim.lock : target(state.yaw,29);
    const forward=direction(state.yaw),right=new V(Math.cos(state.yaw),0,-Math.sin(state.yaw));
    const origin=center().addScaledVector(right,1.42).addScaledVector(forward,.52);
    origin.y=player.y+.11;
    if(blocked(origin.x,origin.z,.33,origin.y))origin.copy(player).addScaledVector(up,.16);
    const lift=center().addScaledVector(right,.82).addScaledVector(up,1.22);
    const aim=d?d.body.position.clone():state.rockAim?.point || center().addScaledVector(forward,16);
    const move={age:0,aim,side:-1,length:.65,contact:.34,throwing:true,reach:d};
    strike=move;
    const chunk=mesh(scene,rockShape,stone,0,0,0,.45,.36,.48);
    chunk.position.copy(origin);
    if(state.wheelId)powers.special.decorate(chunk,'rock');
    world.particles.emitLandingSmoke?.(origin,.61);
    message('Rock Throw',.66);
    carried=chunk;
    move.grab=probes=>{
      const grip=probes[0]?.end ?? lift;
      const t=Math.min(1,move.age/move.contact);
      chunk.position.lerpVectors(origin,grip,T.MathUtils.smoothstep(t,0,.63));
      chunk.rotation.set(t*3,t*5,0);
    };
    move.impact=()=>{
      const dir=(d?.hp?d.body.position:aim).clone().sub(chunk.position).normalize();
      if(state.wheelId)powers.special.kick('rock',chunk.position,.5);
      shots.push({obj:chunk,dir,enemy:false,lock:d,power:state.wheelId?110:49,life:1.6,rock:true,wheelId:state.wheelId});
      carried=null;
    };
  }
  // Extend both arms into a counterweighted wheel. Each half-turn samples
  // its own contacts, so a dodge, obstruction or kill can stop the second hit.
  function cyclone(state) {
    const d=meleeTarget(state);
    const aim=d?d.body.position.clone():center().addScaledVector(direction(state.yaw),3).addScaledVector(up,.35);
    const move={age:0,aim,reach:d,side:1,both:true,cyclone:true,blade:blades};
    prepare(move,state,blades?1.86:1.47,.26,.58);
    move.direction='forward';move.orbit=move.slip=0;
    cooldown.Cyclone=1.4;
    const sweep=final=>probes=>{
      if(state.wheelId){
        powers.special.field('spin',center(),3.3,.38,true);
        powers.special.kick('spin',player,1,final?-1:1);
        blast(center(),3.4,32,null);
      }
      for(const enemy of drones){
        const point=touch(enemy,probes);
        if(!point)continue;
        hit(enemy,(blades?6:0)+(final?33:19));
        recoil(enemy,move,final?7:.32);
        enemy.stun=.63;
        fx.impact(point,move);
        sparks(point,final?1.55:1);
        shock=final?.14:.072;
      }
      if(!final) {
        move.impactAt=move.contact+.285;
        move.impact=sweep(true);
      }
    };
    move.impact=sweep(false);
    message(blades?'Blade cyclone':'Cyclone wheel',move.length);
  }
  const jets=[
    {name:'Port crescent',bank:-.76,pitch:.1,angles:[-.56],time:.38,color:0x35eeff},
    {name:'Reverse edge',bank:.82,pitch:-.16,angles:[.67],time:.4,color:0x996aff},
    {name:'Sky cleaver',bank:.14,pitch:-.52,angles:[1.52],time:.48,color:0xffb346},
    {name:'Horizon shear',bank:-.2,pitch:.38,angles:[-.09,.09],time:.48,color:0x39ffd8},
    {name:'Scissor dive',bank:.63,pitch:.42,angles:[-.81,.81],time:.55,color:0xff578e},
    {name:'Eclipse breaker',bank:-.54,pitch:-.35,angles:[-1.12,0,1.12],time:.94,color:0x60caff}
  ];
  let jetStep=0,jetWindow=0,jetLock=null;
  function bladeFinishReady(){
    return blades && jetStep===5 && jetWindow>0;
  }
  function wormBattle(){return !!drones[0]?.worm}
  function jetSlash(state){
    const step=jetWindow>0?jetStep%6+1:1;
    jetStep=step;
    const jet=jets[step-1],final=step===6;
    jetWindow=jet.time+1.08;
    comboLife=armWindow=0;
    cooldown.J=jet.time;
    const dir=state.flightAim?.clone()||direction(state.yaw);
    const move={jet,age:0,side:jet.bank<0?-1:1,both:step>=3,length:jet.time,contact:jet.time*.49,
      aim:center().addScaledVector(dir,26),finisher:final,salvo:true};
    strike=move;
    message(jet.name,jet.time+.1);
    move.impact=()=>{
      const origin=center(),range=final?38:28,width=final?8:4.8;
      // At contact, correct a near miss within the forward cone. Keep the
      // camera free and leave shots along the worm's spine under manual aim.
      let candidate=null,best=Infinity;
      for(const enemy of drones){
        if(!enemy.hp||enemy.worm)continue;
        const delta=enemy.body.position.clone().sub(origin),distance=delta.length();
        if(distance>range||distance<.1)continue;
        const alignment=delta.normalize().dot(dir);
        const sticky=step>1 && enemy===jetLock;
        const score=(1-alignment)*40+distance*.16-(sticky?4:0);
        if(alignment>(sticky?.72:.84)&&score<best&&clearPath(origin,enemy.body.position)){
          candidate=enemy;best=score;
        }
      }
      jetLock=candidate;
      if(candidate){
        dir.copy(candidate.body.position).sub(origin).normalize();
        move.aim.copy(candidate.body.position);
      }
      sound(step>3?'heavy':'slash',.72,null,.08);
      for(const tilt of jet.angles)fx.emitSlashWave(origin,dir,tilt,final?4.1:2.55,jet.color,true);
      shock=Math.max(shock,final?.22:.066);
      // Sweep the forward corridor, checking the actual spine instead of
      // snapping the slash to the head or damaging enemies behind the pilot.
      const ray=new T.Line3(origin,origin.clone().addScaledVector(dir,range));
      for(const enemy of drones){
        if(!enemy.hp)continue;
        let point=null,index=0;
        if(enemy.worm){
          for(let s=0;s<=range;s+=2){
            const q=origin.clone().addScaledVector(dir,s);
            const seg=world.wormClosest(q);
            if(seg && seg.dist<seg.radius+width){
              point=q;index=seg.index;break;
            }
          }
        }else{
          const q=ray.closestPointToPoint(enemy.body.position,true,new V());
          if(q.distanceTo(enemy.body.position)<width)point=enemy.body.position.clone();
        }
        if(!point||!clearPath(origin,point))continue;
        hit(enemy,[28,32,39,43,54,112][step-1],index,'jetBlade',point);
        sparks(point,final?2:1.25);
        if(final)pulse(point,3.6,cyan);
      }
    };
  }
  function canBufferFinish(){
    return !rush && !diving && !powers.detached &&
      (!strike || (!strike.skill && !strike.finisher && strike.contact && strike.age>=strike.contact));
  }
  function action(code,state) {
    if(health.empty())return;
    if(code==='Finish' && wormBattle())return;
    if(powers.detached && ['J','H','U','Launch','Finish','Vault','Throw','Cyclone','L'].includes(code)){
      message('Palm returning',.35);return;
    }
    const {yaw,flying,grounded}=state;
    if(strike && queue[0]?.code==='Finish' && ['H','J','Launch','Cyclone','Vault'].includes(code))return;
    if(code==='Finish' && strike && canBufferFinish() &&
       (flying ? bladeFinishReady() : grounded&&focusPoints>=50)){
      queue.length=0;queue.push({code,state});return;
    }
    if(code==='Finish'&&!strike){
      if(flying&&bladeFinishReady()){jetSlash(state);return}
    }
    if(flying&&['Launch','Finish','Throw','Cyclone','Vault','L','R'].includes(code)){
      message('Fold wings with F for ground moves',.75);return;
    }
    if(code==='G') {
      if(wave<0){message('Defeat the rift prowlers first');return;}
      if(wave) {end('Training ended');return;}
      score=0; wave=1;focusPoints=25;
      health.heal(100);
      for(const k in cooldown)cooldown[k]=0;
      spawn(yaw);
      return;
    }
    if(diving)return;
    if(code==='Heal') {
      if(focusPoints<20){message('Build 20 focus to heal');return;}
      if(health.full?.()){message('Health full');return;}
      const points=Math.min(50,focusPoints);
      health.heal(points);focusPoints-=points;message('Repair  +'+Math.round(points));
      return;
    }
    if(code==='Suit') {
      if(surge>0 || focusPoints<35){message(surge>0?'Overdrive active':'Build 35 focus for overdrive');return;}
      focusPoints-=35;surge=6;guard=1.4;message('Overdrive  ·  6 s');
      emit(center(),18);return;
    }
    if(blades && (code==='H'||code==='Launch'))code='J';
    // Keep a single directional follow-up from late windup through recovery.
    // Stopping clicks always stops cleanly right after the current swing finishes!
    if (strike && ['H','J','U','K','L','Launch','Finish','Throw','Cyclone','Vault'].includes(code)) {
      const remaining = strike.length - strike.age;
      const buffer=strike.blade ? Math.max(.20,strike.length-(strike.contact??strike.length)*.8) : .20;
      if (remaining <= buffer && (!cooldown[code] || (strike.blade && (code==='H' || code==='J')) || cooldown[code]<=remaining+1e-6 || code==='U' && strike.tech?.launch)) {
        queue.length = 0;
        queue.push({code,state,side:state.side,back:state.back,forward:state.forward});
      }
      return;
    }
    if(rush)return;
    // Follow a launcher with the existing vertical rush when another ordinary
    // attack is tapped. Never pull a pilot out of flight or through cover.
    if(!flying && airLink>0 && cooldown.U<=0 && comboLock?.hp>0 &&
       ['H','J','Launch','Vault','Cyclone'].includes(code)){
      const pos=comboLock.body.position;
      if(pos.y>player.y+2.3 && pos.distanceTo(player)<12 && clearPath(center(),pos)){
        rocketPunch(state,comboLock);return;
      }
    }
    if(code==='B') {
      jetWindow=0;
      blades=!blades;
      weapon.hidden=!blades;
      comboLife=0;
      message(blades?'Blades deployed  ·  J to slash':'Fists ready',.9);
      return;
    }
    if(code==='Cyclone' || code==='Vault'){
      if(flying || cooldown[code]>0)return;
      resetHands();comboLife=0;
      if(code==='Cyclone')cyclone(state);
      else {
        cooldown.Vault=1.05;
        strikeRoute({...state,side:0,forward:true,back:false},vault);
      }
      return;
    }
    if(code==='Launch' || code==='Finish'){
      if(flying){message('Fold the wings with F first');return;}
      strikeRoute(state,code==='Launch'?launcher:finisher);return;
    }
    if(code==='Throw'){
      if(flying){message('Fold the wings with F first');return;}
      throwDebris(state); return;
    }
    // Block invisible no-animation fist/hand melee attacks while wings are deployed in Rocket/Glider flight!
    if(flying && !blades && ['H','J','U','L'].includes(code)){
      message('Wings active  ·  Scroll for Wing Guns or B for Wing Blades',.95);
      return;
    }
    if(flying && blades && code==='U'){
      code='J';
    }
    if(!(code in cooldown))return;
    if(code==='H' && state.flying)code='J';
    if(cooldown[code]>0)return;
    if(code==='U'){rocketPunch(state);return;}
    if(code==='H'){strikeRoute(state);return;}
    const p=center(), f=direction(yaw), right=new V(Math.cos(yaw),0,-Math.sin(yaw));
    if(code==='J') {
      if(flying){resetHands();jetSlash(state);return}
      const finisher=links>=2 && handWindow>0;
      resetHands();
      if(blades)combo=comboLife>0?combo%6+1:1;
      else if(finisher)combo=6;
      else {
        const prevCombo=combo;
        combo=1+Math.floor(Math.random()*6);
        if(combo===prevCombo)combo=combo%6+1;
      }
      comboLife=1.35;
      const both=combo===3 || combo===6;
      const route=routeOf(state);
      const arm=armRoutes[route][combo-1];
      const d=meleeTarget(state);
      const aim=d?d.body.position.clone():p.clone().addScaledVector(f,9.5).addScaledVector(up,.2);
      const mixCyclone = !blades && !flying && (combo===4 || (combo===6 && Math.random()<.65));
      const move={age:0,aim,side:combo===2?-1:1,both,finisher,reach:d,blade:blades && !flying,cyclone:mixCyclone};
      move.arm=arm;
      if(blades && combo===2)move.both=true;
      move.side=arm.side;
      move.tech=armFlight(arm);
      if(blades && !move.tech && (combo===4 || combo===6 || !grounded)){
        move.tech=armFlight({...arm,spin:arm.spin||arm.side,hop:.28,bank:arm.side*.36});
      }
      prepare(move,state,move.blade?1.95:arm.hop?1.4:1.54,arm.contact+(move.blade?.044:0),arm.recovery);
      move.direction=route;
      move.orbit=move.slip*(arm.orbit ?? .43);
      comboLife=armWindow=move.length+.67;
      armRoute=route;
      cooldown.J=move.length;
      move.impact=probes=>{
        if(!d && !move.blade){
          const worm=drones.find(enemy=>enemy.worm&&enemy.hp>0);
          const contact=worm&&touch(worm,probes);
          if(contact){hit(worm,both?56:28);fx.impact(contact,move);sparks(contact,1.4)}
          return;
        }
        const point=touch(d,probes);
        if(move.blade) {
          // Only an edge that actually intersects the target deals damage.
          for(const enemy of drones) {
            const at=touch(enemy,probes);
            if(!at)continue;
            if(arm.slam){
              const floor=at.clone();floor.y=player.y;
              world.particles.emitLandingSmoke?.(floor,both?1.2:.7);
            }
            hit(enemy,finisher?95:both?58:32);
            recoil(enemy,move,both?5.5:2.1);
            enemy.stun=.46;
            fx.impact(at,move);
            sparks(at,both?1.52:1);
            shock=both?.14:.078;
            if(arm.launch && enemy.hp>0){
              enemy.lift=.49;enemy.stun=.93;enemy.recoil=null;airLink=1.3;cooldown.U=0;
              message('Air launch  ·  U to chase',1);
            }
          }
        } else if(point) {
          if(arm.slam){
            const floor=point.clone();floor.y=player.y;
            world.particles.emitLandingSmoke?.(floor,both?1.2:.7);
          }
          if(both) blast(d.body.position,finisher?4.8:3.1,finisher?88:56,null);
          else hit(d,28);
          recoil(d,move,both?11:2.6);
          d.stun=both?.62:.46;
          fx.impact(point,move);
          sparks(point,both?1.92:1.16);
          shock=both?.158:.096;
          if(arm.launch && d.hp>0){
            d.lift=.49;d.stun=.93;d.recoil=null;airLink=1.3;cooldown.U=0;
            message('Air launch  ·  U to chase',1);
          }
        }
      };
      const label=move.blade ? arm.cut : arm.name;
      message((finisher?'Sync  ·  ':'')+label,move.length+.18);
    }
    if(code==='K') {
      cooldown.K=flying?1.6:2.25;
      const d=target(yaw,46);
      const salvo={age:0,aim:d?d.body.position.clone():p.clone().addScaledVector(f,4),
        both:true,salvo:true,side:1,length:.48,contact:.19};
      const fire=probes=>{
        for(const [i,s] of [-1,1].entries()){
          const a=probes[i]?.end || center().addScaledVector(right,s*(flying?1.36:.68));
          projectile(a,f.clone().addScaledVector(right,s*.24).normalize(),false,d,state.wheelId?76:flying?53:39,state.wheelId);
          if(state.wheelId)powers.special.kick('rockets',a,.5,s);
          emit(a,5);
        }
      };
      strike=salvo;
      if(flying)fire([]);
      else salvo.impact=fire;
      message(flying?'Wing salvo':'Twin rockets',.7);
    }
    if(code==='L') {
      const d=target(yaw,28);
      if(!d){message('Face a drone within 28 m');return;}
      cooldown.L=3;
      d.pull=.44; d.stun=1.34; d.lift=0; d.recoil=null;
      d.destination=p.clone().addScaledVector(f,1.38).addScaledVector(up,.38);
      strike={age:0,aim:d.body.position.clone(),side:-1,length:.54,contact:.137,pull:true};
      if(state.wheelId){
        powers.special.kick('pull',player);
        powers.special.bolt('pull',p,d.body.position,.19,.46);
        powers.special.field('pull',d.body.position,1.3,.49,true);
      }
      hit(d,state.wheelId?49:12); message('Magnetic pull',.7);
    }
    if(code==='X') {
      guard=1.45; cooldown.X=4.5;
      message('Reflect active',1.35);
    }
    if(code==='Q') {
      strike=null;queue.length=0;
      evade=.32;  cooldown.Q=1.3;
      state.dash();
      streak(p,p.clone().addScaledVector(f,-2.5),cyan,.32,.26);
    }
    if(code==='R') {
      if(grounded){message('Jump or fly first');return;}
      strike=null;queue.length=0;
      diving=true;cooldown.R=2;
      state.dive();
      message('Meteor dive',.8);
    }
  }
  function land(hyper) {
    if(diving||hyper){
      const p=player.clone().addScaledVector(up,.65);
      blast(p,diving?10:6,diving?118:66,null);
      shock=.23; diving=false;
    }
  }

  // Stagger threats so small melee enemies strictly attack ONE BY ONE with a clean telegraph!
  let volleyDelay=0,meleeDelay=0,grace=0,activeMelee=null;
  function windup(d,p){
    activeMelee=d;
    const a=d.body.position,dir=p.clone().sub(a).normalize();
    d.ram={from:a.clone(),to:p.clone().addScaledVector(dir,-.78),dir,age:0};
    if(d.monster)sound(d.crown?'roar':'growl',d.crown?.58:.42,a,.35);
  }
  function ranged(d,p,dt){
    const a=d.body.position;
    d.cast-=dt;
    const target=d.mark;
    if(d.cast>0){
      if(d.cast>.37)target.lerp(p,.17);
      if(d.trace<=0){
        streak(a,target,d.slot%2?amber:cyan,.025,.09);
        d.trace=.07;
      }
      d.trace-=dt;
      return;
    }
    if(d.monster)d.spitKick=1;
    const dir=target.clone().sub(a).normalize();
    const fan=d.crown?2:d.slot%3===1?1:0;
    for(let j=-fan;j<=fan;j++){
      const heading=dir.clone().applyAxisAngle(up,j*.18);
      projectile(a.clone(),heading,true,d,d.crown?15:10);
      const bolt=shots[shots.length-1];
      bolt.speed=d.crown?18:14;bolt.tint=d.slot%2?amber:cyan;
      bolt.obj.material=d.slot%2?gold:plasma;
      bolt.obj.scale.set(.18,.18,.46);
      mesh(bolt.obj,ring,scarlet,0,0,-.3,1.42,1.42,.38);
    }
    pulse(a,.92,cyan);
    d.mark=null;d.fire=d.crown?1.42:2.5+d.slot*.17;
  }
  function ram(d,dt,p) {
    const attack=d.ram;
    attack.age+=dt*(d.chainIndex>0?1.48:1);
    const t=attack.age;
    const ready=T.MathUtils.smoothstep(t,0,.32);
    const drive=T.MathUtils.smoothstep(t,.39,.565);
    const release=T.MathUtils.smoothstep(t,.58,.94);
    const next=attack.from.clone().addScaledVector(attack.dir,-.39*ready*(1-drive));
    next.lerp(attack.to,drive*(1-release));
    if(d.monster){
      // Load the outside foreleg, drive to the existing contact point, then
      // recover on an arc. Preserve the original hit time and dodge window.
      const side=d.chainIndex>=2?0:d.chainIndex%2?1:-1;
      const across=side*(.23*ready*(1-drive)-.34*Math.sin(Math.PI*release));
      next.x+=attack.dir.z*across;
      next.z-=attack.dir.x*across;
      next.y+=(d.chainIndex>=2?.54:.16)*Math.sin(Math.PI*drive)
        +.12*Math.sin(Math.PI*release);
    }else next.y+=.14*ready*(1-drive);
    if(clearPath(d.body.position,next) && !blocked(next.x,next.z,.46,next.y))d.body.position.copy(next);
    d.body.rotateX((d.monster?.56:1)*(.32*ready-.56*drive+.24*release));
    if(t>=.56 && !attack.done) {
        if(d.monster)sound(d.chainIndex?'bite':'claw',.62,d.body.position,.23);
      attack.done=true;
      if(d.monster){
        const side=d.chainIndex%2?1:-1;
        const across=new V(attack.dir.z,0,-attack.dir.x).multiplyScalar(side*.89);
        const tip=d.body.position.clone().addScaledVector(attack.dir,.67);
        streak(tip.clone().add(across),tip.clone().sub(across),d.chainIndex?amber:cyan,.14,.18);
        if(d.chainIndex>=2)pulse(tip,2.7,amber);
      }
      if(d.monster)world.impacts.damage(d.body.position,1.6,28);
      const near=d.body.position.distanceTo(p)<(d.chainIndex>=2?2.4:1.45);
      if (near && clearPath(p,d.body.position) && guard>0) {
        hit(d,48);
        recoil(d,{both:true,side:1},12);
        d.stun=.68;
        sparks(d.body.position,1.45);
        shock=.13;
        message('Counter +48',.66);
      } else if((evade>0 || airEvade>0) && !rush && d.body.position.distanceTo(p)<5.5) {
        dodgeLink=1.22;cooldown.U=0;
        message('Perfect dodge  ·  U to counter',1);
      } else if(near && evade<=0 && airEvade<=0 && clearPath(p,d.body.position)) {
        const damage=d.monster?(d.chainIndex>=2?19:d.elite?14:9):d.elite?19:12;
        if(d.monster&&grace>0)return;
        if(d.monster)grace=.33;
        health.hurt(damage); hurtTime=.29; shock=.122;
        message('−'+damage+' HP',.5);
      }
    }
    if(t>=.94 && d.ram===attack){
      d.ram=null;
      if(d.monster && d.chainIndex+1<(d.crown||d.slot%3===0?3:2) && d.body.position.distanceTo(p)<3.8 && !health.empty()){
        d.chainIndex++;windup(d,p);
      } else if(activeMelee===d) {
        activeMelee=null;
        meleeDelay=0.58;
      }
    }
  }

  function update(dt,time,yaw) {
    const p=center();
    for(const k in cooldown)cooldown[k]=Math.max(0,cooldown[k]-dt);
    powers.update(dt);
    guard-=dt; evade-=dt;
    const avoiding=evade>0 || airEvade>0;
    airEvade=Math.max(0,airEvade-dt);
    // Hold the fifth link until the sixth strike, landing, an arm swap or battle reset.
    if(!bladeFinishReady())jetWindow=Math.max(0,jetWindow-dt);
    lockTime=Math.max(0,lockTime-dt);
    comboLife-=dt; stanceTime-=dt; hurtTime-=dt;
    airLink-=dt; dodgeLink-=dt; hitTime-=dt;
    counter.hidden=hitTime<=0||hitCount<2||!wave;
    if(rush){
      const rear=p.clone().sub(rush.aim).normalize();
      for(const s of [-1,1]){
        const start=p.clone().addScaledVector(new V(rear.z,0,-rear.x),.54*s);
        streak(start,start.clone().addScaledVector(rear,1.5),amber,.093,.13);
      }
    }
    surge=Math.max(0,surge-dt);
    if(focusMeter) {
      focusMeter.hidden=!wave;
      focusMeter.textContent=surge ? 'OVERDRIVE   '+surge.toFixed(1)+' s' : 'FOCUS   '+Math.floor(focusPoints)+' / 100';
      focusMeter.style.setProperty('--focus',focusPoints+'%');
    }
    handWindow-=dt;
    if(handWindow<=0 && handStep)resetHands();
    if(jetWindow>0 && blades){
      chain.hidden=false;
      chain.textContent='ROCKET BLADES   '+jetStep+'/6   ›   '+(jetStep===5?(wormBattle()?'LMB  Eclipse Breaker':'2  Finish'):jets[jetStep%6].name);
      chain.style.setProperty('--remaining',100*jetWindow/(jets[jetStep-1].time+1.08)+'%');
    }else if(comboLife>0 && armWindow && !strike?.salvo){
      chain.hidden=false;
      const key={neutral:'J',left:'A + J',right:'D + J',back:'S + J',forward:'W + J'}[armRoute];
      const next=armRoutes[armRoute][combo%6];
      chain.textContent=key+'   '+combo+'/6     ›    '+(blades?next.cut:next.name);
      chain.style.setProperty('--remaining',100*comboLife/armWindow+'%');
    } else if(handWindow>0){
      chain.hidden=false;
      const direction=({neutral:'FREE',left:'A',right:'D',back:'S',forward:'W'})[lastRoute];
      chain.textContent=direction+'   '+handStep+'/4     ›    '+routes[lastRoute][handStep%4].name;
      chain.style.setProperty('--remaining',100*handWindow/windowLength+'%');
    } else chain.hidden=true;
    shock=Math.max(0,shock-dt); noticeLife-=dt;
    if(noticeLife<=0)notice.hidden=true;
    shield.visible=guard>0;
    shield.position.copy(p);
    shield.rotation.y=time*1.6;
    if(strike) {
      // Hold a confirmed connection for a few milliseconds without pausing
      // the camera, other enemies, movement or the rest of the world.
      const hold=Math.min(dt,strike.hold||0);
      strike.hold=(strike.hold||0)-hold;
      strike.age+=dt-hold+(strike.carry||0);
      strike.carry=0;
      if(strike.reach?.hp>0 && strike.impact)strike.aim.copy(strike.reach.body.position);
      const contact=strike.impactAt ?? strike.contact;
      if(strike.descent && !strike.launched && strike.age>=contact*.26){
        strike.launched=true;
        sound('air',.45,null,.14,.55);
      }
      if(strike.blade && !strike.waveSent && strike.age >= contact) {
        strike.waveSent = true;
        const fwd = strike.reach?strike.aim.clone().sub(center()).normalize():direction(yaw);
        const wOrigin = center().addScaledVector(fwd, 1.2).add(new V(0, 0.08, 0));
        const tilt = strike.both ? 0 : Math.atan2(strike.arm?.lift??.4,Math.abs(strike.arm?.sweep??1))*strike.side;
        const wavePower = strike.finisher ? 1.55 : strike.both ? 1.32 : 0.96;
        const waveColor = strike.both ? 0xa378ff : (strike.direction === 'forward' ? 0xffae3a : 0x3bf6ff);
        if(strike.descent){
          const angle=strike.tech.spinFinish?.74:1.44;
          fx.emitSlashWave(wOrigin,fwd,-angle,2.1,cyan);
          fx.emitSlashWave(wOrigin,fwd,angle,2.1,0xffbd63);
        }else fx.emitSlashWave(wOrigin, fwd, tilt, wavePower, waveColor);
        if (strike.both) shock = Math.max(shock, 0.16);
      }
      if(strike.impact && strike.age+1e-6>=contact) {
        // Sample the exact contact frame even at low frame rates. The rig
        // updates later this frame and resolves it once, after both IK passes.
        strike.carry=Math.max(0,strike.age-contact);
        strike.age=contact;
      }
      // Link after impact, while the follow-through still has momentum.
      // Inverted moves finish their rotation before the next takeoff.
      const next=queue[0]?.code;
      if(strike.blade && !strike.skill && next && !strike.impact && !strike.hold && (strike.arm || strike.tech || strike.hand)
          && strike.age>=Math.max(strike.contact+.105,strike.length*((strike.tech?.hop || strike.cyclone) ? .91 : .72))
          && (next==='H'||next==='J'||!(cooldown[next]>0))){
        if(strike.hand || (strike.tech && !strike.arm))cooldown.H=0;
        if(strike.arm)cooldown.J=0;
        strike=null;
      }else if(strike.age+1e-6>=strike.length)strike=null;
    }
    if(!strike && queue.length){
      const {code,state,side,back,forward}=queue.shift();
      if(cooldown[code]<.001)cooldown[code]=0;
      action(code,{...state,yaw,side,back,forward});
    }
    for(let i=effects.length-1;i>=0;i--) {
      const e=effects[i];
      e.age+=dt;
      const t=Math.min(1,e.age/e.life);
      e.update(e.obj,t);
      if(!e.shared)e.obj.material.opacity=1-t;
      if(t>=1){
        if(!e.shared || !shots.some(s=>s.obj===e.obj))scene.remove(e.obj);
        if(!e.shared)e.obj.material.dispose();
        effects.splice(i,1);
      }
    }
    // As the front sentry falls, another one comes within boxing range.
    numbers.update(dt);
    grace-=dt;volleyDelay-=dt;meleeDelay-=dt;
    const lead=drones.find(d=>d.hp>0);
    for(const d of drones) {
      if(!d.hp)continue;
      if(d.worm){
        if(!health.empty())d.worm(dt,p,avoiding,guard>0,amount=>{
          health.hurt(amount);hurtTime=.29;shock=.17;
            sound('clang',.58);message('Hour Eater   −'+amount+' HP',.6);
        });
        continue;
      }
      const front=d===lead;
      const a=d.body.position;
      d.flash-=dt; d.stun-=dt;
      if(!d.monster){
      d.core.material=d.flash>0?plasma:armor;
      d.halo.rotation.z=time*2;
      d.halo.rotation.y=Math.sin(time*2+d.phase)*.56;
      }
      const look=p.clone();look.y=a.y;
      if(d.monster){
        const facing=Math.atan2(look.x-a.x,look.z-a.z);
        d.heading??=facing;
        const deltaYaw=Math.atan2(Math.sin(facing-d.heading),Math.cos(facing-d.heading));
        // A committed lunge can no longer swivel instantly as the hero dodges.
        const speed=d.ram?3.8:d.beam?5.2:8.5;
        d.heading+=T.MathUtils.clamp(deltaYaw*(1-Math.exp(-dt*14)),-speed*dt,speed*dt);
        d.body.rotation.set(0,d.heading,0,'YXZ');
        d.bank=T.MathUtils.clamp(deltaYaw,-1,1);
      }else d.body.lookAt(look);
      d.roll=(d.roll||0)*Math.exp(-dt*9);
      d.pitch=(d.pitch||0)*Math.exp(-dt*9);
      d.body.rotateZ(d.roll);
      d.body.rotateX(-d.pitch);
      const distance=a.distanceTo(p);
      const fromX=a.x,fromZ=a.z;
      if(d.mark){
        ranged(d,p,dt);
      } else if(d.ram) {
        ram(d,dt,p);
      } else if(d.recoil && d.recoil.lengthSq()>.04 && !(d.lift>0)){
        const dest=a.clone().addScaledVector(d.recoil,dt);
        if(blocked(dest.x,dest.z,.52,dest.y)){
          if(d.recoil.lengthSq()>25){hit(d,20);message('Wall impact',.45);}
          d.recoil=null;
        } else {
          a.copy(dest);d.recoil.multiplyScalar(Math.exp(-(d.recoil.lengthSq()>25?5:9)*dt));
        }
      } else if(d.lift>0){
        d.lift-=dt;
        a.y+=dt*12*Math.max(0,d.lift)/.49;
      } else if(d.pull>0) {
        d.pull-=dt;
        const dest=a.clone().lerp(d.destination,1-Math.exp(-dt*9));
        if(!blocked(dest.x,dest.z,.38,dest.y))a.copy(dest);
        if(Math.random()<dt*22)emit(a,2);
      } else if(d.stun<=0 && !(d.heavy && d.impact>0)) {
        const delta=p.clone().sub(a); delta.y=0;delta.normalize();
        if(d.beam){
          const angle=time*.46+d.phase;
          // Sunwings bank between independent altitude decisions.
          d.survey=(d.survey??.85)-dt;
          if(d.survey<=0){
            d.survey=1.6+.65*Math.random();
            d.altitude=Math.max(8,p.y+3+Math.random()*6);
          }
          const dest=new V(p.x+12*Math.cos(angle),(d.altitude??9)+Math.sin(time*1.85),p.z+11*Math.sin(angle));
          const next=a.clone().add(dest.sub(a).clampLength(0,dt*13));
          if(!blocked(next.x,next.z,.72,next.y))a.copy(next);
          else if(a.y<Math.max(15,d.altitude||9)+8)a.y+=6*dt;
          const incline=Math.atan2(a.y-p.y,Math.hypot(a.x-p.x,a.z-p.z));
          d.incline=T.MathUtils.damp(d.incline||0,incline,9,dt);
          d.body.rotateX(d.incline);
          d.beam.update(dt,player,p,blocked,world,()=>{
            if(avoiding){message('Beam evaded',.58);return}
            if(guard>0){message('Beam blocked',.58);return}
            health.hurt(18);hurtTime=.29;shock=.15;message('Sunfire   −18 HP',.65);
          });
        }else if(d.monster){
          // Non-projectile melee enemies strictly take turns (ONLY ONE attacks at a time)!
          // Others circle/prowl patiently outside melee swing radius until activeMelee clears.
          const isTurn = !activeMelee || activeMelee === d || !activeMelee.hp || !activeMelee.ram;
          if (activeMelee && (!activeMelee.hp || !activeMelee.ram)) activeMelee = null;
          // Even the last melee hunter must be able to answer a flying player.
          const above=p.y-a.y>2.35;
          const rangedRole = above || (d.slot % 3 !== 0 && drones.length > 1 && distance > 4.2);
          const spacing = p.y > a.y + 3 ? 5 + d.slot * 1.65 : (rangedRole ? (d.slot === 1 ? 7.8 : 10.6) : (isTurn ? 1.68 : 4.6 + (d.slot % 3) * 0.9));
          const planar = Math.hypot(a.x - p.x, a.z - p.z);
          if(planar<.01)delta.set(Math.cos(d.phase),0,Math.sin(d.phase));
          const speed = T.MathUtils.clamp((planar - spacing) * 3, (rangedRole || !isTurn) ? -3.5 : 0, d.crown ? 8 : 6.8 + 0.42 * (d.slot % 4));
          const pos = a.clone().addScaledVector(delta, speed * dt);
          if (rangedRole || !isTurn) {
            const strafe = (d.slot % 2 ? 1 : -1) * dt * (isTurn ? 2.65 : 2.35);
            pos.x += delta.z * strafe;
            pos.z -= delta.x * strafe;
          }
          for (const other of drones) {
            if (other === d) continue;
            const away = a.clone().sub(other.body.position);
            away.y = 0;
            if (away.lengthSq() < 5.2) pos.addScaledVector(away.normalize(), dt * 4.4);
          }
          if (!blocked(pos.x, pos.z, 0.44, a.y)) a.copy(pos);
          else if (!blocked(pos.x, a.z, 0.44, a.y)) a.x = pos.x;
          else if (!blocked(a.x, pos.z, 0.44, a.y)) a.z = pos.z;
          else {
            const side = (d.slot % 2 ? 1 : -1) * dt * 3;
            if (!blocked(a.x + delta.z * side, a.z - delta.x * side, 0.44, a.y)) {
              a.x += delta.z * side;
              a.z -= delta.x * side;
            }
          }
          d.nextCall=(d.nextCall??3)-dt;
          if(d.nextCall<=0 && distance<52){
            d.nextCall=8+Math.random()*6;
            d.call=.8;
            sound('roar',.83,a,2.35,1.85);
          }
          d.fire -= dt;
          if (d.fire <= 0 && distance < 42 && clearPath(a, p)) {
            if (!rangedRole && distance < 3.0 && meleeDelay <= 0 && !activeMelee) {
              d.chainIndex = 0;
              windup(d, p);
              d.fire = d.crown ? 0.95 : 1.06 + d.slot * 0.11;
            } else if (rangedRole && volleyDelay <= 0) {
              d.mark = p.clone();
              d.cast = d.crown ? 0.62 : 0.85;
              d.trace = 0;
              volleyDelay = 0.82;
              sound('growl', .62, a, .45, 1.1);
            }
          }
        }else{
        const isTurn=!activeMelee || activeMelee===d || !activeMelee.hp || !activeMelee.ram;
        if(activeMelee && (!activeMelee.hp || !activeMelee.ram))activeMelee=null;
        const speed=T.MathUtils.clamp((distance-(front?(d.elite?1.59:1.45):7))*1.65,-3,12);
        const side=Math.cos(time*1.32+d.phase)*(front?.36:1.74);
        const dest=a.clone().addScaledVector(delta,speed*dt);
        dest.x+=delta.z*side*dt; dest.z-=delta.x*side*dt;
        dest.y=T.MathUtils.damp(a.y,p.y+.39+(front?0:d.slot*.35)+Math.sin(time*2+d.phase)*(front?.12:.39),3,dt);
        if(!blocked(dest.x,dest.z,.43,dest.y))a.copy(dest);
        else a.y+=dt*4;
        // Reacquire after the player flies out of the encounter area.
        if(distance>49 || a.y>p.y+20) {
          const dest=p.clone().addScaledVector(direction(yaw),10+d.slot*2);
          dest.y+=3+d.slot;
          if(!blocked(dest.x,dest.z,.5,dest.y)){a.copy(dest);emit(a);d.fire=2;}
        }
        d.fire-=dt;
        if(d.fire<.68 && !d.aim && front && isTurn && !activeMelee && meleeDelay<=0 && distance<2.7 && clearPath(a,p)) {
          // Telegraph a short body check — strictly ONE melee attacker at a time!
          activeMelee=d;
          const to=p.clone().addScaledVector(delta,-.91);
          to.y+=.21;
          d.ram={from:a.clone(),to,dir:delta,age:0};
          d.fire=d.elite?1.35:2.1;
        } else if(d.fire<.68&&!d.aim)d.aim=p.clone();
        if(d.fire<=0) {
          projectile(a.clone(),d.aim.clone().sub(a).normalize(),true,d,d.elite?17:10);
          d.fire=d.elite?1.7:3.05; d.aim=null;
        }
      }
      }
      if(d.monster){
        if(!d.beam && !d.ram && !(d.lift>0 || d.pull>0)){
          const floor=world.getTerrainHeight(a.x,a.z)+(d.crown?1.67:.98);
          if(a.y>floor && d.fall>4 && a.y-floor<=(d.fall+26*dt)*dt)d.landing=Math.min(1,d.fall/10);
          d.fall=a.y>floor?(d.fall||0)+26*dt:0;
          a.y=Math.max(floor,a.y-d.fall*dt);
        }
        if(d.crown)d.crown.rotation.z=time*.88;
        const mix=1-Math.exp(-dt*15);
        const phase=d.ram?.age||0;
        const attack=T.MathUtils.smoothstep(phase,.29,.49)*(1-T.MathUtils.smoothstep(phase,.58,.91));
        const wind=T.MathUtils.smoothstep(phase,0,.32)*(1-T.MathUtils.smoothstep(phase,.36,.53));
        const side=d.chainIndex>=2?0:d.chainIndex%2?1:-1;
        d.twist=T.MathUtils.lerp(d.twist||0,side*(wind-attack),mix);
        d.body.rotateY(.47*d.twist);
        d.body.rotateZ(.18*d.twist);
        d.leap=T.MathUtils.lerp(d.leap||0,d.chainIndex>=2?.68*attack:0,mix);
        d.slash=T.MathUtils.lerp(d.slash||0,attack,mix);
        d.stride=T.MathUtils.lerp(d.stride||0,!d.beam&&!d.ram&&!d.mark?Math.min(1,Math.hypot(a.x-fromX,a.z-fromZ)/Math.max(.001,dt*4)):0,mix);
        d.impact=Math.max(0,(d.impact||0)-dt);
        const hSign=d.hurtDir||1;
        const t=1-d.impact/(d.hitDuration||1);
        const ease=T.MathUtils.smoothstep;
        const flinch=ease(t,0,.16)*(1-ease(t,.18,.9));
        const fall=d.heavy?ease(t,.13,.47)*(1-ease(t,.63,1)):0;
        if(d.heavy && t>=.47 && t-dt/d.hitDuration<.47 && !d.beam)
          world.particles.emitLandingSmoke?.(a,.8);
        d.body.rotateX(-.44*flinch+.18*fall);
        d.body.rotateZ(hSign*(.22*flinch+fall*(d.beam?.65:1.04)));
        d.call=Math.max(0,(d.call||0)-dt);
        const call=d.ram||d.mark||d.impact?0:Math.sin(Math.PI*d.call/.8);
        d.landing=(d.landing||0)*Math.exp(-dt*9);
        // Brace under the descending fighter, then let the normal hit reaction take over.
        const brace=strike?.descent && strike.impact && strike.reach===d
          ? .74*ease(strike.age/strike.contact,.42,.94)*(1-ease(distance,2.4,4)) : 0;
        d.wind=T.MathUtils.damp(d.wind||0,wind+brace,22,dt);
        d.gait=T.MathUtils.damp(d.gait||0,d.impact?0:d.stride,18,dt);
        d.spitKick=(d.spitKick||0)*Math.exp(-dt*10);
        const cast=d.mark?1-T.MathUtils.smoothstep(d.cast,0,d.crown?.62:.85):0;
        d.pose(time+d.phase,d.leap,d.slash,d.gait,d.flash>0,d.beam?1:0,d.twist,flinch,fall,call,{
          dt,chain:d.chainIndex,wind:d.wind,land:d.landing,bank:d.bank,charge:d.beam?.charge??cast,kick:d.beam?.kick??d.spitKick
        });
        continue;
      }
      const warning=d.ram && d.ram.age<.54;
      d.eye.material=d.aim || warning?gold:scarlet;
      d.halo.scale.setScalar(warning?.67+.07*Math.sin(d.ram.age*32):d.aim?.78:.64);
      const fold=d.ram ? Math.sin(Math.min(1,d.ram.age/.94)*Math.PI) : 0;
      d.pods.forEach((pod,i)=>{
        pod.rotation.z=(i?1:-1)*(-.41+.07*Math.sin(time*3+d.phase)+fold*.76);
        pod.rotation.x=-.2+.9*fold;
      });
      if(d.aim)streak(a,d.aim,red,.019,.065);
    }
    for(let i=shots.length-1;i>=0;i--){
      const s=shots[i], a=s.obj.position;
      s.life-=dt;
      if(!s.enemy&&s.lock?.hp>0){
        s.dir.lerp(s.lock.body.position.clone().sub(a).normalize(),1-Math.exp(-dt*14)).normalize();
      }
      const old=a.clone();
      a.addScaledVector(s.dir,dt*(s.speed||(s.enemy?9:30)));
      if(s.tint)streak(old,a,s.tint,.11,.135);
      if(s.rock){s.obj.rotation.x+=dt*13;s.obj.rotation.z+=dt*9;}
      else s.obj.lookAt(a.clone().add(s.dir));
      if(s.wheelId)powers.special.trail(s.wheelId,old,a);
      const path=new T.Line3(old,a);
      const near=q=>path.closestPointToPoint(q,true,new V()).distanceTo(q);
      let done=s.life<=0||(s.wheelId && a.y<=.08)||blocked(a.x,a.z,.08,a.y)||!clearPath(old,a);
      if(!done&&s.enemy&&near(p)<(guard>0?1.6:.78)) {
        if(guard>0){
          sparks(a,1.14);
          const liveLock=s.lock?.hp>0 ? s.lock : null;
          const returnPath=liveLock ? liveLock.body.position.clone().sub(a).normalize() : s.dir.clone().negate().normalize();
          projectile(a.clone(),returnPath,false,liveLock,48);
          message(s.tint?'Shard reflected':'Rocket reflected',.65);
        } else if(avoiding && !rush){
          dodgeLink=1.22;cooldown.U=0;
          message('Perfect dodge  ·  U to counter',1);
        } else if(!avoiding && (!s.tint||grace<=0)) {
          if(s.tint)grace=.33;
          health.hurt(s.power); shock=.118; hurtTime=.29;
          message('−'+s.power+' HP',.46);
        }
        done=true;
      } else if(!done&&!s.enemy){
        streak(old,a,amber,.072,.12);
        let victim=drones.find(d=>d.hp&&near(d.body.position)<(d.worm?5.7:d.elite?1.16:.91));
        let hitPos=victim?.body.position;
        if(!victim && world.wormClosest){
          const wormD=drones.find(d=>d.worm&&d.hp>0);
          const seg=wormD?world.wormClosest(a):null;
          if(wormD && seg && seg.dist<=seg.radius+1.1){
            victim=wormD;hitPos=seg.point.clone();
          }
        }
        if(victim){blast(hitPos,2.65,s.power,amber);sound('blast',.65,hitPos,.24);done=true;}
      }
      if(done) {
        scene.remove(s.obj);shots.splice(i,1);
        if(s.wheelId)powers.special.impact(s.wheelId,a,s.rock?1.8:1.52);
        if(!s.enemy){emit(a,6);world.impacts.damage(a,3,s.wheelId?120:72);}
      }
    }
    if(!wave)return;
    if(health.empty()){
      if(wave<0)return;
      end('DEAD  ·  '+score+' pts  ·  G to retry');
      return;
    }
    for(let i=drones.length-1;i>=0;i--)if(!drones[i].hp)drones.splice(i,1);
    if(!drones.length) {
      nextWave+=dt;
      if(nextWave>1.75) {
        if(wave<0){end();return;}
        if(wave===3){end('City secured  ·  '+score+' pts');health.heal(100);return;}
        nextWave=0;wave++;spawn(yaw);
      }
    }
    hud.hidden=false; hints.hidden=true;
    const finishSlot=hud.querySelector('#finish-slot');
    if(finishSlot.hidden!==wormBattle())finishSlot.hidden=wormBattle();
    const boss = drones.find(d=>d.crown);
    const label = drones[0]?.worm?drones[0].tell:boss?'COLLECTOR   ◆   '+boss.hp+' / '+boss.max+(boss.crown.visible?'   ◆   CROWN':''):wave<0?'DEFEND THE CITY   ◆   '+drones.length+' HOSTILES':'WAVE '+wave+'/3    ◆    '+drones.length+' LEFT    ◆    '+score+' PTS';
    if(hud.firstElementChild.textContent!==label)hud.firstElementChild.textContent=label;
    for(const el of hud.querySelectorAll('[data-key]')) {
      const left=cooldown[el.dataset.key];
      const text=left>0?left.toFixed(1):el.dataset.label;
      if(el.textContent!==text)el.textContent=text;
      el.classList.toggle('cooling',left>0);
    }
  }
  function resolveContact(contacts,dt,camera) {
    const probes=strike?.contact ? contacts(strike) : [];
    if(carried){
      if(strike?.grab)strike.grab(probes);
      else {scene.remove(carried);carried=null;}
    }
    if(camera)fx.update(dt,camera,strike,strike?.pull || strike?.salvo ? [] : probes);
    if (!strike?.impact || strike.age<(strike.impactAt ?? strike.contact)) return;
    const impact=strike.impact;
    strike.impact=null;
    const before=hitCount, time=hitTime;
    if(!strike.skill && probes.length && (strike.hand||strike.tech||strike.arm||strike.rocket||strike.cyclone)){
      const power=strike.rocket?85:strike.blade?38:16;
      for(const probe of probes){
        if((strike.blade && world.impacts.trace(probe.start,probe.end.clone(),power)) ||
           world.impacts.damage(probe.end,probe.radius+.45,power)){
          shock=Math.max(shock,.08);strike.hold=.03;break;
        }
      }
    }
    if(!strike.skill&&!strike.salvo){
      if(strike.blade)sound(strike.both?'heavy':'slash',.58);
      else if(strike.rocket)sound('launch',.59);
    }
    impact(probes);
    if(hitCount!==before&&!strike.skill&&!strike.salvo){
      const limb=strike.tech?.limb;
      const impactSound=strike.blade?'metal':strike.arm||limb==='robot'?'clang':
        ['knee','foot','boots'].includes(limb)?'kick':'punch';
      sound(impactSound,.57);
    }
    if (hitCount!==before || hitTime>time) strike.hold=strike.descent ? .104 : strike.rocket || strike.both || strike.hand===4 ? .044 : .022;
  }
  function focus(yaw) {
    if(!wave)return null;
    const opponent=target(yaw,3.28);
    if(!opponent)return null;
    const delta=opponent.body.position.clone().sub(player);
    delta.y=0;
    return delta.normalize().dot(direction(yaw))>.64 ? opponent.body.position : null;
  }

  function bullet(start,end) {
    const path=new T.Line3(start,end),point=new V();
    let victim=null,nearest=Infinity,victimSeg=0,impactPt=null;
    for(const d of drones) {
      if(!d.hp)continue;
      path.closestPointToPoint(d.body.position,true,point);
      const distance=start.distanceTo(point);
      if(distance<nearest && point.distanceTo(d.body.position)<(d.worm?5.7:d.elite?.96:.74) && clearPath(start,point)) {
        victim=d;nearest=distance;victimSeg=0;impactPt=point.clone();
      } else if(d.worm && world.wormClosest) {
        // Sample along bullet ray against all 37 Worm body segments!
        for(let step=0.2;step<=1.0;step+=0.2){
          point.lerpVectors(start,end,step);
          const seg=world.wormClosest(point);
          if(seg && seg.dist<=seg.radius+0.35){
            const dRay=start.distanceTo(seg.point);
            if(dRay<nearest){
              victim=d;nearest=dRay;victimSeg=seg.index;impactPt=seg.point.clone();
            }
            break;
          }
        }
      }
    }
    if(!victim)return false;
    hit(victim,9,victimSeg,'bullet',impactPt);
    sparks(impactPt||victim.body.position,.47);
    return true;
  }
  const aimSphere=new T.Sphere(),aimHit=new V();
  function aimRange(ray,range){
    for(const d of drones){
      if(!d.hp)continue;
      aimSphere.set(d.body.position,d.worm?5.5:d.elite?.9:.72);
      if(ray.intersectSphere(aimSphere,aimHit))range=Math.min(range,ray.origin.distanceTo(aimHit));
    }
    return range;
  }
  function takeFlight(){
    queue.length=0;
    if(strike&&!strike.salvo){strike=null;rush=null}
    if(carried){scene.remove(carried);carried=null}
    resetHands();comboLife=0;
  }
  function roll(){
    if(health.empty() || rush || diving || cooldown.Q>0)return false;
    airEvade=.56;
    if(strike?.jet){strike=null;queue.length=0;cooldown.J=0}
    cooldown.Q=.78;
    return true;
  }
  return {invade,takeFlight,roll,get dodgeCooldown(){return cooldown.Q},special:powers.special,cast,recharge:skill=>cooldown[skill[4]||skill[0]]||0,get detached(){return powers.detached},aimRange,action,update,land,end,resolveContact,focus,bullet,
    grenade:(point,wheel)=>blast(point,wheel?5:3.8,wheel?112:47,null,'grenade'),
    get dodge(){return !rush && evade>0 ? Math.sin(Math.PI*evade/.32) : 0;},
    get hurt(){return hurtTime>0 ? Math.sin(Math.PI*hurtTime/.29) : 0;},
    get active(){return !!wave;},
    get wormBattle(){return wormBattle()},
    get jetFinish(){return canBufferFinish()&&bladeFinishReady()},
    foldWings(){if(jetWindow>0)queue.length=0;jetLock=null;jetWindow=airEvade=0;if(strike?.jet){strike=null;cooldown.J=0}},
    canFinish(yaw){return focusPoints>=50 && canBufferFinish() && !!meleeTarget({yaw,grounded:true},true)},
    get finishCharged(){return focusPoints>=50 && drones.some(d=>d.hp>0&&!d.worm)},
    get canDive(){return cooldown.R<=0&&!strike&&!rush&&!diving},
    get focusPoints(){return focusPoints;},
    get guarding(){return guard>0;},
    get blades(){return blades;},
    get rush(){return rush;},
    get hands(){return powers.detached || handWindow>0 || stanceTime>0;},
    get shake(){return shock;},
    get tremor(){return drones[0]?.tremor||0},
    get wormView(){return wormBattle()?drones[0]:null},
    get dive(){return diving;},
    get pose(){return strike;},
    get evade(){return evade>0;}
  };
}
