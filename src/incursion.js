import {breath} from './skyHunter.js';
import {chimera} from './myth.js';
import * as T from 'three';
import {tears,drops} from './fracture.js';
import {sound} from './soundscape.js';

const shard=new T.OctahedronGeometry(1), joint=new T.IcosahedronGeometry(1,1);
const horn=new T.ConeGeometry(1,1,6), block=new T.BoxGeometry();
const hide=new T.MeshStandardMaterial({color:0x301a48,roughness:.64,metalness:.42});
const scale=new T.MeshStandardMaterial({color:0x16152b,metalness:.54,roughness:.4});
const fire=new T.MeshBasicMaterial({color:new T.Color(3,.035,.46)});
const fang=new T.MeshBasicMaterial({color:0xffc29b});
const landings=[[74,19.8],[73,24.2],[69,21.2],[65,23.8],[62,20.2]];

// Run the same street raid on both sides of the cutscene handoff.
export function raidMarket(d,world,dt){
  const i=d.slot,p=d.body.position,[x,z]=landings[i];
  const prior=d.raidAge||0;
  const t=d.raidAge=prior+dt;
  const s=T.MathUtils.smoothstep;
  const period=3.6+i*.37;
  const phase=t%period;
  const charge=s(phase,.68,1.1)*(1-s(phase,1.28,1.94));
  const swipe=s(phase,.91,1.16)*(1-s(phase,1.19,1.55));
  const turn=t*(1.42-i*.084);
  const side=i%2?-1:1;
  const dx=1.72*Math.sin(turn)+charge*Math.cos(turn)*1.1;
  const dz=side*(1.1*(1-Math.cos(turn))+.64*charge*Math.sin(turn));
  const nx=x+dx,nz=z+dz;
  const stride=Math.min(1,Math.hypot(nx-p.x,nz-p.z)/Math.max(.001,dt*2.5));
  const floor=world.getTerrainHeight(nx,nz)+.98;
  p.set(nx,T.MathUtils.lerp(1.06,floor,s(t,0,.25))+.3*charge-.16*Math.sin(Math.PI*s(t,0,.38)),nz);
  d.body.rotation.set(0,Math.atan2(1.72*Math.cos(turn),side*1.1*Math.sin(turn)),0);
  const call=(1-s(t,.28,.76));
  d.pose(t*1.27+d.phase,charge*.5,swipe,stride, false,0,side*swipe,0,0,call);
  if(phase>=1.13 && phase-dt<1.13){
    const at=new T.Vector3(Math.sin(d.body.rotation.y),0,Math.cos(d.body.rotation.y)).add(p);
    at.y=floor-.92;
    world.impacts.damage(at,1.45,32);
    world.particles.emitBurst(at,9,'landing');
    sound(i%2?'growl':'bite',.59,p,.7,1.15);
  }
}

// Supply boxes along the avenue use the city's normal breakable colliders.
export function supplyStands(scene){
  const oak=new T.MeshStandardMaterial({color:0x9a552d});
  const pine=new T.MeshStandardMaterial({color:0xe3a562});
  for(const [x,z] of [[74,18.9],[65,25.15],[62,18.85]]){
    const stand=new T.Group();
    stand.userData.breakable='supplies';
    stand.position.set(x,.22,z);
    for(const [dx,y] of [[-.39,.38],[.39,.38],[0,1.13]]){
      function board(mat,x,y,z,w,h,d){
        const obj=new T.Mesh(block,mat);obj.position.set(x,y,z);
        obj.scale.set(w,h,d);obj.castShadow=true;stand.add(obj);
      }
      board(oak,dx,y,0,.72,.72,.74);
      for(const s of [-1,1]){
        board(pine,dx+.32*s,y,0,.085,.74,.79);
        board(pine,dx,y+.31*s,0,.74,.09,.8);
      }
    }
    scene.add(stand);
  }
}

export function beast(scene,i){
  const body=new T.Group(),chest=new T.Group(),limbs=[];
  scene.add(body);body.add(chest);
  body.userData.noCull=true;body.name='Rift prowler';body.visible=false;
  function part(parent,g,m,x,y,z,w,h,d,a=0){
    const o=new T.Mesh(g,m);
    o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.z=a;
    o.castShadow=m===hide||m===scale;parent.add(o);return o;
  }
  const pose=chimera(body,i);
  const bar=part(body,block,fire,0,1.53,0,1.18,.046,.03);bar.visible=false;
  return {body,bar,pose,monster:true,hp:165,max:165,slot:i,phase:i*2.4,stun:0,flash:0,pull:0,fire:1.75+i*.48};
}

