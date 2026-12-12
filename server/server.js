import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '..', 'dist');
const PORT = Number(process.env.PORT) || 8787;
const hasBuild = fs.existsSync(path.join(DIST_DIR, 'index.html'));

const players = new Map();
const rooms = new Map();
let nextId = 1;

const MAX_ROOM_PLAYERS = 16;
const MAX_ROOMS = 200;
const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAP_IDS = new Set(['industrial', 'desert', 'urban', 'harbor', 'fortress']);

function sanitizeMap(raw) {
  const id = String(raw || '').toLowerCase();
  return MAP_IDS.has(id) ? id : 'industrial';
}

function makeRoomCode() {
  for (let tries = 0; tries < 50; tries++) {
    let code = '';
    for (let i = 0; i < 4; i++) code += ROOM_ALPHABET[Math.floor(Math.random() * ROOM_ALPHABET.length)];
    if (!rooms.has(code)) return code;
  }
  return `R${Date.now().toString(36).toUpperCase().slice(-4)}`;
}

function cleanRoomCode(raw) {
  return String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

function sanitizePassword(raw) {
  return String(raw || '').slice(0, 32);
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webmanifest': 'application/manifest+json',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.map': 'application/json',
};

function lanAddresses() {
  const out = [];
  const ifaces = os.networkInterfaces();
  for (const list of Object.values(ifaces)) {
    for (const iface of list || []) {
      if (iface.family === 'IPv4' && !iface.internal) out.push(iface.address);
    }
  }
  return out;
}

function publicPlayers(room) {
  return [...room.players.values()].map((p) => ({
    id: p.id,
    name: p.name,
    kills: p.kills,
    deaths: p.deaths,
    hp: p.hp,
    alive: p.alive,
  }));
}

function send(ws, obj) {
  try {
    if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(obj));
  } catch {}
}

function broadcast(room, obj, excludeId = null) {
  for (const p of room.players.values()) {
    if (p.id === excludeId) continue;
    send(p.ws, obj);
  }
}

