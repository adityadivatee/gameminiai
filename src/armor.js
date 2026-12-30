import * as T from 'three';
import { bladeAssembly } from './blades.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Both the VRM and the Blender action model share these rest-pose bone axes.
// Bake each piece in its joint's local frame, leaving the skin and springs alone.
export function suitDetails() {
  const alloy=new T.MeshStandardMaterial({vertexColors:true,roughness:.38,metalness:.34});
  const luminous=new T.MeshBasicMaterial({color:0x53faff});
  const navy=0x172237,steel=0x475f79,pearl=0xe8f5fc,gold=0xffb844,light=-1;
  const parts=new Map();
  function piece(bone,color,geo,x=0,y=0,z=0,rx=0,ry=0,rz=0) {
    if(!parts.has(bone))parts.set(bone,[[],[]]);
    const g=geo.index?geo.toNonIndexed():geo;
    g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z);
    if(color!==light) {
      const rgb=new T.Color(color),attr=new Float32Array(g.attributes.position.count*3);
      for(let i=0;i<attr.length;i+=3)rgb.toArray(attr,i);
      g.setAttribute('color',new T.BufferAttribute(attr,3));
    }
    parts.get(bone)[Number(color===light)].push(g);
  }
  function cuff(bone,col,y,top,base,h) {
    piece(bone,col,new T.CylinderGeometry(top,base,h,10),0,y);
  }
  function shell(bone,col,x,y,z,w,h,d,angle=0) {
    piece(bone,col,new T.SphereGeometry(1,14,9).scale(w,h,d),x,y,z,angle);
  }
  for(const s of ['L','R']) {
    const shoulder='upperarm'+s,arm='forearm'+s,shin='shin'+s,boot='foot'+s;
    shell(shoulder,navy,0,.026,0,.081,.088,.079);
    cuff(shoulder,pearl,.034,.092,.075,.077);
    cuff(shoulder,gold,.078,.087,.093,.014);
    cuff(shoulder,navy,.097,.066,.084,.028);
    cuff(shoulder,light,.111,.062,.068,.008);
    shell(arm,steel,0,.008,0,.052,.053,.051);
    cuff(arm,navy,.082,.046,.062,.147);
    cuff(arm,pearl,.061,.057,.066,.074);
    cuff(arm,gold,.101,.055,.059,.01);
    cuff(arm,light,.117,.052,.054,.013);
    cuff(arm,steel,.141,.046,.052,.026);
    shell('hand'+s,navy,0,.041,0,.046,.056,.04);
    for(const y of [.15,.215])cuff(shin,navy,y,.065,.07,.054);
    shell(shin,navy,0,.026,-.029,.067,.091,.066);
    shell(shin,pearl,0,.022,-.058,.056,.068,.045);
    cuff(shin,steel,.29,.051,.074,.183);
    cuff(shin,gold,.204,.075,.078,.014);
    cuff(shin,light,.232,.073,.075,.012);
    cuff(shin,navy,.366,.061,.059,.055);
    shell(boot,navy,0,.052,0,.061,.128,.069,.22);
    shell(boot,steel,0,-.013,.029,.064,.074,.064,.21);
    shell(boot,light,0,-.038,.067,.041,.023,.03,.21);
    shell(boot,pearl,0,.138,-.004,.064,.087,.057,.23);
    shell(boot,steel,0,.063,.045,.065,.15,.029,.27);
    // Segmented actuator bands sit on the large mechanical arms.
    const mech='roboforearm'+s;
    for(const y of [.075,.34]) {
      cuff(mech,navy,y,.079,.082,.049);
      cuff(mech,light,y,.081,.084,.014);
      cuff(mech,gold,y+.024,.08,.081,.009);
    }
  }
  // Raised turbine casing, concentric reactor hoops and gold locking tabs.
  shell('chest',navy,0,.092,-.185,.143,.143,.079);
  for(const [r,t,col,z] of [[.127,.013,steel,-.222],[.105,.008,gold,-.244],[.077,.009,light,-.26]]) {
    piece('chest',col,new T.TorusGeometry(r,t,6,28),0,.092,z);
  }
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    piece('chest',pearl,new T.BoxGeometry(.031,.049,.022),Math.sin(a)*.117,.092+Math.cos(a)*.117,-.242,0,0,-a);
  }
  piece('chest',light,new T.OctahedronGeometry(.056),0,.092,-.268);
  const kit=[];
  for(const [key,sets] of parts)sets.forEach((list,i)=>{
    if(list.length)kit.push([key,mergeGeometries(list),i?luminous:alloy]);
  });
  const wrists=[];
  let deployment=0;
  function attach(root,mirror=false) {
    const bones=new Map();
    root.traverse(b=>{
      if(b.isBone)bones.set(b.name.replace(/[^a-z0-9]/gi,'').toLowerCase(),b);
    });
    for(const side of ['l','r']) {
      const bone=bones.get('roboforearm'+side);
      if(bone)wrists.push(bladeAssembly(bone,bones.get('robohand'+side)));
    }
    for(const [key,geo,mat] of kit) {
      if(mirror && key!=='roboforearmR')continue;
      const joint=bones.get(mirror?'roboforearml':key.toLowerCase());
      if(!joint)continue;
      const part=new T.Mesh(geo,mat);
      part.castShadow=mat===alloy;
      joint.add(part);
    }
  }
  function update(t,pose,charge,blades,dt) {
    deployment=T.MathUtils.clamp(deployment+(blades?1:-1)*dt*3.35,0,1);
    const boost=pose?.rocket || pose?.arm?.boost || pose?.salvo?Math.sin(Math.PI*pose.age/pose.length):0;
    for(const wrist of wrists)wrist(deployment,boost,t);
    const heat=pose?Math.sin(Math.PI*pose.age/pose.length):charge;
    luminous.color.setHex(pose?.finisher?0xff9c32:0x3dedff).multiplyScalar(1.25+.18*Math.sin(t*4)+heat*2.3);
  }
  return {attach,update};
}
