const fs=require('node:fs'),zlib=require('node:zlib'),path=require('node:path');
module.exports=function imageTools(folder,n=512){
const dir=path.join(__dirname,'..','assets',folder);
fs.mkdirSync(dir,{recursive:true});
const area=n*n,tau=Math.PI*2;
function word(x){const b=Buffer.alloc(4); b.writeUInt32BE(x>>>0);return b}
function chunk(name,data){
  const bytes=Buffer.concat([Buffer.from(name),data]);
  let crc=-1;
  for(const byte of bytes){
    crc^=byte;
    for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
  }
  return Buffer.concat([word(data.length),bytes,word(~crc)]);
}
function save(name,bytes,channels){
  const head=Buffer.concat([word(n),word(n),Buffer.from([8,channels===1?0:2,0,0,0])]);
  const row=n*channels,raw=Buffer.alloc((row+1)*n);
  for(let y=0;y<n;y++)raw.set(bytes.subarray(y*row,y*row+row),y*(row+1)+1);
  fs.writeFileSync(path.join(dir,name+'.png'),Buffer.concat([
    Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',head),
    chunk('IDAT',zlib.deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]));
}
let seed=811;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const ease=t=>t*t*(3-2*t),mix=(a,b,f)=>a+(b-a)*f;
function noise(w,h=w){
  const map=Float32Array.from({length:w*h},()=>rand()-.5);
  return (x,y)=>{
    const a=x*w/n,b=y*h/n,i=Math.floor(a),j=Math.floor(b),u=ease(a-i),v=ease(b-j);
    const val=(x,y)=>map[((y+h)%h)*w+(x+w)%w];
    return mix(mix(val(i,j),val(i+1,j),u),mix(val(i,j+1),val(i+1,j+1),u),v);
  };
}
return {save,noise,ease,mix,rand,n,area,tau};
};