function sanitizeName(raw, fallback) {
  const clean = String(raw || '')
    .replace(/[<>&"'`\u0000-\u001f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 16);
  return clean || fallback;
}

function serveStatic(req, res) {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  let filePath = path.join(DIST_DIR, urlPath === '/' ? 'index.html' : urlPath);
  if (!filePath.startsWith(DIST_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
  }
  try {
    const data = fs.readFileSync(filePath);
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
    });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end('Not found');
  }
}

function statusPage() {
  const ips = lanAddresses();
  const ipRows = (ips.length ? ips : ['127.0.0.1'])
    .map(
      (ip) => `
      <div class="row">
        <span class="ip">${ip}</span>
        ${hasBuild ? `<a class="btn" href="http://${ip}:${PORT}/">Mở game</a>` : ''}
      </div>`
    )
    .join('');
  return `<!doctype html>
<html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Warzone Arena – Máy chủ LAN</title>
<style>
  body{margin:0;min-height:100vh;display:grid;place-items:center;background:#070a0d;color:#e7edf2;
    font-family:'Segoe UI',system-ui,sans-serif;background-image:radial-gradient(ellipse at 50% 0%,rgba(255,90,31,.18),transparent 60%)}
  .card{width:min(680px,92vw);background:rgba(12,17,22,.92);border:1px solid rgba(255,255,255,.12);padding:34px}
  h1{font-size:26px;letter-spacing:3px;margin:0 0 6px;font-weight:800}
  h1 b{color:#ff5a1f}
  .sub{color:#90a0ad;margin:0 0 22px;font-size:14px}
  .status{display:inline-flex;align-items:center;gap:8px;font-size:13px;color:#35d07f;margin-bottom:20px}
  .dot{width:9px;height:9px;border-radius:50%;background:#35d07f;box-shadow:0 0 10px #35d07f}
  .row{display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid rgba(255,255,255,.08)}
  .ip{font-family:ui-monospace,Menlo,monospace;font-size:16px;color:#ffb703}
  .btn{margin-left:auto;background:#ff5a1f;color:#fff;text-decoration:none;padding:8px 16px;font-weight:700;font-size:13px;letter-spacing:1px}
  .btn:hover{background:#ff7d44}
  code{background:rgba(255,255,255,.08);padding:2px 7px;border-radius:4px;font-size:13px}
  .hint{margin-top:20px;font-size:13px;color:#90a0ad;line-height:1.7}
  .players{margin-top:18px;font-size:14px}
</style></head>
<body>
  <div class="card">
    <h1>WARZONE <b>ARENA</b></h1>
    <p class="sub">Máy chủ LAN đang chạy trên cổng ${PORT}. Mọi người trong cùng mạng WiFi/dây LAN đều có thể vào chơi.</p>
    <div class="status"><span class="dot"></span> Online · ${players.size} người trong ${rooms.size} phòng</div>
    ${hasBuild ? '<p class="sub">Vào game trực tiếp tại một trong các địa chỉ:</p>' : ''}
    ${hasBuild ? ipRows : '<p class="sub">Chưa có bản build. Chạy <code>npm run build</code> để máy chủ này phục vụ luôn game, hoặc mở game bằng <code>npm run dev</code> rồi vào tab Chơi LAN và nhập:</p>' + ipRows.replaceAll('<a class="btn"', '<span') + ''}
    <div class="hint">
      ${hasBuild ? '' : 'Địa chỉ máy chủ cho mục <b>Chơi LAN</b> trong game: <code>' + (lanAddresses()[0] || '127.0.0.1') + ':' + PORT + '</code><br>'}
      Kiểm tra tường lửa của hệ điều hành nếu máy khác không kết nối được (mở cổng ${PORT} TCP).
      Tối đa ${MAX_ROOM_PLAYERS} người mỗi phòng.
    </div>
    <div class="players" id="players"></div>
  </div>
  <script>
    async function tick(){
      try{
        const r = await fetch('/api/info');
        const d = await r.json();
        const el = document.getElementById('players');
        el.innerHTML = d.roomList.length
          ? '<b>Phòng đang mở:</b> ' + d.roomList.map(r => r.code + ' (' + r.players + '/' + r.max + (r.map ? ', ' + r.map : '') + (r.locked ? ', có mật khẩu' : '') + ')').join(' · ')
          : '<span style="color:#90a0ad">Chưa có phòng nào. Hãy là người tạo phòng đầu tiên!</span>';
      }catch{}
    }
    tick(); setInterval(tick, 3000);
  </script>
</body></html>`;
}

const server = http.createServer((req, res) => {
  const url = (req.url || '/').split('?')[0];
  if (url === '/api/info') {
    const roomList = [...rooms.values()].map((r) => ({
      code: r.code,
      players: r.players.size,
      max: MAX_ROOM_PLAYERS,
      locked: !!r.password,
      map: r.map || 'industrial',
    }));
    const body = JSON.stringify({
      name: 'Warzone Arena',
      port: PORT,
      ips: lanAddresses(),
      players: players.size,
      rooms: rooms.size,
      roomList,
      maxPlayers: MAX_ROOM_PLAYERS,
      hasBuild,
    });
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
    });
    res.end(body);
    return;
  }
  if (hasBuild) {
    serveStatic(req, res);
    return;
  }
  if (url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, players: players.size }));
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(statusPage());
});

const wss = new WebSocketServer({ server });

