import * as T from 'three';

const V=T.Vector3, Y=new V(0,1,0), Z=new V(0,0,1), tau=Math.PI*2;
// Linear HDR colours feed the existing bloom pass. The shape's UVs drive
// travelling filaments and a white-hot core, independent of scene lighting.
const style={
  // colour, duration, pitch kick, lateral kick, roll, vibration Hz, zoom
  fist:[0xff932c,.34,1.7,.4,-.8,15,3.6],rock:[0xffbd67,.43,1.8,-.6,.7,10,2.7],
  pull:[0x72aaff,.42,-.85,.44,-.5,6,-3],clap:[0xffdb72,.28,.58,1.6,1,18,4],
  slam:[0xff782b,.64,2.45,.28,-.6,9,5],well:[0xb362ff,.56,-1,-.8,1.65,5,-4],
  shield:[0x51faff,.32,-.51,.25,.36,20,1.8],dash:[0xff9233,.38,1.26,-.5,-1.3,12,5],
  wave:[0x35edff,.29,.35,1.12,-1.6,9,2.2],cross:[0x87b3ff,.32,.66,-1.2,1.5,12,3],
  spin:[0x51ffd7,.43,.44,1.34,1.84,6,2.4],return:[0x9a8aff,.37,-.43,-1.07,-1,8,2],
  rain:[0x79cbff,.23,1.12,.18,.36,17,1.3],fan:[0x29ffe3,.32,.46,-.95,-1.35,14,3],
  ward:[0xa691ff,.46,.24,.63,1.2,7,-2],pierce:[0x8ffaff,.28,-.52,.1,-1.35,19,5],
  rail:[0x38dfff,.49,1.86,-.32,.52,14,5],burst:[0xffad38,.13,.48,.2,.18,24,.9],
  rockets:[0xff7925,.35,1.24,.65,-.49,14,2.7],grenade:[0xffb130,.56,1.72,-.88,.85,8,4],
  emp:[0x397cff,.43,-.38,.88,-.54,26,3],chain:[0xcb73ff,.27,.36,-1.12,.65,28,1.6],
  scatter:[0xffc35e,.29,1.95,.52,-.87,18,4.3],strike:[0xff6424,.71,2.3,.58,1.23,11,5.5]
};
const vertex=`
uniform float age,kind;
varying vec2 st;
varying vec3 viewN, eye;
void main(){
  st=uv;
  vec3 pos=position;
  if(kind>2.5 && kind<3.5){
    float ripple=sin(uv.x*50.265+age*7.+uv.y*12.)*sin(uv.y*19.-age*9.);
    pos*=.91+.15*ripple+.085*sin(uv.x*81.68+uv.y*22.+age*5.);
    pos.y+=age*.72;
  }
  vec4 p=modelViewMatrix*vec4(pos,1.);
  viewN=normalMatrix*normal;
  eye=-p.xyz;
  gl_Position=projectionMatrix*p;
}`;
const fragment=`
uniform vec3 tint;
uniform float age,kind;
varying vec2 st;
varying vec3 viewN,eye;
void main(){
  float u=st.x,v=st.y;
  float bands=sin(u*94.248+v*8.-age*22.)*.5+.5;
  float fil=sin(31.416*u+age*14.+sin(u*12.566-v*9.))*0.5+0.5;
  float mask=1.,core=0.;
  if(kind<.5){
    // Radial ribbon, softer on the inside and sharp on the outer edge.
    float edge=.74+.065*bands+.055*fil;
    core=exp(-abs(v-edge)*39.);
    mask=smoothstep(.0,.73,v)*(1.-smoothstep(edge,.99,v))*(.22+.78*fil);
  }else if(kind<1.5){
    float rim=1.-abs(dot(normalize(viewN),normalize(eye)));
    core=pow(rim,4.);
    mask=pow(rim,1.55)*(.18+.78*fil)+.08*bands;
  }else if(kind>3.5){
    // Emissive fracture with an uneven incandescent seam and dark cooling edges.
    float seam=.5+.12*sin(v*15.)+.043*sin(v*44.)+.013*sin(v*119.);
    float x=abs(u-seam);
    float width=.22*(1.-age*.76)*(.8+.18*sin(v*34.+age*4.));
    vec3 lava=tint*(.38+1.9*exp(-x*7.))+vec3(.9,.66,.19)*exp(-x*28.);
    gl_FragColor=vec4(lava,(1.-smoothstep(width*.4,width*1.7,x))*(1.-age));
    return;
  }else if(kind>2.5){
    // Advect a ragged flame front and let the outer lobes cool to deep red.
    float edge=abs(dot(normalize(viewN),normalize(eye)));
    float hot=sin(u*56.55+v*27.-age*17.+fil*7.)*.5+.5;
    float heat=clamp(.35*bands+.45*hot+.38*fil+edge*.45-age*.83,0.,1.);
    vec3 flame=mix(vec3(.42,.024,.006),tint*1.8,smoothstep(.12,.7,heat));
    flame+=vec3(2.7,1.5,.62)*pow(heat,5.);
    gl_FragColor=vec4(flame,smoothstep(.08,.52,heat)*(1.-age));
    return;
  }else{
    // Helical strands on the outside of a directed bolt.
    float helix=sin(u*18.85+v*45.-age*26.)*.5+.5;
    core=pow(helix,12.);
    mask=(.21+.67*pow(helix,3.))*(.46+.54*bands);
  }
  float fade=(1.-smoothstep(.36,1.,age));
  gl_FragColor=vec4(tint*(mask*1.55+core*2.7)+vec3(core*.78),fade);
}`;
function ribbon(span){
  const geo=new T.PlaneGeometry(1,1,96,1);
  const {position:p,uv}=geo.attributes;
  for(let i=0;i<p.count;i++){
    const u=uv.getX(i),a=(u-.5)*span;
    const taper=span<tau?Math.sin(Math.PI*u):1;
    const r=1-(1-uv.getY(i))*.31*taper;
    p.setXYZ(i,Math.sin(a)*r,0,Math.cos(a)*r);
  }
  geo.computeBoundingSphere();return geo;
}
const shapes={crack:new T.PlaneGeometry(1,1).rotateX(Math.PI/2),ring:ribbon(tau),cut:ribbon(3.6),shell:new T.SphereGeometry(1,36,20),flame:new T.SphereGeometry(1,64,32),
  ray:new T.CylinderGeometry(1,1,1,28,1,true).rotateX(Math.PI/2)};

