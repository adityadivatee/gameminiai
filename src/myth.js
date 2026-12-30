import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V = T.Vector3;
const skin = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.64, metalness: 0.21 });
const ice = new T.MeshBasicMaterial({ color: new T.Color(0.09, 3, 5) });
const flame = new T.MeshBasicMaterial({ color: new T.Color(5, 1.55, 0.08) });
const templates = new Map();

// Each rigid part is a single draw, including its tapered quills, horns and claws.
function sculpt(key, build) {
  if (!templates.has(key)) {
    const list = [];
    function paint(g, color) {
      const c = new T.Color(color);
      const a = [];
      for (let j = 0; j < g.attributes.position.count; j++) {
        const f = 0.72 + 0.35 * Math.random();
        a.push(c.r * f, c.g * f, c.b * f);
      }
      g.setAttribute('color', new T.Float32BufferAttribute(a, 3));
      list.push(g);
    }
    function oval(c, x, y, z, w, h, d, roll = 0) {
      const g = new T.SphereGeometry(1, 14, 10);
      g.deleteAttribute('uv');
      paint(g.scale(w, h, d).rotateZ(roll).translate(x, y, z), c);
    }
    function sweep(c, points, r, tip = 0.002, flat = 1) {
      const path = new T.CatmullRomCurve3(points.map((p) => new V(...p)));
      const n = points.length * 3;
      const frame = path.computeFrenetFrames(n, false);
      const p = [];
      const idx = [];
      for (let j = 0; j <= n; j++) {
        const a = j / n;
        const center = path.getPointAt(a);
        const rad = T.MathUtils.lerp(r, tip, a) * (j % 2 ? 0.94 : 1);
        for (let k = 0; k < 8; k++) {
          const u = (k * Math.PI) / 4;
          p.push(
            ...center
              .clone()
              .addScaledVector(frame.normals[j], rad * Math.cos(u))
              .addScaledVector(frame.binormals[j], rad * flat * Math.sin(u))
              .toArray()
          );
          if (j < n) {
            const h = j * 8 + k;
            const b = j * 8 + ((k + 1) % 8);
            idx.push(h, b, h + 8, b, b + 8, h + 8);
          }
        }
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      paint(g, c);
    }
    build(oval, sweep);
    templates.set(key, mergeGeometries(list));
  }
  return new T.Mesh(templates.get(key), skin);
}

const ivory = 0xffdda2;
const ebony = 0x241f31;
const bronze = 0xaa6838;
const lens = new T.SphereGeometry(1, 10, 7);

// Bake flexible parts once per species. Keep the normals in step with the
// deformation and share the resulting mesh between independently posed actors.
function flexPart(mesh,...shapes){
  const g=mesh.geometry;
  if(g.morphAttributes.position)return;
  const {position:p,normal:n}=g.attributes;
  const targets=g.morphAttributes.position=[],normals=g.morphAttributes.normal=[];
  for(const shape of shapes){
    const v=p.clone();
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const [dx,dy,dz]=shape(x,y,z);
      v.setXYZ(i,x+dx,y+dy,z+dz);
    }
    const tmp=new T.BufferGeometry();
    tmp.setIndex(g.index);tmp.setAttribute('position',v);tmp.computeVertexNormals();
    const normal=tmp.attributes.normal;
    for(let i=0;i<v.array.length;i++){
      v.array[i]-=p.array[i];normal.array[i]-=n.array[i];
    }
    targets.push(v);normals.push(normal);
  }
  g.morphTargetsRelative=true;
  mesh.updateMorphTargets();
}

