import type { GameEvent } from '../sim/types';
import type { Ambience } from '../world/types';

/** Notes de l'orgue (Hz), utilisées aussi par l'énigme. */
export const ORGAN_FREQ: Record<string, number> = { do: 261.6, re: 293.7, mi: 329.6, fa: 349.2, sol: 392, la: 440, si: 493.9 };

/**
 * Son entièrement synthétisé (Web Audio) : ambiances par zone, battements de cœur,
 * bruitages. Aucun fichier à charger, rien ne bloque si l'audio est indisponible.
 */
export class Sound {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private music!: GainNode;
  private sfx!: GainNode;
  private noiseBuf!: AudioBuffer;
  private amb: { stop: () => void } | null = null;
  private ambName: Ambience | null = null;
  private heartT = 0;
  private lastHit = 0;
  musicVol = 0.6;
  sfxVol = 0.85;

  /** À appeler sur un geste de l'utilisateur (politique des navigateurs). */
  unlock(): void {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
    } catch {
      return;
    }
    const c = this.ctx;
    this.master = c.createGain();
    this.master.gain.value = 0.9;
    const comp = c.createDynamicsCompressor();
    this.master.connect(comp).connect(c.destination);
    this.music = c.createGain();
    this.sfx = c.createGain();
    this.music.connect(this.master);
    this.sfx.connect(this.master);
    this.setVolumes(this.musicVol, this.sfxVol);
    this.noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  setVolumes(music: number, sfx: number): void {
    this.musicVol = music;
    this.sfxVol = sfx;
    if (!this.ctx) return;
    this.music.gain.value = music * 0.5;
    this.sfx.gain.value = sfx;
  }

  suspend(on: boolean): void {
    if (!this.ctx) return;
    if (on) void this.ctx.suspend();
    else void this.ctx.resume();
  }

  private noise(dur: number, freq: number, q: number, gain: number, type: BiquadFilterType = 'bandpass', dest?: AudioNode): void {
    const c = this.ctx;
    if (!c) return;
    const src = c.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    const t = c.currentTime;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src
      .connect(f)
      .connect(g)
      .connect(dest ?? this.sfx);
    src.start(t, Math.random());
    src.stop(t + dur + 0.05);
  }

