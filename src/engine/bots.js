import * as THREE from 'three';
import { Fighter } from './entities.js';
import { Character } from './character.js';
import { WEAPON_BY_ID } from './weapons.js';
import { lineOfSight, raycastAABB } from './collision.js';
import { clamp, damp, gaussian, pick, rand, randInt } from '../util.js';

const BOT_NAMES = [
  'Bóng Đêm', 'Sói Già', 'Tia Chớp', 'Hắc Kỵ', 'Mãnh Hổ', 'Bão Cát',
  'Vệ Binh', 'Xạ Thủ', 'Cobra', 'Rìa Lửa', 'Sương Mù', 'Phantom',
];

const BOT_WEAPONS = ['smg', 'rifle', 'shotgun', 'sniper', 'lmg', 'pistol'];

export const TEAM_COLORS = {
  ally: 0x2ee6a0,
  enemy: 0xff4433,
};

/**
 * Tham số AI theo độ khó.
 * - reaction: khoảng trễ phản ứng khi phát hiện mục tiêu (giây)
 * - sigma: sai số ngắm cơ bản (mét tại mặt phẳng mục tiêu) — càng nhỏ càng chính xác
 * - settle: tốc độ bám theo quỹ đạo sai số (lớn = bám nhanh, ít lảo đảo)
 * - turn: tốc độ xoay người về phía mục tiêu
 * - speedMul / strafeMul: hệ số di chuyển và đi ngang
 * - range: khoảng cách chiến đấu mong muốn [gần, xa]
 * - advance: mức độ áp sát khi ngoài khoảng
 * - sight: tầm nhìn
 * - burst / burstPause: nhịp điểm xạ
 * - dmgMul: hệ số sát thương đạn bot
 */
export const BOT_DIFFICULTIES = {
  easy: {
    label: 'Dễ',
    reaction: [0.8, 1.5],
    sigma: 0.9,
    settle: 0.9,
    turn: 5.5,
    speedMul: 0.86,
    strafeMul: 0.6,
    range: [11, 24],
    advance: 0.55,
    sight: 46,
    burst: [2, 4],
    burstPause: [1.1, 2.1],
    dmgMul: 0.5,
  },
  normal: {
    label: 'Thường',
    reaction: [0.45, 0.9],
    sigma: 0.55,
    settle: 1.6,
    turn: 7.5,
    speedMul: 1,
    strafeMul: 0.85,
    range: [9, 22],
    advance: 0.8,
    sight: 56,
    burst: [3, 6],
    burstPause: [0.7, 1.4],
    dmgMul: 0.62,
  },
  hard: {
    label: 'Khó',
    reaction: [0.22, 0.45],
    sigma: 0.38,
    settle: 2.6,
    turn: 10.5,
    speedMul: 1.1,
    strafeMul: 1.05,
    range: [7, 17],
    advance: 1,
    sight: 64,
    burst: [4, 8],
    burstPause: [0.45, 0.9],
    dmgMul: 0.72,
  },
};

export const BOT_DIFFICULTY_KEYS = Object.keys(BOT_DIFFICULTIES);

const _eye = new THREE.Vector3();
const _target = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _muzzle = new THREE.Vector3();
const _end = new THREE.Vector3();
const _pickEye = new THREE.Vector3();
const _pickTarget = new THREE.Vector3();

function shortAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export class BotManager {
  constructor({ scene, world, audio, effects, physics, game }) {
    this.scene = scene;
    this.world = world;
    this.audio = audio;
    this.effects = effects;
    this.physics = physics;
    this.game = game;
    this.bots = [];
    this.nameIndex = 0;
    this.difficulty = 'normal';
    this.ffa = false;
    this.teamMode = false;
    this.respawnLock = false;
  }

  spawn(count, player, difficulty = 'normal', spawns = null, team = null) {
    this.clear();
    this.difficulty = BOT_DIFFICULTIES[difficulty] ? difficulty : 'normal';
    this.ffa = Boolean(
      this.game.matchDef && ['ffa', 'gungame'].includes(this.game.matchDef.id),
    );
    this.teamMode = Boolean(this.game.matchDef?.teamMode);
    this.respawnLock = false;
    this.addSquad(count, player, spawns, team);
  }

  /** Thêm một nhóm bot cùng phe (team = 'ally' | 'enemy' | null). */
  addSquad(count, player, spawns = null, team = null) {
    const preset = BOT_DIFFICULTIES[this.difficulty];
    const usedSpawns = new Set();
    const pool = spawns && spawns.length ? spawns : null;
    const accent = team ? TEAM_COLORS[team] : null;

    for (let i = 0; i < count; i++) {
      const nextSpawn = () => (pool ? pick(pool) : this.world.randomSpawn(player.char.pos, 22));
      let spawn = nextSpawn();
      let guard = 0;
      while (
        (usedSpawns.has(spawn) || this.isSpawnCrowded(spawn) || this.isSpawnBlocked(spawn.pos.x, spawn.pos.z)) &&
        guard++ < 30
      ) {
        spawn = nextSpawn();
      }
      usedSpawns.add(spawn);

      const fighter = new Fighter(this.scene, {
        name: BOT_NAMES[(this.nameIndex + i) % BOT_NAMES.length],
        palette: i,
        accent,
      });
      fighter.respawn(spawn.pos.x, spawn.pos.y, spawn.pos.z, spawn.yaw);
      const weapon = WEAPON_BY_ID[pick(BOT_WEAPONS)];
      const bot = {
        fighter,
        weapon,
        team,
        diff: preset,
        diffKey: this.difficulty,
        char: new Character(this.world.colliders, { radius: 0.36, standHeight: 1.8, walkSpeed: 4.6, sprintSpeed: 6.4 }),
        deadTimer: 0,
        stunTimer: 0,

        // di chuyển / tuần tra
        waypoint: null,
        wpTimer: 0,
        wpBest: Infinity,
        wpNoProgress: 0,
        strafeDir: Math.random() < 0.5 ? -1 : 1,
        strafeTimer: rand(0.8, 2.2),
        avoidSign: Math.random() < 0.5 ? -1 : 1,
        dodgeTimer: 0,
        dodgeDir: 1,
        jumpWish: false,
        stuckTimer: 0,
        lastPos: spawn.pos.clone(),

        // chiến đấu / ngắm
        fireTimer: rand(0.7, 1.6),
        burstLeft: randInt(preset.burst[0], preset.burst[1]),
        burstShots: 0,
        reactTimer: rand(0.4, 1.0),
        seenTime: 0,
        wasSeen: false,
        seen: false,
        lastSeenPos: spawn.pos.clone(),
        searchTimer: 0,
        targetKind: team === 'ally' ? 'bot' : 'player',
        targetBot: null,
        targetTimer: 0,
        coverPoint: null,
        coverTimer: 0,
        aimErrX: rand(-0.5, 0.5),
        aimErrY: rand(-0.4, 0.4),
        aimErrTX: 0,
        aimErrTY: 0,
        aimWanderTimer: 0,
        skillF: rand(0.92, 1.08),

        reloadTimer: 0,
        mag: weapon.magSize,
        kills: 0,
        deaths: 0,
        shots: 0,
        hits: 0,
        defuseProgress: 0,
        defusing: false,
      };
      bot.char.teleport(spawn.pos.x, spawn.pos.y, spawn.pos.z);
      bot.char.yaw = spawn.yaw;
      bot.waypoint = this.pickWaypoint(bot, 8);
      this.bots.push(bot);
    }
    this.nameIndex += count;
  }

  isSpawnCrowded(spawn) {
    for (const b of this.bots) {
      if (b.fighter.alive && b.fighter.pos.distanceTo(spawn.pos) < 3.2) return true;
    }
    return false;
  }

  isSpawnBlocked(x, z) {
    const r = 0.42;
    const minY = 0.05;
    const maxY = minY + 1.8;
    for (const c of this.world.colliders) {
      if (
        x - r < c.max.x && x + r > c.min.x &&
        minY < c.max.y && maxY > c.min.y &&
        z - r < c.max.z && z + r > c.min.z
      ) return true;
    }
    return false;
  }

  pickSpawn(player) {
    let fallback = null;
    for (let i = 0; i < 16; i++) {
      const spawn = this.world.randomSpawn(player.char.pos, 20);
      fallback = spawn;
      let clear = player.char.pos.distanceTo(spawn.pos) > 6 &&
        !this.isSpawnBlocked(spawn.pos.x, spawn.pos.z);
      if (clear) {
        for (const b of this.bots) {
          if (b.fighter.alive && b.fighter.pos.distanceTo(spawn.pos) < 3.2) {
            clear = false;
            break;
          }
        }
      }
      if (clear) return spawn;
    }
    return fallback || this.world.randomSpawn(player.char.pos, 20);
  }

  pickWaypoint(bot, minDist = 8) {
    let chosen = null;
    let bestScore = -Infinity;
    for (let i = 0; i < 7; i++) {
      const p = pick(this.world.patrol);
      const d = Math.hypot(p.x - bot.char.pos.x, p.z - bot.char.pos.z);
      if (d < minDist) continue;
      const score = d + rand(0, 6);
      if (score > bestScore) {
        bestScore = score;
        chosen = p;
      }
    }
    if (!chosen) chosen = pick(this.world.patrol);
    const out = chosen.clone();
    const jx = rand(-1.4, 1.4);
    const jz = rand(-1.4, 1.4);
    if (!bot.char.overlapsAt(out.x + jx, 0.15, out.z + jz)) {
      out.x += jx;
      out.z += jz;
    }
    return out;
  }

  pickTeamSpawn(bot, player) {
    if (!this.teamMode) return this.pickSpawn(player);
    if (bot.team === 'ally') {
      let best = null;
      let bestD = Infinity;
      for (const s of this.world.spawns) {
        const d = s.pos.distanceTo(player.char.pos);
        if (d < 3 || d >= bestD) continue;
        if (this.isSpawnBlocked(s.pos.x, s.pos.z)) continue;
        bestD = d;
        best = s;
      }
      if (best) return best;
    }
    return this.pickSpawn(player);
  }

  respawnBot(bot, player) {
    const spawn = this.pickTeamSpawn(bot, player);
    const f = bot.fighter;
    f.respawn(spawn.pos.x, spawn.pos.y, spawn.pos.z, spawn.yaw);
    bot.char.teleport(spawn.pos.x, spawn.pos.y, spawn.pos.z);
    bot.char.yaw = spawn.yaw;

    bot.waypoint = this.pickWaypoint(bot, 8);
    bot.wpTimer = 0;
    bot.wpBest = Infinity;
    bot.wpNoProgress = 0;
    bot.strafeDir = Math.random() < 0.5 ? -1 : 1;
    bot.strafeTimer = rand(0.8, 2.0);
    bot.dodgeTimer = 0;
    bot.jumpWish = false;
    bot.stuckTimer = 0;
    bot.lastPos.copy(spawn.pos);
    bot.stunTimer = 0;

    bot.fireTimer = rand(0.6, 1.6);
    bot.burstLeft = randInt(bot.diff.burst[0], bot.diff.burst[1]);
    bot.burstShots = 0;
    bot.reactTimer = rand(bot.diff.reaction[0], bot.diff.reaction[1]);
    bot.seenTime = 0;
    bot.wasSeen = false;
    bot.seen = false;
    bot.lastSeenPos.copy(spawn.pos);
    bot.searchTimer = 0;
    bot.targetKind = this.teamMode && bot.team === 'ally' ? 'bot' : 'player';
    bot.targetBot = null;
    bot.targetTimer = 0;
    bot.coverPoint = null;
    bot.coverTimer = 0;
    bot.aimErrX = rand(-0.5, 0.5);
    bot.aimErrY = rand(-0.4, 0.4);
    bot.aimErrTX = 0;
    bot.aimErrTY = 0;
    bot.aimWanderTimer = 0;

    bot.mag = bot.weapon.magSize;
    bot.reloadTimer = 0;
    bot.defuseProgress = 0;
    bot.defusing = false;
  }

  find(fighter) {
    return this.bots.find((b) => b.fighter === fighter) || null;
  }

  update(dt, player) {
    for (const bot of this.bots) {
      const f = bot.fighter;
      if (!f.alive) {
        if (this.respawnLock) continue;
        bot.deadTimer -= dt;
        if (bot.deadTimer <= 0) this.respawnBot(bot, player);
        continue;
      }
      this.updateBot(dt, bot, player);
    }
  }

  targetOf(bot, player) {
    if (bot.targetKind === 'bot') {
      const b = bot.targetBot;
      if (!b || !b.fighter.alive || this.isTeammate(bot, b)) return null;
      return b;
    }
    if (this.teamMode && bot.team === 'ally') return null;
    return player.alive ? player : null;
  }

  isTeammate(a, b) {
    return this.teamMode && !!a.team && a.team === b.team;
  }

  /** Chọn kẻ địch gần nhất trong tầm nhìn (FFA: người chơi + bot khác; TDM: khác phe). */
  selectTarget(bot, player) {
    const f = bot.fighter;
    _pickEye.set(f.pos.x, f.pos.y + 1.55, f.pos.z);
    let bestKind = null;
    let bestRef = null;
    let bestScore = Infinity;

    const consider = (kind, ref, x, y, z) => {
      const d = Math.hypot(x - f.pos.x, z - f.pos.z);
      if (d > bot.diff.sight || d < 0.4) return;
      _pickTarget.set(x, y, z);
      if (!lineOfSight(_pickEye, _pickTarget, this.world.colliders)) return;
      const isCurrent =
        (kind === 'player' && bot.targetKind === 'player') ||
        (kind === 'bot' && bot.targetBot === ref);
      const score = d - (isCurrent ? 4 : 0);
      if (score < bestScore) {
        bestScore = score;
        bestKind = kind;
        bestRef = ref;
      }
    };

    const playerIsEnemy = !(this.teamMode && bot.team === 'ally');
    if (player.alive && playerIsEnemy) {
      const crouched = player.char.height < 1.5;
      consider('player', player, player.char.pos.x, player.char.pos.y + (crouched ? 1.0 : 1.5), player.char.pos.z);
    }
    if (this.ffa || this.teamMode) {
      for (const other of this.bots) {
        if (other === bot || !other.fighter.alive || this.isTeammate(bot, other)) continue;
        consider('bot', other, other.fighter.pos.x, other.fighter.pos.y + 1.5, other.fighter.pos.z);
      }
    }
    if (bestKind) {
      bot.targetKind = bestKind;
      bot.targetBot = bestKind === 'bot' ? bestRef : null;
    }
  }

  /** Tìm điểm nấp phía sau vật cản cao gần nhất, khuất tầm nhìn đối phương. */
  findCover(bot, threat) {
    const f = bot.fighter;
    const half = (this.world.meta?.half ?? 46) - 1.5;
    let best = null;
    let bestDist = Infinity;
    for (const c of this.world.colliders) {
      if (c.max.y < f.pos.y + 1.35 || c.max.y - c.min.y < 0.9) continue;
      const cx = (c.min.x + c.max.x) / 2;
      const cz = (c.min.z + c.max.z) / 2;
      const bd = Math.hypot(cx - f.pos.x, cz - f.pos.z);
      if (bd > 15) continue;
      const pts = [
        [c.min.x - 0.8, cz],
        [c.max.x + 0.8, cz],
        [cx, c.min.z - 0.8],
        [cx, c.max.z - 0.8],
      ];
      for (const [px, pz] of pts) {
        if (Math.abs(px) > half || Math.abs(pz) > half) continue;
        if (bot.char.overlapsAt(px, f.pos.y + 0.15, pz)) continue;
        _pickEye.set(px, f.pos.y + 1.5, pz);
        if (lineOfSight(threat, _pickEye, this.world.colliders)) continue;
        const d = Math.hypot(px - f.pos.x, pz - f.pos.z);
        if (d < bestDist) {
          bestDist = d;
          best = { x: px, z: pz };
        }
      }
    }
    return best;
  }

  updateBot(dt, bot, player) {
    const f = bot.fighter;
    const weapon = bot.weapon;
    const preset = bot.diff;
    const bomb = this.game.bomb;
    bot.defusing = false;

    // Bị lựu đạn choáng: loạng choạng, không ngắm bắn
    if (bot.stunTimer > 0) {
      bot.stunTimer -= dt;
      bot.fireTimer = Math.max(bot.fireTimer, 0.3);
      bot.reactTimer = Math.max(bot.reactTimer, 0.2);
      bot.char.yaw += rand(-1.6, 1.6) * dt;
      bot.char.update(dt, rand(-0.5, 0.5), rand(-0.5, 0.5), { sprint: false, crouch: false, jump: false });
      f.pos.copy(bot.char.pos);
      f.moveSpeed = bot.char.speed;
      f.yaw = bot.char.yaw;
      return;
    }

    bot.targetTimer -= dt;
    let target = this.targetOf(bot, player);
    if (!target || bot.targetTimer <= 0) {
      this.selectTarget(bot, player);
      bot.targetTimer = rand(0.18, 0.36);
      target = this.targetOf(bot, player);
    }

    _eye.set(f.pos.x, f.pos.y + 1.55, f.pos.z);
    let dist = Infinity;
    let canSee = false;
    const victimBot = target && target !== player ? target : null;
    if (target) {
      if (victimBot) {
        _target.set(victimBot.fighter.pos.x, victimBot.fighter.pos.y + 1.5, victimBot.fighter.pos.z);
      } else {
        const crouched = player.char.height < 1.5;
        _target.set(player.char.pos.x, player.char.pos.y + (crouched ? 1.0 : 1.5), player.char.pos.z);
      }
      dist = _eye.distanceTo(_target);
      canSee = dist < preset.sight && lineOfSight(_eye, _target, this.world.colliders);
    } else {
      _target.set(f.pos.x, f.pos.y + 1.5, f.pos.z);
    }

    if (bot.reloadTimer > 0) {
      bot.reloadTimer -= dt;
      if (bot.reloadTimer <= 0) bot.mag = weapon.magSize;
    }

    if (canSee && !bot.wasSeen) {
      bot.reactTimer = rand(preset.reaction[0], preset.reaction[1]) / bot.skillF;
      bot.seenTime = 0;
      bot.fireTimer = Math.max(bot.fireTimer, 0.15);
    }
    if (canSee) {
      bot.lastSeenPos.copy(_target);
      bot.searchTimer = 3.4;
      bot.seenTime += dt;
    }
    bot.wasSeen = canSee;
    bot.seen = canSee;

    let wishX = 0;
    let wishZ = 0;
    let sprint = false;

    if (canSee) {
      if (bot.reactTimer > 0) bot.reactTimer -= dt;

      // Sai số ngắm thay đổi mượt theo thời gian nhìn thấy mục tiêu
      bot.aimWanderTimer -= dt;
      if (bot.aimWanderTimer <= 0) {
        bot.aimWanderTimer = rand(0.45, 1.0);
        bot.aimErrTX = rand(-1, 1);
        bot.aimErrTY = rand(-0.8, 0.8);
      }
      bot.aimErrX = damp(bot.aimErrX, bot.aimErrTX, preset.settle, dt);
      bot.aimErrY = damp(bot.aimErrY, bot.aimErrTY, preset.settle, dt);

      // Đi ngang liên tục, tiến/lùi theo khoảng cách mong muốn
      bot.strafeTimer -= dt;
      if (bot.strafeTimer <= 0) {
        bot.strafeDir *= -1;
        bot.strafeTimer = rand(0.75, 2.0);
      }
      const dx = _target.x - f.pos.x;
      const dz = _target.z - f.pos.z;
      const len = Math.hypot(dx, dz) || 1;
      const fx = dx / len;
      const fz = dz / len;
      let moveF = 0;
      if (dist > preset.range[1]) moveF = preset.advance;
      else if (dist < preset.range[0]) moveF = -0.85;
      wishX = fx * moveF - fz * bot.strafeDir * preset.strafeMul;
      wishZ = fz * moveF + fx * bot.strafeDir * preset.strafeMul;
      sprint = dist > preset.range[1] + 9;

      // Bắn theo nhịp điểm xạ
      bot.fireTimer -= dt;
      if (bot.reloadTimer <= 0 && bot.reactTimer <= 0 && bot.fireTimer <= 0 && dist < preset.sight) {
        if (bot.mag <= 0) {
          bot.reloadTimer = weapon.reloadTime * rand(0.9, 1.2);
        } else {
          this.botShoot(bot, player, dist);
        }
      }
    } else {
      bot.aimErrX = damp(bot.aimErrX, 0, 1.5, dt);
      bot.aimErrY = damp(bot.aimErrY, 0, 1.5, dt);
      bot.reactTimer = Math.max(bot.reactTimer, 0.1);

      // Mất dấu: tiến tới vị trí cuối cùng thấy người chơi
      if (bot.searchTimer > 0) {
        bot.searchTimer -= dt;
        const dx = bot.lastSeenPos.x - f.pos.x;
        const dz = bot.lastSeenPos.z - f.pos.z;
        const d = Math.hypot(dx, dz);
        if (d < 1.7) {
          bot.searchTimer = 0;
        } else {
          wishX = dx / d;
          wishZ = dz / d;
          sprint = d > 7;
        }
      }

      // Tuần tra liên tục
      if (wishX === 0 && wishZ === 0) {
        bot.wpTimer += dt;
        const dx = bot.waypoint.x - f.pos.x;
        const dz = bot.waypoint.z - f.pos.z;
        const d = Math.hypot(dx, dz);
        if (d < bot.wpBest - 0.35) {
          bot.wpBest = d;
          bot.wpNoProgress = 0;
        } else {
          bot.wpNoProgress += dt;
        }
        if (d < 2.2 || bot.wpTimer > 18 || bot.wpNoProgress > 3.0) {
          // Đến nơi hoặc không thể tới: đổi điểm đến
          bot.waypoint = this.pickWaypoint(bot, 9);
          bot.wpTimer = 0;
          bot.wpBest = Infinity;
          bot.wpNoProgress = 0;
        } else {
          wishX = dx / d;
          wishZ = dz / d;
          sprint = d > 7;
        }
      }
    }

    // Bom đã đặt: bỏ tuần tra, lao tới gỡ khi không thấy người chơi
    if (bomb?.planted && bomb.bombSite && bomb.enabled && !canSee) {
      const bx = bomb.bombSite.x - f.pos.x;
      const bz = bomb.bombSite.z - f.pos.z;
      const bd = Math.hypot(bx, bz);
      if (bd <= 2.1) {
        bot.defusing = true;
        bomb.botDefuse(bot, dt);
        wishX = 0;
        wishZ = 0;
        sprint = false;
      } else if (bd > 0.01) {
        wishX = bx / bd;
        wishZ = bz / bd;
        sprint = bd > 8;
      }
    }

    // Chiến thuật: lùi về chỗ nấp khi máu thấp hoặc đang nạp đạn
    bot.coverTimer -= dt;
    if (canSee && (f.hp < 46 || bot.reloadTimer > 0.4)) {
      if (!bot.coverPoint || bot.coverTimer <= 0) {
        bot.coverPoint = this.findCover(bot, _target);
        bot.coverTimer = rand(1.0, 1.8);
      }
    } else if (!canSee || f.hp >= 70) {
      bot.coverPoint = null;
    }
    if (bot.coverPoint) {
      const dx = bot.coverPoint.x - f.pos.x;
      const dz = bot.coverPoint.z - f.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.9) {
        wishX = dx / d;
        wishZ = dz / d;
        sprint = d > 3.5;
      } else {
        wishX = 0;
        wishZ = 0;
        sprint = false;
        f.hp = Math.min(f.maxHp, f.hp + 7 * dt);
      }
    }

    // Né vật cản: dò tia phía trước, trượt dọc tường
    if (wishX !== 0 || wishZ !== 0) {
      const steered = this.steer(bot, wishX, wishZ);
      wishX = steered[0];
      wishZ = steered[1];
    }

    // Bước né tạm thời sau khi bị kẹt
    if (bot.dodgeTimer > 0) {
      bot.dodgeTimer -= dt;
      const fx = -Math.sin(bot.char.yaw);
      const fz = -Math.cos(bot.char.yaw);
      wishX += -fz * bot.dodgeDir * 0.9;
      wishZ += fx * bot.dodgeDir * 0.9;
    }

    // Tách nhau để không chồng lên nhau hoặc đè lên người chơi
    for (const other of this.bots) {
      if (other === bot || !other.fighter.alive) continue;
      const ox = f.pos.x - other.fighter.pos.x;
      const oz = f.pos.z - other.fighter.pos.z;
      const od = Math.hypot(ox, oz);
      if (od > 0.001 && od < 1.2) {
        wishX += (ox / od) * (1.2 - od) * 1.6;
        wishZ += (oz / od) * (1.2 - od) * 1.6;
      }
    }
    if (player.alive) {
      const px = f.pos.x - player.char.pos.x;
      const pz = f.pos.z - player.char.pos.z;
      const pd = Math.hypot(px, pz);
      if (pd > 0.01 && pd < 1.25) {
        wishX += (px / pd) * (1.25 - pd) * 1.2;
        wishZ += (pz / pd) * (1.25 - pd) * 1.2;
      }
    }

    const speedMul = preset.speedMul * (canSee ? 0.98 : 1);
    bot.char.update(dt, wishX, wishZ, { sprint, crouch: false, jump: bot.jumpWish, speedMul });
    bot.jumpWish = false;

    // Lưới an toàn: rơi khỏi thế giới hoặc lọt ra ngoài tường thì hồi sinh lại
    const half = (this.world.meta?.half ?? 46) - 0.8;
    if (bot.char.pos.y < -3 || Math.abs(bot.char.pos.x) > half || Math.abs(bot.char.pos.z) > half) {
      if (this.respawnLock) {
        f.die();
        bot.deadTimer = 999;
        return;
      }
      this.respawnBot(bot, player);
      return;
    }

    // Hướng mặt: nhìn mục tiêu khi giao chiến, hướng di chuyển khi tuần tra
    let faceYaw = bot.char.yaw;
    if (canSee) {
      faceYaw = Math.atan2(-(_target.x - f.pos.x), -(_target.z - f.pos.z));
    } else if (bomb?.planted && bot.defusing && bomb.bombSite) {
      faceYaw = Math.atan2(-(bomb.bombSite.x - f.pos.x), -(bomb.bombSite.z - f.pos.z));
    } else if (Math.hypot(wishX, wishZ) > 0.12) {
      faceYaw = Math.atan2(-wishX, -wishZ);
    }
    const turn = canSee ? preset.turn : 7;
    bot.char.yaw += shortAngle(faceYaw - bot.char.yaw) * clamp(dt * turn, 0, 1);

    // Phát hiện kẹt và phục hồi
    const moved = bot.char.pos.distanceTo(bot.lastPos);
    if (moved < Math.max(0.004, 0.35 * dt)) {
      bot.stuckTimer += dt;
      if (bot.stuckTimer > 0.9) {
        bot.stuckTimer = 0;
        bot.avoidSign *= -1;
        bot.dodgeDir = Math.random() < 0.5 ? -1 : 1;
        bot.dodgeTimer = 0.5;
        bot.jumpWish = bot.char.onGround;
        bot.waypoint = this.pickWaypoint(bot, 10);
        if (canSee) bot.strafeDir = bot.dodgeDir;
        bot.lastPos.copy(bot.char.pos);
      }
    } else {
      bot.stuckTimer = 0;
      bot.lastPos.copy(bot.char.pos);
    }

    f.pos.copy(bot.char.pos);
    f.moveSpeed = bot.char.speed;
    f.yaw = bot.char.yaw;
  }

  /** Dò vật cản phía trước và bẻ hướng trượt dọc tường. */
  steer(bot, wishX, wishZ) {
    const len = Math.hypot(wishX, wishZ);
    if (len < 0.04) return [wishX, wishZ];
    _dir.set(wishX / len, 0, wishZ / len);
    _eye.set(bot.char.pos.x, bot.char.pos.y + 0.85, bot.char.pos.z);
    const hit = raycastAABB(_eye, _dir, 1.75, this.world.colliders);
    if (!hit) return [wishX, wishZ];

    let nx = hit.normal.x;
    let nz = hit.normal.z;
    if (Math.hypot(nx, nz) < 0.1) {
      nx = -_dir.z * bot.avoidSign;
      nz = _dir.x * bot.avoidSign;
    }
    let tx = -nz * bot.avoidSign;
    let tz = nx * bot.avoidSign;
    if (tx * wishX + tz * wishZ < 0) {
      tx = -tx;
      tz = -tz;
    }
    const outLen = Math.max(0.55, Math.min(1, len));
    return [wishX * 0.3 + tx * outLen + nx * 0.45, wishZ * 0.3 + tz * outLen + nz * 0.45];
  }

  botShoot(bot, player, dist) {
    const f = bot.fighter;
    const weapon = bot.weapon;
    const preset = bot.diff;

    bot.mag -= 1;
    bot.shots += 1;
    bot.burstLeft -= 1;
    bot.burstShots += 1;
    if (bot.burstLeft <= 0) {
      bot.burstLeft = randInt(preset.burst[0], preset.burst[1]);
      bot.burstShots = 0;
      bot.fireTimer = rand(preset.burstPause[0], preset.burstPause[1]);
    } else {
      bot.fireTimer = (60 / weapon.rpm) * rand(0.95, 1.15);
    }

    const victimBot =
      bot.targetKind === 'bot' && bot.targetBot && bot.targetBot.fighter.alive ? bot.targetBot : null;
    const vf = victimBot ? victimBot.fighter : null;
    const vx = vf ? vf.pos.x : player.char.pos.x;
    const vz = vf ? vf.pos.z : player.char.pos.z;

    const fwdX = -Math.sin(f.yaw);
    const fwdZ = -Math.cos(f.yaw);
    _muzzle.set(f.pos.x + fwdX * 0.65, f.pos.y + 1.35, f.pos.z + fwdZ * 0.65);

    this.effects.muzzleFlash(_muzzle, weapon.tracer);

    const dx = vx - f.pos.x;
    const dz = vz - f.pos.z;
    const len = Math.hypot(dx, dz) || 1;
    const ldx = vx - player.char.pos.x;
    const ldz = vz - player.char.pos.z;
    const llen = Math.hypot(ldx, ldz) || 1;
    const pan = clamp((ldx / llen) * Math.cos(player.yaw) - (ldz / llen) * Math.sin(player.yaw), -1, 1);
    this.audio.shot(weapon, { pan, distance: dist, self: false });

    // Sai số ngắm nhìn thấy được: phụ thuộc khoảng cách, di chuyển và nhịp điểm xạ
    const distF = clamp(0.8 + dist * 0.02, 0.8, 2.3);
    const victimMove = vf ? Math.min(vf.moveSpeed || 0, 9) : player.char.speed;
    const victimSprint = vf ? false : player.sprinting;
    const playerMoveF = 1 + clamp(victimMove, 0, 9) * 0.05 + (victimSprint ? 0.12 : 0);
    const botMoveF = 1 + clamp(bot.char.speed, 0, 8) * 0.03;
    const burstF = 1 + Math.min(0.45, bot.burstShots * 0.045);
    const settleF = bot.seenTime < 0.9 ? 1.2 : 1;
    const sigma = preset.sigma * distF * playerMoveF * botMoveF * burstF * settleF * bot.skillF;

    const errX = (bot.aimErrX * 0.6 + gaussian() * 0.55) * sigma;
    const errY = (bot.aimErrY * 0.6 + gaussian() * 0.45) * sigma;

    const crouched = !vf && player.char.height < 1.5;
    const chestY = vf ? vf.pos.y + 1.25 : player.char.pos.y + (crouched ? 0.95 : 1.25);
    const rx = -dz / len;
    const rz = dx / len;
    _end.set(vx + rx * errX, chestY + errY, vz + rz * errX);
    this.effects.tracer(_muzzle, _end, weapon.tracer);

    const hitRadius = 0.5;
    const victimAlive = vf ? vf.alive : player.alive;
    if (victimAlive && Math.hypot(errX, errY) < hitRadius) {
      bot.hits += 1;
      const dmg = weapon.damage * preset.dmgMul * rand(0.85, 1.12) * (0.75 + 0.25 * bot.skillF);
      if (vf) {
        const died = vf.takeHit(dmg);
        if (died) this.game.onBotKilledByBot(bot, victimBot, weapon);
      } else {
        const died = player.takeDamage(dmg, f.name);
        this.game.onLocalDamage(dmg, f.name);
        if (died) {
          bot.kills += 1;
          this.game.onLocalDeath(f.name, weapon);
        }
      }
    }
  }

  clear() {
    for (const bot of this.bots) bot.fighter.dispose();
    this.bots = [];
  }
}
