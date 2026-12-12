import * as THREE from 'three';
import { mulberry32, pick } from '../util.js';
import { raycastAABB } from './collision.js';
import { MAPS, buildMap } from './maps.js';

export { MAPS };

const TEX_CACHE = new Map();
function cachedTex(key, make) {
  if (!TEX_CACHE.has(key)) TEX_CACHE.set(key, make());
  return TEX_CACHE.get(key);
}

const PROP_MAT_CACHE = new Map();
function propMat(color, metalness = 0.65, roughness = 0.45) {
  const key = `${color}-${metalness}-${roughness}`;
  if (!PROP_MAT_CACHE.has(key)) {
    PROP_MAT_CACHE.set(
      key,
      new THREE.MeshStandardMaterial({ color, metalness, roughness, envMapIntensity: 1.15 }),
    );
  }
  return PROP_MAT_CACHE.get(key);
}

const SIGN_CACHE = new Map();
function signTexture(text, bg, fg) {
  const key = `${text}|${bg}|${fg}`;
  if (SIGN_CACHE.has(key)) return SIGN_CACHE.get(key);
  const w = 512;
  const h = 192;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 7;
  ctx.strokeRect(9, 9, w - 18, h - 18);
  ctx.fillStyle = fg;
  ctx.font = `bold ${Math.floor(h * 0.42)}px "Arial Black", Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, h / 2 + 4);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  SIGN_CACHE.set(key, tex);
  return tex;
}

const SITE_CACHE = new Map();
function bombSiteTexture(label, color) {
  const key = `${label}|${color}`;
  if (SITE_CACHE.has(key)) return SITE_CACHE.get(key);
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d');
  const css = `#${new THREE.Color(color).getHexString()}`;
  ctx.clearRect(0, 0, 512, 512);
  ctx.strokeStyle = css;
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(256, 256, 222, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = css;
  ctx.font = 'bold 300px "Arial Black", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 256, 236);
  ctx.font = 'bold 40px Arial, sans-serif';
  ctx.letterSpacing = '6px';
  ctx.fillText('BOMB SITE', 256, 430);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  SITE_CACHE.set(key, tex);
  return tex;
}

function canvasTexture(size, draw, repeatX = 1, repeatY = 1) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function detailTexture(size, draw, repeatX = 1, repeatY = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  return tex;
}

function concreteTexture() {
  return canvasTexture(256, (ctx, s) => {
    const rng = mulberry32(7);
    ctx.fillStyle = '#4a4e52';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 5200; i++) {
      const v = Math.floor(rng() * 46) - 23;
      ctx.fillStyle = `rgba(${128 + v},${130 + v},${132 + v},0.16)`;
      ctx.fillRect(rng() * s, rng() * s, 1 + rng() * 2, 1 + rng() * 2);
    }
    ctx.strokeStyle = 'rgba(20,22,24,0.4)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(0, i * 128);
      ctx.lineTo(s, i * 128);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(i * 128, 0);
      ctx.lineTo(i * 128, s);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(28,30,32,0.35)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      let x = rng() * s;
      let y = rng() * s;
      ctx.moveTo(x, y);
      for (let j = 0; j < 4; j++) {
        x += (rng() - 0.5) * 40;
        y += rng() * 26;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }, 6, 6);
}

function sandTexture() {
  return canvasTexture(256, (ctx, s) => {
    const rng = mulberry32(41);
    ctx.fillStyle = '#b99a6b';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 7000; i++) {
      const v = Math.floor(rng() * 40) - 20;
      ctx.fillStyle = `rgba(${196 + v},${170 + v},${126 + v},0.22)`;
      ctx.fillRect(rng() * s, rng() * s, 1 + rng() * 2, 1 + rng() * 2);
    }
    ctx.strokeStyle = 'rgba(120,96,64,0.22)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const y = rng() * s;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= s; x += 32) ctx.lineTo(x, y + Math.sin(x * 0.06 + i) * 6);
      ctx.stroke();
    }
  }, 8, 8);
}

function asphaltTexture() {
  return canvasTexture(256, (ctx, s) => {
    const rng = mulberry32(63);
    ctx.fillStyle = '#33373b';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 9000; i++) {
      const v = Math.floor(rng() * 44) - 22;
      ctx.fillStyle = `rgba(${96 + v},${100 + v},${104 + v},0.2)`;
      ctx.fillRect(rng() * s, rng() * s, 1 + rng() * 1.6, 1 + rng() * 1.6);
    }
    ctx.strokeStyle = 'rgba(12,14,16,0.45)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 6; i++) {
      let x = rng() * s;
      let y = rng() * s;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let j = 0; j < 5; j++) {
        x += (rng() - 0.5) * 46;
        y += rng() * 34;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }, 7, 7);
}

function brickTexture() {
  return canvasTexture(256, (ctx, s) => {
    const rng = mulberry32(88);
    ctx.fillStyle = '#5b4038';
    ctx.fillRect(0, 0, s, s);
    const bw = 64;
    const bh = 32;
    for (let row = 0; row < s / bh; row++) {
      const offset = row % 2 ? bw / 2 : 0;
      for (let col = -1; col < s / bw + 1; col++) {
        const x = col * bw + offset;
        const y = row * bh;
        const v = Math.floor(rng() * 34) - 17;
        ctx.fillStyle = `rgb(${118 + v},${82 + v},${68 + v})`;
        ctx.fillRect(x + 1.5, y + 1.5, bw - 3, bh - 3);
      }
    }
    ctx.fillStyle = 'rgba(20,14,12,0.28)';
    for (let i = 0; i < 260; i++) ctx.fillRect(rng() * s, rng() * s, 1 + rng() * 3, 1 + rng() * 2);
  }, 5, 3);
}

