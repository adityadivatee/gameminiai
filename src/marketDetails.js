import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {marketActor} from './npcs.js';

const gold=0xffc271,cream=0xffedc3,ink=0x292029,walnut=0x855d48;
const paints=[0x12655b,0x9d3736,0x304a71,0x446032];
const names=['MONSOON','GULMOHAR','BLUE LOTUS','BANYAN'];
const signs=new Map(),surfaces=new Map(),models=new Map();

// Bake the small fittings into a few meshes per building. Each tint lives in
// vertex colours, so a full display of jars costs the same draw as one jar.
function workshop(key,build){
  if(models.has(key))return models.get(key).clone();
  const group=new T.Group(),bins=new Map();
  function part(g,m,c,x,y,z,rx=0,ry=0,rz=0){
    g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z);
    const rgb=new T.Color(c),colors=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<colors.length;i+=3)rgb.toArray(colors,i);
    g.setAttribute('color',new T.BufferAttribute(colors,3));
    if(!bins.has(m))bins.set(m,[]);
    bins.get(m).push(g);
  }
  const box=(m,c,x,y,z,w,h,d,...rot)=>part(new T.BoxGeometry(w,h,d),m,c,x,y,z,...rot);
  const pot=(m,c,x,y,z,r,h,b=r,...rot)=>part(new T.CylinderGeometry(r,b,h,16),m,c,x,y,z,...rot);
  const bead=(m,c,x,y,z,w,h,d,...rot)=>part(new T.SphereGeometry(1,9,6).scale(w,h,d),m,c,x,y,z,...rot);
  function board(title,sub,x,y,z,w,h,bg){
    const id=title+sub+bg;
    if(!signs.has(id)){
      const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=192;
      const ctx=canvas.getContext('2d');
      ctx.fillStyle='#'+bg.toString(16).padStart(6,'0');ctx.fillRect(0,0,1024,192);
      ctx.strokeStyle='#f4c47b';ctx.lineWidth=4;ctx.strokeRect(10,10,1004,172);
      ctx.textAlign='center';ctx.fillStyle='#fff0cc';ctx.font='bold 96px Georgia';
      ctx.fillText(title,512,107,900);
      ctx.font='bold 35px Arial';ctx.fillStyle='#ffd18d';ctx.fillText(sub,512,155,906);
      const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
      signs.set(id,new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.48,roughness:.69}));
    }
    box('oak',walnut,x,y,z-.073,w+.1,h+.1,.13);
    const sign=new T.Mesh(new T.PlaneGeometry(w,h),signs.get(id));
    sign.position.set(x,y,z);group.add(sign);
  }
  function lamp(x,y,z,len){
    pot('brass',ink,x,y-len*.5,z,.014,len);
    pot('brass',gold,x,y-len,z,.054,.18,.22);
    bead('lit',0xffce78,x,y-len-.126,z,.113,.143,.113);
  }
  function jars(x,y,z,n,spacing){
    for(let i=0;i<n;i++){
      const a=x+(i-(n-1)/2)*spacing,h=.19+.06*(i%3),r=spacing*.34;
      pot('tile',[0xbc4626,0xffbb49,0x3b927d,cream,0x5b3123][i%5],a,y+h/2,z,r,h);
      pot('brass',gold,a,y+h+.022,z,r+.008,.044);
      box('canvas',cream,a,y+h*.49,z+r,r*1.14,h*.37,.012);
    }
  }
  function plant(x,y,z){
    pot('tile',0xcb6445,x,y+.23,z,.34,.46,.23);
    pot('brass',gold,x,y+.44,z,.35,.04);
    pot('oak',ink,x,y+.465,z,.314,.02);
    for(let i=0;i<16;i++){
      const a=i*2.4,r=.14+(i%4)*.055;
      bead('plain',[0x3b823a,0x719937,0x205a43][i%3],x+r*Math.sin(a),y+.74+.15*Math.cos(i),z+r*Math.cos(a),.082,.41,.051,.45+r,a);
      if(i%4===0)bead('plain',0xff7884,x+r*Math.sin(a),y+1.05,z+r*Math.cos(a),.095,.076,.09);
    }
  }
  build({box,pot,bead,board,lamp,jars,plant});
  for(const [kind,geos] of bins){
    if(!surfaces.has(kind)){
      const mat=kind==='lit'?new T.MeshBasicMaterial({vertexColors:true}):
        new T.MeshStandardMaterial({name:'Market '+kind,vertexColors:true,metalness:kind==='brass'?.76:0,roughness:.82});
      if(!['lit','plain'].includes(kind))mat.userData.marketFinish=kind;
      surfaces.set(kind,mat);
    }
    const mesh=new T.Mesh(mergeGeometries(geos),surfaces.get(kind));
    mesh.receiveShadow=true;mesh.castShadow=kind!=='lit';group.add(mesh);
  }
  models.set(key,group);
  return group.clone();
}

