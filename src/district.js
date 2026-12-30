import * as T from 'three';

// Local +Z is the street. All components are baked together by batchBuilding.
export function districtBuilders(stone, red, ivory, gold, glass, basalt, teal) {
  const mat = color => new T.MeshStandardMaterial({ color, roughness: .78 });
  const wood = new T.MeshStandardMaterial({name:'wood',color:0x562937,roughness:.77}), jade = mat(0x155568), rose = mat(0xb74241);
  const plaster = [mat(0xf5ce92), mat(0xe78f71), ivory, mat(0x8ac5bb)];
  const leaf = mat(0x388261);
  function build(kind, palette) {
    const group = new T.Group();
    const roofs = group.userData.roofs = [];
    const roof = (x,z,w,d,h) => roofs.push({x,z,w,d,h});
    group.name = kind;
    const wall = plaster[palette % plaster.length];
    function part(m, geo, x,y,z, angle=0) {
      const mesh = new T.Mesh(geo,m);
      mesh.position.set(x,y,z);
      mesh.rotation.y = angle;
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
      return mesh;
    }
    const box = (m,x,y,z,w,h,d,a) => part(m,new T.BoxGeometry(w,h,d),x,y,z,a);
    const drum = (m,x,y,z,r,b,h,n=12) => part(m,new T.CylinderGeometry(r,b,h,n),x,y,z);
    function crown(x,y,z,r) {
      roof(x,z,r*1.72,r*1.72,y+r*.9);
      drum(red,x,y,z,r,r*.9,.34);
      part(teal,new T.SphereGeometry(r*.91,16,9,0,Math.PI*2,0,Math.PI/2),x,y+.12,z);
      drum(gold,x,y+r+.34,z,.025,.19,.9);
      drum(gold,x,y+r,z,.32,.32,.14);
    }
    function deck(x,y,z,w,d,m=jade) {
      box(wood,x,y-.16,z,w-.38,.25,d-.38);
      box(m,x,y,z,w,.2,d);
      box(gold,x,y+.1,z,w+.04,.045,d+.04);
    }
    function bay(x,y,z,a,door=false) {
      const at = (m,u,v,p,w,h,d) => box(m,x+u*Math.cos(a)+p*Math.sin(a),y+v,z-u*Math.sin(a)+p*Math.cos(a),w,h,d,a);
      at(wood,0,1.52,.04,1.65,2.66,.14);
      at(door ? red : glass,0,1.55,.13,1.38,2.34,.08);
      for (const u of [-.73,0,.73]) at(wood,u,1.56,.2,.09,2.46,.12);
      for (const v of [.42,2,2.68]) at(gold,0,v,.21,1.48,.055,.09);
      for (let i=-2;i<=2;i++) at(wood,i*.24,2.35,.22,.052,.64,.055);
      at(ivory,0,2.91,.22,1.98,.15,.68);
      if (!door) {
        at(red,0,.46,.29,1.87,.22,.62);
        for (const u of [-.64,.64]) at(stone,u,.22,.2,.19,.4,.31);
      } else at(gold,.15,1.2,.26,.08,.35,.08);
    }
    // Recessed windows wrap the back and both ends, including stepped upper stories.
    function floor(x,y,z,w,d,m,entry=false) {
      roof(x,z,w+.35,d+.35,y+3.51);
      box(m,x,y+1.7,z,w,3.4,d);
      deck(x,y+3.4,z,w+.67,d+.67);
      for (let f=0;f<4;f++) {
        const a=f*Math.PI/2, span=f%2?d:w, depth=f%2?w:d;
        const count=Math.max(1,Math.floor(span/2.45));
        for (let j=0;j<count;j++) {
          const u=((j+.5)/count-.5)*span;
          bay(x+Math.cos(a)*u+Math.sin(a)*depth/2,y,z-Math.sin(a)*u+Math.cos(a)*depth/2,a,
            entry && f===0 && j===Math.floor(count/2));
        }
      }
      for (const s of [-1,1]) for (const t of [-1,1]) {
        box(red,x+s*w/2,y+1.7,z+t*d/2,.28,3.4,.28);
        box(ivory,x+s*w/2,y+3,z+t*d/2,.48,.36,.48);
      }
    }
    function veranda(x,y,z,w,n) {
      roof(x,z-.44,w+.55,1.55,y+3.27);
      for (let i=0;i<=n;i++) {
        const u=x+w*(i/n-.5);
        drum(stone,u,y+1.5,z,.115,.17,3,8);
        for (const v of [.23,2.78]) drum(gold,u,y+v,z,.25,.25,.19,8);
        if (i<n) {
          const r=w/n/2;
          part(ivory,new T.TorusGeometry(r,.105,6,16,Math.PI),u+r,y+2,z).scale.y=.7/r;
          drum(glass,u+r,y+2.42,z,.13,.18,.34,6);
        }
      }
      deck(x,y+3.16,z-.44,w+.8,1.66,red);
    }
    function pot(x,y,z,r) {
      drum(red,x,y+.32,z,.43,.28,.64);
      drum(gold,x,y+.62,z,.46,.46,.1);
      for (let i=0;i<5;i++) part(leaf,new T.IcosahedronGeometry(r,1),x+Math.cos(i*3)*.32,y+.85+i*.13,z+Math.sin(i*3)*.31).scale.y=.66;
    }
    function rail(y,z,w) {
      box(wood,0,y+.73,z,w,.12,.12);
      for (let x=-w/2;x<=w/2;x+=.38) box(gold,x,y+.36,z,.06,.74,.06);
    }
    deck(0,.32,0,11.1,10.3,basalt);
    for(let i=0;i<3;i++) box(ivory,0,.07+i*.1,5.53-i*.24,3.7,.16+i*.1,.46);
    switch(kind) {
      case 'monsoon_baths':
        floor(0,.4,-.65,9.6,7,wall,true);
        veranda(0,.4,4.4,9.6,4);
        crown(0,3.98,-.6,3.15);
        for(const x of [-4,4]) {
          drum(rose,x,3.35,2.7,.59,.8,6);
          for(const y of [4,5.8,6.3]) drum(gold,x,y,2.7,.83,.83,.16);
          crown(x,6.44,2.7,.84);
        }
        break;
      case 'silk_exchange':
        for(let i=0;i<3;i++) {
          floor(0,.4+i*3.4,-.68,9.5,7.3,i===1?ivory:wall,!i);
          if(i) rail(.45+i*3.4,3.32,9.6);
        }
        for(let i=-6;i<=6;i++) {
          const m=[jade,rose,gold][(i+6)%3];
          box(m,i*.74,3.17,3.89,.735,.1,2.01).rotation.x=.32;
          box(m,i*.74,2.68,4.83,.735,.45,.09);
          if (!(i%2)) box(m,i*.74,8.52,3.47,.48,3.56,.06);
        }
        for(const x of [-4,4]) pot(x,.4,4.35,.53);
        break;
      case 'wind_palace':
        for(let i=0;i<5;i++) {
          const w=10-i*1.34;
          floor(0,.4+i*3.4,-.35,w,8-i*.87,rose,!i);
          for(const s of [-1,1]) crown(s*(w/2-.22),3.92+i*3.4,3.38-i*.435,.61);
        }
        crown(0,17.95,-.4,1.46);
        break;
      case 'rail_depot':
        floor(0,.4,-1.45,10,5.6,ivory,true);
        for (let i=0;i<3;i++) {
          const x=(i-1)*3.22;
          roof(x,0,3.22,8.94,5.43);
          part(jade,new T.CylinderGeometry(1.68,1.68,8.96,18,1,true,Math.PI/2,Math.PI),x,3.98,0).rotation.x=Math.PI/2;
          part(gold,new T.TorusGeometry(1.64,.09,6,24,Math.PI),x,3.98,4.5);
          for(const z of [-4.5,4.5]) box(wood,x,3.96,z,3.26,.18,.24);
        }
        for(const x of [-4.83,-1.61,1.61,4.83]) drum(wood,x,2.14,4.38,.1,.17,3.55);
        for(const x of [-3,3]) box(red,x,.9,3,2,.18,.67);
        break;
      case 'sky_garden':
        for(let i=0;i<4;i++){
          const x=i%2?1.05:-1.05, y=.4+3.4*i;
          floor(x,y,-.75,7.48,6.45,i%2?ivory:wall,!i);
          deck(0,y+3.4,0,10.72,9.24,teal);
          roof(0,0,10.72,9.24,y+3.52);
          rail(y+3.55,4.44,10);
          for(const u of [-4,-2,2,4]) pot(u,y+3.55,3.35,.58);
        }
        for(const x of [-4,4]) box(wood,x,15.42,-1,.18,3.2,.22);
        for(let i=-5;i<=5;i++) box(wood,i*.85,17,-1,.29,.18,5);
        break;
      case 'bell_foundry':
        floor(0,.4,-.7,9,7.45,red,true);
        for(const x of [-3.38,3.38]) {
          drum(wood,x,6,-2,.54,1.18,9);
          for(const y of [7.2,9.6,10.45]) drum(gold,x,y,-2,.76,.76,.22);
        }
        for(const x of [-1.9,1.9]) box(wood,x,6,2,.42,4.6,.42);
        deck(0,8.33,2,5.4,4,red);
        roof(0,2,5.4,4,8.45);
        for(const x of [-3.38,3.38]) roof(x,-2,1.46,1.46,10.55);
        drum(gold,0,6.65,2,.4,1.19,2.62);
        drum(gold,0,5.35,2,1.27,1.31,.19);
        drum(wood,0,5.07,2,.17,.2,.46);
        break;
      case 'lotus_theatre':
        roof(0,-.5,9.7,9.7,8.35);
        drum(wall,0,3.62,-.5,4.95,4.95,6.46,24);
        for(const y of [3.4,3.58,5.85]) drum(y===3.4?jade:gold,0,y,-.5,5.18,5.18,.14,32);
        for(let i=0;i<16;i++) {
          const a=i*Math.PI/8,x=Math.sin(a),z=Math.cos(a);
          bay(x*4.94,.42,z*4.94-.5,a,!i);
          const petal=part(i%2?rose:red,new T.SphereGeometry(1,10,8),x*3.1,7.18,z*3.1-.5,a);
          petal.scale.set(.98,1.18,2.7);
          petal.rotation.order='YXZ'; petal.rotation.x=.52;
          box(wood,4.95*x,4.66,4.95*z-.5,1.38,1.93,.15,a);
          box(glass,5.04*x,4.66,5.04*z-.5,1.17,1.68,.1,a);
          for (const s of [-1,1]) {
            const lattice=box(gold,5.12*x,4.66,5.12*z-.5,.06,1.97,.07,a);
            lattice.rotation.order='YXZ'; lattice.rotation.z=s*.55;
          }
          part(ivory,new T.TorusGeometry(.86,.093,5,16,Math.PI),x*5.13,5.25,z*5.13-.5,a);
          box(gold,4.98*Math.sin(a+.196),4.66,4.98*Math.cos(a+.196)-.5,.18,2.17,.23,a+.196);
        }
        crown(0,8,-.5,2.2);
        break;
      case 'scribes_court':
        floor(0,.4,-2.55,9.9,3.45,wall,true);
        for(const x of [-3.54,3.54]) {
          floor(x,.4,1.67,2.9,4.9,ivory);
          floor(x,3.8,1.67,2.9,4.9,wall);
          crown(x,7.38,2.45,1.49);
        }
        veranda(0,.4,.19,4.12,2);
        for(const x of [-1.5,1.5]) pot(x,.4,3.96,.48);
        break;
      case 'signal_spire':
        floor(0,.4,0,9,8,wall,true);
        for(let i=0;i<6;i++){
          const y=4.0+i*2.4;
          drum(jade,0,y+1.18,0,2.29,2.65,2.4,8);
          drum(gold,0,y,0,2.84,2.84,.17,8);
          for(let j=0;j<8;j++){
            const a=(j+.5)*Math.PI/4;
            box(glass,Math.sin(a)*2.32,y+1.23,Math.cos(a)*2.32,1.47,1.48,.26,a);
          }
        }
        roof(0,0,6.88,6.88,21.2);
        roof(0,0,3,3,22.55);
        drum(wood,0,18.7,0,4,2.7,.95);
        drum(glass,0,19.92,0,3.66,3.66,1.6);
        drum(teal,0,21.65,0,.3,4.32,2.06);
        drum(gold,0,23.47,0,.02,.17,2.58);
        break;
      case 'river_inn':
        for(let i=0;i<2;i++){
          const y=.4+i*3.4;
          floor(0,y,-.92,9.44,6.55,wall,!i);
          veranda(0,y,4.03,9.42,5);
          if(i) rail(y,4.11,9.44);
        }
        for(const s of [-1,1]){
          box(jade,0,8.66,s*2.4,10.94,.29,5.87).rotation.x=s*.48;
          for(let i=-9;i<=9;i++) box(teal,i*.56,8.84,s*2.4,.09,.11,5.87).rotation.x=s*.48;
        }
        box(gold,0,10.14,0,11,.22,.32);
        for(let i=-3;i<=3;i++) roof(0,i*1.45,10.9,1.46,10.16-Math.abs(i)*.73);
        for(const x of [-4,4]) pot(x,.4,3.18,.47);
        break;
    }
    return {group};
  }
  const types=['monsoon_baths','silk_exchange','wind_palace','rail_depot','sky_garden',
    'bell_foundry','lotus_theatre','scribes_court','signal_spire','river_inn'];
  return Object.fromEntries(types.map(type=>[type,palette=>build(type,palette)]));
}
