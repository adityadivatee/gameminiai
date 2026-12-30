import * as T from 'three';

// LOD already decides which city branches are visible. Three normally still
// recomposes every child's world matrix, even below an invisible root.
// Leave the character, effects, skeletons and later scene additions alone.
export function prepareCity(scene) {
  scene.updateMatrixWorld(true);
  const compose=T.Object3D.prototype.updateMatrix;
  // Even an unchanged Scene normally forces every descendant to multiply
  // its world matrix. Only mark a local transform dirty when its inputs move.
  function composeIfMoved(){
    const a=this.cityTransform,p=this.position,q=this.quaternion,s=this.scale;
    if(a[10]===(this.parent?.id??-1)&&a[0]===p.x&&a[1]===p.y&&a[2]===p.z&&
       a[3]===q.x&&a[4]===q.y&&a[5]===q.z&&a[6]===q.w&&
       a[7]===s.x&&a[8]===s.y&&a[9]===s.z)return;
    a[0]=p.x;a[1]=p.y;a[2]=p.z;
    a[3]=q.x;a[4]=q.y;a[5]=q.z;a[6]=q.w;
    a[7]=s.x;a[8]=s.y;a[9]=s.z;
    a[10]=this.parent?.id??-1;
    compose.call(this);
  }
  const normalUpdate=T.Object3D.prototype.updateMatrixWorld;
  function updateBranch(force) {
    if (!this.visible) {
      this.matrixWorldNeedsUpdate=true;
      return;
    }
    normalUpdate.call(this,force);
  }
  scene.traverse(node=>{
    if(node.matrixAutoUpdate && node.updateMatrix===compose && !node.isBone && !node.isSkinnedMesh){
      node.cityTransform=[...node.position,...node.quaternion,...node.scale,node.parent?.id??-1];
      node.updateMatrix=composeIfMoved;
    }
    if(node!==scene && node.children.length && node.updateMatrixWorld===normalUpdate)
      node.updateMatrixWorld=updateBranch;
  });
}

// NUM_POINT_LIGHTS is a compile-time constant in Three. Changing it when a
// lamp leaves the view recompiles every lit material. Fill inactive slots with
// zero-energy lights, leaving the active light list and its order intact.
export function stabilizeLighting(scene) {
  const lamps=[];
  scene.traverse(node=>{if(node.isPointLight)lamps.push(node);});
  const blanks=lamps.map(()=>new T.PointLight(0,0,1));
  scene.add(...blanks);
  const before=scene.onBeforeRender;
  scene.onBeforeRender=function(...args){
    before.apply(this,args);
    let count=0;
    for(const light of lamps){
      let node=light;
      while(node && node.visible && node!==scene)node=node.parent;
      if(node!==scene)count++;
    }
    for(let i=0;i<blanks.length;i++)blanks[i].visible=i<count;
  };

  // Three r170 unrolls every point light, including its entire BRDF. Keep
  // the stock shadow-sampler path. Ordinary local lights use the same
  // lighting functions but skip fragments outside their finite cutoff.
  const chunks=T.ShaderChunk, source=chunks.lights_fragment_begin;
  const loop=source.indexOf('for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ )');
  if(loop<0)return;
  const start=source.lastIndexOf('#pragma unroll_loop_start',loop);
  const end=source.indexOf('#pragma unroll_loop_end',loop);
  if(start<0 || end<0)return;
  const after=end+'#pragma unroll_loop_end'.length;
  chunks.lights_fragment_begin=source.slice(0,start)+`
    #if NUM_POINT_LIGHT_SHADOWS > 0
    ${source.slice(start,after)}
    #else
      for(int i=0;i<NUM_POINT_LIGHTS;++i){
        pointLight=pointLights[i];
        if(pointLight.color==vec3(0.0))continue;
        vec3 delta=pointLight.position-geometryPosition;
        if(pointLight.distance>0.0 && dot(delta,delta)>pointLight.distance*pointLight.distance)continue;
        getPointLightInfo(pointLight,geometryPosition,directLight);
        RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
      }
    #endif
  `+source.slice(after);
}

// The camera arm is only a few metres long. Intersect the exact terrain
// triangles in the rows and columns crossed by that segment, instead of
// scanning all 51,200 faces. The render geometry is never modified.
export function terrainCameraProxy(ground) {
  const src=ground.geometry;
  const {width,height,widthSegments:nx,heightSegments:nz}=src.parameters;
  const pos=src.attributes.position;
  const left=pos.getX(0), top=pos.getZ(0);
  const geo=new T.BufferGeometry();
  geo.setIndex(src.index);
  geo.setAttribute('position',pos);
  geo.boundingSphere=src.boundingSphere;
  const proxy=new T.Mesh(geo,ground.material);
  const end=new T.Vector3();
  proxy.raycast=function(caster,hits){
    const a=caster.ray.origin, b=caster.ray.at(caster.far,end);
    const x0=Math.max(0,Math.floor((Math.min(a.x,b.x)-left)*nx/width-.0001));
    const x1=Math.min(nx-1,Math.floor((Math.max(a.x,b.x)-left)*nx/width+.0001));
    const z0=Math.max(0,Math.floor((Math.min(a.z,b.z)-top)*nz/height-.0001));
    const z1=Math.min(nz-1,Math.floor((Math.max(a.z,b.z)-top)*nz/height+.0001));
    if(x0>x1)return;
    for(let z=z0;z<=z1;z++){
      geo.setDrawRange(6*(z*nx+x0),6*(x1-x0+1));
      T.Mesh.prototype.raycast.call(this,caster,hits);
    }
  };
  return proxy;
}