const dialRim=new T.TorusGeometry(.83,.032,6,48,5.6);
const brass=new T.MeshStandardMaterial({color:0xffac46,emissive:0x88350d,metalness:.64,roughness:.32});
const ember=new T.MeshBasicMaterial({color:new T.Color(2.5,1.35,.41)});
export function sunwing(scene,position,i=1){
  const d=beast(scene,1);
  d.body.name='Sunwing';d.slot=i;d.phase=i*2.4;
  d.body.position.copy(position);d.body.scale.setScalar(1.38);
  d.body.visible=d.bar.visible=true;d.hp=d.max=200;
  d.mouth=d.body.getObjectByName('Jaw');
  d.beam=breath(d,scene);
  return d;
}
export function collector(scene){
  const boss=beast(scene,0),crown=new T.Group();
  boss.elite=true;boss.crown=crown;boss.hp=boss.max=360;
  boss.body.name='The Collector';
  boss.body.position.set(266,1.76,240);
  boss.body.rotation.y=Math.PI/2;
  boss.body.scale.setScalar(1.86);
  boss.body.visible=boss.bar.visible=true;
  boss.bar.position.y=1.91;boss.bar.visible=false;
  boss.body.add(crown);crown.position.set(0,.98,-.34);
  crown.add(new T.Mesh(dialRim,ember));
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    const tick=new T.Mesh(shard,i%3?brass:ember);
    tick.scale.set(.075,i%3?.15:.33,.1);
    tick.position.set(-.83*Math.sin(a),.83*Math.cos(a),0);
    tick.rotation.z=a;crown.add(tick);
  }
  for(const sign of [-1,1]){
    const wing=new T.Group();
    boss.body.add(wing);
    wing.position.set(.42*sign,.32,-.08);
    for(let j=0;j<5;j++){
      const spine=new T.Mesh(shard,j%2?brass:hide);
      spine.position.set(sign*(.35+j*.09),.36-j*.18,-.21);
      spine.scale.set(.15,.69-.063*j,.12);
      spine.rotation.z=-sign*(.64+j*.28);wing.add(spine);
    }
  }
  boss.summon=()=>[-1,1].map((side,i)=>{
    const d=beast(scene,i+1);
    d.body.position.copy(boss.body.position);d.body.position.z+=side*1.8;
    d.body.visible=d.bar.visible=true;
    return d;
  });
  return boss;
}

export function incursion(scene,world){
  const pack=tears.map((_,i)=>beast(scene,i));
  const point=new T.Vector3();
  function advance(t,dt){
    const s=T.MathUtils.smoothstep;
    pack.forEach((d,i)=>{
      const a=t-drops[i],f=T.MathUtils.clamp(1+a/2.45,0,1);
      d.body.visible=f>0;
      if(!f)return;
      const [x,y,z]=tears[i%2],[tx,tz]=landings[i];
      const p=d.body.position;
      if(a>=0){
        if(d.raidAge===undefined){
          p.set(tx,1.06,tz);
          d.body.scale.setScalar(.98);
          point.set(tx,.24,tz);
          world.impacts.slam(point);
          sound(i%2?'growl':'roar',i%2?.75:1.04,p,1.05,i%2?.65:1.55);
        }
        raidMarket(d,world,Math.min(a,dt));
        return;
      }
      p.set(T.MathUtils.lerp(x,tx,f),1.06+(y-1.06)*(1-f*f)+4*f*(1-f),T.MathUtils.lerp(z,tz,f));
      d.body.rotation.set(0,Math.PI/2,0);
      d.body.scale.setScalar(.98+1.4*(1-f));
      d.pose(t,Math.sin(f*Math.PI),Math.exp(-Math.abs(a)*7)+Math.exp(-Math.abs(a-1.1)*6));
    });
    if(t>=38){
      world.impacts.update(dt,null);
      world.particles.update(dt,t,{playerPos:point,isGrounded:true});
    }
  }
  function handoff(){
    pack.forEach((d,i)=>{
      const [x,z]=landings[i];
      if(d.raidAge===undefined)d.body.position.set(x,1.06,z);
      d.bar.visible=d.body.visible=true;
      d.body.scale.setScalar(.98);
    });
    pack.push(sunwing(scene,new T.Vector3(66,9,22),5));
    return pack;
  }
  return {advance,handoff};
}
