import * as T from 'three';

// A single branching crack atlas feeds the warning, blast crater and fading scars.
function fractureTexture(){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const c=canvas.getContext('2d');
  c.translate(256,256);
  const pit=c.createRadialGradient(0,0,12,0,0,240);
  pit.addColorStop(0,'#100909');pit.addColorStop(.45,'#21151bec');
  pit.addColorStop(.75,'#1e10117d');pit.addColorStop(1,'#12070500');
  c.fillStyle=pit;c.fillRect(-256,-256,512,512);
  for(let j=0;j<21;j++){
    c.rotate(Math.PI*2/21);
    const length=170+Math.random()*75;
    c.beginPath();c.moveTo(0,0);
    for(let i=1;i<=10;i++){
      const x=i*length/10,y=(Math.random()-.5)*23;
      c.lineTo(x,y);
      if(i===4||i===7){
        c.lineTo(x+19,y-18);c.lineTo(x+26,y-14);c.lineTo(x+44,y-31);c.moveTo(x,y);
      }
    }
    for(const [w,tint] of [[11,'#1e1314'],[5,'#ec4417'],[2,'#ffde72']]){
      c.strokeStyle=tint;c.lineWidth=w;c.stroke();
    }
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  return map;
}

export function faultline(scene){
  const map=fractureTexture(),plane=new T.PlaneGeometry(2,2),s=T.MathUtils.smoothstep;
  const scars=Array.from({length:5},()=>{
    const m=new T.Mesh(plane,new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
    m.rotation.x=-Math.PI/2;m.visible=false;m.userData.noCull=true;
    scene.add(m);return m;
  });
  const slabs=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),
    new T.MeshStandardMaterial({color:0x644532,roughness:.93,flatShading:true}),48);
  slabs.userData.noCull=true;slabs.frustumCulled=false;slabs.visible=false;
  scene.add(slabs);
  const dummy=new T.Object3D();
  let next=0;
  function mark(p,force,warning=false){
    const m=warning?scars[0]:scars[1+next++%4];
    m.position.copy(p);m.position.y+=.04;
    m.rotation.z=Math.random()*6.28;m.visible=true;
    Object.assign(m.userData,{age:0,warning,radius:warning?9:8.5*force});
    if(!warning&&force>1.3)scars[0].visible=false;
  }
  function update(dt){
    slabs.visible=false;
    for(const m of scars){
      if(!m.visible)continue;
      const state=m.userData,t=state.age+=dt;
      const life=state.warning?1.15:8;
      if(t>=life){m.visible=false;continue}
      m.scale.setScalar(state.radius*(.38+.62*s(t,0,state.warning?.58:.27)));
      m.material.opacity=1-s(t,life*.66,life);
      m.material.color.setScalar(state.warning?1.4+.6*Math.sin(t*23):.18+2.1*Math.exp(-t*2));
      if(t>2.1 || state.warning || state.radius<11)continue;
      slabs.visible=true;
      for(let i=0;i<48;i++){
        const a=i*2.39996,r=(.44+.32*(i%7)/7)*state.radius;
        const h=Math.max(0,t-i%6*.024),size=.5+(i%5)*.2;
        const lift=Math.max(0,(8+i%8)*h-10*h*h);
        const distance=r+Math.min(1.4,h)*(2+i%3);
        dummy.position.set(m.position.x+distance*Math.cos(a),m.position.y+lift-.5*s(t,1.4,2.1),m.position.z+distance*Math.sin(a));
        dummy.rotation.set(a+h*3,a,h*(i%5-2));
        dummy.scale.set(1.6,.52,1).multiplyScalar(size*(1-s(t,1.4,2.1)));
        dummy.updateMatrix();slabs.setMatrixAt(i,dummy.matrix);
      }
      slabs.instanceMatrix.needsUpdate=true;
    }
  }
  return {mark,update,reset(){slabs.visible=false;for(const m of scars)m.visible=false}};
}
