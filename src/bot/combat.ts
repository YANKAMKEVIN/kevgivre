import { angleDiff, dist } from '../core/math';
import { WEAPONS, type WeaponId } from '../data/items';
import type { Input } from '../sim/ctx';
import { ENEMIES, isAlive } from '../sim/enemies';
import type { Game } from '../sim/game';
import { count } from '../sim/inventory';
import { circleBlocked } from '../sim/physics';
import type { EnemyState } from '../sim/types';
import { castRay, entActive, lineOfSight } from '../sim/world';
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
  /** Repli en cours : point de départ et durée, pour repérer un recul qui n'avance plus (acculé). */
  private kiteX = 0;
  private kiteY = 0;
  private kiteT = 0;
  /** Temps pendant lequel on renonce à reculer et l'on tire sur place. */
  private holdT = 0;

  constructor(
    private readonly game: Game,
    private readonly nav: Navigator,
  ) {}

  reset(): void {
    [this.kiting, this.fightId, this.fightT, this.holdT] = [false, '', 0, 0];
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

  /**
   * Esquive des éclats de glace : on simule les 0,8 s à venir pour chaque direction (et pour
   * l'immobilité) et l'on choisit celle qui encaisse le moins d'éclats. Une salve en éventail
   * se traverse ainsi par un trou au lieu de passer d'un éclat à son voisin.
   */
  dodge(input: Input): boolean {
    const g = this.game;
    const s = g.s;
    const p = s.p;
    const incoming = s.projectiles.filter((pr) => {
      if (pr.kind !== 'shard') return false;
      const dx = p.x - pr.x;
      const dy = p.y - pr.y;
      return Math.hypot(dx, dy) < 4.5 && dx * pr.vx + dy * pr.vy > 0;
    });
    if (!incoming.length) return false;
    const hits = (mx: number, my: number, room: number): number => {
      let n = 0;
      for (const pr of incoming) {
        for (let t = 0.05; t <= 0.8; t += 0.05) {
          const r = Math.min(4.6 * t, room);
          if (dist(p.x + mx * r, p.y + my * r, pr.x + pr.vx * t, pr.y + pr.vy * t) < 0.6) {
            n++;
            break;
          }
        }
      }
      return n;
    };
    const still = hits(0, 0, 0);
    if (still === 0) return false;
    // À nombre d'éclats égal, on préfère le pas de côté au recul : reculer devant une salve
    // éloigne de la cible et l'on ne revient jamais à portée.
    let vx = 0;
    let vy = 0;
    for (const pr of incoming) [vx, vy] = [vx + pr.vx, vy + pr.vy];
    const vl = Math.hypot(vx, vy) || 1;
    let best = still;
    let bx = 0;
    let by = 0;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const mx = Math.cos(a);
      const my = Math.sin(a);
      if (circleBlocked(s, g.zone, p.x + mx * 0.5, p.y + my * 0.5, 0.32)) continue;
      const n = hits(mx, my, Math.max(0, castRay(s, g.zone, p.x, p.y, a, 4) - 0.4)) + (Math.abs(mx * vx + my * vy) / vl) * 0.5;
      if (n < best) [best, bx, by] = [n, mx, my];
    }
    if (bx === 0 && by === 0) return false;
    input.mx = bx;
    input.my = by;
    input.run = true;
    return true;
  }

  /**
   * Repli face à une attaque qui s'arme (indispensable en Blizzard, où chaque coup pèse lourd) :
   * pas de côté devant le bond d'un Rampant ou d'un loup, recul hors de portée devant un Gelé
   * ou un Veilleur qui lève le bras. On revient frapper pendant qu'il récupère.
   */
  evade(input: Input): boolean {
    const g = this.game;
    const p = g.s.p;
    for (const e of g.s.enemies[g.s.zone] ?? []) {
      if (e.mode !== 'windup' && e.mode !== 'charge') continue;
      const d = dist(p.x, p.y, e.x, e.y);
      // Bonds en ligne droite : Rampant, loup, et charge du Chauffeur (aux = 1).
      const bigCharge = e.type === 'chauffeur' && e.aux === 1;
      if (e.type === 'rampant' || e.type === 'loup' || bigCharge) {
        if (d > (bigCharge ? 10 : 3.4)) continue;
        // Distance d'Élise à la trajectoire du bond (e.vx, e.vy est unitaire).
        const dx = p.x - e.x;
        const dy = p.y - e.y;
        const along = dx * e.vx + dy * e.vy;
        const perp = dx * e.vy - dy * e.vx;
        if (along < -0.3 || Math.abs(perp) > (bigCharge ? 1.6 : 1.1)) continue;
        if (this.sidestep(e.vx, e.vy, perp >= 0 ? 1 : -1, input)) return true;
        continue;
      }
      if (e.mode !== 'windup' || ENEMIES[e.type].range <= 0) continue;
      // Face à un boss, on cesse de reculer si cela empêche de le toucher (plus de 8 s sans dégâts),
      // sauf une fois blessé.
      if (ENEMIES[e.type].boss && p.hp > 50 && this.fightId === e.id && this.fightT > 8) continue;
      if (d > ENEMIES[e.type].range + 0.9) continue;
      // En marchant, le Veilleur (aveugle) perd notre trace plus vite.
      if (this.escape(e, e.type === 'veilleur', input)) return true;
    }
    return false;
  }

  /**
   * Repli devant un coup qui s'arme : parmi 16 directions, on cherche un point atteignable avant
   * la fin de l'armement qui soit hors de portée ou hors de l'angle du coup, en évitant les coins
   * et les autres ennemis. Renvoie false si rien n'est sûr (on se bat alors).
   */
  private escape(from: EnemyState, walk: boolean, input: Input): boolean {
    const g = this.game;
    const p = g.s.p;
    const travel = Math.max(0.4, from.t) * (walk ? 2.9 : 4.6);
    const boss = ENEMIES[from.type].boss;
    // Les boss frappent tout autour d'eux ; les autres seulement devant (angle figé à l'armement).
    const reach = ENEMIES[from.type].range + (boss ? 0.8 : 0.5);
    let best = -Infinity;
    let bestA = 0;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      if (circleBlocked(g.s, g.zone, p.x + Math.cos(a) * 0.5, p.y + Math.sin(a) * 0.5, 0.32)) continue;
      const room = castRay(g.s, g.zone, p.x, p.y, a, 3);
      const r = Math.max(0, Math.min(travel, room - 0.4));
      const qx = p.x + Math.cos(a) * r;
      const qy = p.y + Math.sin(a) * r;
      const qd = dist(qx, qy, from.x, from.y);
      const out = qd > reach || (!boss && Math.abs(angleDiff(from.angle, Math.atan2(qy - from.y, qx - from.x))) > 1.4);
      let score = (out ? 10 : 0) + Math.min(qd, 3) + Math.min(room, 3) * 0.5 - this.triggerRisk(qx, qy);
      for (const o of g.s.enemies[g.s.zone] ?? []) {
        if (o === from || !isAlive(o) || o.mode === 'dormant') continue;
        const od = dist(qx, qy, o.x, o.y);
        if (od < 2.5) score -= (2.5 - od) * 2;
      }
      if (score > best) [best, bestA] = [score, a];
    }
    if (best === -Infinity) return false;
    input.mx = Math.cos(bestA);
    input.my = Math.sin(bestA);
    input.run = !walk;
    return true;
  }

  /** Pénalité pour un point qui réveillerait un événement scénarisé (arène d'un boss) en reculant. */
  private triggerRisk(x: number, y: number): number {
    const s = this.game.s;
    for (const e of this.game.zone.ents) {
      if (e.def.k !== 'trigger' || s.flags[e.def.flag] || !entActive(s, e)) continue;
      if (dist(x, y, e.x + 0.5, e.y + 0.5) < e.def.r + 0.6) return 20;
    }
    return 0;
  }

  /** Pas de côté perpendiculaire à la direction (vx, vy), du côté `side` si possible. */
  private sidestep(vx: number, vy: number, side: number, input: Input): boolean {
    const g = this.game;
    const p = g.s.p;
    for (const sd of [side, -side]) {
      const mx = vy * sd;
      const my = -vx * sd;
      if (!circleBlocked(g.s, g.zone, p.x + mx * 0.7, p.y + my * 0.7, 0.32)) {
        input.mx = mx;
        input.my = my;
        input.run = true;
        return true;
      }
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
    this.holdT = Math.max(0, this.holdT - 1 / 60);
    if (w !== 'couteau' && melee && this.holdT <= 0 && (d < 1.9 || (this.kiting && d < 3))) {
      const back = this.retreat(a, input) && !this.cornered();
      this.kiting = back;
      if (back) return;
    } else {
      this.kiting = false;
    }
    // Fusée sur les groupes ou les cristaux.
    // On garde ses distances avec la Mère, sauf au couteau (plus rien d'autre) : il faut alors aller au contact.
    if (e.type === 'mere' && d < 4.5 && w !== 'couteau') {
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
        // Tout droit si la voie est libre ; sinon (pilier entre nous) on contourne par A*.
        const free = !circleBlocked(g.s, g.zone, p.x + Math.cos(a) * 0.35, p.y + Math.sin(a) * 0.35, 0.32);
        if (d < 2.2 && free && lineOfSight(g.s, g.zone, p.x, p.y, e.x, e.y)) this.nav.moveToward(e.x, e.y, input);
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

  /**
   * Recul qui n'avance plus (contre un mur, des ennemis bloqués en face) : au bout de 1,5 s sans
   * s'être éloigné de 0,8 case, on cesse de reculer pendant 3 s et l'on tire sur place.
   * Sans cela, le bot oscillait indéfiniment devant un groupe immobile et mourait de froid.
   */
  private cornered(): boolean {
    const p = this.game.s.p;
    if (!this.kiting) {
      [this.kiteX, this.kiteY, this.kiteT] = [p.x, p.y, 0];
      return false;
    }
    this.kiteT += 1 / 60;
    if (this.kiteT < 1.5) return false;
    const stuck = dist(p.x, p.y, this.kiteX, this.kiteY) < 0.8;
    [this.kiteX, this.kiteY, this.kiteT] = [p.x, p.y, 0];
    if (stuck) this.holdT = 3;
    return stuck;
  }

  /** Recule en s'éloignant de l'angle `a` ; renvoie false si on est acculé. */
  private retreat(a: number, input: Input): boolean {
    const g = this.game;
    const p = g.s.p;
    for (const off of [0, 0.6, -0.6, 1.2, -1.2]) {
      const ra = a + Math.PI + off;
      const tx = p.x + Math.cos(ra) * 0.8;
      const ty = p.y + Math.sin(ra) * 0.8;
      if (!circleBlocked(g.s, g.zone, tx, ty, 0.32) && !this.triggerRisk(tx, ty)) {
        input.mx = Math.cos(ra);
        input.my = Math.sin(ra);
        return true;
      }
    }
    return false;
  }
}
