import {fitVehicleGlass} from './autoGlass.js';
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const trim=/interior|seat|dashboard|steering|lens|mirror|dial|handle|knob|spoke|gauge|console|visor|vent|pedal|trim|lantern_glow/i;

// Bake only rigid pieces that use the SAME material and shadow state. Keep
// glass, animated parts, custom shaders and detail-distance tiers separate.
export function bake(root,recursive,keepDetail,exclude) {
  const batches=new Map();
  const inverse=root.matrixWorld.clone().invert();
  function visit(parent,detail) {
    for(const child of parent.children) {
      if(!child.visible || exclude?.has(child))continue;
      const fine=detail || (keepDetail && trim.test(child.name));
      if(child.children.length){
        if(recursive)visit(child,fine);
        continue;
      }
      if(!child.isMesh || child.isInstancedMesh || child.isSkinnedMesh)continue;
      const g=child.geometry, m=child.material;
      if(Array.isArray(m)||m.transparent||m.isShaderMaterial||m.transmission||
        g.morphAttributes.position || g.drawRange.count!==Infinity || !g.attributes.normal)continue;
      if(!g.boundingSphere)g.computeBoundingSphere();
      const tiny=fine || (keepDetail && g.boundingSphere.radius<.25);
      const key=[m.id,child.castShadow,child.receiveShadow,child.renderOrder,tiny,!!g.index,
        Object.keys(g.attributes).sort().join('/')].join(':');
      if(!batches.has(key))batches.set(key,{tiny,nodes:[]});
      batches.get(key).nodes.push(child);
    }
  }
  visit(root,false);
  for(const {nodes,tiny} of batches.values()){
    if(nodes.length<2)continue;
    const parts=[];
    for(const node of nodes){
      const matrix=inverse.clone().multiply(node.matrixWorld);
      if(matrix.determinant()<=0)break;
      parts.push(node.geometry.clone().applyMatrix4(matrix));
    }
    if(parts.length!==nodes.length)continue;
    const geometry=mergeGeometries(parts);
    if(!geometry)continue;
    const first=nodes[0], mesh=new T.Mesh(geometry,first.material);
    mesh.castShadow=first.castShadow;
    mesh.receiveShadow=first.receiveShadow;
    mesh.renderOrder=first.renderOrder;
    if(tiny)mesh.name='trim';
    for(const node of nodes)node.removeFromParent();
    root.add(mesh);
  }
}

export function batchDistricts(scene,traffic,shrine,vendors,flag) {
  scene.updateMatrixWorld(true);
  for(const root of scene.children){
    if(root.userData.districtHouse)bake(root,true,true);
    if(root.name==='RajpathIndianNPCs'){
      // Siblings on each bone move together. Never bake across a joint.
      const joints=[];
      root.traverse(n=>{if(n.isGroup && n.children.length>=2)joints.push(n);});
      for(const joint of joints)bake(joint,false,false);
    }
  }
  for(const stall of vendors.children)if(stall.isGroup){
    bake(stall,true,false,stall.keeperRig ? new Set([stall.keeperRig]) : undefined);
    const joints=[];
    stall.keeperRig?.traverse(n=>{if(n.isGroup && n.children.length>=2)joints.push(n)});
    for(const joint of joints)bake(joint,false,false);
  }
  bake(shrine,true,false,new Set([flag]));
  for(const {group,wheels,typeCode} of traffic){
    fitVehicleGlass(group,typeCode);
    group.updateMatrixWorld(true);
    // Riders have an independently articulated skeleton. Keep their hierarchy.
    const fixed=new Set(wheels);
    if(!group.userData.hasRider)bake(group,true,true,fixed);
    else bake(group,false,true,fixed);
    for(const wheel of wheels)bake(wheel,true,true);
  }
}
