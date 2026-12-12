import * as THREE from 'three';
import { pick } from '../util.js';

/**
 * Chế độ Đặt bom (tấn công một phe):
 * - Người chơi mang bom, phải đứng trong điểm A/B và giữ E để đặt.
 * - Bom chạy 40 giây; 5 bot phòng thủ sẽ lao tới gỡ nếu không thấy bạn.
 * - Thắng hiệp trước 4 hiệp.
 */
export class BombSystem {
  constructor({ game, player, hud, audio, effects, physics }) {
    this.game = game;
    this.player = player;
    this.hud = hud;
    this.audio = audio;
    this.effects = effects;
    this.physics = physics;

    this.enabled = false;
    this.status = 'idle';
    this.mode = null;
    this.difficulty = 'normal';
    this.round = 1;
    this.attackerWins = 0;
    this.defenderWins = 0;
    this.roundTimer = 0;
    this.bombTimer = 0;
    this.plantProgress = 0;
    this.defuseProgress = 0;
    this.roundEndTimer = 0;
    this.beepTimer = 0;
    this.plantTickTimer = 0;
    this.defuseTickTimer = 0;
    this.planted = false;
    this.bombSite = null;
    this.matchWin = false;
    this.matchResult = '';

    this.bombMesh = this.buildBombMesh();
    this.bombMesh.visible = false;
    game.scene.add(this.bombMesh);
  }

