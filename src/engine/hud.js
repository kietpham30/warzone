import { WEAPONS } from './weapons.js';
import { clamp, formatTime } from '../util.js';

const EQUIP_HUD = [
  { id: 'frag', key: 'G', label: 'Lựu đạn' },
  { id: 'smoke', key: 'H', label: 'Khói' },
  { id: 'flash', key: 'J', label: 'Choáng' },
  { id: 'medkit', key: 'V', label: 'Bơm máu' },
];

const HUD_HTML = `
  <div class="crosshair" id="crosshair">
    <i class="ch-t"></i><i class="ch-b"></i><i class="ch-l"></i><i class="ch-r"></i>
    <i class="ch-dot"></i>
  </div>
  <div class="hitmarker" id="hitmarker"></div>

  <div class="hud-topleft">
    <div class="objective"><span id="hud-objective">DEATHMATCH</span><span class="timer" id="hud-timer">00:00</span></div>
  </div>
  <div class="hud-topright">
    <div class="score-badge">HẠ GỤC <b id="hud-kills">0</b> &nbsp;·&nbsp; CHẾT <b id="hud-deaths">0</b></div>
    <div class="score-badge" id="hud-mode" style="margin-top:5px">ĐẤU VỚI BOT</div>
  </div>

  <div class="killfeed" id="killfeed"></div>

  <div class="hud-bottomright">
    <div class="ammo" id="ammo-box">
      <span class="mag" id="hud-mag">30</span><span class="reserve" id="hud-reserve">150</span>
    </div>
    <div class="weapon-line"><b id="hud-weapon">AK-47</b> <span id="hud-reload"></span></div>
  </div>

  <div class="hud-bottomleft">
    <div class="health-label"><span>Máu</span><span id="hud-hp-text">100</span></div>
    <div class="health-bar" id="health-bar"><i id="hud-hp-bar"></i></div>
    <div class="weapon-slots" id="weapon-slots"></div>
    <div class="equip-bar" id="equip-bar"></div>
  </div>

  <div id="damage-vignette"></div>
  <div id="scope-overlay"><div class="scope-dot"></div></div>
  <div id="flash-overlay"></div>

  <div id="bomb-banner"></div>
  <div id="bomb-prompt">
    <b id="bomb-prompt-text"></b>
    <div class="bomb-bar"><i id="bomb-bar-fill"></i></div>
  </div>

  <div class="respawn-msg" id="respawn-msg">
    <h3>BẠN ĐÃ BỊ HẠ</h3>
    <p id="respawn-count">Hồi sinh sau 3…</p>
  </div>

  <div id="scoreboard">
    <h3>Bảng điểm</h3>
    <table>
      <thead><tr><th>#</th><th>Tên</th><th>Hạ gục</th><th>Chết</th></tr></thead>
      <tbody id="sb-body"></tbody>
    </table>
  </div>

  <div class="toast" id="toast"></div>
`;

