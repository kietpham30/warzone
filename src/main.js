import './styles.css';
import { AudioEngine } from './engine/audio.js';
import { Game } from './engine/game.js';
import { MODES, MODE_IDS } from './engine/modes.js';
import { MAPS, MAP_IDS } from './engine/maps.js';
import { WEAPONS, WEAPON_BY_ID, ATTACHMENTS, DEFAULT_LOADOUT, computeWeaponStats } from './engine/weapons.js';
import { dataService } from './supabase.js';
import { sanitizeName } from './util.js';

const SETTINGS_KEY = 'wa_settings';
const DEFAULTS = {
  name: 'Người chơi',
  sensitivity: 1,
  volume: 0.7,
  music: 0.3,
  shake: true,
  graphics: 'high',
  difficulty: 'normal',
  map: 'industrial',
  mode: 'practice',
  weapon: 'rifle',
  loadouts: {},
};

function loadSettings() {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') };
  } catch {
    return { ...DEFAULTS };
  }
}
const settings = loadSettings();
function persistSettings() {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];

// Đưa nội dung landing vào luồng cuộn của menu (tốt cho SEO và người dùng)
const seo = $('#seo');
if (seo) $('#menu').appendChild(seo);

const canvas = $('#game-canvas');
const app = $('#app');

const hudEl = document.createElement('div');
hudEl.id = 'hud';
app.appendChild(hudEl);

const audio = new AudioEngine();
audio.setVolume(settings.volume);
audio.setMusicVolume(settings.music);

let panelReturn = 'menu';

const game = new Game({
  canvas,
  hudContainer: hudEl,
  audio,
  settings,
  callbacks: {
    onPause: () => {
      hideAllScreens();
      $('#pause').classList.add('active');
    },
    onResume: () => {
      hideAllScreens();
    },
    onExit: (msg) => {
      showMenu();
      if (msg) setMenuStatus(msg);
    },
    onMatchEnd: (stats) => showResults(stats),
  },
});

// ---------------------------------------------------------------- screens

function hideAllScreens() {
  $$('.screen').forEach((s) => s.classList.remove('active'));
  $('#menu').classList.remove('active');
}

function showMenu() {
  hideAllScreens();
  $('#menu').classList.add('active');
  game.hud.show(false);
}

function showPause() {
  hideAllScreens();
  $('#pause').classList.add('active');
}

function openPanel(id) {
  panelReturn = $('#pause').classList.contains('active') ? 'pause' : 'menu';
  hideAllScreens();
  document.getElementById(id).classList.add('active');
}

function closePanel() {
  hideAllScreens();
  if (panelReturn === 'pause' && game.active) {
    $('#pause').classList.add('active');
  } else {
    showMenu();
  }
}

function setMenuStatus(msg, isError = false) {
  const el = $('#menu-status');
  if (!el) return;
  el.textContent = msg;
  el.classList.toggle('err', isError);
}

// ---------------------------------------------------------------- play setup

const ATTACH_ORDER = ['optic', 'muzzle', 'grip', 'mag', 'skin', 'charm'];

function currentLoadout(weaponId) {
  const saved = (settings.loadouts && settings.loadouts[weaponId]) || {};
  const lo = { ...DEFAULT_LOADOUT, ...saved };
  for (const [slot, cat] of Object.entries(ATTACHMENTS)) {
    if (!cat.options.some((o) => o.id === lo[slot])) lo[slot] = DEFAULT_LOADOUT[slot];
  }
  return lo;
}

function buildAttachmentUI() {
  const wrap = $('#attach-grid');
  if (!wrap) return;
  wrap.innerHTML = '';
  for (const slot of ATTACH_ORDER) {
    const cat = ATTACHMENTS[slot];
    const row = document.createElement('div');
    row.className = 'attach-row';
    const label = document.createElement('span');
    label.className = 'attach-label';
    label.textContent = cat.label;
    const opts = document.createElement('div');
    opts.className = 'attach-opts';
    for (const opt of cat.options) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'attach-btn';
      btn.textContent = opt.name;
      btn.dataset.attachSlot = slot;
      btn.dataset.attachOpt = opt.id;
      opts.appendChild(btn);
    }
    row.append(label, opts);
    wrap.appendChild(row);
  }
}

