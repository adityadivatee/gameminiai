import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// A toran strung between sandstone posts. The cords and lamp fittings share
// geometry across the avenue, while the free cloth edges move in the wind.
export function decorateRajpath(scene, stone, trim, brass, time, addCollider) {
  const ink = new THREE.MeshStandardMaterial({color: 0x342038});
  const light = new THREE.MeshStandardMaterial({color: 0xff632d, emissive: 0xff6614});
  const fabric = new THREE.MeshStandardMaterial({ name:'fabric',side: THREE.DoubleSide, vertexColors: true});
  fabric.onBeforeCompile = shader => {
    shader.uniforms.windTime = time;
    shader.vertexShader = 'uniform float windTime;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       float wave = sin(windTime * 2.6 + position.x * 1.8 + modelMatrix[3].z);
       transformed.z += uv.y * (0.14 + 0.23 * wave);
       transformed.y += uv.y * wave * wave * 0.06;`
    );
  };
  const pieces = new Map();
  function add(mat, geo, x, y, z = 0) {
    if (!pieces.has(mat)) pieces.set(mat, []);
    pieces.get(mat).push(geo.translate(x, y, z));
  }
  const box = (w,h,d) => new THREE.BoxGeometry(w,h,d);
  const drum = (a,b,h) => new THREE.CylinderGeometry(a,b,h,8);
  const span = 8.65;
  for (const x of [-span, span]) {
    add(stone, box(1.16,0.44,1.16), x,0.46);
    add(trim, drum(0.48,0.62,1.15), x,1.24);
    add(stone, drum(0.27,0.37,4.94), x,4.14);
    for (const y of [0.77,1.78,2.04,5.86,6.48]) add(brass, drum(0.45,0.45,0.14),x,y);
    add(trim, drum(0.64,0.32,0.39),x,6.24);
    add(stone, box(1.45,0.19,1.45),x,6.59);
    add(light, drum(0.32,0.38,0.74),x,7.04);
    add(ink, drum(0.12,0.84,0.52),x,7.66);
    add(brass, new THREE.SphereGeometry(0.16,10,8),x,7.99);
  }
  const height = x => 4.83 + 1.48 * (x/span)**2;
  const points = Array.from({length:41}, (_,i) => {
    const x = (i/20-1)*span;
    return new THREE.Vector3(x,height(x),0);
  });
  add(ink, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),40,0.034,5),0,0);
  const pos = [], colors = [], uv = [];
  function triangle(x, color, ...vertices) {
    const tint = new THREE.Color(color);
    for (const [dx,dy,z] of vertices) {
      pos.push(x+dx,height(x+dx)-dy,z);
      uv.push(0,dy);
      colors.push(tint.r,tint.g,tint.b);
    }
  }
  for (let i=-12;i<=12;i++) {
    const x = i*0.65, y = height(x);
    if (i%4 === 0) {
      add(ink,drum(0.022,0.022,0.35),x,y-0.16);
      add(light,drum(0.22,0.34,0.31),x,y-0.48);
      add(light,drum(0.34,0.19,0.37),x,y-0.82);
      for (const [dy,r] of [[0.32,0.24],[0.64,0.35],[1,0.2]]) add(brass,drum(r,r,0.064),x,y-dy);
      add(trim,drum(0.035,0.079,0.31),x,y-1.18);
    } else {
      const length = i%2 ? 0.71 : 0.95;
      const color = i%2 ? (i%4 === 1 || i%4 === -3 ? 0xe32f42 : 0xff9823) : 0x008997;
      triangle(x,color,[-0.30,0,0],[0.30,0,0],[0,length,0]);
      for (const s of [-1,1]) {
        const z = 0.008*s;
        triangle(x,0xffdc7e,[-0.275,0.06,z],[0.275,0.06,z],[0,length*0.89,z]);
        triangle(x,color,[-0.209,0.1,z*2],[0.209,0.1,z*2],[0,length*0.74,z*2]);
        triangle(x,0xffea9a,[-0.075,0.22,z*3],[0.075,0.22,z*3],[0,0.41,z*3]);
      }
    }
  }
  const flags = new THREE.BufferGeometry();
  flags.setAttribute('position', new THREE.Float32BufferAttribute(pos,3));
  flags.setAttribute('color', new THREE.Float32BufferAttribute(colors,3));
  flags.setAttribute('uv', new THREE.Float32BufferAttribute(uv,2));
  flags.computeVertexNormals();
  const arch = new THREE.Group();
  arch.add(new THREE.Mesh(flags,fabric));
  for (const [material,parts] of pieces) {
    const mesh = new THREE.Mesh(mergeGeometries(parts),material);
    mesh.castShadow = mesh.receiveShadow = true;
    arch.add(mesh);
  }
  for (const z of [-9,11,32.9,85,114,152]) {
    const row = arch.clone();
    row.position.z = z;
    scene.add(row);
    row.userData.breakable='arch';
    row.cityParts=[-span,span].map(x=>addCollider(x,z,1.12,1.12,8.1,true));
    row.cityParts.push({minX:-span,maxX:span,minZ:z-.3,maxZ:z+.3,minY:5,maxY:8});
  }
  const brightness=[.45,1.15,2.2,3.1];
  return (a,b=a,f=0)=>{ light.emissiveIntensity=brightness[a]+(brightness[b]-brightness[a])*f; };
}
