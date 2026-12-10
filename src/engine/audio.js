/**
 * Âm thanh được tổng hợp hoàn toàn bằng WebAudio để game không phụ thuộc file ngoài.
 * Mỗi loại súng có tông, độ ồn và tiếng nổ riêng.
 */
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.comp = null;
    this.noiseBuffer = null;
    this.volume = 0.7;
    this.muted = false;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.comp = this.ctx.createDynamicsCompressor();
    this.comp.threshold.value = -16;
    this.comp.knee.value = 18;
    this.comp.ratio.value = 8;
    this.comp.attack.value = 0.002;
    this.comp.release.value = 0.22;
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(this.comp);
    this.comp.connect(this.ctx.destination);

    const len = Math.floor(this.ctx.sampleRate * 1.2);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buffer;
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.master) this.master.gain.value = this.muted ? 0 : this.volume;
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : this.volume;
  }

  route(pan = 0, gainMul = 1) {
    const g = this.ctx.createGain();
    g.gain.value = gainMul;
    if (pan !== 0 && this.ctx.createStereoPanner) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      g.connect(p);
      p.connect(this.master);
    } else {
      g.connect(this.master);
    }
    return g;
  }

  noise({ dur = 0.2, gain = 0.5, freq = 1200, q = 0.8, type = 'bandpass', pan = 0, attack = 0.002, delay = 0 }) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(gain, t0 + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(env);
    env.connect(this.route(pan));
    src.start(t0, Math.random() * 0.4);
    src.stop(t0 + dur + 0.05);
  }

  tone({ freq = 140, dur = 0.2, gain = 0.3, type = 'sine', pan = 0, delay = 0, slideTo = null }) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(gain, t0 + 0.005);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(env);
    env.connect(this.route(pan));
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  shot(def, { pan = 0, distance = 0, self = true } = {}) {
    if (!this.ctx) return;
    const s = def.sound;
    const atten = self ? 1 : Math.max(0.08, 1 - distance / 85);
    const lowpass = self ? 20000 : 2600;
    const base = s.gain * atten;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.playbackRate.value = 0.9 + Math.random() * 0.2;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'lowpass';
    bp.frequency.value = lowpass;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 90;
    const env = this.ctx.createGain();
    const t0 = this.ctx.currentTime;
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(base, t0 + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + s.noise + 0.16);
    src.connect(bp);
    bp.connect(hp);
    hp.connect(env);
    env.connect(this.route(pan));
    src.start(t0, Math.random() * 0.3);
    src.stop(t0 + s.noise + 0.25);

    this.tone({ freq: s.tone, dur: 0.16, gain: base * 0.55, type: 'triangle', pan });
    if (s.crack > 0) {
      this.noise({
        dur: 0.05,
        gain: base * 0.5 * s.crack,
        freq: 3200,
        q: 1.4,
        type: 'bandpass',
        pan,
      });
    }
  }

  explosion({ pan = 0, distance = 0 } = {}) {
    if (!this.ctx) return;
    const atten = Math.max(0.15, 1 - distance / 90);
    this.noise({ dur: 0.9, gain: 0.9 * atten, freq: 420, q: 0.6, type: 'lowpass', pan, attack: 0.01 });
    this.noise({ dur: 0.35, gain: 0.5 * atten, freq: 1800, q: 0.7, type: 'bandpass', pan });
    this.tone({ freq: 58, slideTo: 30, dur: 0.7, gain: 0.5 * atten, type: 'sine', pan });
  }

  reloadStart(def) {
    if (!this.ctx) return;
    this.noise({ dur: 0.06, gain: 0.22, freq: 2400, q: 2, pan: 0 });
    this.noise({ dur: 0.08, gain: 0.2, freq: 900, q: 1, pan: 0, delay: Math.min(0.5, def.reloadTime * 0.45) });
  }

  reloadEnd() {
    if (!this.ctx) return;
    this.noise({ dur: 0.05, gain: 0.3, freq: 3200, q: 2.4 });
    this.tone({ freq: 300, dur: 0.08, gain: 0.12, type: 'square' });
  }

  empty() {
    this.noise({ dur: 0.03, gain: 0.18, freq: 4200, q: 3 });
  }

  hitmarker(kill = false) {
    if (!this.ctx) return;
    this.tone({ freq: kill ? 1450 : 980, dur: 0.06, gain: 0.13, type: 'square' });
    if (kill) this.tone({ freq: 1900, dur: 0.09, gain: 0.1, type: 'square', delay: 0.06 });
  }

  hurt() {
    if (!this.ctx) return;
    this.noise({ dur: 0.16, gain: 0.28, freq: 500, q: 0.8, type: 'lowpass' });
    this.tone({ freq: 160, slideTo: 90, dur: 0.18, gain: 0.16, type: 'triangle' });
  }

  footstep(sprint = false) {
    if (!this.ctx) return;
    this.noise({
      dur: 0.07,
      gain: sprint ? 0.09 : 0.055,
      freq: 340 + Math.random() * 160,
      q: 1.2,
      type: 'lowpass',
      pan: (Math.random() - 0.5) * 0.3,
    });
  }

  jump() {
    this.noise({ dur: 0.05, gain: 0.05, freq: 700, q: 1 });
  }

  death() {
    if (!this.ctx) return;
    this.tone({ freq: 220, slideTo: 70, dur: 0.6, gain: 0.2, type: 'sawtooth' });
    this.noise({ dur: 0.4, gain: 0.2, freq: 300, q: 0.6, type: 'lowpass' });
  }

  launch() {
    this.noise({ dur: 0.25, gain: 0.4, freq: 600, q: 0.9, type: 'lowpass' });
    this.tone({ freq: 140, slideTo: 300, dur: 0.18, gain: 0.2, type: 'sawtooth' });
  }

  uiClick() {
    this.tone({ freq: 880, dur: 0.05, gain: 0.05, type: 'square' });
  }
}