export function createWheelFX(scene,player){
  const group=new T.Group();group.name='Arm power effects';group.userData.noCull=true;
  scene.add(group);
  const active=[],pool=[],impulses=[],dust=[],dummy=new T.Object3D();
  const budget=640;
  // One permanent light slot avoids recompiling the whole city on every cast.
  const light=new T.PointLight(0xffffff,0,9,2);
  scene.add(light);
  function flash(id,p,strength){
    if(strength<light.intensity)return;
    light.color.setHex(style[id][0]);light.intensity=strength;
    light.position.copy(p).y+=.52;
  }
  const motes=new T.InstancedMesh(new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending}),budget);
  motes.frustumCulled=false;motes.count=0;motes.instanceMatrix.setUsage(T.DynamicDrawUsage);
  group.add(motes);
  function alloc(){
    const mat=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,
      uniforms:{age:{value:0},kind:{value:0},tint:{value:new T.Color()}},
      transparent:true,side:T.DoubleSide,blending:T.AdditiveBlending,depthWrite:false});
    mat.forceSinglePass=true;
    const m=new T.Mesh(shapes.ring,mat);group.add(m);return m;
  }
  function draw(id,shape,p,life,motion){
    if(active.length>=80)return;
    const m=pool.pop()||alloc(),u=m.material.uniforms;
    m.geometry=shapes[shape];m.visible=true;m.position.copy(p);
    m.rotation.set(0,0,0);m.scale.setScalar(1);
    u.kind.value=shape==='crack'?4:shape==='flame'?3:shape==='shell'?1:shape==='ray'?2:0;
    u.tint.value.setHex(style[id][0]);u.age.value=0;
    motion(m,0);
    active.push({m,life,age:0,motion});
  }
  function scatter(id,p,n,speed=6,axis=null){
    const color=new T.Color(style[id][0]);
    for(let i=0;i<n && dust.length<budget;i++){
      const vel=new V().randomDirection();
      if(axis)vel.addScaledVector(axis,1.6).normalize();
      else vel.y=Math.abs(vel.y);
      vel.multiplyScalar(speed*(.3+Math.random()));
      dust.push({p:p.clone(),vel,age:0,life:.21+Math.random()*.47,
        size:.009+Math.random()*.024,color:i%6?color:new T.Color(1,.93,.81)});
    }
  }
  function kick(id,p,gain=1,sign=1){
    if(impulses.length>=6)impulses.shift();
    const d=player.distanceTo(p);
    impulses.push({id,age:0,sign,gain:gain*T.MathUtils.clamp(1-(d-5)/48,.16,1)});
  }
  function arc(id,p,r,tilt=0,life=.42,full=false,follow=false,heading=0){
    draw(id,full?'ring':'cut',p,life,(m,t)=>{
      if(follow)m.position.copy(player).y+=1.12;
      m.rotation.set(tilt,heading+(t-.35)*(full?2.4:1.35),tilt*.48,'ZXY');
      m.scale.setScalar(r*(.22+.78*(1-(1-t)**3)));
    });
  }
  function bolt(id,a,b,r=.12,life=.28){
    const offset=b.clone().sub(a),len=offset.length();
    if(len<.01)return;
    const q=new T.Quaternion().setFromUnitVectors(Z,offset.normalize());
    if(id==='slam'){
      draw(id,'crack',a.clone().lerp(b,.5),life,(m,t)=>{
        m.rotation.y=Math.atan2(offset.x,offset.z);
        m.scale.set(4*r,1,len+.18);
      });
      return;
    }
    draw(id,'ray',a.clone().lerp(b,.5),life,(m,t)=>{
      m.quaternion.copy(q);m.scale.set(r*(1-.8*t),r*(1-.8*t),len);
    });
  }
  function impact(id,p,size=1,strength=1){
    flash(id,p,46*size);
    if(strength)kick(id,p,strength);
    scatter(id,p,Math.floor(36*size),6+size*2);
    if(id==='slam')return;
    if(['grenade','rockets','fist','strike','dash'].includes(id)){
      for(let i=0;i<4;i++){
        const at=p.clone();
        if(i)at.addScaledVector(new V(Math.cos(i*2.1),.25,Math.sin(i*2.1)),size*.51);
        draw(id,'flame',at,.44+i*.061,(m,t)=>{
          const r=size*(i?.55:.88)*(.19+Math.sin(t*2.35));
          m.scale.set(r,r*(1+.54*t),r);m.rotation.y=i+t*.74;
        });
      }
      arc(id,p,size*2.2,.06,.37,true);
    }else if(id==='emp'||id==='well'){
      draw(id,'shell',p,.42,(m,t)=>m.scale.setScalar(size*(.08+Math.sin(t*1.75))));
    }else if(id==='rock'){
      arc(id,p,size*1.64,0,.37,true);
      scatter(id,p,52,10,Y);
    }else{
      for(let i=0;i<3;i++)arc(id,p,size*(1.3+i*.23),i*1.1,.23,false,false,i*2);
    }
  }
  function charge(id,life,rig){
    flash(id,player,14);
    scatter(id,rig.palm(new V()),14,2.5);
    const p=player.clone().add(Y);
    for(let i=0;i<2;i++)draw(id,'cut',p,life,(m,t)=>{
      m.position.copy(player).y+=1.08;
      m.rotation.set(i?.56:-.48,i*Math.PI+t*4,.26,'ZXY');
      m.scale.setScalar(1.63-t*.93);
    });
    draw(id,'shell',p,life,(m,t)=>{
      rig.palm(m.position);m.scale.setScalar(.11+.25*Math.sin(Math.PI*t));
    });
  }
  function field(id,p,r,life,follow=false){
    scatter(id,p,26,5);
    for(let i=0;i<3;i++)draw(id,'cut',p,life,(m,t)=>{
      if(id==='rain')m.position.copy(p);
      if(follow)m.position.copy(player).y+=1;
      m.rotation.set((i-1)*.72,t*life*(i===1?-8:7)+i*2,.24,'ZXY');
      m.scale.setScalar(r*(.92+.08*Math.sin(t*22+i))*(.25+.75*Math.min(1,t*10)));
    });
  }
  function crescent(id,origin,dir,tilt,life,radius){
    const q=new T.Quaternion().setFromUnitVectors(Z,dir);
    const axis=new T.Quaternion().setFromAxisAngle(Z,tilt);
    q.multiply(axis);
    const anchor=origin.clone();
    const first=active.length;
    for(let i=0;i<2;i++)draw(id,'cut',anchor,life,(m,t)=>{
      m.position.copy(origin).addScaledVector(dir,-radius*(i?1.22:1));
      m.quaternion.copy(q);m.rotateX(i?.11:-.05);
      m.scale.set(radius*(1+.16*Math.sin(t*8)),1,radius);
    });
    const ribbons=active.slice(first);
    return ()=>{for(const f of ribbons)f.age=Math.max(f.age,f.life-.06)};
  }
  function trail(id,a,b){
    bolt(id,a,b,id==='rock'?.24:.105,.17);
    scatter(id,a,3,2);
  }
  function update(dt){
    light.intensity*=Math.exp(-dt*10);
    for(let i=active.length-1;i>=0;i--){
      const f=active[i],t=(f.age+=dt)/f.life;
      if(t>=1){f.m.visible=false;pool.push(f.m);active.splice(i,1);continue}
      f.m.material.uniforms.age.value=t;f.motion(f.m,t);
    }
    let n=0;
    for(const d of dust){
      const t=(d.age+=dt)/d.life;if(t>=1)continue;
      d.vel.y-=dt*10;d.p.addScaledVector(d.vel,dt);
      dummy.position.copy(d.p);dummy.quaternion.setFromUnitVectors(Y,d.vel.clone().normalize());
      const width=d.size*(1-t*t);
      dummy.scale.set(width,width*(3+d.vel.length()*.6),width);
      dummy.updateMatrix();motes.setMatrixAt(n,dummy.matrix);
      motes.setColorAt(n,dummyColor.copy(d.color).multiplyScalar(3.6*(1-t)));
      dust[n++]=d;
    }
    dust.length=motes.count=n;
    if(n){motes.instanceMatrix.needsUpdate=true;motes.instanceColor.needsUpdate=true}
    for(let i=impulses.length-1;i>=0;i--)
      if((impulses[i].age+=dt)>style[impulses[i].id][1])impulses.splice(i,1);
  }
  const dummyColor=new T.Color(),saved=new T.Quaternion(),delta=new T.Euler(0,0,0,'YXZ');
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  // Apply only for the rendered frame so the next reticle ray never inherits recoil.
  function render(camera,composer){
    if(!impulses.length||reduced.matches)return composer.render();
    let x=0,y=0,z=0,f=0;
    for(const {age,id,gain,sign} of impulses){
      const [,life,pitch,side,roll,hz,zoom]=style[id];
      const t=age/life,fall=(1-t)**2*gain,phase=age*hz*tau;
      const snap=Math.sin(Math.min(1,t*2.2)*Math.PI);
      x+=pitch*fall*(.84*snap+.35*Math.sin(phase));
      y+=side*fall*sign*(snap+.4*Math.sin(phase*.79));
      z+=roll*fall*sign*(snap+.21*Math.sin(phase*.58));
      f+=zoom*fall*snap;
    }
    const clamp=v=>T.MathUtils.degToRad(T.MathUtils.clamp(v,-2.1,2.1));
    saved.copy(camera.quaternion);const fov=camera.fov;
    camera.quaternion.multiply(rotation.setFromEuler(delta.set(clamp(x),clamp(y),clamp(z))));
    camera.fov+=T.MathUtils.clamp(f,-4,6);camera.updateProjectionMatrix();
    try{composer.render()}finally{
      camera.quaternion.copy(saved);camera.fov=fov;camera.updateProjectionMatrix();camera.updateMatrixWorld();
    }
  }
  const rotation=new T.Quaternion();
  function reset(){
    light.intensity=0;
    for(const {m} of active){m.visible=false;pool.push(m)}
    active.length=dust.length=impulses.length=motes.count=0;
  }
  // Shared hardware for the wheel projectiles. Geometry is sized in metres.
  const alloy=new T.MeshStandardMaterial({color:0x293851,metalness:.72,roughness:.26});
  const ceramic=new T.MeshStandardMaterial({color:0xe6e8e2,roughness:.32,metalness:.27});
  const hot=new T.MeshStandardMaterial({color:0xff8d26,emissive:0xff6a15,emissiveIntensity:4});
  const cuff=new T.TorusGeometry(1,.085,6,32),fin=new T.BoxGeometry();
  const body=new T.CylinderGeometry(.125,.15,.63,16).rotateX(Math.PI/2);
  const tip=new T.ConeGeometry(.125,.32,16).rotateX(Math.PI/2);
  const chip=new T.DodecahedronGeometry(1);
  function decorate(obj,id){
    const rig=new T.Group();obj.add(rig);
    rig.scale.set(1/obj.scale.x,1/obj.scale.y,1/obj.scale.z);
    function add(geo,material,z,scale=1){
      const m=new T.Mesh(geo,material);m.position.z=z;m.scale.setScalar(scale);rig.add(m);return m;
    }
    if(id==='rock'){
      for(let i=0;i<3;i++)add(cuff,hot,0,.43).rotation.set(i*.92,.37*i,i*.8);
      for(let i=0;i<10;i++){
        const shard=add(chip,obj.material,0,.045+.105*Math.random());
        shard.position.randomDirection().multiplyScalar(.54);
      }
    }else if(id==='rockets'){
      obj.material=alloy;
      add(body,ceramic,0);add(tip,alloy,.47);
      add(cuff,hot,.25,.14);add(cuff,hot,-.31,.155);
      for(let i=0;i<4;i++){
        const a=i*Math.PI/2,m=add(fin,alloy,-.27);
        m.rotation.z=a;m.position.x=.18*Math.cos(a);m.position.y=.18*Math.sin(a);
        m.scale.set(.16,.025,.27);
      }
      const jet=add(tip,hot,-.58);jet.rotation.y=Math.PI;jet.scale.z=1.75;
    }else{
      for(let i=0;i<3;i++)add(cuff,i===1?hot:alloy,0,.174).rotation.y=i*Math.PI/3;
      add(cuff,hot,0,.167).rotation.x=Math.PI/2;
    }
  }
  return {charge,field,arc,crescent,bolt,scatter,impact,kick,trail,update,render,reset,decorate};
}
