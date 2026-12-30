import * as T from 'three';

// Reuse a single cloud texture and one instanced billboard draw for every site.
export function collapseSystem(scene){
  const sites=[],clouds=[],dummy=new T.Object3D(),tone=new T.Color();
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d');
  for(let i=0;i<92;i++){
    const a=i*2.4,r=Math.sqrt(Math.random())*35,x=64+r*Math.cos(a),y=64+r*Math.sin(a);
    const grad=ctx.createRadialGradient(x,y,0,x,y,18+Math.random()*11);
    grad.addColorStop(0,'rgba(255,255,255,.37)');grad.addColorStop(1,'rgba(255,255,255,0)');
    ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);
  }
  const tex=new T.CanvasTexture(canvas);
  const smoke=new T.InstancedMesh(new T.PlaneGeometry(),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{atlas:{value:tex}},
    vertexShader:`varying vec2 v;varying vec3 tint;varying float opacity;
    void main(){
      vec4 center=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
      center.xy+=position.xy*instanceMatrix[0].x;
      v=uv;tint=instanceColor;opacity=instanceMatrix[1].y;gl_Position=projectionMatrix*center;
    }`,
    fragmentShader:`uniform sampler2D atlas; varying vec2 v;varying vec3 tint;varying float opacity;
    void main(){gl_FragColor=vec4(tint.rgb,texture2D(atlas,v).a*opacity);}`
  }),216);
  smoke.setColorAt(0,new T.Color());smoke.count=0;smoke.userData.noCull=true;smoke.frustumCulled=false;scene.add(smoke);
  // Chipped, asymmetric faces. Matching corners stay welded at sharp edges.
  const shard=new T.BoxGeometry(),vertices=shard.attributes.position;
  for(let i=0;i<vertices.count;i++){
    const x=vertices.getX(i),y=vertices.getY(i),z=vertices.getZ(i);
    vertices.setXYZ(i,x*(.88+.32*z+.2*y),y*(.84-.24*x+.18*z),z*(.9+.28*x-.14*y));
  }
  shard.computeVertexNormals();
  const rubble=new T.InstancedMesh(shard,new T.MeshStandardMaterial({roughness:.96}),1024);
  rubble.userData.noCull=true;rubble.count=0;rubble.frustumCulled=false;scene.add(rubble);
  const blocks=[];let rebuild=false;
  function burst(center,height,count,dust){
    for(let j=0;j<count;j++){
      const angle=j*2.4,r=Math.random()*4;
      clouds.push({x:center.x+Math.sin(angle)*r,y:height,z:center.z+Math.cos(angle)*r,
        vx:Math.sin(angle)*(dust?3.6:1.3),vz:Math.cos(angle)*(dust?3.6:1.3),
        age:0,life:dust?3+Math.random()*3:8+Math.random()*6,size:5+Math.random()*8,dust});
    }
    if(clouds.length>216)clouds.splice(0,clouds.length-216);
  }
  function start(t,c,p){
    const obj=t.obj,tree=t.small==='tree',center=obj.position.clone();
    const h=Math.min(52,Math.max(1,c.roofHeight-center.y));
    const dir=new T.Vector3(center.x-p.x,0,center.z-p.z);
    if(dir.lengthSq()<.1)dir.x=1;
    dir.normalize();
    const saved={center,rotation:obj.rotation.clone(),scale:obj.scale.clone()};
    t.saved=saved;
    obj.userData.collapsing=true;obj.visible=true;
    sites.push({obj,h,dir,saved,tree,age:0,life:tree?.85:.55+Math.sqrt(h/8),floor:0});
    burst(center,center.y+h*.63,tree?3:12,tree);
    const w=c.maxX-c.minX,d=c.maxZ-c.minZ;
    const rows=tree?3:Math.min(8,Math.max(2,Math.ceil(h/3.6)));
    for(let layer=0;layer<rows;layer++)for(let j=0;j<(tree?7:18);j++){
      const side=j%4,slab=j>=16;
      const y=center.y+h*(layer+.1+Math.random()*.8)/rows;
      const x=center.x+w*(side<2?side-.5:Math.random()-.5);
      const z=center.z+d*(side>=2?side-2.5:Math.random()-.5);
      const leaf=tree&&j%3!==0,spread=leaf?.9:.55;
      const size=tree?(leaf?[.38,.09,.42]:[1.35,.18,.21]):
        slab?[w*.4,.33,d*.32]:side<2?[.46,.55+Math.random(),d*.24]:[w*.24,.55+Math.random(),.46];
      const color=tree?(leaf?0x568433:0x70432a):[0xb29c89,0x74554d,0xd4b898,0x514447][(j+layer)%4];
      const speed=1+Math.random()*3;
      blocks.push({p:new T.Vector3(x,y,z),v:new T.Vector3((x-center.x)*spread+dir.x*speed,Math.random()*4,(z-center.z)*spread+dir.z*speed),
        size:new T.Vector3(...size),color,leaf,ground:Math.max(0,center.y),bounced:false,
        delay:Math.abs(y-p.y)*.024+Math.random()*.17,angle:0,spin:Math.random()*7-3.5,rest:false});
    }
    rebuild=true;
    if(blocks.length>1024)blocks.splice(0,blocks.length-1024);
  }
  function update(dt){
    for(let i=sites.length-1;i>=0;i--){
      const s=sites[i],{obj,h,dir,saved}=s;
      const u=Math.min(1,(s.age+=dt)/s.life),fall=u*u;
      const tilt=s.tree?1.46:.44;
      obj.rotation.x=saved.rotation.x+dir.z*tilt*fall;
      obj.rotation.z=saved.rotation.z-dir.x*tilt*fall;
      if(!s.tree){
        obj.position.copy(saved.center).addScaledVector(dir,fall*h*.17);
        obj.position.y-=h*fall*.72;
        obj.scale.y=saved.scale.y*(1-.48*fall);
      }
      if(Math.floor(fall*5)>s.floor){
        s.floor++;burst(saved.center,saved.center.y+Math.max(.3,h*(1-fall)*.48),s.tree?1:7,true);
      }
      if(u===1){
        obj.userData.collapsing=false;obj.traverse(m=>m.userData.destroyed=true);obj.visible=false;
        burst(saved.center,saved.center.y+.5,s.tree?3:12,s.tree);sites.splice(i,1);
      }
      obj.updateMatrix();obj.syncDamage?.();
    }
    let dirty=rebuild||rubble.count!==blocks.length;
    rebuild=false;
    for(let i=0;i<blocks.length;i++){
      const b=blocks[i];
      if(!b.rest){
        dirty=true;
        if((b.delay-=dt)<0){
          if(b.leaf)b.v.multiplyScalar(Math.exp(-1.7*dt));
          b.v.y-=(b.leaf?7:18)*dt;b.p.addScaledVector(b.v,dt);b.angle+=dt*b.spin;
          if(b.p.y<b.ground+b.size.y*.5+.11){
            b.p.y=b.ground+b.size.y*.5+.11;
            if(!b.bounced && b.size.x*b.size.z>4){burst(b.p,b.ground+.25,2,true);b.bounced=true}
            b.v.x*=.54;b.v.z*=.54;b.v.y*=-.21;b.spin*=.42;
            if(b.v.y<.89)b.rest=true;
          }
        }
      }
      if(dirty){
        dummy.position.copy(b.p);dummy.rotation.set(b.rest?.08:b.angle,b.angle,b.rest?.12:b.angle*.46);
        dummy.scale.copy(b.size);if(b.delay>0)dummy.scale.setScalar(0);dummy.updateMatrix();rubble.setMatrixAt(i,dummy.matrix);
        rubble.setColorAt(i,tone.setHex(b.color));
      }
    }
    rubble.count=blocks.length;
    if(dirty){rubble.instanceMatrix.needsUpdate=true;if(rubble.instanceColor)rubble.instanceColor.needsUpdate=true}
    let n=0;
    for(const c of clouds){
      const a=(c.age+=dt)/c.life;if(a>=1)continue;
      const travel=Math.log(1+c.age*2);
      dummy.position.set(c.x+c.vx*travel+c.age*.88,c.y+c.age*(c.dust?.62:2.15),c.z+c.vz*travel);
      dummy.rotation.set(0,0,0);dummy.scale.setScalar(c.size*(.2+Math.sqrt(a)*1.68));dummy.scale.y=.56*(1-a)**2;dummy.updateMatrix();
      smoke.setMatrixAt(n,dummy.matrix);
      const gray=c.dust?.35:.066+a*.11;
      smoke.setColorAt(n,tone.setRGB(gray*1.15,gray,gray*.9));
      clouds[n++]=c;
    }
    clouds.length=smoke.count=n;
    smoke.instanceMatrix.needsUpdate=true;if(smoke.instanceColor)smoke.instanceColor.needsUpdate=true;
  }
  function restore(t){
    if(!t.saved)return;
    t.obj.position.copy(t.saved.center);t.obj.rotation.copy(t.saved.rotation);t.obj.scale.copy(t.saved.scale);
    t.obj.updateMatrix();t.obj.userData.collapsing=false;t.saved=null;
  }
  return {start,update,restore,reset(){sites.length=blocks.length=clouds.length=rubble.count=smoke.count=0}};
}
