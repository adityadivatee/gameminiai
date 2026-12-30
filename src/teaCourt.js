import * as T from 'three';

// Leave a clear view from the west, including the long end of the camera dolly.
export function findCourt(clear,trees,height){
  for(const radius of [7,6.2,5.5]){
    let best=null,score=Infinity;
    for(let z=40;z<452;z+=2)for(let x=-268;x<=210;x+=2){
      const d=Math.hypot(x-8,z-49);
      if(d>=score||!clear(x,z,radius))continue;
      if(trees.some(p=>Math.abs(x-p.x)<radius+1.65*p.s&&Math.abs(z-p.z)<radius+1.65*p.s))continue;
      if([height(x,z),height(x-5,z),height(x+5,z),height(x,z-5),height(x,z+5)].some(h=>Math.abs(h)>.045))continue;
      best={x,z};score=d;
    }
    if(best)return best;
  }
  return null;
}

const material=(color,metalness=0,roughness=.74)=>new T.MeshStandardMaterial({color,roughness,metalness});
function part(root,geo,m,x,y,z){
  const o=new T.Mesh(geo,m);o.position.set(x,y,z);root.add(o);o.castShadow=o.receiveShadow=true;return o;
}
function cord(root,m,r,points){
  const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
  return part(root,new T.TubeGeometry(curve,20,r,8,false),m,0,0,0);
}
export function buildCourt(root,site,paving,addCollider){
  const g=new T.Group();g.name='Marigold Tea Court';
  root.add(g);g.position.set(site.x,0,site.z);
  const stone=material(0x433037),gold=material(0xeab756,.65,.32);
  const light=new T.MeshStandardMaterial({color:0xffdea0,emissive:0xff8425,emissiveIntensity:1.55});
  part(g,new T.BoxGeometry(10.6,.12,10.6),paving,0,.03,0);

  for(const r of [2.02,2.16]){
    part(g,new T.RingGeometry(r,r+.055,96),r>2.1?stone:gold,.6,.097,0).rotation.x=-Math.PI/2;
  }
  for(let i=0;i<24;i++){
    const a=i*Math.PI/12;
    const petal=part(g,new T.SphereGeometry(1,12,6),i%2?gold:stone,.6+2.39*Math.sin(a),.098,2.39*Math.cos(a));
    petal.scale.set(.062,.009,.155);petal.rotation.y=a;
  }
  for(const side of [-1,1]){
    const z=4.68*side;
    for(const x of [-4.68,4.68]){
      part(g,new T.CylinderGeometry(.064,.106,3.65,12),stone,x,1.9,z);
      part(g,new T.CylinderGeometry(.21,.28,.42,12),gold,x,.3,z);
      part(g,new T.SphereGeometry(.13,12,8),gold,x,3.78,z);
      addCollider(site.x+x,site.z+z,.48,.48,3.9);
    }
    cord(g,stone,.016,[[-4.68,3.6,z],[0,3.02,z],[4.68,3.6,z]]);
    for(let i=-5;i<=5;i++){
      const x=i*.84,y=3.01+.58*(x/4.68)**2;
      part(g,new T.CylinderGeometry(.075,.075,.11,10),gold,x,y-.042,z);
      const lamp=part(g,new T.SphereGeometry(.115,12,8),light,x,y-.19,z);
      lamp.scale.y=1.43;
    }
  }
}

