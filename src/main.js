import './styles.css';
import { AudioEngine } from './engine/audio.js';
import { Game } from './engine/game.js';
import { dataService } from './supabase.js';
import { sanitizeName } from './util.js';

const SETTINGS_KEY = 'wa_settings';
const DEFAULTS = { name: 'Người chơi', sensitivity: 1, volume: 0.7, shake: true, difficulty: 'normal' };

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

// ---------------------------------------------------------------- settings UI

function syncSettingsUI() {
  $('#settings-name').value = settings.name;
  $('#lan-name').value = settings.name;
  $('#settings-sens').value = settings.sensitivity;
  $('#settings-vol').value = Math.round(settings.volume * 100);
  $('#settings-shake').checked = settings.shake;
  $('#sens-out').textContent = Number(settings.sensitivity).toFixed(2);
  $('#vol-out').textContent = Math.round(settings.volume * 100);
  audio.setVolume(settings.volume);
  syncDifficultyUI();
  if (game && game.player) {
    game.player.sensitivity = settings.sensitivity;
    game.player.shakeEnabled = settings.shake;
  }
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
    const welcome = await game.startOnline(name, address, { create, room, password });
    settings.name = name;
    persistSettings();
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

async function startSolo() {
  audio.ensure();
  hideAllScreens();
  const name = sanitizeName(settings.name, 'Người chơi');
  setMenuStatus('');
  game.startSolo(name, settings.difficulty);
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
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  const action = btn.dataset.action;
  switch (action) {
    case 'play':
      startSolo();
      break;
    case 'lan':
      syncSettingsUI();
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
  if ($('#menu').classList.contains('active')) {
    e.preventDefault();
    startSolo();
  }
});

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
