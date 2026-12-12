import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { World, MAPS } from './world.js';
import { MAP_IDS } from './maps.js';
import { Effects } from './effects.js';
import { Physics } from './physics.js';
import { Player } from './player.js';
import { WeaponSystem } from './weaponSystem.js';
import { EquipmentSystem } from './equipment.js';
import { BombSystem } from './bomb.js';
import { SurvivalSystem } from './survival.js';
import { BotManager, BOT_DIFFICULTIES } from './bots.js';
import { HUD } from './hud.js';
import { Input } from './input.js';
import { Fighter } from './entities.js';
import { WEAPONS, WEAPON_BY_ID } from './weapons.js';
import { getMode } from './modes.js';
import { NetworkClient } from '../net/network.js';
import { dataService } from '../supabase.js';
import { clamp, rand, sanitizeName } from '../util.js';

const RESPAWN_TIME = 3;

const QUALITY = {
  low: { ratio: 1, shadow: 1024, post: false, exposure: 1.02, bloom: 0, vignette: 0.22 },
  medium: { ratio: 1.25, shadow: 2048, post: true, exposure: 1.02, bloom: 0.26, vignette: 0.26 },
  high: { ratio: 1.6, shadow: 2048, post: true, exposure: 1.05, bloom: 0.38, vignette: 0.3 },
  ultra: { ratio: 2, shadow: 4096, post: true, exposure: 1.06, bloom: 0.5, vignette: 0.34 },
};