export class HUD {
  constructor(container) {
    this.container = container;
    container.innerHTML = HUD_HTML;
    this.root = container;
    this.crosshair = container.querySelector('#crosshair');
    this.chT = container.querySelector('.ch-t');
    this.chB = container.querySelector('.ch-b');
    this.chL = container.querySelector('.ch-l');
    this.chR = container.querySelector('.ch-r');
    this.hitmarkerEl = container.querySelector('#hitmarker');
    this.magEl = container.querySelector('#hud-mag');
    this.reserveEl = container.querySelector('#hud-reserve');
    this.weaponEl = container.querySelector('#hud-weapon');
    this.reloadEl = container.querySelector('#hud-reload');
    this.ammoBox = container.querySelector('#ammo-box');
    this.hpText = container.querySelector('#hud-hp-text');
    this.hpBar = container.querySelector('#hud-hp-bar');
    this.healthBar = container.querySelector('#health-bar');
    this.killsEl = container.querySelector('#hud-kills');
    this.deathsEl = container.querySelector('#hud-deaths');
    this.modeEl = container.querySelector('#hud-mode');
    this.objectiveEl = container.querySelector('#hud-objective');
    this.timerEl = container.querySelector('#hud-timer');
    this.killfeedEl = container.querySelector('#killfeed');
    this.vignette = container.querySelector('#damage-vignette');
    this.scope = container.querySelector('#scope-overlay');
    this.respawnEl = container.querySelector('#respawn-msg');
    this.respawnCount = container.querySelector('#respawn-count');
    this.scoreboardEl = container.querySelector('#scoreboard');
    this.sbBody = container.querySelector('#sb-body');
    this.toastEl = container.querySelector('#toast');
    this.flashEl = container.querySelector('#flash-overlay');
    this.flashTimer = null;
    this.bombBanner = container.querySelector('#bomb-banner');
    this.bombPrompt = container.querySelector('#bomb-prompt');
    this.bombPromptText = container.querySelector('#bomb-prompt-text');
    this.bombBarFill = container.querySelector('#bomb-bar-fill');
    this.slotEls = [];
    this.equipEls = {};
    this.lastHp = -1;
    this.hitTimer = null;
    this.damageTimer = null;
    this.toastTimer = null;
    this.scores = [];

    const slots = container.querySelector('#weapon-slots');
    WEAPONS.forEach((w, i) => {
      const el = document.createElement('div');
      el.className = 'slot';
      el.textContent = `${i + 1} ${w.short}`;
      slots.appendChild(el);
      this.slotEls.push(el);
    });

    const equipBar = container.querySelector('#equip-bar');
    for (const item of EQUIP_HUD) {
      const el = document.createElement('div');
      el.className = 'equip';
      el.dataset.equip = item.id;
      el.innerHTML = `<b>${item.key}</b><span>${item.label}</span><i>0</i>`;
      equipBar.appendChild(el);
      this.equipEls[item.id] = el;
    }
  }

  show(show) {
    this.root.classList.toggle('active', show);
  }

  setWeapon(def, mag, reserve, reloading = false, progress = 0) {
    if (this.magEl.textContent !== String(mag)) this.magEl.textContent = String(mag);
    if (this.reserveEl.textContent !== String(reserve)) this.reserveEl.textContent = String(reserve);
    if (this.weaponEl.textContent !== def.name) this.weaponEl.textContent = def.name;
    this.ammoBox.classList.toggle('low', mag <= Math.ceil(def.magSize * 0.25));
    this.reloadEl.textContent = reloading ? `· ĐANG NẠP ${Math.round(progress * 100)}%` : '';
    const idx = def.slot - 1;
    for (let i = 0; i < this.slotEls.length; i++) this.slotEls[i].classList.toggle('active', i === idx);
  }

  setHealth(hp) {
    if (hp === this.lastHp) return;
    this.lastHp = hp;
    const pct = clamp(hp, 0, 100);
    this.hpText.textContent = String(Math.ceil(pct));
    this.hpBar.style.width = `${pct}%`;
    this.healthBar.classList.toggle('low', pct <= 35);
  }

  setScores(kills, deaths) {
    this.killsEl.textContent = String(kills);
    this.deathsEl.textContent = String(deaths);
  }

  setMode(text) {
    this.modeEl.textContent = text;
  }

  setObjective(text) {
    if (this.objectiveEl) this.objectiveEl.textContent = text;
  }

  setTimer(seconds) {
    const t = formatTime(seconds);
    if (this.timerEl.textContent !== t) this.timerEl.textContent = t;
  }

  setAds(ads) {
    this.crosshair.classList.toggle('ads', ads);
  }

  setScoped(scoped) {
    this.scope.classList.toggle('active', scoped);
  }

  setSpread(px) {
    const g = Math.round(px);
    this.chT.style.transform = `translateY(${-g}px)`;
    this.chB.style.transform = `translateY(${g}px)`;
    this.chL.style.transform = `translateX(${-g}px)`;
    this.chR.style.transform = `translateX(${g}px)`;
  }

