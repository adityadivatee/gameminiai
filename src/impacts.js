import { BoxGeometry, InstancedMesh, MeshStandardMaterial, Object3D, Vector3, Box3, Color, Line3 } from 'three';
import {sound} from './soundscape.js';
import {inferno} from './inferno.js';
import { collapseSystem } from './collapse.js';
import {faultline} from './faultline.js';
import { site, siteBounds } from './tajSite.js';

// Sanctuary boundary protecting the entire Taj Mahal, Charbagh gardens, Jilaukhana forecourt & promenade!
export function isTajSanctuary(x, z, pad = 0) {
  return x >= 248 - pad && x <= siteBounds.maxX + 18 + pad && Math.abs(z - site.z) <= 86 + pad;
}

// Keep the two temple precincts and the entire Taj estate out of the
// destruction registry, including fire, scripted impacts and attack splash.
export function protectedSite(x,z,pad=0){
  return isTajSanctuary(x,z,pad) ||
    (Math.abs(x+118)<24+pad && Math.abs(z+34)<23+pad) ||
    (Math.abs(x)<21+pad && Math.abs(z+52)<18+pad);
}

export function createImpacts(scene, world, fx) {
  const collapse = collapseSystem(scene);
  const faults=faultline(scene);
  const targets = [];
  const fires=inferno(scene,targets);
  world.fires=fires;
  const probe = new Vector3();
  const box = new Box3();
  const line = new Line3();

  const candidates=[...scene.children,...(scene.breakableBatches||[])];
  scene.traverse(obj=>{if(obj.parent!==scene && obj.userData.breakable && (obj.cityParts||obj.cityCollider))candidates.push(obj)});
  for (const obj of candidates) {
    // Never register the Taj Mahal complex or any monument/garden structure inside its sanctuary as destructible!
    if (!obj.cityParts && !obj.cityCollider && !obj.userData.breakable) continue;
    obj.getWorldPosition(probe);
    if (obj.name === 'TajMahalComplex' || obj.userData.sanctuary || protectedSite(probe.x, probe.z, 4)) continue;

    const small = obj.userData.breakable;
    if (small && !obj.cityCollider && !obj.cityParts) {
      const { x, z } = probe;
      if (protectedSite(x, z, 4)) continue;
      const r = small === 'lamp' ? 0.34 : small === 'supplies' ? 0.79 : 1.25;
      const c = { minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r, maxY: small === 'lamp' ? 6 : small === 'supplies' ? 1.74 : 2.9 };
      world.colliders.push(c);
      obj.cityCollider = c;
    }
    const parts = obj.cityParts || (obj.cityCollider ? [obj.cityCollider] : null);
    if (parts) {
      const touchesTaj = parts.some((c) => protectedSite((c.minX + c.maxX) * 0.5, (c.minZ + c.maxZ) * 0.5, 4));
      if (!touchesTaj) targets.push({ obj, parts, small, hp: small ? 16 : 135 });
    }
  }

  // Index intact building footprints once. The worm can hit a roof with any
  // segment, including the tail, without scanning the entire city each frame.
  const blocks=new Map(),cell=x=>Math.floor(x/24);
  for(const t of targets){
    
    for(const c of t.parts){
      if(!Number.isFinite(c.maxY)||c.maxY<=0)continue;
      const entry={t,c,pos:new Vector3()};
      for(let x=cell(c.minX-3);x<=cell(c.maxX+3);x++){
        for(let z=cell(c.minZ-3);z<=cell(c.maxZ+3);z++){
          const id=x*1024+z;
          if(!blocks.has(id))blocks.set(id,[]);
          blocks.get(id).push(entry);
        }
      }
    }
  }
  const sample=new Vector3(),contact=new Vector3(),wrecks=new Set();
  // Sample along both the backbone and its motion since the previous frame.
  // Even at low frame rates a dash cannot tunnel through an entire shop.
  function crushSpine(parts,radii,onImpact,previous,breakAt=-1){
    let strength=0;

    function sweep(a,b,r){
      const steps=Math.max(1,Math.ceil(a.distanceTo(b)/Math.max(1,r*.7)));
      for(let step=1;step<=steps;step++){
        const p=sample.lerpVectors(a,b,step/steps);
        if(p.y < -r || p.y>78 || protectedSite(p.x,p.z))continue;
        for(let x=cell(p.x-r);x<=cell(p.x+r);x++){
          for(let z=cell(p.z-r);z<=cell(p.z+r);z++){
            const entries=blocks.get(x*1024+z);
            if(!entries)continue;
            for(const entry of entries){
              const {t,c,pos}=entry;
              if(t.hp<=0 || c.disabled || p.y>c.maxY+r || p.y+r<(c.minY??0))continue;
              box.min.set(c.minX,c.minY??0,c.minZ);box.max.set(c.maxX,c.maxY,c.maxZ);
              box.clampPoint(p,pos);
              if(pos.distanceToSquared(p)>r*r)continue;
              const broken=t.small?damage(pos,.25,999,t):destroyEntryBuilding(entry);
              const hit=t.small ? .23 : .68;
              if(broken && hit>strength){strength=hit;contact.copy(pos)}
            }
          }
        }
        if(p.y>r+5)continue;
        for(const v of world.vehicles){
          const car=v.group,q=car.position;
          if(wrecks.has(car)||protectedSite(q.x,q.z,1))continue;
          if(Math.abs(q.x-p.x)>r+v.length || Math.abs(q.z-p.z)>r+v.length)continue;
          const cos=Math.cos(car.rotation.y),sin=Math.sin(car.rotation.y);
          const dx=q.x-p.x,dz=q.z-p.z;
          const u=Math.max(0,Math.abs(dx*cos-dz*sin)-v.width);
          const w=Math.max(0,Math.abs(dx*sin+dz*cos)-v.length);
          if(u*u+w*w+Math.max(0,p.y-q.y-v.height)**2>r*r)continue;
          wrecks.add(car);car.userData.destroyed=true;car.visible=false;
          fx.emitImpactSparks(q,18);fx.emitExplosion?.(q,.85);debris(q,32,.58,2,3);
          sound('clang',.82,q,.18);
        }
      }
    }
    for(let i=0;i<parts.length;i++){
      if(!parts[i].visible)continue;
      const p=parts[i].position,r=radii[i]*1.21;
      sweep(previous?.[i]||p,p,r);
      if(i && i!==breakAt && parts[i-1].visible)sweep(parts[i-1].position,p,r);
    }
    if(strength)onImpact?.(contact,strength);
  }
  const chunks = new InstancedMesh(new BoxGeometry(), new MeshStandardMaterial({ roughness: 0.92 }), 768);
  chunks.name = 'Impact fragments';
  chunks.frustumCulled = false;
  chunks.userData.noCull = true;
  chunks.count = 0;
  chunks.receiveShadow = true;
  scene.add(chunks);

  const pieces = [];
  const dummy = new Object3D();
  const tint = new Color();

  function debris(p, count, size, spreadX = 0, spreadZ = 0) {
    if (protectedSite(p.x, p.z, 2)) return;
    for (let i = 0; i < count; i++) {
      const scale = (0.22 + Math.random()) * size;
      pieces.push({
        p: new Vector3(p.x + (Math.random() - 0.5) * spreadX, p.y * Math.random() + 0.1, p.z + (Math.random() - 0.5) * spreadZ),
        v: new Vector3(Math.random() * 8 - 4, 2 + Math.random() * 6, Math.random() * 8 - 4),
        scale,
        age: 0,
        color: [0xb68c6c, 0x665456, 0xdbc5a6, 0x786f6a][i % 4],
      });
    }
    if (pieces.length > 768) pieces.splice(0, pieces.length - 768);
  }

  function damage(p, r, power, onlyTarget = null) {
    if (protectedSite(p.x, p.z, 2)) return false;
    let hit = false;
    for (const t of onlyTarget?[onlyTarget]:targets) {
      if (t.hp <= 0) continue;
      for (const c of t.parts) {
        if (p.x < c.minX - r || p.x > c.maxX + r || p.z < c.minZ - r || p.z > c.maxZ + r || p.y > c.maxY + r) continue;
        if (protectedSite((c.minX + c.maxX) * 0.5, (c.minZ + c.maxZ) * 0.5, 4)) continue;
        box.min.set(c.minX,c.minY??0,c.minZ);
        box.max.set(c.maxX, c.maxY, c.maxZ);
        if (box.distanceToPoint(p) > r) continue;
        t.hp -= power;
        hit = true;
        fx.emitImpactSparks(p, 8);
        if (t.hp > 0) {
          debris(p, 5, 0.18);
          break;
        }
        for (const part of t.parts) {
          part.disabled = true;
          part.roofHeight = part.maxY;
          part.maxY = -Infinity;
        }
        const obj = t.obj;
        if (!t.small) {
          fires.ignite(t,c,true);
          sound('collapse',.92,obj.position,.7);
          sound('debris',.6,obj.position,.34);
          collapse.start(t, c, p);
        }
        else if(t.small==='tree'){
          sound('wood',.85,obj.position,.13);
          collapse.start(t,t.parts[0],p);
        }
        else {
          sound(t.small==='rock'?'debris':'wood',.45,p);
          obj.visible = false;
          obj.syncDamage?.();
          obj.traverse((m) => (m.userData.destroyed = true));
        }
        obj.getWorldPosition(probe);
        probe.y += t.small ? 2 : 6;
        debris(probe, t.small ? 18 : 105, t.small ? 0.38 : 1.25, c.maxX - c.minX, c.maxZ - c.minZ);
        probe.y = 0.2;
        world.particles.emitBurst(probe, t.small ? 12 : 46, 'landing');
        break;
      }
    }
    return hit;
  }

  // Test the full shot segment so a thin post cannot fall between frames.
  function trace(start, end, power) {
    line.set(start, end);
    let best = Infinity;
    for (const t of targets) {
      if (t.hp <= 0) continue;
      for (const c of t.parts) {
        if (
          Math.min(start.x, end.x) > c.maxX + 0.15 ||
          Math.max(start.x, end.x) < c.minX - 0.15 ||
          Math.min(start.z, end.z) > c.maxZ + 0.15 ||
          Math.max(start.z, end.z) < c.minZ - 0.15
        )
          continue;
        let lo = 0;
        let hi = 1;
        for (const [axis, min, max] of [
          ['x', c.minX, c.maxX],
          ['y', c.minY??0, c.maxY],
          ['z', c.minZ, c.maxZ],
        ]) {
          const delta = end[axis] - start[axis];
          const v = start[axis];
          if (!delta) {
            if (v < min - 0.15 || v > max + 0.15) hi = -1;
            continue;
          }
          const a = (min - 0.15 - v) / delta;
          const b = (max + 0.15 - v) / delta;
          lo = Math.max(lo, Math.min(a, b));
          hi = Math.min(hi, Math.max(a, b));
        }
        if (lo <= hi) best = Math.min(best, lo);
      }
    }
    if (best === Infinity) return false;
    line.at(best, end);
    return damage(end, 0.3, power);
  }

  let cooldown = 0;
  function update(dt, p, velocity, crash) {
    faults.update(dt);
    collapse.update(dt);
    cooldown = Math.max(0, cooldown - dt);
    if (p && cooldown === 0 && p.y < 4) {
      for (const v of world.vehicles) {
        const car = v.group;
        if(car.userData.destroyed)continue;
        const dx = p.x - car.position.x;
        const dz = p.z - car.position.z;
        if (Math.abs(dx) > 9 || Math.abs(dz) > 9 || p.y > car.position.y + v.height) continue;
        const x = Math.sin(car.rotation.y);
        const z = Math.cos(car.rotation.y);
        const lateral = dx * z - dz * x;
        if (Math.abs(lateral) > v.width + 0.34 || Math.abs(dx * x + dz * z) > v.length + 0.32) continue;
        const speed = Math.hypot(velocity.x - x * v.speed, velocity.y - z * v.speed);
        if (speed < 2) continue;
        cooldown = 1.25;
        const s = lateral < 0 ? -1 : 1;
        probe.copy(p);
        probe.y += 0.85;
        fx.emitImpactSparks(probe, 22);
          sound('clang',.76,probe,.36);
        crash(Math.min(44, Math.round(5 + speed * 1.45)), s * z, -s * x, v.width + 0.58 - Math.abs(lateral));
        break;
      }
    }
    if (!pieces.length) return;
    let n = 0;
    for (const b of pieces) {
      b.age += dt;
      if (b.age >= 16) continue;
      b.v.y -= 18 * dt;
      b.p.addScaledVector(b.v, dt);
      if (b.p.y < b.scale * 0.22) {
        b.p.y = b.scale * 0.22;
        b.v.y *= -0.24;
        b.v.x *= 0.76;
        b.v.z *= 0.76;
      }
      dummy.position.copy(b.p);
      const turn = Math.min(b.age, 1.6);
      dummy.rotation.set(turn * b.scale, turn * 4, turn * 0.28);
      dummy.scale.set(1, 0.54, 0.77).multiplyScalar(b.scale * Math.min(1, 16 - b.age));
      dummy.updateMatrix();
      chunks.setMatrixAt(n, dummy.matrix);
      chunks.setColorAt(n, tint.setHex(b.color));
      pieces[n++] = b;
    }
    pieces.length = chunks.count = n;
    chunks.instanceMatrix.needsUpdate = true;
    if (chunks.instanceColor) chunks.instanceColor.needsUpdate = true;
  }

  function reset() {
    fires.clear();collapse.reset();faults.reset();
    for(const car of wrecks){car.visible=true;car.userData.destroyed=false}
    wrecks.clear();
    cooldown = 0;
    pieces.length = chunks.count = 0;
    for (const t of targets) {
      if (t.obj.userData.destroyed || t.saved) {
        collapse.restore(t);
        t.obj.syncDamage?.(true);
        for (const c of t.parts) {
          c.disabled = false;
          c.maxY = c.roofHeight;
        }
        t.obj.traverse((m) => (m.userData.destroyed = false));
        t.obj.visible = true;
      }
      t.hp = t.small ? 16 : 135;
    }
  }

  function slam(p) {
    if (protectedSite(p.x, p.z, 3)) {
      world.particles.emitBurst(p, 16, 'landing');
      return;
    }
    damage(p, 5, 155);
    debris(new Vector3(p.x, 1.2, p.z), 38, 0.53, 2.2, 2.2);
    world.particles.emitBurst(p, 28, 'landing');
  }

  function roof(x, z) {
    let best = null;
    let dist = Infinity;
    for (const t of targets) {
      if (t.small || t.hp <= 0) continue;
      for (const c of t.parts) {
        const cx = (c.minX + c.maxX) / 2;
        const cz = (c.minZ + c.maxZ) / 2;
        if (protectedSite(cx, cz, 14)) continue;
        const d = (cx - x) ** 2 + (cz - z) ** 2;
        if (d < dist && c.maxY < 55 && c.maxY > 3) {
          dist = d;
          best = new Vector3(cx, c.maxY * 0.78, cz);
        }
      }
    }
    return best;
  }
  // Select 3-4 guaranteed intact city buildings directly along the Worm's entry smash path
  // (never touching the Taj Mahal sanctuary!), returning exact impact points for staggered destruction.
  function entranceTargets(pathPoints, count = 4) {
    const picked = [];
    const seen = new Set();
    for (const pt of pathPoints) {
      let best = null;
      let bestDist = Infinity;
      for (const t of targets) {
        if (t.small || t.hp <= 0 || seen.has(t)) continue;
        for (const c of t.parts) {
          const x = (c.minX + c.maxX) * 0.5;
          const z = (c.minZ + c.maxZ) * 0.5;
          if (c.maxY <= 2 || protectedSite(x, z, 6)) continue;
          const d = Math.hypot(x - pt.x, z - pt.z);
          if (d < bestDist) {
            bestDist = d;
            best = { t, c, pos: new Vector3(x, Math.min(8, c.maxY * 0.55), z), dist: d };
          }
        }
      }
      if (best && !seen.has(best.t)) {
        seen.add(best.t);
        picked.push(best);
      }
      if (picked.length >= count) break;
    }
    // Guarantee at least `count` buildings even if path points cluster near one block
    if (picked.length < count) {
      const anchor = pathPoints[Math.floor(pathPoints.length * 0.5)] || pathPoints[0];
      const extras = [];
      for (const t of targets) {
        if (t.small || t.hp <= 0 || seen.has(t)) continue;
        let bestC = null;
        let bestD = Infinity;
        for (const c of t.parts) {
          const x = (c.minX + c.maxX) * 0.5;
          const z = (c.minZ + c.maxZ) * 0.5;
          if (c.maxY <= 2 || protectedSite(x, z, 6)) continue;
          const d = Math.hypot(x - anchor.x, z - anchor.z);
          if (d < bestD) {
            bestD = d;
            bestC = { t, c, pos: new Vector3(x, Math.min(8, c.maxY * 0.55), z), dist: d };
          }
        }
        if (bestC) extras.push(bestC);
      }
      extras.sort((a, b) => a.dist - b.dist);
      for (const item of extras) {
        if (picked.length >= count) break;
        seen.add(item.t);
        picked.push(item);
      }
    }
    return picked;
  }

  function destroyEntryBuilding(entry) {
    if (!entry || !entry.t || entry.t.hp <= 0) return false;
    const { t, c, pos } = entry;
    const w = c.maxX - c.minX;
    const d = c.maxZ - c.minZ;
    const roof=c.maxY;
    if(!damage(new Vector3(pos.x,roof-.2,pos.z),.25,100000,t))return false;
    // Extra dramatic super-explosion, billowing smoke plume & dense concrete debris shower!
    fx?.emitExplosion?.(pos, 1.95);
    fx?.emitSmokePlume?.(pos, 2.35);
    fx?.emitImpactSparks?.(pos, 24);
    debris(new Vector3(pos.x, Math.min(10, roof * 0.65), pos.z), 96, 1.15, w * 1.1, d * 1.1);
    world.particles.emitBurst(new Vector3(pos.x, 0.6, pos.z), 52, 'landing');
    sound('blast', 0.85, pos, 0.15);
    sound('rumble', 0.72, pos, 0.2, 1.8);
    return true;
  }

  // Eject clods outwards in a cone. Reuse the city's instanced debris pool
  // so fragments bounce, settle and expire under the same gravity as masonry.
  function fissure(at,force){
    if(protectedSite(at.x,at.z,9))return;
    const ground=new Vector3(at.x,world.getTerrainHeight(at.x,at.z)+.3,at.z);
    const count=Math.floor(66*force);
    debris(ground,count,.34+.46*force);
    for(let i=0;i<count;i++){
      const chunk=pieces[pieces.length-i-1],angle=i*2.39996;
      const radius=Math.sqrt(Math.random())*4.7*force;
      const speed=(3+Math.random()*8)*force;
      chunk.p.set(ground.x+Math.cos(angle)*radius,ground.y,ground.z+Math.sin(angle)*radius);
      chunk.v.set(Math.cos(angle)*speed,3+Math.random()*13*force,Math.sin(angle)*speed);
    }
    world.particles.emitLandingSmoke?.(ground,force*1.6);
    world.particles.emitBurst(ground,Math.ceil(30*force),'landing');
    if(force<1)return;
    faults.mark(ground,force);
    fx.emitExplosion(ground,force*2.3);
    sound('blast',.94,ground,.24,1.75);
    damage(ground,5*force,175);
    fx.emitSmokePlume?.(ground,force);
    fx.emitImpactSparks?.(ground,18);
    sound('debris',.85,ground,.28,1.8);
    sound('deep',.81,ground,.5,1.7);
  }

  function entrance(p) {
    const picked = entranceTargets([p], 4);
    for (const entry of picked) destroyEntryBuilding(entry);
    return picked.length;
  }

  return { damage, trace, update, reset, slam, roof, entrance, entranceTargets, destroyEntryBuilding, fissure, crushSpine,
    warning:point=>faults.mark(point,1,true) };
}
