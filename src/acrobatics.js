import { Vector3 as V, Quaternion as Q, Euler, MathUtils } from 'three';

const {smoothstep:smooth, lerp, clamp}=MathUtils;
const turn=2*Math.PI;

// Rows share a beat index. Direction can change at any point in a chain.
// The contact fraction specifies where the attacking limb meets the target.
const attack=(name,limb,side,time,at,damage,shape={})=>({
  name,limb,side,time,at,damage,range:1.39,hop:.44, ...shape
});
export const routes={
  neutral:[
    attack('Lead jab','hand',1,.31,.43,14,{hand:1}),
    attack('Rear cross','hand',-1,.36,.45,18,{hand:2,range:1.42}),
    attack('Tornado heel','foot',1,.61,.63,22,{spin:-1,lean:-.28,arc:1.14,hop:.38}),
    attack('Rising uppercut','hand',-1,.53,.46,36,{hand:4,range:1.09,launch:true})
  ],
  forward:[
    attack('Vault knee','knee',-1,.49,.49,17,{lean:-.22,hop:.36,range:1.09,push:.23}),
    attack('Diving cross','hand',1,.51,.55,19,{hand:1,lean:.6,hop:.21,push:.22,range:1.59}),
    attack('Flying dropkick','boots',1,.6,.49,23,{lean:-1.22,hop:.51,spread:.14}),
    attack('Comet axe','foot',-1,.78,.67,38,{pitch:1,arcY:1.34,hop:.83,slam:true})
  ],
  left:[
    attack('Cartwheel kick','foot',1,.67,.51,18,{roll:1,brace:-1,arc:.56,hop:.39}),
    attack('Crescent kick','foot',-1,.52,.51,20,{yaw:.8,bank:.74,arc:-1.42,hop:.28}),
    attack('Corkscrew punch','robot',1,.67,.64,24,{roll:1,lean:.39,spin:-1,hop:.52,range:1.54}),
    attack('Scissor launch','foot',1,.65,.5,34,{bank:1.11,lean:-.64,split:true,arcY:-1.24,hop:.54,launch:true})
  ],
  right:[
    attack('Butterfly kick','foot',-1,.62,.6,17,{spin:1,bank:-1.21,lean:.36,hop:.41,arc:-1.24,split:true}),
    attack('Spinning backfist','hand',-1,.53,.69,20,{hand:2,spin:1,arc:-.95,hop:.13,range:1.179,push:.18}),
    attack('One arm handspring','foot',1,.7,.48,24,{roll:-1,brace:1,lean:-.35,split:true,arcY:-1,hop:.4}),
    attack('Barrel breaker','boots',-1,.69,.49,38,{roll:-1,lean:-.71,hop:.63,spread:.24,slam:true})
  ],
  back:[
    attack('Flash kick','foot',-1,.65,.4,18,{pitch:-1,arcY:-1.34,hop:.66,retreat:.34}),
    attack('Rebound hook','hand',1,.49,.54,20,{hand:3,range:1.18,bank:-.4,hop:.14,retreat:.49}),
    attack('Kip up','boots',1,.63,.55,24,{lean:-1.54,arcY:-1.13,hop:.27,spread:.08,low:true}),
    attack('Moonsault crush','robot',-1,.83,.72,40,{pitch:-1,spin:1,hop:.83,range:1.48,slam:true,retreat:.48})
  ]
};
export const finisher=attack('Nova descent','boots',1,1.62,.635,128,{hop:1.42,slam:true,range:1.16,spread:.14,arcY:.72});
export const vault=attack('Bionic vault kick','boots',1,.81,.57,46,{
  vault:true,lean:-1.31,hop:.56,spread:.13,range:1.46,push:.23,slam:true
});
export const launcher=attack('Sky lift','foot',1,.62,.44,30,{pitch:-1,hop:.65,arcY:-1.33,launch:true});
export function routeOf({side,back,forward}) {
  return side<0?'left':side>0?'right':back?'back':forward?'forward':'neutral';
}

