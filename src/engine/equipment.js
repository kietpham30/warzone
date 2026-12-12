import * as THREE from 'three';
import { rand } from '../util.js';

const DEVICES = {
  frag: {
    name: 'Lựu đạn',
    key: 'G',
    max: 2,
    speed: 24,
    fuse: 2.4,
    color: 0,
  },
  smoke: {
    name: 'Lựu đạn khói',
    key: 'H',
    max: 2,
    speed: 22,
    fuse: 1.7,
    color: 0x8b9196,
  },
  flash: {
    name: 'Lựu đạn choáng',
    key: 'J',
    max: 2,
    speed: 24,
    fuse: 1.6,
    color: 0x9fd2ff,
  },
  medkit: {
    name: 'Bơm máu',
    key: 'V',
    max: 1,
  },
};

const FRAG_WEAPON = {
  id: 'frag',
  name: 'Lựu đạn',
  short: 'Lựu đạn',
  blastRadius: 6.5,
  blastDamage: 115,
};

const FLASH_RADIUS = 9;
const FLASH_STUN = 3.2;
const THROW_ANIM = 0.32;
const UP = new THREE.Vector3(0, 1, 0);

export class EquipmentSystem {
  constructor({ game, player, audio, effects, physics, hud, vmScene }) {
    this.game = game;
    this.player = player;
    this.audio = audio;
    this.effects = effects;
    this.physics = physics;
    this.hud = hud;

    this.counts = {};
    this.cooldown = 0;
    this.animT = 0;
    this.currentPreview = 'frag';

    this.preview = new THREE.Group();
    this.preview.visible = false;
    const deviceMat = (color) =>
      new THREE.MeshStandardMaterial({ color, metalness: 0.45, roughness: 0.5, emissive: color, emissiveIntensity: 0.12 });
    this.previewMeshes = {
      frag: new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 10), deviceMat(0x33402a)),
      smoke: new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.19, 12), deviceMat(0x8b9196)),
      flash: new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.18, 12), deviceMat(0xb9d8f2)),
      medkit: new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.09), deviceMat(0xd8dde2)),
    };
    for (const mesh of Object.values(this.previewMeshes)) {
      mesh.visible = false;
      mesh.castShadow = true;
      this.preview.add(mesh);
    }
    this.preview.position.set(0.3, -0.38, -0.6);
    vmScene.add(this.preview);

    this.reset();
  }

  reset() {
    for (const id of Object.keys(DEVICES)) this.counts[id] = DEVICES[id].max;
    this.cooldown = 0;
    this.animT = 0;
    this.preview.visible = false;
    if (this.hud) this.hud.setEquipment(this.counts);
  }

  update(dt, input, game) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.animT = Math.max(0, this.animT - dt);
    this.updatePreview(dt);

    const player = this.player;
    if (!player.alive || !game.active || game.paused) return;

    if (this.cooldown <= 0) {
      for (const id of ['frag', 'smoke', 'flash']) {
        if (input.consumePress(`Key${DEVICES[id].key}`)) {
          this.throwDevice(id, game);
          break;
        }
      }
    }
    if (input.consumePress(`Key${DEVICES.medkit.key}`)) this.useMedkit();
  }

  updatePreview(dt) {
    const t = this.animT > 0 ? 1 - this.animT / THROW_ANIM : 1;
    this.preview.visible = this.animT > 0 && this.player.alive;
    for (const [id, mesh] of Object.entries(this.previewMeshes)) mesh.visible = id === this.currentPreview;
    if (!this.preview.visible) return;
    const lift = Math.sin(t * Math.PI);
    this.preview.position.set(0.3 - t * 0.09, -0.4 + lift * 0.24, -0.6 - t * 0.16);
    this.preview.rotation.set(t * 2.4, t * 0.8, -t * 1.6);
    this.preview.scale.setScalar(1 + lift * 0.15);
  }

  throwDevice(id, game) {
    const def = DEVICES[id];
    if (this.counts[id] <= 0) {
      this.hud.toast(`Đã hết ${def.name.toLowerCase()}`, 1200);
      this.audio.empty();
      this.cooldown = 0.4;
      return;
    }

    this.counts[id] -= 1;
    this.cooldown = 0.9;
    this.animT = THROW_ANIM;
    this.currentPreview = id;
    this.game.weapons.throwPose = 1;
    this.audio.launch();
    this.hud.setEquipment(this.counts);

    const camera = this.player.camera;
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    const origin = camera.position.clone().addScaledVector(dir, 0.45);
    origin.y -= 0.06;
    const right = new THREE.Vector3().crossVectors(dir, UP).normalize();
    origin.addScaledVector(right, 0.14);

    this.physics.spawnGrenade(
      origin,
      dir,
      (pos) => this.detonate(id, pos),
      { speed: def.speed, fuse: def.fuse, color: def.color },
    );
  }

  detonate(id, pos) {
    const player = this.player;
    const distance = pos.distanceTo(player.camera.position);

    if (id === 'frag') {
      this.game.onGrenadeExplode(pos, FRAG_WEAPON, player);
      return;
    }

    if (id === 'smoke') {
      this.effects.smokeCloud(pos, { radius: 4.6, life: 6.5 });
      this.audio.smokePop({ pan: rand(-0.4, 0.4) });
      return;
    }

    if (id === 'flash') {
      this.effects.flashbang(pos);
      this.audio.flashbang({ distance });
      this.game.flashBots(pos, FLASH_RADIUS, FLASH_STUN);
      if (distance < FLASH_RADIUS) {
        const falloff = 1 - distance / FLASH_RADIUS;
        this.hud.flashBlind(0.7 + falloff * 1.9);
        player.shake = Math.min(1.6, player.shake + falloff * 1.2);
      }
    }
  }

  useMedkit() {
    const player = this.player;
    if (this.counts.medkit <= 0) {
      this.hud.toast('Đã hết bơm máu', 1200);
      return;
    }
    if (player.hp >= player.maxHp - 0.5) {
      this.hud.toast('Máu đã đầy', 1000);
      return;
    }
    this.counts.medkit -= 1;
    player.hp = Math.min(player.maxHp, player.hp + 55);
    this.game.hud.setHealth(player.hp);
    this.audio.tone({ freq: 520, slideTo: 780, dur: 0.35, gain: 0.16, type: 'sine' });
    this.hud.toast('Bơm máu +55', 1200);
    this.animT = THROW_ANIM;
    this.currentPreview = 'medkit';
    this.cooldown = 0.8;
    this.hud.setEquipment(this.counts);
  }
}
