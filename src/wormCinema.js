import {stillPetals} from './stillPetals.js';
import * as T from 'three';
import { breach } from './fracture.js';
import { sound, stopRoar } from './soundscape.js';

const V = T.Vector3;
const smooth = T.MathUtils.smoothstep;
const quiet = matchMedia('(prefers-reduced-motion: reduce)');
const pulse = (t, at, duration) => (t < at ? 0 : Math.max(0, 1 - (t - at) / duration));
const split = 4.35;

// A taper on each end of the crescent keeps the cutting edge sharp at any zoom.
function crescent(color, width) {
  const p = [];
  const indices = [];
  for (let i = 0; i <= 80; i++) {
    const u = i / 80;
    const x = (u - 0.5) * 2;
    const y = 0.24 - x * x * 0.55;
    p.push(x, y, 0, x, y - Math.sin(u * Math.PI) * width, 0);
    const j = i * 2;
    if (i) indices.push(j - 2, j - 1, j, j, j - 1, j + 1);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  geo.setIndex(indices);
  return new T.Mesh(
    geo,
    new T.MeshBasicMaterial({
      color,
      transparent: true,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  );
}

function plume(count, smoke, size=210) {
  const geo = new T.BufferGeometry();
  const pos = new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position', pos);
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: smoke ? T.NormalBlending : T.AdditiveBlending,
    uniforms: { opacity: { value: 1 } },
    vertexShader: `
      varying float seed;
      void main(){
        seed=fract(float(gl_VertexID)*.618034);
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_PointSize=clamp((.42+seed)*${smoke ? '4600.' : size.toFixed(1)}/max(1.,-p.z),1.,${smoke ? '240.' : '15.'});
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      varying float seed;uniform float opacity;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        float r=length(p);
        ${
          smoke
            ? `
        float w=sin(p.x*12.+seed*17.)*cos(p.y*11.+seed*5.)*.09;
        gl_FragColor=vec4(mix(vec3(.08,.052,.11),vec3(.56,.44,.38),seed),opacity*.28*(1.-smoothstep(.12,1.,r+w)));
        `
            : `
        gl_FragColor=vec4(mix(vec3(.24,.48,.92),vec3(2.4,.95,.22),seed),opacity*(1.-smoothstep(.40,1.,r)));
        `
        }
      }`,
  });
  const points = new T.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = smoke ? 3 : 4;
  return { points, pos, mat };
}

// One static vertex buffer for each blend mode. Only the spine and clock
// change each frame, including when a slow frame skips over the cut.
function cinders(segments,smoke){
  const count=smoke?872:7300;
  const geometry=new T.BufferGeometry();
  const seeds=new Float32Array(count*3);
  // Independent streams prevent visible rows when every fourth particle
  // switches from the distant split to the close-up.
  let state=smoke?18277:9435;
  function random(){
    state=(Math.imul(state,1664525)+1013904223)>>>0;
    return state/4294967296;
  }
  for(let i=0;i<seeds.length;i++)seeds[i]=random();
  geometry.setAttribute('position',new T.BufferAttribute(seeds,3));
  const material=new T.ShaderMaterial({
    uniforms:{spine:{value:segments},age:{value:0}},
    transparent:true,depthWrite:false,
    blending:smoke?T.NormalBlending:T.AdditiveBlending,
    defines:{SMOKE:smoke?1:0},
    vertexShader:`
      uniform vec3 spine[37];
      uniform float age;
      varying vec3 tint;
      varying float alpha,flame,seed;
      void main(){
        int id=gl_VertexID;
        seed=position.x;
        float angle=position.y*6.2831853;
        float r=position.z;
        float t=age-.18-seed*1.4;
        float a=max(0.,t);
        float radius=2.6+a*3.3*(.12+1.5*r);
        vec3 p=spine[id%37]+vec3(radius*cos(angle)+a*a*.76,radius*sin(angle)+a*2.,(r-.5)*radius);
        float fade=step(0.,t)*(1.-smoothstep(2.,4.9,a));
        float size=180.;
        flame=0.;
        #if SMOKE
          tint=mix(vec3(.047,.035,.06),vec3(.37,.28,.23),seed);
          alpha=.47*fade;
          size=3700.;
          p.y+=a*1.8;
          if(id>=112){
            // Backlit, tumbling flakes stay dark against the hot particles.
            float life=fract(seed+age*(.22+.18*r));
            float drift=life*6.+seed*41.;
            p=spine[id%37]+vec3(4.*sin(drift)+life*10.,life*21.+sin(angle+age*3.),(r-.5)*14.);
            tint=mix(vec3(.026,.016,.023),vec3(.86,.79,.67),step(.7,seed));
            alpha=smoothstep(.15,1.5,age)*sin(life*3.14159);
            size=82.*(.35+abs(cos(5.*age+drift)));
            flame=-1.;
          }
        #else
          tint=mix(vec3(1.,.14,.012),vec3(2.2,1.3,.38),seed);
          alpha=fade;
          if(id%17==0){
            // Curl tongues of fire along the severed plates, then in the wake.
            float life=fract(seed+age*(.82+r*.67));
            p=spine[id%37]+vec3(5.*cos(angle),life*9.-2.,5.*sin(angle));
            fade=smoothstep(.1,.72,age)*(1.-smoothstep(3.3,5.,age));
            p.x+=life*1.6+.54*sin(age*6.+life*5.+angle);
            size=2400.*(1.-.62*life);
            tint=mix(vec3(1.6,.56,.048),vec3(.87,.045,.004),life);
            alpha=fade*(1.-life)*.69;
            flame=1.;
          }
        #endif
        vec4 view=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*view;
        gl_PointSize=clamp(size*(.64+r)/max(1.,-view.z),1.,SMOKE==1?130.:95.);
        if(alpha<.002)gl_Position=vec4(2.,2.,2.,1.);
      }`,
    fragmentShader:`
      varying vec3 tint;
      varying float alpha,flame,seed;
      void main(){
        vec2 uv=gl_PointCoord*2.-1.;
        if(flame>.5)uv.x=uv.x*(1.65-.62*uv.y)+.16*sin(uv.y*6.+seed*31.);
        #if SMOKE
          if(flame<0.){
            uv.x+=uv.y*(seed-.5);
            gl_FragColor=vec4(tint,alpha*(1.-smoothstep(.44,.92,abs(uv.x)+.62*abs(uv.y))));
            return;
          }
        #endif
        float f=1.-smoothstep(.04,1.,dot(uv,uv));
        gl_FragColor=vec4(tint,f*f*alpha);
      }`
  });
  const points=new T.Points(geometry,material);
  points.frustumCulled=false;points.renderOrder=smoke?3:4;
  return points;
}

export function wormCinema(scene, world, camera, character, chapter, thump) {
  const fx = new T.Group();
  const center = new V();
  const gate = new V(-124, 56, 170);
  const target = new V();
  fx.userData.noCull = true;
  fx.visible = false;
  scene.add(fx);

  const tear = new T.Mesh(
    new T.PlaneGeometry(),
    new T.ShaderMaterial({
      uniforms: { clock: { value: 0 }, weight: { value: 0 }, seed: { value: 0 } },
      vertexShader: 'varying vec2 coord; void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: breach,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
    })
  );
  tear.position.copy(gate);
  tear.rotation.z = -0.32;
  fx.add(tear);

  const entrySparks = plume(2400, false, 94);
  const entrySmoke = plume(260, true);
  fx.add(entrySparks.points, entrySmoke.points);

  // Flying concrete & glowing ember boulders launched outward when buildings shatter on entry!
  const entryBoulderGeo = new T.DodecahedronGeometry(.74);
  const entryBoulderMat = new T.MeshStandardMaterial({ roughness: 0.9, metalness: 0.05 });
  const entryBoulders = new T.InstancedMesh(entryBoulderGeo, entryBoulderMat, 220);
  entryBoulders.frustumCulled = false;
  entryBoulders.visible = false;
  fx.add(entryBoulders);
  const boulderData = [];
  const dummy = new T.Object3D();
  const tone = new T.Color();

  const interval=.36;
  const hitTimes=Array.from({length:11},(_,i)=>split-(10-i)*interval);
  const cuts = hitTimes.map((at,i) => {
    const angle=i===10?1.46:(i%2?-.82:.76);
    const group = new T.Group();
    group.rotation.z = angle;
    fx.add(group);
    group.add(crescent(i % 2 ? 0xff681c : 0x117fff, 0.13), crescent(0xffffff, 0.029));
    return group;
  });
  const freeze=stillPetals(fx,80,22,true);
  // Smouldering debris flanks the landing and the low edge of the sky shot.
  const coals=new T.BufferGeometry(),scatter=[];
  for(let i=0;i<440;i++)scatter.push((i*.75487766)%1,(i*.56984029)%1,Math.sin(i*136.4));
  coals.setAttribute('position',new T.Float32BufferAttribute(scatter,3));
  const fires=new T.Points(coals,new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{clock:{value:0},fade:{value:0}},
    vertexShader:`
      uniform float clock;
      varying float life;
      void main(){
        float s=gl_VertexID%2==0?1.:-1.;
        float r=position.y;
        life=fract(position.x+clock*(.7+.61*r));
        float x=position.z+.22*sin(7.*life+r*13.);
        bool sky=gl_VertexID>=220;
        vec3 p=sky?vec3(63.+r*3.,30.+life*(5.+3.*r),22.+s*(10.+4.*x)):
          vec3(84.+r*2.,.18+life*(1.+2.*r),22.+s*(3.2+1.9*x));
        vec4 view=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*view;
        gl_PointSize=clamp((sky?1170.:510.)*(1.-.56*life)/max(-view.z,1.),2.,100.);
      }`,
    fragmentShader:`
      uniform float fade;
      varying float life;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        p.x=p.x*(1.7-.58*p.y)+.16*sin(p.y*5.+life*6.);
        float f=1.-smoothstep(.04,1.,dot(p,p));
        gl_FragColor=vec4(1.4,.09+.52*(1.-life),.027,.32*f*f*(1.-life)*fade);
      }`
  }));
  fires.frustumCulled=false;fires.renderOrder=3;
  fx.add(fires);

  const segments = Array.from({ length: 37 }, () => new V());
  const remains=[cinders(segments,true),cinders(segments,false)];
  fx.add(...remains);
  const offsets = [0];
  for (let i = 1; i < 37; i++) offsets.push(offsets[i - 1] + 6.903 * (1 - i / 40) ** 0.51);
  const v = new V();
  const next = new V();
  const root = character.root;
  const slash = {
    age: 0,
    length: 1,
    contact: 0.59,
    aim: new V(),
    blade: true,
    both: true,
    side: 1,
    arm: { sweep: 1.5, lift: 0.85 },
  };

  const neck=(offsets[2]+offsets[3])*.5,tail=offsets.at(-1)-neck;
  function flightX(t){
    const u=T.MathUtils.clamp((t-.12)/(split-.12),0,1);
    return (tail+16)*(1-u*u*(3-2*u)*.45-u*.55);
  }
  function spine(x,t,out){
    const age=t-split,side=x<0?-1:1;
    const open=smooth(age,.04,.97),delay=.54*(1-x/tail);
    const drop=T.MathUtils.clamp((age-.12-delay)/1.82,0,1);
    const ground=2.05+3.65*(1-Math.max(0,x)/tail);
    const wave=3*Math.sin(.082*x+t*1.9)+side*open*4;
    const bounce=age-.12-delay-1.82;
    return out.set(center.x+x+side*open*7,
      T.MathUtils.lerp(center.y+wave,ground,drop*drop)+(bounce>0?2.4*Math.abs(Math.sin(8*bounce))*Math.exp(-4*bounce):0),
      center.z+5*Math.sin(.066*x)+side*open*4);
  }
  function actorAt(t,out){
    const x=flightX(t),age=t-split;
    spine(x,Math.min(t,split),out);
    const phase=(t-split)*Math.PI/interval;
    out.z+=7.6-4*x/tail+1.2*Math.sin(phase)**2;
    out.y+=2.8*Math.sin(phase)+4*smooth(t,split-.14,split+.19);
    if(age>0){
      out.y-=2.8*Math.sin(phase);
      out.y+=10*smooth(age,0,.75)-(center.y+5)*smooth(age,.8,6.05);
      out.x-=14*smooth(age,0,1.2);
      out.z+=16*smooth(age,0,3.5);
    }
    return out;
  }
  const ribbons=[-1,1].map(side=>{
    const geo=new T.BufferGeometry(),indices=[],colors=[];
    const pos=new T.BufferAttribute(new Float32Array(49*6),3).setUsage(T.DynamicDrawUsage);
    for(let i=0;i<=48;i++){
      const j=i*2,u=1-i/48;
      if(i)indices.push(j-2,j-1,j,j,j-1,j+1);
      colors.push(.8*u*u,2*u,3*u,.015*u,.08*u,.45*u);
    }
    geo.setAttribute('position',pos);
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.setIndex(indices);
    const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,transparent:true,
      side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,fog:false}));
    mesh.frustumCulled=false;
    fx.add(mesh);
    return {side,pos,mesh};
  });
  const wake=new V();
  function contrails(t){
    const power=smooth(t,.05,.58)*(1-smooth(t,5,6.5))+smooth(t,9.3,9.75);
    for(const {mesh,pos,side} of ribbons){
      mesh.visible=power>0;
      if(!mesh.visible)continue;
      mesh.material.opacity=.86*power;
      for(let i=0;i<=48;i++){
        const u=i/48,a=t-u*.48;
        actorAt(a,wake);
        const twist=2.8*smooth(a,2.3,3.16)+3.5*smooth(a,3.2,3.98)+3*smooth(a,4,4.74);
        const dx=side*Math.cos(twist),dy=side*Math.sin(twist);
        const w=.48+u*.66;
        for(let j=0;j<2;j++){
          const r=w+j*(1-u)*(.24+u*.84);
          pos.setXYZ(i*2+j,wake.x+r*dx,wake.y+1+r*dy,wake.z+.3+u*.85);
        }
      }
      pos.needsUpdate=true;
    }
  }

  // Hot splinters travel along the strike plane, then tumble under gravity.
  const shards=new T.InstancedMesh(new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false}),300);
  shards.frustumCulled=false;
  fx.add(shards);
  for(let i=0;i<300;i++)shards.setColorAt(i,tone.setHex([0x57dfff,0xffaa50,0xfff4c8,0x63a2ff][i%4]));
  const seam=new T.Group();
  fx.add(seam);
  for(let i=0;i<9;i++){
    const line=[];
    const dir=i%2?1:-1;
    for(let j=0;j<15;j++){
      const u=j/14;
      line.push(new V((i===0?0:dir*u*(3+i))+.24*Math.sin(j*15+i),
        i===0?u*15-7.5:Math.sin(i*12)*(1+u*5)+.38*Math.sin(j*7+i),8.75+.16*Math.sin(i+j)));
    }
    const tube=new T.TubeGeometry(new T.CatmullRomCurve3(line),32,i===0?.099:.038,5,false);
    seam.add(new T.Mesh(tube,new T.MeshBasicMaterial({color:i%2?0x6fdfff:0xffffff,
      transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false})));
  }
  // Local flash without changing the scene light count and shader variants.
  const flare=new T.Mesh(new T.PlaneGeometry(26,26),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{power:{value:0}},
    vertexShader:`varying vec2 p;void main(){p=uv*2.-1.;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;uniform float power;void main(){
      float r=dot(p,p);
      float arc=exp(-abs(p.y)*84.)*(1.-abs(p.x));
      gl_FragColor=vec4(.4,.79,1.,power*(arc+exp(-6.*r)*.55));}`
  }));
  fx.add(flare);
  function rupture(t){
    const a=t-split;
    seam.visible=a>-.36&&a<.56;
    if(seam.visible){
      seam.position.copy(center);
      seam.scale.set(.01+smooth(a,-.1,.21),smooth(a,-.36,.04),1);
      for(const bolt of seam.children)bolt.material.opacity=1-smooth(a,.16,.56);
    }
    const light=1.7*pulse(t,split,.48);
    flare.position.copy(center);flare.position.z+=8;
    flare.visible=light>0;
    flare.material.uniforms.power.value=(quiet.matches?.1:.54)*light;
    shards.visible=a>0&&a<3.7;
    if(!shards.visible)return;
    shards.material.opacity=1-smooth(a,1.1,3.7);
    const age=Math.max(0,a-.12);
    for(let i=0;i<300;i++){
      const seed=i*.75487766%1,theta=i*2.39996,speed=6+25*seed;
      const dx=Math.cos(theta),dy=Math.sin(theta);
      dummy.position.set(center.x+dx*speed*age,center.y+dy*(3+speed*age)-5*age*age,
        center.z+4+Math.sin(i*12)*age*11);
      dummy.rotation.set(age*3,age*Math.cos(i),theta);
      dummy.scale.set((.2+seed)*(.32+1.9*pulse(age,0,.65)),.033+.09*seed,.035);
      dummy.updateMatrix();shards.setMatrixAt(i,dummy.matrix);
    }
    shards.instanceMatrix.needsUpdate=true;
  }

  function shot(x, y, z, aim, fov, kick = 0) {
    camera.position.set(x, y, z);
    camera.lookAt(aim);
    camera.fov = fov;
    camera.updateProjectionMatrix();
    if (!quiet.matches && kick) {
      camera.rotateZ(kick * Math.sin(clock * 34));
      camera.rotateX(kick * 0.7 * Math.cos(clock * 42));
    }
  }

  let clock = 0;
  let entryPlan = [];
  let smashImpacts = [];
  let lastSmashShake = -1;

  function triggerBuildingSmash({entry,dir}, tNow) {
    if (!entry) return;
    const hitPos = entry.pos.clone();
    world.impacts?.destroyEntryBuilding?.(entry);
    smashImpacts.push({ pos: hitPos, at: tNow, dir });
    lastSmashShake = tNow;
    thump();

    sound('heavy',.68,null,.12);
    sound('debris',.45,null,.2,1.5);
    // Spawn 55 flying concrete/masonry debris chunks blasting radially out of the shattered house!
    for (let i = 0; i < 55; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 8 + Math.random() * 20;
      const sc = 0.45 + Math.random() * 1.45;
      boulderData.push({
        x: hitPos.x + (Math.random() - 0.5) * 6,
        y: hitPos.y + (Math.random() - 0.5) * 8,
        z: hitPos.z + (Math.random() - 0.5) * 6,
        vx: Math.cos(a) * spd+dir.x*11,
        vy: 6 + Math.random() * 18,
        vz: Math.sin(a) * spd+dir.z*11,
        rot: Math.random() * 6,
        spin: 3 + Math.random() * 6,
        sc,
        at: tNow,
        color: [0x9c725a, 0x62504c, 0xdec8aa, 0xff7b28][i % 4],
      });
    }
  }

  let descent,routeLength=0;
  const belly=4;
  function enterPath(distance,out){
    return descent.getPointAt(T.MathUtils.clamp(distance/routeLength,0,1),out);
  }

  let injury=0;
  function begin(fall,hunt,damage=0){
    injury=T.MathUtils.clamp(damage,0,1);
    stopRoar();
    clock=0;lastSmashShake=-1;smashImpacts=[];entryPlan=[];
    root.rotation.x=root.rotation.z=0;
    boulderData.length=0;entryBoulders.count=0;
    fx.visible=true;
    center.copy(fall);center.y=Math.max(64,center.y+16);
    for(const obj of fx.children)obj.visible=false;
    root.visible=true;
    if(!hunt){
      // Keep the full crash corridor inside the city and away from sanctuaries.
      center.x=T.MathUtils.clamp(center.x-70,-180,40);
      center.z=T.MathUtils.clamp(center.z,95,410);
      center.y=Math.min(78,center.y);
      // Put a surviving roof under the middle of the falling body.
      const mid=offsets[16]-neck;
      const landing=spine(mid,7,new V());
      const [roof]=world.impacts.entranceTargets([landing],1);
      if(roof && roof.dist<55){
        center.x+=roof.pos.x-landing.x;
        center.z+=roof.pos.z-landing.z;
      }
      return;
    }

    // Fly through the real roof coordinates, then drop the fourth plate
    // onto each building as the head clears it.
    const anchors=[[-72,170],[-24,198],[24,166],[72,196]];
    const buildings=world.impacts.entranceTargets(anchors.map(([x,z])=>new V(x,0,z)),4);
    const knots=[gate,new V(-102,50,178)];
    buildings.sort((a,b)=>a.pos.x-b.pos.x);
    for(const entry of buildings){
      const roof=entry.c.maxY;
      entry.pos.y=roof;
      // Arch between impacts. The bends alternate sides of the avenue,
      // and every vertebra runs along the same arc-length parameterisation.
      const from=knots.at(-1),to=new V(entry.pos.x,roof+12,entry.pos.z);
      const dx=to.x-from.x,dz=to.z-from.z,len=Math.hypot(dx,dz);
      if(len>32){
        const arc=from.clone().lerp(to,.48);
        const side=(entryPlan.length%2?1:-1)*Math.min(10,len*.16);
        arc.x-=side*dz/len;arc.z+=side*dx/len;
        arc.y+=Math.min(11,len*.17);
        knots.push(arc);
      }
      const knot=knots.length;
      knots.push(to);
      entryPlan.push({entry,knot,done:false,dir:new V(dx,0,dz).normalize()});
    }
    knots.push(new V(103,39,204),new V(82,34,243));
    descent=new T.CatmullRomCurve3(knots);
    descent.arcLengthDivisions=(knots.length-1)*96;
    const lengths=descent.getLengths();
    routeLength=descent.getLength();
    for(const item of entryPlan)item.distance=lengths[item.knot*96];
  }

  function end() {
    // Skipping the shot must leave the same ruined street.
    for(const item of entryPlan){
      if(!item.done)world.impacts.destroyEntryBuilding(item.entry);
    }
    entryPlan=[];
    stopRoar();
    freeze.hide();
    fx.visible = false;
    root.visible = true;
    root.rotation.set(0, -Math.PI / 2, 0);
    root.position.set(80, 0.22, 22);
    chapter.returnKeeper(0, 0, 0);
  }

  function cue(at, key, gain, limit = 0) {
    if (clock < at && time >= at) sound(key, gain, null, 0, limit);
  }

  let time = 0;
  function enter(t) {
    time = t;
    cue(0.18, 'deep', 0.78, 1.8);
    cue(1.38, 'worm', 1.65);

    // Brief deceleration at contact, then accelerate out of the strike.
    const raw=routeLength*((t-1.32)/9.38);
    let travel=raw;
    for(const item of entryPlan){
      const delta=raw-offsets[belly]-item.distance;
      travel-=.72*delta*Math.exp(-delta*delta/38);
    }
    const bellyDistance=travel-offsets[belly];

    const u = smooth(t, 0, 1.55);
    const stretch = u * (1 - smooth(t, 7.6, 8.6));
    tear.visible = t < 8.6;
    tear.scale.set(62 * stretch, 90 * Math.sqrt(stretch), 1);
    tear.material.uniforms.weight.value = stretch;
    tear.material.uniforms.clock.value = t;

    if (t >= 1.32 && t < 10.7) {
      world.wormShot(t, { entering:true, gape: 0.35 + 0.65 * pulse(t, 1.38, 4.4), charge: 0.55 }, (part, i) => {
        const d = travel - offsets[i];
        part.visible = d >= -2;
        enterPath(d,part.position);
        // The wave of compression travels down the torso, centered on
        // a real roof. Its center descends below the top at impact.
        const weight=1-smooth(Math.abs(i-belly),0,4.5);
        let plunge=0;
        for(const item of entryPlan){
          const offset=d-item.distance;
          plunge=Math.max(plunge,1-smooth(Math.abs(offset),0,offset<0?21:30));
        }
        const wave=t*3.9-i*.52;
        const swing=smooth(d,0,24)*(1-smooth(d,routeLength-34,routeLength))*(1-plunge);
        const tangent=enterPath(d+1.5,next).sub(part.position).normalize();
        const sway=(2.8+.06*i)*swing*Math.sin(wave);
        part.position.x-=tangent.z*sway;
        part.position.z+=tangent.x*sway;
        part.position.y+=2.1*swing*Math.sin(wave*.82)-10*weight*plunge;
        if(!i){
          tangent.y+=.13*swing*Math.cos(.82*wave);
          tangent.z+=.24*swing*Math.cos(wave);
          tangent.add(part.position);
        }
        part.lookAt(i?segments[i-1]:tangent);
        segments[i].copy(part.position);
        part.rotateZ(.41*swing*Math.sin(wave-.8)+.34*weight*plunge*Math.sin(.064*d));
        if (!i) target.copy(part.position);
      });
    } else if (t >= 10.7) {
      target.copy(world.worm(t - 10.7));
    } else {
      target.copy(gate);
    }

    // Leading plates can make contact before the belly reaches the roof.
    for(const item of entryPlan){
      if(!item.done && (item.entry.t.hp<=0 || bellyDistance>=item.distance)){
        item.done=true;
        triggerBuildingSmash(item,t);
      }
    }

    // Update instanced concrete/ember rubble boulders blasting out from destroyed houses!
    entryBoulders.visible = boulderData.length > 0;
    let bCount = 0;
    for (const b of boulderData) {
      const age = Math.max(0, t - b.at);
      if (age > 6.5) continue;
      const floor=b.sc*.32;
      const landing=(b.vy+Math.sqrt(b.vy*b.vy+39.2*Math.max(0,b.y-floor)))/19.6;
      const air=Math.min(age,landing),after=age-air;
      const slide=air+.24*(1-Math.exp(-after*2.4));
      const bounce=Math.max(0,after*(4.2-9.8*after));
      const py=after>0?floor+bounce:Math.max(floor,b.y+b.vy*air-9.8*air*air);
      dummy.position.set(b.x+b.vx*slide,py,b.z+b.vz*slide);
      dummy.rotation.set(b.rot+slide*b.spin,b.rot+slide*2.4,b.rot*.5);
      const size=b.sc*Math.min(1,(6.5-age)*.6);
      dummy.scale.set(size,size*(.22+.4*Math.abs(Math.sin(b.rot))),size*.78);
      dummy.updateMatrix();
      entryBoulders.setMatrixAt(bCount, dummy.matrix);
      entryBoulders.setColorAt(bCount, tone.setHex(b.color));
      bCount++;
    }
    entryBoulders.count = bCount;
    if (bCount > 0) {
      entryBoulders.instanceMatrix.needsUpdate = true;
      if (entryBoulders.instanceColor) entryBoulders.instanceColor.needsUpdate = true;
    }

    // Super particle simulation: glowing sparks/embers + towering dark dust/ash smoke walls!
    const hasHits = smashImpacts.length > 0;
    entrySparks.points.visible = hasHits;
    entrySmoke.points.visible = hasHits;
    if (hasHits) {
      entrySparks.mat.uniforms.opacity.value = 0.76;
      entrySmoke.mat.uniforms.opacity.value = 0.82;
      for (let j = 0; j < entrySparks.pos.count; j++) {
        const hit = smashImpacts[j % 4];
        if(!hit){entrySparks.pos.setXYZ(j,0,-500,0);continue;}
        const a = t - hit.at;
        if (a < 0 || a > 3.6) {
          entrySparks.pos.setXYZ(j, 0, -500, 0);
          continue;
        }
        const ang = j * 2.39996 + Math.sin(j*43)*.5;
        const speed = 5 + ((j * 0.75487766) % 1) * 24;
        const rise = 4 + ((j * 0.371) % 1) * 19;
        entrySparks.pos.setXYZ(
          j,
          hit.pos.x + (Math.cos(ang) * speed + hit.dir.x*9) * a,
          Math.max(0.2, hit.pos.y + rise * a - 6.8 * a * a),
          hit.pos.z + (Math.sin(ang) * speed + hit.dir.z*9) * a
        );
      }
      entrySparks.pos.needsUpdate = true;

      for (let j = 0; j < entrySmoke.pos.count; j++) {
        const hit = smashImpacts[j % 4];
        if(!hit){entrySmoke.pos.setXYZ(j,0,-500,0);continue;}
        const a = t - hit.at;
        if (a < 0 || a > 7.5) {
          entrySmoke.pos.setXYZ(j, 0, -500, 0);
          continue;
        }
        const ang = j * 2.39996;
        const front=j%3===0;
        const rad=front?3+24*(1-Math.exp(-a*1.5)):2+a*(1.6+((j*.41)%1)*2.5);
        entrySmoke.pos.setXYZ(
          j,
          hit.pos.x + Math.cos(ang) * rad,
          front?1.2+Math.sin(j)*.8:Math.max(1.2, hit.pos.y * 0.4 + a * (2.2 + ((j * 0.29) % 1) * 3.8)),
          hit.pos.z + Math.sin(ang) * rad
        );
      }
      entrySmoke.pos.needsUpdate = true;
    }

    // One continuous dolly from the rift to the last roof. Use a broad
    // baseline for the lens, letting the snake weave through the frame.
    if(t<11.7){
      const age=lastSmashShake<0?10:t-lastSmashShake;
      const shock=pulse(age,0,.56)**2;
      const rush=smooth(t,.2,2.65),follow=smooth(t,1.65,3.3),release=smooth(t,9.25,10.7);
      const progress=T.MathUtils.clamp(bellyDistance/routeLength,0,1);
      const body=t<10.7?segments[belly]:target;
      const lead=enterPath(bellyDistance+13,next);
      v.copy(target).lerp(body,.82*follow*(1-release));
      v.lerp(lead,.23*follow*(1-release));
      v.y-=3*follow*(1-release);
      const x=T.MathUtils.lerp(gate.x+64-11*rush,gate.x+30+progress*143,follow);
      const y=37+13*rush+12*Math.sin(Math.PI*progress);
      const z=T.MathUtils.lerp(gate.z+29,244+8*Math.sin(progress*5),follow);
      const recoil=quiet.matches?0:shock;
      shot(T.MathUtils.lerp(x,target.x-55,release),
        T.MathUtils.lerp(y,target.y+31,release)+recoil*.75,
        T.MathUtils.lerp(z,target.z+74,release)+recoil*1.6,
        v,55+9*rush+1.8*recoil,.014*pulse(t,1.4,1.35)+.028*recoil);
      if(!quiet.matches)camera.rotateZ(.037*follow*Math.sin(progress*7));
    }else{
      shot(77,1.53,24,new V(80,1.48,22),38);
    }
    clock = t;
  }

  const spray=new T.InstancedMesh(new T.SphereGeometry(1,6,4),
    new T.MeshBasicMaterial({fog:false}),hitTimes.length*48);
  spray.frustumCulled=false;
  fx.add(spray);
  function shatter(t) {
    const age=t-split,ash=smooth(t,7.24,10.16);
    world.wormShot(t,{crashing:t>5.6&&t<7.2,gape:.4+.6*pulse(t,split,2),charge:pulse(t,split,1)},(part,i)=>{
      const x=offsets[i]-neck;
      spine(x,t,part.position);
      segments[i].copy(part.position);
      part.visible=ash<1;
      part.lookAt(spine(x-.25,t,next));
      part.rotateZ(.26*Math.sin(t+i*.4)+smooth(age,0,1.8)*(x<0?1.55:-1));
    },ash);
    let count=0;
    cuts.forEach((group,i)=>{
      const at=hitTimes[i],a=t-at,last=i===10,life=last?.86:.39;
      group.visible=a>=0&&a<life;
      if(a<0||a>=1.2)return;
      const x=flightX(at);
      spine(x,at,v);
      v.z+=6.8-4*x/tail;
      if(group.visible){
        const u=a/life,len=(last?30:12)*(.35+.85*smooth(u,0,.33));
        const bend=len*(1-u*.79)*.24;
        group.position.copy(v);
        group.position.y-=Math.cos(group.rotation.z)*bend;
        group.position.x+=Math.sin(group.rotation.z)*bend;
        group.scale.set(len,len*(1-u*.79),1);
        group.children.forEach((m,j)=>m.material.opacity=(j?1:.65)*(1-u*u));
      }
      // Each jet keeps its launch point while the hero moves on.
      for(let j=0;j<48;j++){
        const angle=j*2.4+i,speed=(last?21:12)*(.35+.65*(j%13)/12);
        const dx=speed*Math.cos(angle),dy=5+speed*Math.sin(angle);
        const r=(last?.34:.21)*(.5+j%5*.18)*(1-a/1.2);
        dummy.position.set(v.x+a*dx,v.y+a*(dy-15*a),v.z+a*(3+j%7));
        dummy.rotation.set(0,0,Math.atan2(dy-30*a,dx));
        dummy.scale.set(r*(2.8-a),r,r);
        dummy.updateMatrix();
        spray.setMatrixAt(count,dummy.matrix);
        spray.setColorAt(count++,tone.setHex([0x1b9923,0x9aff28,0x57e90d][j%3]));
      }
    });
    spray.count=count;
    spray.visible=count>0;
    if(count)spray.instanceMatrix.needsUpdate=spray.instanceColor.needsUpdate=true;
    for(const layer of remains){
      layer.visible=t>=6.28;
      layer.material.uniforms.age.value=t-6.28;
    }
  }

  function finish(t,dt,elapsed){
    time=t;
    cue(.1,'worm',1.25,2.5);
    cue(.22,'takeoff',.54,1);
    hitTimes.forEach((at,i)=>cue(at-.06,i%3?'slash':'heavy',i===10?.87:.42));
    cue(split+.14,'blast',.68,2);
    cue(6.26,'debris',.62,3);
    cue(6.54,'rumble',.58,2.6);
    cue(10.47,'deep',.59,1);
    cue(11.64,'emp',.48,1.3);
    if(clock<6.38&&t>=6.38)thump();
    if(t<10.4){
      shatter(t);
      actorAt(t,root.position);
      root.visible=true;
      root.rotation.set(.24*Math.sin(3*t)-1.18*smooth(t,9.4,10.3),-Math.PI*.72,
        Math.sin((t-split)*Math.PI/interval)*.65*(1-smooth(t,split,5)));
      contrails(t);
      rupture(t);
      const k=T.MathUtils.clamp(Math.round((t-hitTimes[0])/interval),0,10);
      slash.age=.59+(t-hitTimes[k])*(k===10?1.5:2.7);
      slash.both=k===10;
      slash.side=k%2?-1:1;
      slash.arm.sweep=slash.side*1.6;
      slash.arm.lift=.84*slash.side;
      spine(flightX(t),t,slash.aim);
      character.update(dt,elapsed,{isGrounded:false,isMoving:false,isSprinting:false,
        isRocketFlying:t<.4||t>5,blades:t>=.4&&t<=5,weaponMode:'blade',
        combatPose:t>.57&&t<4.7?slash:null});
      const pull=smooth(t,4.15,6.43),orbit=smooth(t,6.43,10.4);
      spine(flightX(t),Math.min(t,split),target);
      target.lerp(v.set(center.x+tail*.44,6,center.z),pull);
      const distance=Math.max(1,1.55/camera.aspect);
      shot(target.x+12-24*pull+24*orbit,target.y+(12+50*pull+9*orbit)*distance,
        target.z+(36+64*pull-6*orbit)*distance,target,54+10*pull,
        .018*pulse(t,split,.32)+.031*pulse(t,6.48,.84));
    } else {
      if (clock < 10.4) {
        world.worm(-1);
        for(const child of fx.children)child.visible=false;

        entrySparks.points.visible = entrySmoke.points.visible = false;
        root.visible = true;
      }
      root.position.set(80, 0.22, 22);
      root.rotation.set(0, -Math.PI / 2, 0);
      freeze.update(t-11.74);
      fires.visible=true;
      const slow=T.MathUtils.clamp((t-11.48)/.26,0,1);
      fires.material.uniforms.clock.value=Math.min(t,11.48)+.26*(slow-slow**3+.5*slow**4);
      fires.material.uniforms.fade.value=1-smooth(t,33,34);
      const amount = smooth(t, 13.7, 15.85) * (1 - smooth(t, 32.35, 34));
      const zoom = smooth(t, 16, 18.6) * (1 - smooth(t, 20.3, 21.4));
      chapter.returnKeeper(t - 13.7, amount, zoom);
      character.update(dt, elapsed, {
        isGrounded: true,
        isMoving: false,
        isSprinting: false,
        cinematicBlend: smooth(t, 10.4, 11.36),
        acting:{time:t,tired:(.6+.4*injury)*(1-.66*smooth(t,14,31)),
          hurt:Math.sqrt(injury)*smooth(t,11.35,11.98)*(1-smooth(t,13.4,14.6))
            +injury*smooth(t,21,21.85)*(1-smooth(t,23.3,24.6)),
          alarm:smooth(t,17,20)*(1-smooth(t,21.5,23.4)),
          relief:smooth(t,23,25)*(1-smooth(t,26,29)),resolve:smooth(t,31.3,33.5)},
        cinematicPose: t < 11.36 ? 'superhero_land' : t >= 12 && t < 14.7 ? 'speak' : 'watch',
        lookUp: smooth(t, 12, 15),
      });
      if(t>=10.98 && t<14.45){
        freeze.frame(camera,t-11.74,quiet.matches);
      }else if (t < 14.45 || (t >= 21.2 && t < 25.55) || t > 32.4) {
        shot(77.4, 1.4 + 0.27 * Math.sin(t), 22 + 1.55 * Math.cos(t * 0.66), new V(80, 1.36, 22), 43, 0.024 * pulse(t, 11.64, 0.48));
      } else {
        const angle = 0.78 + 0.34 * zoom;
        shot(80, 28, 22, new V(-20, 28 + 100 * Math.tan(angle), 22), 70 - 25 * zoom + Math.max(0, 1 - camera.aspect) * 38, 0.013 * pulse(t, 15.2, 0.83));
      }
    }
    clock = t;
  }

  return { begin, enter, finish, end };
}