export function dressBrewer(actor,jolly){
  const {torso,head}=actor;
  const brass=material(0xe2a348,.67,.28),ink=material(0x201622),cloth=material(jolly?0xc81e39:0x104845);
  const cream=material(0xffe7b1),glass=material(0x36133b,.44,.13);
  glass.emissive.setHex(0x51162a);
  const oval=(parent,m,x,y,z,a,b,c)=>{
    const o=part(parent,new T.SphereGeometry(1,24,16),m,x,y,z);o.scale.set(a,b,c);return o;
  };
  const sash=new T.Group();torso.add(sash);
  for(const side of [-1,1]){
    const ring=part(head,new T.TorusGeometry(.041,.004,8,32),brass,side*.049,.003,.129);
    ring.scale.set(jolly?1.22:1,jolly?.76:.94,1);ring.rotation.z=.2*side;
    if(jolly){
      oval(head,glass,side*.049,.003,.129,.05,.032,.008).rotation.z=.2*side;
      cord(head,cream,.002,[[side*.056,.024,.138],[side*.067,.014,.138],[side*.07,.009,.137]]);
    }
    cord(head,brass,.0035,[[side*.09,.006,.128],[side*.116,.014,.067],[side*.114,.006,-.015]]);
    if(jolly)part(head,new T.TorusGeometry(.019,.003,6,20),brass,side*.117,-.045,.012);
  }
  cord(head,brass,.004,[[-.014,.007,.13],[0,.012,.134],[.014,.007,.13]]);
  const mouth=new T.Group();head.add(mouth);mouth.position.set(0,-.062,.106);
  oval(mouth,ink,0,0,0,.019,.011,.004);
  if(jolly){
    for(let i=-3;i<=3;i++){
      const tuft=oval(head,i%3?ink:cloth,i*.026+.027,.13-.005*Math.abs(i),.055,.03,.098,.051);
      tuft.rotation.z=-.63+i*.04;tuft.rotation.x=.44;
    }
    for(const y of [.408,.431]){
      const fold=part(torso,new T.TorusGeometry(.107,.022,10,32),cloth,0,y,.012);
      fold.rotation.x=1.35;fold.scale.x=1.25;
    }
    sash.position.set(-.101,.414,-.026);
    for(let i=0;i<2;i++){
      const tail=part(sash,new T.CapsuleGeometry(.037,.29-i*.08,6,10),cloth,-.076-i*.044,-.11,-.087);
      tail.scale.z=.28;tail.rotation.set(.58+i*.24,0,-.45-i*.34);
    }
    for(const y of [.24,.31]){
      cord(torso,brass,.007,[[-.102,.39,.116],[-.094,y+.036,.168],[0,y,.199],[.094,y+.036,.168],[.102,.39,.116]]);
    }
    oval(torso,brass,0,.214,.2,.03,.031,.008);
  }else{
    // Curved bib follows the shirt. Edge piping, pocket, studs and pencil sit above it.
    const bib=part(torso,new T.CylinderGeometry(.186,.201,.49,32,5,true,-.88,1.76),cloth,0,.056,0);
    bib.material.side=T.DoubleSide;
    for(const s of [-1,1]){
      cord(torso,cloth,.016,[[s*.088,.29,.171],[s*.114,.4,.109],[s*.107,.44,0],[s*.095,.38,-.095]]);
      oval(torso,brass,s*.084,.277,.172,.009,.009,.006);
      cord(head,ink,.006,[[0,-.041,.114],[s*.025,-.046,.108],[s*.039,-.04,.099]]);
    }
    part(torso,new T.BoxGeometry(.145,.092,.014),cream,0,.062,.2);
    part(torso,new T.BoxGeometry(.134,.078,.014),cloth,0,.061,.203);
    part(torso,new T.CylinderGeometry(.006,.006,.09,8),brass,.043,.119,.2).rotation.z=-.15;
    for(const a of [0,Math.PI/2])part(torso,new T.BoxGeometry(.054,.016,.008),cream,0,.219,.191).rotation.z=a;
  }
  actor.expression=(time,talking,energy=0,level)=>{
    mouth.scale.y=talking?.06+1.1*(level??Math.abs(Math.sin(time*13)*Math.cos(time*4))):.06;
    if(jolly){
      sash.rotation.x=.12*Math.sin(time*3)+energy*(.83+.23*Math.sin(time*9));
      sash.rotation.z=energy*.32*Math.sin(time*6);
    }
  };
  actor.expression(0,false);
}