// Warp each half separately to keep the takeoff and landing in sync with
// the contact sample. Aerial turns continue past contact through recovery.
export function flightPose(move) {
  const a=move.tech;
  if(!a || move.direction==='neutral' && a.hand)return null;
  const progress=move.age<=move.contact ? a.at*move.age/move.contact :
    a.at+(1-a.at)*(move.age-move.contact)/(move.length-move.contact);
  const phase=clamp(progress,0,1);
  if(move.descent){
    // Compress, tuck into a single-axis somersault, then unfold before
    // contact so the IK target never has to unwind a spinning pelvis.
    const side=move.cutSide||1;
    const load=Math.sin(Math.PI*smooth(phase,0,.21));
    const land=Math.sin(Math.PI*smooth(phase,.68,.94));
    const rise=smooth(phase,.13,.425),drop=smooth(phase,.45,.71);
    const air=rise*(1-drop);
    const reach=smooth(phase,.49,a.at)*(1-smooth(phase,.665,.84));
    const spin=smooth(phase,.18,.624)*turn;
    const pitch=a.spinFinish?.28*air:spin;
    const yaw=a.spinFinish?side*spin:.39*side*air;
    const roll=side*(a.spinFinish?-.63:.32)*air;
    const q=new Q().setFromEuler(new Euler(pitch,yaw,roll,'YXZ'));
    return {a,q,y:a.hop*air-.17*load-.16*land,z:.14*reach-.13*load,
      reach,weight:smooth(phase,0,.14)*(1-smooth(phase,.78,1)),air,
      swing:clamp((phase-a.at)*6,-1,1),load,land,phase};
  }
  const t=clamp((phase-.115)/.765,0,1);
  const air=4*t*(1-t);
  const weight=smooth(phase,0,.235)*(1-smooth(phase,.77,1));
  const load=Math.sin(Math.PI*smooth(phase,0,.235));
  const land=Math.sin(Math.PI*smooth(phase,.77,1));
  const reach=smooth(phase,a.at-.225,a.at)*(1-smooth(phase,a.at+.025,Math.min(1,a.at+.27)));
  const swing=clamp((phase-a.at)*4.8,-1,1);
  const rotation=smooth(phase,.1,.9)*turn;
  const pitch=(a.pitch||0)*rotation+(a.lean||0)*air;
  const roll=(a.roll||0)*rotation+(a.bank||0)*air;
  const yaw=(a.spin||0)*rotation+(a.yaw||0)*air;
  const q=new Q().setFromEuler(new Euler(pitch,yaw,roll,'ZXY'));
  // Height is a parabolic arc, with compression on both sides of flight.
  const y=a.hop*air-(a.low?.256:.092)*load-.1*land;
  const z=(a.push||.105)*reach-(a.retreat||0)*load;
  return {a,q,y,z,reach,weight,air,swing,load,land,phase};
}

