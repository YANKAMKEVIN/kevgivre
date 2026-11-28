import type { Zone } from '../world/zone';
import type { GameState } from './types';
import { blocked } from './world';

/** Tas binaire minimal pour A*. */
class MinHeap {
  private k: number[] = [];
  private p: number[] = [];
  get size(): number {
    return this.k.length;
  }
  push(key: number, prio: number): void {
    this.k.push(key);
    this.p.push(prio);
    let i = this.k.length - 1;
    while (i > 0) {
      const par = (i - 1) >> 1;
      if ((this.p[par] as number) <= prio) break;
      this.swap(i, par);
      i = par;
    }
  }
  pop(): number {
    const top = this.k[0] as number;
    const lk = this.k.pop() as number;
    const lp = this.p.pop() as number;
    if (this.k.length) {
      this.k[0] = lk;
      this.p[0] = lp;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let m = i;
        if (l < this.k.length && (this.p[l] as number) < (this.p[m] as number)) m = l;
        if (r < this.k.length && (this.p[r] as number) < (this.p[m] as number)) m = r;
        if (m === i) break;
        this.swap(i, m);
        i = m;
      }
    }
    return top;
  }
  private swap(a: number, b: number): void {
    [this.k[a], this.k[b]] = [this.k[b] as number, this.k[a] as number];
    [this.p[a], this.p[b]] = [this.p[b] as number, this.p[a] as number];
  }
}

const DIRS: ReadonlyArray<readonly [number, number, number]> = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, Math.SQRT2],
  [1, -1, Math.SQRT2],
  [-1, 1, Math.SQRT2],
  [-1, -1, Math.SQRT2],
];

/**
 * A* 8 directions sans couper les coins. Renvoie les cases du départ (exclu) à l'arrivée
 * (incluse), ou null. `adjacent` permet de viser une case bloquante (on s'arrête à côté).
 * `cost` ajoute un surcoût à l'entrée d'une case (cases à éviter sans les interdire).
 */
export function findPath(
  s: GameState,
  zone: Zone,
  sx: number,
  sy: number,
  gx: number,
  gy: number,
  opts: { adjacent?: boolean; maxNodes?: number; cost?: (x: number, y: number) => number } = {},
): Array<[number, number]> | null {
  const w = zone.w;
  const isGoal = (x: number, y: number): boolean =>
    opts.adjacent ? Math.abs(x - gx) + Math.abs(y - gy) === 1 : x === gx && y === gy;
  if (!opts.adjacent && blocked(s, zone, gx, gy)) return null;
  const start = sy * w + sx;
  if (isGoal(sx, sy)) return [];
  const g = new Map<number, number>([[start, 0]]);
  const from = new Map<number, number>();
  const open = new MinHeap();
  open.push(start, 0);
  const closed = new Set<number>();
  const max = opts.maxNodes ?? 8000;
  while (open.size && closed.size < max) {
    const cur = open.pop();
    if (closed.has(cur)) continue;
    closed.add(cur);
    const cx = cur % w;
    const cy = (cur - cx) / w;
    if (isGoal(cx, cy)) {
      const path: Array<[number, number]> = [];
      let k = cur;
      while (k !== start) {
        path.push([k % w, Math.floor(k / w)]);
        k = from.get(k) as number;
      }
      return path.reverse();
    }
    const gc = g.get(cur) as number;
    for (const [dx, dy, c] of DIRS) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (!zone.inBounds(nx, ny) || blocked(s, zone, nx, ny)) continue;
      if (dx !== 0 && dy !== 0 && (blocked(s, zone, cx + dx, cy) || blocked(s, zone, cx, cy + dy))) continue;
      const nk = ny * w + nx;
      const ng = gc + c + (opts.cost ? opts.cost(nx, ny) : 0);
      if (ng >= (g.get(nk) ?? Infinity)) continue;
      g.set(nk, ng);
      from.set(nk, cur);
      const h = Math.hypot(nx - gx, ny - gy);
      open.push(nk, ng + h);
    }
  }
  return null;
}
