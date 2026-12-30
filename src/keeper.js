import * as T from 'three';
import {keeperSpeech} from './voice.js';

// Local +Z faces the courtyard. The same star field spans every joint.
export function createKeeper(sky) {
  // The portrait exists only in the sky shader. Terrain, rooftops and fog
  // remain in front, even if the story camera moves through the courtyard.
  const scene = new T.Scene();
  const lens = new T.OrthographicCamera(-5, 5, 5, -5, 0.1, 40);
  lens.position.set(0, 1.35, 16);
  const atlas = new T.WebGLRenderTarget(1280, 1280);
  sky.portrait.value = atlas.texture;

  const root = new T.Group();
  const body = new T.Group();

  const chestRegalia = new T.Group();
  const dial = new T.Group();
  root.name = 'Keeper of Time';
  root.rotation.x = 0.09;
  body.add(chestRegalia);
  root.add(body, dial);
  scene.add(root);
  dial.position.set(0, 2.7, -1.25);

  const time = { value: 0 };
  const inverse = { value: new T.Matrix4() };
  const night = new T.ShaderMaterial({
    uniforms: { time, inverseRoot: inverse },
    vertexShader: `
      uniform mat4 inverseRoot;
      varying vec3 p,N,V;
      void main(){
        p=(inverseRoot*modelMatrix*vec4(position,1.)).xyz;
        N=normalMatrix*normal;
        vec4 v=modelViewMatrix*vec4(position,1.);
        V=-v.xyz;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader: `
      varying vec3 p,N,V;
      uniform float time;
      float hash(vec2 x){return fract(sin(dot(x,vec2(41.37,73.19)))*4719.43);}
      float noise(vec2 x){
        vec2 i=floor(x), f=fract(x);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec2 q=p.xy+vec2(.1*p.z,time*.045);
        float a=noise(q*1.7)+.52*noise(q*4.3)+.24*noise(q*13.)+.12*noise(q*39.);
        float fog=pow(max(0.,a-.56),2.);
        float lane=sin(q.y*2.-q.x*1.5+a*3.);
        vec3 col=vec3(.009,.008,.055)+fog*mix(vec3(.55,.07,1.4),vec3(.01,.8,1.6),lane*.5+.5);
        vec2 s=q*9.;
        float seed=hash(floor(s));
        vec2 star=fract(s)-.5;
        col+=step(.68,seed)*exp(-dot(star,star)*74.)*(1.6+sin(time*2.+seed*64.));
        float rim=pow(max(0.,1.-abs(dot(normalize(N),normalize(V)))),2.4);
        gl_FragColor=vec4(col*(.42+.68*max(0.,dot(normalize(N),normalize(vec3(-.5,.8,.6)))))+rim*vec3(.18,.68,1.45),1.);
      }`,
  });

  const light = (r, g, b) => new T.MeshBasicMaterial({ color: new T.Color(r, g, b), fog: false });
  const gold = light(2.2, 1.04, 0.27);
  const sun = light(5, 4, 1.9);
  const ice = light(0.42, 2.9, 5);
  const onyx = light(0.022, 0.014, 0.075);

  const gem = new T.OctahedronGeometry(1);
  const box = new T.BoxGeometry();

  function piece(parent, geo, mat, x, y, z, w = 1, h = w, d = w, angle = 0) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    m.rotation.z = angle;
    parent.add(m);
    return m;
  }
  function hoop(parent, r, width, mat, x, y, z) {
    return piece(parent, new T.TorusGeometry(r, width, 6, 144), mat, x, y, z);
  }

  for (const r of [1.68, 2.13, 2.25, 2.85]) hoop(dial, r, r === 2.13 ? 0.031 : 0.011, r === 2.85 ? ice : gold, 0, 0, 0);
  for (let i = 0; i < 60; i++) {
    const a = (i * Math.PI) / 30;
    const major = i % 5 === 0;
    piece(dial, major ? gem : box, major ? sun : gold, -1.94 * Math.sin(a), 1.94 * Math.cos(a), 0, major ? 0.078 : 0.018, major ? 0.23 : 0.1, 0.022, a);
    if (major) piece(dial, gem, gold, -2.85 * Math.sin(a), 2.85 * Math.cos(a), 0, 0.082, 0.32, 0.05, a);
  }
  const orbit = hoop(root, 4.4, 0.014, ice, 0, 0.4, 0);
  orbit.rotation.x = 1.35;

  // Each row describes a cross section from the waist up. Extra folds
  // catch the light along the collarbones, sternum and abdominal wall.
  const bronze=new T.MeshStandardMaterial({color:0xd18843,metalness:.72,roughness:.32,emissive:0x36170b,side:T.DoubleSide});
  const slate=new T.MeshStandardMaterial({color:0x242442,metalness:.52,roughness:.37,side:T.DoubleSide});
  const steel=new T.MeshStandardMaterial({color:0x52658b,metalness:.53,roughness:.32,side:T.DoubleSide});
  const key=new T.DirectionalLight(0xffdca3,4.3);
  key.position.set(-4,5,4);
  const back=new T.DirectionalLight(0x659fff,6);
  back.position.set(4,2,-2);
  scene.add(key,back,new T.HemisphereLight(0xc5dbff,0x995581,1.3));
  function geometry(parent,mat,v,idx){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(v,3));
    g.setIndex(idx);g.computeVertexNormals();
    return piece(parent,g,mat,0,0,0);
  }
  // Interpolate dimensions along height. Limit tangents at muscle peaks
  // so the surface stays inside its fitted armor even on uneven rings.
  function smoothProfile(rows){
    const profile=rows.map(([y,w,d,z=0])=>[y,w,d,z]);
    const slopes=profile.slice(1).map((b,i)=>{
      const a=profile[i];
      return b.map((value,k)=>(value-a[k])/(b[0]-a[0]));
    });
    const tangent=profile.map((row,i)=>row.map((_,k)=>{
      const left=(slopes[i-1]??slopes[i])[k];
      const right=(slopes[i]??slopes[i-1])[k];
      return left*right>0 ? 2*left*right/(left+right) : 0;
    }));
    const rings=[];
    for(let i=0;i<profile.length-1;i++){
      const a=profile[i],b=profile[i+1],dy=b[0]-a[0];
      for(let step=0;step<8;step++){
        const t=step/8,u=1-t;
        rings.push(a.map((value,k)=>value+(b[k]-value)*t*t*(3-2*t)
          +dy*t*u*(u*tangent[i][k]-t*tangent[i+1][k])));
      }
    }
    rings.push(profile[profile.length-1]);
    return rings;
  }
  function sculpt(parent,mat,rows,relief=()=>0){
    const skin=mat===night;
    const v=[],idx=[],n=skin?128:64;
    if(skin)rows=smoothProfile(rows);
    rows.forEach(([y,w,d,z=0],j)=>{
      for(let i=0;i<n;i++){
        const a=i*2*Math.PI/n,x=Math.sin(a),f=Math.cos(a);
        v.push(w*x,y,z+f*d+Math.max(0,f)*relief(x,y,a));
        const k=j*n+i,l=j*n+(i+1)%n;
        if(j)idx.push(k-n,l-n,k,k,l-n,l);
      }
    });
    return geometry(parent,mat,v,idx);
  }
  // Hammered panels have an explicit raised ridge and a contrasting rolled edge.
  function panel(parent,mat,s,points,ridge,trim=bronze){
    const v=[s*ridge[0],ridge[1],ridge[2]],idx=[];
    const edge=points.map(([x,y,z])=>new T.Vector3(s*x,y,z));
    // Keep mirrored faces oriented toward the portrait camera.
    if(edge.reduce((sum,p,i)=>{
      const q=edge[(i+1)%edge.length];
      return sum+p.x*q.y-p.y*q.x;
    },0)<0)edge.reverse();
    edge.forEach((p,i)=>{v.push(p.x,p.y,p.z);idx.push(0,i+1,(i+1)%edge.length+1)});
    geometry(parent,mat,v,idx);
    if(trim)cord(parent,trim,.014,[...edge,edge[0]],true);
  }
  function cord(parent,mat,width,path,straight=false){
    const coords=path.map(p=>p.isVector3?p:new T.Vector3(...p));
    const line=new T.CurvePath();
    if(straight)for(let i=1;i<coords.length;i++)line.add(new T.LineCurve3(coords[i-1],coords[i]));
    else line.add(new T.CatmullRomCurve3(coords));
    return piece(parent,new T.TubeGeometry(line,36,width,6),mat,0,0,0);
  }
  sculpt(body,night,[
    [-1,1,.54],[0,.91,.56],[.45,.84,.5],[.85,.91,.55],[1.18,1.04,.6],
    [1.45,1.22,.69],[1.67,1.41,.76],[1.83,1.51,.8],[2.12,1.64,.86],
    [2.32,1.71,.79],[2.49,1.65,.71],[2.59,1.47,.63],[2.71,1.01,.49],
    [2.89,.59,.42],[3.14,.43,.38],[3.48,.39,.36]
  ],(x,y)=>.115*Math.sin(Math.abs(x)*4.6)*Math.exp(-((y-2.07)**2)/.21)-.085*Math.exp(-x*x*112));
  const head=new T.Group();
  body.add(head);
  head.position.set(0,3.77,.17);
  sculpt(head,night,[[-.8,.045,.15,.25],[-.73,.23,.33,.15],[-.54,.41,.43,.08],
    [-.2,.56,.52],[.06,.6,.51],[.31,.58,.51],[.58,.47,.45],[.76,.21,.19],[.79,.01,.01]]);
  // A sealed backing stays behind the moving chin plates at full extension.
  const gaze=light(.42,2.9,5);
  const jaw=new T.Group(),resonance=light(.04,.16,.22);
  head.add(jaw);
  let opening=0,emphasis=0,previousTime=0;
  const arms=[];
  for(const s of [-1,1]){
    // The eye socket is recessed between the brow and cheek guard.
    panel(head,slate,s,[[0,.15,.62],[.55,.27,.34],[.54,-.16,.39],[.12,-.27,.59]],[.24,0,.54],null);
    panel(head,gaze,s,[[.072,-.01,.645],[.23,.05,.619],[.46,.085,.51],[.31,-.015,.57],[.18,-.05,.62]],[.23,.015,.67],null);
    piece(head,gem,sun,.226*s,.013,.68,.022,.062,.028);
    panel(head,bronze,s,[[0,.08,.7],[.16,.31,.62],[.7,.49,.24],[.52,.14,.49],[.21,.095,.62]],[.32,.24,.66],gold);
    panel(head,steel,s,[[.12,-.12,.606],[.54,.01,.44],[.47,-.39,.4],[.22,-.66,.46],[.27,-.34,.55]],[.38,-.22,.6]);
    panel(head,onyx,s,[[0,-.16,.65],[.27,-.29,.55],[.21,-.64,.52],[0,-.82,.46]],[.09,-.47,.62],null);
    panel(head,slate,s,[[0,-.16,.68],[.24,-.29,.59],[.23,-.34,.59],[0,-.44,.69]],[.09,-.32,.685]);
    panel(head,resonance,s,[[0,-.44,.68],[.23,-.34,.58],[.2,-.48,.56],[0,-.59,.65]],[.1,-.45,.65],null);
    panel(jaw,slate,s,[[0,-.44,.70],[.23,-.34,.60],[.2,-.64,.56],[0,-.82,.51]],[.09,-.57,.67]);
    panel(head,bronze,s,[[0,.23,.695],[.11,-.24,.61],[0,-.33,.73]],[.035,-.16,.76],null);
    for(let j=0;j<2;j++)cord(jaw,gold,.012,[[s*.05,-.52-j*.09,.693-j*.022],[s*.15,-.47-j*.09,.647],[s*.215,-.43-j*.09,.605]]);
    // Twin swept crown blades, pierced ear pendants and temple filaments.
    panel(head,slate,s,[[.04,.3,.63],[.44,.73,.38],[.89,1.31,-.08],[.69,.5,.23],[.39,.29,.56]],[.49,.71,.53]);
    panel(head,bronze,s,[[.49,.14,.42],[1.07,.89,-.14],[.81,.16,.15],[.52,-.34,.32]],[.68,.19,.38]);
    hoop(head,.134,.022,bronze,s*.61,-.36,.3);
    piece(head,gem,ice,s*.61,-.6,.3,.044,.14,.05);
    for(let j=0;j<4;j++)cord(head,j===0?gold:steel,.02,[[.5*s,.21,.1],[s*(.7+j*.05),-.3,.04],[s*(.73+j*.09),-.82,-.18],[s*(1.1+j*.17),-1.4,-.48]]);
    const arm=new T.Group();
    arm.position.set(s*1.57,2.33,0);
    body.add(arm);arms.push({arm,s});
    sculpt(arm,night,[[-2.9,.24,.27],[-2.25,.37,.36],[-1.88,.46,.42],[-1.44,.31,.34],[-1.12,.42,.39],[-.71,.51,.5],[-.39,.49,.5],[0,.54,.54],[.27,.4,.4],[.35,.06,.06]],(x,y)=>.055*Math.cos(7*x+y*2));
    for(let i=0;i<3;i++){
      const y=-.65-.16*i;
      sculpt(arm,i===1?steel:bronze,[[y,.54,.53],[y+.04,.59,.57],[y+.12,.55,.54]]);
    }
    // A beveled vambrace follows the elbow as the Keeper breathes.
    sculpt(arm,slate,[[-2.81,.3,.32],[-2.18,.46,.43],[-1.88,.52,.48],[-1.73,.48,.46]]);
    for(const y of [-1.85,-1.76]){
      sculpt(arm,bronze,[[y,.51,.49],[y+.028,.539,.51],[y+.055,.51,.49]]);
    }
    panel(arm,steel,s,[[0,-1.5,.39],[.36,-1.95,.39],[.18,-2.52,.35],[0,-2.76,.35],[-.21,-2.12,.44]],[.07,-1.99,.59]);
    piece(arm,gem,ice,s*.067,-1.98,.595,.06,.19,.042);
    // Overlapping shoulder plates flare out from the neck, above the upper arm.
    for(let j=0;j<4;j++){
      const x=1.04+j*.225,y=2.66-.13*j,z=.58-.065*j;
      panel(chestRegalia,j%2?steel:slate,s,[[x-.15,y+.06,z],[x+.54,y+.25,z-.16],
        [x+1.16,y+.47,z-.52],[x+.76,y-.09,z-.1],[x+.3,y-.36,z+.12]],
        [x+.49,y+.01,z+.2]);
      cord(chestRegalia,j===0?gold:bronze,.021,[[s*x,y+.06,z+.035],[s*(x+.5),y+.15,z+.04],[s*(x+1.1),y+.43,z-.47]]);
    }
    // Scalloped ribs surrounding the star field and an inlaid gorget.
    for(let j=0;j<4;j++){
      const y=1.43-j*.3,x=1.22-j*.097,z=.84-j*.061;
      panel(chestRegalia,j%2?slate:steel,s,[[.018,y,z],[x,y+.43,z-.39],[x-.18,y-.06,z-.22],[.02,y-.31,z-.02]],[.54,y-.015,z+.033]);
    }
    for(let j=0;j<3;j++)cord(chestRegalia,j===1?bronze:gold,j===1?.044:.014,
      [[0,1.43+j*.093,1.02],[s*.65,1.61+j*.095,.895],[s*1.18,2.04+j*.08,.73],[s*1.55,2.57,.52]]);
    panel(chestRegalia,slate,s,[[0,2.48,.89],[.58,2.86,.45],[1.47,3.16,.12],[1.1,2.58,.62],[.48,2.26,.95]],[.62,2.61,.85]);
    cord(chestRegalia,ice,.016,[[.12*s,2.46,.95],[.62*s,2.69,.85],[1.29*s,3.04,.24]]);
    // Pleated mantle behind the arms.
    const v=[],idx=[];
    for(let j=0;j<=16;j++)for(let i=0;i<=32;i++){
      const u=i/32,t=j/16;
      v.push(s*(.54+1.52*u+t*(.48+1.2*u)),2.65-4.5*t-.42*u,-.62+.19*Math.cos(u*36+t*2)-t*.47);
      const a=j*33+i;
      if(i&&j)idx.push(a-34,a-33,a,a-34,a,a-1);
    }
    geometry(body,slate,v,idx);
  }
  piece(head,gem,bronze,0,.63,.51,.213,.85,.22);
  piece(head,gem,ice,0,.47,.743,.072,.246,.05);
  const clock=new T.Group();chestRegalia.add(clock);clock.position.set(0,1.98,1.03);
  piece(clock,new T.CylinderGeometry(.49,.49,.12,48).rotateX(Math.PI/2),onyx,0,0,0);
  for(const r of [.5,.447,.354])hoop(clock,r,r===.5?.045:.014,r===.354?ice:bronze,0,0,.07);
  for(let j=0;j<24;j++){
    const a=j*Math.PI/12;
    piece(clock,box,gold,.4*Math.sin(a),.4*Math.cos(a),.077,.014,j%3?.033:.07,.02,-a);
  }
  for(const s of [-1,1])piece(clock,new T.ConeGeometry(.17,.24,6),sun,0,s*.127,.12,1,1,1,s>0?Math.PI:0);
  const stars = new Float32Array(2100);
  for (let i = 0; i < stars.length; i += 3) {
    const a = i * 2.4;
    const r = 3 + Math.random() * 7;
    stars.set([Math.cos(a) * r, Math.sin(a) * r, Math.random() * 5 - 3], i);
  }
  const dust = new T.Points(
    new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(stars, 3)),
    new T.PointsMaterial({
      color: 0xbafaff,
      size: 0.38,
      fog: false,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    })
  );
  root.add(dust);


  function render(renderer) {
    if (!root.visible) return;
    const previous = renderer.getRenderTarget();
    const alpha = renderer.getClearAlpha();
    const bg = renderer.getClearColor(new T.Color());
    renderer.setRenderTarget(atlas);
    renderer.setClearColor(0, 0);
    renderer.render(scene, lens);
    renderer.setRenderTarget(previous);
    renderer.setClearColor(bg, alpha);
  }

  function show(t, amount,returning=false) {
    sky.presence.value = amount;
    root.visible = amount > 0;
    if (!root.visible) {opening=emphasis=previousTime=0;return;}
    const dt=T.MathUtils.clamp(t-previousTime,0,.1);
    previousTime=t;
    const amplitude=keeperSpeech();
    opening=T.MathUtils.damp(opening,amplitude,amplitude>opening?38:21,dt);
    emphasis=T.MathUtils.damp(emphasis,opening,6,dt);
    // The return performance starts at 17.45 on this clock. The rebuke
    // subsides at “Easy. Breathe.” and the last warning gets a smaller accent.
    const ease=T.MathUtils.smoothstep;
    const anger=returning
      ? ease(t,16.4,17.6)*(1-ease(t,22.8,24.4))+.32*ease(t,31.5,32.6)
      : .38*ease(t,17,18.5)+.34*ease(t,19.4,20.5)+.28*ease(t,26.9,27.8);
    const calm=returning?ease(t,23,25)*(1-ease(t,31,32.7)):0;
    const stress=anger*(.64+.36*emphasis);
    gaze.color.setRGB(.42+anger*4.8,2.9-anger*2.65,5-anger*4.94);
    jaw.rotation.x=(.16+.08*anger)*opening;
    jaw.position.set(0,-.046*opening,.115*opening);
    resonance.color.copy(gaze.color).multiplyScalar(.055+.72*opening);
    time.value = t;
    root.position.y = 0.055 * Math.sin(t * 1.1);
    dust.rotation.z = -t * 0.048;
    dial.rotation.z = t * 0.095;
    orbit.rotation.y = 0.24 * Math.sin(t * 0.6);
    const lift=T.MathUtils.smoothstep(t,17,22);
    body.rotation.y=.065*Math.sin(t*.68);
    body.rotation.x=.037*emphasis+.105*stress-.035*calm;
    body.scale.y=1+.007*Math.sin(t*1.68);
    head.rotation.set(.11+.13*stress-.06*calm+.065*Math.sin(t*1.4)-.11*lift+.115*emphasis+.045*(opening-emphasis),
      (.16-.12*anger)*Math.sin(t*.93)+.08*emphasis*Math.sin(t*2.3),.03*Math.cos(t*.68)+.105*calm);
    clock.rotation.z=.055*Math.sin(t);
    for(const {arm,s} of arms)arm.rotation.z=s*(.22+.29*lift+.19*stress-.21*calm+.038*Math.sin(t*1.5+s));
    root.updateMatrixWorld(true);
    inverse.value.copy(root.matrixWorld).invert();
  }

  return { show, render };
}
