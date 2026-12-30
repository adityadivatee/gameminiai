import * as T from 'three';
import {wormCinema} from './wormCinema.js';
import {stopVoice} from './voice.js';
import {beast,sunwing,raidMarket} from './incursion.js';
import {hourEater} from './hourEater.js';
import {tears,market} from './fracture.js';

const V=T.Vector3,hero='Kailasa',keeper='Keeper of Time';
const warning=["Fix it? You cut the beast in half, Kailasa.","You cut your way home right along with it.","Easy. Breathe. You saved them.","For now, you're stuck here, until I find a way to bring you back.","And this time... wait for me."];
const scenes={
  hunt:[[5.35,hero,"That thing is eating the city."],[7.84,keeper,"The Hour Eater. Kill it before it swallows this age."],[11.85,hero,"I came to see the past. Now I have to fight for it."]],
  dawn:[[12,hero,"The sky's closing. Did I fix it?"],[15.15,keeper,warning.join(' '),17.15]]
};

import {sound} from './soundscape.js';
export function createStory({scene,camera,world,character,player,combat,mission,hud,speak,chime,thump,chapter}){
  let cinema;
  const sites=['Garden Ring Road','West Botanical Park','Blossom Court'].map((name,i)=>{
    const [x,,z]=tears[i+2];
    return {name,spot:new V(x,1,z),saved:false,pack:[]};
  });
  const ending=document.createElement('div');
  ending.id='city-restored';
  ending.setAttribute('role','status');
  ending.hidden=true;
  hud.append(ending);
  const menu=document.createElement('div');
  menu.style.cssText='position:absolute;top:17%;left:2%;padding:12px 20px;background:linear-gradient(90deg,#091127e8,transparent);color:#ffe5a7;font:600 13px/1.7 system-ui;text-shadow:0 1px 4px black;white-space:pre;pointer-events:none';
  hud.append(menu);menu.hidden=true;
  const card=document.createElement('div'),name=document.createElement('div'),line=document.createElement('div');
  card.id='second-caption';card.hidden=true;
  name.className='story-sub-tag';card.append(name,line);hud.append(card);
  const hint=hud.querySelector('#skip-hint'),oldHint=hint.innerHTML;
  let state='idle',cut='',time=0,age=0,caption=0,wormTime=9,boss=null,near=null,side=null,track=0;
  let waiting=[];
  const head=new V(),fall=new V();
  world.crisis=()=>{
    if(state==='idle'||state==='peace')return null;
    return {sites,state,market,maw:boss?.body.position||head};
  };
  const mood=document.getElementById('mood-pill');
  let normalMood='';
  function weather(storm){
    if(storm){normalMood=mood.textContent;mood.textContent='Temporal storm'}
    else if(normalMood){mood.textContent=normalMood;normalMood=''}
  }
  function say(who,words,seconds=3){
    name.textContent=who;line.textContent='“'+words+'”';
    card.hidden=false;caption=seconds;speak(words,who===keeper,who);
  }
  function clear(){caption=0;card.hidden=true;stopVoice()}
  function release(){
    for(const a of world.court.locals.slice(0,2)){a.fallen=false;a.rig.root.rotation.z=0}
  }
  function removePack(site){
    for(const d of site.pack){scene.remove(d.body);d.beam?.remove()}
    site.pack=[];
  }
  function reset(){
    ending.hidden=true;
    if(cut)cinema?.end();
    removePack({pack:waiting});waiting=[];
    boss?.dispose();boss=null;world.worm(-1);world.storm?.(0,0);
    weather(false);world.court.panic(false);release();clear();
    for(const site of sites){removePack(site);site.saved=false}
    state='idle';cut='';time=age=track=0;wormTime=9;near=side=null;
    menu.hidden=true;hint.innerHTML=oldHint;
    hud.classList.remove('second-scene','second-playing');
  }
  function begin(pack){
    waiting=pack;state='travel';time=0;
    for(const d of waiting)d.bar.visible=false;
    mission.objective('02   ◆   Reach Heritage Market   ·   F to fly');
    weather(true);world.court.panic(true);
  }
  function start(which,injury=0){
    clear();mission.objective('');cut=which;time=0;menu.hidden=true;
    hud.classList.add('cinematic','second-scene');
    hint.innerHTML='<kbd>Enter</kbd> Skip scene';
    release();
    cinema??=wormCinema(scene,world,camera,character,chapter,thump);
    cinema.begin(fall,cut==='hunt',injury);
    if(cut==='hunt')wormTime=0;
    else for(const site of sites)removePack(site);
  }
  function finish(){
    cinema.end();
    clear();hint.innerHTML=oldHint;hud.classList.remove('cinematic','second-scene');
    if(cut==='hunt'){
      state='choice';track=0;mission.objective('03   ◆   Fly to the Hour Eater');
    }else{
      // Normal completion and Enter-to-skip share this transition.
      world.impacts.reset();
      ending.innerHTML='<span>◆ &nbsp; Story complete &nbsp; ◆</span><strong>Explore the world</strong><small>Kailasa Nagari has been restored</small>';
      ending.hidden=false;
      state='peace';weather(false);world.court.panic(false);world.worm(-1);world.storm?.(0,0);
      mission.objective('◆   The sky is sealed   ·   Districts defended   '+sites.filter(a=>a.saved).length+' / 3');
    }
    time=0;cut='';
  }
  function patrol(site,dt){
    const dist=player.distanceTo(site.spot);
    if(site.saved||side===site)return;
    if(!site.pack.length){
      site.pack=[0,1].map(i=>{
        const d=beast(scene,i+1);d.body.visible=true;
        d.body.position.copy(site.spot);return d;
      });
    }
    const locals=world.court.locals;
    const victim=locals.find(a=>!a.fallen&&a.rig.root.position.distanceToSquared(site.spot)<37*37);
    for(const [i,d] of site.pack.entries()){
      d.body.visible=dist<160;
      if(!d.body.visible)continue;
      const p=d.body.position,u=age+i*2.1;
      const target=victim?.rig.root.position||site.spot;
      const strike=Math.max(0,Math.cos(u*2.7))**6;
      const r=6-4.8*strike;
      p.set(target.x+r*Math.sin(u),world.getTerrainHeight(target.x,target.z)+1.1+.7*strike,target.z+r*Math.cos(u));
      d.body.lookAt(target.x,p.y,target.z);d.pose(u,0,strike,1);
      if(strike>.91&&!d.struck){
        world.particles.emitBurst(p,7,'landing');
        if(dist<65)sound(i?'growl':'bite',.62,p,1.3,1.25);
        if(victim){victim.stumble=.59;sound('panic',.64,target,4.5)}
        d.struck=true;
      }
      if(strike<.1)d.struck=false;
    }
  }
  function cycle(){
    if(state!=='choice')return;
    do{track=(track+1)%4}while(track&&sites[track-1].saved);
  }
  function canRescue(){return state==='choice'&&!combat.active&&!!near}
  function rescue(){
    side=near;near=null;state='defense';sound('panic',.65,side.spot,2);menu.hidden=true;mission.objective('Defend '+side.name);
    const bird=sunwing(scene,side.spot.clone().add(new V(0,8,4)));
    combat.invade([...side.pack,bird]);
  }
  function retry(){
    if(state!=='boss')return;
    combat.end();boss.dispose();boss=null;
    state='choice';near=null;track=0;time=0;world.worm(-1);wormTime=0;
    mission.objective('03   ◆   Take flight to retry the Hour Eater');
  }
  function update(dt){
    if(state==='idle')return;
    age+=dt;time+=dt;
    if((caption-=dt)<=0)card.hidden=true;
    if(state==='peace'){if(time>6){ending.hidden=true;mission.objective('');state='idle'}return}
    world.storm?.(age,1);
    if(state==='boss'){
      if(!boss.hp){
        fall.copy(boss.body.position);boss.dispose();boss=null;thump();return 'dawn';
      }
      mission.guide(boss.body.position,'Maw',player,camera,6.5);return;
    }
    if(state!=='travel'&&state!=='pack')head.copy(world.worm(wormTime+=dt*(state==='choice'?.7:1)));
    if(state==='travel'){
      mission.guide(market,'Heritage Market',player,camera,3);
      for(const d of waiting){
        if(!d.beam){raidMarket(d,world,dt);continue}
        const angle=age*.7;
        d.body.position.set(66+6*Math.sin(angle),9+Math.sin(age*2)*.75,22+4*(1-Math.cos(angle)));
        d.body.rotation.y=Math.atan2(6*Math.cos(angle),4*Math.sin(angle));
        d.pose(age,0,0,0,false,1);
      }
      if(Math.hypot(player.x-market.x,player.z-market.z)<38&&!combat.active){
        state='pack';time=0;mission.objective('');
        sound('panic',.7,null,1);combat.invade(waiting);waiting=[];
      }
      return;
    }
    for(const s of sites)patrol(s,dt);
    if(state==='pack'){if(!combat.active)return 'hunt';return}
    if(state==='defense'){
      if(combat.active)return;
      side.saved=true;removePack(side);side=null;state='choice';track=0;chime(2);
      mission.objective('03   ◆   Fly to the Hour Eater');
    }
    near=sites.find(s=>!s.saved&&player.distanceTo(s.spot)<32);
    const dest=sites[track-1];
    menu.hidden=false;
    menu.textContent='[ 5 ]   Change waypoint\n'+(track?'   ':'◆ ')+ 'Hour Eater   ·   F to fly\n'+sites.map((s,i)=>(track===i+1?'◆ ':'   ')+s.name+'   '+(s.saved?'Saved':Math.round(player.distanceTo(s.spot))+' m')).join('\n')+'\n'+(near?'[ E ]   Rescue civilians':'Optional rescues');
    mission.guide(dest?.spot||head,dest?.name||'Hour Eater',player,camera,4);
    const horizDist = Math.hypot(player.x - head.x, player.z - head.z);
    // A side-quest waypoint changes navigation, not whether a nearby worm fights.
    if(!combat.active && ((!track && horizDist<76) || player.distanceTo(head)<52)){
      menu.hidden=true;mission.objective('');state='boss';
      boss=hourEater(scene,world,hud,head,thump);combat.invade([boss]);
    }
  }
  function cinematic(dt,elapsed){
    const prev=time;time+=dt;const t=time;age+=dt;
    for(const [at,who,words,duration] of scenes[cut])if(prev<at&&t>=at)say(who,words,duration??3.4);
    if((caption-=dt)<=0)card.hidden=true;
    if(cut==='hunt'){
      world.storm?.(age,1);
      character.update(dt,elapsed,{isGrounded:true,isMoving:false,isSprinting:false,acting:{time:t,alarm:1-T.MathUtils.smoothstep(t,9,12),resolve:T.MathUtils.smoothstep(t,9,12)},cinematicPose:t>=11.85?'speak':'watch',cinematicBlend:1,lookUp:.9});
      cinema.enter(t);
      wormTime=Math.max(0,t-10.7);
      return t>15.85;
    }
    if(t>=15.15){
      const a=t-15.15;
      line.textContent='“'+warning[a<3.48?0:a<6?1:a<10.7?2:a<14.78?3:4]+'”';
    }
    if(prev<10.4)world.storm?.(age,1-T.MathUtils.smoothstep(t,6,10.35));
    cinema.finish(t,dt,elapsed);
    return t>34;
  }
  return {begin,start,finish,reset,retry,update,cinematic,cycle,canRescue,rescue,get frozen(){return cut==='dawn'&&time>=11.74},get cut(){return cut},get state(){return state}};
}
