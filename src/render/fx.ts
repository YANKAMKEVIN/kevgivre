import { Rng } from '../core/rng';
import type { GameEvent } from '../sim/types';
import { TS } from './bake';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  glow: boolean;
}

export interface Flash {
  x: number;
  y: number;
  t: number;
  r: number;
}

/** Particules et secousses d'écran, pilotées par les événements de la simulation. */
export class Fx {
  parts: Particle[] = [];
  flashes: Flash[] = [];
  shake = 0;
  hurt = 0;
  private rng = new Rng(77);
  /** Traînées de balles (début, fin) pour une image ou deux. */
  tracers: Array<{ x: number; y: number; a: number; t: number }> = [];

  constructor(private reducedMotion = false) {}

  setReducedMotion(v: boolean): void {
    this.reducedMotion = v;
  }

  private burst(x: number, y: number, n: number, color: string, speed: number, life: number, size: number, glow = false): void {
    const cap = this.reducedMotion ? Math.ceil(n / 2) : n;
    for (let i = 0; i < cap; i++) {
      const a = this.rng.range(-Math.PI, Math.PI);
      const v = this.rng.range(speed * 0.3, speed);
      this.parts.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life,
        max: life,
        size: this.rng.range(size * 0.5, size),
        color,
        glow,
      });
    }
  }

  onEvent(e: GameEvent): void {
    switch (e.t) {
      case 'shot':
        this.flashes.push({
          x: e.x + Math.cos(e.a) * 0.5,
          y: e.y + Math.sin(e.a) * 0.5,
          t: 0.07,
          r: e.weapon === 'fusil' ? 6 : 4.5,
        });
        this.tracers.push({ x: e.x, y: e.y, a: e.a, t: 0.05 });
        this.shake = Math.max(this.shake, e.weapon === 'fusil' ? 0.35 : 0.18);
        this.burst(e.x + Math.cos(e.a) * 0.5, e.y + Math.sin(e.a) * 0.5, 5, '#ffd28a', 3, 0.15, 0.08, true);
        break;
      case 'hit':
        this.burst(e.x, e.y, e.crit ? 14 : 7, '#dff4ff', 3.5, 0.35, 0.09);
        this.burst(e.x, e.y, 3, '#5a1018', 2, 0.5, 0.07);
        break;
      case 'ricochet':
        this.burst(e.x, e.y, 6, '#9fe3ff', 5, 0.2, 0.06, true);
        break;
      case 'hurt':
        this.hurt = 1;
        this.shake = Math.max(this.shake, 0.4);
        break;
      case 'burn':
        this.burst(e.x, e.y, 16, '#ff8a3a', 2.5, 0.8, 0.12, true);
        break;
      case 'enemyDown':
        this.burst(e.x, e.y, 12, '#cfe3ee', 2.5, 0.6, 0.1);
        break;
      case 'revive':
        this.burst(e.x, e.y, 18, '#9fe3ff', 1.5, 0.9, 0.08, true);
        break;
      default:
        break;
    }
  }

  step(dt: number): void {
    for (const p of this.parts) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - dt * 3;
      p.vy *= 1 - dt * 3;
    }
    this.parts = this.parts.filter((p) => p.life > 0);
    if (this.parts.length > 400) this.parts.splice(0, this.parts.length - 400);
    for (const f of this.flashes) f.t -= dt;
    this.flashes = this.flashes.filter((f) => f.t > 0);
    for (const t of this.tracers) t.t -= dt;
    this.tracers = this.tracers.filter((t) => t.t > 0);
    this.shake = Math.max(0, this.shake - dt * 1.8);
    this.hurt = Math.max(0, this.hurt - dt * 2);
  }

  draw(g: CanvasRenderingContext2D): void {
    for (const t of this.tracers) {
      g.strokeStyle = `rgba(255,230,180,${t.t * 12})`;
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo((t.x + Math.cos(t.a) * 0.6) * TS, (t.y + Math.sin(t.a) * 0.6) * TS);
      g.lineTo((t.x + Math.cos(t.a) * 9) * TS, (t.y + Math.sin(t.a) * 9) * TS);
      g.stroke();
    }
    for (const p of this.parts) {
      g.globalAlpha = Math.max(0, p.life / p.max);
      g.fillStyle = p.color;
      const s = p.size * TS;
      g.fillRect(p.x * TS - s / 2, p.y * TS - s / 2, s, s);
    }
    g.globalAlpha = 1;
  }

  /** Décalage de caméra dû aux secousses. */
  offset(t: number): { x: number; y: number } {
    if (this.reducedMotion || this.shake <= 0) return { x: 0, y: 0 };
    const k = this.shake * 0.12;
    return { x: Math.sin(t * 91) * k, y: Math.cos(t * 77) * k };
  }
}

/** Flocons ou poussière de givre, en coordonnées écran (parallaxe légère). */
export class Weather {
  private flakes: Array<{ x: number; y: number; z: number; s: number }> = [];
  constructor(count: number) {
    const rng = new Rng(5);
    for (let i = 0; i < count; i++)
      this.flakes.push({ x: rng.next(), y: rng.next(), z: rng.range(0.4, 1.4), s: rng.range(0.6, 1) });
  }

  draw(g: CanvasRenderingContext2D, w: number, h: number, t: number, camX: number, camY: number, outdoor: boolean): void {
    const wind = outdoor ? 0.18 : 0.02;
    const fall = outdoor ? 0.12 : 0.015;
    g.fillStyle = outdoor ? 'rgba(235,245,255,0.85)' : 'rgba(190,225,245,0.35)';
    const n = outdoor ? this.flakes.length : Math.floor(this.flakes.length / 3);
    for (let i = 0; i < n; i++) {
      const f = this.flakes[i] as { x: number; y: number; z: number; s: number };
      const x = (((f.x + t * wind * f.z - camX * 0.02 * f.z + Math.sin(t + i) * 0.01) % 1) + 1) % 1;
      const y = (((f.y + t * fall * f.z - camY * 0.02 * f.z) % 1) + 1) % 1;
      const size = (outdoor ? 2.2 : 1.4) * f.z * f.s;
      g.globalAlpha = Math.min(1, f.z * 0.7);
      g.fillRect(x * w, y * h, size, size);
    }
    g.globalAlpha = 1;
  }
}
