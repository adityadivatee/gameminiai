import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

// Share the studio VRM's face topology and painted textures, independent of
// the playable character's rig. Retain each resident's clothing and ornaments.
const parts=new GLTFLoader().loadAsync('./assets/Seed-san.vrm').then(g=>{
  const result=[];
  g.scene.traverse(o=>{
    if(!o.isMesh)return;
    const material=o.material.name;
    if(!['body_bake','eye','eye_trans'].includes(material))return;
    const geometry=o.geometry;
    if(!/^(hair_|head_)/.test(o.name))return;
    result.push({geometry,material,map:o.material.map});
  });
  return result;
}).catch(()=>[]);
export function portrait(group,old,skin,id){
  parts.then(list=>{
    if(!list.some(x=>x.material==='body_bake'))return;
    old.visible=false;
    const face=new T.Group();
    face.name='Anime portrait';
    face.scale.set(1.04+.055*(id%4),1.06+.04*(id%3),1.04);
    face.position.z=.009;
    group.add(face);
    for(const {geometry,material,map} of list){
      const eyes=material.startsWith('eye');
      const color=eyes?new T.Color(0xffffff):skin.clone().lerp(new T.Color(0xffffff),.29);
      const m=new T.MeshStandardMaterial({color,map,roughness:.8,emissive:color,emissiveMap:map,emissiveIntensity:eyes?.78:.33,side:T.DoubleSide,alphaTest:.39});
      const obj=new T.Mesh(geometry,m);
      obj.position.y=-1.43;
      if(obj.morphTargetInfluences){
        const d=obj.morphTargetDictionary;
        if(d.eye_brow_up!==undefined)obj.morphTargetInfluences[d.eye_brow_up]=.09*(id%5);
      }
      face.add(obj);
    }
    group.userData.blink=t=>{
      const phase=(t+.79*id)%(3.2+.44*(id%5));
      const blink=Math.max(0,1-Math.abs(phase-.095)/.093);
      for(const m of face.children){
        const key=m.morphTargetDictionary?.eye_close;
        if(key!==undefined)m.morphTargetInfluences[key]=blink;
      }
    };
  });
}
