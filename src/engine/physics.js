import * as CANNON from 'cannon-es';
import * as THREE from 'three';
import { rand } from '../util.js';

const BRASS = new THREE.MeshStandardMaterial({ color: 0xc9a227, metalness: 0.9, roughness: 0.3 });
const GRENADE_MESH_MAT = new THREE.MeshStandardMaterial({
  color: 0x3d4a32,
  roughness: 0.55,
  metalness: 0.5,
  emissive: 0xff3300,
  emissiveIntensity: 0.6,
});

export class Physics {
  constructor(scene) {
    this.scene = scene;
    this.world = new CANNON.World({ gravity: new CANNON.Vec3(0, -22, 0) });
    this.world.broadphase = new CANNON.SAPBroadphase(this.world);
    this.world.allowSleep = true;

    this.defaultMat = new CANNON.Material('default');
    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.defaultMat, this.defaultMat, {
        friction: 0.55,
        restitution: 0.28,
      }),
    );
    this.world.defaultContactMaterial.friction = 0.5;

    this.casings = [];
    this.grenades = [];
    this.ragdolls = [];
    this.staticBodies = [];
    this.worldBuilt = false;
  }

  /** Dựng lại toàn bộ vật thể tĩnh khi đổi bản đồ (bỏ tường của map cũ). */
  setWorld(colliders) {
    for (const body of this.staticBodies) this.world.removeBody(body);
    this.staticBodies = [];
    for (const c of colliders) {
      const hx = (c.max.x - c.min.x) / 2;
      const hy = (c.max.y - c.min.y) / 2;
      const hz = (c.max.z - c.min.z) / 2;
      const body = new CANNON.Body({
        mass: 0,
        material: this.defaultMat,
        shape: new CANNON.Box(new CANNON.Vec3(Math.max(hx, 0.05), Math.max(hy, 0.05), Math.max(hz, 0.05))),
        position: new CANNON.Vec3(
          (c.min.x + c.max.x) / 2,
          (c.min.y + c.max.y) / 2,
          (c.min.z + c.max.z) / 2,
        ),
      });
      this.world.addBody(body);
      this.staticBodies.push(body);
    }
    this.worldBuilt = true;
  }

  spawnCasing(position, dir) {
    if (this.casings.length > 90) {
      const old = this.casings.shift();
      this.scene.remove(old.mesh);
      this.world.removeBody(old.body);
    }
    const geo = new THREE.CylinderGeometry(0.011, 0.011, 0.036, 6);
    const mesh = new THREE.Mesh(geo, BRASS);
    mesh.castShadow = true;
    this.scene.add(mesh);

    const body = new CANNON.Body({
      mass: 0.03,
      material: this.defaultMat,
      shape: new CANNON.Sphere(0.016),
      position: new CANNON.Vec3(position.x, position.y, position.z),
      linearDamping: 0.15,
      angularDamping: 0.2,
      allowSleep: true,
    });
    const side = dir.x + dir.z > 0 ? 1 : -1;
    body.velocity.set(
      dir.x * rand(1.5, 2.6) + rand(0.4, 1.4) * side,
      rand(1.4, 2.6),
      dir.z * rand(1.5, 2.6) + rand(-0.8, 0.8),
    );
    body.angularVelocity.set(rand(-16, 16), rand(-16, 16), rand(-16, 16));
    body.sleepSpeedLimit = 0.4;
    this.world.addBody(body);
    this.casings.push({ mesh, body, life: 8 });
  }

  spawnGrenade(position, dir, onExplode, opts = {}) {
    const { speed = 30, fuse = 2.6, color = 0 } = opts;
    if (this.grenades.length > 10) {
      const old = this.grenades.shift();
      this.scene.remove(old.mesh);
      this.world.removeBody(old.body);
    }
    const meshMat =
      color === 0
        ? GRENADE_MESH_MAT
        : new THREE.MeshStandardMaterial({ color, metalness: 0.45, roughness: 0.5, emissive: color, emissiveIntensity: 0.15 });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), meshMat);
    mesh.castShadow = true;
    this.scene.add(mesh);

    const body = new CANNON.Body({
      mass: 0.6,
      material: this.defaultMat,
      shape: new CANNON.Sphere(0.11),
      position: new CANNON.Vec3(position.x, position.y, position.z),
      linearDamping: 0.02,
      angularDamping: 0.15,
    });
    body.velocity.set(dir.x * speed, dir.y * speed + 1.2, dir.z * speed);
    body.angularVelocity.set(rand(-8, 8), rand(-8, 8), rand(-8, 8));
    this.world.addBody(body);

    const g = { mesh, body, fuse, life: fuse + 0.02, onExplode, exploded: false };
    this.grenades.push(g);
    return g;
  }

  spawnRagdoll(position, dir) {
    while (this.ragdolls.length >= 3) {
      const old = this.ragdolls.shift();
      this.removeRagdoll(old);
    }
    const parts = [];
    const mat = new THREE.MeshStandardMaterial({ color: 0x4a5258, roughness: 0.85 });
    const skin = new THREE.MeshStandardMaterial({ color: 0x9a7455, roughness: 0.8 });

    const defs = [
      { w: 0.46, h: 0.62, d: 0.26, x: 0, y: 1.05, z: 0, mass: 9, m: mat },
      { w: 0.23, h: 0.23, d: 0.23, x: 0, y: 1.58, z: 0, mass: 3, m: skin, sphere: true },
      { w: 0.16, h: 0.44, d: 0.16, x: -0.32, y: 1.15, z: 0, mass: 2, m: mat },
      { w: 0.16, h: 0.44, d: 0.16, x: 0.32, y: 1.15, z: 0, mass: 2, m: mat },
      { w: 0.19, h: 0.62, d: 0.19, x: -0.12, y: 0.45, z: 0, mass: 3, m: mat },
      { w: 0.19, h: 0.62, d: 0.19, x: 0.12, y: 0.45, z: 0, mass: 3, m: mat },
    ];

    for (const d of defs) {
      const geo = d.sphere
        ? new THREE.SphereGeometry(d.w / 2, 10, 8)
        : new THREE.BoxGeometry(d.w, d.h, d.d);
      const mesh = new THREE.Mesh(geo, d.m);
      mesh.castShadow = true;
      this.scene.add(mesh);

      const shape = d.sphere
        ? new CANNON.Sphere(d.w / 2)
        : new CANNON.Box(new CANNON.Vec3(d.w / 2, d.h / 2, d.d / 2));
      const body = new CANNON.Body({
        mass: d.mass,
        material: this.defaultMat,
        shape,
        position: new CANNON.Vec3(position.x + d.x, position.y + d.y, position.z + d.z),
        linearDamping: 0.15,
        angularDamping: 0.35,
      });
      body.velocity.set(
        dir.x * rand(2.5, 5.5) + rand(-1.6, 1.6),
        rand(2.2, 5.8),
        dir.z * rand(2.5, 5.5) + rand(-1.6, 1.6),
      );
      body.angularVelocity.set(rand(-10, 10), rand(-10, 10), rand(-10, 10));
      this.world.addBody(body);
      parts.push({ mesh, body });
    }
    const rag = { parts, life: 5 };
    this.ragdolls.push(rag);
    return rag;
  }

  removeRagdoll(rag) {
    for (const p of rag.parts) {
      this.scene.remove(p.mesh);
      p.mesh.geometry.dispose();
      this.world.removeBody(p.body);
    }
  }

  applyExplosionImpulse(center, radius, strength = 9) {
    const apply = (body) => {
      const dx = body.position.x - center.x;
      const dy = body.position.y - center.y;
      const dz = body.position.z - center.z;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      if (dist > radius) return;
      const falloff = 1 - dist / radius;
      body.wakeUp();
      body.velocity.x += (dx / dist) * strength * falloff;
      body.velocity.y += (dy / dist) * strength * falloff * 0.7 + 2.2 * falloff;
      body.velocity.z += (dz / dist) * strength * falloff;
    };
    for (const c of this.casings) apply(c.body);
    for (const r of this.ragdolls) for (const p of r.parts) apply(p.body);
  }

  step(dt) {
    this.world.step(1 / 60, dt, 4);

    for (let i = this.casings.length - 1; i >= 0; i--) {
      const c = this.casings[i];
      c.life -= dt;
      c.mesh.position.copy(c.body.position);
      c.mesh.quaternion.copy(c.body.quaternion);
      if (c.life <= 0) {
        this.scene.remove(c.mesh);
        c.mesh.geometry.dispose();
        this.world.removeBody(c.body);
        this.casings.splice(i, 1);
      }
    }

    for (let i = this.ragdolls.length - 1; i >= 0; i--) {
      const r = this.ragdolls[i];
      r.life -= dt;
      for (const p of r.parts) {
        p.mesh.position.copy(p.body.position);
        p.mesh.quaternion.copy(p.body.quaternion);
      }
      if (r.life <= 0) {
        this.removeRagdoll(r);
        this.ragdolls.splice(i, 1);
      }
    }

    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i];
      g.fuse -= dt;
      g.life -= dt;
      g.mesh.position.copy(g.body.position);
      g.mesh.quaternion.copy(g.body.quaternion);
      const blink = Math.max(0.15, (g.fuse % 0.4) / 0.4);
      g.mesh.material.emissiveIntensity = g.fuse < 2 ? 0.6 + blink * 2 : 0.4;
      if (g.fuse <= 0 && !g.exploded) {
        g.exploded = true;
        const pos = new THREE.Vector3(g.body.position.x, g.body.position.y, g.body.position.z);
        if (g.onExplode) g.onExplode(pos);
        this.scene.remove(g.mesh);
        this.world.removeBody(g.body);
        this.grenades.splice(i, 1);
      }
    }
  }

  clear() {
    for (const c of this.casings) {
      this.scene.remove(c.mesh);
      this.world.removeBody(c.body);
    }
    this.casings = [];
    for (const r of this.ragdolls) this.removeRagdoll(r);
    this.ragdolls = [];
    for (const g of this.grenades) {
      this.scene.remove(g.mesh);
      this.world.removeBody(g.body);
    }
    this.grenades = [];
  }
}
