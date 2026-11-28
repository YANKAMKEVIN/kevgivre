import { dist } from '../core/math';
import { WEAPONS, type WeaponId } from '../data/items';
import type { Input } from '../sim/ctx';
import { ENEMIES, isAlive } from '../sim/enemies';
import type { Game } from '../sim/game';
import { count } from '../sim/inventory';
import { circleBlocked } from '../sim/physics';
import type { EnemyState } from '../sim/types';
import { lineOfSight } from '../sim/world';
import type { Navigator } from './nav';
import type { Step } from './route';

/** Combat du bot : choix de la cible et de l'arme, esquives, replis. */
export class BotFighter {
  private fireToggle = false;
  private kiting = false;
  private ignore = new Map<string, number>();
  private fightId = '';
  private fightT = 0;
  private fightHp = 0;

  constructor(
    private readonly game: Game,
    private readonly nav: Navigator,
  ) {}

  reset(): void {
    [this.kiting, this.fightId, this.fightT] = [false, '', 0];
    this.ignore.clear();
  }

  /** Combat qui n'avance plus (ennemi inaccessible) : on l'ignore un moment. */
  stalled(e: EnemyState, dt: number): boolean {
    for (const [k, v] of this.ignore) this.ignore.set(k, v - dt);
    if (this.fightId !== e.id || e.hp < this.fightHp - 1) {
      this.fightId = e.id;
      this.fightT = 0;
      this.fightHp = e.hp;
      return false;
    }
    this.fightT += dt;
    return this.fightT > 15 && !ENEMIES[e.type].boss;
  }

  ignoreFor(e: EnemyState, seconds: number): void {
    this.ignore.set(e.id, seconds);
  }

  /** Esquive latérale des éclats de glace qui arrivent. */
  dodge(input: Input): boolean {
    const s = this.game.s;
    const p = s.p;
    for (const pr of s.projectiles) {
      if (pr.kind !== 'shard') continue;
      const dx = p.x - pr.x;
      const dy = p.y - pr.y;
      const d = Math.hypot(dx, dy);
      if (d > 3.2) continue;
      const v = Math.hypot(pr.vx, pr.vy);
      const along = (dx * pr.vx + dy * pr.vy) / v;
      if (along <= 0) continue;
      const perp = (dx * pr.vy - dy * pr.vx) / v;
      if (Math.abs(perp) > 0.9) continue;
      const side = perp >= 0 ? 1 : -1;
      input.mx = (pr.vy / v) * side;
      input.my = (-pr.vx / v) * side;
      input.run = true;
      return true;
    }
    return false;
  }

  pickThreat(step: Step | undefined): EnemyState | null {
    const s = this.game.s;
    const p = s.p;
    let best: EnemyState | null = null;
    let bestD = Infinity;
    const bossFight = step?.do === 'boss';
    for (const e of s.enemies[s.zone] ?? []) {
      if (!isAlive(e) || e.mode === 'dormant') continue;
      if (e.type === 'veilleur' && e.mode === 'idle') continue;
      if ((this.ignore.get(e.id) ?? 0) > 0 && !ENEMIES[e.type].boss) continue;
      const d = dist(p.x, p.y, e.x, e.y);
      if (!ENEMIES[e.type].boss && e.type !== 'cristal' && !lineOfSight(s, this.game.zone, p.x, p.y, e.x, e.y)) continue;
      const engaged = e.mode === 'chase' || e.mode === 'windup' || e.mode === 'charge' || e.mode === 'stun';
      const limit = bossFight ? 40 : ENEMIES[e.type].boss ? 14 : engaged ? 7 : 3.2;
      if (d > limit) continue;
      if (e.type === 'mere' && s.enemies[s.zone]!.some((o) => o.type === 'cristal' && isAlive(o))) continue;
      const score = d + (e.type === 'cristal' ? 6 : 0);
      if (score < bestD) {
        bestD = score;
        best = e;
      }
    }
    return best;
  }