export function chimera(body, index) {
  const type = index % 3;
  const bird = type === 1;
  const stag = type === 2;
  const fur = [0x59322c, 0x494559, 0x253947][type];
  const trunk = sculpt('back' + type, (o, s) => {
    o(fur, 0, 0.02, -0.04, 0.44, 0.44, 0.83);
    o(ebony, 0, -0.03, -0.52, 0.35, 0.36, 0.45);
    for (let j = 0; j < 12; j++) {
      const z = 0.41 - j * 0.1;
      s(j % 3 ? fur : bronze, [[0, 0.33, z], [0, 0.48, z - 0.08], [0, 0.54, z - 0.31]], 0.092);
    }
  });
  const tail=sculpt('tail'+type,(o,s)=>{
    s(fur, [[0, 0, -0.74], [0.15, -0.29, -1.34], [0.55, -0.23, -1.92], [0.71, 0.19, -2.28]], 0.147, 0.03);
    s(bronze, [[0.68, 0.14, -2.21], [0.73, 0.32, -2.42], [0.66, 0.38, -2.64]], 0.123);
  });
  // Two quarter-cycle offsets produce a travelling wave, pinned to the spine.
  flexPart(tail,...[0,Math.PI/2].map(phase=>(x,y,z)=>{
    const u=T.MathUtils.clamp((-z-.74)/1.9,0,1);
    const bend=phase-u*3.7;
    return [.43*u*Math.cos(bend),.235*u*Math.sin(bend),.095*u*Math.cos(bend)];
  }));
  const tailJoint=new T.Group();
  tailJoint.position.z=-.74;
  tail.position.z=.74;
  tailJoint.add(tail);trunk.add(tailJoint);
  body.add(trunk);

  const head = sculpt('skull' + type, (o, s) => {
    const mantle = bird ? 0xdbc69c : fur;
    o(mantle, 0, -0.17, -0.19, 0.354, 0.45, 0.37);
    o(mantle, 0, 0.07, 0.05, 0.33, 0.34, 0.34);
    o(ebony, 0, -0.085, 0.31, 0.204, 0.134, 0.211);
    // Mandible hinges below the skull.
    if (bird) s(0xda9431, [[0, 0.08, 0.27], [0, 0.058, 0.53], [0, -0.129, 0.599]], 0.173);
    else o(fur, 0, 0.031, 0.36, 0.21, 0.108, 0.201);
    for (const k of [-1, 1]) {
      o(ebony, k * 0.153, 0.065, 0.316, 0.123, 0.08, 0.05, k * 0.28);
      o(mantle, k * 0.184, 0.146, 0.272, 0.175, 0.057, 0.092, k * 0.39);
      if (!bird) {
        s(ivory, [[0.18 * k, 0.031, 0.437], [0.18 * k, -0.079, 0.481], [0.135 * k, -0.214, 0.452]], 0.046);
        for (let j = 0; j < 5; j++) s(ivory, [[k * (0.026 + j * 0.026), -0.01, 0.514], [k * (0.026 + j * 0.026), -0.09, 0.526]], 0.017);
      }
      if (stag) {
        s(0x577682, [[0.21 * k, 0.24, 0], [0.39 * k, 0.52, -0.22], [0.63 * k, 0.73, -0.45], [0.9 * k, 1, -0.86]], 0.097);
        for (let j = 0; j < 3; j++)
          s(0x8eaeaf, [[k * (0.32 + j * 0.16), 0.45 + j * 0.13, -0.15 - j * 0.16], [k * (0.27 + j * 0.16), 0.64 + j * 0.16, -0.22 - j * 0.16], [k * (0.39 + j * 0.16), 0.79 + j * 0.15, -0.35 - j * 0.22]], 0.054);
      } else s(bird ? ebony : 0xbd9566, [[0.19 * k, 0.23, 0.03], [0.44 * k, 0.49, -0.18], [0.56 * k, 0.27, -0.28], [0.49 * k, 0.031, -0.17], [0.42 * k, 0.066, 0.08]], bird ? 0.062 : 0.133);
      for (let j = 0; j < 24; j++) {
        const y = 0.24 - j * 0.024;
        const x = 0.235 + 0.091 * Math.sin(j * 0.155);
        s(j % 3 ? mantle : bronze, [[k * x, y, 0.089], [k * (x + 0.098), y - 0.073, -0.054], [k * (x + 0.14), y - 0.2, -0.36 - Math.sin(j * 71) * 0.125]], 0.081, 0.001, 0.53);
      }
    }
  });
  head.position.set(0, 0.387, 0.537);
  body.add(head);

  const wings = [],eyes=[];
  const legs = [];
  for (const k of [-1, 1]) {
    const eye = new T.Mesh(lens, stag ? ice : flame);
    eye.position.set(0.184 * k, 0.093, 0.387);
    eye.scale.set(0.073, 0.037, 0.042);
    eye.rotation.z = k * 0.32;
    head.add(eye);eyes.push(eye);
    if (!stag) {
      const w = sculpt('wing' + k + type, (o, s) => {
        s(fur, [[0, 0, 0], [k * 0.53, 0.49, -0.21], [k * 1.2, 0.69, -0.39], [k * 1.96, 0.81, -0.69]], 0.134);
        for (let j = 0; j < 26; j++) {
          const a = j / 26;
          const x = k * (0.16 + 1.51 * a);
          const y = 0.78 * Math.sqrt(a);
          s([ebony, fur, 0x524452][j % 3], [[x, y, -a * 0.48], [x + k * 0.37, y - 0.16 + 0.32 * a, -a * 0.52 - 0.34], [x + k * (0.31 + 0.71 * a), y - 0.6 + 0.97 * a, -0.95 - 0.33 * a]], 0.112, 0.003, 0.39);
          s(j % 4 ? fur : bronze, [[x, y + 0.046, -a * 0.43], [x + k * 0.24, y - 0.06, -a * 0.54 - 0.18], [x + k * 0.44, y - 0.26 + 0.31 * a, -0.54 - 0.43 * a]], 0.084, 0.001, 0.47);
        }
      });
      flexPart(w,(x,y,z)=>{
        const span=T.MathUtils.smoothstep(Math.abs(x),.42,2.75);
        return [-k*.18*span,.81*span,.16*span];
      },(x,y,z)=>{
        const tip=T.MathUtils.smoothstep(-z,.32,1.22);
        return [-.21*x*tip,-.24*tip,-.38*tip];
      });
      w.position.set(k * 0.28, 0.21, 0);
      body.add(w);
      wings.push([w, k]);
    }
    for (let j = 0; j < (stag ? 3 : 2); j++) {
      const leg = sculpt('leg' + k + type, (o, s) => {
        const x = stag ? 0.78 : 0.27;
        o(fur, k * 0.062, -0.137, 0, 0.189, 0.298, 0.221, k * 0.29);
        s(fur,[[0,0,0],[k*x,-.22,.11],[k*(x+.06),-.49,-.13]],.155,.101);
      });
      const knee=sculpt('shin'+k+type,(o,s)=>{
        o(fur,0,0,0,.114,.112,.123);
        s(fur,[[0,0,0],[-k*.04,-.19,.08],[-k*.06,-.339,.27]],.101,.067);
      });
      knee.position.set(k*((stag?.78:.27)+.06),-.49,-.13);
      const paw=sculpt('paw'+k+type,(o,s)=>{
        o(ebony,0,.009,.04,.132,.092,.155);
        for(let h=-1;h<=1;h++)s(ivory,[[h*.073,.036,.11],[h*.079,.001,.21],[h*.084,-.091,.27]],.037);
      });
      paw.position.set(-k*.06,-.339,.27);
      knee.add(paw);leg.add(knee);
      leg.position.set(k * 0.299, -0.055, 0.404 - j * (stag ? 0.44 : 0.85));
      body.add(leg);
      legs.push([leg,k,j,knee,paw]);
    }
  }
  const mouth = new T.Object3D();
  mouth.name = 'Jaw';
  mouth.position.set(0, -0.105, 0.55);
  head.add(mouth);
  const jaw=sculpt('mandible'+type,o=>{
    o(bird?0xbb7925:fur,0,-.05,.14,.187,.074,bird?.25:.178);
    o(0x451526,0,-.006,.145,.144,.035,.158);
  });
  jaw.position.set(0,-.16,.15);
  head.add(jaw);

  const surfaces = [];
  body.traverse((m) => {
    if (m.material === skin) surfaces.push(m);
  });
  let follow=0,slam=0;
  let wasHit=false,lastTime,cycle=index*1.71,breath=0,recoil=0,bank=0;
  const previous=body.position.clone(),step=new V(),inverse=new T.Quaternion();
  let strideX=0,strideZ=1,air=0,compression=0,voice=0,drag=0;
  const {damp,clamp,smoothstep}=T.MathUtils;
  const thigh=Math.hypot(.49,.13),shin=Math.hypot(.339,.27);
  const hipRest=Math.atan2(.13,.49),kneeRest=Math.atan2(-.27,.339)-hipRest;
  const reach=stag?.32:.39;

  return (t, jump, swipe, run = 0, flash = false, flight = 0, twist = 0, flinch = 0, fall = 0, call = 0, motion=null) => {
    const dt=motion?.dt??T.MathUtils.clamp(t-(lastTime??t),0,.08);
    lastTime=t;
    step.subVectors(body.position,previous);step.y=0;
    const travel=step.length();
    step.applyQuaternion(inverse.copy(body.quaternion).invert());
    if(travel>.0001 && travel<2 && run>.04){
      strideX=damp(strideX,step.x/travel,17,dt);
      strideZ=damp(strideZ,step.z/travel,17,dt);
    }
    air=damp(air,flight,9,dt);
    flight=air;
    compression=damp(compression,motion?.land||0,26,dt);
    voice=damp(voice,call,16,dt);
    call=voice;
    drag=damp(drag,twist,7,dt);
    previous.copy(body.position);
    if(run>.01)cycle+=Math.min(travel/Math.max(.5,body.scale.y)*Math.PI/(2*reach),dt*24);
    breath=T.MathUtils.damp(breath,motion?.charge||0,10,dt);
    recoil=T.MathUtils.damp(recoil,motion?.kick||0,19,dt);
    bank=T.MathUtils.damp(bank,motion?.bank||0,9,dt);
    const wind=motion?.wind||0,land=compression;
    // A delayed response keeps the shoulders moving after the strike connects.
    follow=damp(follow,swipe,9,dt);
    slam=damp(slam,motion?.chain>=2?1:0,16,dt);
    const snap=swipe-follow,settle=Math.max(0,-snap);
    const brace=wind*(1-swipe);
    const stalk=stag?brace:0,dive=bird?swipe:0,ram=bird||stag?0:swipe;
    const gait=run*(1-flight)*(1-jump)*(1-fall);
    const bob=-.092*settle-.068*stalk+.115*slam*brace-.036*gait*Math.cos(cycle*2)-.116*wind-.17*land+.055*swipe
      +flight*.066*Math.sin(t*(bird?5.65:4.9)+index*.73-.85);
    const inhale=Math.sin(t*2.6+index)*.016,flap=t*(bird?5.65:4.9)+index*.73;
    if (wasHit !== flash) {
      for (const m of surfaces) m.material = flash ? flame : skin;
      wasHit = flash;
    }
    trunk.position.set(.052*gait*Math.sin(cycle)+.1*twist,bob+inhale,
      -.095*wind+.135*swipe-.13*flinch-.055*breath);
    trunk.rotation.set(.16*wind-.22*swipe-.23*flinch-.12*breath+.18*recoil,
      .085*gait*Math.sin(cycle)+.18*twist,.072*gait*Math.cos(cycle)-bank*.22);
    tailJoint.rotation.y=.23*Math.sin(t*2.2+index)+.16*gait*Math.sin(cycle-.65)-.55*drag+.47*bank;
    tailJoint.rotation.x=.12*Math.sin(t*3.1)+.22*wind-.33*swipe+.17*flinch;
    const wave=t*(2.8+type*.36)+index*1.71;
    const whip=.52+.29*gait+.26*flight+.36*flinch;
    tail.morphTargetInfluences[0]=whip*Math.cos(wave)+.54*snap;
    tail.morphTargetInfluences[1]=whip*Math.sin(wave)+.38*drag;
    const blink=(t+index*1.31)%(3.7+type*.34);
    for(const eye of eyes)eye.scale.y=.037*(.08+.92*smoothstep(blink,0,.085))*(1+.28*breath-.29*wind);
    trunk.rotation.x+=.18*ram-.15*slam*brace+.22*settle;
    trunk.rotation.z+=.16*drag-.12*flinch;
    trunk.scale.x=1+.032*call+.07*breath+.012*Math.sin(t*3+index);
    jaw.rotation.x=.08+.052*Math.sin(t*3.3)+.75*call+.46*swipe+.23*brace+.27*snap+.63*breath+.22*flinch;
    jaw.rotation.x=clamp(jaw.rotation.x,.025,1.05);
    head.rotation.y = -.31*twist+.19*bank-.06*gait*Math.sin(cycle-.25);
    head.position.x=.12*twist+.03*gait*Math.sin(cycle-.36);
    head.rotation.x = 0.08 * Math.sin(t * 3) + 0.53 * swipe - .56*flinch + .42*fall - .53*call;
    head.position.z = 0.53 + 0.28 * swipe - .19*flinch;
    head.position.y = 0.39 - 0.27 * swipe + 0.046 * Math.sin(t * 4) + .15*call;
    head.position.y+=bob*.66+inhale+.045*gait*Math.sin(cycle*2-.4);
    head.rotation.x+=-.18*wind-.13*breath+.18*recoil;
    head.position.z-=.13*wind+.16*recoil;
    head.rotation.z=-bank*.12-.13*twist;
    // Horns lower before the drive. The stag rises and rakes down, while
    // the bird leads with the beak and draws its wings back to brake.
    head.rotation.x+=(stag?-.38:bird?-.12:.61)*brace-.35*ram+.24*settle+.16*slam*swipe;
    head.position.y+=.19*stalk-.095*ram+.085*dive;
    head.position.z+=.11*snap+.09*dive;
    head.rotation.z+=.14*drag+.06*Math.sin(t*15)*call;
    for (const [w, k] of wings) {
      const beat=flap+k*.08*bank;
      w.morphTargetInfluences[0]=-.78*flight*Math.cos(beat-.36)-.34*jump*Math.cos(t*9)
        +.12*Math.sin(t*4-.75)+.48*snap+.19*flinch;
      w.morphTargetInfluences[1]=.38*(1-flight)+.32*flight*(1+Math.cos(beat))+.35*brace-.29*swipe;

      w.position.y=.21+bob+inhale;
      w.position.z=-.18*wind+.1*swipe;
      w.scale.x=1-.12*flight*Math.cos(flap-.48)-.085*wind;
      w.rotation.x=.16*flight*Math.cos(flap-.5)+.14*wind;
      w.rotation.y = k * ((1 - jump) * 0.64 * (1 - flight) + .42*flinch + .53*fall);
      w.rotation.z = k * (0.07 + 0.13 * Math.cos(t * 4) + jump * 0.56 * Math.sin(t * 9) - swipe * 0.38 + flight * (.09+(.79-.3*breath)*Math.sin(flap)+.13*Math.sin(2*flap-.55))) - bank*.34;
      w.rotation.y+=k*(.37*dive-.29*brace-.18*settle)+.19*drag;
      w.rotation.z+=k*(.32*brace+.21*settle-.12*dive)+.22*twist;
    }
    for(const [leg,k,j,knee,paw] of legs){
      // Diagonal pairs (tripods on the six-legged variant). Move the planted
      // foot back at ground speed, then lift and recover it on a curved path.
      const phase=(cycle/Math.PI+(k<0?1:0)+j)%2;
      const swing=Math.max(0,phase-1);
      const lift=Math.sin(Math.PI*swing)**2*gait;
      const track=reach*gait*(phase<=1?1-2*phase:2*smoothstep(swing,0,1)-1);
      const z=.085+track*strideZ;
      const hip=-.087+bob*.73+.018*gait*Math.sin(cycle)*k;
      const down=.888+hip-lift*(stag?.21:.17);
      const dist=clamp(Math.hypot(down,z),.24,thigh+shin-.001);
      // Solve both joints in the sagittal plane and level the toes in stance.
      const angle=Math.atan2(-z,down)+Math.acos(clamp((thigh*thigh+dist*dist-shin*shin)/(2*thigh*dist),-1,1))-hipRest;
      const flex=-Math.acos(clamp((dist*dist-thigh*thigh-shin*shin)/(2*thigh*shin),-1,1))-kneeRest;
      // Draw one wrist back, extend outside the muzzle and cut down as
      // weight passes to the opposite paw. A leap uses both claws together.
      const leading=clamp(.5+.5*k*twist,0,1);
      const extension=(stag?1.14:bird?1.03:.94)*swipe;
      const strike=j?0:extension*(.32+.72*leading+.32*slam)
        +.26*brace*(1-leading)+.22*snap*leading;
      const fan=j===0?(.18*brace+.24*swipe-.13*follow):j===1&&stag?.11*brace:0;
      const tuck=clamp(Math.max(flight,jump),0,1);
      leg.position.y=hip;
      leg.position.x=k*.299+track*strideX*.44;
      leg.position.z=.404-j*(stag?.44:.85)+.07*swipe;
      leg.rotation.x=angle*(1-tuck)+tuck*(j?.91:-.56*(1-swipe))-strike+
        (j?.58:-.92)*flinch+(j?.85:-.62)*fall;
      leg.rotation.z=track*strideX*.63+k*(.07*lift+.08*wind)+.08*bank*gait;
      knee.rotation.x=flex*(1-tuck)-.46*tuck+.32*strike;
      paw.rotation.x=-(leg.rotation.x+knee.rotation.x)*(1-.65*tuck)+.28*lift-.62*strike;
      leg.rotation.z+=k*fan;
      leg.rotation.y=k*(.18*lift-fan*.55)-.12*drag*(j?-.4:1);
      knee.rotation.x+=j?.13*settle:.24*brace-.12*snap;
      paw.rotation.x+=j?.18*lift:.38*brace-.44*snap+.16*settle;
      paw.rotation.z=-leg.rotation.z*.8;
      paw.rotation.y=-k*fan-.24*twist;
    }
  };
}

