// Wrapped rows of interlocking scutes. Relief, gloss and colour share a single height field.
const {save,noise,ease,mix,rand,n,area,tau}=require('./texture-utils.cjs')('worm',1024);
const base=new Uint8ClampedArray(area*3),normal=new Uint8ClampedArray(area*3);
const rough=new Uint8ClampedArray(area),height=new Float32Array(area);
const grit=noise(230),cloud=noise(16),scratches=noise(180,28);
const ramp=x=>ease(Math.max(0,Math.min(1,x)));
for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=y*n+x,a=cloud(x,y),b=grit(x,y),c=scratches(x,y),d=rand()-.5;
  const Y=y/128,X=x/128;
  let u,v,row,col;
  for(let k=Math.floor(Y)-1;k<=Math.floor(Y);k++){
    const j=Math.floor(X+k*.5),s=(X+k*.5-j)*2-1;
    const edge=.63*(1-Math.pow(Math.abs(s),1.55));
    if(Y-k<1+edge){u=s;v=1+edge-(Y-k);row=k;col=j;break}
  }
  const id=Math.sin(((row+8)%8)*73+((col+8)%8)*31);
  const lip=ramp(v*13),side=ramp((1-Math.abs(u))*12);
  const bevel=lip*side,keel=Math.exp(-Math.abs(u)*9);
  const contour=.5+.5*Math.cos(tau*(v*8+.2*a));
  const gold=(.85+.15*id)*Math.exp(-((v-.065)**2)*460)*side;
  const grain=13*a+10*b+7*d+8*c+id*13+keel*42+8*contour;
  const light=.44+.56*bevel;
  const rgb=[80+grain,88+grain,123+grain];
  for(let j=0;j<3;j++)base[i*3+j]=light*mix(rgb[j],[226,139,66][j],gold);
  height[i]=bevel*(3.2+1.6*keel+2.2*(1-u*u)+.18*contour)+.27*b+.1*d+.46*c;
  rough[i]=198-78*bevel-45*gold-21*keel+36*b+21*d+24*c;
}
for(let i=0;i<area;i++){
  const dx=height[i+(i%n?-1:n-1)]-height[i+(i%n===n-1?1-n:1)];
  const dy=height[(i+n)%area]-height[(area+i-n)%area],s=127/Math.hypot(dx,dy,1);
  normal.set([128+s*dx,128+s*dy,128+s],3*i);
}
save('scutes-color',base,3);save('scutes-normal',normal,3);save('scutes-roughness',rough,1);
