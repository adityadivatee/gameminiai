import {teaDream} from './teaDream.js';
import {teaShow} from './teaShow.js';
import * as T from 'three';

const title='MBBS Chai Vala vs Jolly Ki Chai';
const names=['MBBS Chai Vala','Jolly Ki Chai'];
const V=T.Vector3;
const ease=T.MathUtils.smoothstep;
const beats=[
  [0,0,"Hands off my kettle!"],
  [2.25,1,"Then stop calling my chai bathwater!"],
  [4.85,0,"It’s all foam!"],
  [6.75,2,"Enough! Both of you brew. I’ll taste them in order."],
  [11,0,"Crush the ginger. Bring it to a boil. Twice. That’s the secret."],
  [17,1,"Doctor, hold my saucer."],
  [20,2,"Is he skipping rope with the chai?"],
  [25,0,"That’s my whole week’s milk!"],
  [29,1,"Every drop back in the cup!"],
  [32,2,"Both ready? Doctor first."],
  [34,0,"Small sips, please."],
  [37.4,2,"Walk a straight line? Easy."],
  [40,1,"Now mine. Mind the landing!"],
  [43.4,2,"Is that car moving… or am I?"]
];

// Both cups follow the animated wrists. Rebuild only the tea ribbon during a pour.
function performer(actor,index){
  const {shop,head,torso,left,right}=actor;
  const joints=[torso,head,left.shoulder,left.elbow,right.shoulder,right.elbow];
  const rest=joints.map(j=>j.rotation.clone());
  const props=new T.Group();
  shop.add(props);
  props.visible=false;
  const steel=new T.MeshStandardMaterial({color:0xdce7ed,metalness:.72,roughness:.25});
  const tea=new T.MeshStandardMaterial({color:0xcf752c,roughness:.33});
  function cup(){
    const m=new T.Mesh(new T.CylinderGeometry(.068,.046,.156,24),steel);
    const rim=new T.Mesh(new T.TorusGeometry(.068,.004,6,24),steel);
    rim.rotation.x=Math.PI/2;rim.position.y=.078;
    const fill=new T.Mesh(new T.CylinderGeometry(.064,.064,.004,24),tea);
    fill.position.y=.076;
    m.add(rim,fill);props.add(m);return m;
  }
  const high=cup(),low=cup(),start=new V(),end=new V(),point=new V();
  const stream=new T.Mesh(new T.CylinderGeometry(.009,.009,1,8,16),tea);
  const pos=stream.geometry.attributes.position,base=pos.array.slice();
  stream.frustumCulled=false;props.add(stream);
  function grip(arm,m){
    point.set(0,-.27,.04);
    shop.worldToLocal(arm.elbow.localToWorld(point));
    m.position.copy(point);
  }
  function reset(){
    actor.expression(0,false);
    joints.forEach((j,i)=>j.rotation.copy(rest[i]));
    props.visible=false;
  }
  function pose(t,speaker,winner){
    reset();
    const local=t-(index?22:12);
    const brew=ease(local,0,.75)*(1-ease(local,5.25,6));
    const beat=Math.sin(local*(index?6.3:3.2));
    const talk=+(speaker===index);
    const argue=1-ease(t,7.7,9);
    const side=index?-1:1;
    const dance=index*brew;
    torso.rotation.y=side*argue*.55+dance*.42*beat;
    torso.rotation.z=dance*.18*beat+.04*talk*Math.sin(t*4);
    torso.rotation.x=brew*(.08+.07*beat)+.09*(winner===index?1:0)*Math.sin(t*5);
    head.rotation.y=side*.45*argue-dance*.38*beat;
    head.rotation.x=.08*talk*Math.sin(7*t)+.18*brew-.11*dance;
    head.userData.blink?.(t);
    const pull=brew*(index?1.14+.13*beat:.43+.14*beat);
    right.shoulder.rotation.z=dance*(.37+.16*beat);
    left.shoulder.rotation.z=-.21*dance;
    right.shoulder.rotation.x=-.48-talk*.43*(1-brew)-pull*1.5;
    right.elbow.rotation.x=-.73+brew*(index?.34:-.35)-.35*talk*Math.sin(5*t)*(1-brew);
    left.shoulder.rotation.x=-.46-.37*brew-.25*talk*argue;
    left.elbow.rotation.x=-.78-.16*brew;
    props.visible=brew>.01;
    if(!props.visible)return;
    grip(right,high);grip(left,low);
    const pour=ease(local,.9,1.45)*(1-ease(local,4.7,5.2));
    high.rotation.z=-Math.sign(low.position.x-high.position.x)*1.35*pour;
    high.scale.setScalar(brew);low.scale.setScalar(brew);
    stream.visible=pour>.6;
    if(!stream.visible)return;
    start.set(0,.08,0).applyQuaternion(high.quaternion).add(high.position);
    end.copy(low.position);end.y+=.075;
    for(let i=0;i<pos.count;i++){
      const u=.5-base[i*3+1];
      point.lerpVectors(start,end,u);
      point.y+=.35*(start.y-end.y)*u*(1-u);
      pos.setXYZ(i,point.x+base[i*3],point.y,point.z+base[i*3+2]);
    }
    pos.needsUpdate=true;
  }
  function banter(time,amount){
    const side=index?-1:1;
    torso.rotation.y=side*.33*amount;
    head.rotation.y+=side*.46*amount;
    right.shoulder.rotation.x-=amount*(.34+.26*Math.sin(6*time))*Math.max(0,side*Math.sin(time*1.65));
  }
  return {pose,reset,banter};
}

