import * as T from 'three';

// Low polygon, cupped flowers with a two-sided calyx, stem and paired leaves.
export function plantFlowers(scene, flowers, wind, rand) {
  const points=[], colors=[];
  const tri=(a,b,c,shade)=>{
    points.push(...a,...b,...c);
    for(let i=0;i<3;i++)colors.push(...shade);
  };
  const green=[.1,.56,.17], honey=[1,.83,.14];
  tri([-.012,0,0],[.012,0,0],[0,.28,0],green);
  for(const sign of [-1,1]) {
    tri([0,.07,0],[sign*.14,.17,.05],[sign*.04,.152,-.052],green);
    tri([0,.01,sign*.013],[0,.01,-sign*.013],[0,.28,0],green);
  }
  const tip=(a,r,h)=>[Math.cos(a)*r,h,Math.sin(a)*r];
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3;
    const l=tip(a-.56,.104,.306),r=tip(a+.56,.104,.306),peak=tip(a,.137,.323);
    tri([0,.255,0],l,peak,[1,.85,.91]);
    tri([0,.255,0],peak,r,[1,1,1]);
    tri([0,.326,0],tip(a,.057,.28),tip(a+Math.PI/3,.057,.28),honey);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  const petals=new T.MeshStandardMaterial({ name:'petals',roughness:.8,side:T.DoubleSide,vertexColors:true});
  petals.onBeforeCompile=shader=>{
    shader.uniforms.breeze=wind;
    shader.vertexShader='uniform float breeze;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`#include <begin_vertex>
      transformed.x += position.y*.13*sin(breeze*2.1+instanceMatrix[3].z*1.8+instanceMatrix[3].x);`);
    shader.vertexShader=shader.vertexShader.replace('#include <color_vertex>',`
      #include <color_vertex>
      if(color.g < .84) vColor.xyz=color;
    `);
  };
  const cells=new Map(),dummy=new T.Object3D();
  for(const f of flowers){
    const cell=Math.floor(f[0]/72)+':'+Math.floor(f[2]/72);
    if(!cells.has(cell))cells.set(cell,[]);
    cells.get(cell).push(f);
  }
  for(const list of cells.values()){
    const group=new T.InstancedMesh(geometry,petals,list.length);
    list.forEach(([x,y,z,color],i)=>{
      dummy.position.set(x,y,z);
      dummy.rotation.set((rand()-.5)*.86,rand()*6.28,(rand()-.5)*.86);
      dummy.scale.setScalar(.76+rand()*.62);
      dummy.updateMatrix();
      group.setMatrixAt(i,dummy.matrix);
      group.setColorAt(i,new T.Color(color));
    });
    group.receiveShadow=true;
    scene.add(group);
  }
}
