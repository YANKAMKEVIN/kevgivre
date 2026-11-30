import { afterEach, describe, expect, it, vi } from 'vitest';
import { FixedLoop, SIM_DT, workStats } from '../src/core/loop';
import { angleDiff, approach, clamp, dist, dist2, formatTime, lerp, turnTowards } from '../src/core/math';
import { hash2, Rng } from '../src/core/rng';

describe('générateur pseudo-aléatoire', () => {
  it('même graine, même suite ; état sérialisable', () => {
    const a = new Rng(42);
    const b = new Rng(42);
    const xs = Array.from({ length: 20 }, () => a.next());
    expect(Array.from({ length: 20 }, () => b.next())).toEqual(xs);
    const c = new Rng(1);
    c.s = a.s;
    expect(c.next()).toBe(a.next());
  });

  it('graines différentes, suites différentes ; graine 0 remplacée', () => {
    expect(new Rng(1).next()).not.toBe(new Rng(2).next());
    expect(new Rng(0).s).not.toBe(0);
  });

  it('valeurs dans [0, 1) et bornes de range / int respectées', () => {
    const r = new Rng(7);
    let lo = 1;
    let hi = 0;
    for (let i = 0; i < 5000; i++) {
      const v = r.next();
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
      const k = r.int(3, 6);
      expect(k).toBeGreaterThanOrEqual(3);
      expect(k).toBeLessThan(6);
      expect(Number.isInteger(k)).toBe(true);
      const x = r.range(-2, 2);
      expect(x).toBeGreaterThanOrEqual(-2);
      expect(x).toBeLessThan(2);
    }
    expect(lo).toBeGreaterThanOrEqual(0);
    expect(hi).toBeLessThan(1);
    expect(lo).toBeLessThan(0.01);
    expect(hi).toBeGreaterThan(0.99);
  });

  it('chance(p) suit à peu près la probabilité demandée', () => {
    const r = new Rng(3);
    let n = 0;
    for (let i = 0; i < 10000; i++) if (r.chance(0.3)) n++;
    expect(n / 10000).toBeGreaterThan(0.27);
    expect(n / 10000).toBeLessThan(0.33);
    expect(r.chance(0)).toBe(false);
  });

  it('hash2 est stable et dans [0, 1)', () => {
    expect(hash2(3, 4, 1)).toBe(hash2(3, 4, 1));
    expect(hash2(3, 4, 1)).not.toBe(hash2(4, 3, 1));
    for (let i = 0; i < 200; i++) {
      const v = hash2(i, -i * 3, 9);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe('maths', () => {
  it('clamp, lerp, distances', () => {
    expect(clamp(5, 0, 3)).toBe(3);
    expect(clamp(-1, 0, 3)).toBe(0);
    expect(clamp(2, 0, 3)).toBe(2);
    expect(lerp(10, 20, 0.25)).toBe(12.5);
    expect(dist(0, 0, 3, 4)).toBe(5);
    expect(dist2(0, 0, 3, 4)).toBe(25);
  });

  it('angleDiff ramène dans [-π, π] et prend le plus court chemin', () => {
    expect(angleDiff(0, Math.PI / 2)).toBeCloseTo(Math.PI / 2);
    expect(angleDiff(Math.PI - 0.1, -Math.PI + 0.1)).toBeCloseTo(0.2);
    expect(angleDiff(0, 7 * Math.PI)).toBeCloseTo(Math.PI);
    for (let a = -20; a < 20; a += 0.7) {
      const d = angleDiff(0.3, a);
      expect(Math.abs(d)).toBeLessThanOrEqual(Math.PI + 1e-9);
    }
  });

  it('turnTowards tourne d’au plus maxStep, du bon côté', () => {
    expect(turnTowards(0, 1, 0.25)).toBeCloseTo(0.25);
    expect(turnTowards(0, -1, 0.25)).toBeCloseTo(-0.25);
    expect(turnTowards(0, 0.1, 0.25)).toBe(0.1);
    // Passage par ±π : de 3 vers -3, le chemin court passe par π.
    expect(turnTowards(3, -3, 0.1)).toBeCloseTo(3.1);
  });

  it('approach ne dépasse jamais la cible', () => {
    expect(approach(0, 1, 0.3)).toBeCloseTo(0.3);
    expect(approach(0.9, 1, 0.3)).toBe(1);
    expect(approach(1, 0, 0.3)).toBeCloseTo(0.7);
    expect(approach(0.1, 0, 0.3)).toBe(0);
  });

  it('formatTime : m:ss puis h:mm:ss, jamais négatif', () => {
    expect(formatTime(0)).toBe('0:00');
    expect(formatTime(65.9)).toBe('1:05');
    expect(formatTime(3600 + 62)).toBe('1:01:02');
    expect(formatTime(-5)).toBe('0:00');
  });
});

describe('boucle à pas fixe', () => {
  afterEach(() => vi.unstubAllGlobals());

  function fakeFrames(): { now: { t: number }; frame: (ms: number) => void; pending: () => number } {
    const now = { t: 0 };
    let cbs: Array<(t: number) => void> = [];
    vi.stubGlobal('performance', { now: () => now.t });
    vi.stubGlobal('requestAnimationFrame', (cb: (t: number) => void) => {
      cbs.push(cb);
      return cbs.length;
    });
    vi.stubGlobal('cancelAnimationFrame', () => {
      cbs = [];
    });
    return {
      now,
      frame: (ms: number): void => {
        now.t += ms;
        const run = cbs;
        cbs = [];
        for (const cb of run) cb(now.t);
      },
      pending: () => cbs.length,
    };
  }

  it('avance la simulation par pas de 1/60 s quel que soit le rythme d’affichage', () => {
    const f = fakeFrames();
    let steps = 0;
    let renders = 0;
    const loop = new FixedLoop(
      (dt) => {
        expect(dt).toBe(SIM_DT);
        steps++;
      },
      () => renders++,
    );
    loop.start();
    for (let i = 0; i < 30; i++) f.frame(1000 / 30);
    expect(renders).toBe(30);
    expect(steps).toBeGreaterThanOrEqual(59);
    expect(steps).toBeLessThanOrEqual(60);
    loop.stop();
  });

  it('une longue pause (onglet en arrière-plan) est plafonnée à 0,25 s', () => {
    const f = fakeFrames();
    let steps = 0;
    const loop = new FixedLoop(
      () => steps++,
      () => undefined,
    );
    loop.start();
    f.frame(60_000);
    expect(steps).toBeLessThanOrEqual(Math.ceil(0.25 / SIM_DT));
    loop.stop();
  });

  it('stop arrête les images ; start relance sans rattraper le temps perdu', () => {
    const f = fakeFrames();
    let steps = 0;
    const loop = new FixedLoop(
      () => steps++,
      () => undefined,
    );
    loop.start();
    f.frame(16);
    loop.stop();
    expect(f.pending()).toBe(0);
    const before = steps;
    f.now.t += 10_000;
    loop.start();
    loop.start(); // idempotent
    expect(f.pending()).toBe(1);
    f.frame(1000 / 60);
    expect(steps - before).toBeLessThanOrEqual(2);
    loop.stop();
  });

  it('le multiplicateur de vitesse accélère la simulation', () => {
    const f = fakeFrames();
    let steps = 0;
    const loop = new FixedLoop(
      () => steps++,
      () => undefined,
    );
    loop.speed = 4;
    loop.start();
    for (let i = 0; i < 60; i++) f.frame(1000 / 60);
    expect(steps).toBeGreaterThanOrEqual(235);
    loop.stop();
  });
  it('mesure le travail du jeu par image (simulation + rendu) : médiane et 95 %', () => {
    const f = fakeFrames();
    let cost = 2;
    const loop = new FixedLoop(
      () => undefined,
      () => {
        f.now.t += cost; // le rendu « coûte » `cost` ms
      },
    );
    expect(workStats(loop)).toEqual({ frames: 0, p50: 0, p95: 0 });
    loop.start();
    for (let i = 0; i < 20; i++) {
      cost = i === 19 ? 40 : 2;
      f.frame(1000 / 60);
    }
    const w = workStats(loop);
    expect(w.frames).toBe(20);
    expect(w.p50).toBeCloseTo(2);
    expect(w.p95).toBeCloseTo(40);
    loop.workCount = 0;
    expect(workStats(loop).frames).toBe(0);
    for (let i = 0; i < 600; i++) f.frame(1000 / 60); // anneau : jamais plus de 512 images gardées
    expect(workStats(loop).frames).toBe(512);
    loop.stop();
  });
});
