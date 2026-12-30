import * as THREE from 'three';

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return { canvas, ctx: canvas.getContext('2d') };
}

/**
 * 4-step crisp anime cel-shading ramp for MeshToonMaterial.
 */
export function createToonGradientMap() {
  const colors = new Uint8Array([
    88, 88, 108, 255,
    158, 152, 168, 255,
    222, 220, 224, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(colors, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a real tangent-space PBR Normal Map from any CanvasTexture's luminance heightfield
 * plus subtle micro-noise, so carved sandstone blocks, window frames, paving slabs, and asphalt
 * catch real 3D directional lighting relief!
 */
export function createNormalMapFromTexture(sourceTex, strength = 2.2, noiseAmp = 0.08) {
  const srcImg = sourceTex.image;
  const w = srcImg.width;
  const h = srcImg.height;
  const srcCtx = srcImg.getContext('2d');
  const srcData = srcCtx.getImageData(0, 0, w, h).data;

  const height = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const r = srcData[i * 4] / 255;
    const g = srcData[i * 4 + 1] / 255;
    const b = srcData[i * 4 + 2] / 255;
    const lum = r * 0.299 + g * 0.587 + b * 0.114;
    const n = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    height[i] = lum + (n - 0.5) * noiseAmp;
  }

  const { canvas, ctx } = makeCanvas(w, h);
  const out = ctx.createImageData(w, h);
  const dst = out.data;

  for (let y = 0; y < h; y++) {
    const ym = (y - 1 + h) % h;
    const yp = (y + 1) % h;
    for (let x = 0; x < w; x++) {
      const xm = (x - 1 + w) % w;
      const xp = (x + 1) % w;
      const dx = (height[y * w + xp] - height[y * w + xm]) * strength;
      const dy = (height[yp * w + x] - height[ym * w + x]) * strength;
      const dz = 1.0;
      const invLen = 1.0 / Math.sqrt(dx * dx + dy * dy + dz * dz);

      const idx = (y * w + x) * 4;
      dst[idx]     = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round(( dz * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  ctx.putImageData(out, 0, 0);

  const normTex = new THREE.CanvasTexture(canvas);
  normTex.wrapS = sourceTex.wrapS;
  normTex.wrapT = sourceTex.wrapT;
  normTex.repeat.copy(sourceTex.repeat);
  return normTex;
}

/**
 * Generates a procedural PBR roughness noise map (stone grain + weathered specular variation).
 */
export function createRoughnessNoiseMap(baseRoughness = 0.78, variance = 0.22, repeatX = 2, repeatY = 2) {
  const { canvas, ctx } = makeCanvas(256, 256);
  const img = ctx.createImageData(256, 256);
  const d = img.data;
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const n1 = Math.sin(x * 0.17 + y * 0.13) * Math.cos(x * 0.09 - y * 0.21);
      const n2 = Math.sin(x * 0.61 - y * 0.47) * 0.4;
      const val = THREE.MathUtils.clamp(baseRoughness + (n1 * 0.5 + n2) * variance, 0.18, 0.98);
      const byte = Math.round(val * 255);
      const idx = (y * 256 + x) * 4;
      d[idx] = d[idx + 1] = d[idx + 2] = byte;
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

export function createCarvedSandstoneTexture({
  base = '#dda06b',
  dark = '#7b4328',
  highlight = '#f8cfa0',
  repeatX = 2,
  repeatY = 2,
  frieze = true,
} = {}) {
  const { canvas, ctx } = makeCanvas(512, 512);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 236, 200, 0.08)' : 'rgba(110, 52, 24, 0.07)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 28 + Math.random() * 54, 6 + Math.random() * 12);
  }

  const rows = 8;
  const rowH = 512 / rows;
  ctx.strokeStyle = dark;
  ctx.lineWidth = 3.5;
  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();

    ctx.strokeStyle = highlight;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, y + 3);
    ctx.lineTo(512, y + 3);
    ctx.stroke();
    ctx.strokeStyle = dark;
    ctx.lineWidth = 3.5;

    const cols = 4;
    const offset = (r % 2) * (512 / cols / 2);
    for (let c = 0; c <= cols; c++) {
      const x = (c * (512 / cols) + offset) % 512;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + rowH);
      ctx.stroke();
    }
  }

  if (frieze) {
    const bandY = 192;
    const bandH = 64;
    ctx.fillStyle = dark;
    ctx.fillRect(0, bandY, 512, bandH);
    ctx.fillStyle = highlight;
    ctx.fillRect(0, bandY + 4, 512, 5);
    ctx.fillRect(0, bandY + bandH - 9, 512, 5);

    for (let x = 16; x < 512; x += 32) {
      ctx.strokeStyle = highlight;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, bandY + 35, 11, Math.PI, 0, false);
      ctx.stroke();
      ctx.fillStyle = base;
      ctx.beginPath();
      ctx.arc(x, bandY + 36, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Creates a realistic warm interior-lit Indian carved-mullion window texture + matching emissiveMap
 * so windows glow with soft amber interior depth instead of flat neon yellow.
 */
export function createEmissiveWindowTexture() {
  const { canvas: mapCanvas, ctx: mCtx } = makeCanvas(256, 256);
  const { canvas: emCanvas, ctx: eCtx } = makeCanvas(256, 256);

  // Sky tint in daylight, separate emission for lamps at dusk.
  const radGrad=mCtx.createLinearGradient(0,0,0,256);
  radGrad.addColorStop(0,'#789db2');
  radGrad.addColorStop(.45,'#42617b');
  radGrad.addColorStop(.57,'#23374b');
  radGrad.addColorStop(1,'#463948');
  mCtx.fillStyle = radGrad;
  mCtx.fillRect(0, 0, 256, 256);

  const emGrad = eCtx.createRadialGradient(128, 104, 12, 128, 128, 145);
  emGrad.addColorStop(0, '#ffd894');
  emGrad.addColorStop(0.45, '#cc7224');
  emGrad.addColorStop(0.85, '#4f2008');
  emGrad.addColorStop(1, '#120602');
  eCtx.fillStyle = emGrad;
  eCtx.fillRect(0, 0, 256, 256);

  // Subtle interior room silhouette & warm curtain folds
  mCtx.fillStyle = 'rgba(52, 22, 12, 0.28)';
  mCtx.fillRect(0, 185, 256, 71);
  eCtx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  eCtx.fillRect(0, 185, 256, 71);

  // Carved dark timber jali lattice mullions & outer frame (non-emissive black in emissiveMap!)
  const drawFrame = (ctx, color) => {
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, 242, 242);
    // Vertical & horizontal wooden mullions
    ctx.fillRect(122, 0, 12, 256);
    ctx.fillRect(0, 118, 256, 12);
    ctx.fillRect(0, 186, 256, 8);
    // Decorative Indian arch top tracery
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(128, 86, 98, Math.PI, 0, false);
    ctx.stroke();
    // Subtle diamond jali lattice in upper arch
    ctx.lineWidth = 4;
    for (let x = 40; x <= 216; x += 44) {
      ctx.beginPath();
      ctx.moveTo(x, 12);
      ctx.lineTo(x + 22, 62);
      ctx.lineTo(x - 22, 62);
      ctx.closePath();
      ctx.stroke();
    }
  };

  drawFrame(mCtx, '#2f1a12');
  drawFrame(eCtx, '#000000');

  // Subtle diagonal glass reflection highlight (diffuse only)
  mCtx.fillStyle = 'rgba(255, 250, 235, 0.18)';
  mCtx.beginPath();
  mCtx.moveTo(28, 24);
  mCtx.lineTo(74, 24);
  mCtx.lineTo(36, 172);
  mCtx.lineTo(18, 150);
  mCtx.closePath();
  mCtx.fill();

  const map = new THREE.CanvasTexture(mapCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const emissiveMap = new THREE.CanvasTexture(emCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  return { map, emissiveMap };
}

export function createIndianHouseFacadeTexture({
  wallColor = '#e6b888',
  trimColor = '#7d4428',
  accentColor = '#c84b31',
  cols = 3,
  rows = 3,
} = {}) {
  const { canvas, ctx } = makeCanvas(512, 512);
  const { canvas: emCanvas, ctx: eCtx } = makeCanvas(512, 512);
  ctx.fillStyle = wallColor;
  ctx.fillRect(0, 0, 512, 512);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 246, 224, 0.1)' : 'rgba(120, 62, 32, 0.07)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 36, 16);
  }

  const padX = 28;
  const padY = 26;
  const cellW = (512 - padX * 2) / cols;
  const cellH = (512 - padY * 2) / rows;

  for (let r = 0; r < rows; r++) {
    const yBase = padY + r * cellH;
    ctx.fillStyle = trimColor;
    ctx.fillRect(0, yBase + cellH - 12, 512, 10);
    ctx.fillStyle = accentColor;
    ctx.fillRect(0, yBase + cellH - 17, 512, 5);

    for (let c = 0; c < cols; c++) {
      const wx = padX + c * cellW + cellW*.14;
      const wy = yBase + 14;
      const ww = cellW*.72;
      const wh = cellH - (rows===1?90:38);

      ctx.fillStyle = '#3b2016';
      ctx.beginPath();
      ctx.roundRect(wx - 8, wy - 8, ww + 16, wh + 16, [ww * 0.48, ww * 0.48, 5, 5]);
      ctx.fill();

      ctx.fillStyle = trimColor;
      ctx.beginPath();
      ctx.roundRect(wx - 5, wy - 5, ww + 10, wh + 10, [ww * 0.45, ww * 0.45, 4, 4]);
      ctx.fill();

      const isLit = (c+r*2)%3!==1;
      if (isLit) {
        const grad=ctx.createLinearGradient(0,wy,0,wy+wh);
        grad.addColorStop(0,'#6392ab');
        grad.addColorStop(.45,'#476279');
        grad.addColorStop(.58,'#28374c');
        grad.addColorStop(1,'#43334a');
        ctx.fillStyle=grad;
        // Paint ONLY the warm glass interior into emissiveMap (walls & frames stay 0!)
        const eGrad = eCtx.createRadialGradient(wx + ww * 0.5, wy + wh * 0.42, ww * 0.06, wx + ww * 0.5, wy + wh * 0.5, wh * 0.62);
        eGrad.addColorStop(0, '#ffd38a');
        eGrad.addColorStop(0.55, '#b8621c');
        eGrad.addColorStop(1, '#361406');
        eCtx.fillStyle = eGrad;
        eCtx.beginPath();
        eCtx.roundRect(wx + 2, wy + 2, ww - 4, wh - 4, [ww * 0.4, ww * 0.4, 2, 2]);
        eCtx.fill();
      } else {
        ctx.fillStyle = '#2c3348';
      }
      ctx.beginPath();
      ctx.roundRect(wx, wy, ww, wh, [ww * 0.42, ww * 0.42, 2, 2]);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.beginPath();
      ctx.moveTo(wx + ww * 0.18, wy + wh * 0.15);
      ctx.lineTo(wx + ww * 0.36, wy + wh * 0.15);
      ctx.lineTo(wx + ww * 0.12, wy + wh * 0.65);
      ctx.lineTo(wx + ww * 0.04, wy + wh * 0.52);
      ctx.closePath();
      ctx.fill();

      // Mullion bars in BOTH diffuse & emissiveMap (blocks emissive cleanly along wood grid)
      ctx.strokeStyle = 'rgba(54, 26, 14, 0.85)';
      ctx.lineWidth = rows===1 ? 6 : 3.5;
      ctx.beginPath();
      ctx.moveTo(wx, wy + wh * 0.54);
      ctx.lineTo(wx + ww, wy + wh * 0.54);
      ctx.moveTo(wx + ww * 0.5, wy);
      ctx.lineTo(wx + ww * 0.5, wy + wh);
      ctx.stroke();

      eCtx.strokeStyle = '#000000';
      eCtx.lineWidth = 4;
      eCtx.beginPath();
      eCtx.moveTo(wx, wy + wh * 0.54);
      eCtx.lineTo(wx + ww, wy + wh * 0.54);
      eCtx.moveTo(wx + ww * 0.5, wy);
      eCtx.lineTo(wx + ww * 0.5, wy + wh);
      eCtx.stroke();
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const emissiveMap = new THREE.CanvasTexture(emCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  return { map, emissiveMap };
}

export function createRoadTexture(repeatY = 24) {
  const { canvas, ctx } = makeCanvas(512, 512);
  ctx.fillStyle = '#393d4a';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(18,20,30,0.08)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 14, 42);
  }

  ctx.fillStyle = '#f8f3e6';
  ctx.fillRect(24, 0, 10, 512);
  ctx.fillRect(478, 0, 10, 512);

  ctx.fillStyle = '#ffd166';
  for (let y = 16; y < 512; y += 128) {
    ctx.fillRect(250, y, 12, 72);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createIntersectionTexture() {
  const { canvas, ctx } = makeCanvas(256, 256);
  ctx.fillStyle = '#393d4a';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 120; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(18,20,30,0.07)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 16, 16);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSandstonePavingTexture(repeatX = 2, repeatY = 16) {
  const { canvas, ctx } = makeCanvas(256, 256);
  ctx.fillStyle = '#c48358';
  ctx.fillRect(0, 0, 256, 256);

  const tiles = 4;
  const s = 256 / tiles;
  const tones = ['#cf8c60', '#bd7a50', '#d99a6c', '#b57249'];
  for (let r = 0; r < tiles; r++) {
    for (let c = 0; c < tiles; c++) {
      ctx.fillStyle = tones[(r * 3 + c) % tones.length];
      ctx.fillRect(c * s + 2, r * s + 2, s - 4, s - 4);
    }
  }

  ctx.strokeStyle = '#754228';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, 252, 252);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTerrainGroundTexture(repeat = 46) {
  const { canvas, ctx } = makeCanvas(512, 512);
  ctx.fillStyle = '#d4e0c8';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 240; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 14 + Math.random() * 34;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 255, 235, 0.18)' : 'rgba(85, 115, 72, 0.16)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 3200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255, 255, 220, 0.22)' : 'rgba(54, 88, 46, 0.2)';
    ctx.fillRect(x, y, 3, 6);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSpiderVerseLeafClusterTexture({
  shadow = '#1b4738',
  base = '#2e8b4e',
  hi = '#82e05a',
  ink = '#141926',
} = {}) {
  const { canvas, ctx } = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);

  const leaves = 42;
  for (let i = 0; i < leaves; i++) {
    const t = i / leaves;
    const angle = i * 2.39996;
    const radius = Math.sqrt(t) * 86;
    const cx = 128 + Math.cos(angle) * radius;
    const cy = 128 + Math.sin(angle) * radius;
    const rot = angle + (i % 2 === 0 ? 0.35 : -0.35);
    const lw = 28 + (1 - t) * 16;
    const lh = 14 + (1 - t) * 8;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);

    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.ellipse(0, 0, lw * 0.54, lh * 0.58, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = cy > 152 ? shadow : cy < 104 ? hi : base;
    ctx.beginPath();
    ctx.ellipse(0, 0, lw * 0.46, lh * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();

    if (cy < 128 && i % 3 === 0) {
      ctx.fillStyle = hi;
      ctx.beginPath();
      ctx.ellipse(-lw * 0.1, -lh * 0.12, lw * 0.22, lh * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createGrassTuftTexture() {
  const { canvas, ctx } = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);

  const bladeCount = 18;
  for (let i = 0; i < bladeCount; i++) {
    const baseX = 28 + (i / (bladeCount - 1)) * 200 + Math.sin(i * 3.1) * 8;
    const height = 115 + ((i * 53) % 115);
    const lean = (i % 2 === 0 ? 1 : -1) * (18 + ((i * 19) % 38));
    const width = 9 + (i % 4) * 2.5;

    const grad = ctx.createLinearGradient(baseX, 256, baseX + lean, 256 - height);
    grad.addColorStop(0.0, '#1e4a2b');
    grad.addColorStop(0.55, '#46a846');
    grad.addColorStop(1.0, '#a4e85a');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(baseX - width * 0.5, 256);
    ctx.quadraticCurveTo(baseX + lean * 0.35 - width * 0.2, 256 - height * 0.55, baseX + lean, 256 - height);
    ctx.quadraticCurveTo(baseX + lean * 0.35 + width * 0.25, 256 - height * 0.55, baseX + width * 0.5, 256);
    ctx.closePath();
    ctx.fill();

    if (i % 2 === 0) {
      ctx.strokeStyle = 'rgba(20, 32, 24, 0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
