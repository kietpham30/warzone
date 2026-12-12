import * as THREE from 'three';
import { damp } from '../util.js';

const PALETTES = [
  { suit: 0x3c5a4a, vest: 0x2a3a30, accent: 0x7fae8e },
  { suit: 0x4a4a5c, vest: 0x2f2f3c, accent: 0x8a8ab0 },
  { suit: 0x5a4038, vest: 0x3a2a24, accent: 0xb08870 },
  { suit: 0x3e4a58, vest: 0x28313b, accent: 0x7a94ad },
  { suit: 0x53453a, vest: 0x352c24, accent: 0xa89070 },
  { suit: 0x4b3d4f, vest: 0x302732, accent: 0x9a82a0 },
];

function makeNameSprite(name, accent) {
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = 72;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 320, 72);
  ctx.fillStyle = 'rgba(6,10,14,0.55)';
  ctx.fillRect(0, 14, 320, 44);
  ctx.fillStyle = `#${new THREE.Color(accent).getHexString()}`;
  ctx.fillRect(0, 14, 4, 44);
  ctx.font = 'bold 27px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#eef4f8';
  ctx.fillText(name, 160, 37, 290);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.7, 0.38, 1);
  sprite.position.y = 2.25;
  return sprite;
}

export class Fighter {
  constructor(scene, { name = 'Bot', palette = 0, isRemote = false, accent = null } = {}) {
    this.scene = scene;
    this.name = name;
    this.isRemote = isRemote;
    this.group = new THREE.Group();
    this.pos = new THREE.Vector3();
    this.netTarget = null;
    this.netYaw = 0;
    this.yaw = 0;
    this.hp = 100;
    this.maxHp = 100;
    this.alive = true;
    this.flash = 0;
    this.walkPhase = 0;
    this.moveSpeed = 0;
    this.radius = 0.36;

    const p = PALETTES[palette % PALETTES.length];
    const accentColor = accent ?? p.accent;
    this.accent = accentColor;
    const suitMat = new THREE.MeshStandardMaterial({ color: p.suit, roughness: 0.82, metalness: 0.08 });
    const vestMat = new THREE.MeshStandardMaterial({ color: p.vest, roughness: 0.7, metalness: 0.15 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xa87a58, roughness: 0.75 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1d2126, roughness: 0.8 });
    const accentMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.5, metalness: 0.4 });
    this.flashMats = [suitMat, vestMat];

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.5, 4, 10), suitMat);
    torso.position.y = 1.15;
    torso.castShadow = true;
    torso.userData.part = 'body';
    this.group.add(torso);
    this.bodyMesh = torso;

    const vest = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.46, 0.36), vestMat);
    vest.position.set(0, 1.22, 0);
    vest.castShadow = true;
    vest.userData.part = 'body';
    this.group.add(vest);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 12), skinMat);
    head.position.y = 1.85;
    head.castShadow = true;
    head.userData.part = 'head';
    this.group.add(head);
    this.headMesh = head;

    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.215, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), accentMat);
    helmet.position.y = 1.88;
    helmet.castShadow = true;
    this.group.add(helmet);

    const shoulderL = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), suitMat);
    shoulderL.position.set(-0.31, 1.45, 0);
    this.group.add(shoulderL);
    const shoulderR = shoulderL.clone();
    shoulderR.position.x = 0.31;
    this.group.add(shoulderR);

    const legGeo = new THREE.BoxGeometry(0.19, 0.8, 0.22);
    this.legL = new THREE.Mesh(legGeo, darkMat);
    this.legL.position.set(-0.14, 0.4, 0);
    this.legL.castShadow = true;
    this.group.add(this.legL);
    this.legR = new THREE.Mesh(legGeo, darkMat);
    this.legR.position.set(0.14, 0.4, 0);
    this.legR.castShadow = true;
    this.group.add(this.legR);

    const armGeo = new THREE.BoxGeometry(0.14, 0.42, 0.16);
    this.armL = new THREE.Mesh(armGeo, suitMat);
    this.armL.position.set(-0.4, 1.2, 0);
    this.armL.rotation.z = 0.18;
    this.group.add(this.armL);
    this.armR = new THREE.Mesh(armGeo, suitMat);
    this.armR.position.set(0.4, 1.2, 0);
    this.armR.rotation.z = -0.3;
    this.group.add(this.armR);

    // Súng cầm tay
    const gun = new THREE.Group();
    const gunBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.07, 0.11, 0.62),
      new THREE.MeshStandardMaterial({ color: 0x24282c, roughness: 0.45, metalness: 0.7 }),
    );
    gun.add(gunBody);
    const gunBarrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.016, 0.3, 8),
      new THREE.MeshStandardMaterial({ color: 0x3a4046, roughness: 0.35, metalness: 0.85 }),
    );
    gunBarrel.rotation.x = Math.PI / 2;
    gunBarrel.position.z = -0.42;
    gun.add(gunBarrel);
    gun.position.set(0.28, 1.16, -0.24);
    gun.rotation.y = -0.08;
    this.gun = gun;
    this.group.add(gun);

    this.hitMeshes = [torso, head, vest];
    for (const m of this.hitMeshes) {
      m.userData.fighter = this;
    }

    this.nameSprite = makeNameSprite(name, accentColor);
    this.group.add(this.nameSprite);
    scene.add(this.group);
    this.setName(name);
  }

  setName(name) {
    this.name = name;
    this.group.remove(this.nameSprite);
    if (this.nameSprite.material.map) this.nameSprite.material.map.dispose();
    this.nameSprite.material.dispose();
    this.nameSprite = makeNameSprite(name, this.accent);
    this.group.add(this.nameSprite);
  }

  setRemoteTarget(x, y, z, yaw) {
    if (!this.netTarget) this.netTarget = new THREE.Vector3(x, y, z);
    else this.netTarget.set(x, y, z);
    this.netYaw = yaw;
  }

  takeHit(dmg) {
    this.hp = Math.max(0, this.hp - dmg);
    this.flash = 0.14;
    return this.hp <= 0;
  }

  respawn(x, y, z, yaw = 0) {
    this.hp = this.maxHp;
    this.alive = true;
    this.pos.set(x, y, z);
    this.yaw = yaw;
    this.group.visible = true;
    this.group.position.copy(this.pos);
    this.group.rotation.y = yaw;
    this.netTarget = null;
    this.flash = 0;
  }

  die() {
    this.alive = false;
    this.group.visible = false;
  }

  update(dt) {
    if (this.netTarget && this.alive) {
      this.pos.lerp(this.netTarget, 1 - Math.exp(-16 * dt));
      let dy = this.netYaw - this.yaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      this.yaw += dy * (1 - Math.exp(-14 * dt));
    }

    this.group.position.copy(this.pos);
    this.group.rotation.y = this.yaw;

    if (this.moveSpeed > 0.5 && this.alive) {
      this.walkPhase += dt * (4 + this.moveSpeed * 1.1);
      const swing = Math.sin(this.walkPhase) * Math.min(0.65, 0.1 + this.moveSpeed * 0.07);
      this.legL.rotation.x = swing;
      this.legR.rotation.x = -swing;
      this.armL.rotation.x = -swing * 0.5;
    } else {
      this.legL.rotation.x = damp(this.legL.rotation.x, 0, 10, dt);
      this.legR.rotation.x = damp(this.legR.rotation.x, 0, 10, dt);
      this.armL.rotation.x = damp(this.armL.rotation.x, 0, 10, dt);
    }

    if (this.flash > 0) {
      this.flash -= dt;
      const k = Math.max(0, this.flash / 0.14);
      for (const m of this.flashMats) {
        m.emissive.setRGB(1, 0.15, 0.1);
        m.emissiveIntensity = k * 1.4;
      }
    } else {
      for (const m of this.flashMats) m.emissiveIntensity = 0;
    }

    // Name tag chỉ hiện khi còn sống và ở khoảng cách hợp lý
    this.nameSprite.visible = this.alive;
  }

  dispose() {
    this.scene.remove(this.group);
    this.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        if (o.material.map) o.material.map.dispose();
        o.material.dispose();
      }
    });
  }
}
