import {site} from './tajSite.js';
import {CanvasTexture, MeshBasicMaterial, InstancedMesh, Object3D, PlaneGeometry, Box3,Vector3,CurvePath,LineCurve3,QuadraticBezierCurve3} from 'three';

function circuit(x1,x2,z1,z2){
  const path=new CurvePath();
  const pts=[[x1,z1],[x2,z1],[x2,z2],[x1,z2]].map(([x,z])=>new Vector3(x,0,z));
  const toward=(a,b)=>a.clone().lerp(b,Math.min(.49,6/a.distanceTo(b)));
  for(let i=0;i<4;i++){
    const a=pts[i],b=pts[(i+1)%4],c=pts[(i+2)%4];
    path.add(new LineCurve3(toward(a,b),toward(b,a)));
    path.add(new QuadraticBezierCurve3(toward(b,a),b,toward(b,c)));
  }
  return path;
}

// A single instanced contact layer keeps tyres grounded even in full shade.
function chassisShadows(scene, fleet) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=96;
  const ctx=canvas.getContext('2d');
  ctx.filter='blur(7px)';
  ctx.beginPath();
  ctx.roundRect(13,13,70,70,15);
  ctx.fill();
  const mat=new MeshBasicMaterial({
    map:new CanvasTexture(canvas),transparent:true,depthWrite:false,opacity:.54
  });
  const batch=new InstancedMesh(new PlaneGeometry(1,1).rotateX(-Math.PI/2),mat,fleet.length);
  batch.frustumCulled=false;
  batch.userData.noCull=true;
  scene.add(batch);
  const pose=new Object3D();
  return () => {
    let count=0;
    for(const v of fleet){
      const g=v.group;
      if(!g.visible || g.userData.destroyed)continue;
      pose.position.set(g.position.x,.048,g.position.z);
      pose.rotation.y=g.rotation.y;
      pose.scale.set(v.width*2.8,1,v.length*2.7);
      pose.updateMatrix();
      batch.setMatrixAt(count++,pose.matrix);
    }
    batch.count=count;
    batch.instanceMatrix.needsUpdate=true;
  };
}

export function cityTraffic(scene,vehicles){
  const models=vehicles.filter(v=>v.typeCode==='car');
  for(const v of vehicles){
    v.group.updateMatrixWorld(true);
    const size=new Box3().setFromObject(v.group).getSize(new Vector3());
    v.width=size.x/2;v.length=size.z/2;v.height=size.y;
    for(const wheel of v.wheels)wheel.userData.rolling=true;
  }
  const extra=[];
  function populate(path,count,speed=7.6){
    const length=path.getLength();
    for(let i=0;i<count;i++){
      const v=models[extra.length%models.length],group=v.group.clone(),wheels=[];
      group.name='CityCar';
      group.traverse(n=>{if(n.userData.rolling)wheels.push(n)});
      scene.add(group);
      extra.push({...v,group,wheels,path,loop:length,distance:length*(i+.35)/count,speed});
    }
  }
  populate(circuit(-52,52,20,170),8);
  populate(circuit(-52,52,242,478),11);
  for(const side of [-1,1]){
    for(const [l,r,a,b,count] of [[54,104,22,100,5],[54,104,100,168,4],[54,104,168,320,7],
      [54,104,320,480,7],[144,192,240,400,7],[192,248,240,400,7],[144,248,400,480,6]]){
      const path=circuit(side*(l+2),side*(r-2),a+2,b-2);
      populate(path,count);
    }
    // Outer avenues have no east-west links at their northern ends.
    for(const x of [144,192,248]){
      const path=circuit(side*(x-2),side*(x+2),9,237);
      populate(path,7,7);
    }
  }
  // Keep vehicles in formation along the central road. Ease out to the
  // ring road and steer along its tangent before rejoining the lane.
  for(const v of vehicles){
    v.lane=v.group.position.x;
    v.speed=6.8;
  }
  const fleet=vehicles.concat(extra);
  const updateShadows=chassisShadows(scene,fleet);
  function update(dt){
    for(const v of vehicles){
      const car=v.group;
      const offset=car.position.z-320;
      const angle=Math.min(1,Math.abs(offset)/34)*Math.PI/2;
      const bend=(Math.sign(v.lane)*20-v.lane);
      const slope=-bend*Math.sin(2*angle)*Math.PI/68*Math.sign(offset);
      car.position.x=v.lane+bend*Math.cos(angle)**2;
      car.rotation.set(0,Math.atan2(v.dir*slope,v.dir),0);
      car.position.z+=v.dir*v.speed*dt/Math.hypot(1,slope);
      if(car.position.z>475)car.position.z-=483;
      if(car.position.z< -8)car.position.z+=483;
      if(car.visible)for(const wheel of v.wheels)wheel.rotation.x+=v.speed*dt*2.8;
    }
    for(const v of extra){
      v.distance=(v.distance+v.speed*dt)%v.loop;
      const t=v.distance/v.loop,p=v.path.getPoint(t),d=v.path.getPoint((t+.001)%1).sub(p);
      v.group.position.x=p.x;v.group.position.z=p.z;
      // Cloning a half-turn may decompose it into X and Z rotations.
      v.group.rotation.set(0,Math.atan2(d.x,d.z),0);
      if(v.group.visible)for(const w of v.wheels)w.rotation.x+=v.speed*dt*2.8;
    }
    updateShadows();
  }
  update(0);
  return {update,vehicles:fleet};
}

