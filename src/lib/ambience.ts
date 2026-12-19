'use client';

// Procedural forest soundscape built with Web Audio. No audio files: wind is
// filtered noise, birds are swept sine chirps, crickets are amplitude-modulated
// tones, the creek is band-passed noise, footsteps are short noise crunches.

import type { TimeOfDay } from './woods-store';

type Scene = 'forest' | 'creek';

class Ambience {
  ctx: AudioContext | null = null;
  master: GainNode | null = null;
  wind: GainNode | null = null;
  creek: GainNode | null = null;
  crickets: GainNode | null = null;
  birdTimer: number | null = null;
  time: TimeOfDay = 'day';
  winter = false;
  scene: Scene = 'forest';
  noiseBuf: AudioBuffer | null = null;
  lastStep = 0;

  start() {
    if (this.ctx) {
      this.ctx.resume();
      this.fade(1);
      return;
    }
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    this.ctx = ctx;
    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    this.master = master;

    // pink-ish noise buffer
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + w * 0.099046;
      b1 = 0.963 * b1 + w * 0.2965164;
      b2 = 0.57 * b2 + w * 1.0526913;
      d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.18;
    }
    this.noiseBuf = buf;

    // wind: lowpassed noise with a slow swell
    const wsrc = this.loopNoise();
    const wlp = ctx.createBiquadFilter();
    wlp.type = 'lowpass';
    wlp.frequency.value = 420;
    const wg = ctx.createGain();
    wg.gain.value = 0.35;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 260;
    lfo.connect(lfoGain).connect(wlp.frequency);
    lfo.start();
    wsrc.connect(wlp).connect(wg).connect(master);
    this.wind = wg;

    // creek: band-passed noise with fast shimmer
    const csrc = this.loopNoise();
    const cbp = ctx.createBiquadFilter();
    cbp.type = 'bandpass';
    cbp.frequency.value = 1400;
    cbp.Q.value = 0.6;
    const cg = ctx.createGain();
    cg.gain.value = 0;
    csrc.connect(cbp).connect(cg).connect(master);
    this.creek = cg;

    // crickets: a high tone chopped by a fast LFO
    const cr = ctx.createOscillator();
    cr.frequency.value = 4400;
    const crAm = ctx.createGain();
    crAm.gain.value = 0;
    const chop = ctx.createOscillator();
    chop.type = 'square';
    chop.frequency.value = 28;
    const chopGain = ctx.createGain();
    chopGain.gain.value = 0.5;
    chop.connect(chopGain).connect(crAm.gain);
    const crG = ctx.createGain();
    crG.gain.value = 0;
    cr.connect(crAm).connect(crG).connect(master);
    cr.start();
    chop.start();
    this.crickets = crG;

    this.apply();
    this.fade(1);
    this.scheduleBird();
  }

  loopNoise() {
    const src = this.ctx!.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    src.start(0, Math.random() * 3);
    return src;
  }

  fade(to: number) {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(to * 0.9, t, 0.8);
  }

  stop() {
    this.fade(0);
  }

  set(time: TimeOfDay, winter: boolean, scene: Scene = this.scene) {
    this.time = time;
    this.winter = winter;
    this.scene = scene;
    this.apply();
  }

  apply() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const night = this.time === 'night' || this.time === 'dusk';
    this.crickets?.gain.setTargetAtTime(night && !this.winter ? 0.012 : 0, t, 1.5);
    this.creek?.gain.setTargetAtTime(this.scene === 'creek' ? 0.5 : 0.04, t, 1.5);
    this.wind?.gain.setTargetAtTime(this.winter ? 0.5 : 0.32, t, 1.5);
  }

  scheduleBird() {
    const wait = 1800 + Math.random() * 5200;
    this.birdTimer = window.setTimeout(() => {
      if (this.ctx && this.master && (this.time === 'dawn' || this.time === 'day')) this.bird();
      else if (this.ctx && this.time === 'night' && Math.random() < 0.25) this.owl();
      this.scheduleBird();
    }, wait);
  }

  bird() {
    const ctx = this.ctx!;
    const t0 = ctx.currentTime + 0.05;
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.random() * 1.6 - 0.8;
    pan.connect(this.master!);
    const notes = 2 + Math.floor(Math.random() * 5);
    const base = 2200 + Math.random() * 2200;
    for (let i = 0; i < notes; i++) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const st = t0 + i * (0.09 + Math.random() * 0.08);
      const f = base * (0.85 + Math.random() * 0.4);
      o.frequency.setValueAtTime(f, st);
      o.frequency.exponentialRampToValueAtTime(f * (Math.random() < 0.5 ? 1.45 : 0.7), st + 0.07);
      g.gain.setValueAtTime(0, st);
      g.gain.linearRampToValueAtTime(0.035, st + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 0.09);
      o.connect(g).connect(pan);
      o.start(st);
      o.stop(st + 0.12);
    }
  }

  owl() {
    const ctx = this.ctx!;
    const t0 = ctx.currentTime + 0.05;
    for (let i = 0; i < 2; i++) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const st = t0 + i * 0.55;
      o.frequency.setValueAtTime(410, st);
      o.frequency.linearRampToValueAtTime(370, st + 0.4);
      g.gain.setValueAtTime(0, st);
      g.gain.linearRampToValueAtTime(0.05, st + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 0.45);
      o.connect(g).connect(this.master!);
      o.start(st);
      o.stop(st + 0.5);
    }
  }

  /** A soft footstep; call while the visitor is walking. */
  step(intensity = 1) {
    if (!this.ctx || !this.master || !this.noiseBuf) return;
    const now = this.ctx.currentTime;
    if (now - this.lastStep < 0.48) return;
    this.lastStep = now;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = this.winter ? 2600 : 900 + Math.random() * 400;
    bp.Q.value = 0.9;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(0.22 * intensity, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (this.winter ? 0.22 : 0.16));
    src.connect(bp).connect(g).connect(this.master);
    src.start(now, Math.random() * 3, 0.3);
  }

  /** A gentle chime, used when something lands in the basket. */
  chime() {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    [1318.5, 1975.5, 2637].forEach((f, i) => {
      const o = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      const st = now + i * 0.06;
      g.gain.setValueAtTime(0, st);
      g.gain.linearRampToValueAtTime(0.05, st + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 1.4);
      o.connect(g).connect(this.master!);
      o.start(st);
      o.stop(st + 1.5);
    });
  }
}

let instance: Ambience | null = null;
export function ambience() {
  if (!instance) instance = new Ambience();
  return instance;
}
