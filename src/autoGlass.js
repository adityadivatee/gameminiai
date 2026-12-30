import * as T from 'three';

// A shared laminated-glass finish with edge seals, sky, dash and wiper silhouettes.
function makeGlass(){
  const c=document.createElement('canvas');
  c.width=512;c.height=256;
  const ctx=c.getContext('2d');
  ctx.fillStyle='#0b1422';ctx.fillRect(0,0,512,256);
  const tint=ctx.createLinearGradient(0,0,0,256);
  for(const [y,color] of [[0,'#193254'],[.22,'#477a9a'],[.54,'#85b5ce'],[.57,'#436683'],[1,'#152237']])
    tint.addColorStop(y,color);
  ctx.beginPath();ctx.roundRect(10,10,492,236,17);ctx.clip();
  ctx.fillStyle=tint;ctx.fillRect(0,0,512,256);
  ctx.fillStyle='#12213599';
  for(const x of [80,332]){ctx.beginPath();ctx.roundRect(x,140,98,82,22);ctx.fill()}
  ctx.fillRect(0,201,512,55);
  ctx.lineWidth=6;ctx.strokeStyle='#111926';
  for(const x of [43,274]){
    ctx.beginPath();ctx.moveTo(x,211);ctx.lineTo(x+180,190);ctx.moveTo(x+42,238);ctx.lineTo(x+109,203);ctx.stroke();
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  return new T.MeshPhysicalMaterial({name:"windshield glass",map,color:0x8397a5,roughness:.18,metalness:0,clearcoat:1,clearcoatRoughness:.08,side:T.DoubleSide});
}
let glass;
const front=new T.MeshBasicMaterial({color:0xd6f5ff});
const rear=new T.MeshBasicMaterial({color:0xff3038});
const trim=new T.MeshStandardMaterial({color:0x162030,metalness:.4,roughness:.28});

export function fitVehicleGlass(group,kind){
  if(kind==='two')return;
  glass??=makeGlass();
  const panes=[],shell=[];
  for(const mesh of group.children){
    if(!mesh.isMesh)continue;
    const g=mesh.geometry,p=g.parameters;
    if(mesh.material.transparent && g.type==='BoxGeometry' &&
        p.width>.54 && p.height>.38 && p.depth<.12 && Math.abs(mesh.position.z)>.47){
      panes.push(mesh);
    }
    if(mesh.material.transparent)continue;
    if(!g.boundingBox)g.computeBoundingBox();
    const size=g.boundingBox.getSize(new T.Vector3());
    if(size.x>1.1 && size.y>.28 && size.z>.35)shell.push(mesh);
  }
  group.updateMatrixWorld(true);
  // The original panes were often inside bevelled, solid bodywork. Sample
  // the outside of each model in its own frame once, before batching.
  const ray=new T.Raycaster(),start=new T.Vector3(),dir=new T.Vector3();
  function surface(x,y,sign){
    start.set(x,y,sign*12).applyMatrix4(group.matrixWorld);
    dir.set(0,0,-sign).transformDirection(group.matrixWorld);
    ray.set(start,dir);
    const hit=ray.intersectObjects(shell,false)[0];
    return hit?group.worldToLocal(hit.point).z*sign:0;
  }
  for(const pane of panes){
    const {width,height}=pane.geometry.parameters;
    const {x,y,z}=pane.position,sign=Math.sign(z),angle=pane.rotation.x;
    const geo=new T.PlaneGeometry(width,height,1,12);
    const pos=geo.attributes.position;
    for(let i=0;i<pos.count;i+=2){
      const dy=pos.getY(i)*.9,t=dy/height+.5;
      const py=y+dy*Math.cos(angle),base=sign*(z+dy*Math.sin(angle));
      const skin=surface(x,py,sign);
      const depth=sign*(Math.max(base,Math.min(base+.45,skin))+.033);
      const edge=width*.5*(1-(kind==='car'?.12:.035)*t);
      pos.setXYZ(i,x-edge,py,depth);pos.setXYZ(i+1,x+edge,py,depth);
    }
    geo.computeVertexNormals();pane.geometry=geo;pane.material=glass;
    pane.position.set(0,0,0);pane.rotation.set(0,0,0);
  }
  if(kind!=='car' && kind!=='bus' && kind!=='truck')return;
  // Make nose and tail legible even when distant trim is culled.
  const large=kind!=='car';
  for(const s of [1,-1]){
    const y=large?.86:s===1?.69:.79;
    const z=surface(0,y,s);
    if(z<1.1)continue;
    const half=large?(kind==='truck' && z<2.6?.79:1.17):(z<1.75?.70:.79);
    for(const side of [-1,1]){
      const x=half*.66*side;
      const depth=surface(x,y,s);
      if(Math.abs(depth-z)>.32)continue;
      for(const rim of [true,false]){
        const lamp=new T.Mesh(new T.BoxGeometry(half*(rim?.48:.41),rim?.156:.086,.05),rim?trim:s>0?front:rear);
        lamp.position.set(x,y,s*(depth+(rim?.016:.046)));
        group.add(lamp);
      }
    }
    if(s>0){
      const grille=new T.Mesh(new T.BoxGeometry(half*.81,.155,.054),trim);
      grille.position.set(0,y-.04,z+.016);group.add(grille);
    }
  }
}
