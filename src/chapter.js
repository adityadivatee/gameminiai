import * as T from 'three';
import {gait} from './motion.js';
import {stopVoice} from './voice.js';
import {createKeeper} from './keeper.js';

import {fracture,drops,tears} from './fracture.js';
import {incursion} from './incursion.js';

const smooth=T.MathUtils.smoothstep;

import {stillPetals} from './stillPetals.js';
const lines=[
  [.65,5.35,"The Taj Mahal. I've only ever seen it in ruins."],

  [6.35,9.42,"Why is everyone looking at me?"],
  [11.8,15.65,"Wait. That petal hasn't moved."],
  [17.6,22.1,'I am the Keeper of Time. You should never have come this far.',true],
  [22.3,27.1,'This is not your time. One step here has changed your entire future.',true],
  [27.4,31.6,'You tore the fabric of time. The beasts that fought to cross it are here.',true],
  [41.85,49.65,"You tore time open. Now those people are paying for it. Get to Heritage Market. Save them, Kailasa. Go!",true]
];

import {sound} from './soundscape.js';
export function createChapter(scene,world,character,camera,hud,speak,thump){
  const {locals,vendors,skyUniforms:sky,sunLight,hemiLight,setStormAtmosphere}=world.court;
  const card=hud.querySelector('#story-subtitle'),tag=card.querySelector('.story-sub-tag');
  const text=card.querySelector('#story-sub-text'), hint=hud.querySelector('#skip-hint');
  const oldTag=tag.textContent,oldHint=hint.innerHTML;
  const night=new T.Color(0x14122c),stormBlack=new T.Color(0x04050a),fogTmp=new T.Color(),target=new T.Vector3();
  let t=0,active=false,old,line,keeper,drift,breach,attack;
  const quiet=window.matchMedia('(prefers-reduced-motion: reduce)');
  // [cue, angular kick, frequency, damping, horizontal share]
  const beats=[[11.5,.015,23,6,.25],[16.4,.029,9,2,.16],[18.4,.024,12,2.7,.35],
    [23.2,.023,10,2.1,.22],[27.4,.036,11,2.4,.32],[31.85,.026,31,5,1.3],
    [32.54,.019,35,6,-1.2],[33.38,.023,29,6,.88],[34.95,.037,16,3,.8],
    ...drops.map((at,i)=>[at,.052-i*.006,20,5,i%2?.35:-.35])];
  function impactCamera(){
    let pitch=0,roll=0,yaw=0,flash=0;
    for(const [at,k,hz,decay,side] of beats){
      const age=t-at;
      if(age<0||age>2.6)continue;
      const amp=k*Math.exp(-decay*age),phase=age*hz;
      pitch-=amp*(Math.cos(phase)+.22*Math.sin(phase*2.6));
      roll+=amp*side*.49*Math.sin(phase*.76);
      yaw+=amp*side*Math.cos(phase*1.22);
      if(at>31)flash+=k*4*Math.exp(-age*13);
    }
    if(quiet.matches)return 0;
    camera.rotateX(pitch);camera.rotateY(yaw);camera.rotateZ(roll);
    return flash;
  }
  let sequence=0;
  const savedCull=new Map();
  function start(){
    sequence=0;
    old={sun:sunLight.intensity,hemi:hemiLight.intensity,fog:scene.fog.color.clone(),env:scene.environmentIntensity};
    active=true;t=drift=0;line=undefined;
    for(const {rig} of locals){
      savedCull.set(rig.root,rig.root.userData.noCull);
      rig.root.userData.noCull=true;
      rig.root.visible=true;
    }
    hud.classList.add('cinematic','keeper-scene');
    hint.innerHTML='<kbd>Enter</kbd> Skip scene';
    card.classList.add('hidden');
    keeper??=createKeeper(sky);
    breach??=fracture(scene,camera);
    attack=incursion(scene,world);
    keeper.show(0,0);
    petals.update(-11.5);
  }
  function light(amount, stormAmt=0, clockVal=t){
    sky.eclipse.value=amount;
    sky.storm.value=stormAmt;
    sky.cosmosTime.value=clockVal;
    const bolt = stormAmt > 0.01
      ? Math.min(
          1.4,
          Math.pow(Math.max(0, Math.sin(clockVal * 1.93) * Math.cos(clockVal * 0.71)), 16) +
            Math.pow(Math.max(0, Math.cos(clockVal * 2.87 + 1.9) * Math.sin(clockVal * 1.13 + 0.4)), 22) * 1.25
        )
      : 0;
    fogTmp.copy(night).lerp(stormBlack, stormAmt);
    scene.fog.color.copy(old.fog).lerp(fogTmp, Math.max(amount, stormAmt));
    sunLight.intensity = old.sun * (1 - 0.94 * Math.max(amount, stormAmt)) + bolt * stormAmt * 1.65;
    hemiLight.intensity =
      old.hemi * (1 - 0.80 * Math.max(amount, stormAmt)) +
      bolt * stormAmt * 0.42 +
      0.7 * (1 - amount) * smooth(t, 3, 3.6) * (1 - smooth(t, 14, 16));
    scene.environmentIntensity = old.env * (1 - 0.86 * Math.max(amount, stormAmt)) + bolt * stormAmt * 0.20;
    setStormAtmosphere?.(stormAmt, bolt);
  }
  function end(){
    active=false;
    for(const [root,previous] of savedCull){
      if(previous===undefined)delete root.userData.noCull;
      else root.userData.noCull=previous;
    }
    savedCull.clear();
    light(0, 0, 0);
    world.storm=(age,amount)=>{
      const clockVal = age + 53;
      light(amount, amount, clockVal);
      breach(46,0,9+age,age,amount);
    };
    keeper.show(0,0);petals.hide();
    breach(0,0);
    for(const actor of locals){
      actor.fallen=false;
      actor.rig.root.rotation.z=0;
      actor.rig.root.position.set(actor.x,.2,actor.z);
    }
    hud.classList.remove('cinematic','keeper-scene');
    hint.innerHTML=oldHint;
    card.classList.add('hidden');tag.textContent=oldTag;
    stopVoice();
    return attack.handoff();
  }
  const petals=stillPetals(scene,277,240);
  function street(dt){
    locals.forEach(({rig,bubble},i)=>{
      const s=i%2?1:-1,k=Math.floor(i/2),dx=(k%4-1.5)*1.95+.24*s;
      const dz=s*(2.65+Math.floor(k/4)*1.63+.36*Math.cos(k*3));
      const turn=smooth(t,3.65+i*.12,5.45+i*.12);
      bubble.visible=false;
      rig.root.visible=true;
      rig.root.position.set(277+dx,.22,240+dz);
      rig.root.rotation.y=Math.atan2(-dx,-dz)+s*(1-turn)*1.52;
      rig.spine.rotation.y=0;
      rig.animateResident?.(dt,0,0);
      rig.headGroup.rotation.set(-.05,-s*.48*Math.sin(turn*Math.PI),0);
      for(const leg of [rig.leftLeg,rig.rightLeg])leg.hip.rotation.x=leg.knee.rotation.x=leg.ankle.rotation.x=0;
      rig.leftArm.shoulder.rotation.x=-.1;
      rig.rightArm.shoulder.rotation.x=-.14-turn*(i%3===1?.87:.05);
      rig.rightArm.elbow.rotation.x=-.3-turn*(i%3===1?.98:.04);
    });
    vendors.forEach((v,i)=>{
      const turn=i?smooth(t,5.6,7.5):smooth(t,9.55,10.92);
      v.head.rotation.y=T.MathUtils.lerp(i?-.74:.84,i?.065:-.15,turn);
      v.armR.rotation.x=-.65-turn*.87;
    });
  }
  function shot(x,y,z,tx,ty,tz,fov){
    camera.position.set(x,y,z);
    camera.lookAt(target.set(tx,ty,tz));
    camera.fov=fov;
    camera.updateProjectionMatrix();
  }
  function direct(){
    if(t<3.6)shot(287+t*1.75,23-t,244-t,356,20,240,62);
    else if(t<6)shot(278.85-.15*(t-3.6),1.57,240.6,277,1.51,240,38);
    else if(t<9.5)shot(275.36+t*.27,1.82,238.99,277.8,1.35,245,58);
    else if(t<10.55)shot(280.12,1.98,235.17-(t-9.5)*.31,278.2,1.56,231,35);
    else if(t<15.8){
      petals.frame(camera,t-11.5,quiet.matches);
    }else if(t<31.8){
      const rise=smooth(t,15.8,19.3), close=smooth(t,21.7,24.1)*(1-smooth(t,26.7,29.8));
      sky.magnify.value=close;
      const angle=.09+.69*rise+.34*close;
      shot(247-close*8,26,240+Math.sin(t*.52)*2,147-close*8,26+100*Math.tan(angle),240,70-25*close+Math.max(0,1-camera.aspect)*38);
    }else if(t<35.65){
      const u=smooth(t,31.8,35.65);
      shot(94-7*u,17-8*u,28-5*u,62,9+12*u,22,67);
    }else if(t<38.45){
      const f=T.MathUtils.clamp((t-35.7)/2.45,0,1);
      shot(85-3*f,5.4-3.9*f,22,61+13*f,25-24*f*f+4*f*(1-f),21-1.2*f,64-9*f);
    }else if(t<41.8){
      const u=smooth(t,38.45,41.8);
      shot(80+3*u,1.05+1.3*u,17.5+4*u,71,1.7,22,64);
    }else if(t<46){
      const u=smooth(t,41.8,46);
      shot(84+4*u,3+8*u,23+2*u,68,2,22,60);
    }else{
      shot(274.8,1.4,241.6,277,1.46,240,43);
    }
  }
  function advance(dt){
    if(t>=31.79&&sequence<9){
      if(Math.floor(sequence/3)!==Math.floor((sequence+dt)/3)){sound('deep',.58);thump()}
      sequence=Math.min(9,sequence+dt);return 0;
    }
    const prev=t;t+=dt;
    if(sequence===0&&t>=31.79)t=31.79;
    for(const [at] of beats)if(prev<at&&t>=at)thump();
    return dt*(1-smooth(t,11.24,11.5));
  }
  function update(dt,step,elapsed){
    if(step){drift+=step;street(step)}
    if(t<31.8)petals.update(t-11.5);
    else if(t-dt<31.8)petals.hide();
    // Once the time fabric tears at t = 31.6s, plunge the sky into the pitch-black Poly Haven thunderhead storm!
    const tearStorm = smooth(t, 31.55, 33.2);
    light(smooth(t, 11.7, 16.25), tearStorm, t + sequence);
    keeper.show(t,smooth(t,16.1,18.55)*(1-smooth(t,31.3,31.8)));
    character.root.rotation.y=Math.PI/2+Math.PI*smooth(t,14.4,16.35);
    if(t>=31.8&&t<46){
      // Stage the crowd on both sidewalks while the player remains at the Taj.
      if(t>=38&&t-dt<38)sound('panic',.86,null,.6);
      if(t>=39.55&&t-dt<39.55)sound('panic',.65,locals[3]?.rig.root.position,.6);
      if(t>=41&&t-dt<41)sound('panic',.52,locals[6]?.rig.root.position,.6);
      locals.forEach(({rig},i)=>{
        const side=i%2?1:-1;
        const run=Math.max(0,t-37.7-.055*i);
        const x=60+Math.floor(i/2)*3.2;
        const dir=x<70?-1:1;
        rig.root.position.set(x+dir*run*3.45,.17,22+side*(4.4+.42*Math.sin(i*4)));
        rig.root.rotation.y=T.MathUtils.lerp(Math.atan2(70-x,-side*5),dir*Math.PI/2,smooth(run,0,.42));
        if(run>0){
          rig.leftLeg.hip.rotation.x=Math.sin(run*13)*.66;
          rig.rightLeg.hip.rotation.x=-rig.leftLeg.hip.rotation.x;
          gait(rig,run*2,1,true);
          rig.animateResident?.(dt,0,1,true);
        }
      });
    }

    attack.advance(t,dt);
    const cue=lines.find(([a,b])=>t>=a&&t<b);
    if(cue!==line){
      line=cue;card.classList.toggle('hidden',!cue);
      if(cue){
        tag.textContent=cue[3]?'Keeper of Time':'Kailasa';
        text.textContent='“'+cue[2]+'”';
        speak(cue[2],cue[3]);
      }
    }
    character.update(dt,elapsed+t-drift,{isGrounded:true,isMoving:false,isSprinting:false,
      acting:{time:t,wonder:1-smooth(t,5.2,6.35),alarm:smooth(t,9,11.5)*(1-smooth(t,29,32)),resolve:smooth(t,33,41)},
      cinematicPose:cue&&!cue[3]?'speak':'watch',cinematicBlend:smooth(t,3.6,12),lookUp:smooth(t,14,16)*(1-smooth(t,35,38))});
    direct();
    if(sequence>0&&sequence<9){
      const i=Math.floor(sequence/3),[x,y,z]=tears[2+i],u=sequence%3;
      const a=i*2.05+.11*u;
      shot(x+Math.cos(a)*85,30+u*4,z+Math.sin(a)*85,x,y*.77,z,68-u*3);
      if(!quiet.matches)camera.rotateZ(.026*Math.sin(u*18)*Math.exp(-u*3));
    }
    breach(t,impactCamera(),sequence);
    return t>=50;
  }
  function returnKeeper(clock,amount,zoom){
    sky.magnify.value=zoom;
    keeper?.show(16+clock,amount,true);
    light(amount,0,clock);
  }
  return {start,end,advance,update,returnKeeper,render:renderer=>keeper?.render(renderer),get active(){return active},get time(){return t}};
}