  buildBombMesh() {
    const group = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.32, 0.42),
      new THREE.MeshStandardMaterial({ color: 0x2a2d2a, roughness: 0.72, metalness: 0.35 }),
    );
    body.position.y = 0.16;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.2, 0.02),
      new THREE.MeshStandardMaterial({ color: 0x14181a, roughness: 0.5, metalness: 0.6 }),
    );
    panel.position.set(0, 0.19, 0.215);
    group.add(panel);

    const wireMat = new THREE.MeshStandardMaterial({ color: 0xb23a2e, roughness: 0.8 });
    for (const dx of [-0.08, 0.08]) {
      const wire = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.012, 6, 16, Math.PI), wireMat);
      wire.position.set(dx, 0.3, 0.1);
      wire.rotation.x = Math.PI / 2;
      group.add(wire);
    }
    const antenna = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.5, 6),
      new THREE.MeshStandardMaterial({ color: 0x777f84, metalness: 0.8, roughness: 0.4 }),
    );
    antenna.position.set(0.2, 0.5, -0.12);
    group.add(antenna);

    this.ledMat = new THREE.MeshStandardMaterial({
      color: 0xff2a1a,
      emissive: 0xff2a1a,
      emissiveIntensity: 2.4,
      roughness: 0.35,
    });
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), this.ledMat);
    led.position.set(0.15, 0.33, 0.22);
    group.add(led);

    this.bombLight = new THREE.PointLight(0xff2a1a, 7, 9, 2);
    this.bombLight.position.set(0, 0.7, 0);
    group.add(this.bombLight);
    group.position.set(0, 0.06, 0);
    return group;
  }

  get holdsRespawn() {
    return this.enabled && this.status !== 'done';
  }

  start(difficulty = 'normal') {
    this.enabled = true;
    this.difficulty = difficulty;
    this.mode = this.game.matchDef;
    if (this.game.world.bombSiteGroup) this.game.world.bombSiteGroup.visible = true;
    this.round = 1;
    this.attackerWins = 0;
    this.defenderWins = 0;
    this.matchWin = false;
    this.matchResult = '';
    this.status = 'live';
    this.beginRound(true);
  }

  stop() {
    this.enabled = false;
    this.status = 'idle';
    this.planted = false;
    this.bombSite = null;
    if (this.game.world.bombSiteGroup) this.game.world.bombSiteGroup.visible = false;
    this.bombMesh.visible = false;
    this.hud.setBombBanner('');
    this.hud.setBombPrompt('');
    this.hud.setTimerTone('');
    if (this.game.bots) this.game.bots.respawnLock = false;
  }

  sites() {
    return this.game.world.bombSites || [];
  }

  siteAt(pos) {
    for (const site of this.sites()) {
      const d = Math.hypot(pos.x - site.x, pos.z - site.z);
      if (d <= site.radius) return site;
    }
    return null;
  }

  attackerSpawn() {
    const sites = this.sites();
    const pool = this.game.world.attackerSpawns.length
      ? this.game.world.attackerSpawns
      : this.game.world.spawns;
    if (!pool.length) return this.game.world.randomSpawn(null, 0);
    if (this.game.world.attackerSpawns.length) return pick(pool);
    let best = [];
    for (const s of pool) {
      let min = Infinity;
      for (const site of sites) min = Math.min(min, s.pos.distanceTo(site.pos));
      best.push({ s, d: min });
    }
    best.sort((a, b) => b.d - a.d);
    return pick(best.slice(0, 3)).s;
  }

  defenderSpawns() {
    const sites = this.sites();
    if (this.game.world.defenderSpawns.length) return this.game.world.defenderSpawns;
    return this.game.world.spawns
      .map((s) => {
        let min = Infinity;
        for (const site of sites) min = Math.min(min, s.pos.distanceTo(site.pos));
        return { s, d: min };
      })
      .sort((a, b) => a.d - b.d)
      .slice(0, 6)
      .map((e) => e.s);
  }

  beginRound(first = false) {
    const mode = this.mode;
    this.status = 'live';
    this.planted = false;
    this.bombSite = null;
    this.plantProgress = 0;
    this.defuseProgress = 0;
    this.roundTimer = mode.roundTime;
    this.bombTimer = mode.bombTime;
    this.roundEndTimer = 0;
    this.beepTimer = 0;
    this.bombMesh.visible = false;

    const spawn = this.attackerSpawn();
    this.player.hp = 100;
    this.player.spawn(spawn);
    this.game.weapons.refillAll();
    this.game.equipment.reset();

    this.game.bots.spawn(mode.bots, this.player, this.difficulty, this.defenderSpawns());
    this.game.bots.respawnLock = true;
    this.game.updateScoreboard();

    this.game.respawnTimer = 0;
    this.hud.showRespawn(false);
    this.hud.setHealth(100);
    this.hud.setBombBanner('');
    this.hud.setBombPrompt('');
    this.hud.setTimerTone('');
    this.hud.setMode(`ĐẶT BOM · HIỆP ${this.round} · ${mode.bots} BOT`);
    this.hud.setObjective(`ĐẶT BOM · BẠN ${this.attackerWins} – ${this.defenderWins} BOT`);
    this.hud.setTimer(this.roundTimer);
    this.hud.toast(
      first
        ? 'HIỆP 1 — Di chuyển tới điểm A/B (cột sáng), giữ E để đặt bom!'
        : `HIỆP ${this.round} — ${this.attackerWins}–${this.defenderWins}`,
      3000,
    );
  }

  plantBomb(site) {
    this.planted = true;
    this.status = 'planted';
    this.bombSite = site;
    this.plantProgress = 0;
    this.bombTimer = this.mode.bombTime;
    this.defuseProgress = 0;
    this.bombMesh.position.set(site.x, 0.06, site.z);
    this.bombMesh.visible = true;
    this.hud.setBombBanner(`BOM ĐÃ KÍCH HOẠT · ĐIỂM ${site.id}`, 'danger');
    this.hud.setBombPrompt('');
    this.hud.setTimerTone('danger');
    this.hud.setTimer(this.bombTimer);
    this.hud.toast('Bom đã kích hoạt! Giữ vị trí tới khi nổ hoặc hạ bot đang gỡ.', 2600);
    this.audio.bombBeep({ fast: false });
    this.beepTimer = 0.55;
    this.defuseProgress = 0;

    for (const bot of this.game.bots.bots) {
      bot.searchTimer = 0;
      bot.waypoint = new THREE.Vector3(site.x, 0.1, site.z);
      bot.wpTimer = 0;
      bot.wpBest = Infinity;
      bot.wpNoProgress = 0;
    }
    this.game.updateScoreboard();
  }

  botDefuse(bot, dt) {
    if (!this.planted) return;
    bot.defuseProgress = (bot.defuseProgress || 0) + dt;
  }

  onPlayerDeath() {
    if (!this.enabled) return;
    this.hud.showRespawn(false);
    if (this.status === 'live') {
      this.endRound('defenders', 'BẠN ĐÃ BỊ HẠ · BOT THẮNG HIỆP');
    } else if (this.status === 'planted') {
      this.hud.setBombBanner('BẠN ĐÃ BỊ HẠ · BOM ĐANG ĐẾM NGƯỢC', 'danger');
    }
  }

  onBotKilled(bot) {
    bot.defuseProgress = 0;
  }

  endRound(winner, message) {
    if (!this.enabled || this.status === 'roundEnd' || this.status === 'done') return;
    this.status = 'roundEnd';
    this.planted = false;
    if (winner === 'attackers') this.attackerWins += 1;
    else this.defenderWins += 1;

    this.bombMesh.visible = false;
    this.hud.showRespawn(false);
    this.hud.setBombPrompt('');
    this.hud.setObjective(`ĐẶT BOM · BẠN ${this.attackerWins} – ${this.defenderWins} BOT`);
    this.hud.setBombBanner(`${message} · ${this.attackerWins}–${this.defenderWins}`, winner === 'attackers' ? 'ok' : 'danger');
    this.hud.setTimerTone('');
    this.roundEndTimer = this.mode.intermission;
    this.hud.setTimer(this.roundEndTimer);
    this.audio.hitmarker(winner === 'attackers');
    this.game.bots.respawnLock = true;
  }

  explode() {
    const pos = this.bombMesh.position.clone();
    pos.y += 0.2;
    this.endRound('attackers', 'BOM PHÁ HỦY · BẠN THẮNG HIỆP');
    this.effects.explosion(pos);
    this.physics.applyExplosionImpulse(pos, 18, 22);
    this.audio.explosion({ distance: pos.distanceTo(this.player.camera.position) });
    const dist = pos.distanceTo(this.player.camera.position);
    if (dist < 24) {
      this.player.shake = Math.min(1.8, this.player.shake + 1.2);
      this.hud.damageFlash();
    }
    this.bombMesh.visible = false;
  }

  finishMatch() {
    this.status = 'done';
    this.matchWin = this.attackerWins > this.defenderWins;
    this.matchResult = `${this.matchWin ? 'BOM PHÁ HỦY' : 'BOT PHÒNG THỦ THẮNG'} · ${this.attackerWins}–${this.defenderWins}`;
    this.hud.setBombPrompt('');
    this.hud.setBombBanner('');
    this.hud.setTimerTone('');
    this.game.bots.respawnLock = false;
    this.game.endMatch('bomb');
  }

  update(dt, input) {
    if (!this.enabled || !this.mode) return;
    const player = this.player;

    if (this.status === 'live') {
      this.roundTimer = Math.max(0, this.roundTimer - dt);
      this.hud.setTimer(this.roundTimer);

      if (!player.alive) return;

      const site = this.siteAt(player.char.pos);
      if (site) {
        const canPlant =
          player.char.onGround &&
          player.char.speed < 1.1 &&
          !player.sprinting;
        if (canPlant && input.isDown('KeyE')) {
          this.plantProgress += dt;
          this.plantTickTimer -= dt;
          if (this.plantTickTimer <= 0) {
            this.plantTickTimer = 0.22;
            this.audio.bombDefuseTick();
          }
          this.hud.setBombPrompt(
            `GIỮ E ĐỂ ĐẶT BOM · ĐIỂM ${site.id} · ${Math.round((this.plantProgress / this.mode.plantTime) * 100)}%`,
            this.plantProgress / this.mode.plantTime,
          );
          if (this.plantProgress >= this.mode.plantTime) this.plantBomb(site);
        } else {
          this.plantProgress = Math.max(0, this.plantProgress - dt * 2.5);
          this.hud.setBombPrompt(
            this.plantProgress > 0
              ? `ĐANG ĐẶT BOM · ĐIỂM ${site.id}`
              : `GIỮ E ĐỂ ĐẶT BOM · ĐIỂM ${site.id}`,
            this.plantProgress > 0 ? this.plantProgress / this.mode.plantTime : null,
          );
        }
      } else {
        this.plantProgress = Math.max(0, this.plantProgress - dt * 3);
        this.hud.setBombPrompt('');
      }

      if (this.roundTimer <= 0) {
        this.endRound('defenders', 'HẾT THỜI GIAN · BOT THẮNG HIỆP');
      }
      return;
    }

    if (this.status === 'planted') {
      this.bombTimer = Math.max(0, this.bombTimer - dt);
      this.hud.setTimer(this.bombTimer);
      this.hud.setTimerTone('danger');

      const fast = this.bombTimer < 10;
      this.beepTimer -= dt;
      if (this.beepTimer <= 0) {
        this.beepTimer = fast ? 0.32 : Math.min(1.15, 0.45 + this.bombTimer * 0.018);
        this.audio.bombBeep({ fast });
      }

      const pulse = 0.7 + Math.abs(Math.sin(performance.now() / (fast ? 130 : 260))) * 1.9;
      this.ledMat.emissiveIntensity = pulse;
      this.bombLight.intensity = 3 + pulse * 3;

      let progress = 0;
      for (const bot of this.game.bots.bots) {
        if (!bot.fighter.alive) continue;
        progress = Math.max(progress, bot.defuseProgress || 0);
      }
      this.defuseProgress = progress;
      if (progress > 0) {
        this.defuseTickTimer -= dt;
        if (this.defuseTickTimer <= 0) {
          this.defuseTickTimer = 0.28;
          this.audio.bombDefuseTick();
        }
        this.hud.setBombPrompt(
          `BOT ĐANG GỠ BOM · ${Math.round((progress / this.mode.defuseTime) * 100)}%`,
          progress / this.mode.defuseTime,
        );
      } else {
        this.hud.setBombPrompt('');
      }

      if (progress >= this.mode.defuseTime) {
        this.endRound('defenders', 'BOT GỠ BOM THÀNH CÔNG');
      } else if (this.bombTimer <= 0) {
        this.explode();
      }
      return;
    }

    if (this.status === 'roundEnd') {
      this.roundEndTimer = Math.max(0, this.roundEndTimer - dt);
      this.hud.setTimer(this.roundEndTimer);
      if (this.roundEndTimer <= 0) {
        const maxRounds = this.mode.roundWins * 2 - 1;
        if (
          this.attackerWins >= this.mode.roundWins ||
          this.defenderWins >= this.mode.roundWins ||
          this.round >= maxRounds
        ) {
          this.finishMatch();
        } else {
          this.round += 1;
          this.beginRound();
        }
      }
    }
  }
}
