import {createWheelFX} from './wheelFX.js';
import {sound} from './soundscape.js';
import * as T from 'three';

const V=T.Vector3, up=new V(0,1,0);
const blue=0x53ecff, gold=0xffaf48, violet=0xb892ff;
const metal=new T.MeshStandardMaterial({color:0x172541,metalness:.52,roughness:.29});
const enamel=new T.MeshStandardMaterial({color:0xe2e8ef,roughness:.3});
const glow=new T.MeshBasicMaterial({color:new T.Color(.21,2.1,3.6)});
const fire=new T.MeshBasicMaterial({color:new T.Color(3.8,1.22,.17)});
const rainEdge=new T.ConeGeometry(.32,2.7,4).rotateX(Math.PI);
const box=new T.BoxGeometry(),nozzle=new T.CylinderGeometry(.19,.22,.16,12).rotateX(Math.PI/2);
const plume=new T.ConeGeometry(.115,.78,10).rotateX(-Math.PI/2);
function part(group,geometry,mat,x,y,z,w=1,h=1,d=1){
  const m=new T.Mesh(geometry,mat);
  m.position.set(x,y,z);m.scale.set(w,h,d);group.add(m);return m;
}
function gauntlet(){
  const g=new T.Group();g.name='Rocket Palm';
  part(g,nozzle,metal,0,0,-.18);
  part(g,nozzle,glow,0,0,-.23,.92,.92,.63);
  part(g,plume,fire,0,0,-.65);
  part(g,plume,glow,0,0,-.51,.8,.8,.77);
  part(g,box,metal,0,0,.02,.45,.32,.41);
  part(g,box,enamel,0,.16,.01,.43,.09,.35);
  part(g,box,glow,0,.21,.03,.27,.02,.058);
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.115;
    part(g,box,enamel,x,.046,.235,.104,.22,.175);
    part(g,box,metal,x,-.084,.238,.099,.11,.147);
  }
  part(g,box,enamel,-.21,-.06,.124,.15,.17,.29).rotation.z=.42;
  for(const side of [-1,1]){
    part(g,box,enamel,side*.228,.02,-.03,.06,.23,.32);
    part(g,box,glow,side*.263,.02,-.03,.018,.04,.24);
    part(g,box,metal,side*.14,.208,.01,.065,.024,.26);
  }
  return g;
}
function rotor(){
  const g=new T.Group();g.name='Orbit Edge';
  for(let i=0;i<3;i++){
    const blade=new T.Group();g.add(blade);blade.rotation.z=i*2*Math.PI/3;
    part(blade,box,enamel,0,.46,0,.14,.85,.055).rotation.z=.21;
    part(blade,box,glow,-.076,.46,0,.036,.89,.062).rotation.z=.21;
  }
  return g;
}

