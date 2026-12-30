// Bake original, periodic material maps. Run with node tools/bake-market.cjs.
const {save,noise,ease,mix,rand,n,area,tau}=require('./texture-utils.cjs')('market');
const coarse=noise(5),medium=noise(25),grit=noise(119),grain=noise(8,180);
for(const kind of ['brick','tile','oak','canvas','brass']){
  const base=new Uint8ClampedArray(area*3),normal=new Uint8ClampedArray(area*3);
  const rough=new Uint8ClampedArray(area),height=new Float32Array(area);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=y*n+x,a=coarse(x,y),b=medium(x,y),c=grit(x,y),d=rand()-.5;
    let h,r,p;
    if(kind==='brick'||kind==='tile'){
      const brick=kind==='brick',w=brick?128:64,l=brick?32:64;
      const row=Math.floor(y/l),xx=(x+(brick&&row%2?w/2:0))%n;
      const id=Math.floor(xx/w)+row*n/w,t=Math.sin(id*37)*.5;
      const edge=Math.min(xx%w,w-xx%w,y%l,l-y%l)+(brick?c*2+b:0);
      const bevel=ease(Math.min(1,Math.max(0,(edge-1)/(brick?3:4))));
      const stain=a*22+b*16+c*13+d*10+t*35;
      p=(brick?[175,92,60]:[217,234,226]).map((v,k)=>mix(163-k*11+d*20,v+stain,bevel));
      h=bevel*1.6+(brick?.21*b+.23*c+.19*d:.16*b+.027*c);
      r=brick?212+c*31+d*21:mix(196,72+19*a+13*c,bevel);
    }else if(kind==='oak'){
      const k=y+8*a+2*b,ring=Math.sin(k*tau/11.63636363636+grain(x,k)*1.7);
      const seam=Math.min(y%64,64-y%64),f=grain(x,k);
      const tint=20*a+14*b+42*f+11*ring+9*d+14*Math.sin(Math.floor(y/64)*13)-Math.max(0,2-seam)*29;
      p=[189+tint,124+tint*.8,70+tint*.66];h=.114*ring+.24*f+.065*d-.4*Math.max(0,2-seam);
      r=139-29*f-17*ring+13*c;
    }else if(kind==='canvas'){
      const weave=Math.sin(x*tau/4)*Math.cos(y*tau/4),v=224+19*weave+15*a+17*d;
      p=[v,v-3,v-9];h=.16*weave+.081*d;r=219+17*weave;
    }else{
      const f=grain(x,y),v=224+22*f+16*d+37*a+8*b;
      p=[v,v-8,v-15];h=.11*f+.036*d+.14*c;r=88+49*f+33*a+21*d;
    }
    base.set(p,3*i);rough[i]=r;height[i]=h;
  }
  for(let i=0;i<area;i++){
    const dx=height[i+(i%n?-1:n-1)]-height[i+(i%n===n-1?1-n:1)];
    const dy=height[(i+n)%area]-height[(area+i-n)%area],s=127/Math.hypot(dx,dy,1);
    normal.set([128+s*dx,128+s*dy,128+s],3*i);
  }
  save(kind+'-color',base,3);save(kind+'-normal',normal,3);save(kind+'-roughness',rough,1);
}
