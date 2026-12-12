import * as THREE from 'three';
import { WEAPONS, buildGunModel, computeWeaponStats, DEFAULT_LOADOUT, HIP_POS } from './weapons.js';
import { raycastAABB } from './collision.js';
import { clamp, damp, lerp, rand } from '../util.js';

const MOUSE_SENS_MOVE = 0.0021;

export class WeaponSystem {
  constructor({ game, player, audio, effects, physics, hud, vmScene }) {
    this.game = game;
    this.player = player;
    this.audio = audio;
    this.effects = effects;
    this.physics = physics;
    this.hud = hud;
    this.vmScene = vmScene;

    this.vmCamera = new THREE.PerspectiveCamera(55, 1, 0.01, 12);

    this.slots = WEAPONS.map((def) => this._makeSlot(def));

    this.slotIndex = 2;
    this.lastSlot = 2;
    this.switchLock = false;
    this.cooldown = 0;
    this.reloading = false;
    this.reloadTimer = 0;
    this.adsProgress = 0;
    this.kick = 0;
    this.partKick = 0;
    this.inspecting = false;
    this.inspectTime = 0;
    this.swayX = 0;
    this.swayY = 0;
    this.sprintPose = 0;
    this.drawT = 1;
    this.throwPose = 0;
    this.prevLeft = false;
    this.flashTime = 0;
    this.raycaster = new THREE.Raycaster();
    this.flashLight = null;

    const flashTex = this._flashTexture();
    this.flashSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: flashTex,
        color: 0xffc06b,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: false,
      }),
    );
    this.flashSprite.scale.setScalar(0.32);
    this.flashSprite.visible = false;
    vmScene.add(this.flashSprite);

    this.flashLight = new THREE.PointLight(0xffb060, 0, 2.5, 2);
    vmScene.add(this.flashLight);

    this.equip(2, true);
  }

  _flashTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,250,225,1)');
    g.addColorStop(0.35, 'rgba(255,180,90,0.85)');
    g.addColorStop(1, 'rgba(255,120,30,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  get current() {
    return this.slots[this.slotIndex];
  }

  get def() {
    return this.current.def;
  }

  get stats() {
    return this.current.stats;
  }

  _loadoutFor(weaponId) {
    const saved = (this.game.settings && this.game.settings.loadouts && this.game.settings.loadouts[weaponId]) || {};
    return { ...DEFAULT_LOADOUT, ...saved };
  }

  _makeSlot(def, loadoutOverride = null) {
    const loadout = loadoutOverride || this._loadoutFor(def.id);
    const { group, muzzle, ads, parts } = buildGunModel(def, loadout);
    group.visible = false;
    group.matrixAutoUpdate = true;
    this.vmScene.add(group);
    return {
      def,
      loadout,
      stats: computeWeaponStats(def, loadout),
      mag: computeWeaponStats(def, loadout).magSize,
      reserve: def.reserveAmmo,
      group,
      muzzle,
      ads,
      parts,
    };
  }

  _disposeSlot(slot) {
    this.vmScene.remove(slot.group);
    slot.group.traverse((o) => {
      if (o.isMesh && o.geometry) o.geometry.dispose();
    });
  }

  setLoadout(weaponId, loadout) {
    const index = this.slots.findIndex((s) => s.def.id === weaponId);
    if (index < 0) return;
    const old = this.slots[index];
    const lo = { ...DEFAULT_LOADOUT, ...loadout };
    const next = this._makeSlot(old.def, lo);
    next.loadout = lo;
    next.stats = computeWeaponStats(old.def, lo);
    next.mag = Math.min(old.mag, next.stats.magSize);
    next.reserve = old.reserve;
    next.group.visible = index === this.slotIndex;
    this._disposeSlot(old);
    this.slots[index] = next;
    if (index === this.slotIndex) {
      this.reloading = false;
      this.reloadTimer = 0;
      this.hud.setWeapon(next.stats, next.mag, next.reserve);
    }
  }

  /** Đồng bộ toàn bộ loadout từ settings trước khi vào trận. */
  applyLoadouts(loadouts) {
    for (const def of WEAPONS) {
      const lo = { ...DEFAULT_LOADOUT, ...((loadouts && loadouts[def.id]) || {}) };
      this.setLoadout(def.id, lo);
    }
  }

  equip(index, instant = false) {
    if (index < 0 || index >= this.slots.length) return;
    if (index === this.slotIndex && !instant) return;
    this.lastSlot = this.slotIndex;
    this.slotIndex = index;
    this.reloading = false;
    this.reloadTimer = 0;
    this.inspecting = false;
    this.inspectTime = 0;
    this.cooldown = Math.max(this.cooldown, 0.18);
    this.drawT = instant ? 1 : 0;
    for (let i = 0; i < this.slots.length; i++) {
      this.slots[i].group.visible = i === index;
    }
    if (this.hud) this.hud.setWeapon(this.current.stats, this.current.mag, this.current.reserve);
  }

  switchTo(index) {
    if (this.switchLock || index === this.slotIndex) return;
    this.equip(index);
    this.audio.uiClick();
  }

  cycle(dir) {
    let next = this.slotIndex + (dir > 0 ? 1 : -1);
    if (next >= this.slots.length) next = 0;
    if (next < 0) next = this.slots.length - 1;
    this.switchTo(next);
  }

  startReload() {
    const slot = this.current;
    if (this.reloading || slot.mag >= slot.stats.magSize || slot.reserve <= 0) return;
    this.reloading = true;
    this.reloadTimer = 0;
    this.inspecting = false;
    this.audio.reloadStart(slot.def);
  }

  refillAll() {
    for (const s of this.slots) {
      s.mag = s.stats.magSize;
      s.reserve = s.def.reserveAmmo;
    }
    this.reloading = false;
    this.reloadTimer = 0;
    this.adsProgress = 0;
    this.player.adsProgress = 0;
    if (this.hud) this.hud.setWeapon(this.current.stats, this.current.mag, this.current.reserve);
  }

  update(dt, input, player, game) {
    const alive = player.alive && game.active;
    const slot = this.current;
    const def = slot.stats;

    // Đổi súng
    if (alive) {
      for (let i = 0; i < 7; i++) {
        if (input.consumePress(`Digit${i + 1}`)) this.switchTo(i);
      }
      const wheel = input.consumeWheel();
      if (wheel !== 0) this.cycle(wheel);
      if (input.consumePress('KeyQ')) this.switchTo(this.lastSlot);
      if (input.consumePress('KeyR')) this.startReload();
      if (
        input.consumePress('KeyF') &&
        !this.reloading &&
        !this.inspecting &&
        this.adsProgress < 0.2 &&
        this.drawT > 0.9
      ) {
        this.inspecting = true;
        this.inspectTime = 0;
      }
    }

    // Ngắm
    const wantAds = alive && input.mouse.right && !this.reloading && !player.sprinting;
    if (wantAds) this.inspecting = false;
    if (this.inspecting) {
      this.inspectTime += dt;
      if (this.inspectTime >= 1.6 || this.reloading || !alive) this.inspecting = false;
    }
    const adsTarget = wantAds ? 1 : 0;
    const adsSpeed = def.scope ? 7 : 13;
    this.adsProgress = damp(this.adsProgress, adsTarget, adsSpeed, dt);
    if (this.adsProgress < 0.005) this.adsProgress = 0;
    player.adsProgress = this.adsProgress;

    const baseFov = player.baseFov + (player.sprinting ? 3.5 : 0);
    player.targetFov = lerp(baseFov, def.adsFov, this.adsProgress);

    // Nạp đạn
    if (this.reloading) {
      this.reloadTimer += dt;
      if (this.reloadTimer >= def.reloadTime) {
        const need = def.magSize - slot.mag;
        const take = Math.min(need, slot.reserve);
        slot.mag += take;
        slot.reserve -= take;
        this.reloading = false;
        this.reloadTimer = 0;
        this.audio.reloadEnd();
      }
    }

    // Cooldown
    if (this.cooldown > 0) this.cooldown -= dt;

    // Bắn
    const wantSemi = input.mouse.left && !this.prevLeft;
    this.prevLeft = input.mouse.left;
    const wantFire = def.auto ? input.mouse.left : wantSemi;
    if (wantFire && alive && !this.reloading && this.drawT > 0.9) {
      if (this.cooldown <= 0) {
        if (slot.mag > 0) {
          this.fire(player, game);
        } else {
          this.audio.empty();
          this.startReload();
          this.cooldown = 0.22;
        }
      }
    }

    // Hoạt ảnh
    this.kick = damp(this.kick, 0, 10, dt);
    this.partKick = damp(this.partKick, 0, 24, dt);
    this.drawT = Math.min(1, this.drawT + dt / 0.24);
    const part = this.current.parts;
    if (part.slide) {
      part.slide.mesh.position.z = part.slide.baseZ + this.partKick * part.slide.travel;
    }
    if (part.bolt) {
      part.bolt.mesh.position.z = part.bolt.baseZ + this.partKick * part.bolt.travel;
    }
    const swayTargetX = clamp(-player.mouseDX * MOUSE_SENS_MOVE * 2.4, -0.05, 0.05);
    const swayTargetY = clamp(player.mouseDY * MOUSE_SENS_MOVE * 2.0, -0.04, 0.04);
    this.swayX = damp(this.swayX, swayTargetX, 9, dt);
    this.swayY = damp(this.swayY, swayTargetY, 9, dt);
    this.sprintPose = damp(this.sprintPose, player.sprinting && this.adsProgress < 0.3 ? 1 : 0, 9, dt);

    this.updateViewmodel(dt, player);
    this.updateFlash(dt);

    // HUD
    this.hud.setWeapon(def, slot.mag, slot.reserve, this.reloading, this.reloadTimer / def.reloadTime);
    this.hud.setScoped(this.adsProgress > 0.86 && def.scope);
    this.hud.setSpread(this.computeSpreadPx(def, player));
    this.hud.setAds(this.adsProgress > 0.7 && !def.scope);
  }

  computeSpreadPx(def, player) {
    const speed = player.char.speed;
    const moving = Math.min(speed / 8, 1);
    const air = player.char.onGround ? 0 : 0.6;
    const spread = lerp(def.spread, def.adsSpread, this.adsProgress) + def.moveSpread * moving * (1 - this.adsProgress * 0.7) + air * 0.01;
    return clamp(8 + spread * 900, 8, 52);
  }

  currentSpreadRad(def, player) {
    const speed = player.char.speed;
    const moving = Math.min(speed / 8, 1);
    const air = player.char.onGround ? 0 : 1;
    const crouchFactor = player.char.height < 1.5 ? 0.8 : 1;
    return (
      (lerp(def.spread, def.adsSpread, this.adsProgress) +
        def.moveSpread * moving * (1 - this.adsProgress * 0.7) +
        air * 0.02) *
      crouchFactor
    );
  }

  updateViewmodel(dt, player) {
    const def = this.current.stats;
    const slot = this.current;
    const g = slot.group;
    this.throwPose = damp(this.throwPose, 0, 9, dt);

    const hip = HIP_POS;
    const ads = slot.ads;
    const a = this.adsProgress;
    const ease = a * a * (3 - 2 * a);

    let px = lerp(hip.x, ads.x, ease);
    let py = lerp(hip.y, ads.y, ease);
    let pz = lerp(hip.z, ads.z, ease);

    // Nhấp nhô khi đi bộ
    const bob = this.sprintPose ? 1 : 0.35;
    px += Math.cos(player.bobPhase) * 0.012 * player.bobAmount * bob;
    py += Math.sin(player.bobPhase * 2) * 0.009 * player.bobAmount * bob;

    // Sway theo chuột
    px += this.swayX;
    py += this.swayY;

    // Tư thế chạy
    px += 0.05 * this.sprintPose;
    py -= 0.055 * this.sprintPose;
    pz += 0.04 * this.sprintPose;

    // Giật súng
    pz += this.kick * 0.045;
    py += this.kick * 0.006;

    // Động tác ném thiết bị
    px += this.throwPose * 0.04;
    py -= this.throwPose * 0.13;
    pz += this.throwPose * 0.06;

    // Hạ súng khi nạp
    let reloadDip = 0;
    let reloadRot = 0;
    if (this.reloading) {
      const rp = clamp(this.reloadTimer / def.reloadTime, 0, 1);
      const wave = Math.sin(rp * Math.PI);
      reloadDip = wave * 0.17;
      px += wave * 0.03;
      reloadRot = wave * 0.55;
    }

    // Rút súng ra
    const drawDrop = (1 - this.drawT) * 0.22;
    py -= drawDrop + reloadDip;

    // Soi súng: xoay nhẹ sang ngang rồi trả về
    let inspectYaw = 0;
    let inspectRoll = 0;
    let inspectPitch = 0;
    if (this.inspecting) {
      const ip = clamp(this.inspectTime / 1.6, 0, 1);
      const wave = Math.sin(ip * Math.PI);
      inspectYaw = wave * 0.95;
      inspectRoll = wave * 0.75;
      inspectPitch = wave * 0.32;
      px += wave * 0.045;
      py += wave * 0.02;
      pz += wave * 0.05;
    }

    g.position.set(px, py, pz);
    g.rotation.set(
      -0.02 - this.kick * 0.03 + this.sprintPose * 0.22 + this.swayY * 1.6 - reloadRot * 0.35 + inspectPitch + this.throwPose * 0.6,
      -0.035 + this.swayX * 2.2 + inspectYaw,
      -0.02 + this.sprintPose * 0.55 + reloadRot + inspectRoll + this.throwPose * 0.3,
    );

    // Ẩn súng khi đang soi kính ngắm
    const scoped = this.adsProgress > 0.9 && def.scope;
    g.visible = !scoped && player.alive;

    this.flashAnchor = slot.muzzle;
  }

  updateFlash(dt) {
    if (this.flashTime > 0) {
      this.flashTime -= dt;
      const g = this.current.group;
      const wp = new THREE.Vector3();
      this.current.muzzle.getWorldPosition(wp);
      this.flashSprite.position.copy(wp);
      this.flashSprite.visible = true;
      this.flashSprite.material.opacity = Math.max(0, this.flashTime / 0.05);
      this.flashSprite.scale.setScalar(rand(0.22, 0.34));
      this.flashSprite.material.rotation = rand(0, Math.PI * 2);
      this.flashLight.position.copy(wp);
      this.flashLight.intensity = 6 * Math.max(0, this.flashTime / 0.05);
    } else {
      this.flashSprite.visible = false;
      this.flashLight.intensity = 0;
    }
  }

  fire(player, game) {
    const slot = this.current;
    const def = slot.stats;
    slot.mag -= 1;
    this.cooldown = 60 / def.rpm;
    this.kick = Math.min(1.6, this.kick + (def.recoil > 0.04 ? 1.3 : 0.75));
    this.partKick = 1;
    this.inspecting = false;
    this.flashTime = 0.05;

    const camera = player.camera;
    const origin = camera.position.clone();
    const forward = new THREE.Vector3();
    camera.getWorldDirection(forward);
    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
    const up = new THREE.Vector3().crossVectors(right, forward).normalize();

    const muzzleWorld = origin
      .clone()
      .addScaledVector(forward, 0.5)
      .addScaledVector(right, 0.12)
      .addScaledVector(up, -0.08);

    this.audio.shot(def, { self: true, suppressed: !!def.suppressed });
    this.effects.muzzleFlash(muzzleWorld, def.tracer);
    this.physics.spawnCasing(muzzleWorld, forward);
    player.addRecoil(def.recoil, rand(-1, 1) * def.recoilYaw, def.recoil > 0.04 ? 0.55 : 0.16);

    if (def.projectile) {
      this.audio.launch();
      this.physics.spawnGrenade(muzzleWorld, forward, (pos) => {
        game.onGrenadeExplode(pos, def, player);
      });
      if (game.onLocalFire) game.onLocalFire(muzzleWorld, forward, def.id);
      return;
    }

    const spread = this.currentSpreadRad(def, player);
    const targets = game.getTargets();
    let anyHit = false;
    let killShot = false;

    for (let p = 0; p < def.pellets; p++) {
      const dir = forward.clone();
      if (spread > 0) {
        const angle = Math.random() * Math.PI * 2;
        const radius = Math.sqrt(Math.random()) * spread;
        dir
          .addScaledVector(right, Math.cos(angle) * radius)
          .addScaledVector(up, Math.sin(angle) * radius)
          .normalize();
      }

      const worldHit = raycastAABB(origin, dir, 260, game.world.colliders);

      this.raycaster.set(origin, dir);
      this.raycaster.far = 260;
      const meshes = [];
      for (const f of targets) {
        if (!f.alive) continue;
        for (const m of f.hitMeshes) meshes.push(m);
      }
      const hits = this.raycaster.intersectObjects(meshes, false);
      const fHit = hits.length ? hits[0] : null;
      const fDist = fHit ? fHit.distance : Infinity;
      const wDist = worldHit ? worldHit.t : Infinity;

      if (wDist < fDist && worldHit) {
        this.effects.tracer(muzzleWorld, worldHit.point, def.tracer);
        this.effects.impact(worldHit.point, worldHit.normal, worldHit.collider.surface || 'concrete');
      } else if (fHit) {
        const fighter = fHit.object.userData.fighter;
        const part = fHit.object.userData.part;
        let dmg = def.damage;
        let headshot = false;
        if (part === 'head') {
          dmg *= def.headshotMult;
          headshot = true;
        }
        if (def.falloffStart) {
          const k = clamp((fHit.distance - def.falloffStart) / (def.falloffEnd - def.falloffStart), 0, 1);
          dmg *= 1 - k * 0.65;
        }
        this.effects.tracer(muzzleWorld, fHit.point, def.tracer);
        this.effects.blood(fHit.point, dir);
        const fatal = game.damageFighter(fighter, dmg, { headshot, weapon: def, point: fHit.point, distance: fHit.distance });
        anyHit = true;
        if (fatal) killShot = true;
      } else {
        const end = origin.clone().addScaledVector(dir, 160);
        this.effects.tracer(muzzleWorld, end, def.tracer);
      }
    }

    if (anyHit) {
      this.hud.hitmarker(killShot);
      this.audio.hitmarker(killShot);
    }

    if (game.onLocalFire) game.onLocalFire(muzzleWorld, forward, def.id);
  }

  resize(aspect) {
    this.vmCamera.aspect = aspect;
    this.vmCamera.updateProjectionMatrix();
  }
}
