import * as THREE from 'three';
import { Character } from './character.js';
import { clamp, damp } from '../util.js';

const STAND_EYE = 1.64;
const CROUCH_EYE = 1.08;

export class Player {
  constructor({ camera, colliders, audio }) {
    this.camera = camera;
    this.camera.rotation.order = 'YXZ';
    this.audio = audio;
    this.char = new Character(colliders, {
      radius: 0.34,
      standHeight: 1.8,
      crouchHeight: 1.25,
    });

    this.yaw = 0;
    this.pitch = 0;
    this.baseFov = 78;
    this.targetFov = 78;
    this.adsProgress = 0;
    this.recoilPitch = 0;
    this.recoilYaw = 0;
    this.shake = 0;
    this.bobPhase = 0;
    this.bobAmount = 0;
    this.stepPhase = 0;
    this.crouchT = 0;
    this.strafeInput = 0;
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.sensitivity = 1;

    this.hp = 100;
    this.maxHp = 100;
    this.alive = true;
    this.name = 'Người chơi';
    this.kills = 0;
    this.deaths = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.respawnTimer = 0;
    this.lastHitAt = 0;
    this.shakeEnabled = true;
    this.sprinting = false;
    this.sliding = false;
    this.slideTimer = 0;
    this.slideCooldown = 0;
    this.slideDirX = 0;
    this.slideDirZ = 0;

    this._fwd = new THREE.Vector3();
  }

  spawn(spawnPoint) {
    this.char.teleport(spawnPoint.pos.x, spawnPoint.pos.y, spawnPoint.pos.z);
    this.yaw = spawnPoint.yaw;
    this.pitch = 0;
    this.recoilPitch = 0;
    this.recoilYaw = 0;
    this.shake = 0;
    this.hp = this.maxHp;
    this.alive = true;
    this.respawnTimer = 0;
    this.bobPhase = 0;
    this.stepPhase = 0;
    this.crouchT = 0;
    this.sliding = false;
    this.slideTimer = 0;
    this.slideCooldown = 0;
    this.updateCamera(0.016);
  }

  look(dt, input) {
    const { dx, dy } = input.consumeMouse();
    this.mouseDX = dx;
    this.mouseDY = dy;
    if (!this.alive) return;
    const sens = 0.0021 * this.sensitivity * (1 - this.adsProgress * 0.32);
    this.yaw -= dx * sens;
    this.pitch -= dy * sens;
    this.pitch = clamp(this.pitch, -1.48, 1.48);
    if (this.yaw > Math.PI) this.yaw -= Math.PI * 2;
    if (this.yaw < -Math.PI) this.yaw += Math.PI * 2;
    this.recoilPitch = damp(this.recoilPitch, 0, 6.5, dt);
    this.recoilYaw = damp(this.recoilYaw, 0, 6.5, dt);
  }

