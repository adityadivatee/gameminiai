import {site,gateX,inGardens} from './tajSite.js';
import {Vector3} from 'three';

export const entrance=new Vector3(gateX,.46*site.scale,site.z);

export function firstMission(hud){
  const label=document.createElement('div'),pin=document.createElement('div');
  label.style.cssText='position:absolute;top:7%;left:50%;transform:translateX(-50%);background:linear-gradient(90deg,transparent,#101a30eb 14% 86%,transparent);padding:9px 42px;white-space:nowrap;color:#fff5d8;font:600 15px Georgia;pointer-events:none';
  pin.style.cssText='position:absolute;transform:translate(-50%,-50%);white-space:nowrap;text-align:center;color:white;font:bold 13px system-ui;text-shadow:0 2px 4px #101521;pointer-events:none';
  pin.innerHTML='<div style="color:#ffdc83;font-size:30px;filter:drop-shadow(0 1px 3px #261423)">➤</div><span style="background:#121c30d9;padding:3px 9px;border-radius:6px"></span>';
  hud.append(label,pin);
  const point=new Vector3();
  let age=0,done=false,active=false,toast=0;
  function reset(){active=false;done=false;age=0;label.hidden=pin.hidden=true}
  reset();
  function start(){
    reset();active=true;label.hidden=false;
    label.innerHTML='<small style="color:#ffcf74;letter-spacing:2px">01　◆　</small>Find the Taj Mahal';
  }
  function update(dt,p,camera){
    if(!active)return;
    if(done){if((toast-=dt)<=0){label.hidden=true;active=false}return}
    age+=dt;
    const atGate=p.x>=site.x-89 && p.x<=entrance.x && Math.abs(p.z-site.z)<12;
    if((inGardens(p)||atGate) && p.y<60){
      done=true;toast=5;pin.hidden=true;
      label.textContent='◆　Mission complete　·　Taj Mahal';return true;
    }
    if(age<60)return;
    guide(entrance,'Taj Mahal',p,camera,9);
  }
  function objective(title){
    active=false;
    label.hidden=!title;
    pin.hidden=true;
    label.textContent=title;
  }
  function guide(destination,name,p,camera,offset=0){
    pin.hidden=false;
    // Aim at the gate in camera space, retaining left/right behind the player.
    point.copy(destination);point.y+=offset;
    camera.updateMatrixWorld();
    point.applyMatrix4(camera.matrixWorldInverse);
    const behind=point.z>=0;
    if(behind){point.x=point.x<0?-1:1;point.y=0}
    else point.applyMatrix4(camera.projectionMatrix);
    const clamp=Math.max(1,Math.abs(point.x)/.78,Math.abs(point.y)/.64);
    pin.style.left=(50+50*point.x/clamp)+'%';
    const top=50-50*point.y/clamp;
    if(name==='Maw' && !behind && clamp===1 && p.distanceTo(destination)<45){
      pin.hidden=true;return;
    }
    pin.style.top=(name==='Maw'?Math.max(32,top):top)+'%';
    const arrow=pin.firstChild;
    arrow.textContent=clamp>1?'➤':'◆';
    arrow.style.transform='rotate('+Math.atan2(-point.y*innerHeight,point.x*innerWidth)+'rad)';
    pin.lastChild.textContent=name+' · '+Math.round(p.distanceTo(destination))+' m';
  }
  return {start,reset,update,objective,guide,get done(){return done},get guiding(){return !pin.hidden}};
}
