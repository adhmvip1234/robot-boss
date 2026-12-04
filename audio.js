/* Robot Rush - all sound synthesized in the browser (no audio files to download) */
export class Sfx {
  constructor() { this.ctx = null; this.on = true; this.musicOn = true; this.ready = false; this._t = 0; this._step = 0; }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = new AC(); this.ctx = c;
    this.master = c.createGain(); this.master.gain.value = 0.85;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 12; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.16;
    this.master.connect(comp); comp.connect(c.destination);
    this.sfxBus = c.createGain(); this.sfxBus.gain.value = 1; this.sfxBus.connect(this.master);
    this.musBus = c.createGain(); this.musBus.gain.value = 0.0; this.musBus.connect(this.master);
    // white noise buffer, reused by every noise-based effect
    const n = c.sampleRate * 2, buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
    // short metallic ring used by clanks
    this.ready = true;
    this.setMusic(this.musicOn);
    if (this.musicOn) this.startMusic();
  }

  setOn(v) { this.on = v; if (this.master) this.master.gain.value = v ? 0.85 : 0; }
  setMusic(v) { this.musicOn = v; if (this.musBus) this.musBus.gain.value = v ? 0.5 : 0; if (v && this.ready) this.startMusic(); }

  _noise(dur, type, f0, f1, q, gain, delay = 0) {
    if (!this.ready || !this.on) return;
    const c = this.ctx, t = c.currentTime + delay;
    const src = c.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const flt = c.createBiquadFilter(); flt.type = type; flt.Q.value = q;
    flt.frequency.setValueAtTime(f0, t); flt.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    src.connect(flt); flt.connect(g); g.connect(this.sfxBus); src.start(t); src.stop(t + dur + 0.02);
  }

  _tone(f0, f1, dur, type, gain, delay = 0, bus) {
    if (!this.ready || !this.on) return;
    const c = this.ctx, t = c.currentTime + delay;
    const o = c.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + Math.min(0.02, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(bus || this.sfxBus); o.start(t); o.stop(t + dur + 0.02);
  }

  /* ---- game sounds ---- */
  shoot() { this._noise(0.13, 'bandpass', 2600, 500, 1.1, 0.5); this._tone(320, 70, 0.1, 'square', 0.16); }
  enemyShoot() { this._noise(0.12, 'bandpass', 1500, 380, 1.4, 0.24); this._tone(220, 60, 0.1, 'sawtooth', 0.08); }
  gatling() { this._noise(0.07, 'bandpass', 3000, 900, 0.9, 0.34); this._tone(260, 90, 0.06, 'square', 0.1); }
  hit() { this._tone(1800, 900, 0.08, 'triangle', 0.13); this._noise(0.07, 'highpass', 3200, 1400, 0.7, 0.2); }
  explode(big) {
    const s = big ? 1.9 : 1;
    this._noise(0.55 * s, 'lowpass', 1800, 90, 0.9, 0.85);
    this._tone(150 * (big ? 0.7 : 1), 32, 0.5 * s, 'sine', 0.5);
    this._noise(0.16, 'highpass', 2600, 700, 0.6, 0.3, 0.02);
  }
  step(heavy) { this._tone(heavy ? 90 : 130, 40, heavy ? 0.16 : 0.1, 'sine', heavy ? 0.3 : 0.14); this._noise(0.07, 'lowpass', 700, 160, 0.7, heavy ? 0.22 : 0.1); }
  hurt() { this._tone(420, 120, 0.22, 'sawtooth', 0.22); this._noise(0.2, 'lowpass', 1200, 200, 0.8, 0.3); }
  bossRoar() {
    this._tone(120, 42, 1.1, 'sawtooth', 0.42); this._tone(178, 58, 1.0, 'square', 0.16);
    this._noise(0.9, 'lowpass', 900, 120, 1.2, 0.34);
  }
  lock() { this._tone(1200, 1600, 0.05, 'square', 0.07); }
  ui() { this._tone(700, 900, 0.05, 'triangle', 0.12); }
  wave() { [523, 659, 784].forEach((f, i) => this._tone(f, f, 0.16, 'triangle', 0.16, i * 0.1)); }
  over() { [440, 349, 262, 196].forEach((f, i) => this._tone(f, f * 0.99, 0.3, 'sawtooth', 0.16, i * 0.16)); }
  pickup() { [660, 880, 1320].forEach((f, i) => this._tone(f, f, 0.1, 'square', 0.12, i * 0.06)); }
  titan() { this._tone(80, 240, 0.6, 'sawtooth', 0.3); this._noise(0.5, 'bandpass', 600, 2400, 1.5, 0.24); }

  /* ---- music bed: 4-bar loop, kick / snare / bass / arp ---- */
  startMusic() {
    if (!this.ready || this._musicTimer) return;
    this.bpm = 108; this._step = 0;
    const spb = 60 / this.bpm / 4; // 16th
    this._musicTimer = setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const ahead = this.ctx.currentTime + 0.1;
      while (this._t < ahead) { this._playStep(this._step, this._t); this._step = (this._step + 1) % 64; this._t += spb; }
    }, 40);
    this._t = this.ctx.currentTime + 0.12;
  }

  _playStep(i, t) {
    if (!this.musicOn || !this.on) return;
    const c = this.ctx, bus = this.musBus;
    const bass = [55, 55, 65.4, 55, 49, 49, 58.3, 65.4];
    const arp = [440, 523, 659, 523, 587, 494, 440, 392];
    const at = (o, g) => { o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.4); };
    const env = (gain, dur, d) => { const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0006, t + dur); return g; };
    if (i % 4 === 0 || i === 14) { // kick
      const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
      at(o, env(0.5, 0.16));
    }
    if (i % 8 === 4) { // snare
      const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 0.8;
      const g = env(0.2, 0.12); s.connect(f); f.connect(g); g.connect(bus); s.start(t); s.stop(t + 0.14);
    }
    if (i % 2 === 0) { // hats
      const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
      const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 6500;
      const g = env(i % 4 === 2 ? 0.05 : 0.028, 0.05); s.connect(f); f.connect(g); g.connect(bus); s.start(t); s.stop(t + 0.06);
    }
    if (i % 4 === 0) { // bass
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(bass[(i / 4) % 8], t);
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(700, t); f.frequency.exponentialRampToValueAtTime(180, t + 0.22);
      const g = env(0.26, 0.3); o.connect(f); f.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.32);
    }
    if (i % 8 === 6 || i % 16 === 3) { // lead stab
      const o = c.createOscillator(); o.type = 'square'; o.frequency.setValueAtTime(arp[(i / 2) % 8], t);
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2200;
      const g = env(0.06, 0.2); o.connect(f); f.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.22);
    }
  }
}