  private chooseWeapon(e: EnemyState, d: number): WeaponId {
    const s = this.game.s;
    const ammo = (w: WeaponId): number => {
      const a = WEAPONS[w].ammo;
      return a ? s.p.mag[w] + count(s.inv, a) : 0;
    };
    const hasW = (w: WeaponId): boolean => count(s.inv, w) > 0;
    const big = ENEMIES[e.type].boss || e.type === 'veilleur' || e.type === 'cristal';
    if (e.type === 'cristal' && (ammo('fusil') + ammo('revolver') < 30 || !hasW('fusil'))) return 'couteau';
    if (hasW('fusil') && ammo('fusil') > 0 && (d < 4 || (big && d < 5.5))) return 'fusil';
    const crowd = (s.enemies[s.zone] ?? []).filter(
      (o) => isAlive(o) && o.mode !== 'dormant' && dist(o.x, o.y, s.p.x, s.p.y) < 6,
    ).length;
    const knifeOk =
      (e.type === 'gele' && !e.revived && crowd <= 1 && s.p.hp > 45) ||
      (e.type === 'cristal' && ammo('fusil') + ammo('revolver') < 30);
    if (hasW('revolver') && ammo('revolver') > 0 && !knifeOk) return 'revolver';
    if (hasW('fusil') && ammo('fusil') > 0 && big) return 'fusil';
    return 'couteau';
  }

  fight(e: EnemyState, input: Input): void {
    const g = this.game;
    const p = g.s.p;
    const d = dist(p.x, p.y, e.x, e.y);
    const w = this.chooseWeapon(e, d);
    if (p.weapon !== w) {
      const i = g.s.inv.findIndex((x) => x.id === w);
      if (i >= 0) g.useItem(i);
    }
    const a = Math.atan2(e.y - p.y, e.x - p.x);
    // Repli : on garde les ennemis de mêlée à distance avant de viser.
    const melee = e.type === 'gele' || e.type === 'veilleur' || e.type === 'docteur';
    if (w !== 'couteau' && melee && (d < 1.9 || (this.kiting && d < 3))) {
      const back = this.retreat(a, input);
      this.kiting = back;
      if (back) return;
    } else {
      this.kiting = false;
    }
    // Fusée sur les groupes ou les cristaux.
    if (e.type === 'mere' && d < 4.5) {
      input.mx = -Math.cos(a);
      input.my = -Math.sin(a);
      return;
    }
    if (e.type === 'mere' && count(g.s.inv, 'fusee') > 0 && d > 6.2) {
      this.nav.moveToward(e.x, e.y, input);
      return;
    }
    if (
      count(g.s.inv, 'fusee') > 0 &&
      (e.type === 'mere' || ((e.type === 'chauffeur' || e.type === 'docteur') && e.mode === 'stun')) &&
      d < 6.5 &&
      p.cooldown <= 0
    ) {
      p.angle = a;
      input.flare = true;
      return;
    }
    if (w === 'couteau') {
      const reach = 1.15 + ENEMIES[e.type].r - 0.25;
      if (d > reach) {
        if (d < 2.2 && lineOfSight(g.s, g.zone, p.x, p.y, e.x, e.y)) this.nav.moveToward(e.x, e.y, input);
        else this.nav.navigate(Math.floor(e.x), Math.floor(e.y), true, input, 1 / 60);
      } else {
        p.angle = a;
        this.fireToggle = !this.fireToggle;
        input.fire = this.fireToggle;
      }
      return;
    }
    // Trop près d'un ennemi rapide : on recule en tirant.
    if (d < 1.1 && (e.mode === 'windup' || e.mode === 'charge') && !ENEMIES[e.type].boss) {
      input.mx = -Math.cos(a);
      input.my = -Math.sin(a);
      return;
    }
    if (ENEMIES[e.type].boss && e.type === 'chauffeur' && (e.mode === 'windup' || e.mode === 'charge') && d < 3.5) {
      // Esquive latérale de la charge.
      input.mx = -Math.sin(a);
      input.my = Math.cos(a);
      input.run = true;
      return;
    }
    if (p.mag[p.weapon] <= 0) {
      input.reload = true;
      if (d < 2.5) {
        input.mx = -Math.cos(a);
        input.my = -Math.sin(a);
      }
      return;
    }
    input.aim = true;
    input.aimAngle = a;
    const ready = p.aimT >= (d < 2.2 ? 0.25 : 0.75);
    if (ready && p.cooldown <= 0) {
      this.fireToggle = !this.fireToggle;
      input.fire = this.fireToggle;
    }
  }

  /** Recule en s'éloignant de l'angle `a` ; renvoie false si on est acculé. */
  private retreat(a: number, input: Input): boolean {
    const g = this.game;
    const p = g.s.p;
    for (const off of [0, 0.6, -0.6, 1.2, -1.2]) {
      const ra = a + Math.PI + off;
      const tx = p.x + Math.cos(ra) * 0.8;
      const ty = p.y + Math.sin(ra) * 0.8;
      if (!circleBlocked(g.s, g.zone, tx, ty, 0.32)) {
        input.mx = Math.cos(ra);
        input.my = Math.sin(ra);
        return true;
      }
    }
    return false;
  }
}