wss.on('connection', (ws) => {
  ws.isAlive = true;
  ws.playerId = null;
  ws.msgCount = 0;
  ws.msgTimer = setInterval(() => {
    ws.msgCount = 0;
  }, 1000);
  ws.on('pong', () => {
    ws.isAlive = true;
  });

  ws.on('message', (raw) => {
    ws.msgCount++;
    if (ws.msgCount > 90) return;
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }
    if (!msg || typeof msg.t !== 'string') return;

    if (msg.t === 'join' || msg.t === 'create') {
      if (ws.playerId) return;
      let room;
      if (msg.t === 'create') {
        if (rooms.size >= MAX_ROOMS) {
          send(ws, { t: 'error', message: 'Máy chủ đã đạt giới hạn số phòng, thử lại sau.' });
          setTimeout(() => ws.close(), 50);
          return;
        }
        const code = makeRoomCode();
        room = {
          code,
          password: sanitizePassword(msg.password),
          map: sanitizeMap(msg.map),
          players: new Map(),
          createdAt: Date.now(),
        };
        rooms.set(code, room);
      } else {
        const code = msg.room ? cleanRoomCode(msg.room) : 'LAN';
        room = rooms.get(code);
        if (!room && !msg.room) {
          room = { code: 'LAN', password: '', map: 'industrial', players: new Map(), createdAt: Date.now() };
          rooms.set('LAN', room);
        }
        if (!room) {
          send(ws, { t: 'error', message: 'Phòng không tồn tại hoặc đã đóng.' });
          setTimeout(() => ws.close(), 50);
          return;
        }
        if (room.password && room.password !== sanitizePassword(msg.password)) {
          send(ws, { t: 'error', message: 'Sai mật khẩu phòng.' });
          setTimeout(() => ws.close(), 50);
          return;
        }
      }
      if (room.players.size >= MAX_ROOM_PLAYERS) {
        send(ws, { t: 'error', message: `Phòng đã đầy (${MAX_ROOM_PLAYERS} người).` });
        setTimeout(() => ws.close(), 50);
        return;
      }
      const name = sanitizeName(msg.name, `Người chơi ${nextId}`);
      const id = `p${nextId++}`;
      const player = {
        id,
        ws,
        name,
        room,
        kills: 0,
        deaths: 0,
        hp: 100,
        alive: true,
        lastState: null,
        lastFire: 0,
        lastHit: 0,
      };
      players.set(id, player);
      room.players.set(id, player);
      ws.playerId = id;
      send(ws, {
        t: 'welcome',
        id,
        name,
        room: room.code,
        map: room.map || 'industrial',
        players: publicPlayers(room),
        maxPlayers: MAX_ROOM_PLAYERS,
      });
      broadcast(room, { t: 'players', players: publicPlayers(room) });
      broadcast(room, { t: 'toast', message: `${name} đã vào phòng` }, id);
      console.log(`[+] ${name} (${id}) vào phòng ${room.code} — ${room.players.size}/${MAX_ROOM_PLAYERS}`);
      return;
    }

    const me = ws.playerId ? players.get(ws.playerId) : null;
    if (!me) return;

    if (msg.t === 'state') {
      if (!Array.isArray(msg.p) || msg.p.length !== 3) return;
      const p = msg.p.map(Number);
      if (!p.every((v) => Number.isFinite(v) && Math.abs(v) < 600)) return;
      const yaw = Number(msg.y);
      if (!Number.isFinite(yaw)) return;
      const hp = Number.isFinite(Number(msg.hp)) ? Math.max(0, Math.min(100, Number(msg.hp))) : me.hp;
      const alive = msg.a === 1 || msg.a === true;
      me.hp = hp;
      me.alive = alive;
      me.lastState = { p, y: yaw, w: typeof msg.w === 'string' ? msg.w.slice(0, 20) : '', hp, a: alive };
      broadcast(
        me.room,
        {
          t: 'state',
          id: me.id,
          p,
          y: yaw,
          w: me.lastState.w,
          hp,
          a: alive,
        },
        me.id,
      );
      return;
    }

    if (msg.t === 'fire') {
      const now = performance.now();
      if (now - me.lastFire < 10) return;
      me.lastFire = now;
      if (!Array.isArray(msg.o) || !Array.isArray(msg.d)) return;
      const o = msg.o.map(Number).map((v) => (Number.isFinite(v) ? v : 0));
      const d = msg.d.map(Number).map((v) => (Number.isFinite(v) ? v : 0));
      broadcast(
        me.room,
        {
          t: 'fire',
          id: me.id,
          o,
          d,
          w: typeof msg.w === 'string' ? msg.w.slice(0, 20) : 'rifle',
        },
        me.id,
      );
      return;
    }

    if (msg.t === 'hit') {
      const now = performance.now();
      if (now - me.lastHit < 18) return;
      me.lastHit = now;
      const target = players.get(String(msg.target));
      if (!target || target.room !== me.room || !target.alive || !me.alive) return;
      const dmg = Math.max(1, Math.min(140, Number(msg.dmg) || 0));
      target.hp = Math.max(0, target.hp - dmg);
      send(target.ws, { t: 'hp', hp: target.hp });
      if (target.hp <= 0) {
        target.alive = false;
        me.kills += 1;
        target.deaths += 1;
        broadcast(me.room, {
          t: 'kill',
          killerId: me.id,
          killerName: me.name,
          victimId: target.id,
          victimName: target.name,
          weapon: typeof msg.w === 'string' ? msg.w.slice(0, 20) : 'rifle',
          headshot: msg.head === 1 || msg.head === true,
        });
        broadcast(me.room, { t: 'players', players: publicPlayers(me.room) });
        console.log(`[x] ${me.name} hạ ${target.name}`);
      }
      return;
    }

    if (msg.t === 'respawn') {
      me.hp = 100;
      me.alive = true;
      send(me.ws, { t: 'hp', hp: 100 });
      broadcast(me.room, { t: 'respawn', id: me.id });
      return;
    }
  });

  ws.on('close', () => {
    clearInterval(ws.msgTimer);
    if (!ws.playerId) return;
    const player = players.get(ws.playerId);
    players.delete(ws.playerId);
    if (!player) return;
    player.room.players.delete(player.id);
    broadcast(player.room, { t: 'left', id: player.id });
    broadcast(player.room, { t: 'players', players: publicPlayers(player.room) });
    console.log(`[-] ${player.name} rời phòng ${player.room.code} — ${player.room.players.size}/${MAX_ROOM_PLAYERS}`);
    if (player.room.players.size === 0) {
      rooms.delete(player.room.code);
      console.log(`[~] Phòng ${player.room.code} đã đóng`);
    }
  });

  ws.on('error', () => {});
});

