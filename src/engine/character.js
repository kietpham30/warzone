import * as THREE from 'three';
import { damp } from '../util.js';

const EPS = 1e-5;

/**
 * Bộ điều khiển nhân vật dạng capsule với va chạm AABB theo từng trục.
 * Hỗ trợ trượt dọc tường, bước lên bậc thang thấp và ngồi.
 */
export class Character {
  constructor(colliders, opts = {}) {
    this.colliders = colliders;
    this.radius = opts.radius ?? 0.34;
    this.standHeight = opts.standHeight ?? 1.8;
    this.crouchHeight = opts.crouchHeight ?? 1.25;
    this.height = this.standHeight;
    this.stepHeight = opts.stepHeight ?? 0.48;
    this.walkSpeed = opts.walkSpeed ?? 5.4;
    this.sprintSpeed = opts.sprintSpeed ?? 8.2;
    this.crouchSpeed = opts.crouchSpeed ?? 3.1;
    this.jumpSpeed = opts.jumpSpeed ?? 7.4;
    this.gravity = opts.gravity ?? 23;

    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.onGround = false;
    this.speed = 0;
  }

  teleport(x, y, z) {
    this.pos.set(x, y, z);
    this.vel.set(0, 0, 0);
    this.onGround = false;
    this.height = this.standHeight;
  }

  overlapsCollider(c, x, y, z, height = this.height) {
    const r = this.radius;
    return (
      x - r < c.max.x - EPS &&
      x + r > c.min.x + EPS &&
      y < c.max.y - EPS &&
      y + height > c.min.y + EPS &&
      z - r < c.max.z - EPS &&
      z + r > c.min.z + EPS
    );
  }

  overlapsAt(x, y, z, height = this.height) {
    for (let i = 0; i < this.colliders.length; i++) {
      if (this.overlapsCollider(this.colliders[i], x, y, z, height)) return true;
    }
    return false;
  }

  setCrouch(wantCrouch) {
    if (wantCrouch) {
      this.height = this.crouchHeight;
    } else if (this.height < this.standHeight) {
      if (!this.overlapsAt(this.pos.x, this.pos.y, this.pos.z, this.standHeight)) {
        this.height = this.standHeight;
      }
    }
  }

  tryAxis(axis, delta) {
    if (Math.abs(delta) < 1e-9) return false;
    this.pos[axis] += delta;
    let hitAny = false;
    const r = this.radius;
    for (let pass = 0; pass < 3; pass++) {
      let hit = false;
      for (let i = 0; i < this.colliders.length; i++) {
        const c = this.colliders[i];
        if (!this.overlapsCollider(c, this.pos.x, this.pos.y, this.pos.z)) continue;
        hit = true;
        hitAny = true;
        if (axis === 'y') {
          if (delta < 0) {
            this.pos.y = c.max.y;
            this.onGround = true;
          } else {
            this.pos.y = c.min.y - this.height;
          }
          this.vel.y = 0;
        } else {
          if (delta > 0) this.pos[axis] = c.min[axis] - r;
          else this.pos[axis] = c.max[axis] + r;
          this.vel[axis] = 0;
        }
      }
      if (!hit) break;
    }
    return hitAny;
  }

  stepTop(fromX, fromY, fromZ, dx, dz) {
    const nx = fromX + dx;
    const nz = fromZ + dz;
    const probeY = fromY + this.stepHeight + 0.02;
    if (this.overlapsAt(nx, probeY, nz)) return null;
    let top = -Infinity;
    const r = this.radius;
    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      if (c.max.y <= fromY + 0.04 || c.max.y > probeY + 0.02) continue;
      if (c.max.x <= nx - r || c.min.x >= nx + r) continue;
      if (c.max.z <= nz - r || c.min.z >= nz + r) continue;
      if (c.max.y > top) top = c.max.y;
    }
    if (top === -Infinity) return null;
    if (this.overlapsAt(nx, top + 0.002, nz)) return null;
    return top;
  }

  moveHorizontal(dx, dz) {
    if (Math.abs(dx) < 1e-9 && Math.abs(dz) < 1e-9) return;
    const fx = this.pos.x;
    const fy = this.pos.y;
    const fz = this.pos.z;
    const bx = this.tryAxis('x', dx);
    const bz = this.tryAxis('z', dz);
    if (this.onGround && (bx || bz)) {
      const top = this.stepTop(fx, fy, fz, dx, dz);
      if (top !== null) {
        this.pos.set(fx + dx, top, fz + dz);
        this.vel.y = 0;
      }
    }
  }

  update(dt, wishX, wishZ, { sprint = false, crouch = false, jump = false, speedMul = 1 } = {}) {
    this.setCrouch(crouch);
    let speed = this.walkSpeed;
    if (sprint && !crouch) speed = this.sprintSpeed;
    if (crouch) speed = this.crouchSpeed;
    speed *= speedMul;

    const len = Math.hypot(wishX, wishZ);
    if (len > 1) {
      wishX /= len;
      wishZ /= len;
    }
    const targetX = wishX * speed;
    const targetZ = wishZ * speed;
    const accel = this.onGround ? 18 : 4;
    this.vel.x = damp(this.vel.x, targetX, accel, dt);
    this.vel.z = damp(this.vel.z, targetZ, accel, dt);

    if (jump && this.onGround) {
      this.vel.y = this.jumpSpeed;
      this.onGround = false;
    }

    this.vel.y = Math.max(this.vel.y - this.gravity * dt, -46);

    this.onGround = false;
    this.tryAxis('y', this.vel.y * dt);
    this.moveHorizontal(this.vel.x * dt, this.vel.z * dt);

    this.speed = Math.hypot(this.vel.x, this.vel.z);
  }
}