  private tone(
    freq: number,
    dur: number,
    gain: number,
    type: OscillatorType = 'sine',
    slide = 0,
    delay = 0,
    dest?: AudioNode,
  ): void {
    const c = this.ctx;
    if (!c) return;
    const o = c.createOscillator();
    o.type = type;
    const t = c.currentTime + delay;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(dest ?? this.sfx);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  /** Ambiance continue d'une zone : vent filtré + accord grave qui respire. */
  ambience(name: Ambience): void {
    const c = this.ctx;
    if (!c || this.ambName === name) return;
    this.amb?.stop();
    this.ambName = name;
    const out = c.createGain();
    out.gain.value = 0;
    out.gain.linearRampToValueAtTime(1, c.currentTime + 2.5);
    out.connect(this.music);
    const nodes: AudioScheduledSourceNode[] = [];
    const wind = c.createBufferSource();
    wind.buffer = this.noiseBuf;
    wind.loop = true;
    const wf = c.createBiquadFilter();
    wf.type = 'lowpass';
    wf.frequency.value = name === 'tempete' ? 700 : name === 'machines' ? 220 : 380;
    const wg = c.createGain();
    wg.gain.value = name === 'tempete' ? 0.35 : 0.12;
    const lfo = c.createOscillator();
    lfo.frequency.value = 0.13;
    const lg = c.createGain();
    lg.gain.value = name === 'tempete' ? 350 : 120;
    lfo.connect(lg).connect(wf.frequency);
    wind.connect(wf).connect(wg).connect(out);
    nodes.push(wind, lfo);
    const chords: Record<Ambience, number[]> = {
      tempete: [55, 82.4],
      couloirs: [49, 73.4, 116.5],
      enfants: [61.7, 92.5, 146.8],
      machines: [41.2, 61.7],
      chapelle: [65.4, 98, 155.6],
      glace: [46.2, 69.3, 110, 164.8],
    };
    for (const f of chords[name]) {
      const o = c.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.detune.value = (Math.random() - 0.5) * 12;
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 260;
      const g = c.createGain();
      g.gain.value = 0.035;
      const breath = c.createOscillator();
      breath.frequency.value = 0.05 + Math.random() * 0.05;
      const bg = c.createGain();
      bg.gain.value = 0.025;
      breath.connect(bg).connect(g.gain);
      o.connect(lp).connect(g).connect(out);
      nodes.push(o, breath);
    }
    for (const n of nodes) n.start();
    this.amb = {
      stop: () => {
        const t = c.currentTime;
        out.gain.cancelScheduledValues(t);
        out.gain.setValueAtTime(out.gain.value, t);
        out.gain.linearRampToValueAtTime(0, t + 1.5);
        for (const n of nodes) n.stop(t + 1.6);
      },
    };
  }

  /** Battements de cœur quand la santé ou la menace l'exigent. */
  update(dt: number, hp: number, threat: number): void {
    if (!this.ctx) return;
    const danger = Math.max(hp < 40 ? (40 - hp) / 40 : 0, threat);
    if (danger <= 0.05) return;
    this.heartT -= dt;
    if (this.heartT <= 0) {
      this.heartT = 1.1 - danger * 0.55;
      this.tone(55, 0.16, 0.35 * danger + 0.1, 'sine', -15);
      this.tone(50, 0.14, 0.25 * danger + 0.08, 'sine', -12, 0.2);
    }
  }

  note(name: string): void {
    const f = ORGAN_FREQ[name];
    if (!f) return;
    for (const m of [1, 2, 0.5]) this.tone(f * m, 1.4, 0.12 / m, 'triangle');
  }

  musicBox(): void {
    [659, 587, 523, 587, 659, 659, 659, 587, 587, 587, 659, 784].forEach((f, i) =>
      this.tone(f * 2, 0.5, 0.07, 'sine', 0, i * 0.28),
    );
  }

  stinger(kind: 'boss' | 'ending' | 'death' | 'zone'): void {
    if (kind === 'boss') [73.4, 77.8, 69.3].forEach((f, i) => this.tone(f, 1.6, 0.3, 'sawtooth', -10, i * 0.4));
    if (kind === 'death') [196, 185, 164.8, 98].forEach((f, i) => this.tone(f, 1.2, 0.18, 'triangle', -20, i * 0.35));
    if (kind === 'ending') [261.6, 329.6, 392, 523.3, 659.3].forEach((f, i) => this.tone(f, 2.2, 0.1, 'sine', 0, i * 0.45));
    if (kind === 'zone') this.tone(110, 2.4, 0.12, 'sine', -30);
  }

  ui(kind: 'click' | 'open' | 'close' | 'error'): void {
    if (kind === 'click') this.tone(880, 0.05, 0.05, 'square');
    if (kind === 'open') this.noise(0.25, 1800, 1, 0.12);
    if (kind === 'close') this.noise(0.18, 1200, 1, 0.08);
    if (kind === 'error') this.tone(140, 0.25, 0.15, 'square', -40);
  }

  onEvent(e: GameEvent): void {
    if (!this.ctx) return;
    switch (e.t) {
      case 'step':
        this.noise(0.09, e.snow ? 900 : 300, e.snow ? 0.8 : 2, e.snow ? 0.12 : 0.07);
        break;
      case 'shot':
        this.noise(
          e.weapon === 'fusil' ? 0.6 : 0.35,
          e.weapon === 'fusil' ? 500 : 1100,
          0.6,
          e.weapon === 'fusil' ? 1.1 : 0.8,
          'lowpass',
        );
        this.tone(e.weapon === 'fusil' ? 70 : 110, 0.25, 0.6, 'sine', -50);
        break;
      case 'swing':
        this.noise(0.12, 2600, 3, 0.18, 'highpass');
        break;
      case 'empty':
        this.tone(1200, 0.04, 0.12, 'square');
        break;
      case 'reload':
        this.tone(900, 0.04, 0.1, 'square');
        this.tone(700, 0.05, 0.1, 'square', 0, 0.25);
        this.tone(1000, 0.05, 0.12, 'square', 0, 0.9);
        break;
      case 'hit': {
        const now = this.ctx.currentTime;
        if (now - this.lastHit < 0.06) break;
        this.lastHit = now;
        this.noise(0.12, 2400, 4, 0.25);
        if (e.crit) this.tone(1600, 0.2, 0.12, 'triangle', -600);
        break;
      }
      case 'ricochet':
        this.tone(2400, 0.15, 0.1, 'triangle', -1200);
        break;
      case 'hurt':
        this.noise(0.25, 300, 1, 0.5, 'lowpass');
        this.tone(180, 0.2, 0.2, 'sawtooth', -80);
        break;
      case 'enemyWake':
      case 'enemyAttack':
        this.growl(
          e.enemy === 'loup'
            ? 1.4
            : e.enemy === 'docteur'
              ? 0.55
              : e.enemy === 'rampant'
                ? 1.8
                : e.enemy === 'veilleur'
                  ? 0.7
                  : e.enemy === 'mere'
                    ? 0.5
                    : 1,
        );
        break;
      case 'enemyDown':
        this.noise(0.5, 600, 1, 0.3, 'lowpass');
        this.tone(2000, 0.3, 0.05, 'triangle', -1500);
        break;
      case 'revive':
        this.tone(90, 1.2, 0.2, 'sawtooth', 40);
        this.noise(0.8, 3000, 2, 0.12);
        break;
      case 'burn':
      case 'flare':
        this.noise(1, 900, 0.5, 0.3, 'lowpass');
        break;
      case 'pickup':
        this.tone(660, 0.12, 0.08, 'triangle');
        this.tone(990, 0.18, 0.06, 'triangle', 0, 0.08);
        break;
      case 'doc':
        this.noise(0.3, 3000, 0.7, 0.12);
        break;
      case 'unlock':
        this.tone(220, 0.08, 0.2, 'square');
        this.noise(0.2, 800, 2, 0.25);
        break;
      case 'locked':
        this.noise(0.15, 500, 3, 0.25);
        this.noise(0.12, 450, 3, 0.2);
        break;
      case 'socket':
        if (e.flag === 'boite') this.musicBox();
        else [392, 523, 784].forEach((f, i) => this.tone(f, 0.8, 0.08, 'triangle', 0, i * 0.12));
        break;
      case 'stove':
        this.noise(0.8, 400, 0.6, 0.2, 'lowpass');
        break;
      case 'heal':
        this.tone(523, 0.3, 0.07, 'sine', 200);
        break;
      case 'boss':
        this.stinger('boss');
        break;
      case 'zone':
        this.noise(0.6, 250, 1, 0.3, 'lowpass');
        break;
      case 'death':
        this.stinger('death');
        break;
      case 'ending':
        this.stinger('ending');
        break;
      default:
        break;
    }
  }

  private growl(pitch: number): void {
    const c = this.ctx;
    if (!c) return;
    const o = c.createOscillator();
    o.type = 'sawtooth';
    const t = c.currentTime;
    o.frequency.setValueAtTime(80 * pitch, t);
    o.frequency.linearRampToValueAtTime(55 * pitch, t + 0.7);
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 500 * pitch;
    f.Q.value = 6;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.25, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
    o.connect(f).connect(g).connect(this.sfx);
    o.start(t);
    o.stop(t + 0.9);
    this.noise(0.6, 1200 * pitch, 5, 0.08);
  }
}