// Pose in the moving pelvis frame, then correct the striking limb to the
// target. The IK correction fades out before touchdown to avoid knee pops.
export function tumble(body,frame,move) {
  const {hips,torso,limbs,scale,orient,local,bend,orientation,orthogonal,feet}=body;
  const {a,q,y,z,reach,weight:w,air,swing,land}=frame;
  const blend=(joint,x,y,z,amount=w)=>joint.quaternion.slerp(new Q().setFromEuler(new Euler(x,y,z,'YXZ')),amount);
  hips.position.y+=y/scale;
  hips.position.z+=z/scale;
  hips.rotation.y*=1-w;
  hips.quaternion.premultiply(q);
  const tuck=air*(1-reach);
  const finish=move.descent;
  blend(torso[1],.22*tuck+.15*land,-.13*a.side,.03*a.side);
  blend(torso[2],.36*tuck-.08*reach,.14*a.side,0);
  blend(torso[3],.11+.15*tuck,0,0);
  blend(torso[4],.18*tuck,-.11*a.side,0);
  for(const {side,leg:[thigh,shin,foot],arm:[shoulder,upper,lower,hand]} of limbs) {
    const active=side===a.side || a.limb==='boots';
    const kick=active && ['foot','boots','knee'].includes(a.limb);
    const punch=active && a.limb==='hand';
    const trailing=!active && (a.split || a.brace);
    // Chamber one knee ahead of the other. The free leg counterbalances
    // lateral kicks and opens into a split during the inversion.
    const fold=finish?(side===move.cutSide?1.8:1.02):active?1.28:.83;
    blend(thigh, trailing?.41:-fold*tuck+(active?-.48:.34)*reach,.09*side,
      side*(trailing?1.05:.22+.33*tuck));
    blend(shin,trailing?.18:1.09*tuck+(active?.46:.93),0,0);
    blend(foot,.29+.46*tuck,0,0);
    // Keep a stable base during compression, then release into the tuck.
    if (air<.44) {
      const free=[thigh,shin,foot].map(node=>node.quaternion.clone());
      feet({side,leg:[thigh,shin,foot]},move,-.25);
      const weight=smooth(air,.07,.44);
      [thigh,shin,foot].forEach((node,i)=>node.quaternion.slerp(free[i],finish?Math.max(weight,reach):weight));
    }
    if(kick && reach>0) {
      const start=local(thigh);
      const x=a.limb==='boots'?side*a.spread:side*.045;
      const ankle=new V(x-(a.arc||0)*swing,body.height-(a.arcY||0)*swing,.85);
      const pole=new V(side*.4,1,.18).applyQuaternion(q);
      if(a.limb==='knee') {
        // Drive the bent knee, keeping the heel tucked beneath the hips.
        const dir=ankle.sub(start).normalize();
        const kneeUp=new V(0,1,.04);
        const axis=orthogonal(dir,kneeUp);
        const target=orientation(new V().crossVectors(dir.clone().negate(),axis),dir.negate(),axis);
        orient(thigh,target,reach);
        blend(shin,1.87,0,0,reach);
      } else {
        const chain=bend(start,ankle,pole,shin.position.length()*scale,foot.position.length()*scale);
        const lateral=new V().crossVectors(chain.upper,chain.lower).normalize();
        for(const [joint,dir] of [[thigh,chain.upper],[shin,chain.lower]]) {
          const up=dir.clone().negate();
          const xAxis=lateral;
          orient(joint,orientation(xAxis,up,new V().crossVectors(xAxis,up)),reach);
        }
        blend(foot,.36,0,0,reach);
      }
    }
    // Pull in through the spin, open to arrest it. A hand support is
    // provided by the longer mechanical arm during the two wheel moves.
    if(shoulder)blend(shoulder,0,-.09*side,.08*side);
    blend(upper,.24*tuck,-side*(.48+.66*tuck),-side*(1.14-.87*air+.46*tuck));
    blend(lower,0,-side*(1.18*tuck+.39),0);
    blend(hand,0,0,.07*side);
    if(finish){
      const brace=frame.load+.8*land;
      blend(upper,.42*brace,-side*(.35+.91*tuck),-side*(1.22-.88*reach-.52*air));
      blend(lower,0,-side*(.38+1.23*tuck+.72*brace),0);
    }
    if(punch && reach>0) {
      const wrist=new V(.04*side-(a.arc||0)*swing,body.height,.87);
      const pole=new V(.65*side,-1,-.27);
      const arm=bend(local(upper),wrist,pole,lower.position.length()*scale,hand.position.length()*scale);
      for(const [joint,dir] of [[upper,arm.upper],[lower,arm.lower]]) {
        const x=dir.multiplyScalar(side), z=orthogonal(x,pole).negate();
        orient(joint,orientation(x,new V().crossVectors(z,x),z),reach);
      }
    }
  }
}
