import * as T from 'three';

const ease=T.MathUtils.smoothstep;
const rose=new T.Color(0xc52b62), blush=new T.Color(0xff89aa), cream=new T.Color(0xffedd7);

// A tapered base, two overlapping lobes and a rolled lip. Colour the relief
// in the mesh so the flower stays legible as the sun goes out.
function petalGeometry(cols,rows){
  const g=new T.PlaneGeometry(2,2,cols,rows);
  const p=g.attributes.position,colors=[];
  for(let i=0;i<p.count;i++){
    const u=p.getX(i),v=(p.getY(i)+1)*.5;
    const edge=Math.abs(u),width=Math.sqrt(Math.max(0,4*v*(1-.94*v)))*(.39+.52*v);
    const notch=.29*Math.exp(-edge*6)*v**6;
    const vein=Math.cos(18*u+1.8*Math.sin(3*v)*u);
    p.setXYZ(i,u*width+.09*v*v,2*v-1-notch+.17*edge*v**4,
      width*(.41*u*u+.043*vein*v)+.3*v*v+.16*v*u-.13*Math.sin(3*v));
    const tint=rose.clone().lerp(blush,ease(v,0,.7)).lerp(cream,
      Math.min(1,.68*ease(v,.48,1)+.34*edge**6+.12*Math.exp(-edge*26)));
    tint.multiplyScalar(1+.069*vein-.13*u+.08*Math.sin(9*v+u));
    colors.push(tint.r,tint.g,tint.b);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.computeVertexNormals();
  return g;
}

// Scorched paper-thin fragment with a curled edge and glowing fissures.
function ashGeometry(n){
  const g=new T.PlaneGeometry(2,2,n,n),p=g.attributes.position,colors=[];
  const char=new T.Color(0x241d26),grey=new T.Color(0xaaa39c),coal=new T.Color(2.4,.24,.013);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),noise=Math.sin(i*47.18+x*9)*Math.cos(i*11.75+y*17);
    const rim=Math.max(Math.abs(x),Math.abs(y));
    const r=1+.14*noise*rim**4+.09*Math.sin(9*y+4*x);
    p.setXYZ(i,x*r*(.68-.31*y),r*(y-.27*x*x+.12*x),.45*x*x+.26*x*y+.05*noise);
    const seam=Math.abs(x+.3*Math.sin(4*y)+.05*noise);
    const heat=Math.max(ease(y+.12*noise,.77,1),.92*(1-ease(seam,0,.076))*(1-ease(-y,.04,.62)));
    const c=char.clone().lerp(grey,.31+.23*noise+.09*y).lerp(coal,heat);
    colors.push(c.r,c.g,c.b);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  return g;
}

export function stillPetals(parent,x,z,reverse=false){
  const group=new T.Group(),sign=reverse?-1:1;
  group.position.set(x,0,z);
  group.rotation.y=reverse?Math.PI:0;
  group.name=reverse?'Still embers':'Suspended petals';
  group.userData.noCull=true;
  group.visible=false;
  parent.add(group);
  const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  const localCount=reverse?410:360;
  const field=new T.InstancedMesh(reverse?ashGeometry(5):petalGeometry(8,8),material,localCount+(reverse?324:0));
  field.frustumCulled=false;
  field.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const pose=new T.Object3D(),color=new T.Color();
  for(let i=0;i<field.count;i++)field.setColorAt(i,color.setHex([0xffffff,0xffcaca,0xffedd6,0xffb693][i%4]));
  group.add(field);

  let previous;
  function update(time){
    group.visible=true;
    // Integral of a smooth slowdown over the final quarter second.
    // After contact the matrices are left untouched, including rotations.
    const u=T.MathUtils.clamp((time+.26)/.26,0,1);
    const clock=time<-.26?time+.13:time>=0?0:.26*(u-u**3+.5*u**4-.5);
    if(clock===previous)return;
    previous=clock;
    for(let i=0;i<field.count;i++){
      if(reverse&&i>=localCount){
        // A separate volume in front of the sky apparition. World space
        // keeps it motionless while the lens zooms through the flakes.
        const d=6+(i%37)*.63;
        pose.position.set(d,28+d*(.45+2.1*((i*.75487766)%1))-clock,
          d*1.6*Math.sin(i*2.39996));
        pose.rotation.set(i+clock*2,i*.57+clock,i*.26);
        pose.scale.setScalar(.056+.025*(i%6));
        pose.updateMatrix();field.setMatrixAt(i,pose.matrix);
        continue;
      }
      const a=i*2.39996+clock*.31;
      const r=.98+((i*.75487766)%1)*5.6;
      const h=T.MathUtils.euclideanModulo(i*1.416-clock*(1.04+.17*(i%5)),5.65);
      pose.position.set(r*Math.cos(a),.23+h,r*Math.sin(a));
      // Keep the camera path clear of oversized foreground flakes.
      if(pose.position.x>3.5&&Math.abs(pose.position.z)<2.9)pose.position.x*=-1;
      pose.rotation.set(.7*Math.sin(clock*3+i),a+clock*2.7,i+clock*1.35);
      pose.scale.setScalar((.043+.007*(i%6))*ease(h,0,.25)*(1-ease(h,5.25,5.65)));
      pose.updateMatrix();field.setMatrixAt(i,pose.matrix);
    }
    field.instanceMatrix.needsUpdate=true;

  }
  function frame(camera,time,quiet){
    // Hold the entire group still for a beat before drifting past it.
    const drift=ease(time,.55,reverse?2.62:4.2);
    const angle=quiet?.12:-.21+drift*.66;
    const distance=reverse?4.8:5.35;
    camera.position.set(x+sign*distance*Math.cos(angle),
      1.66+(quiet?0:.55*drift),z+sign*distance*Math.sin(angle));
    camera.lookAt(x,1.65,z);
    camera.fov=61+Math.max(0,1-camera.aspect)*22;
    camera.updateProjectionMatrix();
  }
  return {update,frame,hide(){group.visible=false;previous=undefined}};
}
