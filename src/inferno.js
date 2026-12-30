import * as T from 'three';
import {sound} from './soundscape.js';

// A single instanced pass for burning roofs, cinders and windblown plumes.
// Each column follows its own building all the way down to the rubble.
export function inferno(scene,targets){
  const capacity=32,perSite=22,sites=[],dummy=new T.Object3D();
  const quad=new T.PlaneGeometry(1,1);
  const ids=Float32Array.from({length:capacity*perSite},(_,i)=>i);
  quad.setAttribute('particle',new T.InstancedBufferAttribute(ids,1));
  const mat=new T.ShaderMaterial({
    uniforms:{clock:{value:0}},transparent:true,depthWrite:false,
    vertexShader:`
      attribute float particle;
      uniform float clock;
      varying vec2 st;
      varying vec3 state;
      float rnd(float n){return fract(sin(n*73.14+4.33)*9183.7);}
      void main(){
        float k=mod(particle,22.),seed=rnd(particle),t=clock+seed*31.;
        float age=fract(t*(.11+seed*.05));
        float r=instanceMatrix[0].x;
        float fade=instanceMatrix[1].y;
        vec3 center=instanceMatrix[3].xyz;
        float a=particle*2.4;
        center.xz+=vec2(cos(a),sin(a))*r*rnd(particle+33.);
        vec2 wh;
        if(k<7.){
          wh=r*vec2(1.25+seed,1.55+seed*2.4+.41*sin(t*6.));
          center.y+=wh.y*(.31+.17*seed);
          age=t;
        }else if(k<17.){
          wh=vec2(r*(2.+age*4.6));
          center+=r*vec3(5.*age*age+sin(t)*age,1.3+age*9.,age*1.6);
        }else{
          age=fract(t*.44);
          center+=r*vec3(1.7*age+sin(8.*age+a)*.36,age*5.,age);
          wh=vec2(.038,.18)*r;
        }
        vec4 view=viewMatrix*vec4(center,1.);
        view.xy+=position.xy*wh;
        state=vec3(k,age,fade*smoothstep(0.,3.,-view.z));
        st=uv;gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`
      uniform float clock;
      varying vec2 st;
      varying vec3 state;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.54);}
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec2 q=st*2.-1.;float age=state.y;
        float alpha;vec3 color;
        if(state.x<7.){
          vec2 p=st*vec2(4.,2.8)-vec2(age,age*4.);
          float f=.64*noise(p)+.26*noise(2.5*p)+.1*noise(5.*p);
          float x=q.x-.29*st.y*st.y+.26*sin(st.y*6.+age*5.)*st.y;
          float h=1.1-st.y-abs(x)*.76+(f-.5)*.95;
          alpha=smoothstep(.1,.36,h)*smoothstep(0.,.15,st.y)*(1.-smoothstep(.71,1.,abs(q.x)))*(1.-smoothstep(.82,1.,st.y));
          color=mix(vec3(1.3,.055,.002),vec3(4.,.91,.035),smoothstep(.23,.68,h));
          color+=vec3(2.,1.65,.51)*smoothstep(.62,.95,h);
        }else if(state.x<17.){
          vec2 p=st*4.+state.x+clock*vec2(-.16,-.32);
          float f=noise(p)*.6+noise(p*2.4)*.29+.11*noise(5.*p);
          alpha=(1.-smoothstep(.04,.94,dot(q,q)+.75*(.52-f)))*smoothstep(0.,.15,age)*(1.-age)*.86;
          color=vec3(.019,.021,.032)+vec3(.12,.12,.14)*f*f+vec3(.45,.085,.008)*pow(1.-age,8.);
        }else{
          color=vec3(5.,1.45,.09);alpha=(1.-age)*max(0.,1.-dot(q,q));
        }
        gl_FragColor=vec4(color,alpha*state.z);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.InstancedMesh(quad,mat,capacity*perSite);
  mesh.name='Burning districts';mesh.userData.noCull=true;mesh.frustumCulled=false;
  mesh.count=0;mesh.visible=false;mesh.renderOrder=3;scene.add(mesh);
  const districts=[[88,100],[-76,58],[57,281],[221,293],[169,210],[160,335],[-86,335],[-160,239],[114,78],[214,178],[61,188],[-82,150],[192,413],[-128,388],[138,123],[5,308]];
  let index=0,time=0,next=0;
  function ignite(target,c,collapsed=false){
    if(target.small)return;
    let site=sites.find(b=>b.target===target);
    if(!site){
      if(sites.length>=capacity)sites.shift();
      site={target,x:(c.minX+c.maxX)*.5,z:(c.minZ+c.maxZ)*.5,
        y:c.roofHeight??c.maxY,r:T.MathUtils.clamp((c.maxX-c.minX)*.28,1.6,4.3),age:0};
      sites.push(site);
    }
    site.life=collapsed?24:90;site.age=0;
    if(collapsed)site.falling=true;
  }
  function update(dt,storm){
    mat.uniforms.clock.value+=dt;
    if(storm&&(time+=dt)>=next&&index<districts.length){
      next=time+(index<4?.65:1.7);
      const [x,z]=districts[index++];
      let best=Infinity,building,roof;
      for(const target of targets){
        if(target.small||target.hp<=0||sites.some(b=>b.target===target))continue;
        for(const c of target.parts){
          if(c.maxY<5||c.maxY>52)continue;
          const d=((c.minX+c.maxX)*.5-x)**2+((c.minZ+c.maxZ)*.5-z)**2;
          if(d<best){best=d;building=target;roof=c}
        }
      }
      if(building){ignite(building,roof);sound('blast',.52,building.obj.position,1)}
    }
    let n=0;
    for(let i=sites.length-1;i>=0;i--){
      const b=sites[i];b.age+=dt;
      if(b.age>b.life){sites.splice(i,1);continue}
      if(b.falling)b.y=T.MathUtils.damp(b.y,.45,2.8,dt);
      dummy.position.set(b.x,b.y-(b.falling?.28:Math.min(b.y*.22,b.r*.84)),b.z);
      dummy.scale.set(b.r,Math.min(1,b.age*3,(b.life-b.age)/5),1);
      dummy.updateMatrix();
      for(let j=0;j<perSite;j++)mesh.setMatrixAt(n++,dummy.matrix);
    }
    mesh.visible=n>0;mesh.count=n;if(n)mesh.instanceMatrix.needsUpdate=true;
  }
  return {ignite,update,extinguish(){for(const b of sites)b.life=Math.min(b.life,b.age+4)},clear(){sites.length=next=time=index=0;mesh.visible=false;mesh.count=0}};
}
