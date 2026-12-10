import { createClient } from '@supabase/supabase-js';

const CONFIG_KEY = 'wa_supabase_config';
const LOCAL_KEY = 'wa_local_leaderboard';

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export class DataService {
  constructor() {
    this.client = null;
    this.ready = false;
    this.initPromise = null;
    this.lastError = '';
    this.config = this._loadConfig();
    this.userId = null;
  }

  _loadConfig() {
    const stored = readJson(CONFIG_KEY, {});
    const url = (import.meta.env.VITE_SUPABASE_URL || stored.url || '').trim();
    const key = (import.meta.env.VITE_SUPABASE_ANON_KEY || stored.key || '').trim();
    return { url, key };
  }

  get configured() {
    return Boolean(this.config.url && this.config.key);
  }

  saveConfig(url, key) {
    this.config = { url: String(url || '').trim(), key: String(key || '').trim() };
    localStorage.setItem(CONFIG_KEY, JSON.stringify(this.config));
    this.client = null;
    this.ready = false;
    this.initPromise = null;
    this.userId = null;
  }

  async ensure() {
    if (!this.configured) {
      throw new Error('Chưa cấu hình Supabase URL và anon key');
    }
    if (this.ready) return this.client;
    if (!this.initPromise) {
      this.initPromise = this._init().catch((err) => {
        this.initPromise = null;
        throw err;
      });
    }
    await this.initPromise;
    return this.client;
  }

  async _init() {
    this.client = createClient(this.config.url, this.config.key, {
      auth: { persistSession: true, autoRefreshToken: true },
    });
    const { data, error } = await this.client.auth.getSession();
    if (error) throw error;
    let session = data.session;
    if (!session) {
      const res = await this.client.auth.signInAnonymously();
      if (res.error) throw res.error;
      session = res.data.session;
    }
    this.userId = session?.user?.id || null;
    this.ready = true;
  }

  async saveMatch({ name, kills, deaths, mode, durationSec }) {
    const entry = {
      name,
      kills,
      deaths,
      score: kills * 100,
      mode,
      at: Date.now(),
    };
    this._saveLocal(entry);
    if (!this.configured) {
      return { ok: true, online: false, message: 'Đã lưu vào bảng xếp hạng trên máy này' };
    }
    try {
      const client = await this.ensure();
      const { data: match, error: matchErr } = await client
        .from('matches')
        .insert({ mode, duration_sec: Math.max(0, Math.round(durationSec)) })
        .select('id')
        .single();
      if (matchErr) throw matchErr;
      const { error: mpErr } = await client.from('match_players').insert({
        match_id: match.id,
        user_id: this.userId,
        display_name: name,
        kills,
        deaths,
        score: kills * 100,
      });
      if (mpErr) throw mpErr;
      return { ok: true, online: true, message: 'Đã lưu kết quả lên Supabase' };
    } catch (err) {
      this.lastError = err.message || String(err);
      return {
        ok: true,
        online: false,
        message: `Không gửi được lên Supabase (${this.lastError}). Đã lưu cục bộ.`,
      };
    }
  }

  async topPlayers(limit = 20) {
    if (!this.configured) throw new Error('Chưa cấu hình Supabase');
    const client = await this.ensure();
    const { data, error } = await client.rpc('top_players', { lim: limit });
    if (error) throw error;
    return (data || []).map((row) => ({
      name: row.display_name,
      kills: Number(row.kills) || 0,
      deaths: Number(row.deaths) || 0,
      matches: Number(row.matches) || 0,
      score: Number(row.score) || 0,
    }));
  }

  _saveLocal(entry) {
    const list = readJson(LOCAL_KEY, []);
    const existing = list.find((e) => e.name.toLowerCase() === entry.name.toLowerCase());
    if (existing) {
      existing.kills += entry.kills;
      existing.deaths += entry.deaths;
      existing.score += entry.score;
      existing.matches = (existing.matches || 1) + 1;
      existing.at = entry.at;
    } else {
      list.push({ ...entry, matches: 1 });
    }
    list.sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
    localStorage.setItem(LOCAL_KEY, JSON.stringify(list.slice(0, 50)));
  }

  localLeaderboard() {
    return readJson(LOCAL_KEY, []).map((e) => ({
      name: e.name,
      kills: e.kills,
      deaths: e.deaths,
      matches: e.matches || 1,
      score: e.score,
    }));
  }
}

export const dataService = new DataService();