  move(dt, input) {
    if (!this.alive) return;
    const fwd = this.char;
    let wishX = 0;
    let wishZ = 0;
    let moveX = 0;
    let moveZ = 0;
    if (input.isDown('KeyW')) moveZ -= 1;
    if (input.isDown('KeyS')) moveZ += 1;
    if (input.isDown('KeyA')) moveX -= 1;
    if (input.isDown('KeyD')) moveX += 1;

    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    wishX = moveX * cos + moveZ * sin;
    wishZ = -moveX * sin + moveZ * cos;
    this.strafeInput = damp(this.strafeInput, moveX, 8, dt);

    const crouchDown = input.isDown('ControlLeft') || input.isDown('ControlRight') || input.isDown('KeyC');
    const crouchPressed =
      input.consumePress('ControlLeft') || input.consumePress('ControlRight') || input.consumePress('KeyC');
    const sprintKey = input.isDown('ShiftLeft') || input.isDown('ShiftRight');

    // Trượt: nhấn ngồi khi đang chạy nước rút
    this.slideCooldown = Math.max(0, this.slideCooldown - dt);
    if (crouchPressed && this.sprinting && sprintKey && fwd.onGround && this.slideCooldown <= 0 && !this.sliding) {
      this.sliding = true;
      this.slideTimer = 0.65;
      const sp = Math.hypot(fwd.vel.x, fwd.vel.z);
      if (sp > 1.2) {
        this.slideDirX = fwd.vel.x / sp;
        this.slideDirZ = fwd.vel.z / sp;
      } else {
        this.slideDirX = -Math.sin(this.yaw);
        this.slideDirZ = -Math.cos(this.yaw);
      }
    }
    if (this.sliding) {
      this.slideTimer -= dt;
      if (this.slideTimer <= 0 || !fwd.onGround || this.adsProgress > 0.5) {
        this.sliding = false;
        this.slideCooldown = 0.75;
      }
    }

    const crouch = this.sliding || crouchDown;
    this.sprinting = sprintKey && !crouch && this.adsProgress < 0.4 && (moveX !== 0 || moveZ !== 0);

    const jump = input.consumePress('Space') && fwd.onGround;
    if (jump && this.sliding) {
      this.sliding = false;
      this.slideCooldown = 0.5;
    }
    if (this.sliding) {
      wishX = this.slideDirX;
      wishZ = this.slideDirZ;
      this.strafeInput = 0;
    }
    const slideBoost = this.sliding ? 1 + 2.3 * Math.min(1, this.slideTimer / 0.65) : 1;
    const speedMul = (1 - 0.42 * this.adsProgress) * slideBoost;

    const wasMoving = fwd.speed > 1.2;
    const wasGrounded = fwd.onGround;
    fwd.update(dt, wishX, wishZ, { sprint: this.sprinting, crouch, jump, speedMul });

    if (jump && wasGrounded) this.audio.jump();
    if (jump) this.shake = Math.min(0.35, this.shake + 0.1);

    // Tiếng bước chân
    if (fwd.onGround && fwd.speed > 1.4) {
      this.stepPhase += dt * fwd.speed * 0.62;
      if (this.stepPhase >= Math.PI) {
        this.stepPhase -= Math.PI;
        this.audio.footstep(this.sprinting);
      }
    }

    // Lắc camera khi di chuyển
    const targetBob = fwd.onGround ? Math.min(fwd.speed / 8, 1) : 0;
    this.bobAmount = damp(this.bobAmount, targetBob, 8, dt);
    if (fwd.onGround && fwd.speed > 0.6) {
      this.bobPhase += dt * (5.2 + fwd.speed * 0.85);
    }

    if (fwd.pos.y < -25) {
      this.hp = 0;
    }
  }

  updateCamera(dt) {
    const crouchTarget = this.char.height < this.char.standHeight - 0.01 ? 1 : 0;
    this.crouchT = damp(this.crouchT, crouchTarget, 12, dt);

    const eye = STAND_EYE + (CROUCH_EYE - STAND_EYE) * this.crouchT;
    const bobY = Math.sin(this.bobPhase * 2) * 0.022 * this.bobAmount;
    const bobX = Math.cos(this.bobPhase) * 0.018 * this.bobAmount;

    const forwardX = -Math.sin(this.yaw);
    const forwardZ = -Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);

    this.shake = damp(this.shake, 0, 4.5, dt);
    const t = performance.now() / 1000;
    const shakeAmt = this.shakeEnabled ? this.shake : 0;
    const sx = Math.sin(t * 121) * shakeAmt * 0.009;
    const sy = Math.sin(t * 97 + 2.1) * shakeAmt * 0.008;

    this.camera.position.set(
      this.char.pos.x + rightX * bobX + forwardX * 0,
      this.char.pos.y + eye + bobY,
      this.char.pos.z + rightZ * bobX,
    );
    this.camera.rotation.set(
      this.pitch + this.recoilPitch + sy,
      this.yaw + this.recoilYaw + sx,
      -this.strafeInput * 0.016 + Math.sin(t * 40) * shakeAmt * 0.004,
    );

    const fov = this.targetFov;
    if (Math.abs(this.camera.fov - fov) > 0.01) {
      this.camera.fov = damp(this.camera.fov, fov, 12, dt);
      this.camera.updateProjectionMatrix();
    }
  }

  addRecoil(pitch, yaw, shake = 0.25) {
    this.recoilPitch += pitch;
    this.recoilYaw += yaw;
    this.recoilPitch = clamp(this.recoilPitch, -0.4, 0.45);
    this.shake = Math.min(1.2, this.shake + shake);
  }

  takeDamage(dmg, fromName = '') {
    if (!this.alive) return false;
    this.hp = Math.max(0, this.hp - dmg);
    this.shake = Math.min(1.4, this.shake + 0.35);
    this.audio.hurt();
    this.lastHitAt = performance.now();
    this.lastAttacker = fromName;
    return this.hp <= 0;
  }

  respawnAt(spawnPoint) {
    this.spawn(spawnPoint);
  }

  getEyePosition(out = new THREE.Vector3()) {
    return out.copy(this.camera.position);
  }

  getAimDirection(out = new THREE.Vector3()) {
    return this.camera.getWorldDirection(out);
  }

  getForward(out = new THREE.Vector3()) {
    return out.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
  }
}