  hitmarker(kill = false) {
    const el = this.hitmarkerEl;
    el.classList.remove('show', 'kill');
    void el.offsetWidth;
    el.classList.add('show');
    if (kill) el.classList.add('kill');
    clearTimeout(this.hitTimer);
    this.hitTimer = setTimeout(() => el.classList.remove('show', 'kill'), 240);
  }

  killfeed(killer, victim, weaponShort, killerIsMe = false, victimIsMe = false) {
    const div = document.createElement('div');
    div.className = 'kf';
    const a = document.createElement('span');
    a.className = 'kf-a';
    a.textContent = killerIsMe ? 'BẠN' : killer;
    const w = document.createElement('span');
    w.className = 'kf-w';
    w.textContent = `[${weaponShort}]`;
    const v = document.createElement('span');
    v.className = 'kf-v';
    v.textContent = victimIsMe ? 'BẠN' : victim;
    div.append(a, w, v);
    this.killfeedEl.appendChild(div);
    while (this.killfeedEl.children.length > 5) this.killfeedEl.firstChild.remove();
    setTimeout(() => div.remove(), 6000);
  }

  setEquipment(counts) {
    for (const [id, el] of Object.entries(this.equipEls)) {
      const count = Math.max(0, counts[id] ?? 0);
      el.querySelector('i').textContent = String(count);
      el.classList.toggle('empty', count <= 0);
    }
  }

  damageFlash() {
    const el = this.vignette;
    el.classList.add('hit');
    clearTimeout(this.damageTimer);
    this.damageTimer = setTimeout(() => el.classList.remove('hit'), 140);
  }

  flashBlind(seconds = 1.5) {
    const el = this.flashEl;
    if (!el) return;
    clearTimeout(this.flashTimer);
    el.style.transition = 'none';
    el.style.opacity = '0.96';
    this.flashTimer = setTimeout(() => {
      el.style.transition = `opacity ${seconds}s ease-out`;
      el.style.opacity = '0';
    }, 70);
  }

  setBombBanner(text = '', tone = '') {
    if (!this.bombBanner) return;
    this.bombBanner.textContent = text;
    this.bombBanner.className = text ? `active ${tone}` : '';
  }

  setBombPrompt(text = '', progress = null) {
    if (!this.bombPrompt) return;
    this.bombPrompt.classList.toggle('active', Boolean(text));
    if (!text) return;
    this.bombPromptText.textContent = text;
    const showBar = progress !== null;
    this.bombBarFill.parentElement.style.display = showBar ? '' : 'none';
    if (showBar) this.bombBarFill.style.width = `${clamp(progress, 0, 1) * 100}%`;
  }

  setTimerTone(tone = '') {
    if (this.timerEl) this.timerEl.className = `timer ${tone}`;
  }

  showRespawn(show, seconds = 0) {
    this.respawnEl.classList.toggle('active', show);
    if (show) this.respawnCount.textContent = `Hồi sinh sau ${Math.max(0, Math.ceil(seconds))}…`;
  }

  toast(msg, duration = 2200) {
    const el = this.toastEl;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => el.classList.remove('show'), duration);
  }

  setScoreboard(entries, selfName = null) {
    this.scores = entries.slice();
    const rows = entries
      .slice()
      .sort((a, b) => b.kills - a.kills || a.deaths - b.deaths)
      .slice(0, 12);
    this.sbBody.innerHTML = '';
    rows.forEach((e, i) => {
      const tr = document.createElement('tr');
      if (selfName && e.name === selfName) tr.className = 'me';
      tr.innerHTML = `<td>${i + 1}</td><td></td><td>${e.kills}</td><td>${e.deaths}</td>`;
      tr.children[1].textContent = e.name;
      this.sbBody.appendChild(tr);
    });
  }

  toggleScoreboard(show) {
    this.scoreboardEl.classList.toggle('active', show);
  }
}