export function bazaarDisplay(palette){
  return workshop('bazaar'+palette,({box,board,jars,lamp,plant,pot})=>{
    const accent=paints[palette],title=['THE TEA CHEST','ROSE SWEETS','INDIGO HOUSE','SPICE ROUTE'][palette];
    board(title,['ESTATE TEAS    /    KAHWA','MITHAI    /    DRY FRUIT','HANDLOOM    /    SILK','MASALA    /    SAFFRON'][palette],0,3.48,6.79,3.82,.7,accent);
    for(let i=-10;i<=10;i++){
      const x=i*.486;
      box('canvas',i%2?cream:accent,x,3.83,5.39,.486,.07,2.51,.31);
      box('canvas',i%2?cream:accent,x,3.29,6.61,.486,.33,.055);
      box('brass',gold,x,3.14,6.64,.486,.033,.03);
    }
    for(const side of [-1,1]){
      const x=side*2.73;
      lamp(x,3.63,5.68,.67);
      box('oak',walnut,x,1.09,4.68,2.04,1.21,.86);
      box('tile',accent,x,1.03,5.124,1.86,.8,.05);
      plant(side*4.56,.14,5.22);
      for(let i=0;i<3;i++){
        const y=1.62+i*.48;
        box('oak',0xffe1aa,x,y,4.66,2.03,.087,.85);
        if(palette===2){
          for(let j=-3;j<=3;j++)pot('canvas',paints[(j+4+i)%4],x+j*.27,y+.18,4.7,.126,.69,.126,Math.PI/2);
        }else jars(x,y+.05,4.86,7,.264);
      }
    }
    for(let i=0;i<3;i++)box('tile',cream,0,.082+i*.164,5.52-i*.4,2.3,.164,.42);
    for(const s of [-1,1]){
      box('oak',walnut,s*.55,1.68,4.32,1.08,2.4,.14);
      box('plain',0x293443,s*.55,1.97,4.41,.89,1.54,.046);
      box('brass',gold,s*.15,1.55,4.49,.043,.46,.045);
    }
  });
}

export function spiceDisplay(){
  return workshop('spices',({box,pot,jars,board})=>{
    for(let i=-6;i<=6;i++)box('oak',0xffe8bb,i*.234,.53,.754,.218,.98,.072);
    for(let i=0;i<4;i++){
      const x=-1.05+i*.7;
      pot('brass',gold,x,1.103,.12,.282,.112,.195);
      pot('brass',cream,x,1.16,.12,.288,.029);
    }
    box('oak',cream,0,1.21,-.47,2.83,.32,.44);
    jars(0,1.37,-.47,11,.241);
    for(const x of [-1.46,1.46])for(const y of [1.18,2.45])pot('brass',gold,x,y,.62,.088,.14);
    board('MASALA','FRESHLY GROUND',0,.61,.887,1.95,.43,0x712834);
    for(let i=-6;i<=6;i++)box('canvas',i%2?cream:0xab4433,i*.269,2.49,1.08,.27,.29,.044);
  });
}

