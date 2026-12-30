import * as T from 'three';

const turbulence=`
  uniform float clock, weight;
  varying vec2 coord;
  float hash(vec2 p){return fract(sin(dot(p,vec2(47.23,97.53)))*7821.21);}
  float noise(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }
  float clouds(vec2 p){
    return .5*noise(p)+.27*noise(p*2.7)+.16*noise(p*5.9)+.07*noise(p*15.);
  }
  float stars(vec2 p){
    float h=hash(floor(p));
    vec2 q=fract(p)-.5;
    return step(.915,h)*exp(-dot(q,q)*72.)*(.75+.5*sin(h*75.+clock*2.));
  }
`;
const veil=turbulence+`
  uniform float aspect, flare;
  void main(){
    vec2 p=coord-.5;
    // The centre is clear glass. Only the outer edge of the view catches light.
    float edge=smoothstep(.33,.52,max(abs(p.x),abs(p.y)));
    p.x*=aspect;
    float mist=clouds(4.*p+clock*.05);
    vec3 c=mix(vec3(.02,.21,.58),vec3(.31,.12,.5),mist);
    gl_FragColor=vec4(edge*(weight*(c*mist*.38+stars(p*46.+clock*.15)*.46)+flare*.5),1.);
  }`;
export const breach=turbulence+`
  uniform float seed;
  void main(){
    vec2 p=coord*2.-1.;
    float y=p.y, t=clock*.32+seed;
    float end=max(0.,1.-abs(y)*1.12);
    float taper=pow(end,.84);
    // Tension runs lengthwise. Only the two frayed lips move independently.
    float bend=.26*sin(3.3*y+seed)+.08*sin(7.*y+seed)+.025*sin(t+y*11.);
    float x=p.x-bend;
    float shear=.038*(noise(vec2(21.*y,seed))-.5)+.065*(noise(vec2(y*6.,seed))-.5);
    float width=weight*taper*(.57+.065*sin(t+y*5.));
    float seam=abs(x+shear)-width;
    float d=abs(seam);
    vec2 q=vec2(x,y);
    float a=atan(q.y,q.x)+.7*length(q)-t*.31;
    vec2 spiral=vec2(cos(a),sin(a))*length(q);
    float neb=clouds(spiral*5.+seed);
    float stream=exp(-10.*abs(spiral.y+.45*(neb-.5)));
    vec3 space=mix(vec3(.002,.003,.021),vec3(.22,.037,.55),neb*neb);
    space+=vec3(.04,.63,1.3)*stream*neb*neb;
    space+=stars(spiral*26.+seed)*vec3(1.4,1.9,2.);
    // Folded strips of sky catch warm light on one lip and cold on the other.
    vec3 hue=mix(vec3(.16,.62,1.6),vec3(1.4,.24,.055),smoothstep(-.03,.03,x));
    float grain=noise(vec2(y*44.-t*3.,seed+seam*13.));
    float fold=seam-.06*taper*(1.2+.75*sin(y*11.+seed+t));
    float edge=exp(-d*97.)+exp(-abs(fold)*140.)*.49;
    float split=abs(seam-.24*taper*(.54+.46*sin(y*8.+seed)));
    float thread=exp(-split*185.)*smoothstep(.35,.69,grain);
    vec3 plasma=hue*(.78+grain)*exp(-d*15.)+vec3(2.5,2.1,1.8)*edge+hue*thread;
    vec3 color=space+plasma;
    float alpha=max(1.-smoothstep(-.012,.025,seam),max(thread,exp(-d*7.5)+edge));
    gl_FragColor=vec4(color,min(1.,alpha)*smoothstep(0.,.08,end)*smoothstep(.0,.1,weight));
  }`;

// World-space fissures double as launch points for the creatures.
export const market=new T.Vector3(70,1,22);
export const tears=[[61,25,21,-.48],[51,32,29,.6],[88,63,100,-.75],[-76,55,58,.35],[57,74,281,-.29]];
export const drops=[38.15,38.84,39.56,40.36,41.15];
export function fracture(scene,camera){
  const quad=new T.PlaneGeometry(1,1);
  function layer(shader,screen,seed){
    const mat=new T.ShaderMaterial({
      transparent:true,depthTest:!screen,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
      blending:screen?T.AdditiveBlending:T.NormalBlending,
      uniforms:{clock:{value:0},weight:{value:0},aspect:{value:1},flare:{value:0},seed:{value:seed}},
      vertexShader:`varying vec2 coord;
        void main(){coord=uv;gl_Position=${screen?'vec4(position.xy*2.,0.,1.)':'projectionMatrix*modelViewMatrix*vec4(position,1.)'};}`,
      fragmentShader:shader
    });
    const m=new T.Mesh(quad,mat);
    m.frustumCulled=false;m.visible=false;m.renderOrder=screen?9999:1;
    scene.add(m);return m;
  }
  const film=layer(veil,true,0);
  const cuts=tears.map(([x,y,z],i)=>{
    const m=layer(breach,false,i*13.123);m.position.set(x,y,z);return m;
  });
  // Detached facets travel in front of the openings, with a little parallax.
  const glass=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({transparent:true,opacity:.82,depthWrite:false}),cuts.length*28);
  const piece=new T.Object3D(),color=new T.Color();
  glass.frustumCulled=false;glass.renderOrder=2;glass.visible=false;
  scene.add(glass);
  function update(t,flash,sequence=0,storm=0,seal=1){
    glass.count=0;
    const s=T.MathUtils.smoothstep;
    const weight=s(t,15.2,17.1)*(1-s(t,36,39));
    const u=film.material.uniforms;
    film.visible=weight>0;
    u.weight.value=weight*(1-.68*s(t,15,18)+.46*s(t,31,34));
    u.clock.value=t;u.aspect.value=camera.aspect;u.flare.value=flash;
    cuts.forEach((m,i)=>{
      const remote=i>=2;
      const a=remote?sequence-(i-2)*3:t-31.75-i*.38;
      const size=s(a,0,1.28)*(.74+.26*s(a,1,2.4))*(remote?seal:1-s(t,drops[i]-.35,drops[i]+.9));
      m.visible=size>0;
      if(!m.visible)return;
      m.lookAt(camera.position);m.rotateZ(tears[i][3]);
      const height=[22,29,63,48,74][i]*size;
      m.scale.set(height*.78,height,1);
      m.material.uniforms.clock.value=t+sequence+storm;
      const open=s(a,.25,2.15);
      m.material.uniforms.weight.value=open;
      for(let j=0;j<28;j++){
        const life=(a*.34+j*.618)%1, side=j%2?1:-1;
        const y=Math.sin(j*79.43)*.34;
        const bend=.13*Math.sin(6.6*y+i*13.123);
        const x=bend+side*open*(.31*(1-2*Math.abs(y))+life*.32);
        piece.position.set(x*m.scale.x,y*height,life*2).applyQuaternion(m.quaternion).add(m.position);
        piece.rotation.set(t+j,j*3.7,side*t*.39+j);
        const len=Math.sin(life*Math.PI)*size*open*(.12+.19*(j%4));
        piece.scale.set(len*.21,len,len*.31);
        piece.updateMatrix();
        glass.setMatrixAt(glass.count,piece.matrix);
        glass.setColorAt(glass.count++,color.setHex(j%3===0?0x393058:side<0?0x91eeff:0xffcc8e));
      }
    });
    glass.visible=glass.count>0;
    glass.instanceMatrix.needsUpdate=true;
    if(glass.instanceColor)glass.instanceColor.needsUpdate=true;
  }
  return update;
}