// Keep Worm route & body segments strictly outside the protected Taj Mahal sanctuary!
function clampOutsideTaj(pos) {
  if (pos.x > 236 && Math.abs(pos.z - 240) < 90) {
    pos.x = 236;
  }
  return pos;
}

// Six hinged jaw plates. Each plate shares the same carved mesh.
function mawRig(head,carapace){
  const jaws=[];
  const ember=new T.MeshStandardMaterial({color:0xff6b24,emissive:0xff2004});
  for(let i=0;i<6;i++){
    const hinge=new T.Group();
    hinge.rotation.z=i*Math.PI/3;
    const jaw=sculpt('mandible',(o,s)=>{
      o(0x2b1620,0,.08,.36,.43,.21,.57);
      for(let n=0;n<4;n++){
        const z=.13+n*.155,y=.33-.018*n;
        s(n===0?ivory:0xc68550,[[-.36+n*.031,.15,z],[0,y+.10,z+.16],[.36-n*.031,.15,z]],.038,.026);
      }
      s(bronze,[[0,.12,0],[0,.32,.48],[0,.14,1.02]],.22,.018,.68);
      for(const side of [-1,1]){
        s(0xb49270,[[side*.31,0,0],[side*.27,.18,.32],[side*.12,.16,.84]],.078);
        for(let n=0;n<3;n++){
          const z=.19+n*.21,x=side*(.27-.05*n);
          s(ivory,[[x,-.03,z],[x,-.18,z+.1],[x*.8,-.28,z+.13]],.066);
        }
      }
      s(ivory,[[0,.03,.68],[0,-.04,.99],[0,-.42,1.2]],.146);
    });
    jaw.material=carapace;
    jaw.userData.wormJaw=true;
    jaw.position.set(0,.78,.72);
    const eye=new T.Mesh(lens,ember);
    eye.position.set(0,.445,.4);eye.scale.set(.07,.082,.24);
    jaw.add(eye);hinge.add(jaw);head.add(hinge);jaws.push(jaw);
  }
  const iris=new T.Mesh(new T.TorusGeometry(.57,.043,8,48),ember);
  iris.position.z=1.46;head.add(iris);
  const core=new T.Mesh(lens,ember);
  core.position.z=1.47;head.add(core);
  let gape=.1;
  return (t,dt,heat,attack)=>{
    gape=T.MathUtils.damp(gape,heat?1:attack?.gape??.24,18,dt);
    const charge=attack?.charge||0;
    for(const [i,jaw] of jaws.entries()){
      jaw.rotation.x=.19-.85*gape+.034*Math.sin(t*5+i);
    }
    const pulse=.5+.5*Math.sin(t*7);
    ember.emissiveIntensity=1.4+pulse+charge*5;
    iris.scale.setScalar(.52+.44*gape+.08*pulse);
    core.scale.setScalar(.15+.13*gape+.29*charge+.03*pulse);
  };
}

