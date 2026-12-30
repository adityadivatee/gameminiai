import * as T from 'three';

const spark=new T.MeshBasicMaterial({color:new T.Color(3.4,2.6,1.1)});
const corona=new T.MeshBasicMaterial({color:0xff4a18,transparent:true,opacity:.47,blending:T.AdditiveBlending,depthWrite:false});
const cylinder=new T.CylinderGeometry(1,1,1,12);
const orb=new T.SphereGeometry(1,12,8);
const reticle=new T.TorusGeometry(1,.033,5,40);
const up=new T.Vector3(0,1,0);

import {sound} from './soundscape.js';
export function breath(d,scene){
  const group=new T.Group();group.userData.noCull=true;group.name='Sunfire breath';
  scene.add(group);
  const core=new T.Mesh(cylinder,spark),halo=new T.Mesh(cylinder,corona);
  const mouth=new T.Mesh(orb,spark),marker=new T.Mesh(reticle,corona);
  group.add(core,halo,mouth,marker);group.visible=false;
  marker.rotation.x=Math.PI/2;
  const target=new T.Vector3(),origin=new T.Vector3(),delta=new T.Vector3(),end=new T.Vector3();
  let age=-2.25-((d.slot-1)%4)*.89,connected=false,scorched=false;
  function cancel(){age=-1.5;group.visible=false}
  function update(dt,player,p,blocked,world,contact){
    age+=dt;
    if(age<0 || d.stun>0){group.visible=false;return}
    if(age>2){cancel();age=-2.25;return}
    if(age<dt)sound('dragon',.46,d.body.position,5,1.7);
    if(age<.95){
      target.copy(p);connected=scorched=false;
    }
    group.visible=true;
    d.body.updateWorldMatrix(true,false);
    d.mouth.getWorldPosition(origin);
    mouth.position.copy(origin);
    const fire=age>=1.3;
    mouth.scale.setScalar(fire?.32:.07+age*.15);
    delta.subVectors(target,origin);
    const range=delta.length();
    delta.normalize();
    end.copy(origin);
    let dist=0;
    while(dist<range+4){
      dist=Math.min(dist+.45,range+4);end.copy(origin).addScaledVector(delta,dist);
      if(blocked(end.x,end.z,.12,end.y)||end.y<world.getTerrainHeight(end.x,end.z)+.15)break;
    }
    marker.position.copy(target);marker.position.y=player.y+.14;
    marker.scale.setScalar(fire?1.15:2.3-age);
    core.visible=fire;
    for(const layer of [core,halo]){
      const width=fire?(layer===core?.122:.34+.065*Math.sin(age*42)):.028;
      layer.scale.set(width,dist,width);
      layer.quaternion.setFromUnitVectors(up,delta);
      layer.position.lerpVectors(origin,end,.5);
    }
    if(fire){
      if(!scorched){
        sound('breath',.69,origin,.4);
        world.impacts.damage(end,3.7,155);
        world.particles.emitBurst(end,20,'landing');scorched=true;
      }
      if(!connected && new T.Line3(origin,end).closestPointToPoint(p,true,new T.Vector3()).distanceTo(p)<.91){
        connected=true;contact();
      }
    }
  }
  return {update,cancel,remove:()=>scene.remove(group),
    get charge(){return group.visible?T.MathUtils.smoothstep(age,0,1.25):0},
    get kick(){return group.visible && age>=1.3?Math.exp(-8*(age-1.3)):0}
  };
}

export function damageLabels(scene){
  const pool=[];
  let cursor=0;
  function pop(d,amount,contactPoint){
    let slot=pool[cursor];
    if(!slot){
      const canvas=document.createElement('canvas');canvas.width=192;canvas.height=96;
      const sprite=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(canvas),depthTest:false,depthWrite:false}));
      sprite.userData.noCull=true;sprite.renderOrder=805;
      scene.add(sprite);
      slot=pool[cursor]={sprite,ctx:canvas.getContext('2d')};
    }
    cursor=(cursor+1)%16;
    const {ctx,sprite}=slot;
    ctx.clearRect(0,0,192,96);ctx.font='italic 900 64px sans-serif';ctx.textAlign='center';
    ctx.strokeStyle='#1c1128';ctx.lineWidth=10;ctx.strokeText(amount,96,70);
    ctx.fillStyle=d.hp?(amount>=34?'#ffe47a':'#fff'):'#ff8b46';ctx.fillText(amount,96,70);
    sprite.material.map.needsUpdate=true;sprite.visible=true;
    sprite.position.copy(d.worm && contactPoint || d.body.position);sprite.position.y+=d.crown?3.5:1.7;
    slot.age=0;slot.side=cursor%2?1:-1;
  }
  function update(dt){
    for(const s of pool){
      if(!s.sprite.visible)continue;
      s.age+=dt;const a=s.age/.76;
      s.sprite.position.y+=dt*1.56;s.sprite.position.x+=dt*s.side*.52;
      const w=.95+.49*Math.sin(Math.min(1,a*4)*Math.PI);
      s.sprite.scale.set(w,w*.5,1);s.sprite.material.opacity=1-T.MathUtils.smoothstep(a,.56,1);
      if(a>=1)s.sprite.visible=false;
    }
  }
  return {pop,update,clear(){for(const s of pool)s.sprite.visible=false}};
}
