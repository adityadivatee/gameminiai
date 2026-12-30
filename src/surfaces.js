import * as T from 'three';

// Metres per tile, normal strength and pigment contrast. Each family shares
// one set of textures across all districts and instanced copies.
const profiles={
  stone:[2.1,.78,36], clay:[1.45,.52,29], marble:[2.8,.17,15],
  wood:[1.35,.56,38], metal:[.74,.17,13], enamel:[.66,.09,8],
  fabric:[.36,.47,25], rubber:[.64,.43,20], leaf:[.5,.2,12], glass:[1.5,.024,3]
};
const tiles=new Map(), handled=new WeakSet();
const clampByte=v=>Math.max(0,Math.min(255,Math.round(v)));
function makeTiles(kind){
  if(tiles.has(kind))return tiles.get(kind);
  const size=256,count=size*size, relief=new Float32Array(count);
  let seed=173;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const smooth=t=>t*t*(3-2*t);
  // Periodic value noise at several wavelengths, with anisotropic fibres.
  function layer(nx,ny,weight){
    const grid=Float32Array.from({length:nx*ny},()=>random()-.5);
    for(let y=0;y<size;y++){
      const v=y*ny/size,b=Math.floor(v),j=b*nx,k=((b+1)%ny)*nx,fy=smooth(v-b);
      for(let x=0;x<size;x++){
        const u=x*nx/size,a=Math.floor(u),e=(a+1)%nx,fx=smooth(u-a);
        const p=grid[j+a]+fx*(grid[j+e]-grid[j+a]);
        const q=grid[k+a]+fx*(grid[k+e]-grid[k+a]);
        relief[y*size+x]+=weight*(p+fy*(q-p));
      }
    }
  }
  layer(5,5,.65);layer(17,17,.42);
  if(kind==='wood'){layer(77,5,.75);layer(214,16,.61)}
  else if(kind==='metal'){layer(6,256,1);layer(17,110,.45)}
  else {layer(48,48,.47);layer(116,116,.4)}
  const tau=Math.PI*2;
  for(let i=0;i<count;i++){
    const x=(i%size)*tau/size,y=Math.floor(i/size)*tau/size;
    let f=relief[i];
    if(kind==='wood')f+=.22*Math.sin(23*x+Math.sin(3*y)+3*f);
    if(kind==='marble')f-=.8*Math.pow(Math.abs(Math.sin(3*x+2*y+f*2)),16);
    if(kind==='fabric')f=.36*(Math.sin(57*x)+Math.sin(57*y))+.19*f;
    if(kind==='clay')f+=.18*Math.sin(y*36+f);
    if(kind==='stone'&&random()<.035)f-=.4+random()*.36;
    relief[i]=f+(random()-.5)*(kind==='stone'||kind==='rubber' ? .42 : .18);
  }
  const color=new Uint8Array(4*count),normal=color.slice(),rough=color.slice();
  const contrast=profiles[kind][2];
  for(let i=0;i<count;i++){
    const x=i%size,j=i*4,h=relief[i];
    const dx=relief[i+(x?-1:size-1)]-relief[i+(x===size-1?1-size:1)];
    const dy=relief[(i+count-size)%count]-relief[(i+size)%count];
    const k=127/Math.hypot(1,dx,dy);
    const c=clampByte(255-contrast*(.36-h));
    color[j]=color[j+1]=color[j+2]=c;
    normal[j]=128+k*dx;normal[j+1]=128+k*dy;normal[j+2]=128+k;
    rough[j+1]=clampByte(232-60*h);
    color[j+3]=normal[j+3]=rough[j+3]=255;
  }
  function tile(data,name){
    const t=new T.DataTexture(data,size,size);
    t.name=kind+' '+name;
    t.wrapS=t.wrapT=T.RepeatWrapping;
    t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;
    t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;
    return t;
  }
  const set={map:tile(color,'pigment'),roughnessMap:tile(rough,'roughness'),normalMap:tile(normal,'normal')};
  set.map.colorSpace=T.SRGBColorSpace;
  tiles.set(kind,set);
  return set;
}

function family(m){
  const name=m.name.toLowerCase();
  if(/glass|window|glaz|water|^pane$/.test(name)||m.transmission>0||m.transparent&&m.roughness<.24)return 'glass';
  if(/wood|timber|teak|bark|louver|trunk|bamboo/.test(name))return 'wood';
  if(/marble|pietra|inlay|callig/.test(name))return 'marble';
  if(/fabric|silk|flagcloth|awning|canvas|burlap|rope/.test(name))return 'fabric';
  if(/rubber|tire|tyre/.test(name))return 'rubber';
  if(/leaf|leaves|foliage|flower|grass|ivy|petal|hedge|cypress|mosspatch|marigold|bougainvillea|lotus|turf|pine|padmat/.test(name))return 'leaf';
  if(/sandstone|basalt|stone|stucco|plaster|granite|mortar|concrete/.test(name))return 'stone';
  if(/tile|terracotta|pottery|clay|towerred/.test(name))return 'clay';
  if(m.metalness>.58||/steel|iron|brass|copper|gold|bronze/.test(name))return 'metal';
  if(m.roughness<.56)return 'enamel';
  return 'stone';
}

