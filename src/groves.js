import {breakableBatch,propBounds} from './breakableBatch.js';
import * as T from 'three';

// Paint a dense spray of tapered leaves with broken edges and a few isolated tips.
function sprayTexture(rand) {
  const c=document.createElement('canvas');
  c.width=c.height=256;
  const g=c.getContext('2d');
  for(let i=0;i<460;i++) {
    const a=rand()*Math.PI*2, r=Math.sqrt(rand())*(99+11*Math.sin(7*a));
    const x=128+r*Math.cos(a), y=128+r*Math.sin(a);
    const v=Math.round(145+rand()*72+(128-y)*.34);
    g.fillStyle='rgb('+v+','+v+','+v+')';
    g.save();
    g.translate(x,y);
    g.rotate(a+(rand()-.5)*2);
    const w=9+rand()*14, h=3+rand()*6;
    g.beginPath();
    g.moveTo(-w,0);
    g.quadraticCurveTo(0,-h*1.6,w,0);
    g.quadraticCurveTo(1,h*1.6,-w,0);
    g.fill(); g.restore();
  }
  const map=new T.CanvasTexture(c);
  map.colorSpace=T.SRGBColorSpace;
  return map;
}

export function plantGroves(scene, trees, time, rand) {
  const V=T.Vector3, up=new V(0,1,0), dummy=new T.Object3D();
  const bark=new T.MeshStandardMaterial({ name:'bark',color:0x674443,roughness:.97});
  const foliage=new T.MeshStandardMaterial({ name:'foliage',roughness:.8,
    map:sprayTexture(rand),side:T.DoubleSide,alphaTest:.42,vertexColors:true
  });
  foliage.onBeforeCompile=shader=>{
    shader.uniforms.breeze=time;
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
      'totalEmissiveRadiance += diffuseColor.rgb * 0.09;');
    shader.vertexShader='uniform float breeze;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 anchor=instanceMatrix[3].xyz;
      float gust=sin(breeze*1.5 + anchor.x*.84 + anchor.z*.34);
      transformed.x+=.055*gust*uv.y;
      transformed.y+=.038*sin(breeze*2.7+anchor.y+position.x*4.)*uv.y;
    `);
  };
  const plane=new T.PlaneGeometry(1,1,2,2);
  const shades=[];
  for(let i=0;i<9;i++){
    const f=1-i/12;
    shades.push(f*.96,f,f);
    plane.attributes.normal.setXYZ(i,0,.76,.65);
  }
  plane.setAttribute('color',new T.Float32BufferAttribute(shades,3));
  const palettes=[
    [0x17404b,0x30836b,0x98cc70],[0x254b49,0x679650,0xd2df72],
    [0x87334a,0xed643a,0xffb956],[0x93416f,0xff92b3,0xffdfda]
  ].map(row=>row.map(hex=>new T.Color(hex)));
  // Partition by city block so offscreen trees cost no draw calls or alpha overdraw.
  const cells=new Map();
  for(const t of trees) {
    const key=Math.floor(t.x/65)+','+Math.floor(t.z/65);
    if(!cells.has(key)) cells.set(key,{limbs:[],sprays:[],trees:[]});
    const {limbs,sprays}=cells.get(key);
    const bounds=propBounds(t.x,t.z,5.9*t.s,5.9*t.s,t.y+7.65*t.s,t.y+2*t.s);
    const trunk=t.collider||propBounds(t.x,t.z,.8*t.s,.8*t.s,t.y+3.5*t.s,t.y);
    const owner=breakableBatch(scene,t.x,t.y,t.z,'tree',[bounds,trunk]);
    cells.get(key).trees.push({owner,start:limbs.length,leaf:sprays.length});
    const point=(x,y,z)=>new V(t.x+x*t.s,t.y+y*t.s,t.z+z*t.s);
    const limb=(a,b,r)=>{
      const dir=b.clone().sub(a);
      dummy.position.lerpVectors(a,b,.5);
      dummy.scale.set(r*t.s,dir.length()*1.07,r*t.s);
      dummy.quaternion.setFromUnitVectors(up,dir.normalize());
      dummy.updateMatrix();
      limbs.push(dummy.matrix.clone());
    };
    const twist=rand()*6.28, [dark,mid,light]=palettes[t.type];
    const knee=point(.21,1.65,0), fork=point(-.1,2.84,.14);
    limb(point(0,-.17,0),knee,.43);
    limb(knee,fork,.295);
    for(let j=0;j<8;j++) {
      const a=twist+j*2.4, reach=j===7?.38:1.48+rand()*.86;
      const h=3.72+j*.313+rand()*.47;
      const elbow=point(Math.cos(a)*reach*.64,h-.93,Math.sin(a)*reach*.64);
      const tip=point(Math.cos(a)*reach,h,Math.sin(a)*reach);
      limb(fork,elbow,.16); limb(elbow,tip,.108);
      for(const side of [-1,1]) {
        const twig=tip.clone().add(new V(-Math.sin(a)*side*.79,.35+rand()*.37,Math.cos(a)*side*.79).multiplyScalar(t.s));
        limb(tip,twig,.069);
        for(let n=0;n<5;n++) {
          const angle=a+2.4*n, dy=(n-2)*.32;
          dummy.position.copy(twig).addScaledVector(new V(Math.cos(angle)*.6,dy,Math.sin(angle)*.6),t.s);
          dummy.rotation.set(n===2?-1.3:rand()*.92-.46,angle,rand()*.63-.315,'YXZ');
          dummy.scale.set((2.22+rand()*.76)*t.s,(1.52+rand()*.52)*t.s,t.s);
          dummy.updateMatrix();
          const k=T.MathUtils.clamp(.38+dy*.52+(h-4.6)*.14+rand()*.16,0,1);
          const color=k<.5?dark.clone().lerp(mid,k*2):mid.clone().lerp(light,2*k-1);
          sprays.push({matrix:dummy.matrix.clone(),color});
        }
      }
    }
  }
  const branch=new T.CylinderGeometry(.62,1,1,7);
  for(const {limbs,sprays,trees} of cells.values()) {
    const wood=new T.InstancedMesh(branch,bark,limbs.length);
    limbs.forEach((m,i)=>wood.setMatrixAt(i,m));
    const leaves=new T.InstancedMesh(plane,foliage,sprays.length);
    sprays.forEach(({matrix,color},i)=>{leaves.setMatrixAt(i,matrix);leaves.setColorAt(i,color);});
    wood.castShadow=leaves.castShadow=true;
    wood.receiveShadow=leaves.receiveShadow=true;
    trees.forEach(({owner,start,leaf},i)=>{
      owner.bindInstances(wood,start,(trees[i+1]?.start??limbs.length)-start);
      owner.bindInstances(leaves,leaf,(trees[i+1]?.leaf??sprays.length)-leaf);
    });
    scene.add(wood,leaves);
  }
}
