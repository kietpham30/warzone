const ENV_WS = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_WS_URL) || '';

export function normalizeAddress(raw) {
  let addr = String(raw || '').trim();
  if (!addr || /^auto$/i.test(addr)) {
    addr = ENV_WS;
    if (!addr) {
      if (location.protocol === 'https:') return `wss://${location.host}`;
      const host = location.hostname || '127.0.0.1';
      return `ws://${host}:8787`;
    }
  }
  if (/^wss?:\/\//i.test(addr)) return addr;
  if (/^https?:\/\//i.test(addr)) return addr.replace(/^http/i, 'ws');
  if (addr.includes('/')) addr = addr.split('/')[0];
  if (!/:\d+$/.test(addr)) addr = `${addr}:8787`;
  return `ws://${addr}`;
}

export class NetworkClient {
  constructor(handlers = {}) {
    this.h = handlers;
    this.ws = null;
    this.id = null;
    this.closed = true;
    this.name = '';
    this.url = '';
    this.room = null;
  }

  connect(address, name, options = {}) {
    this.name = name;
    return new Promise((resolve, reject) => {
      let settled = false;
      const url = normalizeAddress(address);
      this.url = url;
      let ws;
      try {
        ws = new WebSocket(url);
      } catch {
        reject(new Error(`Địa chỉ không hợp lệ: ${url}`));
        return;
      }
      this.ws = ws;

      const timeout = setTimeout(() => {
        if (settled) return;
        settled = true;
        try {
          ws.close();
        } catch {}
        reject(new Error(`Hết thời gian kết nối tới ${url}`));
      }, 8000);

      ws.onopen = () => {
        this.closed = false;
        this._send({
          t: options.create ? 'create' : 'join',
          name,
          room: options.room || undefined,
          password: options.password || undefined,
          map: options.create ? options.map || undefined : undefined,
        });
      };

      ws.onmessage = (ev) => {
        let msg;
        try {
          msg = JSON.parse(ev.data);
        } catch {
          return;
        }
        if (msg.t === 'welcome') {
          this.id = msg.id;
          this.room = msg.room || null;
          if (!settled) {
            settled = true;
            clearTimeout(timeout);
            resolve(msg);
          }
        } else if (msg.t === 'error' && !settled) {
          settled = true;
          clearTimeout(timeout);
          reject(new Error(msg.message || 'Máy chủ từ chối kết nối'));
          return;
        }
        this._dispatch(msg);
      };

      ws.onerror = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        reject(new Error(`Không kết nối được tới ${url}. Kiểm tra máy chủ online hoặc địa chỉ LAN.`));
      };

      ws.onclose = () => {
        this.closed = true;
        clearTimeout(timeout);
        if (!settled) {
          settled = true;
          reject(new Error('Máy chủ đã đóng kết nối'));
          return;
        }
        this.h.onClose?.();
      };
    });
  }

  _dispatch(msg) {
    switch (msg.t) {
      case 'welcome':
        this.h.onWelcome?.(msg);
        break;
      case 'players':
      case 'scores':
        this.h.onPlayers?.(msg.players || []);
        break;
      case 'state':
        this.h.onState?.(msg);
        break;
      case 'fire':
        this.h.onFire?.(msg);
        break;
      case 'kill':
        this.h.onKill?.(msg);
        break;
      case 'hp':
        this.h.onHp?.(msg.hp);
        break;
      case 'respawn':
        this.h.onRespawn?.(msg.id);
        break;
      case 'left':
        this.h.onPlayers?.(null, msg.id);
        break;
      case 'toast':
        this.h.onToast?.(msg.message);
        break;
      default:
        break;
    }
  }

  _send(obj) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(obj));
    }
  }

  sendState(pos, yaw, weaponId, hp, alive) {
    this._send({
      t: 'state',
      p: [Math.round(pos.x * 100) / 100, Math.round(pos.y * 100) / 100, Math.round(pos.z * 100) / 100],
      y: Math.round(yaw * 1000) / 1000,
      w: weaponId,
      hp: Math.round(hp),
      a: alive ? 1 : 0,
    });
  }

  sendFire(origin, dir, weaponId) {
    this._send({
      t: 'fire',
      o: [origin.x, origin.y, origin.z].map((v) => Math.round(v * 100) / 100),
      d: [dir.x, dir.y, dir.z].map((v) => Math.round(v * 1000) / 1000),
      w: weaponId,
    });
  }

  sendHit(targetId, dmg, weaponId, headshot) {
    this._send({ t: 'hit', target: targetId, dmg: Math.round(dmg), w: weaponId, head: headshot ? 1 : 0 });
  }

  sendRespawn() {
    this._send({ t: 'respawn' });
  }

  disconnect() {
    if (this.ws) {
      try {
        this.ws.close();
      } catch {}
    }
    this.ws = null;
    this.closed = true;
    this.id = null;
  }
}