// Generate UVs only for new layers. The underlying painting, carvings,
// emissive maps and any original UV channels remain in their own space.
// Authored colour, tangent-space normal and linear roughness image sets.
const marketTiles=new Map();
const marketScale={brick:[2.1,.84],oak:[1.45,.53],brass:[.72,.26],canvas:[.37,.58],tile:[1.24,.61]};
function marketSet(kind){
  if(marketTiles.has(kind))return marketTiles.get(kind);
  const loader=new T.TextureLoader();
  function read(channel){
    const t=loader.load('./assets/market/'+kind+'-'+channel+'.png');
    t.name=kind+' '+channel;
    if(channel==='color')t.colorSpace=T.SRGBColorSpace;
    t.wrapS=t.wrapT=T.RepeatWrapping;
    t.anisotropy=4;
    return t;
  }
  const maps={map:read('color'),normalMap:read('normal'),roughnessMap:read('roughness')};
  marketTiles.set(kind,maps);
  return maps;
}

function finish(m){
  if(handled.has(m)||!m.isMeshStandardMaterial)return;
  handled.add(m);
  if(m.normalMap&&m.roughnessMap)return;
  if(m.blending===T.AdditiveBlending)return;
  const market=m.userData.marketFinish;
  const kind=family(m),[scale,strength]=marketScale[market]||profiles[kind];
  const lightSource=m.emissiveIntensity>=.4 && m.emissive.getHex()!==0 && !m.emissiveMap && !m.vertexColors;
  if(lightSource && kind!=='glass')return;
  const set=market?marketSet(market):makeTiles(kind);
  if(market)m.roughness=1;
  const addColor=!m.map, addNormal=!m.normalMap, addRough=!m.roughnessMap;
  if(addColor)m.map=set.map;
  if(addRough)m.roughnessMap=set.roughnessMap;
  if(addNormal){
    m.normalMap=set.normalMap;
    m.normalScale.setScalar(strength);
  }
  // Keep the authored height relief beneath the fine surface normal.
  const keepBump=addNormal&&!!m.bumpMap;
  const prior=m.onBeforeCompile, key=m.customProgramCacheKey();
  m.customProgramCacheKey=()=>[key,'surface1',addColor,addNormal,addRough,keepBump].join(':');
  m.onBeforeCompile=function(shader,renderer){
    prior.call(this,shader,renderer);
    shader.uniforms.tileDensity={value:1/scale};
    shader.vertexShader='varying vec3 finishPosition;\nuniform float tileDensity;\n'+shader.vertexShader.replace(
      '#include <uv_vertex>',`#include <uv_vertex>
      mat3 finishTransform=mat3(modelMatrix);
      #ifdef USE_INSTANCING
        finishTransform*=mat3(instanceMatrix);
      #endif
      finishPosition=position*tileDensity*vec3(length(finishTransform[0]),length(finishTransform[1]),length(finishTransform[2]));`);
    // Project per face so merged columns, arch soffits and unwrapped GLBs
    // all keep a consistent grain scale, even when a mesh has no UVs.
    shader.fragmentShader='varying vec3 finishPosition;\n'+shader.fragmentShader.replace(
      'void main() {',`void main() {
      vec3 planeWeight=abs(cross(dFdx(finishPosition),dFdy(finishPosition)));
      vec2 finishUV=planeWeight.y>max(planeWeight.x,planeWeight.z)?finishPosition.xz:
        (planeWeight.x>planeWeight.z?finishPosition.zy:finishPosition.xy);
      ${addColor?'#define vMapUv finishUV':''}
      ${addNormal?'#define vNormalMapUv finishUV':''}
      ${addRough?'#define vRoughnessMapUv finishUV':''}
      `);
    if(keepBump)shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>
       normal=perturbNormalArb(-vViewPosition,normal,dHdxy_fwd(),faceDirection);`);
  };
  m.needsUpdate=true;
}

export function finishEnvironment(root){
  function visit(node){
    if(node.isSkinnedMesh||node.name==='RajpathIndianNPCs'||node.name==='Anime portrait')return;
    if(node.isMesh&&node.geometry.attributes.normal){
      if(Array.isArray(node.material))node.material.forEach(finish);
      else finish(node.material);
    }
    for(const child of node.children)visit(child);
  }
  visit(root);
}
