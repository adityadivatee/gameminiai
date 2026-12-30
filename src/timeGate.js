import * as T from 'three';
import {sound,quiet} from './soundscape.js';

// The chamber borrows the live character only. Its lights, camera and geometry
// are released before the first city frame.
export function createTimeGate(renderer,character,city,reduced,prepareArrival){
  const panel=document.getElementById('time-gate');
  const play=document.getElementById('gate-play'),skip=panel.querySelector('#gate-skip');
  const flash=panel.querySelector('.gate-flash');
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(47,1,.055,100);
  const tau=2*Math.PI,s=T.MathUtils.smoothstep,V=T.Vector3;
  scene.background=new T.Color(0x031123);
  scene.fog=new T.FogExp2(0x06192d,.041);
  const steel=color=>new T.MeshStandardMaterial({color,metalness:.48,roughness:.35});
  const lit=color=>new T.MeshBasicMaterial({color,toneMapped:false});
  const hull=steel(0x19314b),black=steel(0x091523),silver=steel(0x7895ab),brass=steel(0xbd8444);
  const ice=lit(0x98fcff),blue=lit(0x108cbb),gold=lit(0xffcb7b);
  function group(parent,x=0,y=0,z=0){
    const obj=new T.Group();parent.add(obj);obj.position.set(x,y,z);return obj;
  }
  function mesh(parent,geo,mat,x=0,y=0,z=0){
    const obj=new T.Mesh(geo,mat);obj.position.set(x,y,z);parent.add(obj);return obj;
  }
  const cube=new T.BoxGeometry();
  function box(parent,mat,x,y,z,w,h,d){
    const obj=mesh(parent,cube,mat,x,y,z);obj.scale.set(w,h,d);return obj;
  }
  function rim(parent,mat,r,width,z=0){
    return mesh(parent,new T.TorusGeometry(r,width,10,144),mat,0,0,z);
  }
  // A single draw per band of calibrated marks, even on the rotating dials.
  function band(parent,mat,n,r,z,w,h,d){
    const strip=new T.InstancedMesh(cube,mat,n),o=new T.Object3D();
    o.scale.set(w,h,d);
    for(let i=0;i<n;i++){
      const a=tau*i/n;
      o.position.set(-r*Math.sin(a),r*Math.cos(a),z);o.rotation.z=a;o.updateMatrix();
      strip.setMatrixAt(i,o.matrix);
    }
    parent.add(strip);return strip;
  }
  const clock={value:0},charge={value:0};
  function field(parent,r,z,portal){
    const material=new T.ShaderMaterial({
      uniforms:{clock,charge,portal:{value:portal}},transparent:true,
      depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
      vertexShader:`varying vec2 point;
        void main(){point=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 point;
        uniform float clock,charge;
        uniform bool portal;
        void main(){
          float r=max(.001,length(point)),a=atan(point.y,point.x);
          float t=clock*.65+charge*3.;
          float rim=exp(-abs(r-.72)*13.);
          float halo=pow(max(0.,1.-r),2.);
          vec3 c=vec3(.03,.58,1.)*(rim*.42+halo*.48);
          if(portal && r<.73){
            float v=log(r)*11.-t*4.;
            float swirl=sin(6.*a+v+.8*sin(4.*a-v*.6));
            float spiral=pow(.5+.5*swirl,5.);
            float rings=pow(.5+.5*cos(v*3.+swirl),10.);
            c+=mix(vec3(.04,.16,.86),vec3(.06,1.,.98),.5+.5*swirl)
              *(.2+spiral*.85+rings*.65)*(.34+charge);
            c+=vec3(.83,.97,1.)*(pow(r/.73,18.)+charge*.045/r);
          }
          gl_FragColor=vec4(c,1.-smoothstep(.85,1.,r));
        }`
    });
    return mesh(parent,new T.PlaneGeometry(r*2,r*2),material,0,0,z);
  }
  // The deep service shaft is visible through gaps in the catwalk.
  const tower=group(scene);tower.rotation.x=-Math.PI/2;
  tower.scale.set(1.38,1.38,1);
  band(tower,black,48,13,0,1.68,1.5,40);
  band(tower,hull,24,11.9,0,1.25,1,38);
  band(tower,blue,48,11.24,0,.04,.05,38);
  for(let i=-4;i<=4;i++){
    rim(tower,silver,11.2,.11,i*4);
    rim(tower,i%2?blue:gold,11.1,.022,i*4+.22);
    band(tower,hull,36,10.8,i*4,1.66,.68,.38);
  }
  for(const k of [-1,1]){
    for(let i=0;i<4;i++){
      const x=k*(5.8+i*.93);
      box(scene,hull,x,2,-4, .76,19,1.5);
      box(scene,i%2?blue:ice,x,2,-3.22,.062,18,.05);
      box(scene,brass,x,1,-3.18,.58,1.7,.32);
      box(scene,black,x,1,-3,.45,1.58,.06);
      for(let j=0;j<7;j++){
        box(scene,j===i?gold:blue,x,.46+.18*j,-2.96,.29,.052,.03);
      }
      const path=new T.CatmullRomCurve3([new V(x,11,-3),new V(x,6,-2),new V(k*5.1,3,-2.8),new V(k*4.2,.4,-3.7)]);
      mesh(scene,new T.TubeGeometry(path,32,.075,8,false),i===0?gold:black);
    }
  }
  const dial=group(scene,0,3.95,-4.25);
  mesh(dial,new T.CircleGeometry(4.96,128),black,0,0,-1.38);
  rim(dial,hull,4.65,.42);rim(dial,brass,4.95,.09,.28);
  rim(dial,ice,4.32,.04,.28);rim(dial,gold,3.5,.025,.24);
  field(dial,6,.38,false);
  const outer=group(dial),inner=group(dial),hands=group(dial);
  band(outer,silver,60,4.68,.38,.36,.56,.18);
  band(outer,ice,60,4.68,.48,.19,.045,.03);
  band(inner,gold,180,4,.22,.022,.18,.06);
  band(inner,ice,12,3.89,.26,.09,.58,.055);
  band(inner,hull,36,3.13,.06,.44,.52,.25);
  rim(inner,blue,2.81,.038,.2);
  band(inner,blue,72,2.54,.1,.025,.33,.06);
  for(let i=0;i<3;i++){
    const orbit=rim(dial,i===1?gold:ice,2.27-i*.21,.018,.41);
    orbit.rotation.set(.8,0,tau*i/3,'ZXY');
  }
  box(hands,gold,0,1.39,.52,.052,3.45,.045);
  box(hands,ice,1.02,0,.51,2.44,.08,.06);
  rim(dial,brass,.48,.12,.6);rim(dial,ice,.32,.048,.68);
  mesh(dial,new T.SphereGeometry(.24,32,16),gold,0,0,.68);

  const gate=group(scene,0,-.24,0);gate.rotation.x=-Math.PI/2;
  rim(gate,hull,3.64,.38,-.06);rim(gate,brass,3.96,.08,.06);
  const rotor=group(gate);
  band(rotor,silver,48,3.59,.24,.39,.61,.14);
  band(rotor,gold,96,3.59,.32,.03,.42,.025);
  rim(gate,ice,3.2,.044,.18);
  for(let i=0;i<6;i++){
    rim(gate,i%2?blue:ice,3.04-i*.21,.028,-.24-i*.48);
    band(gate,hull,48,3.18-i*.21,-.43-i*.48,.29,.24,.39);
  }
  field(gate,4.25,-.28,true);
  const bridges=[];
  const shade=mesh(scene,new T.PlaneGeometry(1.7,1.3),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;void main(){gl_FragColor=vec4(.003,.01,.03,.86*(1.-smoothstep(.06,.5,length(v-.5))));}`
  }));
  shade.rotation.x=-Math.PI/2;
  for(const k of [-1,1]){
    const half=group(scene);bridges.push(half);
    for(let i=0;i<6;i++){
      box(half,i%2?hull:black,k*.56,-.11,-.47+i*.75,1.08,.21,.73);
      box(half,brass,k*.99,.006,-.47+i*.75,.13,.02,.69);
      box(half,ice,k*.87,.008,-.47+i*.75,.035,.025,.62);
    }
    box(scene,hull,k*.65,-.17,7.96,1.29,.34,8.54);
    box(scene,ice,k*1.25,.02,7.96,.048,.04,8.54);
    for(let i=0;i<13;i++){
      box(scene,silver,k*.55,.002,4.28+i*.6,1.02,.014,.028);
      box(scene,gold,k*1.13,.01,4.28+i*.6,.08,.02,.22);
    }
  }
  const motes=new T.BufferGeometry(),data=new Float32Array(2100);
  for(let i=0;i<data.length;i+=3){
    const a=Math.random()*tau,r=1.4+Math.random()*8;
    data[i]=r*Math.cos(a);data[i+1]=Math.random()*18-8;data[i+2]=r*Math.sin(a);
  }
  motes.setAttribute('position',new T.BufferAttribute(data,3));
  const dust=new T.Points(motes,new T.PointsMaterial({color:0x93faff,size:.037,transparent:true,opacity:.8,depthWrite:false,blending:T.AdditiveBlending}));
  scene.add(dust,new T.HemisphereLight(0xb1e6ff,0x4671c0,1.65));
  const key=new T.DirectionalLight(0xffdeac,2.8),core=new T.PointLight(0x30dbff,65,11),back=new T.PointLight(0xffb969,130,14);
  key.position.set(5,6,-3);core.position.set(0,1,-1.6);back.position.set(-2,4,4);
  scene.add(key,core,back);
  // Capture the portal and luminous rails once, before the hero enters the room.
  const chamberMap = new T.WebGLCubeRenderTarget(128, {type:T.HalfFloatType});
  const probe = new T.CubeCamera(.12, 85, chamberMap);
  probe.position.set(0, 1.7, 2);
  probe.update(renderer, scene);
  scene.environment = chamberMap.texture;
  scene.environmentIntensity = .64;
  const root=character.root;
  scene.add(root);
  root.visible=true;
  let running=false,done=false,t=0,age=0,aspect=0;
  let loadingStep=0,prepared=false;
  function begin(){
    if(running||!character.ready||play.disabled)return;
    quiet(false);running=true;play.blur();panel.classList.add('running');skip.hidden=false;
    sound('rumble',.46,null,0,3);
  }
  play.onclick=begin;
  skip.onclick=()=>{done=true};
  function keyDown(e){
    if(e.repeat)return;
    if(e.code==='Enter'||e.code==='Space'){
      e.preventDefault();
      if(running)done=true;else begin();
    }
  }
  const eye=new V(),aim=new V(),nearEye=new V(),nearAim=new V();
  function frame(dt){
    if(done)return true;
    if(play.disabled && character.ready && prepared){play.disabled=false;play.textContent='Play'}
    const prev=t;
    age+=dt;
    if(running)t+=dt;
    const walk=s(t,.18,3.9),zoom=s(t,0,1.5),over=s(t,3.45,5.95),split=s(t,5.17,5.87);
    const drop=Math.max(0,t-5.5),fall=5.8*drop*drop;
    const power=charge.value=s(t,2.3,5.6);
    clock.value=age;
    if(prev<2.9&&t>=2.9)sound('beam',.37,null,0,2.25);
    if(prev<5.16&&t>=5.16)sound('clang',.48,null,0,.6);
    if(prev<5.5&&t>=5.5)sound('emp',.76,null,0,1.36);
    const speed=reduced?.24:1;
    outer.rotation.z=age*.043*speed+power*.9;
    inner.rotation.z=-age*.087*speed-power*2;
    hands.rotation.z=-age*.31*speed-power*tau;
    rotor.rotation.z=age*.16*speed+power*2.9;
    dust.rotation.y=age*.05+power*1.25;dust.position.y=.46*Math.sin(age)+fall*.45;
    core.intensity=70+Math.sin(age*2)*7+power*235;
    bridges[0].position.x=-3.3*split;bridges[1].position.x=3.3*split;
    root.position.set(0,.018-fall,5.25*(1-walk));
    shade.position.set(0,.017,root.position.z);
    shade.visible=split<.01;
    root.rotation.set(-.13*s(drop,0,.7),Math.PI,.1*s(drop,0,.65));
    const u=T.MathUtils.clamp((t-.18)/3.72,0,1);
    const pace=5.25*6*u*(1-u)/3.72;
    character.update(dt,age,{isMoving:pace>.1,isSprinting:false,moveSpeed:pace,
      isGrounded:drop===0,velY:-11.6*drop,cinematicPose:drop?'skyfall':t>4.1?'inspect_hands':null,
      cinematicBlend:drop?s(drop,0,1):s(t,4.1,5.45)});
    const ratio=renderer.domElement.width/renderer.domElement.height,portrait=ratio<=1;
    const drift=Math.sin(age*.29)*.36*speed;
    eye.set(4.6+drift,4.38,10.8).lerp(nearEye.set(3.36,1.83,root.position.z+3.32),zoom);
    eye.lerp(nearEye.set(.48,7.68-fall*.75,1.26),over);
    aim.set(0,1.48,0).lerp(nearAim.set(0,1.14,root.position.z-.63),zoom);
    aim.lerp(nearAim.set(0,.77-fall,0),over);
    camera.position.copy(eye);camera.lookAt(aim);
    if(ratio!==aspect || (running&&prev<1.5)){
      aspect=ratio;
      camera.fov=portrait?Math.min(94,58/Math.sqrt(ratio)):52-5*zoom;
      camera.setViewOffset(ratio*1000,1000,portrait?0:-ratio*181*(1-zoom),portrait?167*(1-zoom):0,ratio*1000,1000);
    }
    flash.style.opacity=String(s(t,6.18,6.68)*(reduced?.28:1));
    renderer.render(scene,camera);
    if(character.ready&&!prepared&&age>.1){
      try{
        const progress=prepareArrival(loadingStep++);
        play.textContent='City '+Math.round(progress*100)+'%';
        prepared=progress>=1;
      }catch(error){
        console.warn('City preview skipped',error);
        prepared=true;
      }
    }
    return t>=6.7;
  }
  function dispose(){
    city.add(root);root.rotation.set(0,Math.PI,0);
    scene.environment = null;
    chamberMap.dispose();
    const resources=new Set();
    scene.traverse(o=>{
      if(o.isInstancedMesh)resources.add(o);
      if(o.geometry)resources.add(o.geometry);
      if(o.material)resources.add(o.material);
    });
    for(const resource of resources)resource.dispose();
    if(done)panel.remove();
    else {
      skip.hidden=true;
      panel.style.pointerEvents='none';
      // Start fading on the first city frame, after shader compilation.
      requestAnimationFrame(()=>{
        panel.animate([{opacity:1},{opacity:0}],{duration:420,easing:'ease-out'})
          .onfinish=()=>panel.remove();
      });
    }
  }
  return {frame,keyDown,dispose};
}