export function chaiQuest({scene,composer,chaiLevel,playLine,stopLine,world,player,hero,character,camera,hud,chime,reset,lock}){
  const {mbbs,jolly}=world.teaShops;
  const actors=[mbbs,jolly].map(performer);
  const spot=mbbs.shop.position.clone().lerp(jolly.shop.position,.5);
  spot.x-=2.4;
  let showtime,trial;
  let paused=false;
  function pauseTrial(value){
    paused=value;
    trial.blur();
    if(paused)card.querySelector('p').textContent='Paused · Esc resume · 9 leave quest';
  }
  function leaveTrial(){
    paused=false;
    trial?.dispose();trial=null;
    dialog.classList.remove('tea-trial');
  }
  function enterTrial(index){
    showtime.reset();
    actors.forEach(a=>a.reset());
    show('trial');
    dialog.classList.add('tea-trial');
    make(card,'small','',index?'JOLLY   /   DOUBLE VISION':'MBBS   /   THE STRAIGHT LINE');
    const caption=make(card,'p','','');
    make(card,'div','tea-help',(index?'WASD cross · Green stripes every 3 lanes':'W / S walk · A / D balance')+' · R retry · Esc pause');
    trial=teaDream(index,{vehicles:world.vehicles,composer,camera,character,chime,caption,lens:showtime.lens});
    trial.frame(0,0);dialog.focus();
  }
  window.addEventListener('blur',()=>{if(trial)pauseTrial(true)});
  const distance=()=>spot.distanceTo(player);
  const make=(parent,tag,cls,text)=>{
    const el=document.createElement(tag);el.className=cls;
    if(text)el.textContent=text;
    parent.append(el);return el;
  };
  const tab=make(hud,'button','tea-tab','Side quests · Press 9');
  const hint=make(hud,'div','tea-hint');
  const dialog=make(document.body,'dialog','tea-dialog');
  dialog.setAttribute('aria-label','Side quests');
  const card=make(dialog,'section','tea-card');
  const ending=document.getElementById('city-restored');
  let speaking=-1,wait=0;
  function say(id,line,role,after){
    if(!playLine)return;
    speaking=id;wait=0;
    playLine(id,line,role,()=>{
      if(speaking!==id)return;
      speaking=-1;after?.();
    });
  }
  let mode='',winner=-1,track=false,t=0,last=-1,shot,visible,heroPos,heroTurn;
  // Clear the verdict left by older versions. New verdicts live only in memory.
  try{localStorage.removeItem('kailasa.chai.verdict.v1')}catch{}
  const status=()=>winner<0?'Available':'Completed  ·  '+names[winner]+' won';
  function button(parent,text,fn){
    const el=make(parent,'button','tea-action',text);el.onclick=fn;return el;
  }
  function endList(){
    const list=make(ending,'div','tea-end');
    make(list,'div','',title+'  ·  '+status());
    button(list,'Open side quests · Press 9',openList);
    button(list,'Explore',()=>{ending.hidden=true;lock()});
    document.exitPointerLock?.();
  }
  function close(){
    mode='';speaking=-1;stopLine?.();leaveTrial();
    if(shot){
      camera.position.copy(shot.position);camera.quaternion.copy(shot.quaternion);
      camera.fov=shot.fov;camera.updateProjectionMatrix();
      hero.position.copy(heroPos);hero.quaternion.copy(heroTurn);
      hero.visible=visible;shot=null;
      actors.forEach(a=>a.reset());showtime.reset();
    }
    dialog.close();document.body.classList.remove('tea-open');
    reset();lock();
  }
  function show(next){
    reset();document.exitPointerLock?.();
    mode=next;ending.hidden=true;
    document.body.classList.add('tea-open');
    dialog.classList.toggle('tea-film',next!=='list');
    card.replaceChildren();
    if(!dialog.open)dialog.showModal();
  }
  function openList(){
    show('list');
    make(card,'small','','SIDE QUESTS    /    '+(winner<0?0:1)+' OF 1 COMPLETE');
    make(card,'h2','',title);
    make(card,'small','',status()+'   /   Marigold Tea Court   ·   '+Math.round(distance())+' m');
    make(card,'p','',winner<0?'Two neighbours, one furious argument. Track the striped stalls in Marigold Tea Court. Settle it over a cup of chai.':'The rivals now share a ginger and cardamom special.');
    if(winner<0){
      if(distance()<5)button(card,'Judge the contest',start);
      button(card,track?'Stop tracking':'Track stalls',()=>{track=!track;close()});
    }
    if(winner>=0)button(card,distance()<5?'Replay competition':track?'Stop tracking':'Track for replay',()=>{if(distance()<5)start();else{track=!track;close()}});
    button(card,'Back to city',close);
  }
  function start(){
    showtime??=teaShow(scene,composer,spot,[mbbs,jolly],character,camera);
    show('film');shot=camera.clone(false);visible=hero.visible;hero.visible=false;
    heroPos=hero.position.clone();heroTurn=hero.quaternion.clone();
    t=0;last=-1;track=false;
  }
  function vote(){
    show('vote');
    make(card,'small','','KAILASA   /   YOUR VERDICT');
    make(card,'h2','','Which chai vision did you like more?');
    button(card,'1   MBBS   ·   The Straight Line',()=>choose(0));
    button(card,'2   Jolly   ·   Double Vision',()=>choose(1));
  }
  function choose(i){
    if(mode!=='vote')return;
    winner=i;
    show('done');chime(2);
    make(card,'small','','SIDE QUEST COMPLETE');
    make(card,'h2','',names[i]+' wins!');
    const reply=i?'Teach me that pour. But my feet stay on the ground.':'Fine, Doctor. Write me a prescription for that ginger.';
    const endingLine='Tomorrow, try them together. I’ll be first in line.';
    make(card,'p','',names[1-i]+': '+reply);
    make(card,'p','','Kailasa: '+endingLine);
    say(14+i,reply,names[1-i],()=>{
      if(mode==='done')say(16,endingLine,'Kailasa');
    });
    button(card,'Return to city',close);
  }
  function frame(dt,elapsed){
    if(paused)return;
    if(trial){
      if(trial.frame(dt,elapsed)){
        const final=t>=46;
        leaveTrial();show('film');last=-1;
        t=final?46:40;
      }else return;
    }
    if(mode==='done'||mode==='vote'){
      t+=dt;world.updateVendors(elapsed+t);
      if(speaking===14||speaking===15){
        (speaking===14?jolly:mbbs).expression(t,true,0,chaiLevel?.());
      }
      return;
    }
    if(mode!=='film')return;
    const before=t;
    // Never interrupt a playing clip with the next cue or a dream transition.
    // Bound the hold in case a device loses its audio context.
    const boundary=beats[last+1]?.[0]??46;
    if(speaking>=0&&t+dt>=boundary&&wait<3)wait+=dt;
    else t+=dt;
    if(before<40&&t>=40){enterTrial(0);return}
    if(before<46&&t>=46){enterTrial(1);return}
    world.updateVendors(elapsed+t);
    if(t>=46){
      showtime.reset();actors.forEach(a=>a.reset());hero.visible=false;
      camera.position.set(spot.x-5,spot.y+1.8,spot.z);
      camera.lookAt(spot.x+2,spot.y+1.55,spot.z);
      camera.fov=46;camera.updateProjectionMatrix();
      vote();return;
    }
    const i=beats.findLastIndex(b=>t>=b[0]);
    const [,speaker,line]=beats[i];
    if(i!==last){
      last=i;card.replaceChildren();
      make(card,'small','',names[speaker]||'Kailasa');
      make(card,'p','',line);
      say(i,line,names[speaker]||'Kailasa');
      if(t<32)button(card,'Skip to tasting',()=>{speaking=-1;stopLine?.();t=32});
      if(i===6||i===13)chime(i===6?0:1);
    }
    // Keep the counter pours on their own local time between the staged shots.
    const brewing=t>=11&&t<17?t+1:t>=17&&t<20?22+2*(t-17):0;
    actors.forEach(a=>a.pose(brewing||32,speaker,-1));
    showtime.frame(t,dt,elapsed,speaker,chaiLevel?.());
  }
  const dir=new V(),forward=new V();
  function update(enabled){
    tab.hidden=!enabled;hint.hidden=true;
    if(!enabled||(winner>=0&&!track))return;
    const d=distance();
    if(d>=5&&!track)return;
    camera.getWorldDirection(forward);
    dir.subVectors(spot,player);
    const angle=Math.atan2(dir.z*forward.x-dir.x*forward.z,dir.x*forward.x+dir.z*forward.z);
    const arrow='↑↗→↘↓↙←↖'[(Math.round(angle*4/Math.PI)+8)%8];
    hint.hidden=false;
    hint.textContent=d<5?'E   /   Settle the chai rivalry':arrow+'   Chai rivalry   ·   '+Math.ceil(d)+' m';
  }
  tab.hidden=hint.hidden=true;
  tab.onclick=openList;
  dialog.addEventListener('keyup',e=>{
    if(trial?.key(e.code,false)){e.stopPropagation();e.preventDefault()}
  });
  dialog.oncancel=e=>{e.preventDefault();if(trial)pauseTrial(true);else close()};
  dialog.addEventListener('keydown',e=>{
    e.stopPropagation();
    if(trial&&(e.code==='Escape'||e.code==='Digit9'||paused)){
      e.preventDefault();
      if(!e.repeat){
        if(e.code==='Escape')pauseTrial(!paused);
        else if(e.code==='Digit9'&&paused)close();
      }
      return;
    }
    if(trial?.key(e.code,true)){e.preventDefault();return;}
    if(e.repeat){e.preventDefault();return;}
    if(e.code==='Digit9'||e.code==='Escape'){e.preventDefault();close()}
    else if(mode==='vote'&&['Digit1','Digit2'].includes(e.code))choose(Number(e.code.slice(-1))-1);
  });
  function ambient(time){
    if(winner>=0)return;
    const amount=1-ease(distance(),8,19);
    for(const actor of actors)actor.banter(time,amount);
  }
  return {update,ambient,frame,endList,openList,get active(){return !!mode},
    interact(){if((winner>=0&&!track)||distance()>=5)return false;start();return true}};
}