const pingTimer = setInterval(() => {
  for (const ws of wss.clients) {
    if (ws.isAlive === false) {
      ws.terminate();
      continue;
    }
    ws.isAlive = false;
    try {
      ws.ping();
    } catch {}
  }
}, 30000);

setInterval(() => {
  for (const room of rooms.values()) {
    broadcast(room, { t: 'scores', players: publicPlayers(room) });
  }
}, 3000);

server.listen(PORT, '0.0.0.0', () => {
  const ips = lanAddresses();
  const pad = ' '.repeat(2);
  console.log('');
  console.log('  ╔══════════════════════════════════════════════════╗');
  console.log('  ║           WARZONE ARENA — LAN SERVER             ║');
  console.log('  ╚══════════════════════════════════════════════════╝');
  console.log(`  Cổng: ${PORT}   Tối đa: ${MAX_ROOM_PLAYERS} người/phòng   Build: ${hasBuild ? 'có (phục vụ game)' : 'chưa có'}`);
  console.log('');
  if (hasBuild) {
    console.log('  Mở game trong trình duyệt:');
    for (const ip of ips.length ? ips : ['127.0.0.1']) {
      console.log(`  ${pad}http://${ip}:${PORT}/`);
    }
    console.log('');
    console.log(`  Người chơi khác vào tab "Chơi LAN" và nhập: ${(ips[0] || '127.0.0.1')}:${PORT}`);
  } else {
    console.log('  Chạy game ở chế độ dev (npm run dev), sau đó:');
    for (const ip of ips.length ? ips : ['127.0.0.1']) {
      console.log(`  ${pad}Game:   http://${ip}:5173/`);
      console.log(`  ${pad}Server: ${ip}:${PORT}  ← nhập vào mục "Chơi LAN"`);
    }
    console.log('');
    console.log('  Mẹo: chạy "npm run build" để máy chủ này phục vụ luôn game.');
  }
  console.log('');
});

process.on('SIGINT', () => {
  clearInterval(pingTimer);
  console.log('\n  Đang tắt máy chủ LAN…');
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 500);
});
