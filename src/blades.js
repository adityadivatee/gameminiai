import * as T from 'three';

// A compact blade cassette opens at the wrist. Two rails split apart,
// the hand retracts, then a faceted cutting edge slides out along local +Y.
const blue=new T.MeshBasicMaterial({color:new T.Color(.09,1.85,3.6)});
const gold=new T.MeshStandardMaterial({color:0xffbd4f,metalness:.55,roughness:.3});
const iron=new T.MeshStandardMaterial({color:0x132544,metalness:.48,roughness:.27});
const silver=new T.MeshStandardMaterial({color:0xc3dfff,metalness:.46,roughness:.21});
const cube=new T.BoxGeometry();
const flare=new T.MeshBasicMaterial({color:new T.Color(3,1.4,.24),transparent:true,opacity:.92,depthWrite:false});
const nozzle=new T.ConeGeometry(.084,.87,9).rotateZ(Math.PI);
function polygon(points,depth) {
  const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
  return new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false}).translate(0,0,-depth/2);
}
const spine=polygon([[-.105,0],[-.14,.2],[-.062,.98],[.15,1.36],[.089,.31],[.034,0]],.061);
const panel=polygon([[-.08,.06],[-.102,.18],[-.023,.94],[.108,1.24],[.055,.22]],.066);
const edge=polygon([[-.14,.2],[-.062,.98],[.15,1.36],[-.012,.95],[-.09,.19]],.072);
const channel=polygon([[-.048,.21],[-.008,.8],[.015,.61],[.01,.17]],.073);
function mount(parent,geo,material) {
  const obj=new T.Mesh(geo,material);parent.add(obj);return obj;
}
export function bladeAssembly(forearm,hand) {
  const casing=new T.Group();
  forearm.add(casing);
  casing.position.y=.36;
  const blade=new T.Group();
  forearm.bladeEdge=blade;
  casing.add(blade);
  mount(blade,spine,iron);
  mount(blade,panel,silver);
  mount(blade,edge,blue);
  mount(blade,channel,blue);
  const rails=[-1,1].map(s=>{
    const hinge=new T.Group();
    casing.add(hinge);
    const shell=mount(hinge,cube,iron);
    shell.scale.set(.065,.27,.125);
    const lip=mount(hinge,cube,gold);
    lip.scale.set(.077,.048,.14);lip.position.y=.101;
    const strip=mount(hinge,cube,blue);
    strip.scale.set(.009,.135,.042);strip.position.x=s*.035;
    return hinge;
  });
  const engine=mount(casing,nozzle,flare);
  const handScale=hand?.scale.clone();
  return (open,boost,time)=>{
    const slide=T.MathUtils.smoothstep(open,.28,1);
    blade.visible=slide>.01;
    blade.scale.set(.42+.58*slide,Math.max(slide,.001),1);
    blade.position.y=.13*slide;
    const fold=T.MathUtils.smoothstep(open,0,.43);
    if(hand)hand.scale.copy(handScale).multiplyScalar(1-fold*.92);
    rails.forEach((rail,i)=>{
      const s=i?1:-1;
      rail.position.set(s*(.079+fold*.033),.045*fold,0);
      rail.rotation.z=-s*fold*.77;
    });
    engine.visible=boost>.02;
    const size=boost*(1+.12*Math.sin(81*time));
    engine.scale.set(1,size,1);
    engine.position.y=-.13-.43*size;
  };
}
