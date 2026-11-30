/** Boucle à pas fixe : la simulation avance par tranches de `dt`, le rendu suit l'affichage. */
export const SIM_DT = 1 / 60;
const MAX_FRAME = 0.25;

export class FixedLoop {
  private acc = 0;
  private last = 0;
  private raf = 0;
  private running = false;
  /** Multiplicateur de temps (le bot de test l'accélère). */
  speed = 1;
  /** Travail du jeu par image (simulation + rendu, en ms), en anneau, pour les mesures de perf. */
  readonly work = new Float32Array(512);
  workCount = 0;

  constructor(
    private readonly step: (dt: number) => void,
    private readonly render: (alpha: number, frameDt: number) => void,
  ) {}

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    const tick = (now: number): void => {
      if (!this.running) return;
      const t0 = performance.now();
      const frame = Math.min((now - this.last) / 1000, MAX_FRAME);
      this.last = now;
      this.acc += frame * this.speed;
      let guard = 0;
      while (this.acc >= SIM_DT && guard++ < 2000) {
        this.step(SIM_DT);
        this.acc -= SIM_DT;
      }
      this.render(this.acc / SIM_DT, frame);
      this.work[this.workCount++ % this.work.length] = performance.now() - t0;
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }
}

/** Médiane et 95e centile du travail par image enregistré par la boucle. */
export function workStats(loop: FixedLoop): { frames: number; p50: number; p95: number } {
  const n = Math.min(loop.workCount, loop.work.length);
  const v = Array.from(loop.work.subarray(0, n)).sort((a, b) => a - b);
  const at = (q: number): number => (n ? (v[Math.min(n - 1, Math.floor(q * n))] ?? 0) : 0);
  return { frames: n, p50: at(0.5), p95: at(0.95) };
}
