import {spiceDisplay} from './marketDetails.js';
import * as THREE from 'three';

/**
 * Distinct architectural identity, ceremonial gateway arches, themed banners,
 * lanterns, and merchant props for each district of Kailasa Nagari.
 */
export function buildCityDistricts(scene, addCollider, getTerrainHeight) {
  const animatedBanners = [];
  const animatedGlows = [];

  const sandstone = new THREE.MeshStandardMaterial({ color: 0xd9b38c, roughness: 0.78, metalness: 0.08 });
  const darkStone = new THREE.MeshStandardMaterial({ color: 0x3b3532, roughness: 0.85, metalness: 0.12 });
  const brass = new THREE.MeshStandardMaterial({ name:'brass', color: 0xf2c249, roughness: 0.28, metalness: 0.82 });
  const emeraldWater = new THREE.MeshStandardMaterial({ color: 0x1e8f7e, roughness: 0.14, metalness: 0.28, transparent: true, opacity: 0.86 });

  const makeBannerMat = (hex) =>
    new THREE.MeshStandardMaterial({
      color: hex,
      roughness: 0.65,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });

  const makeGlowMat = (hex, intensity = 1.6) =>
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(hex).multiplyScalar(intensity),
    });

  // Reusable ornate district gateway arch spanning a street
  function addDistrictArch(x, z, rotY, width, height, accentHex, lanternHex, labelColorHex = 0xf2c249) {
    const gy = getTerrainHeight(x, z);
    const grp = new THREE.Group();
    grp.position.set(x, gy, z);
    grp.rotation.y = rotY;

    const accentMat = makeBannerMat(accentHex);
    const trimMat = new THREE.MeshStandardMaterial({ color: labelColorHex, roughness: 0.3, metalness: 0.78 });
    const glowMat = makeGlowMat(lanternHex, 1.9);

    for (const s of [-1, 1]) {
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.9, 1.35), darkStone);
      base.position.set(s * (width * 0.5), 0.45, 0);
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, height, 10), sandstone);
      pillar.position.set(s * (width * 0.5), 0.9 + height * 0.5, 0);
      pillar.castShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.45, 1.25), trimMat);
      cap.position.set(s * (width * 0.5), 0.9 + height + 0.1, 0);
      // Hanging glowing lantern on inner bracket
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.12, 0.12), brass);
      arm.position.set(s * (width * 0.5 - 0.55), height - 0.6, 0);
      const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), glowMat);
      lantern.position.set(s * (width * 0.5 - 0.92), height - 1.05, 0);
      grp.add(base, pillar, cap, arm, lantern);
      animatedGlows.push({ mesh: lantern, baseScale: 1, phase: x * 0.13 + s });
    }

    // Double tiered ceremonial lintel with crest finial
    const beam1 = new THREE.Mesh(new THREE.BoxGeometry(width + 2.4, 0.72, 1.15), sandstone);
    beam1.position.set(0, 0.9 + height + 0.52, 0);
    beam1.castShadow = true;
    const beam2 = new THREE.Mesh(new THREE.BoxGeometry(width + 3.2, 0.42, 1.45), accentMat);
    beam2.position.set(0, 0.9 + height + 1.08, 0);
    const beam3 = new THREE.Mesh(new THREE.BoxGeometry(width * 0.58, 0.56, 0.9), trimMat);
    beam3.position.set(0, 0.9 + height + 1.56, 0);
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.35, 8), brass);
    finial.position.set(0, 0.9 + height + 2.45, 0);
    grp.add(beam1, beam2, beam3, finial);

    // Suspended swaying silk pennant strips beneath arch
    const count = 5;
    for (let i = 0; i < count; i++) {
      const px = -width * 0.34 + (i / (count - 1)) * width * 0.68;
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 1.45), accentMat);
      strip.position.set(px, 0.9 + height - 0.58, 0);
      grp.add(strip);
      grp.userData.breakable='mast';
    grp.cityCollider={minX:x-.32,maxX:x+.32,minZ:z-.32,maxZ:z+.32,maxY:height+.8};
    animatedBanners.push({ mesh: strip, baseRotX: 0, phase: x * 0.11 + i * 0.9, amp: 0.14 });
    }

    scene.add(grp);
    if (addCollider) {
      for (const s of [-1, 1]) {
        const wx = x + Math.cos(rotY) * s * (width * 0.5);
        const wz = z - Math.sin(rotY) * s * (width * 0.5);
        grp.userData.breakable='arch';
        (grp.cityParts??=[]).push(addCollider(wx,wz,1.2,1.2,height+2,false));
      }
    }
  }

  // Tall swaying ceremonial banner mast
  function addBannerMast(x, z, colorHex, height = 7.4) {
    const gy = getTerrainHeight(x, z);
    const grp = new THREE.Group();
    grp.position.set(x, gy, z);
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.65, 8), darkStone);
    plinth.position.y = 0.325;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, height, 8), brass);
    pole.position.y = 0.65 + height * 0.5;
    pole.castShadow = true;
    const crossBar = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.09, 0.09), brass);
    crossBar.position.set(0.45, height + 0.15, 0);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 2.75), makeBannerMat(colorHex));
    flag.position.set(0.48, height - 1.25, 0);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), brass);
    finial.position.y = height + 0.78;
    grp.add(plinth, pole, crossBar, flag, finial);
    scene.add(grp);
    animatedBanners.push({ mesh: flag, baseRotX: 0, phase: x * 0.21 + z * 0.17, amp: 0.18 });
  }

  // Vibrant Spice Bazaar stall with striped fabric canopy & glowing oil lamp
  function addMarketStall(x, z, rotY, canopyHex) {
    const gy = getTerrainHeight(x, z);
    const grp = new THREE.Group();
    grp.position.set(x, gy, z);
    grp.rotation.y = rotY;
    const counter = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.05, 1.45), sandstone);
    counter.position.y = 0.525;
    counter.castShadow = true;
    grp.add(counter);
    for (const s of [-1, 1]) {
      const postF = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.8, 6), brass);
      postF.position.set(s * 1.48, 1.4, 0.62);
      const postB = postF.clone();
      postB.position.z = -0.62;
      grp.add(postF, postB);
    }
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.16, 2.2), makeBannerMat(canopyHex));
    canopy.position.set(0, 2.82, 0);
    canopy.rotation.x = 0.18;
    canopy.castShadow = true;
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), makeGlowMat(0xffc95e, 2.1));
    lamp.position.set(0, 2.45, 0.55);
    // Colorful spice bowls on counter
    const spiceColors = [0xff6b2b, 0xf2c94c, 0xd63031, 0x27ae60];
    for (let i = 0; i < 4; i++) {
      const bowl = new THREE.Mesh(
        new THREE.ConeGeometry(0.24, 0.22, 8),
        makeBannerMat(spiceColors[i])
      );
      bowl.position.set(-1.05 + i * 0.70, 1.15, 0.12);
      grp.add(bowl);
    }
    canopy.material.userData.marketFinish='canvas';
    grp.add(canopy, lamp, spiceDisplay());
    scene.add(grp);
    grp.userData.breakable="stall";if (addCollider) grp.cityCollider=addCollider(x, z, 3.0, 1.6, 2.8, false);
    animatedGlows.push({ mesh: lamp, baseScale: 1, phase: x + z });
  }

  // Carved Emerald Park Water Basin with glowing jade wishing lantern
  function addGardenBasin(x, z) {
    const gy = getTerrainHeight(x, z);
    const grp = new THREE.Group();
    grp.position.set(x, gy, z);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.85, 0.65, 16), sandstone);
    rim.position.y = 0.325;
    const water = new THREE.Mesh(new THREE.CylinderGeometry(2.25, 2.25, 0.18, 16), emeraldWater);
    water.position.y = 0.62;
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 1.35, 8), darkStone);
    pedestal.position.y = 0.95;
    const lotus = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), makeGlowMat(0x4effc8, 1.8));
    lotus.position.y = 1.9;
    grp.add(rim, water, pedestal, lotus);
    scene.add(grp);
    grp.userData.breakable="basin";if (addCollider) grp.cityCollider=addCollider(x, z, 4.8, 4.8, 1.8, false);
    animatedGlows.push({ mesh: lotus, baseScale: 1, phase: x * 0.3 });
  }

  // 1. HERITAGE MARKET AVENUE (z = 22) — Saffron, Crimson & Gold Spice Bazaar District
  addDistrictArch(-20, 22, Math.PI / 2, 13.6, 7.6, 0xc94228, 0xffb347);
  addDistrictArch(20, 22, Math.PI / 2, 13.6, 7.6, 0xc94228, 0xffb347);
  const marketColors = [0xd64527, 0xe89b1e, 0x2456a4, 0x8e24aa, 0x1e8449];
  for (let i = 0; i < 4; i++) {
    const mx = i === 3 ? 64.0 : 28 + i * 9.5;
    addMarketStall(-mx, 14.5, 0, marketColors[i % marketColors.length]);
    addMarketStall(-mx, 29.5, Math.PI, marketColors[(i + 2) % marketColors.length]);
    addMarketStall(mx, 14.5, 0, marketColors[(i + 1) % marketColors.length]);
    addMarketStall(mx, 29.5, Math.PI, marketColors[(i + 3) % marketColors.length]);
  }

  // West & East Botanical Chhatri Parks — grand lotus ponds are built in lotusPond.js!
  addDistrictArch(-40, 60, Math.PI / 2, 9.6, 6.8, 0x1d7a5e, 0x52ffca, 0xe8c96b);
  addDistrictArch(40, 60, Math.PI / 2, 9.6, 6.8, 0x1d7a5e, 0x52ffca, 0xe8c96b);

  // 3. GARDEN RING ROAD (z = 100) — Royal Indigo & Brass Lantern Promenade
  addDistrictArch(-20, 100, Math.PI / 2, 13.6, 7.8, 0x2b3e88, 0x62d9ff, 0xf2c249);
  addDistrictArch(20, 100, Math.PI / 2, 13.6, 7.8, 0x2b3e88, 0x62d9ff, 0xf2c249);
  const gardenMastXs = [30, 41, 64.0, 75.0];
  for (let i = 0; i < gardenMastXs.length; i++) {
    const lx = gardenMastXs[i];
    addBannerMast(-lx, 93.2, 0x2b3e88, 6.6);
    addBannerMast(lx, 93.2, 0x2b3e88, 6.6);
  }

  // 4. RAJPATH HERITAGE BOULEVARD (x = 0) — Crimson & Gold Processional Axis
  for (const bz of [8, 36, 54, 72, 88, 112]) {
    addBannerMast(-10.8, bz, 0xb8292f, 7.6);
    addBannerMast(10.8, bz, 0xb8292f, 7.6);
  }

  // 5. SACRED LOTUS KUND PLAZA (z = -24) — Luminous Cyan & Gold Sanctum Brazier Ring
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rx = Math.cos(a) * 18.5;
    const rz = -24 + Math.sin(a) * 10.5;
    const gy = getTerrainHeight(rx, rz);
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 2.2, 8), darkStone);
    pillar.position.set(rx, gy + 1.1, rz);
    const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), makeGlowMat(0x52f2ff, 2.0));
    flame.position.set(rx, gy + 2.55, rz);
    scene.add(pillar, flame);
    animatedGlows.push({ mesh: flame, baseScale: 1, phase: i * 0.8 });
  }

  function update(elapsed) {
    for (let i = 0; i < animatedBanners.length; i++) {
      const b = animatedBanners[i];
      b.mesh.rotation.x = b.baseRotX + Math.sin(elapsed * 2.1 + b.phase) * b.amp;
      b.mesh.rotation.z = Math.cos(elapsed * 1.4 + b.phase) * (b.amp * 0.35);
    }
    for (let i = 0; i < animatedGlows.length; i++) {
      const g = animatedGlows[i];
      const pulse = 0.88 + Math.sin(elapsed * 3.2 + g.phase) * 0.16;
      g.mesh.scale.setScalar(g.baseScale * pulse);
    }
  }

  return { update };
}
