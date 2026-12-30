import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Bake the seams, clasps and straps into one coloured surface per joint.
const cloth=new T.MeshStandardMaterial({vertexColors:true,roughness:.72});
const oval=new T.SphereGeometry(1,12,8).toNonIndexed();
const box=new T.BoxGeometry(1,1,1,3,3,3).toNonIndexed();
const v=new T.Vector3(),inner=new T.Vector3();
for(let i=0;i<box.attributes.position.count;i++){
  v.fromBufferAttribute(box.attributes.position,i);
  inner.copy(v).clampScalar(-.41,.41);
  v.sub(inner).normalize();
  box.attributes.normal.setXYZ(i,v.x,v.y,v.z);
  v.multiplyScalar(.09).add(inner);
  box.attributes.position.setXYZ(i,v.x,v.y,v.z);
}
function tailor(joint){
  const parts=[];
  function piece(shape,color,x,y,z,w,h,d,roll=0,pitch=0){
    const g=shape.clone().scale(w,h,d).rotateX(pitch).rotateZ(roll).translate(x,y,z);
    const rgb=new T.Color(color),colors=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<colors.length;i+=3)rgb.toArray(colors,i);
    g.setAttribute('color',new T.BufferAttribute(colors,3));
    parts.push(g);
  }
  return {
    oval:(...a)=>piece(oval,...a),
    box:(...a)=>piece(box,...a),
    stitch(points,r,c){
      const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
      piece(new T.TubeGeometry(path,14,r,6,false).toNonIndexed(),c,0,0,0,1,1,1);
    },
    finish(){
      if(!parts.length)return;
      const mesh=new T.Mesh(mergeGeometries(parts),cloth);
      mesh.castShadow=mesh.receiveShadow=true;
      joint.add(mesh);
    }
  };
}

export function dressResident(rig,spec,id){
  const {outfit,accentHex:accent,secondaryHex:lining}=spec;
  const head=tailor(rig.headGroup),body=tailor(rig.spine);
  const hair=rig.hairColor,brass=0xf2c271,ink=0x222231;
  const shoulder=spec.gender==='female'?.36:.42;
  const leather=[0x723622,0x473040,0x164955,0x914727,0x343349][id%5];
  const style=id%6;
  if(outfit==='student'||(outfit==='smartcasual' && style===0)){
    // Curved visor, stitched crown, contrasting front patch.
    head.oval(leather,0,.104,-.008,.157,.096,.167);
    head.oval(leather,0,.081,.119,.148,.014,.125,0,.08);
    head.oval(accent,0,.2,-.008,.014,.009,.014);
    head.box(lining,0,.128,.151,.061,.037,.009);
    head.box(accent,0,.128,.157,.035,.012,.005);
    for(const s of [-1,1])head.stitch([[0,.2,0],[s*.05,.184,.075],[s*.09,.143,.12],[s*.1,.086,.12]],.002,lining);
  }else if(spec.gender==='female' && style===3){
    for(const s of [-1,1])for(let i=0;i<7;i++){
      const r=.038-i*.0028;
      head.oval(hair,s*(.111+i*.003),-.044-i*.041,-.069,r,r*1.55,r*.83,s*(i%2?.36:-.36));
      if(i===5)head.oval(accent,s*.126,-.254,-.069,.027,.012,.025);
    }
  }else if(!['sardar','elder','pandit'].includes(outfit) && style===4){
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8;
      head.oval(hair,.113*Math.cos(a),.089+.021*Math.cos(3*a),.103*Math.sin(a)-.018,.044,.049,.043);
    }
  }
  if(outfit==='vendor'){
    // A brass button line sits above the tea tray.
    for(let j=0;j<3;j++)body.oval(brass,.065,.31-j*.053,.184,.009,.009,.006);
  }else if(outfit==='student'){
    body.box(leather,0,.197,-.288,.227,.157,.067);
    body.box(accent,0,.242,-.322,.201,.014,.009);
    body.box(brass,.069,.226,-.33,.014,.031,.008);
    body.box(lining,0,.331,-.289,.087,.047,.008);
  }else if(['elder','pandit','sardar'].includes(outfit)){
    for(let i=0;i<=20;i++){
      const x=(i-10)/10;
      body.oval(i%4?0x723221:brass,.132*x,.21+.19*x*x,.174-.099*x*x,.012,.013,.011);
    }
    body.oval(brass,0,.184,.178,.024,.031,.01);
    body.oval(accent,0,.184,.188,.013,.018,.005);
  }else if(style===1){
    // Tourist camera with shoulder webbing, stepped lens and viewfinder.
    for(const s of [-1,1])body.stitch([[s*.088,shoulder,-.035],[s*.122,shoulder+.014,.06],[s*.119,.32,.163],[s*.092,.206,.211]],.009,leather);
    body.box(ink,0,.177,.206,.218,.131,.077);
    body.box(0xa79b8f,0,.226,.21,.214,.024,.079);
    body.box(ink,0,.248,.206,.07,.033,.065);
    body.oval(ink,0,.173,.256,.067,.067,.047);
    body.oval(0x8a8b90,0,.173,.293,.053,.053,.016);
    body.oval(0x143050,0,.173,.302,.044,.044,.014);
    body.oval(0xaeecef,-.015,.19,.315,.009,.006,.002);
  }else if(style===4){
    for(const s of [-1,1]){
      body.stitch([[s*.087,shoulder,-.066],[s*.135,shoulder-.01,.045],[s*.119,shoulder-.097,.151],[s*.055,.251,.19]],.021,leather);
      body.oval(leather,s*.049,.232,.192,.052,.058,.027);
      body.oval(brass,s*.049,.232,.218,.036,.041,.006);
      body.oval(ink,s*.049,.232,.222,.028,.033,.006);
    }
  }else if(style===2 || style===5){
    const s=style===2?1:-1;
    body.stitch([[-s*.109,shoulder,-.07],[-s*.12,shoulder+.019,.05],[-s*.066,.309,.166],[s*.207,-.026,.169]],.016,leather);
    body.box(leather,s*.178,-.066,.15,.222,.182,.091,-s*.11);
    body.box(accent,s*.178,-.027,.201,.209,.085,.018,-s*.11);
    body.box(brass,s*.178,-.068,.217,.037,.031,.012);
    for(let i=-3;i<=3;i++)body.box(lining,s*.178+i*.023,-.125-i*s*.0025,.198,.012,.012,.006,.785);
  }
  head.finish();body.finish();
}
