import {breakableBatch,propBounds} from './breakableBatch.js';
import * as T from 'three';
import { arches, plaster, wallUV, windowMaterials } from './masonry.js';

// Streets are spaced irregularly. Build from the road edge inward, reserving
// existing landmarks and the two play courts before assigning any new lots.
export function buildNeighborhoods(scene, colliders, addCollider, platforms, random, courtyards=[]) {
  const cells = new Map();
  const trees = [], paving = [], lots = [], flowers=[];
  const cube = new T.BoxGeometry(), drum = new T.CylinderGeometry(.5,.5,1,12);
  const bush = new T.IcosahedronGeometry(.5,1);
  const roof = new T.CylinderGeometry(.1,.71,1,4).rotateY(Math.PI/4);
  // Bake one floor in metres, then instance it with each lot's proportions.
  const facade=wallUV(new T.BoxGeometry(10.8,3.22,9.85)).scale(1/10.8,1/3.22,1/9.85);
  const walls=plaster(), windows=windowMaterials();
  const residential=arches(10.8,3.22,9.85), retail=arches(10.8,3.22,9.85,false,true);
  const surfaces=new Map([[facade,walls]]);
  for(const pair of [residential,retail])pair.forEach((g,i)=>{
    g.scale(1/10.8,1/3.22,1/9.85);
    surfaces.set(g,i?windows.glass:windows.frame);
  });
  const gilt=cube.clone(), turned=drum.clone(), polymer=cube.clone();
  const hardware=new T.MeshStandardMaterial({metalness:.94,roughness:.24});
  const enamel=new T.MeshStandardMaterial({metalness:0,roughness:.36});
  const paint = new T.MeshStandardMaterial({roughness:.88});
  const tile = new T.MeshStandardMaterial({name:'water',color:0x49c4c6,roughness:.18,metalness:.24});
  const water = drum.clone(), glass=drum.clone();
  const pool = new T.PlaneGeometry(1,1);
  const spill=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{intensity:{value:0}},
    vertexShader:`varying vec2 v;
      void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform float intensity;
      void main(){float f=1.-smoothstep(.0,.5,length(v-.5));
        gl_FragColor=vec4(1.,.49,.17,intensity*f*f);}`
  });
  const lantern=new T.MeshStandardMaterial({color:0xffe6bd,emissive:0xff9c32});
  const dummy = new T.Object3D();
  const ivory=0xffe1a9, wood=0x592f39, brass=0xf4b846, claret=0xa4463d;
  const pick=xs=>xs[Math.floor(random()*xs.length)];
  // One instanced batch per geometry per block, even for the smallest trim pieces.
  let owner=null;
  function piece(geo,color,x,y,z,w,h,d,yaw=0,pitch=0) {
    if(color===brass)geo=geo===cube?gilt:geo===drum?turned:geo;
    const id=Math.floor(x/85)+','+Math.floor(z/80);
    if(!cells.has(id)) cells.set(id,new Map());
    const cell=cells.get(id);
    if(!cell.has(geo))cell.set(geo,[]);
    dummy.position.set(x,y,z);
    dummy.scale.set(w,h,d);
    dummy.rotation.set(pitch,yaw,0,'YXZ');
    dummy.updateMatrix();
    cell.get(geo).push([dummy.matrix.clone(),color,owner]);
  }
  function path(x,z,w,d,color=0xd5b387,height=.12) {
    piece(cube,color,x,height/2,z,w,height,d);
    const rect={minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,y:height};
    paving.push(rect); platforms.push(rect);
  }
  function reserved(x,z,dx,dz) {
    if(courtyards.some(c=>x+dx>c.minX && x-dx<c.maxX && z+dz>c.minZ && z-dz<c.maxZ))return true;
    return colliders.some(c=>x+dx>c.minX && x-dx<c.maxX && z+dz>c.minZ && z-dz<c.maxZ);
  }
  function planter(x,z,length,alongZ=true) {
    owner=breakableBatch(scene,x,0,z,'planter',[propBounds(x,z,alongZ?1.3:length,alongZ?length:1.3,1)]);
    const angle=alongZ?Math.PI/2:0;
    piece(cube,claret,x,.28,z,length,.49,1.16,angle);
    piece(cube,ivory,x,.55,z,length+.15,.12,1.3,angle);
    piece(cube,0x387054,x,.75,z,length,.48,1,angle);
    owner=null;
    const bloom=pick([0xff8ca6,0xffb13c,0xff526d,0xffefe1]);
    for(let i=.26;i<length;i+=.28) {
      const u=i-length/2;
      const spread=random()*.83-.415;
      flowers.push([x+(alongZ?spread:u),.96,z+(alongZ?u:spread),bloom]);
    }
  }
  function tree(x,z,type,scale=.85) {
    if(reserved(x,z,2.25*scale,2.25*scale))return;
    trees.push([x,z,scale,type]);
    piece(drum,0xc08567,x,.2,z,2.23,.37,2.23);
    piece(drum,0x4e7752,x,.41,z,1.99,.1,1.99);
  }
  function lamp(x,z) {
    owner=breakableBatch(scene,x,0,z,"lamp",[propBounds(x,z,.72,.72,5.7)]);
    piece(drum,wood,x,2.21,z,.16,4.42,.16);
    piece(drum,claret,x,.62,z,.51,1.07,.51);
    if(z>192 && Math.abs(x)>45 && Math.abs(z-280)>12)
      piece(pool,0xffffff,x,.212,z,6,6,1,0,-Math.PI/2);
    piece(glass,0xffffff,x,4.61,z,.66,.77,.66);
    piece(roof,0x225967,x,5.18,z,.95,.48,.95);
    piece(drum,brass,x,5.51,z,.12,.32,.12);
    owner=null;
  }
  function house(x,z,face,street,levels,style) {
    const w=10.2+random()*1.25, d=9.4+random()*.9;
    const wall=pick([0xffd49c,0xf6a58d,0xffefd6,0x99d4c8,0xe7bc92,0xe5a576]);
    const accent=pick([0x18636b,0xb44046,0x416593,0xba5534,0x34555f]);
    const angle=face*Math.PI/2, top=.38+3.22*levels;
    const firstCollider=colliders.length;
    owner=breakableBatch(scene,x,0,z,null,[]);
    // u runs along the building front, v points out toward the street.
    const local=(geo,col,u,y,v,a,b,c,tilt=0)=>
      piece(geo,col,x+face*v,y,z-face*u,a,b,c,angle,tilt);
    const block=(...args)=>local(cube,...args);
    block(0x865355,0,.22,0,w+.8,.44,d+.83);
    block(ivory,0,.45,0,w+.99,.13,d+.9);
    for(let i=0;i<levels;i++) {
      const y=.38+i*3.22;
      local(facade,wall,0,y+1.61,0,w,3.22,d);
      for(const part of (i===0?retail:residential))local(part,0xffffff,0,y+1.61,0,w,3.22,d);
      block(i%2?wood:accent,0,y+3.11,0,w+.73,.26,d+.74);
      block(ivory,0,y+3.24,0,w+.85,.1,d+.84);
      if(i>0 && (style===1 || i%2===1)) {
        const u=style===1?0:(i%4===1?-1.7:1.7), span=style===1?w:6.72;
        block(ivory,u,y+.06,d/2+.67,span,.2,1.5);
        block(wood,u,y+.97,d/2+1.32,span,.12,.13);
        for(let j=0;j<=8;j++)block(wood,u+span*(j/8-.5),y+.54,d/2+1.32,.085,.91,.1);
        block(0x398567,u-1.43,y+.52,d/2+1,2.62,.53,.58);
      }
    }
    for(const s of [-1,1]) {
      for(const f of [-1,1])block(ivory,s*(w/2-.08),top/2,f*d/2,.3,top,.31);
      block(wood,s*1.17,1.72,d/2+.19,.22,2.88,.36);
      block(brass,s*1.17,2.82,d/2+.2,.35,.2,.46);
    }
    block(wood,0,1.69,d/2+.1,2.3,2.7,.19);
    block(brass,0,1.69,d/2+.22,.065,2.65,.05);
    for(let i=-5;i<=5;i++)block(i%2===0?accent:ivory,i*.86,3,d/2+1,.862,.12,2,.22);
    block(accent,0,2.66,d/2+1.94,9.5,.34,.1);
    // Two recessed trade bays. Keep the central doorway clear.
    for(const side of [-1,1]){
      const u=side*3.14, front=d/2;
      block(wood,u,1.41,front+.08,2.98,1.88,.16);
      block(0x201c29,u,1.46,front+.18,2.72,1.58,.09);
      for(const y of [.63,1.2,1.77]){
        block(wood,u,y,front+.31,2.86,.085,.52);
        block(brass,u,y+.035,front+.58,2.82,.045,.04);
        for(let j=0;j<4;j++){
          const col=[0xaf4336,0xdf9b28,0x296d70,0x60639e,0xfaddaa][(j+style+Math.round(y*4))%5];
          const pos=u+(j-1.5)*.64;
          if(style===1){
            local(drum,col,pos,y+.235,front+.37,.37,.36,.37);
            local(drum,brass,pos,y+.44,front+.37,.39,.055,.39);
          }else{
            local(polymer,col,pos,y+.2,front+.35,.52,.31,.34);
            block(ivory,pos,y+.19,front+.53,.24,.12,.025);
          }
        }
      }
      block(accent,u,2.37,front+.21,3.05,.18,.47);
      block(wood,u,1.45,-front-.12,2.75,.13,.42);
      for(const j of [-1,1])block(wood,u+j*1.28,2.04,-front-.08,.13,1.28,.16);
    }
    block(0xc38c69,0,top+.14,0,w+.08,.18,d+.08);
    if(style===0) {
      local(roof,accent,0,top+1.41,0,w+1.21,2.55,d+1.26);
      block(brass,0,top+2.73,0,1.8,.19,1.8);
    } else {
      for(const s of [-1,1]) {
        block(wall,0,top+.46,s*d/2,w,.54,.22);
        block(wall,s*w/2,top+.46,0,.22,.54,d);
      }
      block(wall,2.6,top+1.23,-2.55,3.64,2.12,3.2);
      block(accent,2.6,top+2.35,-2.55,4,.19,3.62);
      if(style===1) {
        for(let i=0;i<3;i++)block(0x264565,-3.62+i*1.46,top+.81,-1.95,1.35,.16,3,.25);
      } else {
        local(drum,accent,-2.79,top+1.17,-2,2.24,1.85,2.24);
        for(const y of [.59,1.78])local(drum,brass,-2.79,top+y,-2,2.33,.1,2.33);
      }
    }
    addCollider(x,z,d+.4,w+.4,top+.24,true);
    for(const side of [-1,1])addCollider(x+face*(d/2+.38),z-face*side*3.14,.44,2.98,2.46);
    const canopy=addCollider(x+face*(d/2+1),z,2,9.5,3.22,true);
    canopy.minY=2.49;
    if(style!==0)addCollider(x-face*2.55,z-face*2.6,3.62,4,top+2.45,true);
    else addCollider(x,z,d*.63,w*.63,top+2.21,true);
    owner.cityParts=colliders.slice(firstCollider);
    owner=null;
    const dist=Math.abs(street-x)-5;
    path(x+face*(dist+d/2)/2,z,dist-d/2,3.3,0xdbb989,.16);
    lots.push({x,z});
  }
  // Keep the parks between the pavilion and the playground public.
  for(const sign of [-1,1]) {
    for(const street of [54,104,144,192,248]) {
      const start=street>=192?0:192;
      const rows=street>=192?[8,24,40,56,72,88,104,120,136,152,168,184]:[];
      rows.push(201,219,258,273,287,302,338,353,367,382,418,433,447,462,499);
      for(const side of [-1,1]) {
        const sx=sign*street, edge=sx+sign*side*6.62;
        const offset=street===104&&side===1||street===144&&side===-1?13.5:14.6;
        const x=sign*(street+side*offset);
        for(const [lo,hi] of [[start,229.8],[250.2,309.8],[330.2,389.8],[410.2,469.8],[490.2,500]]) {
          path(edge,(lo+hi)/2,3.22,hi-lo,0xd3ac8d,.2);
          for(let z=lo+4;z<hi-1;z+=18) {
            lamp(edge-sign*side*.89,z);
            if(z+7<hi)planter(edge-sign*side*.84,z+5,4);
          }
        }
        for(const z of rows) {
          if(street===54 && z>260 && z<300)continue;
          if(street===104 && side===-1 && z>260 && z<300)continue;
          if(reserved(x,z,6.42,6.64))continue;
          const tall=street===144 || (z>=337 && z<390);
          const levels=2+Math.floor(random()*(tall?6:3));
          house(x,z,-sign*side,sx,levels,Math.floor(random()*3));
        }
      }
    }
  }

  for(const s of [-1,1]) {
    // Twin lotus gardens. Leave the east and west gates open for walkers.
    for(const side of [-1,1]){
      const x=s*(79+side*12.1);
      path(x,208,9.55,3.1,0xcb9276,.18);
      path(x,208,9.55,2.55,0xf2d8ab,.19);
      for(const z of [204.65,211.35]){
        if(!reserved(x,z,3.45,.88))planter(x,z,6.35,false);
        lamp(s*(79+side*9.14),z);
      }
      for(const z of [198,218])tree(s*(79+side*11.55),z,side>0?3:1,.93);
    }
    // Paved entrance from each side of the playground, with a flowering allée.
    path(s*61.11,280,2.25,5);
    path(s*92.86,280,5.75,5);
    for(const z of [265,295]) {
      path(s*76,z,31.5,1.95);
      for(const x of [64,72,80,88]) tree(s*x,z,3,.76);
      for(const x of [68,76,84]) planter(s*x,z,5,false);
    }
    for(const z of [270,276,284,290]) {
      tree(s*61.53,z,3,.88);
      tree(s*93,z,1,.93);
    }
    for(const z of [269,291]) {
      for(const x of [65,87])lamp(s*x,z);
      planter(s*76,z,9,false);
    }
    // Keep the sports court clear on the west side.
    const center=s>0?34:-25;
    path(center,280,21,23,0xcc9678,.14);
    path(center,280,20,22,0xf2ce9e,.17);
    path(center,280,3.4,22,0xbc7158,.18);
    path(center,280,20,3.4,0xbc7158,.19);
    if(s>0)path(45.15,280,2.3,3.4);
    owner=breakableBatch(scene,center,0,280,'fountain',[]);
    for(const [diam,y,h,color] of [[10,.28,.2,0x783746],[9.5,.43,.2,0xffcc86],[8.9,.55,.2,0x3e7779]]) {
      piece(drum,color,center,y,280,diam,h,diam);
    }
    piece(water,0xffffff,center,.68,280,8.4,.1,8.4);
    piece(drum,brass,center,1.41,280,.73,1.42,.73);
    for(const [y,r] of [[1.92,3.9],[2.95,2.5]]) {
      piece(drum,ivory,center,y,280,r,.24,r);
      piece(water,0xffffff,center,y+.14,280,r-.2,.11,r-.2);
      piece(drum,brass,center,y+.5,280,.39,1,.39);
      for(let i=0;i<10;i++){
        const a=i*Math.PI/5;
        piece(water,0xffffff,center+Math.sin(a)*r*.48,y-.54,280+Math.cos(a)*r*.48,.092,1.21,.092);
      }
    }
    piece(bush,brass,center,3.62,280,.82,.82,.82);
    owner.cityParts=[addCollider(center,280,8.8,8.8,.77,true),addCollider(center,280,3.3,3.3,4,true)];
    owner=null;
    for(const u of [-1,1]) for(const v of [-1,1]) {
      const x=center+u*7.4,z=280+v*7.7;
      tree(x,z,v>0?3:2,.94);
      planter(center+u*5,z+v*1.6,5.5,false);
      lamp(center+u*8,z-v*4.2);
      piece(cube,wood,x-u*.82,.72,z-v*2,3,.26,.76);
      for(const leg of [-1,1])piece(cube,claret,x-u*.82+leg,.41,z-v*2,.26,.5,.56);
    }
    // Narrow garden lanes in the deep blocks between the two lines of shops.
    for(const x of [80,168,220]) for(const cz of [280,360,440]) {
      if(x===80 && cz===280)continue;
      const dx=x===80?0:3;
      for(const z of [cz-24,cz-10,cz,cz+10,cz+24]) {
        tree(s*(x+dx),z,pick([0,1,2,3]),1);
        if(dx)tree(s*(x-dx),z+2,pick([0,1,3]),.95);
      }
    }
    if(s>0)path(14.7,262,4.58,3.4,0xd7b28a,.16);
    // Formal avenues of blossoms at the civic buildings along the main road.
    for(const z of [256,272,288,304,337,353,369,385,416,432,448,464]) {
      if(Math.abs(z-320)<23)continue;
      tree(s*14.3,z,pick([1,2,3]),.92);
      if(!reserved(s*14.1,z+3,1,2))planter(s*14.1,z+3,3.5);
    }
  }
  for(const cell of cells.values())for(const [geo,items] of cell) {
    const mat=geo===gilt||geo===turned?hardware:geo===polymer?enamel:geo===pool?spill:surfaces.has(geo)?surfaces.get(geo):geo===glass?lantern:geo===water?tile:paint;
    const mesh=new T.InstancedMesh(geo,mat,items.length);
    items.forEach(([matrix,color,pivot],i)=>{
      pivot?.bindInstances(mesh,i);
      mesh.setMatrixAt(i,matrix);
      mesh.setColorAt(i,new T.Color(color));
    });
    mesh.castShadow=geo===facade || (!surfaces.has(geo) && geo!==water && geo!==pool);
    mesh.receiveShadow=true;
    mesh.userData.cityBlock=true;
    mesh.userData.skyline=geo===facade || mat===windows.glass || geo===roof;
    scene.add(mesh);
  }
  return {trees,paving,flowers,lotCount:lots.length,
    setMood(index,to=index,f=0){
      const level=values=>values[index]+(values[to]-values[index])*f;
      windows.glass.emissiveIntensity=level([.04,.56,1.38,1.83]);
      spill.uniforms.intensity.value=level([0,.05,.28,.39]);
      lantern.emissiveIntensity=level([.1,1.2,2.4,3]);
    }
  };
}
