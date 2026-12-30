import * as T from 'three';

const V=T.Vector3,pi=Math.PI,tau=pi*2;
const keys=['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','KeyR'];
const ease=T.MathUtils.smoothstep;
export function teaDream(index,{vehicles=[],composer,camera,character,chime,caption,lens}){
  const pink=index===1,scene=new T.Scene(),hero=character.root;
  const pass=composer.passes[0],city=pass.scene,home=hero.parent;
  const quiet=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sky=pink?0x471c69:0x142139;
  scene.background=new T.Color(sky);scene.fog=new T.FogExp2(sky,.021);
  scene.environment=city.environment;
  const sun=new T.DirectionalLight(pink?0xffd0ef:0xffdf9c,2.5);
  sun.position.set(-10,18,7);
  scene.add(sun,new T.HemisphereLight(0xffefd3,pink?0xff71b8:0x759bd7,1.8));
  const metal=(color,roughness=.42)=>new T.MeshStandardMaterial({color,roughness,metalness:.24});
  const glow=color=>new T.MeshBasicMaterial({color});
  const dark=metal(pink?0x892260:0x18263c),gold=metal(0xf0af48),ivory=metal(0xffebc3);
  const trim=glow(pink?0xff9acb:0xffca55),mint=glow(0x70fff4),hazard=glow(0xff5038);
  const group=(parent,x=0,y=0,z=0)=>{
    const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g;
  };
  const add=(parent,geo,m,x=0,y=0,z=0)=>{
    const obj=new T.Mesh(geo,m);obj.position.set(x,y,z);parent.add(obj);return obj;
  };
  const box=new T.BoxGeometry();
  function bar(g,m,x,y,z,w,h,d){
    const b=add(g,box,m,x,y,z);b.scale.set(w,h,d);return b;
  }
  function ring(g,m,r,y,width=.05){
    const o=add(g,new T.TorusGeometry(r,width,8,64),m,0,y);
    o.rotation.x=pi/2;return o;
  }
  const floaters=[],traffic=[],laneLights=[],recoveries=[];
  const length=pink?96:36,half=pink?3.3:.66;
  function dial(g,r){
    add(g,new T.CylinderGeometry(r,r*.93,.44,56),dark,0,-.23);
    ring(g,gold,r-.14,-.03,.11);ring(g,trim,r*.69,.015,.018);
    for(let j=0;j<12;j++){
      const a=j*tau/12;
      bar(g,ivory,r*.82*Math.sin(a),.006,r*.82*Math.cos(a),.078,.025,r*.17).rotation.y=a;
    }
  }
  // The two rails and the footing check use the same fixed half-width.
  const finish=group(scene,0,0,-length);
  const shadow=add(scene,new T.CircleGeometry(.37,28),new T.MeshBasicMaterial({color:0x090921,opacity:.5,transparent:true,depthWrite:false}));
  shadow.rotation.x=-pi/2;
  const start=group(scene);
  if(!pink){
    dial(start,1.52);dial(finish,2.2);
    ring(finish,mint,1.58,.05);
    add(finish,new T.TorusGeometry(1.47,.087,10,64),mint,0,1.48);
    bar(scene,dark,0,-.135,-length/2,half*2,.26,length);
    for(const side of [-1,1])bar(scene,gold,side*(half-.036),.006,-length/2,.072,.018,length);
    bar(scene,ivory,0,.01,-length/2,.126,.02,length);
    for(let i=2;i<length-2;i++)bar(scene,trim,0,.022,-i,i%4?.22:.56,.012,.043);
  }else{
    const asphalt=metal(0x302d49,.8),concrete=metal(0x80788c);
    bar(scene,asphalt,0,-.23,-length/2,86,.44,length+16);
    const curbs=[0,length];
    const lanes=Array.from({length:length/4-1},(_,i)=>4*(i+1));
    // Place recovery stripes between lanes, clear of both vehicle hitboxes.
    for(let d=14;d<length-2;d+=12){
      recoveries.push(d);
      for(const dz of [-.16,.16])bar(scene,mint,0,.021,-d+dz,6.8,.01,.075);
      for(const side of [-1,1])bar(scene,gold,side*3.37,.04,-d,.13,.05,.55);
    }

    for(const d of curbs){
      bar(scene,concrete,0,-.015,-d,78,.06,3.3);
      for(const sign of [-1,1]){
        bar(scene,mint,0,.025,-d+1.58*sign,9,.025,.09);
        const x=4.3*sign;
        bar(scene,dark,x,1.72,-d,.13,3.46,.13);
        bar(scene,trim,x,3.4,-d,.81,.14,.28);
        // Bollards and crash rails stop short of the pedestrian opening.
        for(const laneSide of [-1,1]){
          bar(scene,gold,sign*14,.56,-d+laneSide*1.16,19,.16,.12);
          for(let k=0;k<5;k++)bar(scene,dark,sign*(4.6+k*4.5),.31,-d+laneSide*1.16,.13,.62,.13);
        }
        for(let k=0;k<6;k++)bar(scene,trim,sign*(3.7+k*.12),.041,-d,.05,.03,1.45);
        if(d<length){
          const light=add(scene,new T.SphereGeometry(.18,10,8),mint,x,2.84,-d+.22);
          laneLights.push({light,d,sign});
        }
        bar(scene,ivory,x,3.32,-d,.72,.04,.2);
        for(const k of [-1,1])bar(scene,mint,x*.67+k*.21,.032,-d,.12,.025,.64).rotation.y=-k*.76;
      }
    }
    // From curb to curb there are only lane dividers, no safe islands.
    for(let d=2;d<length-2;d+=1.1)bar(scene,ivory,0,.009,-d,6.6,.012,.42);
    const cars=vehicles.filter(v=>v.typeCode==='car');
    const shade=new T.MeshBasicMaterial({color:0x110d21,transparent:true,opacity:.65});
    const red=glow(0xff353c),lamp=glow(0xfff4b2);
    // Feathered light on asphalt follows the headlights, without one light per car.
    const pool=new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec2 v;void main(){
        float width=.13+.37*(1.-v.y);
        float glow=1.-smoothstep(0.,width,abs(v.x-.5));
        gl_FragColor=vec4(1.,.78,.48,glow*v.y*v.y*.36);
      }`
    });
    const poolGeo=new T.PlaneGeometry(2.1,4.6);
    for(const [lane,d] of lanes.entries()){
      const sign=lane%2?-1:1;
      const signal=add(scene,new T.SphereGeometry(.125,10,8),mint,-sign*3.59,.08,-d);
      if(lane)for(let k=-10;k<=10;k++)bar(scene,ivory,k*3.6,.004,-d+2,1.76,.014,.07);
      for(const side of [-1,1]){
        const x=side*3.38;
        bar(scene,gold,x,.016,-d,.055,.02,3.85);
        if(side===-sign)for(const k of [-1,1]){
          bar(scene,trim,x+.19*sign,.026,-d+k*.18,.59,.02,.088).rotation.y=k*sign*.65;
        }
      }
      for(let j=0;j<3;j++){
        const source=cars[(lane*3+j)%cars.length];
        const car=group(scene,0,0,-d),wheels=[];
        const l=source?.length??2.09,w=source?.width??.93;
        const model=source?.group.clone();
        if(model){
          model.position.set(0,.03,0);model.rotation.set(0,0,0);model.visible=true;
          model.traverse(n=>{if(n.userData.rolling)wheels.push(n)});
          car.add(model);
        }else{
          bar(car,gold,0,.63,0,2*w,.84,2*l);
          bar(car,dark,0,1.22,-.12,1.68,.65,2.31);
        }
        car.rotation.y=sign*pi/2;
        bar(car,shade,0,.035,0,2*w,.01,2*l);
        for(const s of [-1,1]){
          const patch=add(car,poolGeo,pool,s*w*.69,.042,l+2.3);
          patch.rotation.x=-pi/2;
          bar(car,lamp,s*w*.69,.65,l+.012,.35,.115,.04);
          bar(car,red,s*w*.67,.72,-l-.012,.36,.14,.04);
        }
        traffic.push({car,model,wheels,l,w,sign,d,signal});
      }
    }
    // Reuse geometry for the lantern-lit shopfronts on both sides of the road.
    for(const d of curbs)for(const sign of [-1,1]){
      const z=d?-length-5:6,x=sign*12,h=7;
      bar(scene,dark,x,h/2,z,4.4,h,1.8);
      bar(scene,gold,x,h,z,5,.18,2.14);
      for(let row=0;row<3;row++)for(let col=-2;col<=2;col++){
        bar(scene,(col+row)%3===0?mint:trim,x+col*.81,h-1.1-row*1.52,z+.92,.52,.9,.06);
      }
    }
    // Batch the fixed street markings by material, leaving cars and signals independent.
    for(const m of [dark,ivory,trim,concrete,gold,mint]){
      const parts=scene.children.filter(n=>n.geometry===box&&n.material===m);
      if(parts.length<2)continue;
      const batch=new T.InstancedMesh(box,m,parts.length);
      parts.forEach((o,i)=>{o.updateMatrix();batch.setMatrixAt(i,o.matrix);scene.remove(o)});
      scene.add(batch);
    }
    ring(finish,mint,1.47,.043);
    add(finish,new T.TorusGeometry(1.65,.11,10,56),mint,0,1.67);
  }
  // Impossible skyline: reverse-running clock towers or suspended porcelain spilling ribbons of milk.
  for(let i=0;i<(pink?22:12);i++){
    const g=group(scene,(i%2?1:-1)*(18+4*Math.sin(i*3)),(pink?12:3)+7*Math.sin(i*2),3-5*i);
    const size=2+i%4;
    if(pink){
      add(g,new T.CylinderGeometry(size,size*.58,size*1.2,40),i%3?ivory:dark);
      ring(g,gold,size,size*.6,.09);
      add(g,new T.TorusGeometry(size*.51,.22,10,36),gold,size*.95);
      g.rotation.z=(i%2?1:-1)*1.08;
      const stream=new T.CatmullRomCurve3([new V(0,.62*size,0),new V(0,1.5*size,0),new V(-10*Math.sign(g.rotation.z),2*size,2),new V(-30*Math.sign(g.rotation.z),-5,0)]);
      add(g,new T.TubeGeometry(stream,32,.27,8),mint);
      floaters.push(g);
    }else{
      bar(g,dark,0,-15,0,size*1.5,30,size);
      const face=group(g,0,0,size*.55);face.rotation.x=pi/2;
      face.rotation.z=i*.14;dial(face,size);
      const arm=group(face);bar(arm,trim,0,.12,-size*.42,.14,.14,size*.84);
      floaters.push(arm);
    }
  }
  const lights=new T.BufferGeometry(),dust=[];
  for(let i=0;i<1400;i++)dust.push(Math.random()*74-37,Math.random()*48-19,10-Math.random()*(length+44));
  lights.setAttribute('position',new T.Float32BufferAttribute(dust,3));
  const stars=new T.Points(lights,new T.PointsMaterial({color:pink?0xffb4f1:0xffdd94,size:.095}));
  scene.add(stars);
  const moon=add(scene,new T.SphereGeometry(9,48,32),glow(pink?0xffacd6:0xffbe58),0,10,-length-26);
  moon.material.fog=false;
  const held=new Set(),p=new V(),look=new V();
  let time=0,forward=0,side=0,vy=0,fall=0,dir=1,checkpoint=0,won=0;
  // Each lane is a ring in travel order. New drivers enter off camera.
  const loop=108;
  function driver(v){
    v.cruise=Math.random()<.12?20+Math.random()*4:10+Math.random()*7;
    v.target=v.cruise;
    v.change=.45+Math.random()*1.6;
  }
  function shuffleTraffic(){
    for(let i=0;i<traffic.length;i+=3){
      const phase=Math.random()*loop;
      for(let j=0;j<3;j++){
        const v=traffic[i+j];
        v.ahead=traffic[i+(j+1)%3];
        v.pos=(phase+j*36+Math.random()*16)%loop;
        driver(v);
        v.speed=v.cruise;
        v.warn=false;
      }
    }
  }
  function advanceTraffic(dt){
    // Plan all moves before applying them so following distances use one frame.
    for(const v of traffic){
      v.change-=dt;
      if(v.change<=0){
        v.target=Math.min(25,v.cruise*(.85+Math.random()*.35));
        v.change=.55+Math.random()*1.8;
      }
      const gap=(v.ahead.pos-v.pos+loop)%loop;
      const pace=Math.min(v.target,v.ahead.speed+(gap-16)*1.5);
      const speed=v.speed+Math.max(-16*dt,Math.min(8*dt,pace-v.speed));
      v.next=Math.max(0,Math.min(gap-10,dt*speed));
    }
    for(const v of traffic){
      if(dt>0)v.speed=v.next/dt;
      v.pos+=v.next;
      if(v.pos>=loop){v.pos-=loop;driver(v)}
    }
  }
  let reached=0,noticeUntil=0,readyAt=0;
  const reset=()=>{
    if(pink&&time>0)readyAt=time+1.1;
    shuffleTraffic();
    p.set(0,0,-checkpoint);hero.rotation.set(0,pi,0);
    forward=side=vy=fall=0;shadow.visible=true;
  };
  scene.add(hero);hero.visible=true;pass.scene=scene;reset();hero.position.copy(p);
  function key(code,down){
    if(!keys.includes(code))return false;
    if(!down){held.delete(code);return true}
    if(held.has(code))return true;
    held.add(code);
    if(won||fall)return true;
    if(code==='KeyR')reset();

    return true;
  }
  function stumble(sign){
    fall=.001;dir=sign;vy=0;forward=0;side=0;
    chime(0);
  }
  function frame(dt,elapsed){
    time+=dt;
    // Preview is once per tasting, never restarted by a checkpoint or retry.
    const haze=ease(time,2,2.38),sway=haze*(quiet?.32:1);
    lens.enabled=time>2;
    lens.uniforms.strip.value=sway*(pink?.63:1.23);
    lens.uniforms.traffic.value=pink?sway:0;
    lens.uniforms.amount.value=sway*(pink?.98:.75);
    lens.uniforms.clock.value=time;
    lens.uniforms.pink.value=+pink;
    stars.position.y=Math.sin(time*.53)*1.6;
    floaters.forEach((o,i)=>{
      if(pink)o.rotation.y=.24*Math.sin(time*.72+i);
      else o.rotation.y=time*(.54+i*.072);
    });
    // Warp only the apparent distance beyond the crosswalk. Within the
    // contact zone the rendered body has its true location and dimensions.
    advanceTraffic(dt);
    for(const v of traffic)v.signal.material=mint;
    for(const v of traffic){
      const x=v.sign*(v.pos-loop/2);
      const distance=Math.abs(x-p.x);
      const warp=sway*ease(distance,4,11);
      const approach=(x-p.x)*v.sign<0;
      const apparent=x+Math.sign(x-p.x)*warp*(1.7+1.05*Math.sin(time*3+v.d));
      v.car.position.x=apparent;
      v.car.scale.setScalar(1-warp*.23);
      v.car.visible=Math.abs(apparent-p.x)<24&&v.d+p.z>-6&&v.d+p.z<23;
      if((approach&&distance<v.speed*1.15+v.l)||distance<v.l+.4)v.signal.material=hazard;
      for(const wheel of v.wheels)wheel.rotation.x+=v.speed*dt*2.8;
      const urgent=approach&&distance<v.speed*.74+v.l&&Math.abs(-p.z-v.d)<2.28;
      if(urgent&&!v.warn&&!fall&&!won)chime(1);
      v.warn=urgent;
    }
    const green=pink&&traffic[0].signal.material===mint;
    for(const {light} of laneLights)light.material=green?mint:hazard;
    const down=(a,b)=>+(held.has(a)||held.has(b));
    if(time>2.000001&&time>=readyAt&&!fall&&!won){
      const walk=down('KeyW','ArrowUp')-down('KeyS','ArrowDown');
      const balance=down('KeyD','ArrowRight')-down('KeyA','ArrowLeft');
      const drift=haze*Math.abs(walk)*(pink?.54:1.06)*(Math.sin(1.52*time+.6)+.32*Math.sin(3.8*time));
      side=T.MathUtils.damp(side,balance*2.15+drift,10,dt);
      forward=T.MathUtils.damp(forward,walk*(pink?4.85:3.32),9,dt);
      p.x+=side*dt;p.z=T.MathUtils.clamp(p.z-forward*dt,-length,0);
      if(pink)p.x=T.MathUtils.clamp(p.x,-half,half);
      const width=!pink&&p.z>-1.3?Math.max(half,Math.sqrt(1.52**2-p.z**2)):half;
      const hit=traffic.find(v=>Math.abs(v.car.position.x-p.x)<v.l+.27&&Math.abs(v.d+p.z)<v.w+.25);
      if(hit)stumble(hit.sign);
      else if(!pink&&Math.abs(p.x)>width)stumble(Math.sign(p.x));
      else if(-p.z>=length){
        won=.001;forward=side=0;chime(2);
      }else if(pink&&reached<recoveries.length&&-p.z>=recoveries[reached]){
        checkpoint=recoveries[reached++];
        noticeUntil=time+1.15;
        chime(1);
      }else if(!pink&&-p.z>=checkpoint+12&&checkpoint<length-12&&p.y===0){
        checkpoint+=12;chime(1);
      }
    }
    const lean=T.MathUtils.clamp(p.x/half*.46+side*.24,-1,1);
    let roll=0,pitch=0,panic=0;
    if(fall){
      fall+=dt;
      if(pink){
        const u=Math.min(1,fall/.84);
        panic=1-ease(fall,.88,1.32);
        roll=dir*(1.46*ease(fall,0,.56)+.16*Math.sin(19*fall)*panic);
        pitch=-.48*Math.sin(pi*u);
        p.x+=dir*dt*9.8*(1-ease(fall,.4,1.14));
        p.y=2.18*4*u*(1-u)-.61*ease(fall,.69,.86)+.15*Math.abs(Math.sin(19*fall))*panic;
      }else{
        const air=Math.max(0,fall-.32);
        panic=ease(fall,0,.18);
        roll=dir*(.57*panic+air*3.72);
        pitch=-.25*panic-air*1.25;
        p.x+=dir*dt*(1.24+1.55*panic);p.z-=dt*.76;
        p.y=.12*Math.sin(pi*panic)-8*air*air;
      }
      if(fall>1.37){reset();panic=roll=pitch=0}
    }
    if(won){
      won+=dt;
      if(won>.85)return true;
    }
    const speed=Math.hypot(side,forward);
    hero.rotation.set(pitch,pi,.13*lean+roll);
    // Offset the feet to keep the centre of rotation at the hips.
    const footX=p.x,footY=p.y,footZ=p.z;
    if(fall){
      look.set(0,-.86,0).applyQuaternion(hero.quaternion);look.y+=.86;p.add(look);
    }
    hero.position.copy(p);
    character.update(dt,elapsed+time,{isMoving:speed>.12,isGrounded:!fall&&!won&&p.y===0,
      localFwd:Math.sign(forward),localRight:side*.4,isSprinting:false,moveSpeed:speed,velY:fall?-fall*9:vy,
      teaBalance:{lean,panic,clock:time}});
    shadow.position.set(footX,.04,footZ);shadow.visible=!fall&&!won;
    if(fall){
      // Keep the render pose on the model, but integrate the next step from its physical position.
      p.set(footX,footY,footZ);
    }
    const follow=fall?ease(fall,.22,1.15):0;
    if(pink){
      camera.position.set(footX*.91,6.3,footZ+5.2);
      camera.lookAt(look.set(footX,.28,footZ-2.55));
    }else{
    camera.position.set(footX*(.42+.48*follow),2.95-1.8*follow,footZ+4.78);
    camera.lookAt(look.set(footX*(.28+.65*follow),.64+footY*follow*.83,footZ-3.1+follow*3));
    }
    camera.fov=(pink?69:61)+sway*2*Math.sin(time*1.5);camera.updateProjectionMatrix();
    camera.rotateZ(sway*.061*Math.sin(time*1.86));
    caption.textContent=won?(pink?'Made it across. Where’s my chai?':'Straight enough, Doctor?'):
      fall?(pink?'I swear that car was parked!':'The line moved. I swear.'):
      time<=2.000001?'Get ready  ·  '+(2-time).toFixed(1)+' s':
      time<readyAt?(reached?'Checkpoint '+reached:'Starting curb')+' · Ready in '+(readyAt-time).toFixed(1)+' s':
      (pink?(time<noticeUntil?'Checkpoint '+reached+' reached':footZ>-.5&&green?'First lane clear':'Checkpoints '+reached+' / '+recoveries.length):'Walk the straight line')+'   ·   '+Math.floor(-footZ)+' / '+length+' m';
    return false;
  }
  function dispose(){
    lens.enabled=false;lens.uniforms.strip.value=0;hero.visible=true;hero.rotation.set(0,0,0);pass.scene=city;home.add(hero);held.clear();
    // Clones share GPU resources with city traffic.
    for(const {car,model} of traffic)if(model)car.remove(model);
    lens.uniforms.traffic.value=0;
    const resources=new Set();
    scene.traverse(o=>{if(o.isInstancedMesh)o.dispose();if(o.geometry)resources.add(o.geometry);if(o.material)resources.add(o.material)});
    for(const r of resources)r.dispose();
  }
  return {frame,key,dispose,blur:()=>held.clear()};
}