function syncAttachmentUI() {
  const lo = currentLoadout(settings.weapon);
  $$('#attach-grid [data-attach-slot]').forEach((btn) => {
    btn.classList.toggle('active', lo[btn.dataset.attachSlot] === btn.dataset.attachOpt);
  });
}

function buildPlayUI() {
  const modeWrap = $('#mode-cards');
  modeWrap.innerHTML = '';
  for (const id of MODE_IDS) {
    const m = MODES[id];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pick-card';
    btn.dataset.mode = id;
    const tag = document.createElement('span');
    tag.className = 'pick-tag';
    tag.textContent = m.tag;
    const name = document.createElement('b');
    name.textContent = m.name;
    const desc = document.createElement('p');
    desc.textContent = m.desc;
    btn.append(tag, name, desc);
    modeWrap.appendChild(btn);
  }

  const mapWrap = $('#map-cards');
  mapWrap.innerHTML = '';
  for (const id of MAP_IDS) {
    const m = MAPS[id];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pick-card';
    btn.dataset.map = id;
    btn.style.setProperty('--pick-accent', m.accent);
    const tag = document.createElement('span');
    tag.className = 'pick-tag';
    tag.textContent = m.tag;
    const name = document.createElement('b');
    name.textContent = m.name;
    const stats = document.createElement('p');
    stats.className = 'map-stats';
    stats.textContent = m.stats;
    const desc = document.createElement('p');
    desc.textContent = m.desc;
    btn.append(tag, name, stats, desc);
    mapWrap.appendChild(btn);
  }

  const picks = $('#weapon-picks');
  picks.innerHTML = '';
  for (const w of WEAPONS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'weapon-pick';
    btn.dataset.weapon = w.id;
    const short = document.createElement('b');
    short.textContent = w.short;
    const name = document.createElement('span');
    name.textContent = w.name;
    btn.append(short, name);
    picks.appendChild(btn);
  }

  const sel = $('#lan-map');
  sel.innerHTML = '';
  for (const id of MAP_IDS) {
    const opt = document.createElement('option');
    opt.value = id;
    opt.textContent = MAPS[id].name;
    sel.appendChild(opt);
  }
}

function syncPlayUI() {
  if (!MODES[settings.mode]) settings.mode = 'practice';
  if (!MAPS[settings.map]) settings.map = 'industrial';
  if (!WEAPON_BY_ID[settings.weapon]) settings.weapon = 'rifle';

  $$('#mode-cards [data-mode]').forEach((b) => b.classList.toggle('active', b.dataset.mode === settings.mode));
  $$('#map-cards [data-map]').forEach((b) => b.classList.toggle('active', b.dataset.map === settings.map));
  $$('#weapon-picks [data-weapon]').forEach((b) => b.classList.toggle('active', b.dataset.weapon === settings.weapon));

  const mode = MODES[settings.mode];
  $('#weapon-note').textContent = mode.weaponFree ? '(tự do đổi súng trong trận)' : '(Gun Game tự lên cấp súng)';
  const w = computeWeaponStats(WEAPON_BY_ID[settings.weapon], currentLoadout(settings.weapon));
  const pellets = w.pellets > 1 ? ` × ${w.pellets}` : '';
  $('#weapon-info').innerHTML =
    `<span>Sát thương <b>${w.damage}${pellets}</b></span>` +
    `<span>Nhịp bắn <b>${w.rpm}</b>/phút</span>` +
    `<span>Băng đạn <b>${w.magSize}</b></span>` +
    `<span>Nạp <b>${Number(w.reloadTime).toFixed(1)}s</b></span>` +
    `<span>Headshot <b>×${w.headshotMult ?? 2}</b></span>` +
    (w.suppressed ? '<span><b>Đã giảm thanh</b></span>' : '');
  syncAttachmentUI();
  if ($('#lan-map').value !== settings.map) $('#lan-map').value = settings.map;
  syncDifficultyUI();
}

function openPlay() {
  syncSettingsUI();
  syncPlayUI();
  openPanel('play-panel');
}

// ---------------------------------------------------------------- loading / results

function showLoading(title, sub) {
  $('#loading-title').textContent = title;
  $('#loading-sub').textContent = sub;
  $('#loading').classList.add('active');
}

