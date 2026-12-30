import * as THREE from 'three';

// Outside the old building cutoff keep the actual roof lines and wall
// silhouettes. One vertex-coloured draw replaces dozens of material passes.
function makeSkyline(root,material,cache) {
  const parts=[];
  root.traverse(m=>{
    if(m.isMesh && !m.material.transparent && !Array.isArray(m.material) &&
       !m.isInstancedMesh && m.geometry.attributes.normal && m.geometry.boundingSphere?.radius>.38)parts.push(m);
  });
  if(!parts.length)return null;
  const key=parts.map(m=>m.geometry.id+'-'+m.material.id).join('/');
  let geo=cache.get(key);
  if(!geo){
    const inverse=root.matrixWorld.clone().invert();
    const verts=[],normals=[],colors=[],indices=[];
    const p=new THREE.Vector3(),n=new THREE.Vector3();
    for(const m of parts){
      const mat=inverse.clone().multiply(m.matrixWorld);
      const nm=new THREE.Matrix3().getNormalMatrix(mat);
      const {position,normal}=m.geometry.attributes;
      const c=m.material.color || new THREE.Color(.47,.37,.28);
      const index=m.geometry.index,base=verts.length/3;
      for(let j=0;j<position.count;j++){
        p.fromBufferAttribute(position,j).applyMatrix4(mat);
        n.fromBufferAttribute(normal,j).applyNormalMatrix(nm);
        verts.push(p.x,p.y,p.z);normals.push(n.x,n.y,n.z);
        colors.push(c.r,c.g,c.b);
      }
      for(let j=0;j<(index?.count??position.count);j++)indices.push(base+(index?index.getX(j):j));
    }
    geo=new THREE.BufferGeometry();
    for(const [k,a] of [['position',verts],['normal',normals],['color',colors]])
      geo.setAttribute(k,new THREE.Float32BufferAttribute(a,3));
    geo.setIndex(indices);
    cache.set(key,geo);
  }
  const mesh=new THREE.Mesh(geo,material);
  mesh.matrixAutoUpdate=false;
  mesh.matrix.copy(root.matrixWorld);
  mesh.visible=false;
  mesh.userData.noCull=true;
  return mesh;
}

const SWEEP_INTERVAL = 0.066; // ~15 Hz normal sweep
const MIN_SWEEP_COOLDOWN = 0.032; // Cap early camera-turn sweeps at ~30 Hz
const DYNAMIC_UPDATE_INTERVAL = 0.1; // Throttle dynamic sphere center updates to ~10 Hz
const FRUSTUM_MARGIN = 4.5; // Generous margin so nothing pops at screen edges
const DETAIL_LOD_DIST = 38.0;
const DETAIL_LOD_OFF_DIST = 41.0; // Hysteresis band prevents rapid boundary thrashing
const SHADOW_LOD_DIST = 45.0;
const SHADOW_LOD_OFF_DIST = 49.0; // Hysteresis band prevents rapid castShadow toggling
const DIST_HYSTERESIS = 4.0;

const DIST_TIERS = {
  npc: 75.0,
  prop: 82.0,
  vehicle: 115.0,
  building: 185.0,
};

const DIST_TIERS_SQ = {
  npc: DIST_TIERS.npc * DIST_TIERS.npc,
  prop: DIST_TIERS.prop * DIST_TIERS.prop,
  vehicle: DIST_TIERS.vehicle * DIST_TIERS.vehicle,
  building: DIST_TIERS.building * DIST_TIERS.building,
};

const DIST_TIERS_OFF_SQ = {
  npc: (DIST_TIERS.npc + DIST_HYSTERESIS) * (DIST_TIERS.npc + DIST_HYSTERESIS),
  prop: (DIST_TIERS.prop + DIST_HYSTERESIS) * (DIST_TIERS.prop + DIST_HYSTERESIS),
  vehicle: (DIST_TIERS.vehicle + DIST_HYSTERESIS) * (DIST_TIERS.vehicle + DIST_HYSTERESIS),
  building: (DIST_TIERS.building + DIST_HYSTERESIS) * (DIST_TIERS.building + DIST_HYSTERESIS),
};

const DETAIL_LOD_DIST_SQ = DETAIL_LOD_DIST * DETAIL_LOD_DIST;
const DETAIL_LOD_OFF_DIST_SQ = DETAIL_LOD_OFF_DIST * DETAIL_LOD_OFF_DIST;