function metalTexture(base = '#565c60') {
  return canvasTexture(256, (ctx, s) => {
    const rng = mulberry32(21);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 600; i++) {
      ctx.fillStyle = `rgba(255,255,255,${rng() * 0.05})`;
      ctx.fillRect(0, rng() * s, s, 1);
    }
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = `rgba(30,20,12,${rng() * 0.25})`;
      ctx.fillRect(rng() * s, rng() * s, rng() * 18, rng() * 4);
    }
  }, 2, 2);
}

function containerTexture(color) {
  return canvasTexture(256, (ctx, s) => {
    const rng = mulberry32(99);
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 16) {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(x, 0, 5, s);
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      ctx.fillRect(x + 7, 0, 3, s);
    }
    for (let i = 0; i < 30; i++) {
      ctx.fillStyle = `rgba(40,25,15,${rng() * 0.3})`;
      ctx.fillRect(rng() * s, rng() * s, rng() * 30, rng() * 8);
    }
  }, 3, 1);
}

function woodTexture() {
  return canvasTexture(256, (ctx, s) => {
    const rng = mulberry32(4);
    ctx.fillStyle = '#7a5a36';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 32) {
      ctx.fillStyle = 'rgba(40,25,10,0.5)';
      ctx.fillRect(0, y, s, 3);
    }
    for (let i = 0; i < 220; i++) {
      ctx.strokeStyle = `rgba(60,38,16,${rng() * 0.35})`;
      ctx.lineWidth = 1;
      const y = rng() * s;
      ctx.beginPath();
      ctx.moveTo(rng() * s, y);
      ctx.lineTo(rng() * s, y + (rng() - 0.5) * 4);
      ctx.stroke();
    }
  }, 2, 2);
}

function hazardTexture() {
  return canvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#1c1d1f';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#d9a520';
    ctx.save();
    ctx.translate(s / 2, s / 2);
    ctx.rotate(-Math.PI / 4);
    for (let i = -s; i < s; i += 56) {
      ctx.fillRect(i, -s, 26, s * 2);
    }
    ctx.restore();
    const g = ctx.createLinearGradient(0, 0, 0, s);
    g.addColorStop(0, 'rgba(0,0,0,0.4)');
    g.addColorStop(0.4, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.5)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  }, 2, 1);
}

function concreteBumpTexture() {
  return detailTexture(256, (ctx, s) => {
    const rng = mulberry32(17);
    ctx.fillStyle = '#8c8c8c';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 9000; i++) {
      const v = Math.floor(rng() * 90);
      ctx.fillStyle = `rgba(${60 + v},${60 + v},${60 + v},0.5)`;
      ctx.fillRect(rng() * s, rng() * s, 1 + rng() * 2, 1 + rng() * 2);
    }
    for (let i = 0; i < 26; i++) {
      const r = rng() * 22 + 4;
      const g = ctx.createRadialGradient(rng() * s, rng() * s, 0, rng() * s, rng() * s, r);
      g.addColorStop(0, 'rgba(40,40,40,0.25)');
      g.addColorStop(1, 'rgba(40,40,40,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
    }
    ctx.strokeStyle = 'rgba(30,30,30,0.75)';
    ctx.lineWidth = 3;
    for (let i = 0; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(0, i * 128);
      ctx.lineTo(s, i * 128);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(i * 128, 0);
      ctx.lineTo(i * 128, s);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(20,20,20,0.6)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 7; i++) {
      let x = rng() * s;
      let y = rng() * s;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let j = 0; j < 5; j++) {
        x += (rng() - 0.5) * 44;
        y += rng() * 28;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }, 6, 6);
}

function sandBumpTexture() {
  return detailTexture(256, (ctx, s) => {
    const rng = mulberry32(53);
    ctx.fillStyle = '#909090';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 5000; i++) {
      const v = Math.floor(rng() * 50) - 25;
      ctx.fillStyle = `rgba(${128 + v},${128 + v},${128 + v},0.5)`;
      ctx.fillRect(rng() * s, rng() * s, 1 + rng() * 2, 1 + rng() * 2);
    }
    ctx.lineWidth = 3;
    for (let i = 0; i < 18; i++) {
      const y = rng() * s;
      ctx.strokeStyle = `rgba(${90 + rng() * 40},${90 + rng() * 40},${90 + rng() * 40},0.5)`;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= s; x += 24) ctx.lineTo(x, y + Math.sin(x * 0.07 + i) * 5);
      ctx.stroke();
    }
  }, 8, 8);
}

