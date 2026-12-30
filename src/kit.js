import {makeSector,labelSector} from './skillWheel.js';
import {armSkills} from './armSkills.js';
import {gateX,site} from './tajSite.js';
import {Vector3,Spherical,MathUtils} from 'three';
import {routes} from './acrobatics.js';
import {armRoutes} from './bionic.js';

export function createKit(world,player,camera,composer,renderer,recharge) {
  const byId=id=>document.getElementById(id);
  const wheel=byId('wheel'),panel=byId('field-panel'),hud=byId('hud');
  let arm=0,gadgets=armSkills[arm];
  const equipped=[0,0,0];
  const hint=byId('skill-hint'),heading=byId('arm-type');
  const items=gadgets.map((_,i)=>makeSector(wheel,i));
  const orbit=new Spherical(),center=new Vector3();
  let saved=0,selected=0,dx=0,dy=0,mode='',aim=false;
  function select(i) {
    selected=(i+items.length)%items.length;
    items.forEach((el,k)=>el.classList.toggle('current',selected===k));
    equipped[arm]=selected;
    const [,title,seconds,description]=gadgets[selected];
    byId('gadget-label').textContent=title;
    byId('wheel-title').textContent=title;
    hint.textContent=description;
    wheel.style.setProperty('--angle',selected*45+'deg');
    const remaining=recharge(gadgets[selected]);
    wheel.classList.toggle('charging',remaining>0);
    byId('skill-time').textContent=remaining>0 ? 'Wait '+remaining.toFixed(1)+' s' : 'Ready  ·  '+seconds+' s cooldown';
  }
  function setArm(index){
    arm=index;gadgets=armSkills[index];
    wheel.style.setProperty('--arm',['#ffd183','#69edff','#ff9966'][arm]);
    heading.textContent=['Bionic hand','Energy blades','Plasma gun'][arm];
    items.forEach((el,k)=>labelSector(el,gadgets[k]));
    select(equipped[arm]);
  }
  setArm(0);
  function openWheel(show,cancel=false) {
    if(cancel && !wheel.hidden)select(saved);
    wheel.hidden=!show;
    if(show){
      saved=selected;
      select(selected);
      items.forEach((el,i)=>el.classList.toggle('recharging',recharge(gadgets[i])>0));
    }
    dx=dy=0;
  }
  function aiming(held) {
    aim=held;
    hud.classList.toggle('aiming',aim);
  }
  function photoFrame() {
    if(mode==='photo'){
      camera.position.setFromSpherical(orbit).add(center);
      camera.lookAt(center);
      composer.render();
    }
  }
  function mouse(x,y,clientX,clientY) {
    if(mode==='photo'){
      orbit.theta-=x*.006;
      orbit.phi=MathUtils.clamp(orbit.phi-y*.005,.15,2.06);
      photoFrame();
    } else if(!wheel.hidden) {
      if(document.pointerLockElement!==renderer.domElement && clientX!=null){
        dx=clientX-innerWidth/2;dy=clientY-innerHeight/2;
      }else{dx+=x;dy+=y;}
      const r=Math.hypot(dx,dy);
      if(r>80){dx*=80/r;dy*=80/r;}
      if(r>12)select(Math.round(Math.atan2(dx,-dy)*items.length/(2*Math.PI)));
    }
  }
  function scroll(sign) {
    if(mode==='photo') {
      orbit.radius=MathUtils.clamp(orbit.radius+sign*.32,1.45,10);
      photoFrame();
    } else if(!mode)select(selected+sign);
  }
  function capture() {
    composer.render();
    renderer.domElement.toBlob(blob=>{
      if(!blob)return;
      const link=document.createElement('a');
      link.href=URL.createObjectURL(blob);
      link.download='Kailasa-'+Date.now()+'.png';
      link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),2000);
    });
  }
  function map() {
    const canvas=document.createElement('canvas');
    canvas.width=712;canvas.height=578;
    const pen=canvas.getContext('2d');
    pen.fillStyle='#102032';pen.fillRect(0,0,712,578);
    pen.translate(275,68);
    pen.fillStyle='#445568';
    for(const {minX,minZ,maxX,maxZ,disabled} of world.colliders)if(!disabled)
      pen.fillRect(minX,minZ,Math.max(1,maxX-minX),Math.max(1,maxZ-minZ));
    pen.fillStyle='#ffd47e';
    pen.font='bold 12px sans-serif';
    pen.fillRect(258,site.z-1,gateX-258,2);
    pen.fillRect(gateX-3,site.z-3,6,6);
    const crisis=world.crisis?.();
    pen.fillText(crisis?'Taj Mahal':'Taj Mahal · F7',gateX,site.z-57);
    if(crisis){
      pen.lineWidth=3;pen.strokeStyle='#101525';
      function pin(point,name,color){
        const {x,z}=point;
        pen.fillStyle=color;pen.beginPath();pen.arc(x,z,5,0,Math.PI*2);pen.fill();
        const tx=x>285?x-pen.measureText(name).width-9:x+9;
        pen.strokeText(name,tx,z+4);pen.fillText(name,tx,z+4);
      }
      if(['travel','pack'].includes(crisis.state))pin(crisis.market,'Heritage Market','#ffe198');
      else {
      for(const s of crisis.sites)pin(s.spot,s.name,s.saved?'#6febae':'#ffc066');
      pin(crisis.maw,'Hour Eater','#ff7871');
      }
    }
    pen.strokeStyle='#53eaff';pen.lineWidth=2;
    pen.beginPath();pen.arc(player.x,player.z,10,0,Math.PI*2);pen.stroke();
    pen.fillStyle='white';pen.fillRect(player.x-3,player.z-3,6,6);
    panel.append(canvas);
    panel.append('Cyan circle   You     /     Gold   Story stops');
  }
  function toggle(next) {
    mode=mode===next?'':next;
    openWheel(false);aiming(false);
    hud.classList.toggle('lens',mode==='photo'||mode==='camera');
    panel.replaceChildren();
    panel.hidden=!mode;
    panel.dataset.mode=mode;
    if(!mode)return;
    if(mode==='camera'||mode==='photo') {
      center.copy(player);center.y+=1.14;
      orbit.setFromVector3(camera.position.clone().sub(center));
      panel.textContent=mode==='photo'?'PHOTO   /   Mouse to orbit   ·   Scroll to zoom   ·   Click to save   ·   F2 to exit':'CAMERA   /   Click to save   ·   F3 to exit';
      photoFrame();return;
    }
    const heading=document.createElement('strong');
    heading.textContent=mode==='map'?'KAILASA   /   CITY MAP':'OBJECTIVES';
    panel.append(heading);
    if(mode==='map')map();
    else {
      const first=document.createElement('div');
      first.textContent='01   ◆   Visit the Taj Mahal    ·    '+(world.mission.done?'Complete':Math.round(Math.hypot(player.x-gateX,player.z-site.z))+' m');
      first.style.color='#ffd47e';
      panel.append(first);
      const crisis=world.crisis?.();
      if(crisis){
        const row=(text,color)=>{
          const item=document.createElement('div');
          item.textContent=text;item.style.color=color;panel.append(item);
        };
        if(['travel','pack'].includes(crisis.state)){
          row('02   ◆   '+(crisis.state==='travel'?'Reach':'Defend')+' Heritage Market   ·   '+Math.round(player.distanceTo(crisis.market))+' m','#ffe198');
        }else{
        row('03   ◆   Destroy the Hour Eater   ·   '+Math.round(player.distanceTo(crisis.maw))+' m','#ffac89');
        for(const s of crisis.sites)row('Optional   ·   '+s.name+'   ·   '+(s.saved?'Saved':Math.round(player.distanceTo(s.spot))+' m'),s.saved?'#6febae':'#ffd47e');
        }
      }
      panel.append(crisis?.state==='travel'?'F   Rocket flight':crisis?.state==='pack'?'Clear the market':crisis?'5   Change waypoint   ·   E   Join rescue':'G   Drone battle');
    }
    panel.append('Esc to return');
  }
  // Show the same move names that the simulation uses.
  const tabs=Array.from(byId('move-tabs').children);
  function showMoves(index){
    const rows=byId('move-rows');
    rows.replaceChildren();
    tabs.forEach((button,i)=>button.setAttribute('aria-pressed',i===index));
    const keys={neutral:'Still',forward:'W',left:'A',right:'D',back:'S'};
    for(const [direction,row] of Object.entries(index===0?routes:armRoutes)){
      const line=document.createElement('div');
      const key=document.createElement('kbd');
      key.textContent=keys[direction];
      line.append(key,row.map(m=>index===2?m.cut:m.name).join('  ›  '));
      rows.append(line);
    }
  }
  tabs.forEach((button,i)=>button.addEventListener('click',()=>showMoves(i)));
  showMoves(1);
  return {setArm,toggle,select,scroll,mouse,aiming,openWheel,capture,
    get mode(){return mode;},get paused(){return mode && mode!=='camera';},
    get wheeling(){return !wheel.hidden;},get aimingNow(){return aim||mode==='camera';},
    get gadget(){return gadgets[selected];}};
}
