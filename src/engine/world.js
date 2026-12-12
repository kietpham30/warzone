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

  if (mapId === 'desert') {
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
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -52;
    sun.shadow.camera.right = 52;
    sun.shadow.camera.top = 52;
    sun.shadow.camera.bottom = -52;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 160;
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