function asphaltBumpTexture() {
  return detailTexture(256, (ctx, s) => {
    const rng = mulberry32(73);
    ctx.fillStyle = '#787878';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 12000; i++) {
      const v = Math.floor(rng() * 120) - 60;
      ctx.fillStyle = `rgba(${128 + v},${128 + v},${128 + v},0.55)`;
      ctx.fillRect(rng() * s, rng() * s, 1 + rng() * 1.6, 1 + rng() * 1.6);
    }
    ctx.strokeStyle = 'rgba(35,35,35,0.55)';
    for (let i = 0; i < 8; i++) {
      let x = rng() * s;
      let y = rng() * s;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let j = 0; j < 5; j++) {
        x += (rng() - 0.5) * 50;
        y += rng() * 36;
        ctx.lineTo(x, y);
      }
      ctx.lineWidth = 1 + rng() * 2;
      ctx.stroke();
    }
  }, 7, 7);
}

function brickBumpTexture() {
  return detailTexture(256, (ctx, s) => {
    const rng = mulberry32(101);
    ctx.fillStyle = '#3c3c3c';
    ctx.fillRect(0, 0, s, s);
    const bw = 64;
    const bh = 32;
    for (let row = 0; row < s / bh; row++) {
      const offset = row % 2 ? bw / 2 : 0;
      for (let col = -1; col < s / bw + 1; col++) {
        const v = Math.floor(rng() * 26) - 13;
        ctx.fillStyle = `rgb(${146 + v},${146 + v},${146 + v})`;
        ctx.fillRect(col * bw + offset + 2, row * bh + 2, bw - 4, bh - 4);
        ctx.fillStyle = `rgba(80,80,80,${rng() * 0.25})`;
        ctx.fillRect(col * bw + offset + 2, row * bh + 2, bw - 4, 3);
      }
    }
    for (let i = 0; i < 300; i++) {
      ctx.fillStyle = `rgba(50,50,50,${rng() * 0.35})`;
      ctx.fillRect(rng() * s, rng() * s, 1 + rng() * 3, 1 + rng() * 2);
    }
  }, 5, 3);
}

