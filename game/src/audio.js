// LUMEN REEF — every sound is synthesized live with WebAudio. No audio
// files, no network, nothing to load. The context is created on the first
// player gesture (browsers demand that) and every call before that is a
// silent no-op, so headless screenshots never crash on sound.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.music = null;
    this.muted = false;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.5;
  }

  tone(freq, freqEnd, dur, type, vol, delay = 0) {
    if (!this.ctx || !this.master) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t0 + dur);
    }
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  collect(combo) {
    const base = 520 * Math.pow(1.059, Math.min(combo, 12));
    this.tone(base, base * 1.5, 0.12, 'sine', 0.25);
    this.tone(base * 2, base * 2, 0.08, 'triangle', 0.08);
  }

  nearMiss() {
    this.tone(880, 1320, 0.09, 'square', 0.07);
  }

  dash() {
    this.tone(220, 660, 0.14, 'sawtooth', 0.1);
  }

  hit() {
    this.tone(160, 40, 0.35, 'sawtooth', 0.3);
    this.tone(90, 30, 0.4, 'square', 0.18);
  }

  waveClear() {
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, 0.16, 'triangle', 0.16, i * 0.07));
  }

  gameOver() {
    [392, 330, 262, 196].forEach((f, i) => this.tone(f, f * 0.94, 0.3, 'triangle', 0.18, i * 0.16));
  }

  startMusic() {
    if (!this.ctx || this.music) return;
    const pad = this.ctx.createGain();
    pad.gain.value = 0.05;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 700;
    const o1 = this.ctx.createOscillator();
    const o2 = this.ctx.createOscillator();
    o1.type = 'sine';
    o2.type = 'sine';
    o1.frequency.value = 110;
    o2.frequency.value = 164.81;
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 0.08;
    lfoGain.gain.value = 220;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    o1.connect(filter);
    o2.connect(filter);
    filter.connect(pad);
    pad.connect(this.master);
    o1.start();
    o2.start();
    lfo.start();
    this.music = { o1, o2, lfo, pad };
  }

  stopMusic() {
    if (!this.music) return;
    try {
      this.music.o1.stop();
      this.music.o2.stop();
      this.music.lfo.stop();
    } catch {
      /* already stopped */
    }
    this.music = null;
  }
}