export function createArmPowers({scene,world,player,drones,shots,blocked,clearPath,hit,blast,
    pulse,streak,sparks,emit,message,cooldown,fx,shake}){
  const jobs=[];
  const special=createWheelFX(scene,player);
  let detached=false;
  function task(step,obj){
    if(obj)scene.add(obj);
    jobs.push({age:0,step,obj});
  }
  function delay(seconds,fn){
    task(t=>{if(t<seconds)return;fn();return true});
  }
  function update(dt){
    special.update(dt);
    for(let i=jobs.length-1;i>=0;i--){
      const job=jobs[i];job.age+=dt;
      if(job.step(job.age,dt)){job.obj?.removeFromParent();jobs.splice(i,1)}
    }
  }
  function reset(){
    special.reset();
    for(const j of jobs)j.obj?.removeFromParent();
    jobs.length=0;detached=false;
  }
  function nearby(p,r){
    return drones.filter(d=>d.hp>0 && d.body.position.distanceToSquared(p)<=r*r && clearPath(p,d.body.position));
  }
  function lockOn(camera,aim){
    const f=camera.getWorldDirection(new V());
    let best=null,cost=Infinity;
    for(const d of drones){
      if(!d.hp)continue;
      const delta=d.body.position.clone().sub(camera.position),depth=delta.dot(f);
      if(depth<=0 || depth>camera.position.distanceTo(aim)+1.2)continue;
      const miss=delta.addScaledVector(f,-depth).length();
      if(miss>Math.max(.91,depth*.105) || !clearPath(camera.position,d.body.position))continue;
      const score=miss/depth+depth*.0004;
      if(score<cost){cost=score;best=d}
    }
    return best;
  }
  function detonate(p,r,power){
    blast(p,r,power,null);world.impacts.damage(p,r,power);
    sparks(p,1.3);shake(.11);
  }
  // Clip each ray to the first solid surface, including at low frame rates.
  function clip(start,end){
    const steps=Math.ceil(start.distanceTo(end)/.22),p=new V();
    for(let i=1;i<=steps;i++){
      p.lerpVectors(start,end,i/steps);
      if(p.y<=.03 || blocked(p.x,p.z,.09,p.y)){end.copy(p);return true}
    }
    return false;
  }
  function contacts(start,end,radius){
    const line=new T.Line3(start,end),p=new V();
    if(start.equals(end))return [];
    return drones.filter(d=>d.hp>0 && line.closestPointToPoint(d.body.position,true,p)
      .distanceTo(d.body.position)<radius+(d.elite?.9:.68))
      .sort((a,b)=>start.distanceToSquared(a.body.position)-start.distanceToSquared(b.body.position));
  }
  function beam(id,start,end,width,power,color,pierce=false){
    const wall=clip(start,end);
    const victims=contacts(start,end,width);
    for(const d of victims){
      hit(d,power,undefined,id==='burst'||id==='scatter'?'bullet':null);sparks(d.body.position,.65);
      if(!pierce){end.copy(d.body.position);break}
    }
    if(wall && (!victims.length||pierce))world.impacts.damage(end,.32,power);
    special.bolt(id,start,end,width*(id==='rail'?2.1:1),pierce?.32:.16);
    if(id==='rail'){
      for(let i=1;i<=4;i++)special.arc(id,start.clone().lerp(end,i/5),1.38,Math.PI/2,.33,true,false,Math.atan2(end.x-start.x,end.z-start.z));
    }
    for(const d of victims.slice(0,pierce?4:1))special.impact(id,d.body.position,id==='rail'?1.2:.53,0);
    if(wall && !victims.length)special.scatter(id,end,16,5);
    streak(start,end,color,width*.51,pierce?.27:.14);
    emit(end,4);
  }
  function cut(id,start,dir,tilt){
    const p=start.clone(),victims=new Set();
    const speed=id==='wave'?62:36, range=id==='wave'?88:22;
    const radius=id==='fan'?1.12:id==='wave'?5:1.86;
    const damage=id==='wave'?106:id==='fan'?42:62;
    const across=new V().crossVectors(up,dir).normalize().applyAxisAngle(dir,tilt);
    const finish=special.crescent(id,p,dir,tilt,range/speed+.12,radius);
    task((time,dt)=>{
      const old=p.clone();
      p.addScaledVector(dir,Math.min(dt*speed,Math.max(0,range-start.distanceTo(old))));
      const wall=clip(old,p);
      // Sweep the blade's width in its actual cut plane.
      for(const d of drones){
        if(!d.hp || victims.has(d))continue;
        if(id==='wave' && d.worm && world.wormClosest){
          // Sweep the full ten-metre edge against the moving spine, once per cast.
          const q=new V();
          const steps=Math.max(1,Math.ceil(old.distanceTo(p)));
          for(let j=0;j<=steps && !victims.has(d);j++){
            for(let k=-5;k<=5;k++){
              q.lerpVectors(old,p,j/steps).addScaledVector(across,k);
              const seg=world.wormClosest(q);
              if(!seg || seg.dist>seg.radius+.25 || !clearPath(old,q))continue;
              victims.add(d);
              hit(d,damage,seg.index,id,q);
              special.impact(id,q,1.55,.5);
              sparks(q,1.2);
              break;
            }
          }
          continue;
        }
        const target=d.body.position;
        const along=T.MathUtils.clamp(target.clone().sub(p).dot(across),-radius,radius);
        const offset=across.clone().multiplyScalar(along);
        const a=old.clone().add(offset),b=p.clone().add(offset);
        if(!contacts(a,b,.18).includes(d)||!clearPath(old,target))continue;
        victims.add(d);hit(d,damage);special.impact(id,target,.87,.32);
      }
      special.scatter(id,p.clone().addScaledVector(across,(Math.random()-.5)*radius*1.7),3,3);
      if(wall || time>=range/speed){
        if(wall){world.impacts.damage(p,.52,damage);special.impact(id,p,.83,.27)}
        finish();return true;
      }
    });
  }
  function launch(start,aim,lock,rig,fist){
    const id=fist?'fist':'return';
    const obj=fist?gauntlet():rotor(),touched=new Set();
    obj.position.copy(start);
    const dir=aim.clone().sub(start).normalize();
    let returning=false,recallDelay=0;
    if(fist)detached=true;
    task((t,dt)=>{
      const p=obj.position,old=p.clone();
      if(recallDelay>0){recallDelay-=dt;return}
      const goal=returning ? rig.palm(new V()) : (fist && lock?.hp ? lock.body.position : aim);
      const step=(returning?45:fist?30:29)*dt;
      const distance=p.distanceTo(goal);
      if(returning && (distance<step+.18 || t>3.4)){
        if(fist)detached=false;
        emit(goal,5);return true;
      }
      if(returning || fist)dir.subVectors(goal,p).normalize();
      p.addScaledVector(dir,Math.min(step,distance));
      obj.lookAt(p.clone().add(dir));
      if(!fist)obj.rotateZ(t*21);
      const wall=!returning && clip(old,p);
      special.trail(id,old,p);
      if(fist){
        obj.children[2].scale.y=.92+.28*Math.cos(t*61);
        obj.children[3].scale.y=.75+.25*Math.sin(t*65);
      }else if(Math.floor(t*16)!==Math.floor((t-dt)*16)){
        special.arc(id,p,1.05,t*4,.16);
      }
      const targets=contacts(old,p,fist?.24:.68);
      if(!fist)for(const d of targets){
        if(!touched.has(d)&&clearPath(player.clone().add(up),d.body.position)){
          touched.add(d);hit(d,56);special.impact(id,d.body.position,.83,.68);sparks(d.body.position,.85);
        }
      }
      if(!returning && (wall || distance<=step || t>(fist?1.48:.7) || (fist && targets.length))){
        if(fist){
          recallDelay=.115;
          special.impact(id,p,1.46);detonate(p,3.2,118);
          for(const d of targets)if(d.hp)d.recoil=dir.clone().multiplyScalar(16);
        }else if(wall)world.impacts.damage(p,.65,32);
        returning=true;touched.clear();
      }
    },obj);
  }
  function area(point,radius){
    const p=player.clone().add(up);
    if(p.distanceTo(point)>radius)point.copy(point.sub(p).setLength(radius).add(p));
    return point;
  }
  function cast(skill,ctx,begin){
    const [id,name,cd,,code]=skill;
    const key=code||id;
    if(cooldown[key]>0){message(name+'  ·  '+cooldown[key].toFixed(1)+' s');return}
    if(detached){message('Palm returning');return}
    if(id==='slam'&&!ctx.grounded){message('Land before using Quake');return}
    if(ctx.flying && ctx.mode!==2){message('Fold the wings with F first');return}
    if(id==='grenade'&&!ctx.ammo.grenade()){message('Grenades recharging');return}
    if((id==='burst'||id==='scatter')&&!ctx.ammo.spend(id==='burst'?6:1)){message('Reloading');return}
    if(code){
      ctx.use(code,code==='Throw'?{lock:lockOn(ctx.camera,ctx.aim),point:ctx.aim}:null,id);
      if(cooldown[key]>0){
        special.charge(id,.22,ctx.rig);
        if(id==='shield'){
          special.field(id,player.clone().add(up),1.7,1.45,true);
          special.kick(id,player);
        }
      }
      return;
    }
    const worm=id==='rain' && drones.find(d=>d.worm && d.hp>0);
    const mark=worm && world.wormRainTarget?.(ctx.camera.position,ctx.aim,90);
    const lock=mark ? worm : lockOn(ctx.camera,ctx.aim);
    const aim=lock?lock.body.position.clone():ctx.aim.clone();
    if(mark)world.wormRainPoint(mark,aim);
    const blade=ctx.mode===1,gun=ctx.mode===2;
    const contact=({rail:.36,strike:.3,slam:.36,cross:.31,return:.29,rain:.38,fan:.3,ward:.2})[id] ?? (gun?.14:blade?.24:.21);
    const move={age:0,side:-1,slip:0,orbit:0,aim,contact,length:contact+.31,skill:id,
      both:['cross','clap','slam','ward','fan'].includes(id),blade,salvo:gun,
      pull:id==='well',waveSent:true};
    if(blade){
      const [sweep,lift]=({rain:[.15,1.12],cross:[1,.92],return:[-1.18,.34],fan:[-.88,-.2],ward:[.18,.4]})[id] || [1.04,.12];
      move.arm={sweep,lift};
    }
    special.charge(id,contact,ctx.rig);
    cooldown[key]=cd;message(name,.72);
    move.impact=probes=>{
      const tone={emp:'emp',chain:'laser',rail:'beam',strike:'deep',scatter:'scatter',burst:'gun',fist:'launch',slam:'rumble',clap:'blast',well:'emp'};
      sound(tone[id]||(blade?'heavy':'clang'),.62,null,.13,id==='burst'?.58:1.8);
      const base=player.clone().add(up);
      const origin=gun?(ctx.rig.getMuzzleWorldPos(new V())||base):probes[0]?.start?.clone()||base;
      if(mark && worm.hp>0)world.wormRainPoint(mark,aim);
      else if(lock?.hp)aim.copy(lock.body.position);
      const dir=aim.clone().sub(origin).normalize();
      const right=new V().crossVectors(dir,up).normalize();
      const point=area(aim.clone(),id==='rain'?90:32);
      if(!lock && ['well','rain','strike','emp'].includes(id))point.y=Math.min(point.y,base.y+.5);
      clip(base,point);
      special.scatter(id,origin,blade?34:18,5,dir);
      special.kick(id,origin,['slam','well','strike','burst','rain'].includes(id)?.23:.78);
      emit(origin,7);
      if(gun && id!=='grenade')ctx.muzzle(origin,dir,id==='rail'?1.65:.85);
      switch(id){
        case 'fist':case 'return':
          launch(origin,aim.clone(),lock,ctx.rig,id==='fist');break;
        case 'clap':
          for(const d of nearby(base,10)){
            const delta=d.body.position.clone().sub(base).normalize();
            if(delta.dot(dir)<.48)continue;
            hit(d,78);d.recoil=delta.multiplyScalar(26);sparks(d.body.position,1);
          }
          for(let i=-3;i<=3;i++)streak(base,base.clone().addScaledVector(dir,7).addScaledVector(right,i*1.7),gold,.17,.3);
          for(let i=0;i<3;i++)delay(i*.064,()=>special.arc(id,base,4+i*2,.08*i,.32,false,false,Math.atan2(dir.x,dir.z)));
          world.impacts.damage(base.clone().addScaledVector(dir,3),3,88);shake(.13);break;
        case 'slam':
          for(const d of nearby(base,6)){d.lift=.48;d.stun=1;d.recoil=null}
          special.impact(id,player,2.85);
          const floor=player.clone();
          for(let i=0;i<11;i++){
            const a=i*2*Math.PI/11,ray=new V(Math.cos(a),0,Math.sin(a));
            let last=floor.clone().addScaledVector(up,.11);
            for(let j=1;j<=4;j++){
              const next=floor.clone().addScaledVector(ray,j*1.53);
              next.x+=Math.cos(i+j*3)*.34;next.z+=Math.sin(i+j*3)*.38;next.y+=.105;
              const from=last;
              delay(j*.025,()=>{
                special.bolt(id,from,next,.15-j*.022,.49);
                if(j===4){
                  special.scatter(id,next,16,9,up);
                  world.particles.emitLandingSmoke?.(next,.56);
                }
              });
              last=next;
            }
          }
          detonate(base,7,116);ctx.crater(player.clone());
          world.particles.emitLandingSmoke?.(player,1.6);break;
        case 'well':
          special.field(id,point,3.3,1.48);
          special.bolt(id,origin,point,.19,.4);
          streak(origin,point,violet,.18,.38);
          task((t,dt)=>{
            if(Math.floor(t*5)!==Math.floor((t-dt)*5)){
              const a=t*11;
              const start=point.clone().add(new V(4*Math.cos(a),Math.sin(2*a),4*Math.sin(a)));
              special.scatter(id,start,16,10,point.clone().sub(start).normalize());
              special.bolt(id,start,point,.07,.18);
            }
            for(const d of nearby(point,9)){
              d.pull=.2;d.stun=.55;d.recoil=null;d.lift=0;d.destination=point;
            }
            if(t>1.4){special.impact(id,point,1.65);detonate(point,4,92);return true}
          });break;
        case 'wave':case 'cross':case 'fan':{
          const count=id==='fan'?5:id==='cross'?2:1;
          for(let i=0;i<count;i++)delay(i*(id==='cross'?.14:.017),()=>{
            const v=dir.clone().applyAxisAngle(up,id==='fan'?(i-2)*.26:0);
            const tilt=id==='cross'?(i?-.82:.82):.12;
            cut(id,origin,v,tilt);
            special.arc(id,origin,id==='fan'?2.4:id==='wave'?5:3.7,id==='cross'?(i?-.9:.9):.07,.39,false,false,Math.atan2(v.x,v.z));
            if(i && id==='cross')special.kick(id,origin,1,-1);
          });
          break;
        }
        case 'rain':{
          // Preserve cover and release the lock if the target burrows or dies.
          const center=point.clone(), next=new V();
          const track=()=>{
            if(!lock?.hp)return;
            if(mark){
              if(!world.wormRainPoint(mark,next))return;
            }else next.copy(lock.body.position);
            if(next.distanceToSquared(base)<=96**2 && clearPath(base,next))center.copy(next);
          };
          special.field(id,center,3.2,1.12);
          pulse(center,3.4,blue);
          task(t=>{track();return t>=1.12});
          for(let i=0;i<7;i++)delay(.08+.095*i,()=>{
            const sword=new T.Group();
            const angle=i*2.4;
            const spread=i?Math.min(1.38,(mark?.radius??4)*.48):0;
            const offset=new V(Math.cos(angle),0,Math.sin(angle)).multiplyScalar(spread);
            // Tip is at the group origin so the strike lands on the exact contact frame.
            part(sword,rainEdge,glow,0,1.35,0);
            part(sword,box,enamel,0,2,0,.18,1.53,.18);
            part(sword,box,metal,0,2.75,0,1.02,.14,.23);
            part(sword,box,glow,0,2.86,0,.8,.07,.15);
            part(sword,box,metal,0,3.15,0,.14,.56,.14);
            sword.rotation.y=angle;
            const end=new V(),prev=new V();
            sword.position.copy(center).add(offset).addScaledVector(up,14);
            task(t=>{
              const fraction=Math.min(1,t/.36);
              end.copy(center).add(offset);
              prev.copy(sword.position);
              sword.position.copy(end).addScaledVector(up,14*(1-fraction*fraction));
              const blockedFall=clip(prev,sword.position);
              streak(prev,sword.position,blue,.12,.12);
              if(!blockedFall && fraction<1)return false;
              end.copy(sword.position);
              special.impact(id,end,i===6?1.32:.81,.52);
              blast(end,2.25,22,null,id);
              world.impacts.damage(end,1.3,12);sparks(end,.65);
              return true;
            },sword);
          });
          break;
        }
        case 'ward':
          special.field(id,base,2.42,2,true);
          task((t,dt)=>{
            const p=player.clone().add(up);
            for(const s of shots)if(s.enemy && s.obj.position.distanceTo(p)<3){s.life=0;sparks(s.obj.position,.7)}
            if(Math.floor(t*4)!==Math.floor((t-dt)*4)){
              fx.emitSlashWave(p,dir.clone().applyAxisAngle(up,t*9),.3,1,blue);blast(p,3.5,17,null);
            }
            return t>=2;
          });break;
        case 'rail':beam(id,origin,origin.clone().addScaledVector(dir,65),.19,158,blue,true);shake(.12);break;
        case 'burst':
          for(let i=0;i<6;i++)delay(i*.065,()=>{
            const a=ctx.rig.getMuzzleWorldPos(new V())||origin;
            special.kick(id,a,1,i%2?-1:1);
            beam(id,a,a.clone().addScaledVector(aim.clone().sub(a).normalize(),52),.085,21,gold);
          });break;
        case 'grenade':ctx.grenade();break;
        case 'emp':
          special.bolt(id,origin,point,.3,.22);
          special.impact(id,point,2.7);
          special.field(id,point,5.5,.69);
          streak(origin,point,blue,.17,.25);pulse(point,7,blue);
          for(const d of nearby(point,7)){hit(d,54);d.stun=3;d.aim=null;d.fire=3}
          break;
        case 'chain':{
          let a=origin;
          const visited=new Set();
          for(let i=0;i<4;i++){
            const d=i===0?lock||nearby(point,3)[0]:nearby(a,9).filter(n=>!visited.has(n))
              .sort((l,r)=>l.body.position.distanceTo(a)-r.body.position.distanceTo(a))[0];
            if(!d||!clearPath(a,d.body.position)){if(!i){special.bolt(id,a,point,.18);special.impact(id,point,1)}break}
            visited.add(d);const b=d.body.position.clone();
            let last=a;
            for(let j=1;j<=7;j++){
              const next=a.clone().lerp(b,j/7);
              if(j<7)next.y+=Math.sin(j*4)*.29;
              special.bolt(id,last,next,.12,.32);
              streak(last,next,violet,.085,.28);last=next;
            }
            special.impact(id,b,.82,.55);hit(d,86-i*8);sparks(b,1);a=b;
          }break;
        }
        case 'scatter':
          for(let i=-4;i<=4;i++){
            const end=origin.clone().addScaledVector(dir,16).addScaledVector(right,i*.81);
            end.y+=Math.sin(i*4)*1.1;beam(id,origin,end,.09,23,gold);
          }shake(.08);break;
        case 'strike':
          special.field(id,point,4.25,.84);
          special.arc(id,point,4.5,0,.8,true);streak(origin,point,gold,.045,.7);
          delay(.78,()=>{
            const sky=point.clone().addScaledVector(up,42);
            special.bolt(id,sky,point,1.5,.63);
            streak(sky,point,gold,.8,.48);
            special.impact(id,point,3.15,1.25);
            detonate(point,6,182);
          });
          break;
      }
    };
    begin(move);
  }
  return {special,cast,update,reset,get detached(){return detached}};
}
