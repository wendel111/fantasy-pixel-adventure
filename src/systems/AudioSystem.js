// Sintetizador chiptune em WebAudio: música e efeitos gerados em tempo real.
// Nenhum arquivo de áudio é baixado. O contexto só é criado/retomado após
// a primeira interação do usuário (política de autoplay de Chrome/Safari).
import { save } from './SaveSystem.js';
import { TRACKS } from '../config/music.js';

const NOTE_INDEX = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const freqCache = new Map();
export function noteFreq(name) {
  if (freqCache.has(name)) return freqCache.get(name);
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) return 0;
  let semi = NOTE_INDEX[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  const midi = (parseInt(m[3], 10) + 1) * 12 + semi;
  const f = 440 * Math.pow(2, (midi - 69) / 12);
  freqCache.set(name, f);
  return f;
}

class AudioSystem {
  constructor() {
    this.ctx = null;
    this.musicEnabled = save.settings.music;
    this.sfxEnabled = save.settings.sfx;
    this.wantedTrack = null;
    this.playing = null;
    this.timer = null;
    this.ducked = false;
  }

  /** Registra os ouvintes de primeira interação para destravar o áudio. */
  attachUnlock() {
    const handler = () => this.unlock();
    ['pointerdown', 'touchend', 'mousedown', 'keydown', 'click'].forEach((ev) =>
      window.addEventListener(ev, handler, { capture: true, passive: true }));
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) this.ctx.suspend().catch(() => {});
      else this.ctx.resume().catch(() => {});
    });
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
      } catch (e) {
        return;
      }
      const c = this.ctx;
      this.master = c.createGain();
      this.master.gain.value = 0.9;
      this.master.connect(c.destination);
      this.musicBus = c.createGain();
      this.musicBus.gain.value = this.musicEnabled ? 0.32 : 0;
      this.musicBus.connect(this.master);
      this.sfxBus = c.createGain();
      this.sfxBus.gain.value = this.sfxEnabled ? 0.55 : 0;
      this.sfxBus.connect(this.master);
      // Buffer de ruído branco reutilizado por percussão e efeitos.
      const len = c.sampleRate;
      this.noiseBuf = c.createBuffer(1, len, c.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      // iOS: tocar um buffer vazio dentro do gesto destrava a saída.
      const b = c.createBuffer(1, 1, 22050);
      const s = c.createBufferSource();
      s.buffer = b;
      s.connect(c.destination);
      try { s.start(0); } catch (e) { /* noop */ }
    }
    if (this.ctx.state !== 'running') {
      this.ctx.resume().then(() => this._maybeStart()).catch(() => {});
    } else {
      this._maybeStart();
    }
  }

  get ready() { return !!this.ctx && this.ctx.state === 'running'; }

  _maybeStart() {
    if (this.wantedTrack && this.playing !== this.wantedTrack) this._startTrack(this.wantedTrack);
  }

  setMusicEnabled(on) {
    this.musicEnabled = on;
    save.setSetting('music', on);
    if (this.musicBus) this.musicBus.gain.setTargetAtTime(on ? (this.ducked ? 0.1 : 0.32) : 0, this.ctx.currentTime, 0.05);
  }

  setSfxEnabled(on) {
    this.sfxEnabled = on;
    save.setSetting('sfx', on);
    if (this.sfxBus) this.sfxBus.gain.setTargetAtTime(on ? 0.55 : 0, this.ctx.currentTime, 0.02);
  }

  /** Abaixa a música (ex.: menu de pausa). */
  duck(on) {
    this.ducked = on;
    if (this.musicBus && this.musicEnabled) {
      this.musicBus.gain.setTargetAtTime(on ? 0.1 : 0.32, this.ctx.currentTime, 0.08);
    }
  }

  // ---------------------------------------------------------------- música
  playMusic(name) {
    this.wantedTrack = name;
    if (!this.ready) return;
    if (this.playing === name) return;
    this._startTrack(name);
  }

  stopMusic() {
    this.wantedTrack = null;
    this._stopTrack();
  }

  _stopTrack() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.playing = null;
    if (this.trackGain) {
      const g = this.trackGain;
      try {
        g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
        setTimeout(() => g.disconnect(), 400);
      } catch (e) { /* noop */ }
      this.trackGain = null;
    }
  }

  _startTrack(name) {
    const track = TRACKS[name];
    this._stopTrack();
    if (!track || !this.ctx) return;
    this.playing = name;
    const c = this.ctx;
    this.trackGain = c.createGain();
    this.trackGain.gain.value = 1;
    this.trackGain.connect(this.musicBus);
    const channels = track.channels.map((ch) => ({ ...ch, tokens: ch.notes.trim().split(/\s+/).filter((t) => t !== '|') }));
    const stepDur = 60 / track.bpm / (track.stepsPerBeat || 2);
    let step = 0;
    let nextTime = c.currentTime + 0.06;
    const out = this.trackGain;
    const tick = () => {
      if (!this.ctx || this.playing !== name) return;
      while (nextTime < c.currentTime + 0.15) {
        for (const ch of channels) {
          const toks = ch.tokens;
          const i = step % toks.length;
          const tok = toks[i];
          if (tok === '.' || tok === '-') continue;
          if (ch.wave === 'drums') {
            this._drum(tok, nextTime, ch.vol, out);
            continue;
          }
          let len = 1;
          while (toks[(i + len) % toks.length] === '-' && len < toks.length) len++;
          this._note(noteFreq(tok), nextTime, len * stepDur * 0.92, ch, out);
        }
        step++;
        nextTime += stepDur;
      }
    };
    tick();
    this.timer = setInterval(tick, 30);
  }

  _note(freq, t, dur, ch, out) {
    if (!freq) return;
    const c = this.ctx;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = ch.wave;
    o.frequency.value = freq;
    if (ch.detune) o.detune.value = ch.detune;
    const v = ch.vol;
    const a = 0.01;
    const rel = Math.min(0.08, dur * 0.3);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + a);
    g.gain.setValueAtTime(v * (ch.sustain ?? 0.7), t + Math.max(a, dur - rel));
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(out);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  _drum(kind, t, vol, out) {
    const c = this.ctx;
    if (kind === 'k') {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(150, t);
      o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
      g.gain.setValueAtTime(vol * 1.6, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      o.connect(g); g.connect(out);
      o.start(t); o.stop(t + 0.16);
    } else {
      const src = c.createBufferSource();
      src.buffer = this.noiseBuf;
      const f = c.createBiquadFilter();
      const g = c.createGain();
      const dur = kind === 's' ? 0.12 : 0.04;
      f.type = kind === 's' ? 'bandpass' : 'highpass';
      f.frequency.value = kind === 's' ? 1800 : 7000;
      g.gain.setValueAtTime(vol * (kind === 's' ? 1.1 : 0.5), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(f); f.connect(g); g.connect(out);
      src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.01);
    }
  }

  // ---------------------------------------------------------------- efeitos
  _tone({ type = 'square', f0, f1 = f0, dur = 0.1, vol = 0.2, delay = 0, curve = 'exp' }) {
    const c = this.ctx;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) {
      if (curve === 'exp') o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
      else o.frequency.linearRampToValueAtTime(f1, t + dur);
    }
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.sfxBus);
    o.start(t); o.stop(t + dur + 0.02);
  }

  _noise({ dur = 0.1, vol = 0.2, type = 'highpass', freq = 2000, f1, delay = 0 }) {
    const c = this.ctx;
    const t = c.currentTime + delay;
    const src = c.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.sfxBus);
    src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02);
  }

  _arp(notes, step, opts = {}) {
    notes.forEach((n, i) => this._tone({ type: opts.type || 'square', f0: noteFreq(n), dur: opts.dur || step * 1.2, vol: opts.vol || 0.14, delay: i * step }));
  }

  sfx(name) {
    if (!this.sfxEnabled || !this.ready) return;
    switch (name) {
      case 'jump': this._tone({ f0: 220, f1: 560, dur: 0.14, vol: 0.12 }); break;
      case 'coin':
        this._tone({ f0: 988, dur: 0.06, vol: 0.1 });
        this._tone({ f0: 1319, dur: 0.16, vol: 0.1, delay: 0.06 });
        break;
      case 'attack':
        this._noise({ dur: 0.09, vol: 0.16, type: 'highpass', freq: 2500, f1: 6000 });
        this._tone({ type: 'triangle', f0: 700, f1: 180, dur: 0.09, vol: 0.14 });
        break;
      case 'hit':
        this._tone({ f0: 320, f1: 110, dur: 0.09, vol: 0.16 });
        this._noise({ dur: 0.06, vol: 0.12, type: 'bandpass', freq: 1500 });
        break;
      case 'enemyDie':
        this._noise({ dur: 0.25, vol: 0.18, type: 'lowpass', freq: 2500, f1: 200 });
        this._tone({ f0: 420, f1: 70, dur: 0.25, vol: 0.12 });
        break;
      case 'stomp':
        this._tone({ f0: 200, f1: 60, dur: 0.12, vol: 0.2 });
        this._noise({ dur: 0.08, vol: 0.15, type: 'lowpass', freq: 1200 });
        break;
      case 'hurt':
        this._tone({ type: 'sawtooth', f0: 420, f1: 90, dur: 0.3, vol: 0.18 });
        break;
      case 'death':
        this._arp(['E4', 'D#4', 'D4', 'C#4', 'C4', 'B3'], 0.11, { type: 'triangle', vol: 0.18, dur: 0.16 });
        break;
      case 'checkpoint': this._arp(['C5', 'E5', 'G5', 'C6'], 0.07, { vol: 0.12 }); break;
      case 'powerup': this._arp(['G4', 'B4', 'D5', 'G5', 'B5'], 0.05, { vol: 0.12 }); break;
      case 'heart': this._arp(['E5', 'G#5', 'B5', 'E6'], 0.06, { type: 'triangle', vol: 0.2 }); break;
      case 'oneup': this._arp(['E5', 'G5', 'E6', 'C6', 'D6', 'G6'], 0.08, { vol: 0.12 }); break;
      case 'portal':
        this._tone({ type: 'sine', f0: 300, f1: 1600, dur: 0.6, vol: 0.2 });
        this._tone({ type: 'triangle', f0: 450, f1: 2400, dur: 0.6, vol: 0.1, delay: 0.05 });
        break;
      case 'clink':
        this._tone({ f0: 1700, f1: 1500, dur: 0.07, vol: 0.12 });
        this._tone({ type: 'triangle', f0: 2600, dur: 0.12, vol: 0.1, delay: 0.01 });
        break;
      case 'throw': this._tone({ type: 'triangle', f0: 520, f1: 280, dur: 0.1, vol: 0.12 }); break;
      case 'fireball':
        this._tone({ type: 'sawtooth', f0: 260, f1: 120, dur: 0.18, vol: 0.08 });
        this._noise({ dur: 0.15, vol: 0.08, type: 'lowpass', freq: 900 });
        break;
      case 'crumble': this._noise({ dur: 0.3, vol: 0.18, type: 'lowpass', freq: 900, f1: 150 }); break;
      case 'shake': this._noise({ dur: 0.25, vol: 0.08, type: 'bandpass', freq: 400 }); break;
      case 'bossHit':
        this._tone({ type: 'square', f0: 160, f1: 60, dur: 0.18, vol: 0.22 });
        this._noise({ dur: 0.12, vol: 0.2, type: 'bandpass', freq: 900 });
        break;
      case 'roar':
        this._tone({ type: 'sawtooth', f0: 140, f1: 55, dur: 0.9, vol: 0.22 });
        this._tone({ type: 'sawtooth', f0: 147, f1: 58, dur: 0.9, vol: 0.18 });
        this._noise({ dur: 0.8, vol: 0.12, type: 'lowpass', freq: 600, f1: 150 });
        break;
      case 'slam':
        this._noise({ dur: 0.5, vol: 0.35, type: 'lowpass', freq: 500, f1: 60 });
        this._tone({ type: 'sine', f0: 90, f1: 30, dur: 0.45, vol: 0.35 });
        break;
      case 'explosion':
        this._noise({ dur: 0.7, vol: 0.3, type: 'lowpass', freq: 1200, f1: 80 });
        this._tone({ type: 'square', f0: 120, f1: 30, dur: 0.5, vol: 0.15 });
        break;
      // ----- escudo
      case 'guard': this._tone({ type: 'triangle', f0: 300, f1: 420, dur: 0.07, vol: 0.1 }); break;
      case 'block':
        this._tone({ f0: 1250, f1: 900, dur: 0.08, vol: 0.14 });
        this._tone({ type: 'triangle', f0: 2100, f1: 1800, dur: 0.16, vol: 0.1, delay: 0.01 });
        this._noise({ dur: 0.07, vol: 0.12, type: 'highpass', freq: 3000 });
        break;
      case 'shieldBreak':
        this._noise({ dur: 0.35, vol: 0.22, type: 'bandpass', freq: 1800, f1: 400 });
        this._tone({ type: 'sawtooth', f0: 600, f1: 140, dur: 0.3, vol: 0.12 });
        break;
      case 'shieldReady': this._arp(['A5', 'E6'], 0.05, { type: 'triangle', vol: 0.1 }); break;
      // ----- espadas especiais
      case 'attack_burn':
        this._noise({ dur: 0.14, vol: 0.16, type: 'lowpass', freq: 1800, f1: 500 });
        this._tone({ type: 'triangle', f0: 600, f1: 160, dur: 0.1, vol: 0.12 });
        break;
      case 'attack_slow':
        this._noise({ dur: 0.1, vol: 0.12, type: 'highpass', freq: 4000, f1: 8000 });
        this._tone({ type: 'sine', f0: 1500, f1: 900, dur: 0.12, vol: 0.1 });
        break;
      case 'attack_shock':
        this._noise({ dur: 0.1, vol: 0.14, type: 'bandpass', freq: 3200 });
        this._tone({ type: 'square', f0: 900, f1: 1400, dur: 0.08, vol: 0.08 });
        break;
      case 'attack_legend':
        this._noise({ dur: 0.09, vol: 0.14, type: 'highpass', freq: 2500, f1: 6000 });
        this._tone({ type: 'triangle', f0: 523, f1: 1046, dur: 0.14, vol: 0.12 });
        break;
      case 'burn': this._noise({ dur: 0.18, vol: 0.12, type: 'lowpass', freq: 1400, f1: 300 }); break;
      case 'freeze':
        this._arp(['E6', 'B6', 'E7'], 0.035, { type: 'sine', vol: 0.09 });
        this._noise({ dur: 0.15, vol: 0.06, type: 'highpass', freq: 6000 });
        break;
      case 'zap':
        this._tone({ type: 'square', f0: 1800, f1: 200, dur: 0.12, vol: 0.1 });
        this._noise({ dur: 0.14, vol: 0.14, type: 'bandpass', freq: 2500 });
        break;
      case 'wave': this._tone({ type: 'sine', f0: 700, f1: 1600, dur: 0.18, vol: 0.1 }); break;
      // ----- loja
      case 'buy':
        this._arp(['E5', 'G5', 'C6'], 0.05, { vol: 0.1 });
        this._tone({ f0: 1976, dur: 0.12, vol: 0.08, delay: 0.16 });
        this._tone({ f0: 2637, dur: 0.2, vol: 0.08, delay: 0.22 });
        break;
      case 'denied': this._arp(['D#4', 'C4'], 0.09, { type: 'square', vol: 0.1, dur: 0.1 }); break;
      case 'equip':
        this._noise({ dur: 0.06, vol: 0.12, type: 'highpass', freq: 3500 });
        this._arp(['C5', 'G5'], 0.06, { type: 'triangle', vol: 0.14 });
        break;
      case 'select': this._tone({ f0: 660, dur: 0.05, vol: 0.08 }); break;
      case 'confirm':
        this._tone({ f0: 660, dur: 0.05, vol: 0.1 });
        this._tone({ f0: 990, dur: 0.1, vol: 0.1, delay: 0.05 });
        break;
      case 'pause': this._arp(['C5', 'G4'], 0.06, { vol: 0.1 }); break;
      case 'victory':
        this._arp(['C5', 'E5', 'G5', 'C6'], 0.1, { vol: 0.13, dur: 0.12 });
        this._arp(['A5', 'B5', 'C6'], 0.12, { vol: 0.13, dur: 0.14 });
        this._tone({ f0: noteFreq('D6'), dur: 0.12, vol: 0.13, delay: 0.76 });
        this._tone({ f0: noteFreq('E6'), dur: 0.7, vol: 0.13, delay: 0.9 });
        this._tone({ type: 'triangle', f0: noteFreq('C4'), dur: 1.4, vol: 0.2, delay: 0.2 });
        break;
      case 'gameover':
        this._arp(['G4', 'F#4', 'F4'], 0.25, { type: 'triangle', vol: 0.2, dur: 0.3 });
        this._tone({ type: 'triangle', f0: noteFreq('E4'), dur: 1.0, vol: 0.2, delay: 0.75 });
        break;
      default: break;
    }
  }
}

export const audio = new AudioSystem();
