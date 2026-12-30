import * as T from 'three';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {source} from './motion.js';

const loader=new GLTFLoader();
const library=new Map();
function model(name){
  if(!library.has(name))library.set(name,loader.loadAsync('./assets/story/'+name+'.glb'));
  return library.get(name);
}

// Preserve authored local outfits for the story cast. Retarget in-place
// motion onto the new rigs without giving root translation to the mixer.
const cache=new WeakMap();
function clips(asset,motion){
  if(cache.has(asset))return cache.get(asset);
  const world=o=>o.getWorldQuaternion(new T.Quaternion());
  const clips=['idle','walk','run'].map(name=>{
    
    const clip=motion.animations.find(a=>a.name===name).clone();
    clip.tracks=clip.tracks.filter(track=>{
      if(!track.name.endsWith('.quaternion'))return false;
      const key=track.name.split('.')[0],src=motion.scene.getObjectByName(key),dst=asset.scene.getObjectByName(key);
      if(!src?.isBone||!dst?.isBone)return false;
      // Change joint bases through both bind poses, including the hips.
      const pre=world(dst.parent).invert().multiply(world(src.parent));
      const post=world(src).invert().multiply(world(dst));
      const q=new T.Quaternion();
      for(let i=0;i<track.values.length;i+=4)
        q.fromArray(track.values,i).premultiply(pre).multiply(post).normalize().toArray(track.values,i);
      return true;
    });
    return clip;
  });
  cache.set(asset,clips);
  return clips;
}
export function resident(rig,id){
  Promise.all([model('Michelle'),source]).then(([asset,motion])=>{
    if(!motion)return;
    const avatar=clone(asset.scene);
    avatar.name='Resident';
    
    avatar.scale.setScalar(.98+.021*(id%4));
    const mixer=new T.AnimationMixer(avatar);
    const actions=clips(asset,motion).map(clip=>{
      const action=mixer.clipAction(clip);
      action.time=clip.duration*((id*.314)%1);
      return action.play();
    });
    const neck=avatar.getObjectByName('mixamorigNeck');
    avatar.traverse(o=>{
      if(!o.isSkinnedMesh)return;
      o.material=o.material.clone();
      o.material.color.setHex([0xffeee5,0xe7f5ff,0xffd9ac,0xdfeddb][id%4]);
      o.material.roughness=.82;o.material.metalness=.04;
      o.material.emissiveMap=o.material.map;o.material.emissive.setHex(0x454140);
      o.frustumCulled=false;
    });
    rig.root.add(avatar);
    rig.pelvis.visible=false;
    let blend=0,run=0;
    rig.animateResident=(dt,distance,walk,sprint=false)=>{
      if(distance>80)return;
      blend=T.MathUtils.damp(blend,Math.min(1,walk),11,dt);
      run=T.MathUtils.damp(run,sprint?1:0,9,dt);
      actions[0].weight=1-blend;actions[1].weight=blend*(1-run);actions[2].weight=blend*run;
      mixer.update(dt);
      if(neck)neck.rotateY(rig.headGroup.rotation.y*.76);
    };
    rig.animateResident(.03,0,0);
  }).catch(error=>console.warn('Resident detail unavailable',error));
}
