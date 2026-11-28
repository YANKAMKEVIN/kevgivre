import { dist } from '../core/math';
import type { Input } from '../sim/ctx';
import type { Game } from '../sim/game';
import { findPath } from '../sim/pathfinding';
import { entActive } from '../sim/world';

/** Navigation du bot : suit un chemin A* recalculé régulièrement, avec détection de blocage. */
export class Navigator {
  private path: Array<[number, number]> = [];
  private pathFor = '';
  private repathT = 0;
  private stuckT = 0;
  private lastPos = { x: 0, y: 0 };
  private jitter = 0.6;

  constructor(private readonly game: Game) {}

  /** Oublie le chemin en cours (changement d'objectif). */
  clearPath(): void {
    [this.path, this.pathFor] = [[], ''];
  }

  /** Remise à zéro complète (après « réessayer »). */
  reset(): void {
    this.clearPath();
    [this.repathT, this.stuckT] = [0, 0];
  }

  /** Avance tout droit vers un point (sans A*). */
  moveToward(x: number, y: number, input: Input, speed = 0.85): void {
    const p = this.game.s.p;
    const a = Math.atan2(y - p.y, x - p.x);
    input.mx = Math.cos(a) * speed;
    input.my = Math.sin(a) * speed;
  }

  /**
   * Surcoût des cases qui déclencheraient un événement scénarisé (arène d'un boss) : on les
   * contourne tant que la destination n'est pas dans l'événement lui-même.
   */
  private triggerCost(tx: number, ty: number): ((x: number, y: number) => number) | undefined {
    const s = this.game.s;
    const zones: Array<[number, number, number]> = [];
    for (const e of this.game.zone.ents) {
      if (e.def.k !== 'trigger' || s.flags[e.def.flag] || !entActive(s, e)) continue;
      const r = e.def.r + 0.8;
      if (dist(tx + 0.5, ty + 0.5, e.x + 0.5, e.y + 0.5) < r) continue;
      zones.push([e.x + 0.5, e.y + 0.5, r]);
    }
    if (!zones.length) return undefined;
    return (x, y) => {
      for (const [zx, zy, r] of zones) if (dist(x + 0.5, y + 0.5, zx, zy) < r) return 30;
      return 0;
    };
  }

  /** Suit un chemin A* ; renvoie true une fois arrivé (à côté de la cible si `adjacent`). */
  navigate(tx: number, ty: number, adjacent: boolean, input: Input, dt: number): boolean {
    const g = this.game;
    const p = g.s.p;
    const px = Math.floor(p.x);
    const py = Math.floor(p.y);
    const near = adjacent ? dist(p.x, p.y, tx + 0.5, ty + 0.5) < 1.15 : dist(p.x, p.y, tx + 0.5, ty + 0.5) < 0.45;
    if (near) return true;
    const key = `${g.s.zone}:${tx},${ty}`;
    this.repathT -= dt;
    if (this.pathFor !== key || this.repathT <= 0 || this.path.length === 0) {
      const path = findPath(g.s, g.zone, px, py, tx, ty, { adjacent, cost: this.triggerCost(tx, ty) });
      if (!path) throw new Error(`Aucun chemin vers ${key} depuis ${px},${py}`);
      this.path = path;
      this.pathFor = key;
      this.repathT = 1.5;
    }
    while (this.path.length && dist(p.x, p.y, this.path[0]![0] + 0.5, this.path[0]![1] + 0.5) < 0.3) this.path.shift();
    const next = this.path[0];
    if (!next) {
      if (!adjacent) return true;
      this.moveToward(tx + 0.5, ty + 0.5, input);
      return dist(p.x, p.y, tx + 0.5, ty + 0.5) < 1.2;
    }
    this.moveToward(next[0] + 0.5, next[1] + 0.5, input);
    // Détection de blocage.
    this.stuckT += dt;
    if (this.stuckT > 1.5) {
      if (dist(p.x, p.y, this.lastPos.x, this.lastPos.y) < 0.2) {
        this.repathT = 0;
        this.jitter = -this.jitter;
        input.mx += -input.my * this.jitter;
        input.my += input.mx * this.jitter;
      }
      this.stuckT = 0;
      this.lastPos.x = p.x;
      this.lastPos.y = p.y;
    }
    return false;
  }
}
