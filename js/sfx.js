/* Каждый сам за себя — синтезированные звуки и боевая музыка (WebAudio, без файлов) */
(function (global) {
  'use strict';

  const NOTE = function (midi) { return 440 * Math.pow(2, (midi - 69) / 12); };
  const BPM_BATTLE = 126;
  const STEP_BATTLE = 60 / BPM_BATTLE / 2; // восьмая
  const BPM_MENU = 76;
  const STEP_MENU = 60 / BPM_MENU / 2;

  // боевой барабанный рисунок на 8 восьмых: K=бочка, T=том, -=пауза
  const DRUM = ['K', '-', 'k', '-', 'T', '-', 'k', 'T'];

  class Sfx {
    constructor() {
      this.ctx = null;
      this.started = false;
      this.muted = false;
      this.mode = 'off';
      this.musicStep = 0;
      this.nextTime = 0;
      this.paused = false;
      try { this.muted = localStorage.getItem('ksz_muted') === '1'; } catch (e) { /* ignore */ }
    }

    unlock() {
      if (this.started) {
        if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
        return;
      }
      const AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return;
      try {
        const ctx = new AC();
        this.ctx = ctx;
        this.started = true;
        this.master = ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.85;
        this.master.connect(ctx.destination);
        this.sfxBus = ctx.createGain();
        this.sfxBus.gain.value = 0.9;
        this.sfxBus.connect(this.master);
        this.musicBus = ctx.createGain();
        this.musicBus.gain.value = 0.55;
        this.musicBus.connect(this.master);
        const len = Math.floor(ctx.sampleRate * 1.5);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        this.noiseBuf = buf;
        this._startCrowd();
        this.nextTime = ctx.currentTime + 0.1;
      } catch (e) {
        console.warn('Аудио недоступно:', e);
      }
    }

    _startCrowd() {
      const ctx = this.ctx;
      // гул трибун: зацикленный шум через фильтр + медленное «дыхание»
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      src.loop = true;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 480;
      lp.Q.value = 0.4;
      const g = ctx.createGain();
      g.gain.value = 0.028;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.17;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 0.012;
      lfo.connect(lfoGain); lfoGain.connect(g.gain);
      src.connect(lp); lp.connect(g); g.connect(this.musicBus);
      src.start();
      lfo.start();
      this.crowdGain = g;
    }

    setMuted(m) {
      this.muted = m;
      try { localStorage.setItem('ksz_muted', m ? '1' : '0'); } catch (e) { /* ignore */ }
      if (this.master && this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.85, this.ctx.currentTime, 0.04);
    }

    toggleMute() { this.setMuted(!this.muted); return this.muted; }

    setMode(mode) {
      this.mode = mode;
      this.musicStep = 0;
      if (this.ctx) this.nextTime = this.ctx.currentTime + 0.08;
    }

    update() {
      if (!this.started || !this.ctx || this.mode === 'off' || this.paused) return;
      const ctx = this.ctx;
      if (ctx.state === 'suspended') return;
      if (this.nextTime < ctx.currentTime - 0.35) this.nextTime = ctx.currentTime + 0.05;
      const stepDur = this.mode === 'battle' ? STEP_BATTLE : STEP_MENU;
      let guard = 0;
      while (this.nextTime < ctx.currentTime + 0.22 && guard++ < 8) {
        if (this.mode === 'battle') this._battleStep(this.musicStep, this.nextTime);
        else this._menuStep(this.musicStep, this.nextTime);
        this.musicStep++;
        this.nextTime += stepDur;
      }
    }

    _battleStep(step, t) {
      const s = step % 8;
      const bar = Math.floor(step / 8) % 8;
      const dr = DRUM[s];
      if (dr === 'K') this._drum(t, 105, 42, 0.22, 0.22);
      else if (dr === 'k') this._drum(t, 85, 45, 0.14, 0.14);
      else if (dr === 'T') this._drum(t, 130, 70, 0.16, 0.16);
      if (s % 2 === 0) this._hat(t, s === 0 ? 0.035 : 0.022);
      // тревожный горн раз в 4 такта
      if (bar % 4 === 0 && s === 0) {
        this._horn(NOTE(50), t, 1.4, 0.07);
        this._horn(NOTE(53), t + 0.02, 1.4, 0.05);
      }
      if (bar % 4 === 3 && (s === 4 || s === 6)) this._horn(NOTE(57), t, 0.45, 0.05);
      // басовая пульсация
      if (s === 0 || s === 3) this._bass(NOTE(38), t, 0.28, 0.10);
    }

    _menuStep(step, t) {
      const s = step % 8;
      const melody = [62, 0, 69, 65, 0, 67, 64, 0];
      if (s === 0) this._pad(NOTE(50), t, STEP_MENU * 8, 0.035);
      if (melody[s]) this._pluck(NOTE(melody[s]), t, 0.07, 1.6);
      if (s === 4) this._pluck(NOTE(57), t, 0.04, 1.2);
      if (s === 2 || s === 6) this._hat(t, 0.012);
    }

    _drum(t, f0, f1, dur, vol) {
      if (!this.ctx) return;
      const ctx = this.ctx;
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur * 0.8);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      o.connect(g); g.connect(this.musicBus);
      o.start(t); o.stop(t + dur + 0.05);
      this._noise({ t: t, dur: dur * 0.5, vol: vol * 0.25, filter: 'lowpass', freq: 500, dest: this.musicBus });
    }

    _hat(t, vol) {
      this._noise({ t: t, dur: 0.05, vol: vol, filter: 'highpass', freq: 6500, dest: this.musicBus });
    }

    _horn(freq, t, dur, vol) {
      if (!this.ctx) return;
      const ctx = this.ctx;
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(freq, t);
      o.frequency.linearRampToValueAtTime(freq * 1.005, t + dur);
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(320, t);
      f.frequency.linearRampToValueAtTime(900, t + dur * 0.4);
      f.frequency.linearRampToValueAtTime(420, t + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.12);
      g.gain.setValueAtTime(vol, t + dur * 0.7);
      g.gain.linearRampToValueAtTime(0, t + dur);
      o.connect(f); f.connect(g); g.connect(this.musicBus);
      o.start(t); o.stop(t + dur + 0.05);
    }

    _bass(freq, t, dur, vol) {
      if (!this.ctx) return;
      const ctx = this.ctx;
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(freq, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      o.connect(g); g.connect(this.musicBus);
      o.start(t); o.stop(t + dur + 0.05);
    }

    _pad(freq, t, dur, vol) {
      if (!this.ctx) return;
      const ctx = this.ctx;
      for (let k = 0; k < 3; k++) {
        const o = ctx.createOscillator();
        o.type = k === 0 ? 'sine' : 'triangle';
        o.frequency.value = freq * (k === 0 ? 1 : (k === 1 ? 2 : 3)) * (k === 1 ? 1.003 : 1);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(vol / (k + 1), t + 0.6);
        g.gain.setValueAtTime(vol / (k + 1), t + dur - 0.3);
        g.gain.linearRampToValueAtTime(0, t + dur + 0.8);
        o.connect(g); g.connect(this.musicBus);
        o.start(t); o.stop(t + dur + 0.9);
      }
    }

    _pluck(freq, t, vol, dur) {
      if (!this.ctx) return;
      const ctx = this.ctx;
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = freq;
      const o2 = ctx.createOscillator();
      o2.type = 'sine';
      o2.frequency.value = freq * 2.005;
      const g = ctx.createGain();
      const g2 = ctx.createGain();
      g2.gain.value = 0.18;
      o.connect(g); o2.connect(g2); g2.connect(g); g.connect(this.musicBus);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      o.start(t); o2.start(t);
      o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
    }

    // ==================== базовые генераторы SFX ====================
    _tone(o) {
      if (!this.ctx) return;
      const ctx = this.ctx;
      const t = (o.t !== undefined ? o.t : ctx.currentTime + (o.delay || 0));
      const osc = ctx.createOscillator();
      osc.type = o.type || 'sine';
      osc.frequency.setValueAtTime(o.f0, t);
      if (o.f1 && o.f1 !== o.f0) {
        if (o.linear) osc.frequency.linearRampToValueAtTime(o.f1, t + o.dur);
        else osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.f1), t + o.dur);
      }
      const g = ctx.createGain();
      const vol = o.vol === undefined ? 0.2 : o.vol;
      const attack = o.attack === undefined ? 0.008 : o.attack;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + attack);
      g.gain.exponentialRampToValueAtTime(0.0008, t + o.dur);
      osc.connect(g); g.connect(this.sfxBus);
      osc.start(t); osc.stop(t + o.dur + 0.05);
    }

    _noise(o) {
      if (!this.ctx || !this.noiseBuf) return;
      const ctx = this.ctx;
      const t = (o.t !== undefined ? o.t : ctx.currentTime + (o.delay || 0));
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = o.filter || 'lowpass';
      f.frequency.setValueAtTime(o.freq || 1200, t);
      if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t + (o.dur || 0.2));
      f.Q.value = o.q || 0.7;
      const g = ctx.createGain();
      const vol = o.vol === undefined ? 0.1 : o.vol;
      const attack = o.attack === undefined ? 0.006 : o.attack;
      const dur = o.dur || 0.2;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + attack);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      src.connect(f); f.connect(g); g.connect(o.dest || this.sfxBus);
      src.start(t); src.stop(t + dur + 0.05);
    }

    _bell(freq, delay, vol, dur) {
      this._tone({ type: 'sine', f0: freq, dur: dur || 0.5, vol: vol || 0.14, delay: delay || 0 });
      this._tone({ type: 'sine', f0: freq * 2.01, dur: (dur || 0.5) * 0.6, vol: (vol || 0.14) * 0.35, delay: delay || 0 });
      this._tone({ type: 'sine', f0: freq * 3.02, dur: (dur || 0.5) * 0.4, vol: (vol || 0.14) * 0.14, delay: delay || 0 });
    }

    // ==================== игровые звуки ====================
    click() { this._tone({ type: 'sine', f0: 700, f1: 940, dur: 0.08, vol: 0.09 }); }
    hover() { this._tone({ type: 'sine', f0: 500, f1: 560, dur: 0.05, vol: 0.04 }); }

    deny() {
      this._tone({ type: 'square', f0: 160, f1: 120, dur: 0.16, vol: 0.07 });
      this._tone({ type: 'square', f0: 120, f1: 90, dur: 0.2, vol: 0.06, delay: 0.12 });
    }

    buy() {
      this._bell(NOTE(76), 0, 0.12, 0.5);
      this._bell(NOTE(81), 0.09, 0.12, 0.5);
      this._bell(NOTE(85), 0.18, 0.10, 0.7);
      this._noise({ dur: 0.4, vol: 0.04, filter: 'highpass', freq: 5000, attack: 0.1 });
    }

    swing(heavy) {
      this._noise({ dur: heavy ? 0.24 : 0.16, vol: heavy ? 0.10 : 0.07, filter: 'bandpass', freq: 420, f1: heavy ? 1500 : 1900, q: 1.1, attack: 0.05 });
    }

    hit(heavy) {
      this._tone({ type: 'sine', f0: heavy ? 150 : 190, f1: heavy ? 45 : 70, dur: heavy ? 0.28 : 0.16, vol: heavy ? 0.38 : 0.26, linear: true });
      this._noise({ dur: heavy ? 0.22 : 0.12, vol: heavy ? 0.16 : 0.10, filter: 'lowpass', freq: heavy ? 900 : 1500 });
      if (heavy) this._tone({ type: 'square', f0: 85, f1: 40, dur: 0.2, vol: 0.08, delay: 0.01 });
    }

    block() {
      this._tone({ type: 'square', f0: 1700, f1: 1400, dur: 0.06, vol: 0.07 });
      this._tone({ type: 'triangle', f0: 2400, f1: 2000, dur: 0.1, vol: 0.10 });
      this._noise({ dur: 0.1, vol: 0.07, filter: 'highpass', freq: 3200 });
    }

    arrow() {
      this._tone({ type: 'triangle', f0: 440, f1: 170, dur: 0.14, vol: 0.13 });
      this._noise({ dur: 0.12, vol: 0.05, filter: 'bandpass', freq: 2400, f1: 1200, q: 1.5 });
    }

    shell() {
      this._bell(NOTE(88), 0, 0.12, 0.45);
      this._bell(NOTE(92), 0.06, 0.11, 0.5);
      this._bell(NOTE(96), 0.12, 0.08, 0.6);
    }

    dodge() {
      this._noise({ dur: 0.22, vol: 0.09, filter: 'bandpass', freq: 500, f1: 1600, q: 1.0, attack: 0.04 });
    }

    special() {
      this._tone({ type: 'sawtooth', f0: 150, f1: 520, dur: 0.3, vol: 0.08, attack: 0.03 });
      this._tone({ type: 'sine', f0: 300, f1: 900, dur: 0.28, vol: 0.10, attack: 0.02 });
      this._noise({ dur: 0.35, vol: 0.07, filter: 'highpass', freq: 900, f1: 4000, attack: 0.1 });
    }

    slam() {
      this._tone({ type: 'sine', f0: 125, f1: 36, dur: 0.5, vol: 0.42, linear: true });
      this._noise({ dur: 0.45, vol: 0.20, filter: 'lowpass', freq: 700 });
    }

    quake() {
      this._tone({ type: 'sine', f0: 70, f1: 26, dur: 0.9, vol: 0.45, linear: true });
      this._tone({ type: 'triangle', f0: 55, f1: 30, dur: 0.8, vol: 0.15, delay: 0.04 });
      this._noise({ dur: 0.9, vol: 0.18, filter: 'lowpass', freq: 420, attack: 0.03 });
    }

    countTick() { this._tone({ type: 'sine', f0: 660, dur: 0.14, vol: 0.16 }); }
    countGo() {
      this._tone({ type: 'sine', f0: 990, dur: 0.4, vol: 0.2 });
      this._tone({ type: 'triangle', f0: 1320, dur: 0.3, vol: 0.08 });
      this.cheer(0.1);
    }

    fireball() {
      this._noise({ dur: 0.45, vol: 0.10, filter: 'bandpass', freq: 300, f1: 1600, q: 0.9, attack: 0.12 });
      this._tone({ type: 'sawtooth', f0: 110, f1: 260, dur: 0.35, vol: 0.07, attack: 0.05 });
      this._tone({ type: 'sine', f0: 320, f1: 180, dur: 0.3, vol: 0.09 });
    }

    fireballBoom() {
      this._tone({ type: 'sine', f0: 140, f1: 38, dur: 0.5, vol: 0.42, linear: true });
      this._noise({ dur: 0.55, vol: 0.24, filter: 'lowpass', freq: 1200, f1: 300, attack: 0.01 });
      this._noise({ dur: 0.25, vol: 0.08, filter: 'highpass', freq: 2500 });
    }

    heal() {
      const seq = [76, 79, 83, 88];
      for (let i = 0; i < seq.length; i++) this._bell(NOTE(seq[i]), i * 0.07, 0.11, 0.6);
      this._tone({ type: 'sine', f0: 523, f1: 1046, dur: 0.4, vol: 0.05, attack: 0.1 });
    }

    cheer(vol) {
      const v = vol === undefined ? 0.12 : vol;
      this._noise({ dur: 1.6, vol: v, filter: 'bandpass', freq: 900, q: 0.5, attack: 0.4 });
      this._noise({ dur: 1.2, vol: v * 0.5, filter: 'highpass', freq: 2400, attack: 0.5, delay: 0.1 });
    }

    victory() {
      const seq = [72, 76, 79, 84, 88, 91, 96];
      for (let i = 0; i < seq.length; i++) this._bell(NOTE(seq[i]), i * 0.12, 0.14, 0.95);
      this.cheer(0.14);
    }

    defeat() {
      const seq = [69, 65, 62, 57, 53];
      for (let i = 0; i < seq.length; i++) this._tone({ type: 'triangle', f0: NOTE(seq[i]), dur: 0.7, vol: 0.12, delay: i * 0.17, attack: 0.03 });
      this._tone({ type: 'sine', f0: 70, f1: 40, dur: 0.9, vol: 0.2, delay: 0.2 });
    }

    hurt() {
      this._tone({ type: 'triangle', f0: 240, f1: 120, dur: 0.18, vol: 0.12 });
    }

    step() {
      this._noise({ dur: 0.05, vol: 0.022, filter: 'lowpass', freq: 600 + Math.random() * 300 });
    }
  }

  global.Sfx = Sfx;
})(window);
