import {Object3D,Matrix4} from 'three';

// Keep objects in their original draw batches. A lightweight pivot owns
// only the instance indices for a single house, palm, or street prop.
export function breakableBatch(scene,x,y,z,kind,parts){
  const pivot=new Object3D(), spans=[];
  pivot.position.set(x,y,z);
  pivot.cityParts=parts;
  pivot.userData.breakable=kind;
  (scene.breakableBatches??=[]).push(pivot);
  pivot.bindInstances=(mesh,start,count=1)=>{
    const last=spans.at(-1);
    if(last && last.mesh===mesh && last.start+last.count===start)last.count+=count;
    else spans.push({mesh,start,count});
  };
  pivot.syncDamage=(restore=false)=>{
    const delta=new Matrix4().makeTranslation(-x,-y,-z).premultiply(pivot.matrix);
    const scratch=new Matrix4();
    for(const span of spans){
      const {mesh,start,count}=span,attr=mesh.instanceMatrix;
      span.saved??=attr.array.slice(start*16,(start+count)*16);
      if(restore){
        attr.array.set(span.saved,start*16);
        span.saved=null;
      }else if(!pivot.visible){
        attr.array.fill(0,start*16,(start+count)*16);
        for(let i=start;i<start+count;i++)attr.array[i*16+15]=1;
      }else for(let i=0;i<count;i++){
        mesh.setMatrixAt(start+i,scratch.fromArray(span.saved,i*16).premultiply(delta));
      }
      attr.needsUpdate=true;
    }
  };
  return pivot;
}

export function propBounds(x,z,w,d,top,base=0){
  return {minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,minY:base,maxY:top};
}