function cafe(id){
  return workshop('cafe'+id,({box,pot,bead,board,lamp,jars,plant})=>{
    const paint=paints[id];
    // Open counter on a raised tiled terrace. All heights are relative to grade.
    box('tile',cream,0,.085,0,8.6,.17,8.8);
    box('brick',0xffffff,0,2.14,-3.99,8.12,4,.36);
    box('oak',ink,0,3.97,-1.79,8.53,.29,4.84);
    box('oak',cream,0,4.16,-1.79,8.64,.12,4.96);
    box('tile',paint,0,3.46,.46,8.1,.87,.25);
    box('tile',paint,0,4.37,-3.99,8.24,.31,.24);
    box('brass',gold,0,3.07,.61,8.23,.065,.07);
    board(names[id],['FILTER COFFEE   /   CHAI','BAKERY   /   ESPRESSO','KAHWA   /   PATISSERIE','ROASTERY   /   TEA'][id],0,3.57,.675,4.28,.75,paint);
    // Paired brackets, overhanging striped canvas, brass edge and drop valance.
    for(let i=-10;i<=10;i++){
      const x=i*.39,c=i%2?cream:paint;
      box('canvas',c,x,2.99,1.39,.391,.06,1.95,.232);
      box('canvas',c,x,2.655,2.335,.39,.245,.043);
      bead('canvas',c,x,2.54,2.332,.195,.115,.027);
      box('brass',gold,x,2.77,2.36,.39,.038,.036);
    }
    for(const s of [-1,1]){
      box('brick',0xffffff,s*3.89,2,-1.72,.34,3.7,4.36);
      box('tile',paint,s*3.89,2.31,-1.72,.38,1.64,3.13);
      for(let j=-6;j<=6;j++)box('oak',cream,s*4.1,2.31,-1.72+j*.236,.13,1.76,.086);
      box('tile',paint,s*3.95,4.37,-1.74,.25,.31,4.49);
      for(const x of [s*3.84,s*2.15]){
        box('oak',walnut,x,1.72,.39,.22,3.1,.22);
        for(const y of [.41,2.85])box('brass',gold,x,y,.39,.27,.144,.27);
      }
      box('brass',gold,s*3.82,2.51,1.27,.06,.075,1.84,-.30);
      plant(s*3.78,.17,1.59);
      lamp(s*2.98,3.8,-.3,1.39);
      lamp(s*1.16,3.8,-.35,1.23);
      // Recessed back bar with stocked shelves and lighting.
      box('tile',paint,s*2.52,1.95,-3.77,2.24,2.8,.12);
      for(const y of [1,1.63,2.26]){
        box('oak',cream,s*2.52,y,-3.49,2.16,.08,.5);
        box('lit',0xffcf76,s*2.52,y-.055,-3.26,2,.032,.03);
        jars(s*2.52,y+.05,-3.48,7,.286);
      }
    }
    box('oak',0xffedcc,0,.69,-.03,7.38,1.04,.87);
    for(let i=-24;i<=24;i++)box('oak',i%2?0xeec7a3:0xffe5bf,i*.15,.69,.445,.105,.94,.08);
    box('tile',cream,0,1.23,-.02,7.54,.13,1.06);
    box('brass',gold,0,1.15,.503,7.48,.04,.04);
    box('brass',gold,0,.29,.51,7.42,.055,.04);
    board('DAILY MENU','CHAI  30     LATTE  95     BUN  55',0,2.45,-3.69,2.61,.68,0x193632);
    board('ORDER HERE','FRESH EVERY MORNING',0,.73,.61,1.89,.42,paint);
    // Pastry case with bread, icing and divider rails.
    const pastry=id%2?2.83:-2.83;
    for(const y of [1.33,1.65,1.97]){
      box('brass',gold,pastry,y,-.01,1.48,.038,.81);
      if(y<1.9)for(let j=-2;j<=2;j++){
        const x=pastry+j*.267;
        bead('plain',y<1.5?0xc8702f:0xf3ad50,x,y+.117,.17,.119,.096,.165);
        bead('plain',y<1.5?cream:0x632e26,x,y+.18,.17,.094,.039,.114);
      }
    }
    for(const s of [-1,1])for(const z of [-.4,.38])box('brass',gold,pastry+s*.71,1.65,z,.037,.68,.037);
    // Espresso boiler, group heads, gauges, drip tray and porcelain stacks.
    const machine=-pastry;
    box('brass',0xe2d7c6,machine,1.61,-.22,1.24,.61,.27);
    box('brass',paint,machine,1.89,.02,1.31,.31,.69);
    box('brass',ink,machine,1.34,.04,1.27,.064,.64);
    for(const s of [-1,1]){
      const x=machine+s*.31;
      pot('brass',gold,x,1.68,.23,.083,.14);
      pot('tile',cream,x,1.465,.23,.09,.15,.069);
      pot('brass',gold,x,1.9,.38,.084,.04,.084,Math.PI/2);
      pot('plain',cream,x,1.9,.408,.065,.02,.065,Math.PI/2);
      box('brass',ink,x,1.915,.425,.012,.062,.01,0,0,.57);
      for(let j=0;j<3;j++)pot('tile',cream,x,2.1+j*.062,.06,.107,.093,.071);
    }
    jars(0,1.299,.04,4,.29);
    // Two bistro tables. Keep the central aisle open to the counter.
    for(const s of [-1,1]){
      const x=s*2.28,z=3.06;
      pot('brass',ink,x,.56,z,.058,.76);
      pot('brass',ink,x,.21,z,.288,.073);
      pot('oak',cream,x,.95,z,.59,.08);
      pot('brass',gold,x,.93,z,.602,.026);
      pot('tile',paint,x,1.115,z,.046,.25,.1);
      for(let i=-1;i<=1;i++){
        pot('plain',0x417236,x+i*.04,1.27,z,.009,.22,.009,0,0,-i*.42);
        bead('plain',i?0xff6140:cream,x+i*.08,1.38,z,.06,.061,.057);
      }
      for(const d of [-1,1]){
        pot('tile',cream,x+d*.34,1.006,z,.146,.019);
        pot('tile',cream,x+d*.34,1.086,z,.084,.14,.063);
        pot('plain',0x512800,x+d*.34,1.155,z,.069,.006);
        const a=x+d*.92;
        pot('oak',cream,a,.64,z,.32,.07);
        for(const i of [-1,1])for(const j of [-1,1])
          pot('brass',ink,a+i*.195,.41,z+j*.195,.024,.47);
        for(const j of [-1,1])pot('brass',ink,a+d*.24,.88,z+j*.186,.022,.5);
        for(let j=0;j<2;j++)box('oak',cream,a+d*.24,1+j*.125,z,.074,.093,.55);
      }
    }
    for(let i=-4;i<=4;i++)box('oak',cream,i*.87,3.74,-1.78,.092,.12,4.3);
  });
}