// Strictly excluded names (hero landmarks, sky, terrain, atmosphere, VFX, player, combat)
const EXCLUDE_NAME_RE = /sky|himalayan|mountain|alpine|mist|terrain|kedarnath|kailasa|ellora|ajanta|animeatmosphere|animecloud|animegodray|animeblossom|realistic_vfx|vfx|particle|dust|cloud|godray|petals|portal|sentinel|bionic|player|hero|weapon|blade|armor|fighter|combat/i;

// Container groups whose direct children should be registered individually for granular culling
const UNWRAP_CONTAINER_RE = /^(RajpathIndianNPCs|streetVendors|AncientRuinsDistrict|world_detailing)$/i;

// Detail sub-mesh names eligible for 55m close-range LOD
const DETAIL_NAME_RE = /interior|seat|dashboard|steering|lens|mirror|dial|handle|knob|spoke|gauge|console|visor|vent|pedal|trim|lantern_glow/i;

// Category name hints
const VEHICLE_NAME_RE = /car|auto|rickshaw|erick|scooter|bike|motorcycle|bus|truck|nano|nexon|vehicle|traffic|rider/i;
const NPC_NAME_RE = /npc|pedestrian|walker|villager|shopper|devotee|monk|crowd|indian_rider/i;
const BUILDING_NAME_RE = /building|house|haveli|villa|tower|archway|colonnade|sanctum|ruin|bazaar|mandapa|pavilion|gate|torana|chhatri|pond|lotus|park|district|complex|shrine|hall|palace|arcade|block|wall|fort/i;

function isNoCull(obj) {
  let cur = obj;
  while (cur) {
    if (cur.userData && cur.userData.noCull === true) return true;
    cur = cur.parent;
  }
  return false;
}

function isExcludedType(obj) {
  if (!obj) return true;
  if (obj.isLight || obj.isCamera || obj.isPoints || obj.isLine || obj.isBone) return true;
  if (obj.type === 'Reflector' || obj.constructor?.name === 'Reflector') return true;
  return false;
}

function hasNonCulledInstancedMesh(obj) {
  if (obj.isInstancedMesh && obj.frustumCulled === false) return true;
  return false;
}

function isExcludedByName(obj) {
  return Boolean(obj.name && EXCLUDE_NAME_RE.test(obj.name));
}

function isKailasaTemple(obj, center, radius) {
  // In world.js, templeGroup is an unnamed top-level Group at (0, 0.24, -48)
  if (!obj || obj.type !== 'Group' || radius < 16) return false;
  const dx = center.x;
  const dz = center.z + 48;
  return (dx * dx + dz * dz) < 28 * 28 && Math.abs(center.z - (-48)) < 26;
}

function isHugeOrRoad(box, size, radius) {
  // Sky dome, terrain ground plane, Himalayan mountain ring
  if (radius > 320) return true;
  // Long flat roads/boulevards/sidewalks so ground strips never pop beneath player
  const maxHoriz = Math.max(size.x, size.z);
  if (maxHoriz > 120 && size.y < 3.0) return true;
  // Huge flat plazas spanning most of the valley
  if (size.x > 95 && size.z > 95 && size.y < 4.0) return true;
  return false;
}

function classifyCategory(obj, size, radius, parentHint) {
  if (parentHint) return parentHint;
  const name = obj.name || '';
  if (NPC_NAME_RE.test(name)) return 'npc';
  if (VEHICLE_NAME_RE.test(name)) return 'vehicle';
  if (BUILDING_NAME_RE.test(name)) return 'building';

  // Heuristic for unnamed NPC pedestrians (~1.4m–2.1m tall, compact footprint)
  if (size.y >= 1.35 && size.y <= 2.15 && size.x < 1.6 && size.z < 1.6 && radius < 1.4) {
    return 'npc';
  }
  // Heuristic for unnamed vehicles (cars/autos/bikes/buses/trucks)
  if (obj.isGroup && size.y >= 1.0 && size.y <= 4.2 && Math.max(size.x, size.z) >= 2.0 && Math.max(size.x, size.z) <= 13.5 && Math.min(size.x, size.z) <= 3.6) {
    // Exclude long flat benches/planters
    if (size.y >= 1.15 && size.x >= 0.7 && size.z >= 0.7) {
      return 'vehicle';
    }
  }
  // Large structures -> building
  if (radius >= 6.5 || size.y >= 4.2) {
    return 'building';
  }
  // Everything smaller (vendors, bushes, flower clusters, lamps, benches, props)
  return 'prop';
}