function woodBumpTexture() {
  return detailTexture(256, (ctx, s) => {
    const rng = mulberry32(29);
    ctx.fillStyle = '#8a8a8a';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 32) {
      ctx.fillStyle = 'rgba(40,40,40,0.8)';
      ctx.fillRect(0, y, s, 3);
      ctx.fillStyle = 'rgba(160,160,160,0.35)';
      ctx.fillRect(0, y + 3, s, 2);
    }
    for (let i = 0; i < 320; i++) {
      const y = rng() * s;
      ctx.strokeStyle = `rgba(${70 + rng() * 70},${70 + rng() * 70},${70 + rng() * 70},0.5)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(rng() * s, y);
      ctx.lineTo(rng() * s, y + (rng() - 0.5) * 5);
      ctx.stroke();
    }
  }, 2, 2);
}

function metalBumpTexture() {
  return detailTexture(256, (ctx, s) => {
    const rng = mulberry32(37);
    ctx.fillStyle = '#828282';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 900; i++) {
      const v = Math.floor(rng() * 70) - 35;
      ctx.fillStyle = `rgba(${128 + v},${128 + v},${128 + v},0.35)`;
      ctx.fillRect(0, rng() * s, s, 0.6 + rng());
    }
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = `rgba(40,40,40,${rng() * 0.4})`;
      ctx.fillRect(rng() * s, rng() * s, rng() * 30, rng() * 2);
    }
  }, 2, 2);
}

function makeMaterials(mapId) {
  const texConcrete = cachedTex('concrete', concreteTexture);
  const texMetal = cachedTex('metal', () => metalTexture('#4d5458'));
  const texWood = cachedTex('wood', woodTexture);
  const texHazard = cachedTex('hazard', hazardTexture);
  const texContainerA = cachedTex('containerA', () => containerTexture('#7a3226'));
  const texContainerB = cachedTex('containerB', () => containerTexture('#2d4a63'));
  const texContainerC = cachedTex('containerC', () => containerTexture('#3d5238'));
  const bumpConcrete = cachedTex('bumpConcrete', concreteBumpTexture);
  const bumpSand = cachedTex('bumpSand', sandBumpTexture);
  const bumpAsphalt = cachedTex('bumpAsphalt', asphaltBumpTexture);
  const bumpBrick = cachedTex('bumpBrick', brickBumpTexture);
  const bumpWood = cachedTex('bumpWood', woodBumpTexture);
  const bumpMetal = cachedTex('bumpMetal', metalBumpTexture);

  const common = {
    metal: new THREE.MeshStandardMaterial({
      map: texMetal,
      bumpMap: bumpMetal,
      bumpScale: 0.012,
      roughness: 0.42,
      metalness: 0.78,
      color: 0xc2cad0,
      envMapIntensity: 1.35,
    }),
    crate: new THREE.MeshStandardMaterial({
      map: texWood,
      bumpMap: bumpWood,
      bumpScale: 0.05,
      roughness: 0.85,
      metalness: 0.05,
      envMapIntensity: 0.5,
    }),
    hazard: new THREE.MeshStandardMaterial({
      map: texHazard,
      bumpMap: bumpMetal,
      bumpScale: 0.008,
      roughness: 0.68,
      metalness: 0.25,
      envMapIntensity: 0.7,
    }),
    containerA: new THREE.MeshStandardMaterial({
      map: texContainerA,
      bumpMap: bumpMetal,
      bumpScale: 0.022,
      roughness: 0.58,
      metalness: 0.55,
      envMapIntensity: 1.05,
    }),
    containerB: new THREE.MeshStandardMaterial({
      map: texContainerB,
      bumpMap: bumpMetal,
      bumpScale: 0.022,
      roughness: 0.58,
      metalness: 0.55,
      envMapIntensity: 1.05,
    }),
    containerC: new THREE.MeshStandardMaterial({
      map: texContainerC,
      bumpMap: bumpMetal,
      bumpScale: 0.022,
      roughness: 0.58,
      metalness: 0.55,
      envMapIntensity: 1.05,
    }),
    glass: new THREE.MeshStandardMaterial({
      color: 0x18242e,
      roughness: 0.1,
      metalness: 0.95,
      envMapIntensity: 1.9,
    }),
  };

  if (mapId === 'harbor') {
    return {
      ...common,
      concrete: new THREE.MeshStandardMaterial({
        map: texConcrete,
        bumpMap: bumpConcrete,
        bumpScale: 0.05,
        roughness: 0.9,
        metalness: 0.08,
        color: 0x93a4ad,
        envMapIntensity: 0.4,
      }),
      concreteDark: new THREE.MeshStandardMaterial({
        map: texConcrete,
        bumpMap: bumpConcrete,
        bumpScale: 0.045,
        roughness: 0.88,
        metalness: 0.1,
        color: 0x667780,
        envMapIntensity: 0.4,
      }),
      asphalt: new THREE.MeshStandardMaterial({
        map: cachedTex('asphalt', asphaltTexture),
        bumpMap: bumpAsphalt,
        bumpScale: 0.04,
        roughness: 0.94,
        metalness: 0.05,
        envMapIntensity: 0.3,
      }),
    };
  }

  if (mapId === 'desert' || mapId === 'fortress') {
    const sandstone = new THREE.MeshStandardMaterial({
      map: texConcrete,
      bumpMap: bumpConcrete,
      bumpScale: 0.05,
      roughness: 0.96,
      metalness: 0.03,
      color: 0xd8b98a,
      envMapIntensity: 0.3,
    });
    return {
      ...common,
      concrete: sandstone,
      sandstone,
      sand: new THREE.MeshStandardMaterial({
        map: cachedTex('sand', sandTexture),
        bumpMap: bumpSand,
        bumpScale: 0.035,
        roughness: 1,
        metalness: 0,
        envMapIntensity: 0.25,
      }),
      sandbag: new THREE.MeshStandardMaterial({
        map: cachedTex('sand', sandTexture),
        bumpMap: bumpSand,
        bumpScale: 0.055,
        color: 0xbfa471,
        roughness: 1,
        metalness: 0,
        envMapIntensity: 0.25,
      }),
      concreteDark: new THREE.MeshStandardMaterial({
        map: texConcrete,
        bumpMap: bumpConcrete,
        bumpScale: 0.045,
        roughness: 0.9,
        metalness: 0.08,
        color: 0x9a9488,
        envMapIntensity: 0.35,
      }),
    };
  }

  if (mapId === 'urban') {
    const concrete = new THREE.MeshStandardMaterial({
      map: texConcrete,
      bumpMap: bumpConcrete,
      bumpScale: 0.045,
      roughness: 0.9,
      metalness: 0.08,
      color: 0x9aa0a8,
      envMapIntensity: 0.35,
    });
    return {
      ...common,
      concrete,
      concreteDark: new THREE.MeshStandardMaterial({
        map: texConcrete,
        bumpMap: bumpConcrete,
        bumpScale: 0.04,
        roughness: 0.88,
        metalness: 0.1,
        color: 0x6d747c,
        envMapIntensity: 0.35,
      }),
      asphalt: new THREE.MeshStandardMaterial({
        map: cachedTex('asphalt', asphaltTexture),
        bumpMap: bumpAsphalt,
        bumpScale: 0.04,
        roughness: 0.94,
        metalness: 0.04,
        envMapIntensity: 0.3,
      }),
      brick: new THREE.MeshStandardMaterial({
        map: cachedTex('brick', brickTexture),
        bumpMap: bumpBrick,
        bumpScale: 0.06,
        roughness: 0.92,
        metalness: 0.03,
        envMapIntensity: 0.3,
      }),
    };
  }

  return {
    ...common,
    concrete: new THREE.MeshStandardMaterial({
      map: texConcrete,
      bumpMap: bumpConcrete,
      bumpScale: 0.05,
      roughness: 0.92,
      metalness: 0.08,
      color: 0xb9bec4,
      envMapIntensity: 0.35,
    }),
    concreteDark: new THREE.MeshStandardMaterial({
      map: texConcrete,
      bumpMap: bumpConcrete,
      bumpScale: 0.045,
      roughness: 0.9,
      metalness: 0.08,
      color: 0x8f959b,
      envMapIntensity: 0.35,
    }),
  };
}

export class World {
  constructor(scene, mapId = 'industrial') {
    this.scene = scene;
    this.mapId = MAPS[mapId] ? mapId : 'industrial';
    this.meta = MAPS[this.mapId];
    this.group = new THREE.Group();
    this.group.name = `map:${this.mapId}`;
    this.group.visible = false;
    scene.add(this.group);

    this.colliders = [];
    this.boxMeshes = [];
    this.spawns = [];
    this.patrol = [];
    this.bombSites = [];
    this.bombSiteGroup = new THREE.Group();
    this.bombSiteGroup.visible = false;
    this.group.add(this.bombSiteGroup);
    this.attackerSpawns = [];
    this.defenderSpawns = [];
    this.lights = [];
    this.materials = makeMaterials(this.mapId);

    this.buildSky();
    this.buildLights();
    buildMap(this);
  }

  setVisible(visible) {
    this.group.visible = visible;
  }

  addBox(x, y, z, w, h, d, materialKey = 'concrete', opts = {}) {
    const { collide = true, surface = 'concrete', map } = opts;
    const material = map ? map : this.materials[materialKey] || this.materials.concrete;
    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(x, y + h / 2, z);
    mesh.castShadow = opts.castShadow !== false;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    this.boxMeshes.push(mesh);
    if (collide) {
      this.colliders.push({
        min: new THREE.Vector3(x - w / 2, y, z - d / 2),
        max: new THREE.Vector3(x + w / 2, y + h, z + d / 2),
        surface,
      });
    }
    return mesh;
  }

  addBarrel(x, z, color = 0xb5471f) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 1.15, 14),
      new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.6 }),
    );
    body.position.y = 0.575;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);
    const ringMat = new THREE.MeshStandardMaterial({ color: 0x22262a, roughness: 0.5, metalness: 0.8 });
    for (const y of [0.25, 0.9]) {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.435, 0.435, 0.08, 14), ringMat);
      ring.position.y = y;
      g.add(ring);
    }
    g.position.set(x, 0, z);
    this.group.add(g);
    this.colliders.push({
      min: new THREE.Vector3(x - 0.42, 0, z - 0.42),
      max: new THREE.Vector3(x + 0.42, 1.15, z + 0.42),
      surface: 'metal',
    });
  }

  addLightStrip(x, y, z, w, h, d, color = 0xff6a2b) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color }));
    mesh.position.set(x, y, z);
    this.group.add(mesh);
  }

  /** Vẽ vòng sơn + chữ A/B + cột sáng đánh dấu điểm đặt bom. */
  addBombSite(id, x, z, radius = 3.6, color = 0xffb347) {
    const site = { id, x, z, radius, pos: new THREE.Vector3(x, 0, z), color };
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(radius - 0.35, radius, 56),
      new THREE.MeshBasicMaterial({
        color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.035, z);
    this.bombSiteGroup.add(ring);

    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(radius - 0.4, 44),
      new THREE.MeshBasicMaterial({
        color, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false,
      }),
    );
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(x, 0.028, z);
    this.bombSiteGroup.add(disc);

    const letter = new THREE.Mesh(
      new THREE.PlaneGeometry(radius * 0.95, radius * 0.95),
      new THREE.MeshBasicMaterial({
        map: bombSiteTexture(id, color), transparent: true, depthWrite: false,
      }),
    );
    letter.rotation.x = -Math.PI / 2;
    letter.position.set(x, 0.045, z);
    this.bombSiteGroup.add(letter);

    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.34, 7, 14, 1, true),
      new THREE.MeshBasicMaterial({
        color, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false,
      }),
    );
    beam.position.set(x, 3.5, z);
    this.bombSiteGroup.add(beam);

    const glow = new THREE.PointLight(color, 9, 12, 2);
    glow.position.set(x, 1.6, z);
    this.bombSiteGroup.add(glow);
    this.bombSites.push(site);
    return site;
  }

  addPointLight(pos, color = 0xffa452, intensity = 30, dist = 20) {
    const light = new THREE.PointLight(color, intensity, dist, 1.7);
    light.position.set(pos[0], pos[1], pos[2]);
    this.group.add(light);
    this.lights.push(light);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.15, 10, 8),
      new THREE.MeshBasicMaterial({ color }),
    );
    bulb.position.set(pos[0], pos[1], pos[2]);
    this.group.add(bulb);
    return light;
  }

  /** Ống kim loại nối nhiều điểm (tường, trần, sàn). */
  addPipe(points, radius = 0.12, color = 0x6a7178) {
    const mat = propMat(color, 0.88, 0.34);
    const group = new THREE.Group();
    const up = new THREE.Vector3(0, 1, 0);
    const pts = points.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const dir = new THREE.Vector3().subVectors(b, a);
      const len = dir.length();
      if (len < 0.01) continue;
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 10), mat);
      seg.position.copy(a).addScaledVector(dir, 0.5);
      seg.quaternion.setFromUnitVectors(up, dir.clone().normalize());
      seg.castShadow = true;
      seg.receiveShadow = true;
      group.add(seg);
    }
    for (let i = 1; i < pts.length - 1; i++) {
      const joint = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.18, 10, 8), mat);
      joint.position.copy(pts[i]);
      group.add(joint);
    }
    this.group.add(group);
    return group;
  }

  addValve(x, y, z, rotY = 0, color = 0xb5471f) {
    const g = new THREE.Group();
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.04, 8, 16), propMat(color, 0.5, 0.6));
    g.add(wheel);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.18, 8), propMat(0x2a2e32, 0.8, 0.4));
    stem.rotation.x = Math.PI / 2;
    stem.position.z = -0.09;
    g.add(stem);
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    this.group.add(g);
  }

  addSign(x, y, z, w, h, text, opts = {}) {
    const { bg = '#14181d', fg = '#ffb347', rotY = 0, glow = false } = opts;
    const tex = signTexture(text, bg, fg);
    const mat = glow
      ? new THREE.MeshBasicMaterial({ map: tex })
      : new THREE.MeshStandardMaterial({
          map: tex,
          roughness: 0.7,
          metalness: 0.1,
          emissive: new THREE.Color(fg).multiplyScalar(0.06),
        });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    this.group.add(mesh);
    const back = new THREE.Mesh(new THREE.BoxGeometry(w * 1.04, h * 1.12, 0.05), propMat(0x101316, 0.5, 0.7));
    back.position.set(x, y, z);
    back.rotation.y = rotY;
    back.translateZ(-0.035);
    this.group.add(back);
  }

  /** Dây cáp võng giữa 2 điểm. */
  addWire(from, to, sag = 0.7) {
    const a = new THREE.Vector3(from[0], from[1], from[2]);
    const b = new THREE.Vector3(to[0], to[1], to[2]);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    mid.y -= sag;
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.017, 4, false), propMat(0x0d0f11, 0.3, 0.85));
    this.group.add(mesh);
  }

  /** Cục nóng gắn tường. */
  addAC(x, y, z, rotY = 0) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.78, 0.5), propMat(0x9aa2a6, 0.55, 0.55));
    body.castShadow = true;
    g.add(body);
    const grill = new THREE.Mesh(new THREE.CircleGeometry(0.26, 20), propMat(0x20262b, 0.4, 0.8));
    grill.position.set(0, 0, 0.255);
    g.add(grill);
    const bladeMat = propMat(0x3a434a, 0.5, 0.6);
    for (let i = 0; i < 3; i++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.035, 0.02), bladeMat);
      blade.position.set(0, -0.18 + i * 0.18, 0.26);
      g.add(blade);
    }
    const bracketMat = propMat(0x3c4348, 0.8, 0.4);
    for (const s of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.55), bracketMat);
      arm.position.set(s * 0.5, -0.42, -0.05);
      g.add(arm);
    }
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    this.group.add(g);
  }

  /** Pallet gỗ, stack = số lớp chồng thêm. */
  addPallet(x, z, rotY = 0, stack = 0) {
    const wood = this.materials.crate;
    const g = new THREE.Group();
    for (let layer = 0; layer <= stack; layer++) {
      const y = layer * 0.16;
      for (let i = 0; i < 3; i++) {
        const runner = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.07, 0.14), wood);
        runner.position.set(0, y + 0.035, -0.45 + i * 0.45);
        g.add(runner);
      }
      for (let i = 0; i < 5; i++) {
        const plank = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 1.05), wood);
        plank.position.set(-0.52 + i * 0.26, y + 0.095, 0);
        g.add(plank);
      }
    }
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    g.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    this.group.add(g);
    this.colliders.push({
      min: new THREE.Vector3(x - 0.7, 0, z - 0.55),
      max: new THREE.Vector3(x + 0.7, 0.14 + stack * 0.16, z + 0.55),
      surface: 'wood',
    });
  }

  addTires(x, z, count = 3) {
    const rubber = propMat(0x14171a, 0.05, 0.95);
    const geo = new THREE.TorusGeometry(0.34, 0.14, 10, 18);
    for (let i = 0; i < count; i++) {
      const tire = new THREE.Mesh(geo, rubber);
      tire.rotation.x = Math.PI / 2;
      tire.position.set(x + (i % 2 ? 0.08 : -0.06), 0.14 + i * 0.2, z + (i % 2 ? -0.07 : 0.05));
      tire.castShadow = true;
      tire.receiveShadow = true;
      this.group.add(tire);
    }
    this.colliders.push({
      min: new THREE.Vector3(x - 0.5, 0, z - 0.5),
      max: new THREE.Vector3(x + 0.5, 0.24 + count * 0.2, z + 0.5),
      surface: 'concrete',
    });
  }

  /** Bồn nước đặt trên mái; y là cao độ mặt mái. */
  addWaterTank(x, y, z, r = 1.1, h = 2) {
    const mat = propMat(0x5d6a70, 0.6, 0.45);
    const legMat = propMat(0x2f363a, 0.8, 0.4);
    const cy = y + 0.5 + h / 2;
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 18), mat);
    tank.position.set(x, cy, z);
    tank.castShadow = true;
    tank.receiveShadow = true;
    this.group.add(tank);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 1.02, 0.35, 18), mat);
    cap.position.set(x, cy + h / 2 + 0.17, z);
    cap.castShadow = true;
    this.group.add(cap);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.55, 0.12), legMat);
        leg.position.set(x + sx * r * 0.72, y + 0.28, z + sz * r * 0.72);
        this.group.add(leg);
      }
    }
    this.addPipe(
      [
        [x + r * 0.9, y + 0.9, z],
        [x + r * 0.9, y + 0.1, z],
        [x + r * 0.9 + 0.6, y + 0.1, z],
      ],
      0.07,
      0x6a7178,
    );
    this.colliders.push({
      min: new THREE.Vector3(x - r, y + 0.35, z - r),
      max: new THREE.Vector3(x + r, cy + h / 2, z + r),
      surface: 'metal',
    });
  }

  /** Xe tải tiếp liệu dọc trục X. */
  addTruck(x, z, color = 0x55603f) {
    const g = new THREE.Group();
    const bodyMat = propMat(color, 0.45, 0.6);
    const dark = propMat(0x1a1d1f, 0.3, 0.8);
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.5, 2.2), dark);
    chassis.position.set(0, 0.75, 0);
    g.add(chassis);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.7, 2.15), bodyMat);
    cab.position.set(2.3, 1.8, 0);
    g.add(cab);
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.85, 2.05), bodyMat);
    hood.position.set(3.7, 1.25, 0);
    g.add(hood);
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 4.3, 16), propMat(0x7d8570, 0.5, 0.55));
    tank.rotation.z = Math.PI / 2;
    tank.position.set(-1.1, 2.15, 0);
    g.add(tank);
    const wheelGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.32, 14);
    for (const wx of [3.4, -2.9, -1.3]) {
      for (const wz of [-1.1, 1.1]) {
        const wheel = new THREE.Mesh(wheelGeo, dark);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(wx, 0.48, wz);
        g.add(wheel);
      }
    }
    g.position.set(x, 0, z);
    g.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    this.group.add(g);
    this.colliders.push({
      min: new THREE.Vector3(x - 3.5, 0, z - 1.2),
      max: new THREE.Vector3(x + 4.5, 3.2, z + 1.2),
      surface: 'metal',
    });
  }

  addAntenna(x, z, h = 8) {
    const mat = propMat(0x4a5257, 0.75, 0.45);
    const g = new THREE.Group();
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, h, 0.1), mat);
        leg.position.set(sx * 0.45, h / 2, sz * 0.45);
        g.add(leg);
      }
    }
    for (let y = 1.4; y <= h - 0.4; y += 1.5) {
      for (const rot of [0, Math.PI / 2]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.06), mat);
        bar.position.set(0, y, 0);
        bar.rotation.y = rot;
        g.add(bar);
      }
    }
    const dish = new THREE.Mesh(new THREE.CircleGeometry(0.55, 18), propMat(0x9aa2a6, 0.6, 0.4));
    dish.position.set(0.4, h - 0.9, 0);
    dish.rotation.y = -Math.PI / 3;
    g.add(dish);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3b30 }));
    beacon.position.set(0, h + 0.06, 0);
    g.add(beacon);
    g.traverse((o) => {
      if (o.isMesh) o.castShadow = true;
    });
    g.position.set(x, 0, z);
    this.group.add(g);
  }

  addTent(x, z, w = 5, d = 4, h = 2.6, rotY = 0) {
    const canvasMat = propMat(0x4c5341, 0.02, 0.95);
    const poleMat = propMat(0x333a3d, 0.7, 0.5);
    const g = new THREE.Group();
    const wallH = h * 0.55;
    const angle = Math.atan2(h - wallH, d / 2);
    const panelLen = Math.sqrt((h - wallH) ** 2 + (d / 2) ** 2);
    for (const s of [-1, 1]) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, panelLen), canvasMat);
      panel.position.set(0, wallH + (h - wallH) / 2, s * d / 4);
      panel.rotation.x = -s * angle;
      panel.castShadow = true;
      g.add(panel);
    }
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const pole = new THREE.Mesh(new THREE.BoxGeometry(0.08, wallH, 0.08), poleMat);
        pole.position.set(sx * w / 2, wallH / 2, sz * d / 2);
        g.add(pole);
      }
    }
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    this.group.add(g);
  }

  /** Đèn treo trần, bóng phát sáng (không thêm point light). */
  addHangingLamp(x, y, z, color = 0xffc06b) {
    const g = new THREE.Group();
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.2, 6), propMat(0x15181a, 0.4, 0.7));
    cord.position.y = 0.6;
    g.add(cord);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.24, 16, 1, true), propMat(0x2b3136, 0.7, 0.45));
    shade.rotation.x = Math.PI;
    shade.position.y = 0.02;
    g.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshBasicMaterial({ color }));
    bulb.position.y = -0.05;
    g.add(bulb);
    g.position.set(x, y, z);
    this.group.add(g);
  }

  /** Phòng kín 4 tường, chừa cửa ra vào và mái bằng có thể đứng lên. */
  addRoom(x, z, w, d, h, opts = {}) {
    const t = opts.thickness ?? 0.45;
    const gap = opts.gap ?? 2.6;
    const mat = opts.mat ?? 'concrete';
    const doors = new Set(opts.doors || []);
    const y = opts.y ?? 0;

    const wall = (horizontal, edge, center, len) =>
      this.addBox(
        horizontal ? center : edge,
        y,
        horizontal ? edge : center,
        horizontal ? len : t,
        h,
        horizontal ? t : len,
        mat,
        { surface: 'concrete' },
      );

    const span = (side, horizontal, edge, center, len) => {
      if (!doors.has(side)) {
        wall(horizontal, edge, center, len);
        return;
      }
      const seg = (len - gap) / 2;
      if (seg <= 0.1) return;
      wall(horizontal, edge, center - gap / 2 - seg / 2, seg);
      wall(horizontal, edge, center + gap / 2 + seg / 2, seg);
    };

    span('n', true, z - d / 2 + t / 2, x, w);
    span('s', true, z + d / 2 - t / 2, x, w);
    span('w', false, x - w / 2 + t / 2, z, d);
    span('e', false, x + w / 2 - t / 2, z, d);
    if (opts.roof !== false) {
      this.addBox(x, y + h, z, w, 0.3, d, mat, { surface: 'concrete' });
    }
  }

  /** Lan can thấp quanh mép mái; chừa khoảng trống ở phía có cầu thang. */
  addRoofRailings(x, z, w, d, y, skip = null, mat = 'hazard') {
    const t = 0.16;
    const h = 0.85;
    const gap = 2.4;
    const side = (name, horizontal, edge, center, len) => {
      const place = (c, l) =>
        this.addBox(
          horizontal ? c : edge,
          y,
          horizontal ? edge : c,
          horizontal ? l : t,
          h,
          horizontal ? t : l,
          mat,
          { surface: 'metal' },
        );
      if (name !== skip) {
        place(center, len);
        return;
      }
      const seg = (len - gap) / 2;
      if (seg <= 0.1) return;
      place(center - gap / 2 - seg / 2, seg);
      place(center + gap / 2 + seg / 2, seg);
    };
    side('n', true, z - d / 2 + t / 2, x, w);
    side('s', true, z + d / 2 - t / 2, x, w);
    side('w', false, x - w / 2 + t / 2, z, d);
    side('e', false, x + w / 2 - t / 2, z, d);
  }

  /** Cầu thang bậc thang: (x,z) là tâm bậc thấp nhất, dir là hướng đi lên. */
  addStairs(x, z, { steps = 9, stepH = 0.46, stepD = 0.9, width = 2, dir = 's', mat = 'metal' } = {}) {
    const dirs = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
    const [ax, az] = dirs[dir] || dirs.s;
    for (let i = 0; i < steps; i++) {
      const h = (i + 1) * stepH;
      const cx = x + ax * i * stepD;
      const cz = z + az * i * stepD;
      const bw = ax !== 0 ? stepD : width;
      const bd = az !== 0 ? stepD : width;
      this.addBox(cx, 0, cz, bw, h, bd, mat, { surface: 'metal' });
    }
  }

  addContainer(x, y, z, materialKey) {
    // Container 6.4 x 2.6 x 2.8
    this.addBox(x, y, z, 6.4, 2.6, 2.8, materialKey, { surface: 'metal' });
    this.addLightStrip(x, y + 2.45, z + 1.42, 5.8, 0.1, 0.04, 0x2b2f33);
  }

  buildSky() {
    const { top, bottom } = this.meta.sky;
    const sunDir = new THREE.Vector3(...this.meta.sun.pos).normalize();
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(420, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          top: { value: new THREE.Color(top) },
          bottom: { value: new THREE.Color(bottom) },
          sunDir: { value: sunDir },
          sunColor: { value: new THREE.Color(this.meta.sun.color) },
        },
        vertexShader: `
          varying vec3 vWorld;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorld = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }`,
        fragmentShader: `
          uniform vec3 top;
          uniform vec3 bottom;
          uniform vec3 sunDir;
          uniform vec3 sunColor;
          varying vec3 vWorld;
          void main() {
            vec3 n = normalize(vWorld);
            float h = n.y;
            float t = clamp(h * 1.6 + 0.22, 0.0, 1.0);
            vec3 col = mix(bottom, top, pow(t, 0.75));
            float sd = clamp(dot(n, sunDir), 0.0, 1.0);
            col += sunColor * pow(sd, 900.0) * 1.6;
            col += sunColor * pow(sd, 24.0) * 0.13;
            col = mix(col, bottom, smoothstep(0.14, -0.02, h) * 0.2);
            float dither = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
            col += (dither - 0.5) / 255.0;
            gl_FragColor = vec4(col, 1.0);
          }`,
      }),
    );
    this.group.add(sky);
  }

  buildLights() {
    const meta = this.meta;
    const hemi = new THREE.HemisphereLight(meta.hemi.sky, meta.hemi.ground, meta.hemi.intensity);
    this.group.add(hemi);

    const sun = new THREE.DirectionalLight(meta.sun.color, meta.sun.intensity);
    sun.position.set(meta.sun.pos[0], meta.sun.pos[1], meta.sun.pos[2]);
    sun.castShadow = true;
    const span = (this.meta.half ?? 46) + 8;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -span;
    sun.shadow.camera.right = span;
    sun.shadow.camera.top = span;
    sun.shadow.camera.bottom = -span;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = span * 3.2;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.03;
    this.group.add(sun);
    this.group.add(sun.target);
    this.lights.push(sun);
    this.sun = sun;

    const fill = new THREE.DirectionalLight(meta.fill.color, meta.fill.intensity);
    fill.position.set(meta.fill.pos[0], meta.fill.pos[1], meta.fill.pos[2]);
    this.group.add(fill);
  }

  /** Đổi độ phân giải bản đồ bóng theo cài đặt chất lượng. */
  setShadowQuality(size) {
    const sun = this.sun;
    if (!sun || sun.shadow.mapSize.x === size) return;
    sun.shadow.mapSize.set(size, size);
    if (sun.shadow.map) {
      sun.shadow.map.dispose();
      sun.shadow.map = null;
    }
  }

  raycast(origin, dir, maxDist) {
    return raycastAABB(origin, dir, maxDist, this.colliders);
  }

  randomSpawn(minDistFrom = null, minDist = 18) {
    const candidates = this.spawns.filter(
      (s) => !minDistFrom || s.pos.distanceTo(minDistFrom) > minDist,
    );
    return pick(candidates.length ? candidates : this.spawns);
  }
}