const GRADE_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    vignette: { value: 0.3 },
    saturation: { value: 1.07 },
    contrast: { value: 1.025 },
    lift: { value: new THREE.Vector3(0.004, 0.005, 0.009) },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float vignette;
    uniform float saturation;
    uniform float contrast;
    uniform vec3 lift;
    varying vec2 vUv;
    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 c = tex.rgb;
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, saturation);
      c = (c - 0.18) * contrast + 0.18;
      c += lift;
      float d = distance(vUv, vec2(0.5));
      float v = smoothstep(0.36, 0.92, d);
      c *= 1.0 - vignette * v;
      gl_FragColor = vec4(c, tex.a);
    }`,
};

export class Game {
  constructor({ canvas, hudContainer, audio, settings, callbacks = {} }) {
    this.canvas = canvas;
    this.audio = audio;
    this.settings = settings;
    this.callbacks = callbacks;
    this.mode = 'menu';
    this.active = false;
    this.paused = false;
    this.suppressPause = false;
    this.matchTime = 0;
    this.menuTime = 0;
    this.respawnTimer = 0;
    this.network = null;
    this.selfId = null;
    this.roomCode = null;
    this.remoteFighters = new Map();
    this.netPlayers = [];
    this.stateAccum = 0;
    this.scoreboardTimer = 0;
    this.statsSaved = false;
    this.mapId = null;
    this.matchDef = null;
    this.matchOver = false;
    this.gunGameTier = 0;
    this.lastMatchStats = null;

    this.initRenderer(canvas);
    this.hud = new HUD(hudContainer);
    this.initScene();
    this.setupComposer();
    this.input = new Input();
    this.input.enabled = true;
    this.input.onLockChange = (locked) => {
      if (!locked && this.active && !this.paused && !this.suppressPause) this.pause();
    };

    this.bindCanvas();

    window.addEventListener('resize', () => this.resize());
    this.resize();
    this.setQuality(this.settings.graphics || 'high');

    this.clock = new THREE.Clock();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  initRenderer(canvas) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    this.renderer.shadowMap.enabled = true;    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.autoClear = false;
  }

  initScene() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(76, 1, 0.06, 600);
    this.camera.position.set(0, 20, 40);

    // Dựng sẵn cả 3 bản đồ, chỉ bật bản đồ đang chơi để đổi map tức thời.
    this.worlds = {};
    for (const id of MAP_IDS) this.worlds[id] = new World(this.scene, id);
    const startId = MAPS[this.settings.map] ? this.settings.map : 'industrial';
    this.world = this.worlds[startId];
    this.world.setVisible(true);
    this.mapId = startId;
    this.scene.fog = new THREE.FogExp2(this.world.meta.fog.color, this.world.meta.fog.density);

    this.effects = new Effects(this.scene);
    this.effects.dust.material.color.set(this.world.meta.dust);
    this.physics = new Physics(this.scene);
    this.physics.setWorld(this.world.colliders);

    this.player = new Player({
      camera: this.camera,
      colliders: this.world.colliders,
      audio: this.audio,
    });
    this.player.name = this.settings.name;
    this.player.sensitivity = this.settings.sensitivity;
    this.player.shakeEnabled = this.settings.shake;

    this.vmScene = new THREE.Scene();
    const vmLights = new THREE.Group();
    const amb = new THREE.HemisphereLight(0xdfe8f0, 0x2a2018, 1.15);
    vmLights.add(amb);
    const dir = new THREE.DirectionalLight(0xffe6c8, 2.0);
    dir.position.set(1.4, 2.4, 1.8);
    vmLights.add(dir);
    const rim = new THREE.DirectionalLight(0x6fa8ff, 0.8);
    rim.position.set(-2, 1, -1);
    vmLights.add(rim);
    this.vmScene.add(vmLights);

    // Phản xạ môi trường (ảnh IBL) cho kim loại: nhẹ ở thế giới, rõ ở vũ khí.
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    this.scene.environment = this.envTex;
    this.scene.environmentIntensity = 0.32;
    this.vmScene.environment = this.envTex;
    this.vmScene.environmentIntensity = 0.95;

    this.weapons = new WeaponSystem({
      game: this,
      player: this.player,
      audio: this.audio,
      effects: this.effects,
      physics: this.physics,
      hud: this.hud,
      vmScene: this.vmScene,
    });

    this.bots = new BotManager({
      scene: this.scene,
      world: this.world,
      audio: this.audio,
      effects: this.effects,
      physics: this.physics,
      game: this,
    });

    this.equipment = new EquipmentSystem({
      game: this,
      player: this.player,
      audio: this.audio,
      effects: this.effects,
      physics: this.physics,
      hud: this.hud,
      vmScene: this.vmScene,
    });

    this.bomb = new BombSystem({
      game: this,
      player: this.player,
      hud: this.hud,
      audio: this.audio,
      effects: this.effects,
      physics: this.physics,
    });

    this.survival = new SurvivalSystem({
      game: this,
      player: this.player,
      hud: this.hud,
      audio: this.audio,
    });
  }

  /** Chuyển bản đồ: bật nhóm mesh mới, đổi sương mù, va chạm và vật thể vật lý. */
  setMap(mapId) {
    const id = MAPS[mapId] ? mapId : 'industrial';
    const world = this.worlds[id];
    if (!world) return;
    if (this.world && this.world !== world) this.world.setVisible(false);
    world.setVisible(true);
    this.world = world;
    this.mapId = id;
    this.scene.fog = new THREE.FogExp2(world.meta.fog.color, world.meta.fog.density);
    if (this.effects) this.effects.dust.material.color.set(world.meta.dust);
    if (this.player) this.player.char.colliders = world.colliders;
    if (this.bots) {
      this.bots.world = world;
      for (const bot of this.bots.bots) bot.char.colliders = world.colliders;
    }
    if (this.physics) {
      this.physics.clear();
      this.physics.setWorld(world.colliders);
    }
  }

  bindCanvas() {
    this.canvas.addEventListener('mousedown', () => {
      if (this.active && !this.paused && !this.input.locked) {
        this.input.requestLock(this.canvas);
      }
    });
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.weapons.vmCamera.aspect = w / h;
    this.weapons.vmCamera.updateProjectionMatrix();
    if (this.composer) this.composer.setSize(w, h);
  }

  setupComposer() {
    const size = new THREE.Vector2();
    this.renderer.getDrawingBufferSize(size);
    const composer = new EffectComposer(this.renderer);
    const worldPass = new RenderPass(this.scene, this.camera);
    const vmPass = new RenderPass(this.vmScene, this.weapons.vmCamera);
    vmPass.clear = false;
    vmPass.clearDepth = true;
    vmPass.enabled = false;
    const bloom = new UnrealBloomPass(size, 0.38, 0.55, 0.82);
    const grade = new ShaderPass(GRADE_SHADER);
    const output = new OutputPass();
    composer.addPass(worldPass);
    composer.addPass(vmPass);
    composer.addPass(bloom);
    composer.addPass(grade);
    composer.addPass(output);
    this.composer = composer;
    this.vmPass = vmPass;
    this.bloomPass = bloom;
    this.gradePass = grade;
    this.useComposer = true;
  }

  setQuality(quality) {
    const q = QUALITY[quality] ? quality : 'high';
    const cfg = QUALITY[q];
    this.quality = q;
    this.settings.graphics = q;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cfg.ratio));
    this.renderer.toneMappingExposure = cfg.exposure;
    this.useComposer = cfg.post;
    if (this.bloomPass) this.bloomPass.strength = cfg.bloom;
    if (this.gradePass) this.gradePass.uniforms.vignette.value = cfg.vignette;
    for (const world of Object.values(this.worlds)) world.setShadowQuality(cfg.shadow);
    this.resize();
  }

  // ---------------------------------------------------------------- modes

  startSolo(name, options = {}) {
    const opts = typeof options === 'string' ? { difficulty: options } : options;
    this.cleanupMatch();
    this.setMap(opts.map || this.settings.map || 'industrial');
    const mode = getMode(opts.mode || this.settings.mode);
    this.mode = 'solo';
    this.active = true;
    this.paused = false;
    this.matchTime = 0;
    this.statsSaved = false;
    this.matchOver = false;
    this.matchDef = mode;
    this.gunGameTier = 0;
    this.lastMatchStats = null;
    this.player.name = sanitizeName(name, 'Người chơi');
    this.player.sensitivity = this.settings.sensitivity;
    this.player.shakeEnabled = this.settings.shake;
    this.player.kills = 0;
    this.player.deaths = 0;
    this.player.streak = 0;
    this.player.bestStreak = 0;
    this.teamScore = 0;
    this.enemyScore = 0;

    const spawn = this.world.randomSpawn(this.player.char.pos, 0);
    this.player.spawn(spawn);
    this.weapons.applyLoadouts(this.settings.loadouts);
    this.weapons.switchLock = !mode.weaponFree;
    this.weapons.refillAll();
    this.weapons.equip(mode.startSlot ?? this.slotForWeapon(opts.weapon), true);
    this.equipment.reset();

    if (mode.teamMode) {
      // 4 bot địch + 3 bot đồng đội cùng phe người chơi.
      this.bots.spawn(mode.bots - (mode.allyCount || 0), this.player, opts.difficulty || this.settings.difficulty, null, 'enemy');
      const allyPool = [...this.world.spawns]
        .filter((s) => s.pos.distanceTo(this.player.char.pos) > 3)
        .sort((a, b) => a.pos.distanceTo(this.player.char.pos) - b.pos.distanceTo(this.player.char.pos))
        .slice(0, 4);
      this.bots.addSquad(mode.allyCount || 0, this.player, allyPool, 'ally');
    } else if (mode.survival) {
      this.bots.spawn(0, this.player, opts.difficulty || this.settings.difficulty);
    } else {
      this.bots.spawn(mode.bots, this.player, opts.difficulty || this.settings.difficulty);
    }
    const diff = BOT_DIFFICULTIES[this.bots.difficulty] || BOT_DIFFICULTIES.normal;
    this.hud.show(true);
    this.hud.setMode(
      `${this.world.meta.tag.toUpperCase()} · ${mode.teamMode ? `4v4 · ${diff.label.toUpperCase()}` : `${mode.bots} ĐỐI THỦ · ${diff.label.toUpperCase()}`}`,
    );
    this.hud.setObjective(this.objectiveLabel());
    this.hud.setScores(0, 0);
    this.hud.setHealth(100);
    this.hud.setTimer(mode.duration > 0 ? mode.duration : 0);
    this.hud.showRespawn(false);
    this.hud.toast(this.startToast(mode, diff), 2800);
    this.updateScoreboard();
    this.audio.matchStart();
    if (mode.bomb) this.bomb.start(opts.difficulty || this.settings.difficulty);
    else this.bomb.stop();
    if (mode.survival) this.survival.start(opts.difficulty || this.settings.difficulty);
    else this.survival.stop();
    this.requestLockSafe();
  }

  slotForWeapon(weaponId) {
    const idx = WEAPONS.findIndex((w) => w.id === weaponId);
    return idx >= 0 ? idx : 2;
  }

  objectiveLabel() {
    if (!this.matchDef) return 'MULTIPLAYER';
    if (this.matchDef.id === 'gungame') return `GUN GAME · CẤP ${this.gunGameTier + 1}/${WEAPONS.length}`;
    if (this.matchDef.teamMode) return `ĐỒNG ĐỘI · BẠN ${this.teamScore} – ${this.enemyScore} ĐỊCH`;
    if (this.matchDef.survival) return `SINH TỒN · ĐỢT ${this.survival?.wave || 1}/${this.matchDef.waves}`;
    return this.matchDef.name;
  }

  startToast(mode, diff) {
    if (mode.id === 'bomb') return `ĐẶT BOM — tấn công điểm A/B, giữ E đặt bom, thắng 4 hiệp (${diff.label})!`;
    if (mode.id === 'gungame') return 'GUN GAME — mỗi mạng lên một cấp súng. Bắt đầu bằng súng lục!';
    if (mode.id === 'ffa') return `FREE FOR ALL — 30 mạng hoặc 5 phút. Bot cũng đánh lẫn nhau (${diff.label})!`;
    if (mode.id === 'tdm') return `ĐỒNG ĐỘI 4v4 — bạn cùng 3 bot đồng đội đấu 4 bot địch. Đội đạt 40 mạng trước (${diff.label})!`;
    if (mode.id === 'survival') return `SINH TỒN — 6 đợt bot mạnh dần. Bạn có 3 mạng (${diff.label})!`;
    return `LUYỆN TẬP — ${mode.bots} bot (${diff.label}). Tự do thử súng và tập ngắm.`;
  }

  async startOnline(name, address, options = {}) {
    this.cleanupMatch();
    this.player.name = sanitizeName(name, 'Người chơi');
    this.player.sensitivity = this.settings.sensitivity;
    this.player.shakeEnabled = this.settings.shake;

    const client = new NetworkClient({
      onWelcome: (msg) => this.handleWelcome(msg),
      onPlayers: (list, leftId) => this.handlePlayers(list, leftId),
      onState: (msg) => this.handleRemoteState(msg),
      onFire: (msg) => this.handleRemoteFire(msg),
      onKill: (msg) => this.handleKill(msg),
      onHp: (hp) => this.handleHp(hp),
      onRespawn: (id) => this.handleRespawn(id),
      onToast: (msg) => this.hud.toast(msg),
      onClose: () => this.handleDisconnect(),
    });

    const welcome = await client.connect(address, this.player.name, options);
    this.network = client;
    this.selfId = welcome.id;
    this.roomCode = welcome.room || null;
    this.mode = 'online';
    this.active = true;
    this.paused = false;
    this.matchTime = 0;
    this.statsSaved = false;
    this.matchDef = null;
    this.matchOver = false;
    this.gunGameTier = 0;
    this.setMap(welcome.map || 'industrial');
    this.player.kills = 0;
    this.player.deaths = 0;
    this.player.streak = 0;

    const spawn = this.world.randomSpawn(null, 0);
    this.player.spawn(spawn);
    this.weapons.applyLoadouts(this.settings.loadouts);
    this.weapons.switchLock = false;
    this.weapons.refillAll();
    this.weapons.equip(2, true);
    this.equipment.reset();

    this.hud.show(true);
    this.hud.setMode(this.onlineModeLabel(welcome.players.length));
    this.hud.setObjective(`${(MAPS[this.mapId] || MAPS.industrial).name} · MULTIPLAYER`);
    this.hud.setScores(0, 0);
    this.hud.setHealth(100);
    this.hud.setTimer(0);
    this.hud.showRespawn(false);
    this.hud.toast(
      this.roomCode ? `Đã vào phòng ${this.roomCode}. Gửi link mời để bạn bè vào cùng trận!` : 'Đã kết nối máy chủ LAN. Chúc may mắn!'
    );
    this.updateScoreboard();
    this.requestLockSafe();
    return welcome;
  }

  onlineModeLabel(count) {
    return this.roomCode ? `PHÒNG ${this.roomCode} · ${count} người` : `LAN · ${count} người chơi`;
  }

  requestLockSafe() {
    try {
      this.input.requestLock(this.canvas);
    } catch {}
    setTimeout(() => {
      if (!this.input.locked && this.active && !this.paused) {
        this.hud.toast('Nhấn vào màn hình để khóa chuột');
      }
    }, 500);
  }

  cleanupMatch() {
    if (this.bomb) this.bomb.stop();
    if (this.survival) this.survival.stop();
    this.bots.clear();
    this.physics.clear();
    for (const f of this.remoteFighters.values()) f.dispose();
    this.remoteFighters.clear();
    this.netPlayers = [];
    this.selfId = null;
    this.roomCode = null;
    this.respawnTimer = 0;
    this.stateAccum = 0;
    this.matchDef = null;
    this.matchOver = false;
    this.gunGameTier = 0;
    this.lastMatchStats = null;
    if (this.weapons) this.weapons.switchLock = false;
    if (this.network) {
      this.network.disconnect();
      this.network = null;
    }
  }

  pause() {
    if (!this.active || this.paused) return;
    this.paused = true;
    this.input.exitLock();
    this.input.reset();
    this.callbacks.onPause?.();
  }

  resume() {
    if (!this.active) return;
    this.paused = false;
    this.callbacks.onResume?.();
    this.requestLockSafe();
  }

  async quitToMenu() {
    if (!this.active) {
      this.callbacks.onExit?.('');
      return;
    }
    const prevMode = this.mode;
    const stats = {
      name: this.player.name,
      kills: this.player.kills,
      deaths: this.player.deaths,
      mode: prevMode === 'online' ? 'lan' : 'solo',
      durationSec: this.matchTime,
    };

    this.suppressPause = true;
    this.input.exitLock();
    this.input.reset();
    this.active = false;
    this.paused = false;
    this.mode = 'menu';
    this.hud.show(false);
    this.hud.showRespawn(false);
    this.hud.toggleScoreboard(false);

    this.cleanupMatch();
    this.camera.fov = 76;
    this.camera.updateProjectionMatrix();

    let statusMessage = '';
    if (stats.kills + stats.deaths > 0 && !this.statsSaved) {
      this.statsSaved = true;
      try {
        const res = await dataService.saveMatch(stats);
        statusMessage = res.message;
      } catch (err) {
        statusMessage = `Không lưu được kết quả: ${err.message}`;
      }
    }
    this.suppressPause = false;
    this.callbacks.onExit?.(statusMessage);
  }

  // ---------------------------------------------------------------- network

  handleWelcome(msg) {
    this.selfId = msg.id;
    this.netPlayers = msg.players || [];
    for (const p of this.netPlayers) {
      if (p.id === this.selfId) continue;
      this.ensureRemoteFighter(p);
    }
    const self = this.netPlayers.find((p) => p.id === this.selfId);
    if (self) {
      this.player.kills = self.kills;
      this.player.deaths = self.deaths;
      this.hud.setScores(self.kills, self.deaths);
    }
    this.hud.setMode(this.onlineModeLabel(this.netPlayers.length));
    this.updateScoreboard();
  }

  handlePlayers(list, leftId) {
    if (list) {
      this.netPlayers = list;
      for (const p of list) {
        if (p.id === this.selfId) {
          this.player.kills = p.kills;
          this.player.deaths = p.deaths;
          this.hud.setScores(p.kills, p.deaths);
        } else {
          this.ensureRemoteFighter(p);
        }
      }
      this.hud.setMode(this.onlineModeLabel(list.length));
    }
    if (leftId) {
      const f = this.remoteFighters.get(leftId);
      if (f) {
        f.dispose();
        this.remoteFighters.delete(leftId);
      }
    }
    this.updateScoreboard();
  }

  ensureRemoteFighter(p) {
    let f = this.remoteFighters.get(p.id);
    if (f) {
      if (f.name !== p.name) f.setName(p.name);
      return f;
    }
    const palette = Math.abs(hashCode(p.id)) % 6;
    f = new Fighter(this.scene, { name: p.name, palette, isRemote: true });
    f.netId = p.id;
    f.respawn(0, -50, 0, 0);
    this.remoteFighters.set(p.id, f);
    return f;
  }

  handleRemoteState(msg) {
    const f = this.remoteFighters.get(msg.id) || this.ensureRemoteFighter({ id: msg.id, name: 'Người chơi' });
    if (msg.a === 0) {
      if (f.alive) f.die();
      return;
    }
    if (!f.alive) {
      f.respawn(msg.p[0], msg.p[1], msg.p[2], msg.y);
    }
    f.setRemoteTarget(msg.p[0], msg.p[1], msg.p[2], msg.y);
  }

  handleRemoteFire(msg) {
    if (msg.id === this.selfId) return;
    const def = WEAPON_BY_ID[msg.w] || WEAPON_BY_ID.rifle;
    const origin = new THREE.Vector3(msg.o[0], msg.o[1], msg.o[2]);
    const dir = new THREE.Vector3(msg.d[0], msg.d[1], msg.d[2]);
    if (dir.lengthSq() < 0.0001) return;
    dir.normalize();
    const end = origin.clone().addScaledVector(dir, 45);
    this.effects.tracer(origin, end, def.tracer);
    this.effects.muzzleFlash(origin, def.tracer);

    const dx = origin.x - this.player.char.pos.x;
    const dz = origin.z - this.player.char.pos.z;
    const dist = Math.hypot(dx, dz);
    const len = dist || 1;
    const pan = clamp((dx / len) * Math.cos(this.player.yaw) - (dz / len) * Math.sin(this.player.yaw), -1, 1);
    this.audio.shot(def, { pan, distance: dist, self: false });
  }

  handleKill(msg) {
    const weaponShort = WEAPON_BY_ID[msg.weapon]?.short || String(msg.weapon || '').toUpperCase();
    const killerIsMe = msg.killerId === this.selfId;
    const victimIsMe = msg.victimId === this.selfId;
    this.hud.killfeed(msg.killerName, msg.victimName, weaponShort, killerIsMe, victimIsMe);

    if (killerIsMe) {
      this.player.kills += 1;
      this.player.streak += 1;
      this.player.bestStreak = Math.max(this.player.bestStreak, this.player.streak);
      this.hud.setScores(this.player.kills, this.player.deaths);
      this.hud.hitmarker(true);
      this.audio.hitmarker(true);
      this.hud.toast(`Hạ gục ${msg.victimName}${msg.headshot ? ' — HEADSHOT' : ''}`, 1600);
      this.updateScoreboard();
    }

    const victim = this.remoteFighters.get(msg.victimId);
    if (victim) {
      const dir = new THREE.Vector3(rand(-1, 1), 0, rand(-1, 1));
      if (victim.alive) {
        this.physics.spawnRagdoll(victim.pos.clone(), dir);
        victim.die();
      }
    }

    if (victimIsMe) {
      this.player.hp = 0;
      this.player.alive = false;
      this.player.deaths += 1;
      this.player.streak = 0;
      this.audio.death();
      this.hud.setHealth(0);
      this.hud.setScores(this.player.kills, this.player.deaths);
      this.hud.showRespawn(true, RESPAWN_TIME);
      this.respawnTimer = RESPAWN_TIME;
      this.updateScoreboard();
    }
  }

  handleHp(hp) {
    if (!this.player.alive) return;
    const prev = this.player.hp;
    this.player.hp = hp;
    this.hud.setHealth(hp);
    if (hp < prev) {
      this.hud.damageFlash();
      this.player.shake = Math.min(1.2, this.player.shake + 0.2);
    }
  }

  handleRespawn(id) {
    if (id === this.selfId) return;
    const f = this.remoteFighters.get(id);
    if (f) {
      f.alive = true;
      f.hp = 100;
      f.group.visible = true;
    }
  }

  handleDisconnect() {
    if (!this.active) return;
    this.hud.toast('Mất kết nối tới máy chủ LAN', 4000);
    setTimeout(() => {
      if (this.active) this.quitToMenu();
    }, 1200);
  }

  // ---------------------------------------------------------------- combat

  getTargets() {
    const list = [];
    for (const bot of this.bots.bots) {
      if (!bot.fighter.alive) continue;
      if (this.matchDef?.teamMode && bot.team === 'ally') continue;
      list.push(bot.fighter);
    }
    for (const f of this.remoteFighters.values()) if (f.alive) list.push(f);
    return list;
  }

  damageFighter(fighter, dmg, { headshot = false, weapon, point } = {}) {
    if (this.mode === 'online') {
      const dead = fighter.takeHit(dmg);
      if (fighter.netId && this.network) {
        this.network.sendHit(fighter.netId, dmg, weapon.id, headshot);
      }
      if (dead) {
        fighter.alive = false;
        fighter.group.visible = false;
        const dir = new THREE.Vector3(point ? point.x - this.player.char.pos.x : 0, 0, point ? point.z - this.player.char.pos.z : 0);
        if (dir.lengthSq() < 0.01) dir.set(rand(-1, 1), 0, rand(-1, 1));
        dir.normalize();
        this.physics.spawnRagdoll(fighter.pos.clone(), dir);
        return true;
      }
      return false;
    }

    const bot = this.bots.find(fighter);
    if (!bot) return false;
    const dead = fighter.takeHit(dmg);
    if (dead) {
      this.onBotKilled(bot, weapon, headshot);
      return true;
    }
    return false;
  }

  onBotKilled(bot, weapon, headshot) {
    this.player.kills += 1;
    this.player.streak += 1;
    this.player.bestStreak = Math.max(this.player.bestStreak, this.player.streak);
    this.hud.setScores(this.player.kills, this.player.deaths);
    this.hud.killfeed('Bạn', bot.fighter.name, weapon.short, true, false);
    this.hud.toast(
      `Hạ gục ${bot.fighter.name}${headshot ? ' — HEADSHOT' : ''}${this.player.streak >= 3 ? ` · Chuỗi ${this.player.streak}` : ''}`,
      1800,
    );
    this.audio.hitmarker(true);

    const dir = new THREE.Vector3()
      .subVectors(bot.fighter.pos, this.player.char.pos)
      .setY(0);
    if (dir.lengthSq() < 0.01) dir.set(rand(-1, 1), 0, rand(-1, 1));
    dir.normalize();
    this.physics.spawnRagdoll(bot.fighter.pos.clone(), dir);
    bot.fighter.die();
    bot.deaths += 1;
    bot.deadTimer = rand(3.5, 5.5);
    this.bomb?.onBotKilled(bot);
    if (this.matchDef?.teamMode && bot.team !== 'ally') {
      this.teamScore += 1;
      this.refreshTeamHud();
    }
    this.updateScoreboard();

    if (this.matchDef?.id === 'gungame') this.advanceGunGame();
    else if (this.matchDef?.teamMode) this.checkTeamLimit();
    else this.checkScoreLimit();
  }

  /** Bot hạ bot: FFA thật sự — cập nhật điểm, killfeed và hồi sinh nạn nhân. */
  onBotKilledByBot(killerBot, victimBot, weapon) {
    killerBot.kills += 1;
    victimBot.deaths += 1;
    this.hud.killfeed(killerBot.fighter.name, victimBot.fighter.name, weapon.short, false, false);

    const dir = new THREE.Vector3().subVectors(victimBot.fighter.pos, killerBot.fighter.pos).setY(0);
    if (dir.lengthSq() < 0.01) dir.set(rand(-1, 1), 0, rand(-1, 1));
    dir.normalize();
    this.physics.spawnRagdoll(victimBot.fighter.pos.clone(), dir);
    victimBot.fighter.die();
    victimBot.deadTimer = rand(3.5, 5.5);
    this.updateScoreboard();

    if (this.matchDef?.teamMode) {
      if (victimBot.team === 'ally') this.enemyScore += 1;
      else this.teamScore += 1;
      this.refreshTeamHud();
      this.checkTeamLimit();
    } else if (this.matchDef?.id === 'ffa' && this.matchDef.scoreLimit && killerBot.kills >= this.matchDef.scoreLimit) {
      this.endMatch('limit');
    }
  }

  refreshTeamHud() {
    if (!this.matchDef?.teamMode) return;
    this.hud.setObjective(`ĐỒNG ĐỘI · BẠN ${this.teamScore} – ${this.enemyScore} ĐỊCH`);
    this.hud.setMode(`ĐỒNG ĐỘI 4v4 · BẠN ${this.teamScore} – ${this.enemyScore} ĐỊCH`);
  }

  checkTeamLimit() {
    if (!this.matchDef?.teamMode) return;
    const limit = this.matchDef.scoreLimit || 40;
    if (this.teamScore >= limit || this.enemyScore >= limit) this.endMatch('limit');
  }

  advanceGunGame() {
    const maxTier = WEAPONS.length - 1;
    if (this.gunGameTier < maxTier) {
      this.gunGameTier += 1;
      this.weapons.equip(this.gunGameTier, true);
      this.audio.hitmarker(true);
      this.hud.toast(`Lên cấp súng: ${WEAPONS[this.gunGameTier].name}`, 1500);
      this.hud.setObjective(this.objectiveLabel());
    }
    this.checkScoreLimit();
  }

  checkScoreLimit() {
    if (!this.matchDef || !this.matchDef.scoreLimit) return;
    if (this.player.kills >= this.matchDef.scoreLimit) this.endMatch('limit');
  }

  soloStandings() {
    const entries = [
      { name: this.player.name, kills: this.player.kills, deaths: this.player.deaths, isSelf: true },
      ...this.bots.bots.map((bot) => ({
        name: bot.fighter.name,
        kills: bot.kills,
        deaths: bot.deaths,
        isSelf: false,
      })),
    ];
    entries.sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
    return entries;
  }

  endMatch(reason) {
    if (this.mode !== 'solo' || !this.matchDef || this.matchOver) return;
    this.matchOver = true;
    this.paused = true;
    this.input.exitLock();
    this.input.reset();
    this.hud.toggleScoreboard(false);
    this.hud.showRespawn(false);

    const mode = this.matchDef;
    const board = this.soloStandings();
    const bomb = mode.bomb && this.bomb?.enabled ? this.bomb : null;
    const survival = mode.survival && this.survival?.enabled ? this.survival : null;
    let placement = board.findIndex((e) => e.isSelf) + 1;
    let win = placement === 1;
    let teamResult = null;
    if (bomb) {
      win = bomb.matchWin;
      placement = win ? 1 : 2;
    } else if (mode.teamMode) {
      win = this.teamScore > this.enemyScore;
      placement = win ? 1 : 2;
      teamResult =
        this.teamScore > this.enemyScore ? 'ĐỘI BẠN THẮNG' : this.teamScore < this.enemyScore ? 'ĐỘI ĐỊCH THẮNG' : 'HÒA';
    } else if (survival) {
      win = survival.matchWin;
      placement = win ? 1 : 2;
    }
    const stats = {
      mode: mode.id,
      modeName: mode.name,
      map: this.mapId,
      mapName: this.world.meta.name,
      kills: this.player.kills,
      deaths: this.player.deaths,
      streak: this.player.bestStreak,
      durationSec: Math.round(this.matchTime),
      reason,
      win,
      placement,
      board,
      teamMode: Boolean(mode.teamMode),
      teamScore: bomb ? bomb.attackerWins : mode.teamMode ? this.teamScore : null,
      oppScore: bomb ? bomb.defenderWins : mode.teamMode ? this.enemyScore : null,
      bombResult: bomb ? bomb.matchResult : null,
      teamResult,
      survivalResult: survival ? survival.matchResult : null,
      wave: survival ? survival.wave : null,
      waves: survival ? mode.waves : null,
    };
    this.lastMatchStats = stats;
    this.audio.matchEnd(stats.win);

    if (!this.statsSaved) {
      this.statsSaved = true;
      dataService
        .saveMatch({
          name: this.player.name,
          kills: stats.kills,
          deaths: stats.deaths,
          mode: 'solo',
          durationSec: stats.durationSec,
        })
        .catch(() => {});
    }
    this.callbacks.onMatchEnd?.(stats);
  }

  onLocalDamage(amount, fromName) {
    this.hud.damageFlash();
  }

  onLocalDeath(killerName, weapon) {
    this.player.alive = false;
    this.player.deaths += 1;
    this.player.streak = 0;
    this.hud.setHealth(0);
    this.hud.setScores(this.player.kills, this.player.deaths);
    this.hud.killfeed(killerName, 'Bạn', weapon.short, false, true);
    this.hud.showRespawn(true, RESPAWN_TIME);
    this.respawnTimer = RESPAWN_TIME;
    this.audio.death();
    const dir = new THREE.Vector3(rand(-1, 1), 0, rand(-1, 1)).normalize();
    this.physics.spawnRagdoll(this.player.char.pos.clone(), dir);
    this.updateScoreboard();
    if (this.matchDef?.teamMode) {
      this.enemyScore += 1;
      this.refreshTeamHud();
      this.checkTeamLimit();
    }
    this.bomb?.onPlayerDeath();
    this.survival?.onPlayerDeath();
  }

  onGrenadeExplode(pos, def, owner) {
    this.effects.explosion(pos);
    this.physics.applyExplosionImpulse(pos, def.blastRadius, 13);
    this.audio.explosion({ distance: pos.distanceTo(this.player.camera.position) });

    const distToPlayer = pos.distanceTo(this.player.camera.position);
    if (distToPlayer < def.blastRadius) {
      const falloff = 1 - distToPlayer / def.blastRadius;
      this.player.shake = Math.min(1.6, this.player.shake + falloff * 1.3);
      if (this.player.alive) {
        const dmg = def.blastDamage * falloff * 0.55;
        if (dmg > 2) {
          const died = this.player.takeDamage(dmg, 'lựu đạn');
          this.hud.setHealth(this.player.hp);
          this.hud.damageFlash();
          if (died) this.onLocalDeath('Chính bạn', def);
        }
      }
    }

    if (this.mode === 'online') {
      for (const f of this.remoteFighters.values()) {
        if (!f.alive) continue;
        const d = f.pos.distanceTo(pos);
        if (d < def.blastRadius) {
          const falloff = 1 - d / def.blastRadius;
          this.damageFighter(f, def.blastDamage * falloff, { weapon: def });
        }
      }
      return;
    }

    for (const bot of this.bots.bots) {
      if (!bot.fighter.alive) continue;
      if (this.matchDef?.teamMode && bot.team === 'ally') continue;
      const d = bot.fighter.pos.distanceTo(pos);
      if (d < def.blastRadius) {
        const falloff = 1 - d / def.blastRadius;
        const died = bot.fighter.takeHit(def.blastDamage * falloff);
        if (died) this.onBotKilled(bot, def, false);
      }
    }
  }

  /** Lựu đạn choáng: bot gần đó bị mù loạng choạng trong thời gian ngắn. */
  flashBots(pos, radius = 9, duration = 3) {
    for (const bot of this.bots.bots) {
      if (!bot.fighter.alive) continue;
      if (this.matchDef?.teamMode && bot.team === 'ally') continue;
      const d = bot.fighter.pos.distanceTo(pos);
      if (d >= radius) continue;
      const falloff = 1 - d / radius;
      bot.stunTimer = Math.max(bot.stunTimer || 0, duration * (0.4 + falloff * 0.6));
      bot.aimErrX = rand(-1, 1);
      bot.aimErrY = rand(-1, 1);
    }
  }

  onLocalFire(origin, dir, weaponId) {
    if (this.mode === 'online' && this.network) {
      this.network.sendFire(origin, dir, weaponId);
    }
  }

  // ---------------------------------------------------------------- respawn

  chooseSpawn() {
    const threats = [];
    for (const bot of this.bots.bots) {
      if (!bot.fighter.alive) continue;
      if (this.matchDef?.teamMode && bot.team === 'ally') continue;
      threats.push(bot.fighter.pos);
    }
    for (const f of this.remoteFighters.values()) if (f.alive) threats.push(f.pos);
    if (!threats.length) return this.world.randomSpawn(null, 0);
    let best = null;
    let bestScore = -1;
    for (const spawn of this.world.spawns) {
      let min = Infinity;
      for (const t of threats) min = Math.min(min, spawn.pos.distanceTo(t));
      if (min > bestScore) {
        bestScore = min;
        best = spawn;
      }
    }
    return best;
  }

  respawnPlayer() {
    const spawn = this.chooseSpawn();
    this.player.spawn(spawn);
    this.weapons.refillAll();
    this.equipment.reset();
    this.hud.showRespawn(false);
    this.hud.setHealth(100);
    this.hud.toast('Hồi sinh!', 1200);
    if (this.mode === 'online' && this.network) {
      this.network.sendRespawn();
      this.network.sendState(this.player.char.pos, this.player.yaw, this.weapons.def.id, 100, true);
    }
  }

  // ---------------------------------------------------------------- scoreboard

  updateScoreboard() {
    if (this.mode === 'online') {
      const entries = this.netPlayers.map((p) => ({
        name: p.id === this.selfId ? this.player.name : p.name,
        kills: p.id === this.selfId ? this.player.kills : p.kills,
        deaths: p.id === this.selfId ? this.player.deaths : p.deaths,
      }));
      this.hud.setScoreboard(entries, this.player.name);
    } else {
      const entries = [{ name: this.player.name, kills: this.player.kills, deaths: this.player.deaths }];
      for (const bot of this.bots.bots) {
        entries.push({ name: bot.fighter.name, kills: bot.kills, deaths: bot.deaths });
      }
      this.hud.setScoreboard(entries, this.player.name);
    }
  }

  // ---------------------------------------------------------------- loop

  loop() {
    requestAnimationFrame(this.loop);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.update(dt);
    this.render();
  }

  update(dt) {
    if (this.mode === 'menu') {
      this.menuTime += dt;
      const t = this.menuTime * 0.055;
      const r = 40 + Math.sin(t * 0.7) * 4;
      this.camera.position.set(Math.cos(t) * r, 15 + Math.sin(t * 1.3) * 1.5, Math.sin(t) * r);
      this.camera.lookAt(0, 3.5, 0);
      this.camera.fov = 68;
      this.camera.updateProjectionMatrix();
      this.effects.update(dt);
      return;
    }

    if (!this.active) return;

    if (this.paused) {
      this.input.endFrame();
      return;
    }

    this.matchTime += dt;

    this.player.look(dt, this.input);
    this.player.move(dt, this.input);
    this.player.updateCamera(dt);
    this.weapons.update(dt, this.input, this.player, this);
    this.equipment.update(dt, this.input, this);

    if (this.mode === 'solo') {
      this.bots.update(dt, this.player);
      if (this.bomb?.enabled) this.bomb.update(dt, this.input);
      if (this.survival?.enabled) this.survival.update(dt);
    } else {
      for (const f of this.remoteFighters.values()) f.update(dt);
    }

    this.physics.step(dt);
    this.effects.update(dt);

    // Hồi sinh (chế độ đặt bom tự quản lý theo hiệp)
    if (!this.player.alive) {
      if (this.bomb?.holdsRespawn) {
        this.hud.showRespawn(false);
      } else {
        this.respawnTimer -= dt;
        this.hud.showRespawn(true, this.respawnTimer);
        if (this.respawnTimer <= 0) this.respawnPlayer();
      }
    } else if (this.mode === 'solo' && this.player.hp <= 0) {
      this.onLocalDeath('Vực thẳm', WEAPON_BY_ID.pistol);
    }

    // Đồng bộ mạng
    if (this.mode === 'online' && this.network) {
      this.stateAccum += dt;
      if (this.stateAccum >= 1 / 15) {
        this.stateAccum = 0;
        this.network.sendState(
          this.player.char.pos,
          this.player.yaw,
          this.weapons.def.id,
          this.player.hp,
          this.player.alive,
        );
      }
    }

    this.scoreboardTimer += dt;
    if (this.scoreboardTimer > 1) {
      this.scoreboardTimer = 0;
      if (this.mode === 'solo') this.updateScoreboard();
    }

    this.hud.toggleScoreboard(this.input.isDown('Tab'));
    this.hud.setHealth(this.player.alive ? this.player.hp : 0);
    if (this.matchDef?.survival) {
      this.survival?.renderTimer();
    } else if (this.matchDef?.bomb && this.bomb?.enabled) {
      // BombSystem cập nhật đồng hồ hiệp / bom
    } else if (this.matchDef && this.matchDef.duration > 0) {
      const remaining = Math.max(0, this.matchDef.duration - this.matchTime);
      this.hud.setTimer(remaining);
      if (remaining <= 0) {
        this.endMatch('time');
        this.input.endFrame();
        return;
      }
    } else {
      this.hud.setTimer(this.matchTime);
    }

    this.input.endFrame();
  }

  render() {
    if (this.useComposer && this.composer) {
      this.vmPass.enabled = this.active && !this.paused;
      this.composer.render();
      return;
    }
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    if (this.active && !this.paused) {
      this.renderer.clearDepth();
      this.renderer.render(this.vmScene, this.weapons.vmCamera);
    }
  }
}

function hashCode(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  return h;
}
