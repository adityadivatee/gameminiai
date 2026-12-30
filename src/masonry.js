import * as T from 'three';

// Seamless lime plaster. Pigment, pores and gloss share one relief field.
let finish;
export function plaster(color=0xffffff){
  if(!finish){
    const n=256, size=n*n, height=new Float32Array(size);
    let seed=917;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const smooth=t=>t*t*(3-2*t);
    for(const freq of [4,12,32,80,160,256]){
      const grid=Float32Array.from({length:freq*freq},()=>rand()-.5);
      for(let y=0;y<n;y++)for(let x=0;x<n;x++){
        const u=x*freq/n,v=y*freq/n,a=Math.floor(u),b=Math.floor(v);
        const row=j=>T.MathUtils.lerp(grid[j*freq+a],grid[j*freq+(a+1)%freq],smooth(u-a));
        height[y*n+x]+=T.MathUtils.lerp(row(b),row((b+1)%freq),smooth(v-b))*Math.pow(4/freq,.33);
      }
    }
    const rgb=new Uint8Array(size*4),norm=rgb.slice(),rough=rgb.slice();
    for(let i=0;i<size;i++)if(rand()<.025)height[i]-=.24;
    for(let i=0;i<size;i++){
      const h=height[i],x=i%n;
      const dx=height[i+(x?-1:n-1)]-height[i+(x===n-1?1-n:1)];
      const dy=height[(i+size-n)%size]-height[(i+n)%size];
      const k=127/Math.hypot(dx,dy,1);
      const c=T.MathUtils.clamp(239+h*32,175,255);
      rgb.set([c,c,c,255],i*4);
      norm.set([128+k*dx,128+k*dy,128+k,255],i*4);
      rough.set([0,T.MathUtils.clamp(224-h*57,156,255),0,255],i*4);
    }
    function tile(data){
      const t=new T.DataTexture(data,n,n);
      t.wrapS=t.wrapT=T.RepeatWrapping;
      t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;
      t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;
      return t;
    }
    finish={map:tile(rgb),normalMap:tile(norm),roughnessMap:tile(rough)};
    finish.map.colorSpace=T.SRGBColorSpace;
  }
  return new T.MeshStandardMaterial({color,...finish,roughness:1,normalScale:new T.Vector2(.86,.86)});
}

// Metric UVs on each box face keep the grain the same size on tall and short walls.
export function wallUV(g){
  const {position:p,normal:n,uv}=g.attributes;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    uv.setXY(i,(x*n.getZ(i)-z*n.getX(i)+x*Math.abs(n.getY(i)))/2.4,
      (y*(1-Math.abs(n.getY(i)))-z*n.getY(i))/2.4);
  }
  return g;
}

export function windowMaterials(){
  const glass=new T.MeshStandardMaterial({name:'window',color:0x31485b,roughness:.16,metalness:.21,
    envMapIntensity:1.45,emissive:0xffb66c,vertexColors:true});
  glass.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 pane;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>
       pane=uv;
       #ifdef USE_INSTANCING
         pane.x+=dot(instanceMatrix[3].xyz,vec3(.67,.83,.31));
       #endif`);
    shader.fragmentShader='varying vec2 pane;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
       float lit=step(.42,fract(pane.x));
       totalEmissiveRadiance*=mix(.008,.46,lit)*(.22+.78*sin(3.14159*clamp(pane.y,0.,1.))); `);
  };
  return {glass,frame:new T.MeshStandardMaterial({name:'stone frame',vertexColors:true,roughness:.82})};
}

// Two indexed batches per shell, regardless of window count. Local +Z faces the road.
export function arches(w,h,d,skipEntrance=false,shop=false){
  const batch=()=>({p:[],uv:[],colors:[],idx:[]});
  const trim=batch(),glass=batch();
  const wood=new T.Color(0x512d25),stone=new T.Color(0xe8bd85),shade=new T.Color(0x886044);
  const clear=new T.Color(0xffffff);
  const floors=Math.max(1,Math.round(h/3.65)),pitch=h/floors;
  for(let face=0;face<4;face++){
    if(shop && face===0)continue;
    const span=face%2?d:w,depth=(face%2?w:d)/2;
    const cols=Math.max(1,Math.round(span/3.45));
    const cos=[1,0,-1,0][face],sin=[0,1,0,-1][face];
    for(let f=0;f<floors;f++)for(let c=0;c<cols;c++){
      if(skipEntrance && !face && !f && Math.abs(c-(cols-1)/2)<.8)continue;
      const ox=span*((c+.5)/cols-.5),oy=-h/2+pitch*(f+.22);
      const r=Math.min(.85,span/cols*.235),top=pitch*.59,base=top-r*.72;
      const seed=.53+c*.39+f*.61+face*.23;
      function point(b,x,y,z,col){
        b.p.push(cos*(x+ox)+sin*(depth+z),oy+y,cos*(depth+z)-sin*(x+ox));
        b.uv.push(seed,y/top);b.colors.push(col.r,col.g,col.b);
      }
      function quad(b,col,a,e,g,j){
        const k=b.p.length/3;
        for(const v of [a,e,g,j])point(b,...v,col);
        b.idx.push(k,k+1,k+2,k,k+2,k+3);
      }
      function bar(x,y,width,height,z,col){
        const l=x-width/2,r=x+width/2,b=y-height/2,t=y+height/2;
        quad(trim,col,[l,b,z],[r,b,z],[r,t,z],[l,t,z]);
        quad(trim,col,[l,t,z],[r,t,z],[r,t,0],[l,t,0]);
        quad(trim,shade,[l,b,0],[r,b,0],[r,b,z],[l,b,z]);
        quad(trim,col,[l,b,0],[l,b,z],[l,t,z],[l,t,0]);
        quad(trim,col,[r,b,z],[r,b,0],[r,t,0],[r,t,z]);
      }
      quad(glass,clear,[-r,0,.022],[r,0,.022],[r,base,.022],[-r,base,.022]);
      const arc=(i,pad,z)=>[(r+pad)*Math.cos(i*Math.PI/10),base+(.72*r+pad)*Math.sin(i*Math.PI/10),z];
      for(let i=0;i<10;i++){
        const k=glass.p.length/3;
        point(glass,0,base,.022,clear);
        point(glass,...arc(i,0,.022),clear);point(glass,...arc(i+1,0,.022),clear);
        glass.idx.push(k,k+1,k+2);
        const strip=(a,z,b,v,col)=>quad(trim,col,arc(i,a,z),arc(i,b,v),arc(i+1,b,v),arc(i+1,a,z));
        strip(0,.018,0,.135,wood);
        strip(0,.135,.08,.135,wood);
        strip(.08,.135,.17,.19,stone);
        strip(.17,.19,.17,0,shade);
      }
      for(const s of [-1,1]){
        bar(s*(r+.04),base/2,.08,base,.135,wood);
        bar(s*(r+.125),base/2,.09,base,.19,stone);
      }
      bar(0,top/2,.053,top,.078,wood);
      bar(0,base,2*r,.065,.083,wood);
      bar(0,-.07,2*r+.52,.14,.32,stone);
      bar(0,-.18,2*r+.29,.08,.20,shade);
      bar(0,top+.075,.19,.21,.227,stone);
    }
  }
  return [trim,glass].map(b=>{
    const g=new T.BufferGeometry();
    for(const [name,data,count] of [['position',b.p,3],['uv',b.uv,2],['color',b.colors,3]])
      g.setAttribute(name,new T.Float32BufferAttribute(data,count));
    g.setIndex(b.idx);g.computeVertexNormals();
    return g;
  });
}
