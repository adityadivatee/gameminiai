import {duck} from './soundscape.js';
const takes={
  "Fix it? You cut the beast in half, Kailasa. You cut your way home right along with it. Easy. Breathe. You saved them. For now, you're stuck here, until I find a way to bring you back. And this time... wait for me.": [15,0,17.04],
  "You tore time open. Now those people are paying for it. Get to Heritage Market. Save them, Kailasa. Go!": [14,0,7.36],
  "Why is everyone looking at me?": [13,0,2.08],
  "It worked. I went back. This is the old world.": [
    11,
    0,
    4.4
  ],
  "The Taj Mahal. I've only ever seen it in ruins.": [11,4.4,8.48],
  "Wait. That petal hasn't moved.": [
    11,
    8.48,
    10.88
  ],
  "Get inside! I'll hold the gate!": [
    11,
    10.88,
    12.96
  ],
  "That thing is eating the city.": [
    11,
    12.96,
    14.96
  ],
  "I came to see the past. Now I have to fight for it.": [
    11,
    14.96,
    18.48
  ],
  "The sky's closing. Did I fix it?": [
    11,
    18.48,
    20.88
  ],
  "I am the Keeper of Time. You should never have come this far.": [
    12,
    0,
    4.24
  ],
  "This is not your time. One step here has changed your entire future.": [
    12,
    4.24,
    8.667
  ],
  "You tore the fabric of time. The beasts that fought to cross it are here.": [
    12,
    8.667,
    12.663
  ],
  "The Hour Eater. Kill it before it swallows this age.": [
    12,
    12.663,
    15.943
  ],
  "No. But now they have a tomorrow.": [
    12,
    15.943,
    18.8
  ]
};
const tracks=new Map();
let current,serial=0;
let speech=null;
// Measure just this take, before music and effects enter the mix. Use the
// playback clock so frame drops and suspended audio don't shift the jaw.
function envelope(track,start,end){
  const samples=track.getChannelData(0), rate=track.sampleRate;
  const levels=new Float32Array(Math.ceil((end-start)*60));
  for(let i=0;i<levels.length;i++){
    const center=start+i/60;
    const a=Math.floor(Math.max(start,center-.018)*rate);
    const b=Math.min(samples.length,Math.floor(Math.min(end,center+.018)*rate));
    let power=0;
    for(let j=a;j<b;j++)power+=samples[j]*samples[j];
    levels[i]=Math.sqrt(power/Math.max(1,b-a));
  }
  const peak=Math.max(.01,levels.slice().sort()[Math.floor(levels.length*.95)]);
  return levels.map(v=>Math.pow(Math.min(1,Math.max(0,(v/peak-.055)/.945)),.68));
}
export function heroSpeech(){return speech?.hero?level():0}
export function keeperSpeech(){return speech?.hero?0:level()}
function level(){
  if(!speech)return 0;
  if(speech.synthetic){
    const t=(performance.now()-speech.start)*.001;
    return .52+.28*Math.sin(26*t)+.16*Math.sin(41*t);
  }
  const {ctx,start,levels}=speech;
  if(ctx.state!=='running')return 0;
  const frame=(ctx.currentTime-start)*60,i=Math.floor(frame);
  if(i<0||i>=levels.length)return 0;
  return levels[i]+((levels[i+1]??0)-levels[i])*(frame-i);
}
export function bindKeeperSpeech(utter){
  const id=serial;
  utter.onstart=()=>{if(id===serial)speech={synthetic:true,start:performance.now()}};
  utter.onend=utter.onerror=()=>{if(id===serial)speech=null};
}
export function stopVoice(){
  speech=null;
  serial++;duck(0);
  if(current){current.stop();current.disconnect();current=null}
  window.speechSynthesis?.cancel();
}
// Decode once per speaker. Buffer offsets work even on static local servers
// without HTTP byte ranges, and stop exactly at the next line boundary.
export function chaiVoice(index,ctx,after){
  const hero=[3,6,9,11,13,16].includes(index);
  return voice('',()=>after?.(),ctx,['chai'+index,0,null,'./assets/chai/line'+index+'.mp3',after,hero]);
}
export function chaiLevel(){return speech?.chai?level():0}
export async function voice(text,fallback,ctx,override){
  stopVoice();
  const cue=override??takes[text];
  if(!cue||!ctx)return fallback();
  const id=serial,[actor,start,until,path,after,hero]=cue;
  try{
    if(!tracks.has(actor)){
      tracks.set(actor,fetch(path??('./assets/story/cast'+actor+'.mp3')).then(res=>res.arrayBuffer()).then(data=>ctx.decodeAudioData(data)));
    }
    const track=await tracks.get(actor);
    if(serial!==id)return;
    const end=until??track.duration;
    const clip=ctx.createBufferSource();
    clip.buffer=track;
    clip.connect(ctx.destination);
    const levels=envelope(track,start,end);
    clip.onended=()=>{clip.disconnect();if(current===clip&&serial===id){current=null;speech=null;after?.()}};
    duck(end-start);
    const when=ctx.currentTime;
    clip.start(when,start,end-start);
    if(levels)speech={ctx,start:when,levels,chai:!!override,hero:hero??(actor===11||actor===13)};
    current=clip;
  }catch{
    tracks.delete(actor);
    if(serial===id)fallback();
  }
}
