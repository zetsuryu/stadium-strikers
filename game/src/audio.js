// audio.js — all sound is synthesized with WebAudio: no audio files are
// shipped, so the game stays offline and self-contained. Everything is
// guarded so a headless browser without audio still runs the game.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.cheerLevel = 0; // 0..1 crowd excitement, eased toward a target
    this.cheerTarget = 0.12;
    this.noiseBuffer = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 1.2;
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.startCrowdBed();
      return true;
    } catch {
      return false;
    }
  }

  startCrowdBed() {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 480;
    filter.Q.value = 0.6;
    this.crowdGain = this.ctx.createGain();
    this.crowdGain.gain.value = 0.03;
    src.connect(filter).connect(this.crowdGain).connect(this.master);
    src.start();
  }

  setCrowd(excitement) {
    this.cheerTarget = excitement;
  }

  update(dt) {
    if (!this.ctx || !this.crowdGain) return;
    this.cheerLevel += (this.cheerTarget - this.cheerLevel) * Math.min(1, dt * 1.5);
    this.crowdGain.gain.value = 0.02 + this.cheerLevel * 0.11;
  }

  blip(freq, dur, type, vol, slideTo) {
    if (!this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain).connect(this.master);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch {
      // Sound is garnish; never let it break the game.
    }
  }

  kick(power) {
    this.blip(150 + power * 60, 0.09, 'triangle', 0.5, 60);
  }

  pass() {
    this.blip(320, 0.06, 'sine', 0.3, 210);
  }

  whistle(long) {
    const dur = long ? 0.9 : 0.35;
    this.blip(2350, dur, 'square', 0.12);
    this.blip(2470, dur, 'square', 0.08);
  }

  bounce() {
    this.blip(190, 0.05, 'sine', 0.22, 120);
  }

  goalCheer() {
    this.setCrowd(1);
    this.blip(523, 0.5, 'triangle', 0.25, 784);
    this.blip(659, 0.5, 'triangle', 0.25, 988);
    this.blip(784, 0.9, 'triangle', 0.3, 1046);
    setTimeout(() => this.setCrowd(0.35), 2600);
  }

  click() {
    this.blip(660, 0.05, 'sine', 0.2);
  }
}