function hideLoading() {
  $('#loading').classList.remove('active');
}

function formatClock(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function showResults(stats) {
  hideAllScreens();
  hideLoading();
  audio.stopAmbient();
  const win = Boolean(stats.win);
  const draw = Boolean(stats.teamMode) && stats.teamScore === stats.oppScore;
  const title = $('#res-title');
  title.textContent = draw ? 'HÒA' : win ? 'CHIẾN THẮNG' : 'THẤT BẠI';
  title.classList.toggle('win', win);
  if (stats.mode === 'bomb') {
    $('#res-outcome').textContent = stats.bombResult || 'KẾT THÚC TRẬN';
    $('#res-summary').textContent =
      `${stats.modeName} · ${stats.mapName} · BẠN ${stats.teamScore}–${stats.oppScore} BOT`;
  } else if (stats.mode === 'survival') {
    $('#res-outcome').textContent = stats.survivalResult || 'KẾT THÚC SINH TỒN';
    $('#res-summary').textContent =
      `${stats.modeName} · ${stats.mapName} · ĐỢT ${stats.wave}/${stats.waves}`;
  } else if (stats.teamMode) {
    $('#res-outcome').textContent = stats.teamResult || 'KẾT THÚC TRẬN';
    $('#res-summary').textContent =
      `${stats.modeName} · ${stats.mapName} · BẠN ${stats.teamScore}–${stats.oppScore} ĐỊCH`;
  } else {
    $('#res-outcome').textContent = stats.reason === 'time' ? 'HẾT GIỜ' : 'KẾT THÚC TRẬN';
    $('#res-summary').textContent =
      `${stats.modeName} · ${stats.mapName} · Hạng ${stats.placement}/${stats.board.length}`;
  }
  $('#res-kills').textContent = String(stats.kills);
  $('#res-deaths').textContent = String(stats.deaths);
  $('#res-kd').textContent = (stats.kills / Math.max(1, stats.deaths)).toFixed(2);
  $('#res-time').textContent = formatClock(stats.durationSec);
  const body = $('#res-board');
  body.innerHTML = '';
  stats.board.forEach((e, i) => {
    const tr = document.createElement('tr');
    if (e.isSelf) tr.className = 'me';
    tr.innerHTML = `<td>${i + 1}</td><td></td><td>${e.kills}</td><td>${e.deaths}</td><td>${(e.kills / Math.max(1, e.deaths)).toFixed(2)}</td>`;
    tr.children[1].textContent = e.name;
    body.appendChild(tr);
  });
  $('#results').classList.add('active');
}

// ---------------------------------------------------------------- settings UI

function syncSettingsUI() {
  $('#settings-name').value = settings.name;
  $('#lan-name').value = settings.name;
  $('#settings-sens').value = settings.sensitivity;
  $('#settings-vol').value = Math.round(settings.volume * 100);
  $('#settings-music').value = Math.round((settings.music ?? 0.3) * 100);
  $('#settings-shake').checked = settings.shake;
  if (!['low', 'medium', 'high', 'ultra'].includes(settings.graphics)) settings.graphics = 'high';
  $('#settings-graphics').value = settings.graphics;
  $('#sens-out').textContent = Number(settings.sensitivity).toFixed(2);
  $('#vol-out').textContent = Math.round(settings.volume * 100);
  $('#music-out').textContent = Math.round((settings.music ?? 0.3) * 100);
  audio.setVolume(settings.volume);
  audio.setMusicVolume(settings.music ?? 0.3);
  syncDifficultyUI();
  if (game && game.player) {
    game.player.sensitivity = settings.sensitivity;
    game.player.shakeEnabled = settings.shake;
  }
  if (game) game.setQuality(settings.graphics);
}

const DIFFICULTY_KEYS = ['easy', 'normal', 'hard'];
function syncDifficultyUI() {
  if (!DIFFICULTY_KEYS.includes(settings.difficulty)) settings.difficulty = 'normal';
  $$('.seg-btn').forEach((btn) => btn.classList.toggle('active', btn.dataset.diff === settings.difficulty));
}

function syncSupabaseUI() {
  $('#settings-sb-url').value = dataService.config.url || '';
  $('#settings-sb-key').value = dataService.config.key || '';
  const el = $('#settings-sb-status');
  if (dataService.configured) {
    el.textContent = 'Đã cấu hình Supabase. Điểm số sẽ được lưu trực tuyến.';
    el.className = 'status ok';
  } else {
    el.textContent = 'Chưa cấu hình — điểm sẽ chỉ lưu trên máy này.';
    el.className = 'status';
  }
}

$('#settings-name').addEventListener('input', (e) => {
  settings.name = sanitizeName(e.target.value, 'Người chơi');
  $('#lan-name').value = settings.name;
  persistSettings();
});

$('#settings-sens').addEventListener('input', (e) => {
  settings.sensitivity = Number(e.target.value);
  $('#sens-out').textContent = settings.sensitivity.toFixed(2);
  if (game.player) game.player.sensitivity = settings.sensitivity;
  persistSettings();
});

$('#settings-vol').addEventListener('input', (e) => {
  settings.volume = Number(e.target.value) / 100;
  $('#vol-out').textContent = Math.round(settings.volume * 100);
  audio.setVolume(settings.volume);
  persistSettings();
});

$('#settings-shake').addEventListener('change', (e) => {
  settings.shake = e.target.checked;
  if (game.player) game.player.shakeEnabled = settings.shake;
  persistSettings();
});

$('#settings-music').addEventListener('input', (e) => {
  settings.music = Number(e.target.value) / 100;
  $('#music-out').textContent = Math.round(settings.music * 100);
  audio.setMusicVolume(settings.music);
  persistSettings();
});

$('#settings-graphics').addEventListener('change', (e) => {
  settings.graphics = e.target.value;
  game.setQuality(settings.graphics);
  persistSettings();
});

$('#lan-name').addEventListener('input', (e) => {
  settings.name = sanitizeName(e.target.value, 'Người chơi');
  persistSettings();
});

// ---------------------------------------------------------------- leaderboard

async function loadLeaderboard(mode) {
  const body = $('#lb-body');
  const status = $('#lb-status');
  body.innerHTML = '';
  status.className = 'status';

  if (mode === 'local') {
    const rows = dataService.localLeaderboard();
    renderLeaderboard(rows);
    status.textContent = rows.length ? `Tổng ${rows.length} người chơi trên máy này.` : '';
    if (!rows.length) body.innerHTML = '<tr><td colspan="5">Chưa có trận nào được lưu.</td></tr>';
    return;
  }

  if (!dataService.configured) {
    body.innerHTML = '<tr><td colspan="5">Chưa cấu hình Supabase. Mở Cài đặt để dán URL và anon key.</td></tr>';
    return;
  }
  status.textContent = 'Đang tải bảng xếp hạng…';
  try {
    const rows = await dataService.topPlayers(20);
    renderLeaderboard(rows);
    status.className = 'status ok';
    status.textContent = rows.length ? 'Xếp hạng toàn cầu theo tổng số mạng hạ gục.' : 'Chưa có ai trên bảng xếp hạng.';
    if (!rows.length) body.innerHTML = '<tr><td colspan="5">Chưa có dữ liệu.</td></tr>';
  } catch (err) {
    status.className = 'status err';
    status.textContent = `Không tải được bảng xếp hạng: ${err.message}`;
    body.innerHTML = '<tr><td colspan="5">Lỗi kết nối Supabase.</td></tr>';
  }
}

function renderLeaderboard(rows) {
  const body = $('#lb-body');
  body.innerHTML = '';
  rows.slice(0, 20).forEach((r, i) => {
    const kd = (r.kills / Math.max(1, r.deaths)).toFixed(2);
    const tr = document.createElement('tr');
    if (r.name === settings.name) tr.className = 'me';
    tr.innerHTML = `<td>${i + 1}</td><td></td><td>${r.kills}</td><td>${r.deaths}</td><td>${kd}</td>`;
    tr.children[1].textContent = r.name;
    body.appendChild(tr);
  });
}

$$('[data-lb]').forEach((tab) => {
  tab.addEventListener('click', () => {
    $$('[data-lb]').forEach((t) => t.classList.remove('active'));
    tab.classList.add('active');
    loadLeaderboard(tab.dataset.lb);
  });
});

// ---------------------------------------------------------------- online rooms

function setLanStatus(msg, kind = '') {
  const el = $('#lan-status');
  el.className = kind ? `status ${kind}` : 'status';
  el.textContent = msg;
}

function selectOnlineTab(mode) {
  $$('#online-tabs .tab').forEach((t) => t.classList.toggle('active', t.dataset.onlineTab === mode));
  $('#online-create').style.display = mode === 'create' ? '' : 'none';
  $('#online-join').style.display = mode === 'join' ? '' : 'none';
}

$$('#online-tabs .tab').forEach((tab) => {
  tab.addEventListener('click', () => selectOnlineTab(tab.dataset.onlineTab));
});

$('#lan-room').addEventListener('input', (e) => {
  e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
});

function inviteLink(code) {
  return `${location.origin}${location.pathname}?room=${encodeURIComponent(code)}`;
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

async function enterOnline({ create, room, password }) {
  audio.ensure();
  const name = sanitizeName($('#lan-name').value || settings.name, 'Người chơi');
  const address = $('#lan-address').value.trim();
  if (!create && !room) {
    setLanStatus('Nhập mã phòng (ví dụ 7K9P) để vào.', 'err');
    return;
  }
  const btn = $(create ? '[data-action="lan-create"]' : '[data-action="lan-join"]');
  if (btn) btn.disabled = true;
  setLanStatus(create ? 'Đang tạo phòng…' : `Đang vào phòng ${room}…`);
  try {
    const welcome = await game.startOnline(name, address, {
      create,
      room,
      password,
      map: $('#lan-map').value || settings.map,
    });
    settings.name = name;
    persistSettings();
    if (create) {
      settings.map = $('#lan-map').value || settings.map;
      persistSettings();
    }
    audio.startAmbient();
    hideAllScreens();
    setMenuStatus('');
    const code = welcome.room || room;
    if (code) history.replaceState(null, '', `?room=${encodeURIComponent(code)}`);
    if (create && code) {
      const link = inviteLink(code);
      const copied = await copyText(link);
      setMenuStatus(
        copied
          ? `Phòng ${code} đã tạo — link mời đã được copy. Gửi cho bạn bè là chơi chung ngay!`
          : `Phòng ${code} đã tạo — gửi link này cho bạn bè: ${link}`,
      );
    }
  } catch (err) {
    setLanStatus(err.message || 'Không kết nối được máy chủ', 'err');
  } finally {
    if (btn) btn.disabled = false;
  }
}

// ---------------------------------------------------------------- actions

function startMatch() {
  audio.ensure();
  if (!MODES[settings.mode]) settings.mode = 'practice';
  if (!MAPS[settings.map]) settings.map = 'industrial';
  if (!WEAPON_BY_ID[settings.weapon]) settings.weapon = 'rifle';
  const btn = $('[data-action="start-match"]');
  if (btn) btn.disabled = true;
  hideAllScreens();
  showLoading('ĐANG TRIỂN KHAI', `${MAPS[settings.map].name} · ${MODES[settings.mode].name}`);
  setMenuStatus('');
  setTimeout(() => {
    try {
      game.startSolo(sanitizeName(settings.name, 'Người chơi'), {
        mode: settings.mode,
        map: settings.map,
        weapon: settings.weapon,
        difficulty: settings.difficulty,
      });
      audio.startAmbient();
    } finally {
      hideLoading();
      if (btn) btn.disabled = false;
    }
  }, 240);
}

async function saveSupabase() {
  const url = $('#settings-sb-url').value.trim();
  const key = $('#settings-sb-key').value.trim();
  const status = $('#settings-sb-status');
  dataService.saveConfig(url, key);
  if (!dataService.configured) {
    status.className = 'status';
    status.textContent = 'Đã xóa cấu hình Supabase. Điểm chỉ lưu cục bộ.';
    return;
  }
  status.className = 'status';
  status.textContent = 'Đang kiểm tra kết nối…';
  try {
    await dataService.ensure();
    status.className = 'status ok';
    status.textContent = 'Kết nối Supabase thành công! Điểm số sẽ được lưu trực tuyến.';
  } catch (err) {
    status.className = 'status err';
    status.textContent = `Lỗi: ${err.message}. Kiểm tra URL, anon key và bật Anonymous sign-in.`;
  }
}

document.addEventListener('click', (e) => {
  const diffBtn = e.target.closest('[data-diff]');
  if (diffBtn) {
    settings.difficulty = diffBtn.dataset.diff;
    persistSettings();
    syncDifficultyUI();
    return;
  }
  const modeBtn = e.target.closest('[data-mode]');
  if (modeBtn) {
    settings.mode = modeBtn.dataset.mode;
    persistSettings();
    syncPlayUI();
    return;
  }
  const mapBtn = e.target.closest('[data-map]');
  if (mapBtn) {
    settings.map = mapBtn.dataset.map;
    persistSettings();
    syncPlayUI();
    return;
  }
  const weaponBtn = e.target.closest('[data-weapon]');
  if (weaponBtn) {
    settings.weapon = weaponBtn.dataset.weapon;
    persistSettings();
    syncPlayUI();
    return;
  }
  const attachBtn = e.target.closest('[data-attach-opt]');
  if (attachBtn) {
    const slot = attachBtn.dataset.attachSlot;
    const opt = attachBtn.dataset.attachOpt;
    if (!settings.loadouts) settings.loadouts = {};
    const lo = currentLoadout(settings.weapon);
    lo[slot] = opt;
    settings.loadouts[settings.weapon] = lo;
    persistSettings();
    if (game.weapons) game.weapons.setLoadout(settings.weapon, lo);
    audio.uiClick();
    syncPlayUI();
    return;
  }
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  const action = btn.dataset.action;
  switch (action) {
    case 'play':
    case 'open-play':
      openPlay();
      break;
    case 'start-match':
    case 'rematch':
      startMatch();
      break;
    case 'results-menu':
      hideAllScreens();
      showMenu();
      game.quitToMenu();
      break;
    case 'lan':
      syncSettingsUI();
      syncPlayUI();
      openPanel('lan-panel');
      setLanStatus('');
      break;
    case 'settings':
      syncSettingsUI();
      syncSupabaseUI();
      openPanel('settings-panel');
      break;
    case 'leaderboard':
      openPanel('leaderboard-panel');
      $$('[data-lb]').forEach((t) => t.classList.toggle('active', t.dataset.lb === 'global'));
      loadLeaderboard('global');
      break;
    case 'lan-create':
      enterOnline({ create: true, password: $('#lan-create-pass').value });
      break;
    case 'lan-join':
      enterOnline({
        create: false,
        room: $('#lan-room').value.trim().toUpperCase(),
        password: $('#lan-join-pass').value,
      });
      break;
    case 'save-supabase':
      saveSupabase();
      break;
    case 'back-to-menu':
      closePanel();
      break;
    case 'resume':
      hideAllScreens();
      game.resume();
      break;
    case 'quit':
      hideAllScreens();
      showMenu();
      audio.stopAmbient();
      game.quitToMenu();
      break;
    default:
      break;
  }
});

// Nav links: cuộn tới nội dung landing
$$('.menu-links a').forEach((a) => {
  a.addEventListener('click', () => {
    const target = document.querySelector(a.getAttribute('href'));
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
});

window.addEventListener('keydown', (e) => {
  if (e.code !== 'Enter' && e.code !== 'NumpadEnter') return;
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  if ($('#menu').classList.contains('active') || $('#play-panel').classList.contains('active')) {
    e.preventDefault();
    startMatch();
  }
});

buildPlayUI();
buildAttachmentUI();
syncPlayUI();
syncSettingsUI();
setMenuStatus('');

// Link mời dạng ?room=CODE: mở sẵn tab Vào phòng
const invitedRoom = (new URLSearchParams(location.search).get('room') || '')
  .toUpperCase()
  .replace(/[^A-Z0-9]/g, '')
  .slice(0, 6);
if (invitedRoom) {
  openPanel('lan-panel');
  selectOnlineTab('join');
  $('#lan-room').value = invitedRoom;
  setLanStatus(`Bạn được mời vào phòng ${invitedRoom}. Nhập tên (và mật khẩu nếu phòng có đặt) rồi bấm Vào phòng.`, 'ok');
}

// Handle debug (dùng khi phát triển)
window.__warzone = game;