// Frontages face the adjacent road. Reserve the entire terrace before placing
// furniture so neither streamed grass nor another café can occupy the aisle.
export function openCafes(scene,addCollider,colliders,exclusions,trees,rocks,reserveGround){
  const avenues=[0,-54,54,-104,104,-144,144,-192,192,-248,248];
  const streets=[22,100,168,240,320,400,480];
  const avenueWidth=(x,z)=>!x?12.8:Math.abs(x)<=144&&z<194?9:7;
  const lots=[],staff=[];
  const obstacles=colliders.concat(exclusions);
  function candidate(x,z,angle){
    if(z<39||z>462||Math.abs(x)>231||(x>213&&Math.abs(z-240)<99))return;
    if(Math.abs(x)<30&&(Math.abs(z-320)<31||Math.abs(z-136)<21))return;
    if(avenues.some(a=>Math.abs(x-a)<avenueWidth(a,z)+4.48)||
       streets.some(a=>Math.abs(z-a)<(a<200?10.6:10.2)+4.48))return;
    if(obstacles.some(b=>x+4.72>b.minX&&x-4.72<b.maxX&&z+4.72>b.minZ&&z-4.72<b.maxZ))return;
    const near=p=>Math.abs(p.x-x)<4.6+p.s*1.8&&Math.abs(p.z-z)<4.6+p.s*1.8;
    if(trees.some(near)||rocks.some(near))return;
    lots.push({x,z,angle});
  }
  for(const side of [-1,1]){
    for(const a of avenues)for(let z=39;z<=462;z+=2)
      candidate(a+side*(avenueWidth(a,z)+4.65),z,-side*Math.PI/2);
    for(const a of streets)for(let x=-230;x<=230;x+=2)
      candidate(x,a+side*((a<200?10.6:10.2)+4.65),side>0?Math.PI:0);
  }
  const chosen=[];
  for(const [tx,tz] of [[-34,60],[34,80],[75,137],[-75,128],[-20,195],[24,215],[-156,258],[137,270],[-34,358],[45,377],[92,435],[-98,441]]){
    const score=p=>(p.x-tx)**2+(p.z-tz)**2;
    const site=lots.sort((a,b)=>score(a)-score(b)).find(p=>chosen.every(q=>Math.hypot(q.x-p.x,q.z-p.z)>46));
    if(!site)break;
    const {x,z,angle}=site,id=chosen.length%4;
    chosen.push(site);
    const g=cafe(id),c=Math.round(Math.cos(angle)),s=Math.round(Math.sin(angle));
    g.name=names[id]+' Cafe';
    g.userData.cityHouse=g.userData.cafe=true;
    g.position.set(x,0,z);g.rotation.y=angle;g.cityParts=[];
    function solid(u,v,w,d,h,walk=false){
      const b=addCollider(x+c*u+s*v,z-s*u+c*v,c?w:d,c?d:w,h,walk);
      g.cityParts.push(b);return b;
    }
    solid(0,-1.78,8.09,4.7,3.8);
    solid(0,-1.79,8.64,4.96,4.22,true).minY=3.8;
    solid(0,1.4,8.2,2,3.16,true).minY=2.42;
    const base=solid(0,0,8.6,8.8,.17,true);
    base.floorOnly=true;reserveGround(base);
    for(const k of [-1,1]){
      solid(k*2.28,3.06,2.55,1.14,1);
      solid(k*3.78,1.59,.68,.68,.78);
    }
    const actor=marketActor(false,30+staff.length);
    actor.grp.position.set(0,.17,-.96);
    g.add(actor.grp);staff.push(actor);scene.add(g);
  }
  return elapsed=>staff.forEach(({head,armR,torso},i)=>{
    const t=elapsed+i*2.31,reach=Math.max(0,Math.sin(t*1.57))**3;
    head.rotation.y=.42*Math.sin(t*.93);
    head.rotation.x=.13+.19*reach;
    torso.rotation.x=.09*reach;
    armR.rotation.x=-.15-.84*reach;
  });
}
