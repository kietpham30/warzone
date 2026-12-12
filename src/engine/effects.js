import * as THREE from 'three';
import { rand } from '../util.js';

const MAX_SPARKS = 900;
const SPARK_HIDDEN = -999;

function radialTexture(inner, outer, size = 64) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function bulletHoleTexture() {
  const ctxSize = 64;
  const c = document.createElement('canvas');
  c.width = c.height = ctxSize;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, ctxSize, ctxSize);
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 26);
  g.addColorStop(0, 'rgba(6,6,6,0.95)');
  g.addColorStop(0.45, 'rgba(18,16,14,0.75)');
  g.addColorStop(1, 'rgba(20,18,16,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(32, 32, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    const a = Math.random() * Math.PI * 2;
    ctx.moveTo(32 + Math.cos(a) * 6, 32 + Math.sin(a) * 6);
    ctx.lineTo(32 + Math.cos(a) * rand(12, 28), 32 + Math.sin(a) * rand(12, 28));
    ctx.lineWidth = rand(0.5, 1.6);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const SURFACE_COLORS = {
  concrete: new THREE.Color(0xd9c9a3),
  metal: new THREE.Color(0xffcf6b),
  wood: new THREE.Color(0xd39a52),
  blood: new THREE.Color(0xd7372f),
};

export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.sparkIdx = 0;
    this.dynamics = [];

    // ---- Sparks ----
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(MAX_SPARKS * 3);
    const col = new Float32Array(MAX_SPARKS * 3);
    for (let i = 0; i < MAX_SPARKS; i++) pos[i * 3 + 1] = SPARK_HIDDEN;
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.sparkGeo = geo;
    this.sparkPos = pos;
    this.sparkCol = col;
    this.sparkVel = new Float32Array(MAX_SPARKS * 3);
    this.sparkBase = new Float32Array(MAX_SPARKS * 3);
    this.sparkLife = new Float32Array(MAX_SPARKS);
    this.sparkMax = new Float32Array(MAX_SPARKS);

    const sparkMat = new THREE.PointsMaterial({
      size: 0.055,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.sparks = new THREE.Points(geo, sparkMat);
    this.sparks.frustumCulled = false;
    scene.add(this.sparks);

    // ---- Smoke ----
    const smokeTex = radialTexture('rgba(190,190,185,0.65)', 'rgba(120,120,120,0)');
    this.smokePool = [];
    for (let i = 0; i < 44; i++) {
      const mat = new THREE.SpriteMaterial({
        map: smokeTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      sp.visible = false;
      scene.add(sp);
      this.smokePool.push({ sprite: sp, life: 0, maxLife: 1, vel: new THREE.Vector3() });
    }
    this.smokeIdx = 0;

    // ---- Muzzle flashes (world) ----
    const flashTex = radialTexture('rgba(255,246,200,1)', 'rgba(255,140,30,0)');
    this.flashPool = [];
    for (let i = 0; i < 12; i++) {
      const mat = new THREE.SpriteMaterial({
        map: flashTex,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      sp.visible = false;
      scene.add(sp);
      this.flashPool.push({ sprite: sp, life: 0 });
    }
    this.flashIdx = 0;

    // ---- Tracers ----
    this.tracerPool = [];
    for (let i = 0; i < 64; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffd27a,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      scene.add(mesh);
      this.tracerPool.push({ mesh, life: 0, maxLife: 0.075 });
    }
    this.tracerIdx = 0;

    // ---- Decals ----
    this.holeTex = bulletHoleTexture();
    const holeMat = new THREE.MeshBasicMaterial({
      map: this.holeTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
    });
    this.decalPool = [];
    for (let i = 0; i < 90; i++) {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), holeMat);
      mesh.visible = false;
      scene.add(mesh);
      this.decalPool.push(mesh);
    }
    this.decalIdx = 0;

    // ---- Ambient dust ----
    const dustCount = 420;
    const dustPos = new Float32Array(dustCount * 3);
    this.dustVel = new Float32Array(dustCount);
    for (let i = 0; i < dustCount; i++) {
      dustPos[i * 3] = rand(-44, 44);
      dustPos[i * 3 + 1] = rand(0.4, 10);
      dustPos[i * 3 + 2] = rand(-44, 44);
      this.dustVel[i] = rand(0.04, 0.16);
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    this.dustGeo = dustGeo;
    this.dustPos = dustPos;
    this.dust = new THREE.Points(
      dustGeo,
      new THREE.PointsMaterial({
        color: 0x9fb4c4,
        size: 0.035,
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
        sizeAttenuation: true,
      }),
    );
    this.dust.frustumCulled = false;
    scene.add(this.dust);
  }

  spawnSparks(point, dir, count, color, speedMin = 2.5, speedMax = 7.5) {
    const c = color instanceof THREE.Color ? color : new THREE.Color(color);
    for (let i = 0; i < count; i++) {
      const idx = this.sparkIdx++ % MAX_SPARKS;
      const i3 = idx * 3;
      this.sparkPos[i3] = point.x;
      this.sparkPos[i3 + 1] = point.y;
      this.sparkPos[i3 + 2] = point.z;
      const speed = rand(speedMin, speedMax);
      const vx = dir.x * speed * 0.6 + rand(-1, 1) * speed * 0.55;
      const vy = dir.y * speed * 0.6 + rand(-0.2, 1) * speed * 0.6;
      const vz = dir.z * speed * 0.6 + rand(-1, 1) * speed * 0.55;
      this.sparkVel[i3] = vx;
      this.sparkVel[i3 + 1] = vy;
      this.sparkVel[i3 + 2] = vz;
      const tint = rand(0.7, 1.15);
      this.sparkBase[i3] = c.r * tint;
      this.sparkBase[i3 + 1] = c.g * tint;
      this.sparkBase[i3 + 2] = c.b * tint;
      const life = rand(0.18, 0.55);
      this.sparkLife[idx] = life;
      this.sparkMax[idx] = life;
    }
    this.sparkGeo.attributes.position.needsUpdate = true;
    this.sparkGeo.attributes.color.needsUpdate = true;
  }

  smoke(point, { scale = 0.5, life = 0.9, opacity = 0.45, rise = 0.6 } = {}) {
    const s = this.smokePool[this.smokeIdx++ % this.smokePool.length];
    s.sprite.visible = true;
    s.sprite.position.copy(point);
    s.sprite.position.y += 0.05;
    s.sprite.scale.setScalar(scale);
    s.sprite.material.opacity = opacity;
    s.sprite.material.rotation = rand(0, Math.PI * 2);
    s.life = life;
    s.maxLife = life;
    s.vel.set(rand(-0.3, 0.3), rise, rand(-0.3, 0.3));
    s.baseScale = scale;
    s.baseOpacity = opacity;
  }

  /** Quả khói: nhiều cụm bám quanh điểm nổ tạo màn che lớn. */
  smokeCloud(point, { radius = 4.5, life = 6 } = {}) {
    for (let i = 0; i < 26; i++) {
      const a = rand(0, Math.PI * 2);
      const r = Math.sqrt(Math.random()) * radius;
      const p = new THREE.Vector3(
        point.x + Math.cos(a) * r,
        point.y + rand(0.15, 2.4),
        point.z + Math.sin(a) * r,
      );
      this.smoke(p, {
        scale: rand(1.15, 2.1),
        life: life * rand(0.75, 1.1),
        opacity: rand(0.4, 0.62),
        rise: rand(0.12, 0.45),
      });
    }
  }

  /** Chớp sáng trắng của lựu đạn choáng. */
  flashbang(point) {
    const mat = new THREE.SpriteMaterial({
      map: this.flashPool[0].sprite.material.map,
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.copy(point);
    sprite.scale.setScalar(1.4);
    this.scene.add(sprite);
    if (!this.flashFx) this.flashFx = [];
    this.flashFx.push({ sprite, t: 0, life: 0.4 });
  }

  muzzleFlash(point, color = 0xffa64d) {
    const f = this.flashPool[this.flashIdx++ % this.flashPool.length];
    f.sprite.visible = true;
    f.sprite.position.copy(point);
    f.sprite.scale.setScalar(rand(0.32, 0.55));
    f.sprite.material.opacity = 0.95;
    f.sprite.material.color.set(color);
    f.life = 0.055;
  }

  tracer(from, to, color = 0xffd27a) {
    const t = this.tracerPool[this.tracerIdx++ % this.tracerPool.length];
    const dir = new THREE.Vector3().subVectors(to, from);
    const len = dir.length();
    if (len < 0.05) return;
    dir.multiplyScalar(1 / len);
    t.mesh.visible = true;
    t.mesh.position.copy(from).addScaledVector(dir, len * 0.5);
    t.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
    t.mesh.scale.set(0.016, 0.016, len);
    t.mesh.material.color.set(color);
    t.mesh.material.opacity = 0.85;
    t.life = t.maxLife;
  }

  decal(point, normal, scale = 0.16) {
    const d = this.decalPool[this.decalIdx++ % this.decalPool.length];
    d.visible = true;
    d.position.copy(point).addScaledVector(normal, 0.012);
    d.lookAt(point.clone().add(normal));
    d.rotateZ(rand(0, Math.PI * 2));
    d.scale.setScalar(scale * rand(0.8, 1.25));
  }

  impact(point, normal, surface = 'concrete') {
    const color = SURFACE_COLORS[surface] || SURFACE_COLORS.concrete;
    this.spawnSparks(point, normal, 9, color, 2.2, 6.5);
    this.smoke(point, { scale: 0.24, life: 0.5, opacity: 0.28, rise: 0.5 });
    this.decal(point, normal, surface === 'metal' ? 0.13 : 0.17);
  }

  blood(point, dir) {
    this.spawnSparks(point, dir, 14, SURFACE_COLORS.blood, 1.5, 5.2);
    this.smoke(point, { scale: 0.28, life: 0.55, opacity: 0.3, rise: 0.35 });
  }

  explosion(point) {
    const group = new THREE.Group();
    const sphereMat = new THREE.MeshBasicMaterial({
      color: 0xffc46b,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 14), sphereMat);
    group.add(sphere);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xff8a3c,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.95, 32), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.12;
    group.add(ring);

    const light = new THREE.PointLight(0xff9a4d, 260, 26, 1.8);
    light.position.y = 0.8;
    group.add(light);

    group.position.copy(point);
    this.scene.add(group);
    this.dynamics.push({ obj: group, t: 0, life: 0.7, kind: 'explosion', sphere, ring, light });

    this.spawnSparks(point.clone().add(new THREE.Vector3(0, 0.4, 0)), new THREE.Vector3(0, 1, 0), 60, 0xffb05a, 5, 17);
    for (let i = 0; i < 12; i++) {
      const p = point.clone().add(new THREE.Vector3(rand(-1, 1), rand(0, 1.6), rand(-1, 1)));
      this.smoke(p, { scale: rand(0.8, 1.5), life: rand(1.2, 2.2), opacity: 0.55, rise: rand(0.5, 1.4) });
    }
  }

  update(dt) {
    // Sparks
    const pos = this.sparkPos;
    const col = this.sparkCol;
    let sparkDirty = false;
    for (let i = 0; i < MAX_SPARKS; i++) {
      if (this.sparkLife[i] <= 0) continue;
      sparkDirty = true;
      const i3 = i * 3;
      this.sparkLife[i] -= dt;
      if (this.sparkLife[i] <= 0) {
        pos[i3 + 1] = SPARK_HIDDEN;
        continue;
      }
      this.sparkVel[i3 + 1] -= 11 * dt;
      pos[i3] += this.sparkVel[i3] * dt;
      pos[i3 + 1] += this.sparkVel[i3 + 1] * dt;
      pos[i3 + 2] += this.sparkVel[i3 + 2] * dt;
      if (pos[i3 + 1] < 0.02) {
        pos[i3 + 1] = 0.02;
        this.sparkVel[i3 + 1] *= -0.35;
        this.sparkVel[i3] *= 0.7;
        this.sparkVel[i3 + 2] *= 0.7;
      }
      const k = Math.max(0, this.sparkLife[i] / this.sparkMax[i]);
      col[i3] = this.sparkBase[i3] * k;
      col[i3 + 1] = this.sparkBase[i3 + 1] * k;
      col[i3 + 2] = this.sparkBase[i3 + 2] * k;
    }
    if (sparkDirty) {
      this.sparkGeo.attributes.position.needsUpdate = true;
      this.sparkGeo.attributes.color.needsUpdate = true;
    }

    // Smoke
    for (const s of this.smokePool) {
      if (s.life <= 0) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.sprite.visible = false;
        continue;
      }
      const k = s.life / s.maxLife;
      s.sprite.position.addScaledVector(s.vel, dt);
      s.sprite.material.opacity = (s.baseOpacity ?? 0.5) * k;
      s.sprite.scale.setScalar(s.baseScale * (1.7 - k * 0.7));
    }

    // Flashbang bursts
    if (this.flashFx) {
      for (let i = this.flashFx.length - 1; i >= 0; i--) {
        const f = this.flashFx[i];
        f.t += dt;
        const k = f.t / f.life;
        if (k >= 1) {
          this.scene.remove(f.sprite);
          f.sprite.material.dispose();
          this.flashFx.splice(i, 1);
          continue;
        }
        f.sprite.scale.setScalar(1.4 + k * 8);
        f.sprite.material.opacity = 0.95 * (1 - k) ** 1.5;
      }
    }

    // Muzzle flashes
    for (const f of this.flashPool) {
      if (f.life <= 0) continue;
      f.life -= dt;
      if (f.life <= 0) {
        f.sprite.visible = false;
        continue;
      }
      f.sprite.material.opacity = Math.max(0, f.life / 0.055) * 0.95;
    }

    // Tracers
    for (const t of this.tracerPool) {
      if (t.life <= 0) continue;
      t.life -= dt;
      if (t.life <= 0) {
        t.mesh.visible = false;
        continue;
      }
      t.mesh.material.opacity = (t.life / t.maxLife) * 0.85;
    }

    // Dynamic explosion objects
    for (let i = this.dynamics.length - 1; i >= 0; i--) {
      const d = this.dynamics[i];
      d.t += dt;
      const k = d.t / d.life;
      if (k >= 1) {
        this.scene.remove(d.obj);
        d.obj.traverse((o) => {
          if (o.geometry) o.geometry.dispose();
          if (o.material) o.material.dispose();
        });
        this.dynamics.splice(i, 1);
        continue;
      }
      d.sphere.scale.setScalar(0.6 + k * 6);
      d.sphere.material.opacity = 0.95 * (1 - k) ** 1.5;
      d.ring.scale.setScalar(1 + k * 10);
      d.ring.material.opacity = 0.8 * (1 - k);
      d.light.intensity = 260 * (1 - k) ** 2;
    }

    // Dust drift
    for (let i = 0; i < this.dustVel.length; i++) {
      this.dustPos[i * 3 + 1] += this.dustVel[i] * dt;
      if (this.dustPos[i * 3 + 1] > 11) {
        this.dustPos[i * 3 + 1] = 0.3;
        this.dustPos[i * 3] = rand(-44, 44);
        this.dustPos[i * 3 + 2] = rand(-44, 44);
      }
    }
    this.dustGeo.attributes.position.needsUpdate = true;
  }
}