function computeSafeBounds(obj, box, size, center, sphere) {
  box.makeEmpty();
  let hasGeometry = false;
  obj.traverse((child) => {
    if (isExcludedType(child)) return;
    if (child.isInstancedMesh && child.frustumCulled === false) return;
    if (child.isMesh && child.geometry) {
      if (!child.geometry.boundingBox) {
        try {
          child.geometry.computeBoundingBox();
        } catch {
          return;
        }
      }
      if (child.geometry.boundingBox && !child.geometry.boundingBox.isEmpty()) {
        hasGeometry = true;
      }
    }
  });
  if (!hasGeometry) return false;

  try {
    obj.updateWorldMatrix(true, true);
    box.setFromObject(obj);
  } catch {
    return false;
  }
  if (box.isEmpty()) return false;
  box.getSize(size);
  box.getCenter(center);
  box.getBoundingSphere(sphere);
  if (!Number.isFinite(sphere.radius) || sphere.radius <= 0.01) return false;
  return true;
}

/**
 * Create a world-level frustum, distance, shadow, and close-range detail LOD manager.
 * @param {THREE.Scene} scene
 * @param {THREE.Camera} camera
 * @returns {{ build: () => void, update: (dt: number, elapsed: number, playerPos?: THREE.Vector3) => void, getStats: () => object }}
 */
