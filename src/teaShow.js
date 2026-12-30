import * as T from 'three';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {sound} from './soundscape.js';

const V=T.Vector3, ease=T.MathUtils.smoothstep,pi=Math.PI;
const pulse=(t,c,w)=>1-ease(Math.abs(t-c),0,w);
const hits=[1,1.64,2.48,3.56,4.24,5.24,5.92];
const mat=(color,metalness=0)=>new T.MeshStandardMaterial({color,metalness,roughness:.34});
function mesh(parent,g,m,x=0,y=0,z=0){
  const f=new T.Mesh(g,m);parent.add(f);f.position.set(x,y,z);return f;
}
function dreamLens(){
  return new ShaderPass({
    uniforms:{tDiffuse:{value:null},amount:{value:0},strip:{value:0},traffic:{value:0},clock:{value:0},pink:{value:0}},
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform sampler2D tDiffuse;
      varying vec2 v; uniform float amount,clock,pink,strip,traffic;
      void main(){
        vec2 p=v-.5;float r=length(p);
        float a=amount*mix(.04*sin(3.*clock+11.*r),.45*sin(6.*r-2.*clock)*r,pink);
        vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*p;
        q*=1.-amount*(.12+.08*sin(clock*3.-r*13.));
        q.x+=amount*.016*sin(12.*p.y+clock*3.);
        // Screen-space only. Keep the shoe contact area readable.
        float ahead=smoothstep(.20,.52,v.y);
        float wave=sin((v.y-.32)*21.+clock*1.62)
                  +.31*sin(v.y*34.-clock*2.3);
        q.x+=strip*ahead*wave*.095*(1.-smoothstep(.25,.49,abs(p.x)));
        vec2 uv=clamp(.5+q,.001,.999);
        vec3 col=texture2D(tDiffuse,uv).rgb;
        vec2 d=amount*p*.042;
        col.r=mix(col.r,texture2D(tDiffuse,uv+d).r,.65);
        col.b=mix(col.b,texture2D(tDiffuse,uv-d).b,.65);
        if(traffic>0.){
          vec2 ghost=vec2(.043+.018*sin(clock*2.2),.008*cos(clock*1.4));
          vec3 echo=texture2D(tDiffuse,clamp(uv+ghost,.001,.999)).rgb;
          col=mix(col,echo,.32*traffic*smoothstep(.06,.38,length(p)));
        }
        vec3 tint=mix(vec3(1.,.53,.04),vec3(.92,.17,.85),pink);
        col+=tint*amount*(.08+.24*r);
        gl_FragColor=vec4(col,1.);
      }`});
}

export function teaShow(scene,composer,spot,cast,character,camera){
  const stage=new T.Group();
  stage.position.copy(spot);stage.rotation.y=-pi/2;stage.visible=false;scene.add(stage);
  const lens=dreamLens();lens.enabled=false;composer.addPass(lens);
  const quiet=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const saved=cast.map(({grp,legs})=>({p:grp.position.clone(),q:grp.quaternion.clone(),
    leg:legs.map(l=>[l.hip.rotation.clone(),l.knee.rotation.clone()])}));
  const brass=mat(0xffbc47,.52),clay=mat(0xaf4528),tea=mat(0xe88c37);
  tea.emissive.setHex(0x4d1703);
  function tumbler(parent){
    const cup=mesh(parent,new T.CylinderGeometry(.081,.05,.16,24),clay);
    mesh(cup,new T.TorusGeometry(.081,.006,6,24),brass,0,.08).rotation.x=pi/2;
    mesh(cup,new T.CylinderGeometry(.075,.075,.004,24),tea,0,.078);
    return cup;
  }
  const tray=new T.Group();stage.add(tray);
  mesh(tray,new T.CylinderGeometry(.61,.56,.058,48),brass,0,1,0);
  mesh(tray,new T.CylinderGeometry(.085,.14,1,20),clay,0,.5,0);
  for(const side of [-1,1]){
    const ready=tumbler(tray);
    ready.position.set(side*.216,1.12,0);
    mesh(tray,new T.TorusGeometry(.135,.009,8,36),side<0?brass:clay,side*.216,1.04,0).rotation.x=pi/2;
  }
  // Steam curls stay attached to each cup in the two-cup insert.
  const mist=new T.Group();tray.add(mist);
  const vapor=new T.SphereGeometry(1,10,8);
  for(const side of [-1,1])for(let i=0;i<9;i++){
    const puff=mesh(mist,vapor,new T.MeshBasicMaterial({color:0xffeed2,transparent:true,opacity:0,depthWrite:false}),side*.216,1.2,0);
    puff.userData.source=side*.216;
  }
  const cup=tumbler(stage),cups=[tumbler(stage),tumbler(stage)];
  // The stunt stream has a fixed topology. Only its centre line and cross sections move.
  const count=80,sides=8,g=new T.BufferGeometry(),indices=[];
  const attr=new T.BufferAttribute(new Float32Array((count+1)*sides*3),3);
  g.setAttribute('position',attr);
  for(let i=0;i<count;i++)for(let j=0;j<sides;j++){
    const a=i*sides+j,b=i*sides+(j+1)%sides;
    indices.push(a,b,a+sides,b,b+sides,a+sides);
  }
  g.setIndex(indices);
  const rope=mesh(stage,g,tea);rope.frustumCulled=false;
  const path=Array.from({length:count+1},()=>new V());
  const tangent=new V(),normal=new V(),binormal=new V(),tmp=new V(),aim=new V(),eye=new V();
  const drops=new T.InstancedMesh(new T.SphereGeometry(.025,7,5),tea,54);
  drops.frustumCulled=false;stage.add(drops);
  const dummy=new T.Object3D();
  function liquid(t,upright){
    const start=cups[0].position,end=cups[1].position;
    const spin=2*pi*(t-30.5);
    for(let i=0;i<=count;i++){
      const u=i/count,s=Math.sin(pi*u),p=path[i];
      p.lerpVectors(start,end,u);
      const loop=ease(t,38.55,39.22),collapse=ease(t,41,41.95);
      const w=2*pi*u;
      const slack=(1-upright)*(1-loop);
      p.y-=s*1.46*Math.cos(spin)*slack;
      p.z+=s*1.46*Math.sin(spin)*slack;
      p.x-=.55*Math.sin(w)*slack;
      p.x+=1.43*Math.sin(w)*Math.cos(spin*.45)*loop;
      p.z+=1.43*Math.sin(w)*Math.sin(spin*.45)*loop;
      p.y+=(.94*(1-Math.cos(w))+s*.22*Math.sin(3*w+spin))*loop;
      p.x+=.12*Math.sin(2*w+spin)*s*upright;
      p.z+=.12*Math.cos(2*w+spin)*s*upright;
      p.lerp(end,collapse*u+collapse*collapse*(1-u));
    }
    normal.set(0,0,1);
    for(let i=0;i<=count;i++){
      tangent.subVectors(path[Math.min(count,i+1)],path[Math.max(0,i-1)]).normalize();
      if(Math.abs(tangent.dot(normal))>.999)normal.set(1,0,0);
      binormal.crossVectors(tangent,normal).normalize();normal.crossVectors(binormal,tangent);
      const radius=(.047+.03*upright)*(1+.18*Math.sin(i*.4-spin*2));
      for(let j=0;j<sides;j++){
        const a=j*2*pi/sides;
        tmp.copy(path[i]).addScaledVector(normal,Math.cos(a)*radius).addScaledVector(binormal,Math.sin(a)*radius);
        attr.setXYZ(i*sides+j,tmp.x,tmp.y,tmp.z);
      }
    }
    attr.needsUpdate=true;g.computeVertexNormals();
    for(let i=0;i<54;i++){
      const u=(t*1.6+i*.618)%1;
      dummy.position.copy(path[(i*13)%count]);
      dummy.position.x+=u*.42*Math.sin(i);dummy.position.y+=u*(.4-u);
      dummy.position.z+=u*.51*Math.cos(i);dummy.scale.setScalar(1.3*(1-u));
      dummy.updateMatrix();drops.setMatrixAt(i,dummy.matrix);
    }
    drops.instanceMatrix.needsUpdate=true;
  }
  const visions=new T.Group();stage.add(visions);
  const dial=new T.Group(),ivory=mat(0xffefb0),ink=mat(0x201630);
  mesh(dial,new T.CylinderGeometry(.43,.43,.055,32),ivory).rotation.x=pi/2;
  mesh(dial,new T.TorusGeometry(.435,.034,8,36),brass);
  for(let i=0;i<12;i++){
    const a=i*pi/6;mesh(dial,new T.BoxGeometry(.018,.065,.02),ink,.36*Math.sin(a),.36*Math.cos(a),.04).rotation.z=-a;
  }
  const hand=new T.Group();dial.add(hand);mesh(hand,new T.BoxGeometry(.026,.33,.026),ink,0,.14,.06);
  mesh(dial,new T.BoxGeometry(.21,.035,.025),ink,-.1,0,.055);
  const dreams=Array.from({length:14},(_,i)=>{
    const f=i<7?dial.clone():tumbler(visions);
    visions.add(f);return f;
  });
  const seeds=dreams.map(()=>Math.random()*pi*2);
  const flash=mesh(stage,new T.IcosahedronGeometry(.065),new T.MeshBasicMaterial({color:0xffe494}));
  let prev=-1;
  function reset(){
    stage.visible=lens.enabled=false;lens.uniforms.strip.value=0;prev=-1;
    cast.forEach(({grp,legs},i)=>{
      grp.position.copy(saved[i].p);grp.quaternion.copy(saved[i].q);
      legs.forEach((l,j)=>{l.hip.rotation.copy(saved[i].leg[j][0]);l.knee.rotation.copy(saved[i].leg[j][1])});
    });
  }
  function world(p){return stage.localToWorld(p)}
  function wrist(arm,out){
    return stage.worldToLocal(arm.elbow.localToWorld(out.set(0,-.264,.035)));
  }
  // Constrain the wrist to a moving point on the pole or the opponent's guard.
  const jointPos=new V(),from=new V(),to=new V(),goal=new V(),inverse=new T.Quaternion(),turn=inverse.clone();
  function reach(arm,x,y,z,weight=1){
    const {shoulder,elbow}=arm;
    world(goal.set(x,y,z));
    elbow.localToWorld(from.set(0,-.264,.035));
    goal.lerp(from,1-weight);
    for(let n=0;n<5;n++)for(const joint of [elbow,shoulder]){
      joint.getWorldPosition(jointPos);
      joint.parent.getWorldQuaternion(inverse).invert();
      elbow.localToWorld(from.set(0,-.264,.035)).sub(jointPos).normalize().applyQuaternion(inverse);
      to.subVectors(goal,jointPos).normalize().applyQuaternion(inverse);
      joint.quaternion.premultiply(turn.setFromUnitVectors(from,to)).normalize();
    }
  }
  function frame(clock,dt,elapsed,speaker,level){
    // Keep the original local stunt choreography independent of serving order.
    const display=clock>=32&&clock<34;
    tray.visible=display;
    if(display)mist.children.forEach((p,i)=>{
      const life=(clock*.83+i/9)%1;
      p.position.set(p.userData.source+.032*Math.sin(6*life+clock*3),1.2+.29*life,.02*Math.cos(7*life));
      p.scale.set(.009+.03*life,.041,.016);
      p.material.opacity=.093*Math.sin(pi*life);
    });
    const t=clock<11?clock*10/11:clock<17?clock-1:clock<32?clock+10:
      display?15.99:clock<40?16+clock-34:42+clock-40;
    stage.visible=true;
    const second=t>=27,serve=t-(second?42:16),sip=ease(serve,1.28,2.4)*(1-ease(serve,3.52,4.12));
    const tilt=ease(serve,2.34,2.96)*(1-ease(serve,3.26,3.64))*.84;
    const dream=ease(serve,3.45,4.65)*(1-ease(serve,9.7,11));
    const fight=t<10,act=t>=30&&t<42,skip=act&&t<35,pole=act&&t>=35&&t<39;
    const phase=2*pi*(t-30.5);
    // Ballistic airtime separated by a short heel plant and knee compression.
    const stride=t%1,air=Math.max(0,1-((stride-.5)/.365)**2);
    const jump=skip?air:0,compress=skip?pulse(stride,.08,.14)+pulse(stride,.925,.12):0;
    const active=second?1:0;
    const serving=serve>=0&&serve<4.15;
    const beside=serve>=0&&serve<6.1;
    const handoff=ease(serve,.78,1.31);
    let impact=0;
    for(const [i,at] of hits.entries()){
      if(prev>=0&&t-prev<.25&&prev<at&&at<=t)sound('punch',.45);
      impact=Math.max(impact,pulse(t,at,.15));
    }
    for(const at of [30,31,32,33,34])if(prev>=0&&t-prev<.25&&prev<at&&at<=t)sound('jump',.22,null,.1,.4);
    prev=t;
    flash.visible=impact>.01;flash.scale.set(impact*2,impact,impact);
    flash.position.set(0,1.42,.14);
    cast.forEach(({grp,torso,head,left,right,legs},i)=>{
      const side=i?1:-1;
      grp.position.copy(saved[i].p);grp.quaternion.copy(saved[i].q);
      for(const l of legs){l.hip.rotation.x=0;l.knee.rotation.x=0}
      if(fight){
        let punch=0,flinch=0,lead=0,wind=0,hook=0;
        hits.forEach((at,k)=>{
          if(k%2===i){
            const force=ease(t,at-.19,at)*(1-ease(t,at+.025,at+.4));
            const prep=pulse(t,at-.23,.22);
            if(force>punch||prep>wind){
              punch=force;wind=prep;lead=k%4<2?0:1;hook=+(k===2||k===5);
            }
          }
          else flinch+=pulse(t,at+.095,.29);
        });
        const separate=ease(t,6.4,8.2);
        grp.position.set(side*(.61+.58*separate-.18*punch+.12*flinch-1.8),0,2.4);
        grp.position.x+=side*.082*wind;
        grp.position.y-=.045*wind+.04*flinch;
        grp.rotation.y=-side*(pi/2-.69*separate);
        const footwork=Math.sin(5*t+i)*(1-separate);
        torso.rotation.set(.13+.17*punch-.36*flinch-.09*wind,(lead?1:-1)*(.44*punch-.3*wind),.14*flinch+.06*footwork);
        head.rotation.set(-.26*flinch,.35*side*flinch,0);
        for(const [j,arm] of [right,left].entries()){
          const extension=lead===j?punch:0;
          arm.shoulder.rotation.set(-.68-.94*extension+.38*wind*(lead===j)-.12*Math.sin(t*7+j),0,(j?-1:1)*(.14+hook*.55*extension));
          arm.elbow.rotation.x=-1.85+extension*1.78+separate*.92;
          legs[j].hip.rotation.x=(j?-.26:.24)-.18*punch-.16*wind+.12*footwork*(j?1:-1);
          legs[j].knee.rotation.x=.19+.18*punch+.24*wind;
        }
        if(punch>.01)reach(lead?left:right,side*.04,1.42+.08*hook,.12+.24*hook*(1-punch),punch);
        if(flinch>.01)reach(i?right:left,side*.2,1.43,.12,flinch);
      }else if(i===active&&(beside||act)){
        grp.position.set(-side*1.8,0,2.4);
        torso.rotation.set(0,0,0);head.rotation.set(.09,0,0);
        if(beside){
          right.shoulder.rotation.set(-.44-.83*ease(serve,0,.8)+.8*handoff,0,-.22);
          right.elbow.rotation.x=-1.18+.8*ease(serve,0,.8)-.6*handoff;
          torso.rotation.x=.13*(1-handoff);
          reach(right,.02,1.21,.51,ease(serve,.1,.77)*(1-ease(serve,1.09,1.66)));
          left.shoulder.rotation.x=-.35-.42*pulse(serve,1.28,.8);
          head.rotation.x=.21*(1-handoff)-.08*pulse(serve,2.36,.62);
        }else{
          for(const [j,arm] of [left,right].entries()){
            arm.shoulder.rotation.set(-.68+.14*Math.sin(phase),0,(j?1:-1)*.91);
            arm.elbow.rotation.x=-.55;
            legs[j].hip.rotation.x=-.48*jump-.32*compress+.22*jump*(j?1:-1)*Math.sin(pi*t);
            legs[j].knee.rotation.x=.88*jump+.59*compress;
          }
          if(skip){
            grp.position.y=.56*jump-.052*compress;
            grp.position.x+=.17*Math.sin(pi*(t-30));
            torso.rotation.x=.12*jump+.25*compress;
            torso.rotation.z=.1*Math.sin(pi*t);
            head.rotation.x=.08*Math.cos(phase);
          }else if(pole){
            const lift=ease(t,35,35.52)*(1-ease(t,38.4,39));
            const angle=4*pi*ease(t,35,39);
            grp.position.x+=.54*lift*Math.sin(angle);grp.position.z+=.54*lift*Math.cos(angle);
            grp.position.y=lift*(.62+.24*Math.sin(angle*.6));
            grp.rotation.y=angle+pi*lift;torso.rotation.x=-.39*lift;
            left.shoulder.rotation.set(-.68-1.25*lift,0,-.91+.73*lift);
            right.shoulder.rotation.set(-.68-.62*lift,0,.91-.72*lift);
            reach(left,0,grp.position.y+1.72,0,lift);
            reach(right,0,grp.position.y+1.26,0,lift);
            legs[0].hip.rotation.x=1.02*lift;legs[1].hip.rotation.x=.46*lift;
            legs[1].knee.rotation.x=lift*(.63+.4*Math.sin(angle));
          }else{
            grp.rotation.y=2*pi*ease(t,39,41.5);
            const finish=ease(t,41,42);
            if(finish>0){
              reach(right,.08,1.27,.48,finish);
              reach(left,-.08,1.52,.44,finish);
            }
            torso.rotation.z=.24*Math.sin(phase);head.rotation.y=.36;
          }
        }
      }
    });
    for(const [i,actor] of cast.entries()){
      const energy=act&&i===1?.8+.2*Math.sin(phase):fight?.28+impact*.58:.12;
      actor.expression(clock,speaker===i,energy,level);
      actor.head.rotation.z+=energy*.065*Math.sin(t*5+i);
      actor.torso.scale.y=1+.015*Math.sin(t*3+i);
    }
    rope.visible=drops.visible=act;
    const upright=ease(t,34.78,35.35)*(1-ease(t,38.55,39.22));
    cups.forEach((m,j)=>{
      m.visible=act;if(!act)return;
      wrist(j?cast[1].right:cast[1].left,m.position);
      m.position.lerp(tmp.set(0,.08+j*2.92,0),upright);
      m.rotation.z=(j?-1:1)*1.14;
    });
    if(act)liquid(t,upright);
    const hero=character.root;
    hero.visible=(t>=6.5&&t<10)||beside||dream>0;
    cup.visible=serving;
    cup.scale.setScalar(1-ease(serve,3.78,4.15));
    if(hero.visible){
      const step=ease(t,6.5,8.3);
      hero.position.copy(world(tmp.set(0,0,1.24+(1-step)*2.1)));
      hero.rotation.set(.08*dream*Math.sin(t*5),pi/2,.2*dream*Math.sin(t*3));
      const receive=ease(serve,.16,.91)*(1-ease(serve,1.32,2.13));
      const target=world(aim.set(.16-.14*receive,1.18+.08*receive+.07*Math.sin(pi*sip),.84-.31*receive));
      character.update(dt,elapsed+t,{isGrounded:true,isMoving:step<1,isSprinting:false,
        cinematicPose:step<1?null:serving?'inspect_hands':speaker===2?'speak':'watch',
        acting:speaker===2?{time:clock}:null,cinematicBlend:serving?.42:step,teaTarget:serving?target:null,teaSip:sip,teaTilt:tilt});
      if(serving){
        wrist(cast[active].right,cup.position);
        cup.position.y+=.05;
        cup.position.lerp(stage.worldToLocal(target),handoff);
        cup.rotation.x=tilt;
        cup.children[1].position.y=.067-.064*ease(serve,2.4,3.52);
        cup.children[1].rotation.x=-tilt*.58;
      }
    }
    visions.visible=lens.enabled=dream>0;
    if(dream){
      lens.uniforms.amount.value=dream*(quiet?.28:1);
      lens.uniforms.pink.value=+second;lens.uniforms.clock.value=t;
      dreams.forEach((f,i)=>{
        f.visible=(i>=7)===second;if(!f.visible)return;
        const a=seeds[i]+t*(quiet?.2:second?1.6:.68);
        f.position.set(1.8*Math.cos(a),1.46+.95*Math.sin(2*a+i),1.12+1.32*Math.sin(a));
        f.rotation.set(.3*Math.sin(a),.62*Math.cos(a),second?a:.3*Math.sin(a));
        if(!second)f.children[14].rotation.z=-t*(i+2);
        f.scale.setScalar(dream*(second?4:1)*(.65+.24*Math.sin(3*a)));
      });
    }
    // Stage coordinates: +Z points from the stalls to the boulevard.
    eye.set(.65*Math.sin(t*.7),1.55,3.75);aim.set(0,1.15,0);
    if(fight){
      eye.set(-.75+1.35*ease(t,0,6),1.56,3.25+2*ease(t,6,8));aim.y=1.22;
    }else if(!act&&serve<0){
      const dolly=ease(t,second?27:10,second?30:16);
      const center=second?1.8:-1.8;
      eye.set(center+.32*(dolly-.5),1.68,.77-.74*dolly);aim.set(center,1.51,-3.15);
    }else if(beside){
      const push=ease(serve,.68,2.55)*(1-ease(serve,3.6,4.35));
      eye.set(2.34-1.22*push,1.58+.07*push,.48+.16*push);
      aim.set(0,1.36+.13*push,.66+.41*push);
    }else if(act){
      eye.set(.92*Math.sin(t*.72),1.48,5.1);aim.y=1.37;
    }
    if(display){
      eye.set(.24-.18*(clock-32),1.63,1.08);
      aim.set(0,1.09,0);
    }
    if(dream){
      const angle=quiet?.5:serve*.8;
      eye.lerp(tmp.set(2.6*Math.sin(angle),1.62,1.24+2.6*Math.cos(angle)),dream);
      aim.lerp(tmp.set(0,1.26,1.24),dream);
    }
    eye.sub(aim).multiplyScalar(Math.max(1,1.44/camera.aspect)).add(aim);
    camera.position.copy(world(eye));camera.lookAt(world(aim));
    if(!quiet)camera.rotateZ(.018*impact*Math.sin(t*60)+dream*.16*Math.sin(t*3));
    camera.fov=44+dream*12;camera.updateProjectionMatrix();
  }
  return {frame,reset,lens};
}
