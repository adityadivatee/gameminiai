import { Vector3 as V, Quaternion as Q, Matrix4, MathUtils } from 'three';

import { flightPose, tumble } from './acrobatics.js';

const { smoothstep: ease, lerp, clamp } = MathUtils;
const X = new V(1,0,0), Y = new V(0,1,0), Z = new V(0,0,1);
const orientation = (x,y,z) => new Q().setFromRotationMatrix(new Matrix4().makeBasis(x,y,z));
const orthogonal = (axis, pole) => pole.clone().addScaledVector(axis, -axis.dot(pole)).normalize();

// A fixed length chain in character space. The pole chooses the bend plane.
function bend(start, goal, pole, a, b) {
  const axis = goal.clone().sub(start);
  const d = clamp(axis.length(), Math.abs(a-b)+.005, a+b-.002);
  axis.normalize();
  const along = (a*a-b*b+d*d)/(2*d);
  const out = orthogonal(axis,pole);
  const mid = start.clone().addScaledVector(axis,along)
    .addScaledVector(out, Math.sqrt(Math.max(0,a*a-along*along)));
  const end = start.clone().addScaledVector(axis,d);
  return { mid, end, upper:mid.clone().sub(start).normalize(), lower:end.clone().sub(mid).normalize() };
}

// Each pose has its own load, hip turn, shoulder drive and release. One clock
// drives animation and collision, even when the first step adds approach time.
function motion(move) {
  if (!move) return { load:0, turn:0, drive:0, follow:0, settle:0, step:0 };
  const { age, length, contact=length*.45 } = move;
  const t = age/contact;
  const release = Math.max(0, (age-contact)/(length-contact));
  if (move.blade) {
    // Ghost of Tsushima cadence: poised coil (tame) -> explosive snap -> Zanshin hold -> calm settle.
    const settle = ease(release,.38,1);
    return {
      load:ease(t,0,.48)*(1-ease(t,.50,.82)),
      turn:ease(t,.34,.88)*(1-settle),
      drive:ease(t,.28,1)*(1-ease(release,.17,.98)),
      follow:ease(release,0,.42)*(1-ease(release,.45,1)),
      settle,
      step:Math.min(1,t)
    };
  }
  const hook = move.hand===3, upper = move.hand===4;
  const settle = ease(release,.18,1);
  return {
    load:ease(t,0,.43)*(1-ease(t,.45,.94)),
    turn:ease(t,.28,.91)*(1-settle),
    drive:ease(t,hook?.42:upper?.53:.39,1)*(1-ease(release,.09,.92)),
    follow:ease(release,0,.26)*(1-settle),
    settle,
    step:Math.min(1,t)
  };
}

