import * as T from 'three';

// The city merges whole districts by material. Nearby surfaces tend to be
// contiguous in the index buffer, so bound short runs of triangles together.
const cache=new WeakMap();
const segment=new T.Box3(),end=new T.Vector3();
const point=new T.Vector3(),ray=new T.Ray(),inverse=new T.Matrix4();
function partition(geo,start,count){
  const box=new T.Box3();
  if(count<=384){
    const pos=geo.attributes.position,indices=geo.index?.array;
    for(let i=start;i<start+count;i++)
      box.expandByPoint(point.fromBufferAttribute(pos,indices?indices[i]:i));
    return {box,start,count};
  }
  const half=3*Math.floor(count/6);
  const a=partition(geo,start,half),b=partition(geo,start+half,count-half);
  return {box:box.copy(a.box).union(b.box),a,b};
}

export function cameraMesh(mesh){
  const geo=mesh.geometry,count=geo.index?.count??geo.attributes.position.count;
  if(count<6000||Array.isArray(mesh.material)||mesh.isSkinnedMesh||geo.morphAttributes.position)return mesh;
  // Only the raycaster sees this proxy. Render geometry is never mutated.
  const view=new T.BufferGeometry();
  view.setAttribute('position',geo.attributes.position);
  view.setIndex(geo.index);
  view.boundingSphere=geo.boundingSphere;
  const proxy=new T.Mesh(view,mesh.material);
  proxy.userData=mesh.userData;
  proxy.raycast=(caster,hits)=>{
    if(!cache.has(geo))cache.set(geo,partition(geo,0,count));
    proxy.matrixWorld.copy(mesh.matrixWorld);
    ray.copy(caster.ray).applyMatrix4(inverse.copy(mesh.matrixWorld).invert());
    segment.makeEmpty().expandByPoint(ray.origin).expandByPoint(caster.ray.at(caster.far,end).applyMatrix4(inverse));
    function visit(node){
      if(!segment.intersectsBox(node.box)||!ray.intersectsBox(node.box))return;
      if(node.a){visit(node.a);visit(node.b);return}
      const first=Math.max(node.start,geo.drawRange.start);
      const last=Math.min(node.start+node.count,geo.drawRange.start+geo.drawRange.count);
      if(last<=first)return;
      view.setDrawRange(first,last-first);
      T.Mesh.prototype.raycast.call(proxy,caster,hits);
    }
    visit(cache.get(geo));
  };
  return proxy;
}
