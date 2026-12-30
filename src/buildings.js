import {bazaarDisplay} from './marketDetails.js';
import { finishEnvironment } from './surfaces.js';
import * as THREE from 'three';
import { districtBuilders } from './district.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { arches, plaster, wallUV, windowMaterials } from './masonry.js';

/**
 * Factory creating 10 distinct anime-styled Modern-Ancient Indian building archetypes.
 */
export function createBuildingFactory({
  facadeWindows = [],
  templeStoneMat,
  darkCarvedStoneMat,
  warmSandstoneMat,
  redSandstoneMat,
  creamStoneMat,
  goldMat,
  warmGlassMat,
  modernGlassMat,
}) {
  // Diverse anime color palettes & facade textures
  const palettes = [
    { wall: '#ebb884', trim: '#7e4327', accent: '#c94c32' }, // 0: Jaisalmer gold
    { wall: '#e0936d', trim: '#6e3722', accent: '#e39d42' }, // 1: Jaipur pink-terracotta
    { wall: '#f4e6cf', trim: '#85583a', accent: '#b84830' }, // 2: Cream limestone
    { wall: '#d6a47c', trim: '#663f2a', accent: '#ebae4b' }, // 3: Deccan ochre
    { wall: '#e8d8c3', trim: '#4b5563', accent: '#d97736' }, // 4: Modern white + sandstone
    { wall: '#c78c68', trim: '#593325', accent: '#3ba39c' }, // 5: Sandstone + teal heritage
  ];

  const facadeMats=palettes.map(p=>plaster(p.wall));
  const {frame,glass}=windowMaterials();
  facadeWindows.push(glass);
  const whitePlasterMat=plaster(0xf7f1e6);
  const shells=new Map();
  function fitWindows(root,type){
    const parts=[];
    root.traverse(m=>{
      if(!m.isMesh || m.geometry.type!=='BoxGeometry')return;
      if(!facadeMats.includes(m.material) && m.material!==whitePlasterMat)return;
      wallUV(m.geometry);
      const {width:w,height:h,depth:d}=m.geometry.parameters;
      if(Math.min(w,d)<3 || h<3)return;
      const ground=m.position.y-h/2<1;
      const skip=ground && Math.abs(m.position.x)<1;
      const modern=type==='stepped_duplex';
      const key=[w,h,d,skip,modern].join('/');
      if(!shells.has(key))shells.set(key,arches(w,h,d,skip,modern));
      shells.get(key).forEach((geo,i)=>{
        const part=new THREE.Mesh(geo,i?glass:frame);
        part.position.copy(m.position);
        part.quaternion.copy(m.quaternion);
        part.receiveShadow=true;
        part.castShadow=!i;
        parts.push(part);
      });
    });
    if(parts.length)root.add(...parts);
    return root;
  }
  const terracottaTileMat = new THREE.MeshStandardMaterial({ name:'terracottaTileMat', color:0xc94a30, roughness:.83 });
  const tealDomeMat = new THREE.MeshStandardMaterial({ name:'tealDomeMat', color:0x3b9e9c, metalness:.76, roughness:.36 });
  const saffronAwningMat = new THREE.MeshStandardMaterial({ name:'saffronAwningMat', color:0xf28c28, roughness:.83 });
  const crimsonAwningMat = new THREE.MeshStandardMaterial({ name:'crimsonAwningMat', color:0xc93b4b, roughness:.83 });
  const woodBeamMat = new THREE.MeshStandardMaterial({ name:'woodBeamMat', color:0x6b3e26, roughness:.83 });
  const hedgeGreenMat = new THREE.MeshStandardMaterial({ name:'hedgeGreenMat', color:0x45a849, roughness:.83 });
  const clockFaceMat = new THREE.MeshStandardMaterial({
    color: 0xfff4d2,
    emissive: 0xffcf7a,
    emissiveIntensity: 0.55,
    roughness: 0.3,
  });
  const lanternGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffdf99,
    emissive: 0xff9e32,
    emissiveIntensity: 1.85,
    roughness: 0.2,
  });
  const ironRailMat = new THREE.MeshStandardMaterial({ name:'ironRailMat', color:0x2b2d38, metalness:.76, roughness:.36 });
  const bougainvilleaMat = new THREE.MeshStandardMaterial({ name:'bougainvilleaMat', color:0xe63b7a, roughness:.83 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ name:'darkWoodMat', color:0x4f2c1a, roughness:.83 });

  /**
   * Adds rich 3D architectural geometry to Indian buildings:
   * - Stepped foundation plinth & front entrance stairs
   * - Projecting 3D corner pilasters & vertical carved wall columns
   * - Sloped 3D chhajja sun-shade eaves with stone corbel brackets over upper floors
   * - 3D carved balcony balustrades, hanging glowing lanterns, potted planters & cascading bougainvillea
   * - Crenellated kangura rooftop parapet battlements & corner finials
   */
  function addHeritageTrim(parent, w, h, d, { hasSteps = true, hasLanterns = true, hasParapet = true, hasEaves = true } = {}) {
    // Only place bays on the actual exterior of a solid wall. Upper
    // storeys may be stepped back and have their own depth and offset.
    for(const wall of [...parent.children]){
      if(wall.geometry?.type!=='BoxGeometry'||wall.material.map || wall.rotation.y)continue;
      const {width,height,depth}=wall.geometry.parameters;
      if(width<5||height<3||depth<3)continue;
      const rear=wall.position.z-depth*.5, rows=Math.max(1,Math.floor(height/3.1));
      const cols=Math.max(2,Math.floor(width/3.2));
      for(let row=0;row<rows;row++)for(let column=0;column<cols;column++){
        const x=wall.position.x+width*((column+.5)/cols-.5);
        const y=wall.position.y+height*((row+.5)/rows-.5);
        const part=(mat,w,h,d,dy,z)=>{
          const trim=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
          trim.position.set(x,y+dy,rear-z);parent.add(trim);
        };
        part(darkWoodMat,1.58,1.92,.14,0,.036);
        part(modernGlassMat,1.39,1.7,.08,0,.091);
        part(woodBeamMat,.074,1.73,.08,0,.124);
        part(woodBeamMat,1.41,.075,.08,.34,.124);
        part(creamStoneMat,1.87,.15,.38,-.96,.155);
        part(redSandstoneMat,2.04,.16,.66,1.04,.3);
      }
    }
    // 1. Soft Contact Ambient Occlusion (AO) skirt + stepped basalt foundation plinth
    const aoMat = new THREE.MeshBasicMaterial({
      color: 0x120d16,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    const aoSkirt = new THREE.Mesh(new THREE.PlaneGeometry(w + 2.4, d + 2.4), aoMat);
    aoSkirt.rotation.x = -Math.PI / 2;
    aoSkirt.position.y = 0.03;
    parent.add(aoSkirt);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.9, 0.6, d + 0.9), darkCarvedStoneMat);
    plinth.position.y = 0.3;
    plinth.receiveShadow = true;
    parent.add(plinth);

    // 2. Projecting 3D carved corner pilasters + mid-facade columns (eliminates flat-box silhouette!)
    const colPositions = [
      [-w / 2, d / 2], [w / 2, d / 2],
      [-w / 2, -d / 2], [w / 2, -d / 2],
      [-w * 0.18, d / 2 + 0.08], [w * 0.18, d / 2 + 0.08],
    ];
    colPositions.forEach(([cx, cz]) => {
      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.46, h + 0.2, 0.46), warmSandstoneMat);
      pilaster.position.set(cx, h / 2 + 0.1, cz);
      pilaster.castShadow = true;
      parent.add(pilaster);
      // Base & capital collar on each pilaster
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.45, 0.62), redSandstoneMat);
      base.position.set(cx, 0.72, cz);
      parent.add(base);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.38, 0.64), redSandstoneMat);
      cap.position.set(cx, h - 0.15, cz);
      parent.add(cap);
    });

    // 3. Projecting 3D Chhajja (sloped Indian sandstone sun-shade eaves) + carved corbel brackets on FRONT & SIDES
    if (hasEaves && h >= 6.0) {
      const eaveLevels = h > 11 ? [4.2, 8.2, h - 0.2] : [4.1, h - 0.15];
      eaveLevels.forEach((ey) => {
        const frontEave = new THREE.Mesh(new THREE.BoxGeometry(w + 0.7, 0.2, 0.95), redSandstoneMat);
        frontEave.position.set(0, ey, d / 2 + 0.42);
        frontEave.rotation.x = 0.24;
        frontEave.castShadow = true;
        parent.add(frontEave);

        // Side-wall wrap-around chhajja eaves so side walls have rich 3D depth too!
        for (const sx of [-1, 1]) {
          const sideEave = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.18, d + 0.5), redSandstoneMat);
          sideEave.position.set(sx * (w / 2 + 0.32), ey, 0);
          sideEave.rotation.z = -sx * 0.24;
          parent.add(sideEave);
        }

        // Carved sandstone brackets supporting the front eave
        const bracketCount = Math.max(3, Math.floor(w / 2.6));
        for (let b = 0; b < bracketCount; b++) {
          const bx = -w * 0.42 + (b / (bracketCount - 1)) * (w * 0.84);
          const brk = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.48, 0.52), darkCarvedStoneMat);
          brk.position.set(bx, ey - 0.24, d / 2 + 0.22);
          parent.add(brk);
        }
      });

      // 3D recessed window frames, carved stone arches, wooden mullions & warm glowing side-wall windows!
      for (const sx of [-1, 1]) {
        for (const sz of [-d * 0.24, d * 0.24]) {
          const sFrame = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.25, 1.75), redSandstoneMat);
          sFrame.position.set(sx * (w / 2 + 0.05), 2.35, sz);
          parent.add(sFrame);
          const sGlass = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.75, 1.25), warmGlassMat);
          sGlass.position.set(sx * (w / 2 + 0.06), 2.35, sz);
          parent.add(sGlass);
          // 3D wooden mullion cross + carved stone keystone cap
          const sBarV = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.75, 0.08), darkWoodMat);
          sBarV.position.set(sx * (w / 2 + 0.07), 2.35, sz);
          parent.add(sBarV);
          const sBarH = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 1.28), darkWoodMat);
          sBarH.position.set(sx * (w / 2 + 0.07), 2.42, sz);
          parent.add(sBarH);
          const sCap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 1.98), warmSandstoneMat);
          sCap.position.set(sx * (w / 2 + 0.14), 3.52, sz);
          parent.add(sCap);
          const sSill = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.18, 1.95), creamStoneMat);
          sSill.position.set(sx * (w / 2 + 0.14), 1.18, sz);
          parent.add(sSill);

          // Upper-floor 3D side-wall recessed windows when building is 2+ stories (zero blank upper side walls!)
          if (h >= 7.2) {
            const uy = Math.min(h - 1.9, 6.2);
            const uFrame = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.05, 1.65), redSandstoneMat);
            uFrame.position.set(sx * (w / 2 + 0.05), uy, sz);
            parent.add(uFrame);
            const uGlass = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.55, 1.15), warmGlassMat);
            uGlass.position.set(sx * (w / 2 + 0.06), uy, sz);
            parent.add(uGlass);
            const uBarV = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.55, 0.07), darkWoodMat);
            uBarV.position.set(sx * (w / 2 + 0.07), uy, sz);
            parent.add(uBarV);
            const uCap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.20, 1.88), warmSandstoneMat);
            uCap.position.set(sx * (w / 2 + 0.14), uy + 1.08, sz);
            parent.add(uCap);
          }
        }
      }

      // Ornate 3D Central Jharokha Bay Balcony on upper front facade + Rooftop Terrace Details!
      if (h >= 6.8) {
        const jy = Math.min(h - 2.2, 5.8);
        const jSlab = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.24, 0.95), creamStoneMat);
        jSlab.position.set(0, jy - 0.9, d / 2 + 0.45);
        parent.add(jSlab);
        const jRoof = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.20, 1.12), terracottaTileMat);
        jRoof.position.set(0, jy + 0.95, d / 2 + 0.52);
        jRoof.rotation.x = 0.22;
        parent.add(jRoof);
        for (const sx of [-1, 1]) {
          const jCol = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.7, 6), warmSandstoneMat);
          jCol.position.set(sx * 1.05, jy, d / 2 + 0.78);
          parent.add(jCol);
        }
      }

      // Rooftop Pergola & Corner Golden Finial Urns (makes city skyline & walkable rooftops rich from above!)
      const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(w * 0.42, 0.35, d * 0.36), warmSandstoneMat);
      roofTrim.position.set(-w * 0.16, h + 0.18, -d * 0.12);
      roofTrim.receiveShadow = true;
      parent.add(roofTrim);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const urn = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), goldMat);
          urn.position.set(sx * (w / 2 - 0.12), h + 0.65, sz * (d / 2 - 0.12));
          parent.add(urn);
        }
      }

      // Wrap-around carved stone stringcourse cornice belt between floors (adds deep horizontal shadow lines!)
      const stringcourse = new THREE.Mesh(new THREE.BoxGeometry(w + 0.56, 0.28, d + 0.56), warmSandstoneMat);
      stringcourse.position.set(0, 4.02, 0);
      stringcourse.castShadow = true;
      parent.add(stringcourse);

      // Sloped terracotta entrance porch canopy over the front doorway
      const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.22, 1.45), terracottaTileMat);
      porchRoof.position.set(0, 3.38, d / 2 + 0.72);
      porchRoof.rotation.x = 0.28;
      porchRoof.castShadow = true;
      parent.add(porchRoof);
      for (const sx of [-1, 1]) {
        const pCol = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 2.85, 8), darkWoodMat);
        pCol.position.set(sx * 1.62, 1.85, d / 2 + 1.12);
        pCol.castShadow = true;
        parent.add(pCol);
      }

      // Upper 3D Juliet balcony railings on left & right facade bays
      for (const sx of [-1, 1]) {
        const bx = sx * (w * 0.32);
        const balSlab = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.22, 0.85), creamStoneMat);
        balSlab.position.set(bx, 4.45, d / 2 + 0.42);
        parent.add(balSlab);

        const railTop = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.1, 0.1), ironRailMat);
        railTop.position.set(bx, 5.25, d / 2 + 0.8);
        parent.add(railTop);
        for (let r = -1.0; r <= 1.05; r += 0.5) {
          const bar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.78, 0.08), ironRailMat);
          bar.position.set(bx + r, 4.88, d / 2 + 0.8);
          parent.add(bar);
        }
      }
    }

    // 4. Front entry steps, carved timber doorway trim, twin potted planters & cascading bougainvillea
    if (hasSteps) {
      for (let s = 0; s < 2; s++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(3.6 + s * 0.7, 0.24, 0.68), creamStoneMat);
        step.position.set(0, 0.12 + (1 - s) * 0.24, d / 2 + 0.62 + s * 0.5);
        step.receiveShadow = true;
        parent.add(step);
      }
      // Carved dark wood doorframe pillars
      for (const sx of [-1, 1]) {
        const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.0, 0.28), darkWoodMat);
        jamb.position.set(sx * 1.45, 1.65, d / 2 + 0.18);
        parent.add(jamb);
      }
      for (const sx of [-1, 1]) {
        const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.28, 0.55, 8), redSandstoneMat);
        pot.position.set(sx * (w * 0.38), 0.75, d / 2 + 0.82);
        parent.add(pot);
        const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 1), hedgeGreenMat);
        bush.position.set(sx * (w * 0.38), 1.2, d / 2 + 0.82);
        parent.add(bush);
      }
      // Vibrant cascading bougainvillea flower cluster draping from an upper balcony!
      const flower = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62, 1), bougainvilleaMat);
      flower.scale.set(1.4, 0.75, 0.85);
      flower.position.set(w * 0.32, Math.min(h - 1.5, 4.75), d / 2 + 0.88);
      parent.add(flower);
    }

    // 5. Hanging glowing brass lanterns flanking the main facade
    if (hasLanterns) {
      for (const sx of [-1, 1]) {
        const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.65), ironRailMat);
        bracket.position.set(sx * (w * 0.25), 3.35, d / 2 + 0.38);
        parent.add(bracket);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.16, 6), ironRailMat);
        cap.position.set(sx * (w * 0.25), 3.24, d / 2 + 0.62);
        parent.add(cap);
        const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.36, 6), lanternGlowMat);
        bulb.position.set(sx * (w * 0.25), 3.0, d / 2 + 0.62);
        parent.add(bulb);
      }
    }

    // 6. Decorative 3D scalloped Kangura rooftop parapet battlements & corner finials
    if (hasParapet) {
      const parapetFront = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.65, 0.32), warmSandstoneMat);
      parapetFront.position.set(0, h + 0.72, d / 2 + 0.05);
      parent.add(parapetFront);
      const parapetBack = parapetFront.clone();
      parapetBack.position.z = -d / 2 - 0.05;
      parent.add(parapetBack);

      // Merlon teeth along the front parapet
      const merlons = Math.max(4, Math.floor(w / 1.5));
      for (let m = 0; m < merlons; m++) {
        const mx = -w * 0.44 + (m / (merlons - 1)) * (w * 0.88);
        const merlon = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.42, 6), redSandstoneMat);
        merlon.position.set(mx, h + 1.15, d / 2 + 0.05);
        parent.add(merlon);
      }

      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.15, 0.6), warmSandstoneMat);
          post.position.set(sx * (w / 2 + 0.1), h + 0.95, sz * (d / 2 + 0.1));
          parent.add(post);
          const cap = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.55, 4), goldMat);
          cap.rotation.y = Math.PI / 4;
          cap.position.set(sx * (w / 2 + 0.1), h + 1.72, sz * (d / 2 + 0.1));
          parent.add(cap);
        }
      }
    }
  }

  function addChhatri(parent, x, y, z, scale = 1) {
    const ch = new THREE.Group();
    ch.position.set(x, y, z);
    ch.scale.setScalar(scale);
    for (const sx of [-1.0, 1.0]) {
      for (const sz of [-1.0, 1.0]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 2.1, 8), warmSandstoneMat);
        post.position.set(sx, 1.05, sz);
        ch.add(post);
      }
    }
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1.65, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      redSandstoneMat
    );
    dome.position.y = 2.0;
    dome.castShadow = true;
    ch.add(dome);
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.7, 8), goldMat);
    fin.position.y = 3.9;
    ch.add(fin);
    parent.add(ch);
  }

  // 1. Royal Heritage Haveli (Grand mansion with twin chhatris & jharokha)
  function buildHaveli(pIdx) {
    const g = new THREE.Group();
    const w = 12, h = 10.2, d = 9.5;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), facadeMats[pIdx % facadeMats.length]);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    const cornice = new THREE.Mesh(new THREE.BoxGeometry(w + 1.2, 0.5, d + 1.2), redSandstoneMat);
    cornice.position.y = h + 0.25;
    g.add(cornice);

    // Grand pillared entrance porch
    const porch = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.6, 1.8), redSandstoneMat);
    porch.position.set(0, 1.8, d / 2 + 0.8);
    porch.castShadow = true;
    g.add(porch);
    const door = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.8), warmGlassMat);
    door.position.set(0, 1.5, d / 2 + 1.72);
    g.add(door);

    // Central Jharokha balcony
    const jh = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.1, 1.5), warmSandstoneMat);
    jh.position.set(0, 6.2, d / 2 + 0.7);
    g.add(jh);
    const jhWin = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.3), warmGlassMat);
    jhWin.position.set(0, 6.3, d / 2 + 1.47);
    g.add(jhWin);

    addChhatri(g, -3.5, h + 0.5, 0, 0.85);
    addChhatri(g, 3.5, h + 0.5, 0, 0.85);
    addHeritageTrim(g, w, h, d);
    return { group: g, w: w + 1.6, d: d + 2.2 };
  }

  // 2. Modern-Heritage Glass Villa (Contemporary cantilevered bungalow + rooftop garden)
  function buildModernVilla() {
    const g = new THREE.Group();
    const w = 11.5, d = 9.5;
    // Lower sandstone & glass volume
    const lower = new THREE.Mesh(new THREE.BoxGeometry(w, 4.4, d), whitePlasterMat);
    lower.position.y = 2.2;
    lower.castShadow = true;
    lower.receiveShadow = true;
    g.add(lower);

    const lowerGlass = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 3.1, 0.2), modernGlassMat);
    lowerGlass.position.set(-0.6, 2.1, d / 2 + 0.05);
    g.add(lowerGlass);

    // Accent carved sandstone vertical wall
    const accentWall = new THREE.Mesh(new THREE.BoxGeometry(2.8, 8.6, d + 0.4), templeStoneMat);
    accentWall.position.set(w / 2 - 1.6, 4.3, 0);
    accentWall.castShadow = true;
    g.add(accentWall);

    // Cantilevered upper floor shifted left
    const upper = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, 3.8, d * 0.88), whitePlasterMat);
    upper.position.set(-1.1, 6.3, 0.4);
    upper.castShadow = true;
    g.add(upper);

    const upperGlass = new THREE.Mesh(new THREE.BoxGeometry(w * 0.66, 2.4, 0.2), modernGlassMat);
    upperGlass.position.set(-1.1, 6.3, d * 0.44 + 0.45);
    g.add(upperGlass);

    // Dark cantilevered roof slab + green terrace hedges
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 1.4, 0.42, d + 1.2), darkCarvedStoneMat);
    roof.position.set(-0.5, 8.4, 0.3);
    roof.castShadow = true;
    g.add(roof);

    const garden = new THREE.Mesh(new THREE.BoxGeometry(w * 0.6, 0.9, 1.4), hedgeGreenMat);
    garden.position.set(-1.2, 9.0, d * 0.35);
    g.add(garden);

    // Modern balcony railing & glowing entry steps
    const rail = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.1, 0.1), ironRailMat);
    rail.position.set(-1.1, 5.2, d / 2 + 0.45);
    g.add(rail);
    addHeritageTrim(g, w, 8.4, d, { hasParapet: false });

    return { group: g, w: w + 1.6, d: d + 1.6 };
  }

  // 3. Bazaar Shophouse (Colorful market stall + striped awning + lanterns)
  function buildBazaarShop(pIdx) {
    const g = new THREE.Group();
    const w = 9.5, h = 7.4, d = 8.5;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), facadeMats[(pIdx + 1) % facadeMats.length]);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Bright glowing open storefront
    const shopFront = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.78, 3.0), warmGlassMat);
    shopFront.position.set(0, 1.6, d / 2 + 0.06);
    g.add(shopFront);

    // Slanted colorful market awning
    const awningMat = pIdx % 2 === 0 ? saffronAwningMat : crimsonAwningMat;
    const awning = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.24, 2.6), awningMat);
    awning.position.set(0, 3.4, d / 2 + 1.15);
    awning.rotation.x = 0.28;
    awning.castShadow = true;
    g.add(awning);

    // Wooden signboard above awning
    const sign = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.0, 0.25), woodBeamMat);
    sign.position.set(0, 4.3, d / 2 + 0.2);
    g.add(sign);

    // Terracotta parapet trim + hanging bazaar lanterns
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.8, d + 0.5), terracottaTileMat);
    parapet.position.y = h + 0.4;
    g.add(parapet);
    addHeritageTrim(g, w, h, d, { hasSteps: false, hasParapet: false });

    return { group: g, w: w + 1.0, d: d + 2.6 };
  }

  // 4. Courtyard Dharamshala / Heritage Inn (U-shaped arched loggia rest-house)
  function buildCourtyardInn(pIdx) {
    const g = new THREE.Group();
    const w = 13.5, h = 9.2, d = 10.5;
    // Main rear hall
    const back = new THREE.Mesh(new THREE.BoxGeometry(w, h, 5.2), facadeMats[pIdx % facadeMats.length]);
    back.position.set(0, h / 2, -2.5);
    back.castShadow = true;
    back.receiveShadow = true;
    g.add(back);

    // Twin forward wings framing a welcoming courtyard
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(4.0, h * 0.82, 5.4), facadeMats[(pIdx + 2) % facadeMats.length]);
      wing.position.set(side * 4.75, (h * 0.82) / 2, 2.5);
      wing.castShadow = true;
      wing.receiveShadow = true;
      g.add(wing);

      const wingRoof = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.45, 5.8), redSandstoneMat);
      wingRoof.position.set(side * 4.75, h * 0.82 + 0.22, 2.5);
      g.add(wingRoof);
    }

    // Courtyard entrance arch bridge
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(5.8, 1.4, 1.2), templeStoneMat);
    bridge.position.set(0, 4.4, 4.6);
    g.add(bridge);

    const centralDome = new THREE.Mesh(
      new THREE.SphereGeometry(2.6, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
      tealDomeMat
    );
    centralDome.position.set(0, h, -2.5);
    centralDome.castShadow = true;
    g.add(centralDome);
    addHeritageTrim(g, w, h, d, { hasEaves: false, hasParapet: true });

    return { group: g, w: w + 1.0, d: d + 1.0 };
  }

  // 5. Shikhara Heritage Tower (Tall 5-story modern-ancient residential tower)
  function buildHeritageTower(pIdx) {
    const g = new THREE.Group();
    const w = 10.2, h = 17.5, d = 10.2;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), facadeMats[pIdx % facadeMats.length]);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Vertical carved sandstone corner fins
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(1.1, h + 1.4, 1.1), redSandstoneMat);
        fin.position.set(sx * (w / 2 - 0.2), (h + 1.4) / 2, sz * (d / 2 - 0.2));
        fin.castShadow = true;
        g.add(fin);
      }
    }

    // Stepped shikhara-inspired penthouse crown
    const crown1 = new THREE.Mesh(new THREE.BoxGeometry(7.6, 2.4, 7.6), warmSandstoneMat);
    crown1.position.y = h + 1.2;
    g.add(crown1);
    const crown2 = new THREE.Mesh(new THREE.BoxGeometry(5.0, 2.0, 5.0), redSandstoneMat);
    crown2.position.y = h + 3.4;
    g.add(crown2);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(1.2, 3.0, 8), goldMat);
    spire.position.y = h + 5.8;
    g.add(spire);
    addHeritageTrim(g, w, h, d, { hasParapet: false });

    return { group: g, w: w + 1.2, d: d + 1.2 };
  }

  // 6. Artisan Workshop & Gallery (Pitched Mangalore terracotta roof + timber veranda)
  function buildArtisanStudio() {
    const g = new THREE.Group();
    const w = 11.2, h = 5.4, d = 9.0;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), creamStoneMat);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Pitched Mangalore tiled hip roof
    const roof = new THREE.Mesh(new THREE.ConeGeometry(8.2, 3.8, 4), terracottaTileMat);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.08, 1, 0.92);
    roof.position.y = h + 1.85;
    roof.castShadow = true;
    g.add(roof);

    // Wide warm studio windows & timber pillars
    const win = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 2.8), warmGlassMat);
    win.position.set(0, 2.4, d / 2 + 0.06);
    g.add(win);

    for (let x = -4.5; x <= 4.5; x += 3.0) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 4.6, 8), woodBeamMat);
      post.position.set(x, 2.3, d / 2 + 1.4);
      post.castShadow = true;
      g.add(post);
    }
    const verandaRoof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 0.3, 2.0), terracottaTileMat);
    verandaRoof.position.set(0, 4.65, d / 2 + 0.9);
    verandaRoof.rotation.x = 0.16;
    g.add(verandaRoof);
    addHeritageTrim(g, w, h, d, { hasEaves: false, hasParapet: false });

    return { group: g, w: w + 1.2, d: d + 2.8 };
  }

  // 7. Surya Ghanta Ghar (Iconic Heritage Indian Clock Tower)
  // A recessed arched jharokha, built in facade coordinates with the sill at zero.
  function addBay(parent, angle, radius, sill, scale) {
    const bay = new THREE.Group();
    bay.rotation.y = angle;
    bay.position.set(Math.sin(angle) * radius, sill, Math.cos(angle) * radius);
    bay.scale.setScalar(scale);
    parent.add(bay);
    function piece(geo, mat, x, y, z) {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      mesh.castShadow = mesh.receiveShadow = true;
      bay.add(mesh);
      return mesh;
    }
    const pane = new THREE.Shape();
    pane.moveTo(-0.75, 0);
    pane.lineTo(-0.75, 1.75);
    pane.absarc(0, 1.75, 0.75, Math.PI, 0, true);
    pane.lineTo(0.75, 0);
    piece(new THREE.ShapeGeometry(pane), warmGlassMat, 0, 0, 0.035);
    piece(new THREE.TorusGeometry(0.8, 0.11, 6, 20, Math.PI), creamStoneMat, 0, 1.75, 0.1);
    for (const side of [-1, 1]) {
      piece(new THREE.CylinderGeometry(0.09, 0.13, 1.8, 8), creamStoneMat, side * 0.8, 0.88, 0.1);
      piece(new THREE.BoxGeometry(0.36, 0.16, 0.38), goldMat, side * 0.8, 1.7, 0.1);
      piece(new THREE.BoxGeometry(0.16, 0.68, 0.18), redSandstoneMat, side * 0.68, -0.32, 0.22).rotation.x = 0.65;
    }
    piece(new THREE.BoxGeometry(2.18, 0.18, 0.84), creamStoneMat, 0, 0, 0.3);
    piece(new THREE.BoxGeometry(2.28, 0.14, 0.94), tealDomeMat, 0, 2.8, 0.32).rotation.x = 0.19;
    for (let i = -3; i <= 3; i++) {
      piece(new THREE.CylinderGeometry(0.045, 0.06, 0.54, 6), redSandstoneMat, i * 0.28, 0.34, 0.61);
    }
    piece(new THREE.BoxGeometry(2, 0.09, 0.16), goldMat, 0, 0.61, 0.61);
  }

  function buildClockTower() {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(7.6, 5.0, 7.6), templeStoneMat);
    base.position.y = 2.5;
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);

    const mid = new THREE.Mesh(new THREE.BoxGeometry(6.0, 10.5, 6.0), redSandstoneMat);
    mid.position.y = 10.25;
    mid.castShadow = true;
    g.add(mid);

    const top = new THREE.Mesh(new THREE.BoxGeometry(6.4, 4.2, 6.4), warmSandstoneMat);
    top.position.y = 17.6;
    top.castShadow = true;
    g.add(top);

    for (const level of [5.25, 10.15, 14.75]) {
      const belt = new THREE.Mesh(new THREE.BoxGeometry(6.65, 0.24, 6.65), creamStoneMat);
      belt.position.y = level;
      g.add(belt);
    }
    for (let face = 0; face < 4; face++) {
      const angle = face * Math.PI / 2;
      addBay(g, angle, 3, 6.1, 1.18);
      addBay(g, angle, 3, 10.94, 1.06);
      addChhatri(g, Math.cos(angle + Math.PI / 4) * 3.28, 19.7, Math.sin(angle + Math.PI / 4) * 3.28, 0.48);
    }

    // Four glowing clock faces with brass bezels & dark clock hands + wrap-around stone gallery
    const faceGeo = new THREE.CircleGeometry(1.55, 20);
    const bezelGeo = new THREE.TorusGeometry(1.6, 0.14, 8, 24);
    const faceDirs = [
      [0, 17.6, 3.25, 0],
      [0, 17.6, -3.25, Math.PI],
      [3.25, 17.6, 0, Math.PI / 2],
      [-3.25, 17.6, 0, -Math.PI / 2],
    ];
    faceDirs.forEach(([fx, fy, fz, ry]) => {
      const f = new THREE.Mesh(faceGeo, clockFaceMat);
      f.position.set(fx, fy, fz);
      f.rotation.y = ry;
      g.add(f);
      const bez = new THREE.Mesh(bezelGeo, goldMat);
      bez.position.set(fx, fy, fz);
      bez.rotation.y = ry;
      g.add(bez);
      // Clock hands
      const handGroup = new THREE.Group();
      handGroup.position.set(fx, fy, fz);
      handGroup.rotation.y = ry;
      const hrHand = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.85, 0.08), ironRailMat);
      hrHand.position.set(0, 0.35, 0.06);
      const minHand = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.15, 0.08), ironRailMat);
      minHand.position.set(0.35, 0.2, 0.06);
      minHand.rotation.z = -1.1;
      handGroup.add(hrHand, minHand);
      g.add(handGroup);
    });

    const gallery = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.45, 7.6), creamStoneMat);
    gallery.position.y = 15.3;
    g.add(gallery);

    addChhatri(g, 0, 19.7, 0, 1.35);
    addHeritageTrim(g, 7.6, 5.0, 7.6, { hasEaves: false, hasParapet: false });
    return { group: g, w: 8.2, d: 8.2 };
  }

  // 8. Vedic Library & Sabhagar (Circular Domed Pillared Civic Hall)
  function buildLibraryHall() {
    const g = new THREE.Group();
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 8.8, 1.2, 16), darkCarvedStoneMat);
    plinth.position.y = 0.6;
    plinth.receiveShadow = true;
    g.add(plinth);

    const drum = new THREE.Mesh(new THREE.CylinderGeometry(6.4, 6.4, 6.2, 16), creamStoneMat);
    drum.position.y = 4.3;
    drum.castShadow = true;
    drum.receiveShadow = true;
    g.add(drum);

    // Outer colonnade of 12 carved sandstone columns
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 6.0, 10), templeStoneMat);
      col.position.set(Math.cos(a) * 7.4, 4.2, Math.sin(a) * 7.4);
      col.castShadow = true;
      g.add(col);
    }

    const cornice = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 7.8, 0.8, 16), redSandstoneMat);
    cornice.position.y = 7.6;
    g.add(cornice);

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(6.2, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55),
      tealDomeMat
    );
    dome.position.y = 7.8;
    dome.castShadow = true;
    g.add(dome);

    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.2, 10), goldMat);
    spire.position.y = 14.8;
    g.add(spire);

    // Place the balconies between columns and trace the dome with brass ribs.
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      addBay(g, a + Math.PI / 12, 6.41, 2.25, 1.32);
      const rib = new THREE.Mesh(new THREE.TorusGeometry(6.22, 0.065, 5, 20, Math.PI / 2), goldMat);
      rib.rotation.y = a;
      rib.position.y = 7.8;
      g.add(rib);
      for (const y of [1.5, 6.96]) {
        const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.44, 0.35, 10), goldMat);
        collar.position.set(Math.cos(a)*7.4, y, Math.sin(a)*7.4);
        g.add(collar);
      }
    }
    for (const y of [7.14, 8.04]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(8.1, 0.12, 6, 48), goldMat);
      band.rotation.x = Math.PI / 2;
      band.position.y = y;
      g.add(band);
    }

    return { group: g, w: 17.2, d: 17.2 };
  }

  // 9. Step-Terrace Mansion (Ziggurat stepped green-terrace modern-ancient residence)
  function buildTerraceMansion(pIdx) {
    const g = new THREE.Group();
    const levels = [
      { w: 12.2, h: 4.0, d: 10.6, y: 2.0 },
      { w: 9.4, h: 3.6, d: 8.2, y: 5.8 },
      { w: 6.4, h: 3.2, d: 5.8, y: 9.2 },
    ];
    levels.forEach((lv, i) => {
      const blk = new THREE.Mesh(
        new THREE.BoxGeometry(lv.w, lv.h, lv.d),
        i === 1 ? whitePlasterMat : facadeMats[(pIdx + i) % facadeMats.length]
      );
      blk.position.y = lv.y;
      blk.castShadow = true;
      blk.receiveShadow = true;
      g.add(blk);

      const y=lv.y+lv.h/2;
      const box=(mat,x,y,z,w,h,d)=>{
        const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
        m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;g.add(m);
      };
      box(redSandstoneMat,0,y-.11,0,lv.w+.44,.2,lv.d+.44);
      box(creamStoneMat,0,y+.025,0,lv.w+.67,.09,lv.d+.67);
      for(const s of [-1,1]){
        for(const t of [-1,1]){
          box(warmSandstoneMat,s*(lv.w/2-.11),lv.y,t*(lv.d/2-.11),.42,lv.h,.42);
          box(creamStoneMat,s*(lv.w/2-.11),y-.3,t*(lv.d/2-.11),.56,.15,.56);
        }
        if(i===2)continue;
        const x=s*lv.w*.29,z=lv.d/2-.28;
        box(terracottaTileMat,x,y+.24,z,lv.w*.31,.35,.54);
        box(creamStoneMat,x,y+.415,z,lv.w*.31+.09,.08,.61);
        for(let j=-5;j<=5;j++){
          const u=x+j*lv.w*.027;
          const leaves=new THREE.Mesh(new THREE.DodecahedronGeometry(.25,0),hedgeGreenMat);
          leaves.scale.set(1.14,.74+.24*Math.cos(j*7),1);
          leaves.position.set(u,y+.51,z);g.add(leaves);
          for(let k=0;k<3;k++){
            const bloom=new THREE.Mesh(new THREE.IcosahedronGeometry(.078,0),k===1?creamStoneMat:bougainvilleaMat);
            bloom.position.set(u+.09*(k-1),y+.57+.12*Math.sin(j*3+k),z+.21);g.add(bloom);
          }
        }
      }
      if(i===0){
        box(darkWoodMat,0,1.94,5.38,2.68,2.98,.2);
        box(creamStoneMat,0,3.43,5.51,3.12,.18,.46);
        box(redSandstoneMat,0,3.59,5.97,3.64,.16,1.52);
        for(const s of [-1,1]){
          box(woodBeamMat,s*.609,1.91,5.497,1.17,2.68,.09);
          for(const y of [1.21,2.53]){
            box(darkWoodMat,s*.61,y,5.56,.95,1.06,.06);
            box(woodBeamMat,s*.61,y,5.60,.77,.87,.04);
          }
          box(goldMat,s*.145,1.82,5.68,.055,.4,.09);
          box(warmSandstoneMat,s*1.48,2.02,6.4,.21,3.02,.21);
        }
      }
    });
    addHeritageTrim(g,12.2,4,10.6,{hasParapet:false,hasEaves:false,hasSteps:false});
    for(let j=0;j<3;j++){
      const step=new THREE.Mesh(new THREE.BoxGeometry(3.45+j*.27,.2*(3-j),.53),creamStoneMat);
      step.position.set(0,.1*(3-j),5.92+j*.51);g.add(step);
    }

    return { group: g, w: 13.0, d: 11.2 };
  }

  // 10. Chaitya Tea House / Café (Ajanta barrel-vaulted roof + warm cozy lattice)
  function buildTeaHouse() {
    const g = new THREE.Group();
    const w = 8.4, h = 4.2, d = 7.6;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), warmSandstoneMat);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Ajanta-inspired barrel-vaulted Chaitya roof
    const vault = new THREE.Mesh(
      new THREE.CylinderGeometry(3.9, 3.9, w + 0.8, 16, 1, false, 0, Math.PI),
      redSandstoneMat
    );
    vault.rotation.z = Math.PI / 2;
    vault.rotation.y = Math.PI / 2;
    vault.position.y = h;
    vault.castShadow = true;
    g.add(vault);

    // Glowing horseshoe front gable window
    const archWin = new THREE.Mesh(new THREE.CircleGeometry(2.8, 18, 0, Math.PI), warmGlassMat);
    archWin.position.set(0, h + 0.1, d / 2 + 0.08);
    g.add(archWin);

    const door = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 2.8), warmGlassMat);
    door.position.set(0, 1.5, d / 2 + 0.06);
    g.add(door);

    // Carved golden arch ribs along the Chaitya barrel vault + 3D side arched windows!
    for (let rz = -d * 0.42; rz <= d * 0.44; rz += d * 0.42) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(4.0, 0.16, 8, 20, Math.PI), goldMat);
      rib.position.set(0, h, rz);
      g.add(rib);
    }
    for (const sx of [-1, 1]) {
      for (const sz of [-1.8, 1.8]) {
        const swFrame = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.2, 1.8), darkWoodMat);
        swFrame.position.set(sx * (w / 2 + 0.04), 2.2, sz);
        g.add(swFrame);
        const swGlass = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.7, 1.35), warmGlassMat);
        swGlass.position.set(sx * (w / 2 + 0.06), 2.2, sz);
        g.add(swGlass);
      }
    }

    // Cozy outdoor parasol / seating deck + cafe tables
    const deck = new THREE.Mesh(new THREE.BoxGeometry(w + 1.0, 0.3, 2.6), creamStoneMat);
    deck.position.set(0, 0.15, d / 2 + 1.3);
    g.add(deck);
    for (const tx of [-2.4, 2.4]) {
      const tablePost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.1, 8), darkWoodMat);
      tablePost.position.set(tx, 0.75, d / 2 + 1.5);
      g.add(tablePost);
      const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.1, 12), woodBeamMat);
      tableTop.position.set(tx, 1.32, d / 2 + 1.5);
      g.add(tableTop);
      const umbrella = new THREE.Mesh(new THREE.ConeGeometry(1.15, 0.48, 8), saffronAwningMat);
      umbrella.position.set(tx, 2.45, d / 2 + 1.5);
      g.add(umbrella);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.1, 6), ironRailMat);
      pole.position.set(tx, 1.85, d / 2 + 1.5);
      g.add(pole);
    }
    addHeritageTrim(g, w, h, d, { hasSteps: false, hasParapet: false, hasEaves: false });

    return { group: g, w: w + 1.4, d: d + 3.0 };
  }

  // 11. Courtyard Bungalow (standalone single-family home with pitched hip roof, veranda & garden gate)
  function buildCourtyardBungalow(paletteIdx = 0) {
    const g = new THREE.Group();
    const w = 9.4, h = 4.4, d = 8.4;
    const fMat = facadeMats[paletteIdx % facadeMats.length];

    // Low compound garden wall & lawn pad
    const lawn = new THREE.Mesh(new THREE.BoxGeometry(w + 3.4, 0.14, d + 4.4), hedgeGreenMat);
    lawn.position.set(0, 0.07, 0.6);
    lawn.receiveShadow = true;
    g.add(lawn);

    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), fMat);
    body.position.set(0, h / 2 + 0.2, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Pitched terracotta hip roof with overhanging eaves
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, 3.0, 4), terracottaTileMat);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.06, 1.0, 0.96);
    roof.position.set(0, h + 1.65, 0);
    roof.castShadow = true;
    g.add(roof);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), goldMat);
    finial.position.set(0, h + 3.15, 0);
    g.add(finial);

    // Wrap-around front veranda porch & columns
    const veranda = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.36, 2.2), creamStoneMat);
    veranda.position.set(0, 0.34, d / 2 + 1.0);
    g.add(veranda);
    const vRoof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.9, 0.2, 2.5), redSandstoneMat);
    vRoof.position.set(0, 3.45, d / 2 + 1.15);
    vRoof.rotation.x = 0.22;
    g.add(vRoof);
    for (let i = -2; i <= 2; i++) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 2.95, 8), warmSandstoneMat);
      col.position.set(i * 2.0, 1.9, d / 2 + 1.9);
      col.castShadow = true;
      g.add(col);
    }

    // Low front boundary pillars & gate
    for (const sx of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.0, 0.32), creamStoneMat);
      wall.position.set(sx * 3.8, 0.5, d / 2 + 2.65);
      g.add(wall);
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.55, 0.55), redSandstoneMat);
      pillar.position.set(sx * 1.65, 0.78, d / 2 + 2.65);
      g.add(pillar);
    }
    addHeritageTrim(g, w, h, d, { hasSteps: false, hasParapet: false, hasEaves: false });
    return { group: g, w: w + 3.4, d: d + 4.4 };
  }

  // 12. Stepped Duplex House (standalone 2-story modern-heritage residence with louver screen & pergola)
  function buildSteppedDuplex(paletteIdx = 4) {
    const g = new THREE.Group();
    const w = 9.0, d = 8.6;
    const fMat = facadeMats[paletteIdx % facadeMats.length];

    const floor1 = new THREE.Mesh(new THREE.BoxGeometry(w, 4.0, d), fMat);
    floor1.position.set(0, 2.0, 0);
    floor1.castShadow = true;
    floor1.receiveShadow = true;
    g.add(floor1);

    const floor2 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, 3.8, d * 0.86), whitePlasterMat);
    floor2.position.set(-0.6, 5.9, -0.35);
    floor2.castShadow = true;
    g.add(floor2);

    // Cantilevered terrace & timber louver privacy screen
    const terrace = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.28, d + 0.8), warmSandstoneMat);
    terrace.position.set(0, 4.05, 0.2);
    g.add(terrace);
    for (let l = 0; l < 6; l++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.2, 0.35), darkWoodMat);
      slat.position.set(w * 0.34, 5.7, -1.5 + l * 0.65);
      g.add(slat);
    }

    // Modern glowing picture windows & rooftop pergola
    const glass1 = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.2, 0.24), modernGlassMat);
    glass1.position.set(-1.4, 2.2, d / 2 + 0.05);
    g.add(glass1);
    const glass2 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.0, 0.24), modernGlassMat);
    glass2.position.set(-0.8, 5.9, d * 0.43 - 0.35);
    g.add(glass2);
    for (let b = 0; b < 5; b++) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.16, 0.2), woodBeamMat);
      beam.position.set(-0.6, 8.2, -2.0 + b * 0.9);
      g.add(beam);
    }
    addHeritageTrim(g, w, 4.0, d, { hasParapet: false, hasEaves: false });
    return { group: g, w: w + 1.0, d: d + 1.2 };
  }

  // 13. Garden Cottage (cozy standalone stone home with chimney, gable roof & flower border)
  function buildGardenCottage(paletteIdx = 2) {
    const g = new THREE.Group();
    const w = 7.2, h = 3.8, d = 6.8;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), creamStoneMat);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.1, d * 0.78, w + 1.2, 4), terracottaTileMat);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.0, 0.55, 1.0);
    roof.position.y = h + 1.35;
    roof.castShadow = true;
    g.add(roof);

    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.4, 0.9), redSandstoneMat);
    chimney.position.set(w * 0.28, h + 1.6, -d * 0.2);
    chimney.castShadow = true;
    g.add(chimney);

    // Warm arched bay window & flowering garden hedge
    const bayWin = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.8, 0.55), warmGlassMat);
    bayWin.position.set(-1.5, 2.0, d / 2 + 0.2);
    g.add(bayWin);
    for (const sx of [-1, 1]) {
      const hedge = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.65, 0.75), hedgeGreenMat);
      hedge.position.set(sx * 2.1, 0.35, d / 2 + 0.9);
      g.add(hedge);
      const bloom = new THREE.Mesh(new THREE.DodecahedronGeometry(0.35, 1), bougainvilleaMat);
      bloom.position.set(sx * 2.1, 0.78, d / 2 + 0.9);
      g.add(bloom);
    }
    addHeritageTrim(g, w, h, d, { hasParapet: false, hasEaves: false });
    return { group: g, w: w + 1.2, d: d + 2.0 };
  }

  // 14. Kerala Villa (traditional sloped-tile standalone house with deep timber eaves)
  function buildKeralaVilla(paletteIdx = 3) {
    const g = new THREE.Group();
    const w = 10.2, h = 4.2, d = 8.0;
    const fMat = facadeMats[paletteIdx % facadeMats.length];

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 1.2, 0.7, d + 1.2), darkCarvedStoneMat);
    plinth.position.y = 0.35;
    g.add(plinth);
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), fMat);
    body.position.y = h / 2 + 0.7;
    body.castShadow = true;
    g.add(body);

    // Wide overhanging double-tiered sloped terracotta tile roof
    const lowerRoof = new THREE.Mesh(new THREE.BoxGeometry(w + 2.8, 0.42, d + 2.8), terracottaTileMat);
    lowerRoof.position.y = h + 0.85;
    lowerRoof.castShadow = true;
    g.add(lowerRoof);
    const upperRoof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.72, 2.8, 4), terracottaTileMat);
    upperRoof.rotation.y = Math.PI / 4;
    upperRoof.scale.set(1.12, 1.0, 0.88);
    upperRoof.position.y = h + 2.4;
    upperRoof.castShadow = true;
    g.add(upperRoof);

    // Carved teakwood pillar veranda
    for (let i = -2; i <= 2; i++) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.19, 3.8, 8), darkWoodMat);
      col.position.set(i * 2.1, 2.6, d / 2 + 0.85);
      col.castShadow = true;
      g.add(col);
    }
    return { group: g, w: w + 2.4, d: d + 2.6 };
  }

  // 15. Society Apartment Block (4-story residential complex with balconies & water tanks)
  function buildApartmentBlock(paletteIdx = 0) {
    const g = new THREE.Group();
    const w = 13.4, h = 15.2, d = 9.8;
    const fMat = facadeMats[paletteIdx % facadeMats.length];
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), fMat);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Repeating floor balcony ledges & glowing doors across 3 upper stories
    for (let fl = 1; fl <= 3; fl++) {
      const y = fl * 3.6 + 0.5;
      for (const sx of [-1, 1]) {
        const bal = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.24, 1.2), creamStoneMat);
        bal.position.set(sx * 3.6, y, d / 2 + 0.55);
        g.add(bal);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.9, 0.1), ironRailMat);
        rail.position.set(sx * 3.6, y + 0.55, d / 2 + 1.08);
        g.add(rail);
      }
    }
    // Stairwell core + twin rooftop water tanks
    const stair = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.8, 3.8), redSandstoneMat);
    stair.position.set(0, h + 1.4, -1.6);
    stair.castShadow = true;
    g.add(stair);
    for (const tx of [-4.2, -2.5]) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 1.3, 10), whitePlasterMat);
      tank.position.set(tx, h + 0.65, -2.2);
      g.add(tank);
    }
    addHeritageTrim(g, w, h, d, { hasEaves: false });
    return { group: g, w: w + 1.2, d: d + 1.8 };
  }

  // 16. Heritage School Campus (colonnaded civic building with central pediment & flag mast)
  function buildSchoolCampus(paletteIdx = 2) {
    const g = new THREE.Group();
    const w = 16.0, h = 7.6, d = 9.4;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), creamStoneMat);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    const central = new THREE.Mesh(new THREE.BoxGeometry(6.0, h + 2.2, d + 0.8), warmSandstoneMat);
    central.position.y = (h + 2.2) / 2;
    central.castShadow = true;
    g.add(central);

    const gable = new THREE.Mesh(new THREE.ConeGeometry(4.3, 2.4, 4), redSandstoneMat);
    gable.rotation.y = Math.PI / 4;
    gable.position.y = h + 3.4;
    g.add(gable);

    const clock = new THREE.Mesh(new THREE.CircleGeometry(0.85, 16), clockFaceMat);
    clock.position.set(0, h + 0.9, d / 2 + 0.45);
    g.add(clock);

    // Tall front flag mast with saffron pennant
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 6.2, 8), goldMat);
    pole.position.set(0, 3.1, d / 2 + 2.6);
    g.add(pole);
    const flag = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.72, 0.05), saffronAwningMat);
    flag.position.set(0.75, 5.7, d / 2 + 2.6);
    g.add(flag);

    addHeritageTrim(g, w, h, d, { hasEaves: true });
    return { group: g, w: w + 1.0, d: d + 3.4 };
  }

  // 17. Open-Air Market Pavilion (covered octagonal bazaar with glowing merchant stalls)
  function buildMarketPavilion() {
    const g = new THREE.Group();
    const r = 6.2, h = 4.6;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(r, r + 0.5, 0.4, 8), creamStoneMat);
    base.position.y = 0.2;
    base.receiveShadow = true;
    g.add(base);

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, h, 8), warmSandstoneMat);
      col.position.set(Math.cos(a) * (r - 0.8), h / 2 + 0.3, Math.sin(a) * (r - 0.8));
      col.castShadow = true;
      g.add(col);
    }

    // Octagonal cornice, ridge seams and pendant lamps.
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4, mid=a+Math.PI/8;
      for(const [y,rad,thick,mat] of [[.52,5.4,.61,redSandstoneMat],[4.65,5.4,.56,woodBeamMat],[4.87,6.75,.15,goldMat]]){
        const ring=new THREE.Mesh(new THREE.CylinderGeometry(thick,thick,.21,8),mat);
        ring.position.set(Math.cos(a)*rad,y,Math.sin(a)*rad);g.add(ring);
      }
      const beam=new THREE.Mesh(new THREE.BoxGeometry(.24,.36,4.36),woodBeamMat);
      beam.position.set(Math.cos(mid)*4.99,4.58,Math.sin(mid)*4.99);
      beam.rotation.y=-mid;g.add(beam);
      const seam=new THREE.Mesh(new THREE.CylinderGeometry(.05,.095,7.96,6),goldMat);
      const axis=new THREE.Vector3(-7.3*Math.cos(a),3.2,-7.3*Math.sin(a));
      seam.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),axis.normalize());
      seam.position.set(Math.cos(a)*3.65,6.52,Math.sin(a)*3.65);g.add(seam);
      const pendant=new THREE.Mesh(new THREE.SphereGeometry(.22,8,6),lanternGlowMat);
      pendant.scale.y=1.62;pendant.position.set(4.97*Math.cos(mid),4.08,4.97*Math.sin(mid));g.add(pendant);
    }
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(r + 1.1, 3.2, 8), terracottaTileMat);
    canopy.position.y = h + 1.9;
    canopy.castShadow = true;
    g.add(canopy);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), goldMat);
    finial.position.y = h + 3.55;
    g.add(finial);

    // Inner glowing merchant counters
    const mats = [saffronAwningMat, crimsonAwningMat, tealDomeMat];
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.4;
      const stall = new THREE.Mesh(new THREE.BoxGeometry(2.52, .91, 1.03), woodBeamMat);
      stall.position.set(Math.cos(a) * 2.35, 0.81, Math.sin(a) * 2.35);
      stall.rotation.y = -a + Math.PI / 2;
      g.add(stall);
      const top = new THREE.Mesh(new THREE.BoxGeometry(2.63, 0.13, 1.17), mats[i]);
      top.position.set(Math.cos(a) * 2.35, 1.31, Math.sin(a) * 2.35);
      top.rotation.y = -a + Math.PI / 2;
      g.add(top);
      const display=new THREE.Group();
      display.position.copy(top.position);display.rotation.y=top.rotation.y;
      g.add(display);
      for(let k=-1;k<=1;k++){
        const tray=new THREE.Mesh(new THREE.BoxGeometry(.79,.125,.85),darkWoodMat);
        tray.position.set(k*.835,.126,0);display.add(tray);
        for(let row=0;row<3;row++)for(let j=0;j<3;j++){
          const fruit=new THREE.Mesh(new THREE.SphereGeometry(.124,8,6),
            [saffronAwningMat,crimsonAwningMat,hedgeGreenMat][(i+k+1)%3]);
          fruit.position.set(k*.835+(j-1)*.26,.27+((j+row)%2)*.035,(row-1)*.267);
          fruit.scale.y=.89+.12*((row+j)%3);
          display.add(fruit);
          const leaf=new THREE.Mesh(new THREE.SphereGeometry(.049,5,3),hedgeGreenMat);
          leaf.scale.set(1,.26,.54);leaf.rotation.z=.65;
          leaf.position.copy(fruit.position);leaf.position.y+=.126;leaf.position.x+=.021;
          display.add(leaf);
        }
      }
    }
    return { group: g, w: r * 2, d: r * 2 };
  }

  // 18. Community Hall / Sabha Griha (society clubhouse with colonnade & fluted dome)
  function buildCommunityHall() {
    const g = new THREE.Group();
    const w = 14.5, h = 7.4, d = 11.4;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), warmSandstoneMat);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    const drum = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.7, 1.6, 16), creamStoneMat);
    drum.position.y = h + 0.8;
    g.add(drum);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(4.3, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), tealDomeMat);
    dome.position.y = h + 1.5;
    dome.castShadow = true;
    g.add(dome);
    const kalash = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.4, 8), goldMat);
    kalash.position.y = h + 6.1;
    g.add(kalash);

    // Grand front portico
    const portico = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.4, 3.0), redSandstoneMat);
    portico.position.set(0, 4.4, d / 2 + 1.4);
    g.add(portico);
    for (const sx of [-2.8, -1.0, 1.0, 2.8]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 4.2, 10), creamStoneMat);
      col.position.set(sx, 2.1, d / 2 + 2.4);
      col.castShadow = true;
      g.add(col);
    }
    addHeritageTrim(g, w, h, d, { hasEaves: true });
    return { group: g, w: w + 1.2, d: d + 3.4 };
  }

  // 19. Heritage Wellness Clinic (clean white limestone & terracotta drop-off canopy)
  function buildClinicCenter() {
    const g = new THREE.Group();
    const w = 11.4, h = 6.8, d = 8.8;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), whitePlasterMat);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.5, d + 0.4), tealDomeMat);
    band.position.y = h - 0.25;
    g.add(band);

    // Illuminated red-cross heritage sign above entrance
    const signBg = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.8, 0.2), whitePlasterMat);
    signBg.position.set(0, h + 1.0, d / 2 - 0.2);
    g.add(signBg);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.36, 0.28), crimsonAwningMat);
    crossH.position.set(0, h + 1.0, d / 2 - 0.16);
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.1, 0.28), crimsonAwningMat);
    crossV.position.set(0, h + 1.0, d / 2 - 0.16);
    g.add(crossH, crossV);

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.28, 3.0), tealDomeMat);
    canopy.position.set(0, 3.6, d / 2 + 1.5);
    g.add(canopy);
    for (const sx of [-2.4, 2.4]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.6, 8), darkWoodMat);
      p.position.set(sx, 1.8, d / 2 + 2.6);
      g.add(p);
    }
    const win = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 2.0, 0.18), modernGlassMat);
    win.position.set(0, 5.2, d / 2 + 0.04);
    g.add(win);
    addHeritageTrim(g, w, h, d, { hasEaves: false, hasParapet: false });
    return { group: g, w: w + 1.0, d: d + 3.2 };
  }

  // 20. Observatory Watchtower (Jantar Mantar style stepped tower with wrap-around balcony & brass dome)
  function buildObservatoryTower() {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 5.4, 4.6, 12), redSandstoneMat);
    base.position.y = 2.3;
    base.castShadow = true;
    g.add(base);

    const mid = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 4.2, 6.2, 12), creamStoneMat);
    mid.position.y = 7.7;
    mid.castShadow = true;
    g.add(mid);

    const balc = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 0.35, 16), darkCarvedStoneMat);
    balc.position.y = 10.9;
    g.add(balc);
    const rail = new THREE.Mesh(new THREE.TorusGeometry(4.05, 0.1, 6, 20), goldMat);
    rail.rotation.x = Math.PI / 2;
    rail.position.y = 11.75;
    g.add(rail);

    const topDrum = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.8, 3.0, 12), warmSandstoneMat);
    topDrum.position.y = 12.5;
    g.add(topDrum);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(2.65, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), goldMat);
    dome.position.y = 14.0;
    dome.castShadow = true;
    g.add(dome);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.24, 2.2, 8), goldMat);
    spire.position.y = 17.5;
    g.add(spire);
    return { group: g, w: 10.8, d: 10.8 };
  }

  const builders = {
    ...districtBuilders(warmSandstoneMat, redSandstoneMat, creamStoneMat, goldMat, warmGlassMat, darkCarvedStoneMat, tealDomeMat),
    haveli: buildHaveli,
    modern_villa: buildModernVilla,
    bazaar_shop: buildBazaarShop,
    courtyard_inn: buildCourtyardInn,
    heritage_tower: buildHeritageTower,
    artisan_studio: buildArtisanStudio,
    clock_tower: buildClockTower,
    library_hall: buildLibraryHall,
    terrace_mansion: buildTerraceMansion,
    tea_house: buildTeaHouse,
    // 10 New Building Types & Standalone Houses!
    courtyard_bungalow: buildCourtyardBungalow,
    stepped_duplex: buildSteppedDuplex,
    garden_cottage: buildGardenCottage,
    kerala_villa: buildKeralaVilla,
    apartment_block: buildApartmentBlock,
    school_campus: buildSchoolCampus,
    market_pavilion: buildMarketPavilion,
    community_hall: buildCommunityHall,
    clinic_center: buildClinicCenter,
    observatory_tower: buildObservatoryTower,
  };

  // Preload the 4 high-detail Blender 5.3 sculpted hero building GLBs and clone them cleanly!
  const gltfLoader = new GLTFLoader();
  const glbCache = new Map(); // url -> Promise<THREE.Group>
  const glbUrls = {
    haveli: { url: './assets/bldg_royal_haveli.glb', w: 12.6, d: 11.4 },
    modern_villa: { url: './assets/bldg_modern_villa.glb', w: 12.6, d: 10.6 },
    bazaar_shop: { url: './assets/bldg_bazaar_house.glb', w: 10.4, d: 11.2 },
    heritage_tower: { url: './assets/bldg_shikhara_tower.glb', w: 11.2, d: 11.2 },
  };

  // Bake static pieces once per template, keeping material boundaries and building-level culling.
  const templates = new Map();
  function batchBuilding(root) {
    root.updateMatrixWorld(true);
    const batches = new Map();
    root.traverse(mesh => {
      if (!mesh.isMesh || mesh.material.transparent || Array.isArray(mesh.material)) return;
      const g = mesh.geometry;
      const key = [mesh.material.uuid, !!g.index, Object.keys(g.attributes).sort()].join(':');
      if (!batches.has(key)) batches.set(key, []);
      batches.get(key).push(mesh);
    });
    for (const meshes of batches.values()) {
      if (meshes.length < 2) continue;
      const geometry = mergeGeometries(meshes.map(m => m.geometry.clone().applyMatrix4(m.matrixWorld)));
      if (!geometry) continue;
      const combined = new THREE.Mesh(geometry, meshes[0].material);
      combined.castShadow = meshes.some(m => m.castShadow);
      combined.receiveShadow = true;
      for (const m of meshes) m.removeFromParent();
      root.add(combined);
    }
    return root;
  }

  function loadBuildingGLB(url) {
    if (!glbCache.has(url)) {
      glbCache.set(
        url,
        new Promise((resolve, reject) => {
          gltfLoader.load(
            url,
            (gltf) => {
              const root = gltf.scene;
              root.traverse((c) => {
                if (c.isMesh) {
                  c.castShadow = true;
                  c.receiveShadow = true;
                  const mName = (c.material?.name || '').toLowerCase();
                  if(url===glbUrls.bazaar_shop.url && c.material){
                    if(mName.includes('shopwood'))c.material.userData.marketFinish='oak';
                    if(mName.includes('saffronawning'))c.material.userData.marketFinish='canvas';
                  }
                  if (mName.includes('glass') || mName.includes('glow') || mName.includes('window') || mName.includes('lantern')) {
                    c.material = warmGlassMat;
                  }
                }
              });
              if(url===glbUrls.modern_villa.url){
                // The authored storeys step inward by 35 cm at the back.
                function trim(m,x,y,z,w,h,d){
                  const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);
                  mesh.position.set(x,y,z);mesh.castShadow=mesh.receiveShadow=true;
                  root.add(mesh);
                }
                for(const [y,z] of [[2.56,-4.6],[6.75,-4.25]]){
                  for(const x of [-3.65,.46]){
                    trim(ironRailMat,x,y,z-.045,3.36,2.35,.13);
                    trim(modernGlassMat,x,y,z-.117,3.12,2.1,.075);
                    for(const dx of [-.65,.65])trim(ironRailMat,x+dx,y,z-.17,.069,2.16,.07);
                    trim(ironRailMat,x,y+.55,z-.17,3.16,.065,.07);
                    trim(whitePlasterMat,x,y+1.32,z-.36,3.76,.17,.86);
                    trim(woodBeamMat,x,y-1.25,z-.16,3.54,.16,.52);
                    if(y>4){
                      trim(whitePlasterMat,x,y-1.17,z-.42,3.06,.46,.48);
                      trim(hedgeGreenMat,x,y-.86,z-.42,2.94,.26,.42);
                      for(let i=-3;i<=3;i++)trim(bougainvilleaMat,x+i*.39,y-.72,z-.52,.18,.13,.16);
                    }
                  }
                  for(let j=-2;j<=2;j++)trim(woodBeamMat,4.07+j*.45,y,-4.8,.14,3.54,.24);
                  for(const dz of [-2.1,2.1]){
                    trim(ironRailMat,5.63,y,dz,.11,2.52,2.44);
                    trim(modernGlassMat,5.71,y,dz,.08,2.33,2.26);
                    trim(ironRailMat,5.77,y,dz,.07,2.35,.075);
                    trim(whitePlasterMat,5.91,y+1.33,dz,.7,.15,2.88);
                  }
                }
              }
              finishEnvironment(root);
              resolve(batchBuilding(root));
            },
            undefined,
            reject
          );
        })
      );
    }
    return glbCache.get(url);
  }

  return function spawnBuilding(scene, addCollider, { type, x, z, rotY = 0, palette = 0 }) {
    const glbSpec = glbUrls[type];
    if (glbSpec) {
      const holder = new THREE.Group();
      holder.userData.cityHouse=true;
      holder.position.set(x, 0.08, z);
      holder.rotation.y = rotY;
      if(type==='bazaar_shop'){
        holder.userData.bazaar=true;
        holder.add(bazaarDisplay(palette%4));
      }
      scene.add(holder);

      // Grounded soft contact AO skirt under every Blender-sculpted building
      const aoSkirt = new THREE.Mesh(
        new THREE.PlaneGeometry(glbSpec.w + 1.8, glbSpec.d + 1.8),
        new THREE.MeshBasicMaterial({ color: 0x120d16, transparent: true, opacity: 0.34, depthWrite: false })
      );
      aoSkirt.rotation.x = -Math.PI / 2;
      aoSkirt.position.y = 0.03;
      holder.add(aoSkirt);

      const colW = Math.abs(Math.cos(rotY)) > 0.5 ? glbSpec.w : glbSpec.d;
      const colD = Math.abs(Math.cos(rotY)) > 0.5 ? glbSpec.d : glbSpec.w;
      const col = holder.cityCollider = addCollider(x, z, colW + 0.5, colD + 0.5, 9.5, true);

      loadBuildingGLB(glbSpec.url)
        .then((template) => {
          const inst = template.clone(true);
          holder.add(inst);
          holder.userData.refreshBounds=true;
          // Tighten 3D collider & roof height to exact loaded Blender mesh bounds!
          holder.updateMatrixWorld(true);
          const box = new THREE.Box3().setFromObject(inst);
          if (isFinite(box.min.x) && isFinite(box.max.y)) {
            col.minX = box.min.x;
            col.maxX = box.max.x;
            col.minZ = box.min.z;
            col.maxZ = box.max.z;
            col.maxY = Math.max(4.0, box.max.y - 0.35);
          }
        })
        .catch((err) => console.error('Building GLB load error:', err));
      return;
    }

    const fn = builders[type] || buildHaveli;
    const key = type + ':' + palette;
    if (!templates.has(key)) templates.set(key, batchBuilding(fitWindows(fn(palette).group,type)));
    const group = templates.get(key).clone();
    group.userData.cityHouse=true;
    group.position.set(x, 0.08, z);
    group.rotation.y = rotY;
    scene.add(group);

    if(type==='market_pavilion'){
      // Keep the arcade open. The canopy, eight pillars and three counters
      // still share one destruction target and reset together.
      const roof=addCollider(x,z,13.5,13.5,8.2,true);
      roof.minY=4.55;
      const base=addCollider(x,z,11.5,11.5,.48,true);
      base.floorOnly=true;
      group.cityParts=[roof,base];
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4-rotY;
        group.cityParts.push(addCollider(x+5.4*Math.cos(a),z+5.4*Math.sin(a),.5,.5,4.98));
      }
      for(let i=0;i<3;i++){
        const a=i*2*Math.PI/3+.4-rotY,c=Math.cos(a),s=Math.sin(a);
        group.cityParts.push(addCollider(x+2.35*c,z+2.35*s,Math.abs(s)*2.63+Math.abs(c)*1.17,
          Math.abs(c)*2.63+Math.abs(s)*1.17,1.83));
      }
      return;
    }
    // Keep stepped terraces, domes and the open court separate for flight and landings.
    if (group.userData.roofs) {
      const c = Math.cos(rotY), s = Math.sin(rotY);
      group.cityParts=[];
      for (const r of group.userData.roofs) {
        group.cityParts.push(addCollider(x+c*r.x+s*r.z,z-s*r.x+c*r.z,
          Math.abs(c)*r.w+Math.abs(s)*r.d,Math.abs(s)*r.w+Math.abs(c)*r.d,r.h+.08,true));
      }
      return;
    }
    group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(group);
    const bw = Math.max(2.0, (box.max.x - box.min.x) - 0.45);
    const bd = Math.max(2.0, (box.max.z - box.min.z) - 0.45);
    const cx = (box.min.x + box.max.x) * 0.5;
    const cz = (box.min.z + box.max.z) * 0.5;
    const roofY = Math.max(4.5, box.max.y - 0.4);
    group.cityCollider=addCollider(cx, cz, bw, bd, roofY, true);
  };
}
