import { BOT_DIFFICULTIES, BOT_DIFFICULTY_KEYS } from './bots.js';

/**
 * Chế độ Sinh tồn: 6 đợt bot đông và mạnh dần.
 * - Người chơi có 3 mạng; hết mạng là thua.
 * - Hạ sạch bot mỗi đợt để nghỉ 5 giây rồi sang đợt tiếp.
 * - Sống sót hết đợt 6 là thắng.
 */
export class SurvivalSystem {
  constructor({ game, player, hud, audio }) {
    this.game = game;
    this.player = player;
    this.hud = hud;
    this.audio = audio;

    this.enabled = false;
    this.status = 'idle';
    this.mode = null;
    this.baseDifficulty = 'normal';
    this.wave = 0;
    this.lives = 0;
    this.waveTimer = 0;
    this.bannerTimer = 0;
    this.matchWin = false;
    this.matchResult = '';
  }

  get holdsRespawn() {
    return false;
  }

  start(difficulty = 'normal') {
    this.enabled = true;
    this.mode = this.game.matchDef;
    this.baseDifficulty = BOT_DIFFICULTIES[difficulty] ? difficulty : 'normal';
    this.wave = 0;
    this.lives = this.mode.lives || 3;
    this.matchWin = false;
    this.matchResult = '';
    this.status = 'live';
    this.beginWave();
  }

  stop() {
    const wasEnabled = this.enabled;
    this.enabled = false;
    this.status = 'idle';
    this.hud.setBombBanner('');
    if (wasEnabled && this.game.bots) this.game.bots.respawnLock = false;
  }

  waveDifficulty() {
    const baseIdx = Math.max(0, BOT_DIFFICULTY_KEYS.indexOf(this.baseDifficulty));
    const idx = Math.min(BOT_DIFFICULTY_KEYS.length - 1, baseIdx + Math.floor((this.wave - 1) / 2));
    return BOT_DIFFICULTY_KEYS[idx];
  }

  beginWave() {
    this.wave += 1;
    this.status = 'live';
    const diffKey = this.waveDifficulty();
    const count = Math.min(9, (this.mode.bots || 3) + this.wave - 1);
    this.player.hp = 100;
    this.hud.setHealth(100);
    this.game.weapons.refillAll();
    this.game.equipment.reset();
    this.game.bots.spawn(count, this.player, diffKey);
    this.game.bots.respawnLock = true;

    const diff = BOT_DIFFICULTIES[diffKey];
    this.hud.setMode(`SINH TỒN · ĐỢT ${this.wave}/${this.mode.waves} · ${diff.label.toUpperCase()}`);
    this.hud.setObjective(`SINH TỒN · ĐỢT ${this.wave}/${this.mode.waves} · MẠNG ${this.lives}`);
    this.hud.setBombBanner(`ĐỢT ${this.wave} · ${count} BOT`);
    this.bannerTimer = 2.2;
    this.hud.toast(
      this.wave === 1
        ? 'SINH TỒN — hạ sạch từng đợt bot. Bạn có 3 mạng!'
        : `ĐỢT ${this.wave}/${this.mode.waves} — ${count} bot (${diff.label}). Cố lên!`,
      2400,
    );
    this.audio.matchStart();
  }

  onPlayerDeath() {
    if (!this.enabled || this.status === 'done') return;
    this.lives = Math.max(0, this.lives - 1);
    if (this.lives <= 0) {
      this.finish(false);
      return;
    }
    this.hud.setObjective(`SINH TỒN · ĐỢT ${this.wave}/${this.mode.waves} · MẠNG ${this.lives}`);
    this.hud.toast(`Bạn còn ${this.lives} mạng!`, 1800);
  }

  waveCleared() {
    this.status = 'intermission';
    this.waveTimer = this.mode.intermission || 5;
    this.player.hp = 100;
    this.hud.setHealth(100);
    this.hud.setBombBanner(`ĐỢT ${this.wave}/${this.mode.waves} HOÀN THÀNH`, 'ok');
    this.audio.hitmarker(true);
    if (this.wave >= this.mode.waves) {
      this.waveTimer = 2.5;
    } else {
      this.hud.toast(`Đợt ${this.wave} hoàn thành! Chuẩn bị đợt ${this.wave + 1}…`, 2200);
    }
  }

  finish(win) {
    this.status = 'done';
    this.matchWin = win;
    this.matchResult = win
      ? `SỐNG SÓT ${this.mode.waves}/${this.mode.waves} ĐỢT`
      : `GỤC NGÃ TẠI ĐỢT ${this.wave}/${this.mode.waves}`;
    this.hud.setBombBanner('');
    this.game.endMatch(win ? 'survival' : 'lives');
  }

  update(dt) {
    if (!this.enabled) return;

    if (this.status === 'live') {
      if (this.bannerTimer > 0) {
        this.bannerTimer -= dt;
        if (this.bannerTimer <= 0) this.hud.setBombBanner('');
      }
      const bots = this.game.bots.bots;
      if (bots.length && bots.every((b) => !b.fighter.alive)) this.waveCleared();
      return;
    }

    if (this.status === 'intermission') {
      this.waveTimer = Math.max(0, this.waveTimer - dt);
      if (this.waveTimer <= 0) {
        if (this.wave >= this.mode.waves) this.finish(true);
        else this.beginWave();
      }
    }
  }

  renderTimer() {
    if (!this.enabled) return;
    if (this.status === 'intermission') this.hud.setTimer(this.waveTimer);
    else this.hud.setTimer(this.game.matchTime);
  }
}