export function createWorldLODManager(scene, camera) {
  const entries = [];
  const horizon=new THREE.MeshLambertMaterial({vertexColors:true});
  const cache=new Map();
  let built = false;
  let sweepAccum = SWEEP_INTERVAL; // Force immediate first sweep
  let dynamicAccum = DYNAMIC_UPDATE_INTERVAL; // Force dynamic center refresh on first sweep
  let hasSwept = false;

  // Reusable math temporaries (ZERO per-frame GC allocations!)
  const _projScreenMatrix = new THREE.Matrix4();
  const _frustum = new THREE.Frustum();
  const _sphere = new THREE.Sphere();
  const _worldPos = new THREE.Vector3();
  const _lastCamPos = new THREE.Vector3(Infinity, Infinity, Infinity);
  const _lastCamQuat = new THREE.Quaternion(0, 0, 0, 1);
  const _tmpBox = new THREE.Box3();
  const _tmpSize = new THREE.Vector3();
  const _tmpCenter = new THREE.Vector3();
  const _tmpSphere = new THREE.Sphere();
  const _tmpLocalPos = new THREE.Vector3();

  const stats = {
    total: 0,
    visible: 0,
    frustumCulled: 0,
    distCulled: 0,
    shadowCulled: 0,
    detailCulled: 0,
  };

  function restoreAll() {
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      if (!e.obj) continue;
      try {
        e.obj.visible = e.origVisible;
        for (let s = 0; s < e.shadowMeshes.length; s++) {
          const m = e.shadowMeshes[s];
          if (m) m.castShadow = true;
        }
        for (let d = 0; d < e.detailMeshes.length; d++) {
          const dm = e.detailMeshes[d];
          if (dm.obj) dm.obj.visible = dm.origVisible;
        }
      } catch {
        // Ignore disposed objects during restore
      }
    }
  }

  function registerObject(obj, parentHint = null) {
    if (!obj || isExcludedType(obj) || isNoCull(obj) || isExcludedByName(obj)) return;
    if (hasNonCulledInstancedMesh(obj)) return;

    // Unwrap container groups that span the entire map so children cull independently
    if (obj.isGroup && UNWRAP_CONTAINER_RE.test(obj.name || '')) {
      let childHint = null;
      if (/RajpathIndianNPCs/i.test(obj.name)) childHint = 'npc';
      else if (/streetVendors/i.test(obj.name)) childHint = 'prop';
      else if (/AncientRuinsDistrict/i.test(obj.name)) childHint = 'building';
      else if (/world_detailing/i.test(obj.name)) childHint = 'prop';

      for (let i = 0; i < obj.children.length; i++) {
        registerObject(obj.children[i], childHint);
      }
      return;
    }

    // Never cull a group that directly contains an InstancedMesh with frustumCulled === false
    let containsNonCulledInstanced = false;
    obj.traverse((child) => {
      if (child.isInstancedMesh && child.frustumCulled === false) {
        containsNonCulledInstanced = true;
      }
    });
    if (containsNonCulledInstanced) return;

    // Compute world bounds
    if (!computeSafeBounds(obj, _tmpBox, _tmpSize, _tmpCenter, _tmpSphere)) return;

    // Exclude sky dome, terrain, mountain ring, long roads, and hero temples
    if (isHugeOrRoad(_tmpBox, _tmpSize, _tmpSphere.radius)) return;
    if (isKailasaTemple(obj, _tmpCenter, _tmpSphere.radius)) return;

    const house=obj.userData.cityHouse || obj.userData.districtHouse;
    const block=obj.userData.cityBlock;
    const category = house || block ? 'building' : classifyCategory(obj, _tmpSize, _tmpSphere.radius, parentHint);
    const isDynamic = category === 'npc' || category === 'vehicle';

    // Store world-space offset from object origin to bounding sphere center
    // so dynamic objects (NPCs/vehicles) track their real moving position accurately.
    obj.getWorldPosition(_tmpLocalPos);
    const offsetX = _tmpCenter.x - _tmpLocalPos.x;
    const offsetY = _tmpCenter.y - _tmpLocalPos.y;
    const offsetZ = _tmpCenter.z - _tmpLocalPos.z;

    // Collect shadow-casting meshes & close-range tiny detail meshes inside this entry
    const shadowMeshes = [];
    const detailMeshes = [];
    const scanDetails = category === 'vehicle' || category === 'building';

    obj.traverse((child) => {
      if (child === obj && !child.isMesh) return;
      if (isExcludedType(child) || isNoCull(child)) return;

      if (child.isMesh && child.castShadow === true && !child.isInstancedMesh) {
        shadowMeshes.push(child);
      }

      if (scanDetails && child !== obj && child.visible === true) {
        const nameMatch = Boolean(child.name && DETAIL_NAME_RE.test(child.name));
        let isTinyMesh = false;
        if (child.isMesh && !child.isInstancedMesh && child.geometry) {
          if (!child.geometry.boundingSphere) {
            try {
              child.geometry.computeBoundingSphere();
            } catch {
              // ignore
            }
          }
          const bs = child.geometry.boundingSphere;
          if (bs && bs.radius > 0 && bs.radius < 0.25) {
            isTinyMesh = true;
          }
        }
        if (nameMatch || isTinyMesh) {
          detailMeshes.push({ obj: child, origVisible: true, culled: false });
        }
      }
    });

    // Avoid duplicating detail sub-meshes inside an already-matched detail group
    let filteredDetails = detailMeshes;
    if (detailMeshes.length > 1) {
      const detailSet = new Set();
      for (let i = 0; i < detailMeshes.length; i++) detailSet.add(detailMeshes[i].obj);
      filteredDetails = [];
      for (let i = 0; i < detailMeshes.length; i++) {
        let p = detailMeshes[i].obj.parent;
        let hasAncestorDetail = false;
        while (p && p !== obj) {
          if (detailSet.has(p)) {
            hasAncestorDetail = true;
            break;
          }
          p = p.parent;
        }
        if (!hasAncestorDetail) filteredDetails.push(detailMeshes[i]);
      }
    }

    entries.push({
      obj,
      category, house, block,
      isDynamic,
      origVisible: obj.visible,
      cx: _tmpCenter.x,
      cy: _tmpCenter.y,
      cz: _tmpCenter.z,
      offsetX,
      offsetY,
      offsetZ,
      radius: _tmpSphere.radius,
      maxDistSq: DIST_TIERS_SQ[category],
      maxDistOffSq: DIST_TIERS_OFF_SQ[category],
      distCulled: false,
      shadowMeshes,
      shadowsOn: true,
      detailMeshes: filteredDetails,
      detailsOn: true,
    });
  }

  function build() {
    if (built) restoreAll();
    for(const e of entries)if(e.far)e.far.removeFromParent();
    entries.length = 0;

    if (!scene || !scene.children) {
      built = true;
      return;
    }

    for (let i = 0; i < scene.children.length; i++) {
      registerObject(scene.children[i], null);
    }

    for(const e of entries)if(e.house){
      e.far=makeSkyline(e.obj,horizon,cache);
      if(e.far)scene.add(e.far);
    }
    stats.total = entries.length;
    stats.visible = entries.length;
    stats.frustumCulled = 0;
    stats.distCulled = 0;
    stats.shadowCulled = 0;
    stats.detailCulled = 0;

    built = true;
    hasSwept = false;
    sweepAccum = SWEEP_INTERVAL;
    dynamicAccum = DYNAMIC_UPDATE_INTERVAL;
  }

  function runSweep(playerPos, refreshDynamic) {
    if (!camera || !scene) return;

    camera.updateMatrixWorld(false);
    _projScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    _frustum.setFromProjectionMatrix(_projScreenMatrix);

    const refPos = playerPos || camera.position;
    const refX = refPos.x;
    const refY = refPos.y;
    const refZ = refPos.z;

    // Dynamic flight-altitude LOD scaling: when flying in rocket/glider mode (y > 4m),
    // dramatically extend building draw distance & frustum margin so NOTHING pops into your face!
    // Objects behind the camera remain 100% frustum-culled so FPS stays silky smooth!
    const flightFactor = Math.max(0, Math.min(1, (refY - 4.0) / 12.0));
    const buildingScaleSq = (1.0 + flightFactor * 1.28) * (1.0 + flightFactor * 1.28); // 185m -> ~422m!
    const propScaleSq = (1.0 + flightFactor * 0.45) * (1.0 + flightFactor * 0.45);
    const activeFrustumMargin = FRUSTUM_MARGIN + flightFactor * 7.5;

    let visibleCount = 0;
    let frustumCulledCount = 0;
    let distCulledCount = 0;
    let shadowCulledCount = 0;
    let detailCulledCount = 0;

    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      const obj = e.obj;
      if (!obj || !obj.parent) continue;
      if (obj.userData && obj.userData.noCull === true) {
        visibleCount++;
        continue;
      }

      if(e.far)e.far.visible=false;
      if(obj.userData.destroyed){obj.visible=false;continue;}
      if(obj.userData.collapsing){obj.visible=true;continue;}
      // Async house models initially contain only the contact shadow.
      if(obj.userData.refreshBounds && computeSafeBounds(obj,_tmpBox,_tmpSize,_tmpCenter,_tmpSphere)){
        e.cx=_tmpCenter.x;e.cy=_tmpCenter.y;e.cz=_tmpCenter.z;
        e.radius=_tmpSphere.radius;obj.userData.refreshBounds=false;
        obj.traverse(m=>{if(m.castShadow && !e.shadowMeshes.includes(m))e.shadowMeshes.push(m);});
        e.shadowsOn=true;
        obj.traverse(m=>{if(m.isMesh && !m.geometry.boundingSphere)m.geometry.computeBoundingSphere();});
        e.far?.removeFromParent();
        e.far=makeSkyline(obj,horizon,cache);
        if(e.far)scene.add(e.far);
      }
      let cx = e.cx;
      let cy = e.cy;
      let cz = e.cz;
      if (e.isDynamic && refreshDynamic) {
        // Read position directly without triggering recursive updateWorldMatrix(true)
        const p = obj.parent;
        if (p === scene || (p && p.position.x === 0 && p.position.y === 0 && p.position.z === 0 && p.rotation.x === 0 && p.rotation.y === 0 && p.rotation.z === 0)) {
          cx = obj.position.x + e.offsetX;
          cy = obj.position.y + e.offsetY;
          cz = obj.position.z + e.offsetZ;
        } else {
          const el = obj.matrixWorld.elements;
          cx = el[12] + e.offsetX;
          cy = el[13] + e.offsetY;
          cz = el[14] + e.offsetZ;
        }
        e.cx = cx;
        e.cy = cy;
        e.cz = cz;
      }

      const dx = cx - refX;
      const dy = cy - refY;
      const dz = cz - refZ;
      const distSq = dx * dx + dy * dy + dz * dz;

      // 1. Distance tier cull (expanded smoothly when flying + hysteresis to avoid boundary thrashing)
      const tierScaleSq = e.category === 'building' ? buildingScaleSq : (e.category === 'vehicle' ? propScaleSq : 1.0);
      const distLimitSq = (e.distCulled ? e.maxDistSq : e.maxDistOffSq) * tierScaleSq;
      // Keep roofs and facades to the fog horizon. A block spans several
      // streets, so measure from the camera to its near edge, not its centre.
      const reach=e.house || obj.userData.skyline ? (scene.fog?.far||515)+e.radius :
        e.block ? 200+e.radius : 0;
      const outside=reach ? camera.position.distanceToSquared(_sphere.center.set(cx,cy,cz))>reach*reach : distSq>distLimitSq;
      if (outside) {
        e.distCulled = true;
        if (obj.visible) obj.visible = false;
        distCulledCount++;
        continue;
      }
      e.distCulled = false;

      // 2. Frustum cull with altitude-aware generous margin
      _sphere.center.set(cx, cy, cz);
      _sphere.radius = e.radius + activeFrustumMargin;
      if (!_frustum.intersectsSphere(_sphere)) {
        if (obj.visible) obj.visible = false;
        frustumCulledCount++;
        continue;
      }

      if(e.far && camera.position.distanceToSquared(_sphere.center) > (198+e.radius)**2){
        obj.visible=false;
        e.far.visible=e.origVisible;
        visibleCount++;
        continue;
      }

      // Visible!
      if (!obj.visible && e.origVisible) obj.visible = true;
      visibleCount++;

      // 3. Dynamic Shadow LOD (> 45m/49m hysteresis disables castShadow on eligible meshes)
      if (e.shadowMeshes.length > 0) {
        // Measure from the edge of a batched block, not its distant origin.
        const margin = (e.block || obj.isInstancedMesh) ? e.radius : 0;
        const reach = (e.shadowsOn ? SHADOW_LOD_OFF_DIST : SHADOW_LOD_DIST) + margin;
        const wantShadows = distSq <= reach * reach;
        if (wantShadows !== e.shadowsOn) {
          for (let s = 0; s < e.shadowMeshes.length; s++) {
            const sm = e.shadowMeshes[s];
            if (sm) sm.castShadow = wantShadows;
          }
          e.shadowsOn = wantShadows;
        }
        if (!wantShadows) shadowCulledCount += e.shadowMeshes.length;
      }

      // 4. Close-range Detail LOD (> 38m/41m hysteresis hides tiny trim/interior sub-meshes)
      if (e.detailMeshes.length > 0) {
        const wantDetails = e.detailsOn
          ? distSq <= DETAIL_LOD_OFF_DIST_SQ
          : distSq <= DETAIL_LOD_DIST_SQ;
        if (wantDetails !== e.detailsOn) {
          for (let d = 0; d < e.detailMeshes.length; d++) {
            const dm = e.detailMeshes[d];
            if (dm.obj) dm.obj.visible = wantDetails ? dm.origVisible : false;
          }
          e.detailsOn = wantDetails;
        }
        if (!wantDetails) detailCulledCount += e.detailMeshes.length;
      }
    }

    stats.total = entries.length;
    stats.visible = visibleCount;
    stats.frustumCulled = frustumCulledCount;
    stats.distCulled = distCulledCount;
    stats.shadowCulled = shadowCulledCount;
    stats.detailCulled = detailCulledCount;

    _lastCamPos.copy(camera.position);
    _lastCamQuat.copy(camera.quaternion);
    hasSwept = true;
  }

  function update(dt, elapsed, playerPos) {
    if (!built) build();
    if (!camera || entries.length === 0) return;

    const safeDt = Number.isFinite(dt) && dt > 0 ? dt : SWEEP_INTERVAL;
    sweepAccum += safeDt;
    dynamicAccum += safeDt;

    const traveling=camera.position.distanceToSquared(_lastCamPos)>.09 ||
      Math.abs(camera.quaternion.dot(_lastCamQuat))<.99995;
    if (hasSwept && !traveling && sweepAccum < MIN_SWEEP_COOLDOWN) return;

    // Early sweep only on larger camera moves (>4m) or rotations (~10°), capped at ~30 Hz
    const camMovedSq = camera.position.distanceToSquared(_lastCamPos);
    const camDot = Math.abs(camera.quaternion.dot(_lastCamQuat));
    const camChanged = !hasSwept || camMovedSq > 16.0 || camDot < 0.996;

    if (sweepAccum < SWEEP_INTERVAL && !camChanged && !traveling) return;
    sweepAccum = 0;

    const refreshDynamic = !hasSwept || dynamicAccum >= DYNAMIC_UPDATE_INTERVAL;
    if (refreshDynamic) dynamicAccum = 0;

    try {
      runSweep(playerPos, refreshDynamic);
    } catch {
      restoreAll();
    }
  }

  function getStats() {
    return {
      total: stats.total,
      visible: stats.visible,
      frustumCulled: stats.frustumCulled,
      distCulled: stats.distCulled,
      shadowCulled: stats.shadowCulled,
      detailCulled: stats.detailCulled,
    };
  }

  return { build, update, getStats };
}