// Local +Z follows the preceding plate. Rounded ends nest inside the next
// section even in a tight bend. The rolled copper rim stays within the hull.
function wormShell(head){
  const profile=[],steps=64;
  for(let j=0;j<=10;j++){
    const a=j*Math.PI/20;
    profile.push([.95*Math.sin(a),-.95*Math.cos(a)]);
  }
  profile.push([.952,.045],[.946,.085],[.927,.116],[.923,.17]);
  const span=head?.64:1.18;
  for(let j=1;j<=9;j++)profile.push([.924+.019*j/9,.17+(span-.17)*j/9]);
  if(head)profile.push([.82,.93],[.76,1.13],[.46,1.18],[0,1.2]);
  else for(let j=1;j<=10;j++){
    const a=j*Math.PI/20;
    profile.push([.943*Math.cos(a),span+.943*Math.sin(a)]);
  }
  const positions=[],uv=[],colors=[],indices=[];
  for(let j=0;j<profile.length;j++){
    const [radius,z]=profile[j];
    const r=radius*(1-.088*T.MathUtils.smoothstep(z,-.34,0)*(1-T.MathUtils.smoothstep(z,span,span+.24)));
    for(let i=0;i<=steps;i++){
      const a=i*Math.PI*2/steps-Math.PI/2;
      const ridge=.007*Math.cos(a*16)*r*r;
      positions.push((r+ridge)*Math.cos(a),(r+ridge)*Math.sin(a),z);
      uv.push(i*4/steps,z*.68);
      colors.push(...(z>-.2&&z<span?[.28,.24,.31]:[.75,.72,.81]));
      if(j&&i){
        const q=j*(steps+1)+i,b=q-steps-1;
        indices.push(b-1,b,q,q,q-1,b-1);
      }
    }
  }
  // Model each scute as a curved shield. Its trailing edge overhangs the
  // row behind it, with a dark return, copper bevel and raised central keel.
  // The entire skin remains one indexed mesh per link.
  const columns=20,rows=head?3:5,pitch=span/rows;
  const rings=[[0,.856,.32],[.035,.938,.5],[.094,.954,1.14],[.35,.94,1],[.71,.904,.84],[1,.861,.53]];
  for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
    const start=positions.length/3;
    const hue=.99+.09*Math.sin(17*col+row*57);
    for(let j=0;j<rings.length;j++)for(let k=0;k<=6;k++){
      const [f,height,brightness]=rings[j],u=k/3-1;
      const edge=Math.pow(Math.abs(u),1.55);
      const a=(col+.5+.5*(row%2)+.5*u)*Math.PI*2/columns;
      const z=(row-.56+.6*edge+f*(1.83-.6*edge))*pitch;
      const r=height-.043*edge+.022*(1-Math.abs(u))**3*Math.sin(f*Math.PI);
      positions.push(r*Math.cos(a),r*Math.sin(a),z);
      // Each shield samples a single cell of the authored scale atlas.
      const v=.63*(1-edge)+1-(.025+.94*f);
      uv.push(((col%8)+.5+u*.49-row*.5)/8,1-(row+v)/8);
      const tint=brightness*hue*(1-.28*edge);
      // Mark selected bevels for hot fissures. Keep the walking profile unchanged.
      const hot=j===2 && (row===0 || (col*7+row*3)%11<3);
      colors.push(hot?2.75:tint,tint*(j===2?.56:1),tint*(j===2?.38:1));
      if(j&&k){
        const q=start+j*7+k;
        indices.push(q-8,q-7,q,q,q-1,q-8);
      }
    }
  }
  const g=new T.BufferGeometry();
  for(const [name,data,stride] of [['position',positions,3],['uv',uv,2],['color',colors,3]])
    g.setAttribute(name,new T.Float32BufferAttribute(data,stride));
  g.setIndex(indices);g.computeVertexNormals();
  const normals=g.attributes.normal,tmp=new V(),other=new V();
  for(let j=0;j<profile.length;j++){
    const l=j*(steps+1),r=l+steps;
    tmp.fromBufferAttribute(normals,l).add(other.fromBufferAttribute(normals,r)).normalize();
    normals.setXYZ(l,tmp.x,tmp.y,tmp.z);normals.setXYZ(r,tmp.x,tmp.y,tmp.z);
  }
  return g;
}