export function createFighter(root,vrm) {
  const bone = name => vrm.humanoid.getNormalizedBoneNode(name);
  const hips = bone('hips'), rest = hips.position.clone();
  const base = [], limbs = [];
  const torso = ['hips','spine','chest','neck','head'].map(bone);
  function track(node,leg=false) {
    if (node) base.push({node,rotation:new Q(),leg});
  }
  for (const node of torso) track(node);
  for (const side of [1,-1]) {
    const prefix = side===1?'left':'right';
    const arm = ['Shoulder','UpperArm','LowerArm','Hand'].map(key=>bone(prefix+key));
    const leg = ['UpperLeg','LowerLeg','Foot'].map(key=>bone(prefix+key));
    arm.forEach(n=>track(n));
    leg.forEach(n=>track(n,true));
    const fingers = [];
    for (const name of ['Index','Middle','Ring','Little','Thumb']) {
      const segments = name==='Thumb'?['Metacarpal','Proximal','Distal']:['Proximal','Intermediate','Distal'];
      segments.forEach((segment,i)=>{
        const node = bone(prefix+name+segment);
        if (node) { track(node); fingers.push({node,thumb:name==='Thumb',i}); }
      });
    }
    limbs.push({side,arm,leg,fingers,knuckle:bone(prefix+'MiddleProximal')});
  }
  const before = new V();
  let aerial=null, brace=0;
  let strideBlend = 0;
  let applied = false, stance = 0, plant = 0, beat = motion(null);
  const socketRotations = new Map();
  // Isolate the combat layer from locomotion's damping and the VRM springs.
  function restore() {
    for (const [socket,q] of socketRotations) socket.quaternion.copy(q);
    socketRotations.clear();
    if (!applied) return;
    for (const b of base) b.node.quaternion.copy(b.rotation);
    hips.position.copy(before);
    applied = false;
  }
  function local(node) {
    return root.worldToLocal(node.getWorldPosition(new V()));
  }
  function orient(node,q,amount=1) {
    const rotation=node.parent.getWorldQuaternion(new Q()).invert().multiply(root.quaternion).multiply(q);
    node.quaternion.slerp(rotation,amount);
  }
  function feet({side,leg},move,twist) {
    const [thigh,shin,foot] = leg;
    const lead = side===1;
    const {step,drive,turn,load,settle} = beat;
    const cross = Math.max(0,twist);
    const pivot = lead ? (move?.hand===3 ? turn*.28 : 0) : .18 + cross*.28 + drive*.09;
    const toeYaw = lead ? .1-pivot : -.62+cross*.51;
    const stride = Math.min(1,(move?.travel||0)/.65);
    const shift = lead ? Math.sin(Math.PI*step) : Math.sin(Math.PI*ease(step,.42,1));
    const lift = shift * (.084*stride + (lead?.014:0)) * (move?1:0);
    const ankle = new V(lead?.197:-.216,.101+.16*Math.sin(pivot)+lift,lead?.246:-.256);
    // Lead foot steps first. The rear heel pivots on the ball of the foot.
    ankle.z += lead ? .077*stride*shift + .02*load : -.105*stride*shift + .054*cross + .02*drive;
    ankle.x += side*(move?.slip||0)*.036*(1-settle)*step;
    const knee = new V(lead?.26:-.71+cross*.62,0,1);
    const chain = bend(local(thigh),ankle,knee,shin.position.length()*vrm.scene.scale.y,foot.position.length()*vrm.scene.scale.y);
    for (const [joint,dir] of [[thigh,chain.upper],[shin,chain.lower]]) {
      const y = dir.negate(), z = orthogonal(y,knee);
      orient(joint,orientation(new V().crossVectors(y,z),y,z));
    }
    orient(foot,new Q().setFromAxisAngle(Y,toeYaw).multiply(new Q().setFromAxisAngle(X,pivot)));
  }

  function arms({side,arm,fingers},move,head,height,time) {
    const [shoulder,upper,lower,hand] = arm;
    const striking = move?.hand && move.side===side;
    const {drive,load,follow} = beat;
    const jab = move?.hand===1, hook = move?.hand===3, uppercut = move?.hand===4;
    const throwWeight = striking ? drive : 0;
    const guard = side===1;
    const wrist = head.clone().add(new V(side*(guard?.145:.151),guard?-.108:-.088,guard?.271:.169));
    wrist.y += .008*Math.cos(4.8*time+side);
    const pole = new V(.46*side,-1,-.22);
    if (shoulder) shoulder.rotation.set(0,-side*(.14+.44*throwWeight),side*(.07+.17*throwWeight));
    if (striking) {
      // The hook comes around the outside. The uppercut first drops inside
      // the guard, then follows the target up with the elbow under the fist.
      wrist.x += side*load*(hook?.255:uppercut?.073:.04);
      wrist.z -= load*(jab?.036:.105);
      wrist.y -= load*(uppercut?.315:hook?.088:.042);
      const goal = new V(side*(jab?.068:.025),height, jab?.85:.915);
      if (hook) {
        goal.set(.074,height,.605);
        wrist.x += .24*Math.sin(Math.PI*drive);
        pole.set(1.5,-1+1.1*drive,-.42);
      } else if (uppercut) {
        goal.set(-.04,height-.064,.574);
        goal.y -= .21*(1-drive);
        pole.set(-.35,-1,-.63);
      }
      wrist.lerp(goal,drive);
      if (hook) { wrist.x -= .245*follow; wrist.z -= .081*follow; }
      if (uppercut) { wrist.y += .235*follow; wrist.z -= .06*follow; }
    } else if (move?.hand) {
      wrist.z -= (guard?.094:.031)*drive;
      wrist.y += .062*drive;
    }
    const chain = bend(local(upper),wrist,pole,lower.position.length()*vrm.scene.scale.x,hand.position.length()*vrm.scene.scale.x);
    // Roll around the actual forearm axis. Keep wrist and forearm collinear
    // so that the knuckles, rather than the open palm, lead a straight punch.
    for (const [joint,dir] of [[upper,chain.upper],[lower,chain.lower]]) {
      const x = dir.clone().multiplyScalar(side);
      const z = orthogonal(x,pole).negate();
      const q = orientation(x,new V().crossVectors(z,x),z);
      if (joint===lower && throwWeight>0 && !uppercut) {
        const y = orthogonal(x,Y);
        q.slerp(orientation(x,y,new V().crossVectors(x,y)),throwWeight*.94);
      }
      orient(joint,q);
    }
    hand.rotation.set(0,0,0);
    for (const {node,thumb,i} of fingers) {
      if (thumb) node.rotation.set([.44,.18,.1][i],side*[.18,.72,.79][i],-side*[.61,.29,.17][i]);
      else node.rotation.set(0,0,-side*[1.34,1.63,1.03][i]);
    }
  }

  // Keep the rendered pose separate from the locomotion rest transforms.
  // Fade out the outgoing pose before the incoming hit can be sampled.
  const samples=new Map(),lastHip=new V(),fromHip=new V();
  let previous=null,blend=1,blendTime=0,hasHistory=false;
  function blendBone(node){
    let sample=samples.get(node);
    if(!sample){
      sample={last:node.quaternion.clone(),from:node.quaternion.clone()};
      samples.set(node,sample);
    }
    if(blend<1)node.quaternion.slerp(sample.from,1-blend);
    sample.last.copy(node.quaternion);
  }
  function pose(dt,time,{enabled,move,grounded,speed,guard,dodge,hurt,guarding}) {
    brace=MathUtils.damp(brace,guarding && !move?1:0,19,dt);
    const active = enabled && (move || guard || dodge || hurt);
    stance = clamp(stance+dt*(active?(move?12:6):-6),0,1);
    plant = clamp(plant+dt*(grounded && (move || speed<.42) ? 9 : -9),0,1);
    if (!enabled || !stance) { strideBlend=grounded && speed>.32?1:0;stance=0;previous=null;hasHistory=false;blend=1;return; }
    if(move!==previous){
      const leavingBlade=previous?.blade;
      previous=move;
      for(const sample of samples.values())sample.from.copy(sample.last);
      fromHip.copy(lastHip);
      blendTime=hasHistory && (move?.blade || (!move && leavingBlade)) ? 0 : 1;
    }
    blendTime+=dt;
    blend=ease(blendTime,0,Math.min(.15,(move?.contact??.22)*.82));
    for(const b of base) b.rotation.copy(b.node.quaternion);
    before.copy(hips.position);
    applied = true;
    beat = motion(move);
    aerial=move?.tech?flightPose(move):null;
    const {load,turn,drive,follow} = beat;
    const side = move?.side || 1;
    const kind = move?.hand || 0;
    const upper = kind===4, hook = kind===3;
    const heavy = move?.both || move?.rocket;
    const sway = Math.sin(time*3.6);
    const style=move?.arm;
    const bladeMode=Boolean(move?.blade);
    const coil = bladeMode ? (.16+.14*Math.min(1,Math.abs(style?.sweep||0))) : (style ? .32+.41*Math.abs(style.sweep) : [ .38,.12,.29,.71,.17 ][kind]);
    const bladePeak = -side * clamp((style?.sweep ?? .7) * .79, -.94, .94);
    const peak = bladeMode ? bladePeak : [heavy?-.18:-side*(style?.twist ?? .73),-.9,.93,-1.03,.66][kind];
    const transfer = .57*turn + .43*drive;
    const twist = bladeMode
      ? lerp(-.12+.014*sway, peak, transfer) + side*coil*load - side*.05*follow
      : lerp(-.36+.029*sway,peak,transfer) + side*coil*load - side*(hook?.21:.075)*follow;
    const hipYaw = bladeMode
      ? lerp(-.08, peak*.42, turn) + side*coil*.38*load
      : lerp(-.26,peak*.48,turn)+side*coil*.44*load;
    const duck = bladeMode ? (.042+.028*load+.09*brace) : ((upper?.17:heavy?.11:.057)*load+.123*brace);
    const rise = upper ? .052*drive+.015*follow : 0;
    const lean = bladeMode
      ? (.11 + .04*load + clamp(style?.lean ?? .06, -.10, .14)*drive - .18*hurt)
      : (.15 + .24*brace + .08*load + (style?.lean ?? (upper?-.19:heavy?.29:.158))*drive - .25*hurt);
    const slip = (move?.slip||0)*(bladeMode?.07:.17)*load + .26*dodge;
    const roll = bladeMode
      ? (side*(.03*load-.038*drive) + slip*.4 + .01*sway)
      : (side*(.09*load-.103*drive) + slip + .025*sway);
    // Release only the human rig to its walk/run cycle. The mechanical rig
    // keeps its own stance, and explicit blocks and attacks take priority.
    const walking=grounded && !move && !guarding && !dodge && !hurt && speed>.32;
    strideBlend=clamp(strideBlend+dt*(walking?8:-14),0,1);
    const weight = ease(stance,0,1)*(1-ease(strideBlend,0,1)), planted = weight*ease(plant,0,1);
    hips.position.copy(rest);
    hips.position.x += bladeMode
      ? (.006*sway - side*.022*load + .028*transfer - slip*.10)
      : (.011*sway - side*.044*load + .051*transfer - slip*.17);
    hips.position.y -= ((bladeMode?.128:.092)+duck-rise+.009*Math.sin(time*7.2)+.08*dodge)*plant;
    hips.position.z += (bladeMode
      ? (-.018*load+(.065+(style?.push||0)*.14)*transfer+.012*follow-.04*hurt)
      : (-.032*load+(.099+(style?.push||0)*.2)*transfer+.015*follow-.055*hurt))*plant;
    if(move?.skill==='slam')hips.position.y-=.31*drive*plant;
    hips.rotation.set(0,hipYaw,0);
    torso[1].rotation.set(lean*.45,(twist-hipYaw)*.4,roll*.44,'YXZ');
    torso[2].rotation.set(lean*.55,(twist-hipYaw)*.6,roll*.56,'YXZ');
    torso[3].rotation.set(-lean*.4+.06,-twist*.47,-roll*.47,'YXZ');
    if(move?.skill==='slam'){
      torso[1].rotation.x+=.36*drive-.15*load;
      torso[2].rotation.x+=.34*drive-.14*load;
    }
    // Keep the eyes on the target as the shoulders turn beneath the chin.
    orient(torso[4],new Q().setFromAxisAngle(Y,twist*.09).multiply(new Q().setFromAxisAngle(X,.116-.18*hurt)));
    const head = local(torso[4]);
    const height = move?.reach ? clamp(move.aim.y-root.position.y-.027,1.04,1.59) : 1.31;
    for (const limb of limbs) {
      if (planted>0) feet(limb,move,twist);
      arms(limb,move,head,height,time);
    }
    if(aerial) tumble({hips,torso,limbs,feet,scale:vrm.scene.scale.y,orient,local,bend,orientation,orthogonal,height},aerial,move);
    hips.position.lerp(before,1-weight);
    for (const b of base) {
      b.node.quaternion.slerp(b.rotation,1-(b.leg?planted:weight));
      blendBone(b.node);
    }
    hips.position.lerp(fromHip,1-blend);
    lastHip.copy(hips.position);hasHistory=true;
  }

  // The second arm sits under a negative-scale mirror. Work in the parent's
  // actual coordinate system instead of reflecting a world-space quaternion.
  function mechanical(pairs,move,blades,time) {
    if (!stance || !pairs.length) return;
    const {drive,load,follow} = beat;
    const w = ease(stance,0,1);
    for (const side of [1,-1]) {
      const key = side===1?'leftBone':'rightBone';
      const get = name=>pairs.find(p=>p.nameLower===name);
      const upper = get('roboupperarml'), fore = get('roboforearml'), hand = get('robohandl');
      if (!upper || !fore || !hand) continue;
      const assist=move?.assist && side!==move.side;
      // Sync giant bionic arms directly into human-hand punches too (so BOTH arms strike together in hand mode!)
      const active = assist || move && (!move.tech || move.tech.limb==='robot' || move.hand) && (move.both || move.hand===4 || move.side===side);
      const swing = active && move.blade && !move.rocket;
      const ready = new V(side*.56,.78+.036*Math.sin(time*4+side),-.29);
      if (blades) ready.set(side*.87,1.05,.27);
      const pole = blades ? new V(side*.9,-.84,-.62) : new V(side*.83,-.38,-1.3);
      if (!active && !aerial) {
        // Raise the free fist to cover the flank while its partner strikes.
        // In blade mode, hold a calm samurai counterbalance guard outside the body.
        if (move && blades) ready.lerp(new V(side*.96,.98,.16),.65*(load+drive));
        else if (move && !blades) ready.lerp(new V(side*.64,1.54,.39),.82*(load+drive));
        if(brace>.001){
          ready.lerp(new V(-side*.16,1.33+side*.19,.66),brace);
          pole.lerp(new V(side,-.22,-.32),brace);
        }
      }
      if (active) {
        const targetY = clamp(move.aim.y-root.position.y,.83,1.91);
        const style=move.arm;
        const sweep=style ? style.sweep : assist?.4:.24;
        const lift=style ? style.lift : move.throwing?-.87:move.hand===4?.75:0;
        const absSweep=Math.abs(sweep);
        const slice=swing?1.32:1;
        const chamber = swing
          ? new V(
              side*(1.02+.36*Math.min(1.25,absSweep)),
              clamp(1.34-lift*.76,.62,2.08),
              -.38-.16*Math.min(1.2,absSweep)
            )
          : new V(side*(.72+.44*absSweep),1.25-lift*.93,-.32);
        if(move.skill==='fan')chamber.set(-side*.45,1.3+side*.24,.59);
        if(move.skill==='return')chamber.set(-side*.65,1.7,.47);
        if(move.skill==='rain')chamber.set(side*.62,.55,-.22);
        if(move.skill==='slam')chamber.set(side*.74,2.42,.14);
        if(move.skill==='clap')chamber.set(side*1.7,1.38,.04);
        if(move.skill==='fist')chamber.set(side*.66,1.42,-.63);
        if(move.pull)chamber.set(side*.71,1.39,.31);
        if(move.salvo)chamber.set(side*.77,1.67,-.15);
        ready.lerp(chamber,load);
        pole.lerp(swing ? new V(side*1.12,-.28+lift*.22,-.64) : new V(side*1.25,-.46,-.43),drive);
        const dest = new V(side*(move.both?.222:.083),targetY,move.rocket?1.19:1.05);
        if(move.skill==='slam')dest.set(side*.55,.16,.74);
        if(move.skill==='clap')dest.set(side*.14,1.35,.91);
        if (move.rocket && move.reach) {
          const target = root.worldToLocal(move.aim.clone());
          dest.y = clamp(target.y-.12,.62,2.15);
          dest.z = clamp(target.z-.43,.42,1.23);
        } else if (!move.blade && move.reach) {
          dest.z = clamp(root.worldToLocal(move.aim.clone()).z-.65,.74,1.12);
        }
        if (swing) {
          // The forearm drives the edge. Pass THROUGH the target at contact
          // and cross the centreline during the release, not before impact.
          dest.set(side*(move.both?.35:.29),targetY,1.03);
          if(move.skill==='rain')dest.set(side*.34,2.26,.62);
          if(move.skill==='ward')dest.set(-side*.21,1.39+side*.21,.84);
          if(move.skill==='cross')dest.set(-side*.13,1.31+side*.26,.94);
          if(move.skill==='fan')dest.set(side*.73,1.24,.86);
          pole.lerp(new V(side,-lift*.2,-.75),drive);
        } else if (move.salvo) {
          dest.set(side*.53,1.45,.92-.26*follow);
        } else if (move.pull) {
          dest.set(side*(.22+.44*follow),1.38,.99-.92*follow);
        } else if (assist) {
          dest.x=side*.24;
          dest.y-=.11;
        }
        const arc=Math.sin(Math.PI*drive);
        const winding=move.age<move.contact;
        if(move.skill==='clap')ready.x+=side*arc*.9;
        if (winding) {
          ready.x+=side*(swing?(.24+.38*sweep):(.19+.5*sweep))*slice*arc;
          ready.y-=lift*(swing?.52:.62)*slice*arc;
        }
        ready.lerp(dest,drive);
        if(swing && winding){
          ready.x+=side*sweep*.64*arc;
          ready.y-=lift*.52*arc;
          ready.z+=.22*arc;
        }
        if(!winding && !move.pull && !move.salvo) {
          if (swing) {
            // Poised Zanshin follow-through: hold wide extended exit briefly.
            ready.x -= side*sweep*.92*follow;
            ready.y += lift*.66*follow;
            ready.z -= .16*follow;
          } else {
            ready.x-=side*sweep*.85*slice*follow;
            ready.y+=lift*.68*slice*follow;
            ready.z-=.15*follow;
            ready.x+=side*.32*arc;
          }
        }
      }
      if(move?.cyclone){
        const spin=(move.age-move.contact)*Math.PI/.285;
        const extension=ease(move.age,0,move.contact*.83)*(1-ease(move.age,move.contact+.31,move.length));
        const centerY=clamp(move.aim.y-root.position.y,1.08,1.55);
        ready.lerp(new V(side*.39*Math.cos(spin),centerY+side*.43*Math.sin(spin),1.02),extension);
        pole.lerp(new V(side*.87,-.29,-.74),extension);
      }
      if (aerial) {
        const {q,a,reach,air}=aerial;
        const pivot=local(hips);
        const folded = new V(side*.49,-.18,-.35).applyQuaternion(q).add(pivot);
        const support = a.brace===side;
        if(support) folded.lerp(new V(side*.26,.175,.11),reach);
        const tuck=active ? 1-reach : 1;
        ready.lerp(folded,tuck*aerial.weight);
        const bank=pole.clone().applyQuaternion(q);
        pole.lerp(bank,air*tuck);
        if (support) pole.lerp(new V(side,.22,-.5),reach);
        if (a.vault) {
          const t=aerial.phase;
          const plant=ease(t,.03,.19)*(1-ease(t,.24,.48));
          const brace=ease(t,.19,.42)*(1-ease(t,.64,.94));
          ready.lerp(new V(side*.42,.16,-.12),plant);
          ready.lerp(new V(side*.6,.62,-.68),brace);
          pole.lerp(new V(side,.33,-.86),Math.max(plant,brace));
        }
      }
      // Swing the two short shoulder booms behind the head when guarding.
      // The sockets stay fixed to the pack while the trunk rotates.
      const shoulder=get('roboshoulderl')?.[key];
      if (shoulder) {
        const socket=shoulder.parent;
        socketRotations.set(socket,socket.quaternion.clone());
        const origin=local(socket);
        const thrust=active?drive:0;
        const offset=new V(side*.29,.155+.056*thrust,-.22+.435*thrust);
        if(aerial)offset.applyQuaternion(aerial.q);
        const goal=socket.parent.worldToLocal(root.localToWorld(origin.add(offset))).sub(socket.position);
        const axis=shoulder.position.clone().applyQuaternion(socket.quaternion);
        const delta=new Q().setFromUnitVectors(axis.normalize(),goal.normalize());
        socket.quaternion.slerp(delta.multiply(socket.quaternion),w);
        blendBone(socket);
      }
      const chain = bend(local(upper[key]),ready,pole,fore[key].position.length()*vrm.scene.scale.y,hand[key].position.length()*vrm.scene.scale.y);
      function rotate(pair,q) {
        const joint = pair[key];
        if (side===-1) {
          pair.beforeStrike ??= new Q();
          pair.beforeStrike.copy(joint.quaternion);
        }
        joint.quaternion.slerp(q,w);
        blendBone(joint);
      }
      function point(pair,target) {
        const joint = pair[key];
        const goal = joint.parent.worldToLocal(root.localToWorld(target.clone())).sub(joint.position).normalize();
        const axis = Y.clone().applyQuaternion(pair.restQ);
        rotate(pair,new Q().setFromUnitVectors(axis,goal).multiply(pair.restQ));
      }
      point(upper,chain.mid);
      // Align the extended edge with the strike plane through contact.
      let foreTarget=chain.end;
      if(swing && !move.skill){
        const target=move.reach ? root.worldToLocal(move.aim.clone()) : new V(0,1.31,1.95);
        const lock=ease(move.age/move.contact,.66,1)*(1-ease(move.age-move.contact,0,.105));
        foreTarget=chain.end.clone().lerp(target,lock*.78);
      }
      point(fore,foreTarget);
      const edge=fore[key].bladeEdge;
      if(edge){
        const angle=swing?Math.atan2(move.arm?.lift??0,Math.abs(move.arm?.sweep??1))*side:0;
        edge.rotation.y=angle*(drive+.32*follow);
        blendBone(edge);
      }
      const knuckleAxis=chain.lower.clone();
      if (active && swing) {
        // Crisp blade edge roll following the cut plane through contact & Zanshin.
        const style=move.arm;
        const cutSweep=style?.sweep ?? .8;
        const cutLift=style?.lift ?? 0;
        const edgeDir=new V(-side*cutSweep*.55, cutLift*.55, 1.0).normalize();
        knuckleAxis.lerp(edgeDir, clamp(drive*.78 + follow*.42, 0, .92)).normalize();
      } else if (active && !swing) {
        knuckleAxis.lerp(Z,.72*drive).normalize();
      }
      point(hand,chain.end.clone().add(knuckleAxis));
      // The mechanical finger joints flex on local X, unlike the human hand.
      for (const pair of pairs) {
        const match = /^robof(?:index|middle|ring|pinky)0([123])l$/.exec(pair.nameLower);
        if (!match) continue;
        const grip=active ? move.pull ? .98-.84*drive*(1-follow) : move.salvo?.26:1 : .72-.28*brace;
        const flex = [0,1.14,1.03,.79][+match[1]] * grip;
        rotate(pair,pair.restQ.clone().multiply(new Q().setFromAxisAngle(X,flex)));
      }
    }
  }

  function contact(move,pairs) {
    if (!stance || !applied) return [];
    const probes = [];
    for (const {side,knuckle,arm,leg} of limbs) {
      const limb=move.tech?.limb;
      const assist=move.assist && move.side!==side;
      if (!assist && !move.both && move.side!==side) continue;
      if (limb==='foot' || limb==='boots' || limb==='knee') {
        const foot=leg[2].getWorldPosition(new V()), knee=leg[1].getWorldPosition(new V());
        if(limb==='knee') probes.push({start:knee,end:knee,radius:.149});
        else probes.push({start:foot.clone().lerp(knee,.33),end:foot,radius:.149});
      } else if (move.hand && !assist) {
        const point = (knuckle || arm[3]).getWorldPosition(new V());
        probes.push({start:point,end:point,radius:.098});
      } else {
        const key = side===1?'leftBone':'rightBone';
        const node = pairs.find(p=>p.nameLower==='robohandl')?.[key];
        const forearm = pairs.find(p=>p.nameLower==='roboforearml')?.[key];
        if (!node || !forearm) continue;
        const edge=forearm.bladeEdge;
        if(move.blade && edge?.visible){
          probes.push({start:edge.localToWorld(new V(0,0,0)),end:edge.localToWorld(new V(.15,1.36,0)),assist,radius:.14});
          continue;
        }
        const start = node.getWorldPosition(new V());
        const axis = start.clone().sub(forearm.getWorldPosition(new V())).normalize();
        const end = move.blade ? start.clone().addScaledVector(axis,1.54) : node.localToWorld(new V(0,.159,0));
        probes.push({start,end,assist,radius:move.blade?.14:.17});
      }
    }
    return probes;
  }
  return { restore, pose, mechanical, contact };
}