export function sidewalkRoutes(){
  const routes=[];
  function add(x,z,dx,dz,h=.06){
    const length=Math.hypot(dx,dz);
    routes.push({x,z,dx:dx/length,dz:dz/length,h,length,offset:(routes.length*.618%1)*length});
  }
  const cuts=[0,22,100,168,240,320,400,480];
  for(const sign of [-1,1]){
    for(const x of [0,54,104,144,192,248])for(let i=x?1:5;i<cuts.length;i++){
      const a=cuts[i-1]+9,b=cuts[i]-9;
      if(!x && cuts[i]===320){add(sign*10.1,a,0,285-a,.24);continue;}
      if(!x && cuts[i-1]===320){add(sign*10.1,355,0,b-355,.24);continue;}
      if(b-a<10)continue;
      for(const side of [-1,1])add(sign*(x?x+side*6.25:10+side),a,0,b-a,x?.05:.22);
    }
    for(const z of cuts.slice(1))for(const [a,b] of [[13,46],[62,96],[112,136],[152,184],[200,240]]){
      if(z<240 && b>100)continue;
      const edge=z===320 && a===13?25:a;
      add(sign*edge,z+sign*7.3,sign*(b-edge),0,.24);
    }
    for(let i=0;i<3;i++)add(site.x-48*site.scale+i*12,site.z+sign*6.8,10,0,.28);
    add(site.x-31.6*site.scale,site.z+sign*12,0,sign*24,.26);
    add(256.5,site.z+sign*18,0,sign*32,.21);
    add(254,site.z+sign*6,33,0,.19);
    add(262,site.z+sign*9,22,0,.19);
  }
  let lastX=-1000,lastZ=-1000;
  return (actors,p)=>{
    if(!p || Math.hypot(p.x-lastX,p.z-lastZ)<7)return;
    lastX=p.x;lastZ=p.z;
    for(const r of routes)r.dist=Math.hypot(r.x+r.dx*r.offset-p.x,r.z+r.dz*r.offset-p.z);
    const nearby=new Set(routes.slice().sort((a,b)=>a.dist-b.dist).slice(0,actors.length));
    const free=actors.filter(a=>!nearby.delete(a.route));
    for(const r of nearby){
      const a=free.pop();
      a.route=r;a.x=r.x+r.dx*r.offset;a.z=r.z+r.dz*r.offset;
      a.yaw=Math.atan2(r.dx*a.dir,r.dz*a.dir);
      a.bubbleOpacity=0;a.walkFactor=1;
    }
  };
}