export function skyWorm(scene, world) {
  const root = new T.Group();
  root.name = 'The hour eater';
  root.userData.noCull = true;
  scene.add(root);
  root.visible = false;

  // Preserve the scales' vertex paint in storm shadows. A grazing blue
  // highlight separates overlapping plates against the dark sky.
  const carapace=skin.clone();
  const erosion={value:0};
  const ornaments=[];
  carapace.onBeforeCompile=shader=>{
    shader.uniforms.erosion=erosion;
    shader.vertexShader='varying vec3 shellCoord;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n shellCoord=position;');
    shader.fragmentShader='uniform float erosion; varying vec3 shellCoord;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      if(erosion>0.){
        vec3 cell=floor(shellCoord*32.);
        float grain=fract(sin(dot(cell,vec3(17.3,53.32,78.1)))*4131.593);
        float edge=.44+.18*sin(7.*shellCoord.x+3.*shellCoord.z)+.36*grain-erosion;
        if(edge<0.)discard;
        totalEmissiveRadiance+=vec3(3.,1.08,.19)*(1.-smoothstep(0.,.06,edge));
      }
      float rim=pow(1.0-clamp(dot(normal,normalize(vViewPosition)),0.0,1.0),3.0);
      totalEmissiveRadiance += diffuseColor.rgb * vec3(.34,.22,.25)
        + vec3(.185,.021,.013)*rim;
      #ifdef USE_MAP
        float crack=smoothstep(1.55,2.72,vColor.r);
        float vein=.72+.28*sin(shellCoord.x*27.+shellCoord.z*14.);
        totalEmissiveRadiance+=vec3(2.6,.112,.009)*crack*vein;
      #endif
    `);
  };
  // Teeth and articulated mandibles retain their ivory and bronze paint.
  const jawPaint=skin.clone();
  jawPaint.onBeforeCompile=carapace.onBeforeCompile;
  const loader=new T.TextureLoader();
  function scutes(channel){
    const tex=loader.load('./assets/worm/scutes-'+channel+'.png');
    tex.wrapS=tex.wrapT=T.RepeatWrapping;
    tex.anisotropy=4;
    if(channel==='color')tex.colorSpace=T.SRGBColorSpace;
    return tex;
  }
  carapace.color.setHex(0x785768);
  carapace.map=scutes('color');
  carapace.roughnessMap=scutes('roughness');
  carapace.normalMap=scutes('normal');
  carapace.normalScale.setScalar(.86);
  carapace.roughness=1;
  carapace.metalness=.43;
  const bodyShell=wormShell(false);
  const palate=new T.MeshStandardMaterial({color:0x420e23,emissive:0x671527,roughness:.55});
  const parts = [];
  const radii = [];
  const prevPositions = [];

  for (let i = 0; i < 37; i++) {
    const part=new T.Mesh(i?bodyShell:wormShell(true),carapace);
    if(!i){
      const throat=new T.Mesh(lens,palate);
      throat.scale.set(.88,.86,.21);
      throat.position.z=1.21;
      part.add(throat);
    }
    const sc = i ? 5.85 * (1 - i / 40) ** 0.51 : 6.85;
    part.scale.setScalar(sc);
    parts.push(part);
    radii.push(sc * 0.95);
    prevPositions.push(new V());
    root.add(part);
  }

  // Expose real-time 3D walkable & solid body capsule queries on world so the player
  // can jump onto, walk, and sprint across the Worm's 37-segment back, collide with its flanks,
  // and hit any segment with melee blades, punches, bullets, or rockets!
  const _segLine = new T.Line3();
  const tangent=new V(),separation=new V(),normal=new V();
  const _closest = new V();

  // Sample the same rounded hull for landing, blocking and separation. The
  // gap between samples is covered by a small margin around the shell.
  const hull=[],jawNodes=[];
  for(let i=1;i<parts.length;i++)for(let j=0;j<8;j++)
    hull.push({i,u:j/8,r:parts[i].scale.x*.965,p:new V()});
  hull.push({i:0,r:parts[0].scale.x*.965,p:parts[0].position});
  const face={i:0,r:parts[0].scale.x*.964,p:new V()};
  hull.push(face);
  function cacheHull(){
    lastFloor.x=NaN;
    for(const h of hull){
      if(h.i)h.p.lerpVectors(parts[h.i].position,parts[h.i-1].position,h.u);
    }
    const head=parts[0];
    face.p.set(0,0,.64*head.scale.x).applyQuaternion(head.quaternion).add(head.position);
    for(const h of jawNodes){
      const jaw=h.jaw;
      h.p.copy(h.local).applyQuaternion(jaw.quaternion).add(jaw.position)
        .applyQuaternion(jaw.parent.quaternion).multiplyScalar(head.scale.x)
        .applyQuaternion(head.quaternion).add(head.position);
    }
  }
  function carry(h,axis){
    const i=h.i;
    const v=parts[i].position[axis]-prevPositions[i][axis];
    if(!i)return v;
    return T.MathUtils.lerp(v,parts[i-1].position[axis]-prevPositions[i-1][axis],h.u);
  }
  function surfaceHeight(h,d){
    const side=Math.max(0,d-.16);
    return h.p.y+Math.sqrt(Math.max(0,h.r*h.r-side*side))+.025;
  }
  // Only cast when the feet are near a rideable link. The capsule handles
  // fast contacts, while the triangles resolve the bevel and overlap exactly.
  const feet=new T.Raycaster(),hits=[],nearby=new Set();
  feet.ray.direction.set(0,-1,0);
  const lastFloor={x:NaN,z:0,refY:0,value:null};
  world.wormSurface=(x,z,refY=0)=>{
    if(!root.visible)return null;
    if(x===lastFloor.x&&z===lastFloor.z&&refY===lastFloor.refY)return lastFloor.value;
    lastFloor.x=x;lastFloor.z=z;lastFloor.refY=refY;lastFloor.value=null;
    nearby.clear();
    let best=null,y=-Infinity;
    for(const h of hull){
      const dx=x-h.p.x,dz=z-h.p.z,d2=dx*dx+dz*dz;
      if(d2>h.r*h.r||h.p.y+h.r<refY-50)continue;
      const top=surfaceHeight(h,Math.sqrt(d2));
      if(top>refY+1.75+h.r)continue;
      nearby.add(h.i);
      if(top>y){best=h;y=top}
    }
    if(!best)return null;
    hits.length=0;
    feet.ray.origin.set(x,y+3,z);
    for(const i of nearby){
      const part=parts[i];
      part.updateWorldMatrix(true,i===0);
      feet.intersectObject(part,i===0,hits);
    }
    if(!hits.length)return null;
    const hit=hits[0],floor=hit.point.y+.042;
    if(floor>refY+1.75)return null;
    return lastFloor.value={y:floor,dx:carry(best,'x'),dy:carry(best,'y'),dz:carry(best,'z'),seg:Math.max(1,best.i)};
  };
  // Resolve against the nearest point on the player's vertical capsule.
  // On the upper shoulder step up, elsewhere slide around or beneath it.
  function contact(x,z,radius,y,out){
    let deepest=0;
    for(const h of hull){
      const dx=x-h.p.x,dz=z-h.p.z,d2=dx*dx+dz*dz,R=h.r+radius;
      if(d2>=R*R)continue;
      const dy=T.MathUtils.clamp(h.p.y,y+radius,y+Math.max(radius,1.78-radius))-h.p.y;
      if(d2+dy*dy>=R*R)continue;
      const d=Math.sqrt(d2),top=surfaceHeight(h,d);
      if(y>=top-.001)continue;
      if(!out){
        if(y<top-.58){
          if(y<h.p.y)return true;
          const ground=world.wormSurface(x,z,y);
          return !ground||y<ground.y-.58;
        }
        continue;
      }
      const depth=R-Math.sqrt(d2+dy*dy);
      if(depth<=deepest)continue;
      deepest=depth;
      if(d2<h.r*h.r*.91&&y>=h.p.y+.22*h.r){
        out.set(x,top,z);
      }else{
        const horizontal=Math.sqrt(Math.max(0,R*R-dy*dy))+.015;
        if(d<.0001)out.set(x+horizontal,y,z);
        else out.set(h.p.x+dx*horizontal/d,y,h.p.z+dz*horizontal/d);
      }
    }
    return deepest>0;
  }
  const correction=new V();
  world.wormCollide=(x,z,radius=.58,y=0)=>root.visible&&contact(x,z,radius,y,null);
  world.wormPushOut=(p,radius=.58)=>{
    if(!root.visible)return false;
    const surface=world.wormSurface(p.x,p.z,p.y);
    if(surface&&Math.abs(p.y-surface.y)<.48){
      if(p.y>=surface.y)return false;
      p.y=surface.y;return true;
    }
    let pushed=false;
    for(let j=0;j<6&&contact(p.x,p.z,radius,p.y,correction);j++){
      p.copy(correction);pushed=true;
    }
    return pushed;
  };

  // Store a point along the spine, not a world position. The target follows
  // the same scale through rolls, dives and changes in travel direction.
  world.wormRainTarget = (from, aim, range) => {
    if (!root.visible) return null;
    const ray = new T.Ray(from, aim.clone().sub(from).normalize());
    const onRay = new V(), onSpine = new V();
    let best = null, nearest = Infinity;
    for (let i=1; i<parts.length; i++) {
      const a=parts[i-1].position, b=parts[i].position;
      const gapSq=ray.distanceSqToSegment(a,b,onRay,onSpine);
      const t=Math.min(1,a.distanceTo(onSpine)/Math.max(.001,a.distanceTo(b)));
      const radius=radii[i-1]+(radii[i]-radii[i-1])*t;
      if (gapSq > (radius+1.2)**2 || onSpine.y+radius<0) continue;
      const entry=from.distanceTo(onRay)-Math.sqrt(Math.max(0,radius*radius-gapSq));
      if(entry>range || entry>=nearest) continue;
      nearest=entry;
      best={index:i-1,t,radius};
    }
    return best;
  };
  world.wormRainPoint = ({index,t,radius}, out) => {
    if (!root.visible) return false;
    out.lerpVectors(parts[index].position,parts[index+1].position,t);
    out.y+=radius*.94;
    return out.y>0;
  };

  world.wormClosest = (point, out = _closest) => {
    if (!root.visible) return null;
    let bestDist = Infinity;
    let bestIdx = 0;
    let bestRad = radii[0];
    const tmp = new V();

    for (let i = 1; i < parts.length; i++) {
      _segLine.set(parts[i - 1].position, parts[i].position);
      _segLine.closestPointToPoint(point, true, tmp);
      const d = point.distanceTo(tmp);
      const r = (radii[i - 1] + radii[i]) * 0.52;
      if (d - r < bestDist - bestRad) {
        bestDist = d;
        bestRad = r;
        bestIdx = i - 1;
        out.copy(tmp);
      }
    }
    return { dist: bestDist, radius: bestRad, index: bestIdx, point: out };
  };

  const aim = new V();
  // Patrol & flight waypoints strictly over the city avenues WEST of the Taj Mahal!
  const districts = [
    [24, 290],
    [-52, 292],
    [-112, 350],
    [-160, 314],
    [-154, 235],
    [-111, 101],
    [72, 52],
    [136, 165],
  ];
  let last = -5;

  let leg = -1;
  // Start strictly outside the Taj Mahal sanctuary (x <= 228) so Taj Mahal is NEVER touched!
  const route = [new V(103, 39, 204), new V(82, 34, 243)];

  function path(t, v) {
    const k = Math.floor(t / 8) + 1;
    const a = route[k] || route[route.length - 1];
    const b = route[k + 1] || a;
    const f = t / 8 - Math.floor(t / 8);
    // Carry momentum through each roof instead of pivoting at the target.
    const prev=route[k-1]||a,after=route[k+2]||b;
    const h=f*f*(3-2*f),lead=.5*f*(1-f)*(1-f),exit=.5*f*f*(f-1);
    v.lerpVectors(a,b,h);
    const dx=b.x-a.x,dz=b.z-a.z,len=Math.max(1,Math.hypot(dx,dz));
    const arc=Math.sin(f*Math.PI)**2;
    const sweep=arc*Math.sin(2*Math.PI*f)*(k%2?1:-1)*Math.min(16,len*.21);
    v.x+=lead*(b.x-prev.x)+exit*(after.x-a.x)-sweep*dz/len;
    v.z+=lead*(b.z-prev.z)+exit*(after.z-a.z)+sweep*dx/len;
    v.y+=arc*28;
    return clampOutsideTaj(v);
  }

  const previous = new V(), goal = new V();
  const animateMaw=mawRig(parts[0],jawPaint);
  parts[0].traverse(jaw=>{
    if(!jaw.userData.wormJaw)return;
    for(const [y,z,r] of [[.12,.19,.47],[.14,.56,.46],[.04,.91,.32],[-.23,1.1,.24]]){
      const h={i:0,jaw,local:new V(0,y,z),r:r*parts[0].scale.x,p:new V()};
      hull.push(h);jawNodes.push(h);
    }
  });
  for(const part of parts)part.traverse(node=>{
    if(node.isMesh && node.material!==carapace && node.material!==jawPaint)ornaments.push(node);
  });
  // Cinematic shots drive the same 37 meshes as gameplay.
  world.wormShot=(clock,pose,place,ash=0)=>{
    root.visible=true;
    erosion.value=ash;
    animateMaw(clock,.033,0,pose);
    parts.forEach(place);
    cacheHull();
    if(pose.entering||pose.crashing)world.impacts.crushSpine(parts,radii,null,null,pose.crashing?3:-1);
    for(const node of ornaments)node.visible=ash<.42;
    // Retain the curved spine on the frame control passes back to patrol.
    if(pose.entering){
      last=0;
      forward.subVectors(parts[0].position,parts[1].position).normalize();
      parts.forEach((p,i)=>frames[i].copy(p.quaternion));
    }
  };
  // The neck steers first. The skull gets only a small additional aiming arc.
  const forward=new V(),desired=new V(),axis=new V(),gaze=new V(),back=new V();
  const turn=new T.Quaternion(),bank=new T.Quaternion(),localZ=new V(0,0,1);
  const frames=parts.map(()=>new T.Quaternion());
  let roll=0;
  function steer(out,from,to,limit){
    const angle=Math.acos(T.MathUtils.clamp(from.dot(to),-1,1));
    if(angle<=limit)return out.copy(to);
    axis.crossVectors(from,to);
    if(axis.lengthSq()<1e-9)axis.set(-from.z,0,from.x);
    if(axis.lengthSq()<1e-9)axis.set(1,0,0);
    return out.copy(from).applyAxisAngle(axis.normalize(),limit);
  }
  // Parallel transport avoids a 180-degree roll when the worm dives vertically.
  function orient(i,dir,angle){
    const q=frames[i];
    tangent.copy(localZ).applyQuaternion(q);
    q.premultiply(turn.setFromUnitVectors(tangent,dir)).normalize();
    parts[i].quaternion.copy(q).multiply(bank.setFromAxisAngle(localZ,angle));
  }
  let clock=-1;
  return (t, destination, heat = 0, attack=null) => {
    const elapsed=(clock<0 || t<clock) ? .1 : Math.min(.1,t-clock);
    clock=t;
    if(erosion.value || last===-5 || t<0){
      erosion.value=0;
      root.traverse(node=>node.visible=true);
    }
    root.visible = t >= 0;
    if (!root.visible) {
      last = -5;

      leg = -1;
      route.length = 2;
      return;
    }
    while (leg < Math.floor(t / 8)+1) {
      leg++;
      const [x, z] = districts[leg % districts.length];
      route.push(world.impacts.roof(x, z) || new V(x, 14, z));
    }

    const fresh=last===-5;
    for(let i=0;i<parts.length;i++)prevPositions[i].copy(parts[i].position);
    if(t<1.75)for(const part of parts)part.visible=true;
    animateMaw(t,elapsed,heat,attack);
    palate.emissiveIntensity=.7+heat*1.2+(attack?.charge||0)*1.45;
    const head=parts[0],pos=head.position;
    if(destination)pos.copy(clampOutsideTaj(destination));
    else path(t,pos);
    // Resolve tight turns at a stable cadence even when rendering slows down.
    goal.copy(pos);
    const steps=fresh?1:Math.min(12,Math.max(1,Math.ceil(elapsed*60-1e-6),Math.ceil(pos.distanceTo(prevPositions[0])/2.5)));
    const dt=elapsed/steps;
    for(let step=1;step<=steps;step++){
      pos.lerpVectors(prevPositions[0],goal,step/steps);
      desired.subVectors(pos,prevPositions[0]);
      if(fresh){
        path(t-.05,previous);
        forward.subVectors(pos,previous).normalize();
        if(!forward.lengthSq())forward.set(-.7,0,.714).normalize();
        desired.copy(forward);roll=0;
        head.lookAt(aim.copy(pos).add(forward));
        for(const q of frames)q.copy(head.quaternion);
      }
      const moving=desired.lengthSq()>.0001;
      if(moving)desired.normalize();else desired.copy(forward);
      const focus=attack?.face && !attack.rest && !attack.cruise && attack.face.distanceToSquared(pos)>.1;
      if(focus){
        gaze.subVectors(attack.face,pos).normalize();
        steer(desired,desired,gaze,moving?.48:1.25);
      }
      steer(forward,forward,desired,dt*(moving?2.9:1.3));
      back.copy(forward).negate();
      if(focus)steer(gaze,forward,gaze,.29);else gaze.copy(forward);
      // Dampen the residual yaw when an attack ends.
      normal.copy(localZ).applyQuaternion(frames[0]);
      steer(gaze,normal,gaze,4*dt);
      steer(gaze,forward,gaze,.29);
      const targetRoll=attack?.roll??(destination?0:.34*Math.sin(t*1.56));
      if(!targetRoll)roll=Math.atan2(Math.sin(roll),Math.cos(roll));
      roll+=Math.atan2(Math.sin(targetRoll-roll),Math.cos(targetRoll-roll))*(1-Math.exp(-dt*12));
      orient(0,gaze,roll+.09*Math.sin(t*2));
      head.children[0].scale.set(.88+heat*.12,.86+heat*.12,.21+heat*.02);
      for(let i=1;i<parts.length;i++){
        const p=parts[i],leader=parts[i-1].position,len=p.scale.x*1.18;
        if(fresh)p.position.copy(leader).addScaledVector(back,len);
        aim.subVectors(p.position,leader);
        // A travelling lateral wave runs down the flanks during city passes.
        // Apply it before the joint limits and self-contact solver.
        if(!destination){
          const push=dt*2.6*Math.sin(t*3.3-i*.51)*Math.min(1,i*.25);
          aim.x-=back.z*push;aim.z+=back.x*push;
        }
        if(attack?.rest)aim.y=T.MathUtils.damp(aim.y,Math.max(2,p.scale.x*.58)-leader.y,3.8,dt);
        if(attack?.cruise)aim.y=T.MathUtils.damp(aim.y,pos.y-3+2*Math.sin(t*1.6-i*.46)-leader.y,5,dt);
        if(aim.lengthSq()<1e-6)aim.copy(back);
        if(i===1)tangent.copy(back);else tangent.subVectors(leader,parts[i-2].position).normalize();
        const bend=i===1?.14:i<5?.32:.47;
        steer(aim,tangent,aim.normalize(),bend);
        // Reserve space ahead of a bend, before the next plate becomes trapped.
        // Reapply both link length and curvature after every contact correction.
        for(let pass=0;pass<5;pass++){
          p.position.copy(leader).addScaledVector(aim,len);
          let hit=false;
          for(let j=0;j<i-3;j++){
            separation.subVectors(p.position,parts[j].position);
            const clearance=(radii[i]+radii[j])*1.38+len*.86;
            if(separation.lengthSq()>=clearance*clearance)continue;
            const dist=separation.length();
            if(dist<.001)separation.set(0,1,0);else separation.divideScalar(dist);
            normal.copy(aim).addScaledVector(separation,(clearance-dist)/len);
            if(normal.lengthSq()<.001)normal.copy(tangent);
            steer(aim,tangent,normal.normalize(),bend);
            hit=true;
          }
          if(!hit)break;
        }
        p.position.copy(leader).addScaledVector(aim,len);
        orient(i,aim.negate(),.17*Math.sin(t*2-i*.42)+roll*Math.exp(-i*.19));

      }
    }
    if(fresh){
      parts.forEach((p,i)=>prevPositions[i].copy(p.position));
      last=0;
    }
    cacheHull();
    if(destination||t>1.1)world.impacts.crushSpine(parts,radii,attack?.crush,prevPositions);
    return parts[0].position;
  };
}
