import { dist } from '../core/math';
import { HEALS, ITEMS, WEAPONS, type ItemId, type WeaponId } from '../data/items';
import type { Input } from '../sim/ctx';
import { ENEMIES, isAlive } from '../sim/enemies';
import type { Game } from '../sim/game';
import { count } from '../sim/inventory';
import { findPath } from '../sim/pathfinding';
import { circleBlocked } from '../sim/physics';
import type { EnemyState } from '../sim/types';
import { entActive, entSolid, lineOfSight, lockOpen } from '../sim/world';
import type { Ent } from '../world/zone';
import { ROUTE, type Step } from './route';

/** Objets que le bot range en priorité dans la malle quand la place manque. */
const STASH_ORDER: readonly ItemId[] = ['alcool', 'cartouches', 'fusil', 'fusee', 'compresse'];

/**
 * Bot qui joue la partie complète en suivant ROUTE : navigation A*, combat, soins,
 * gestion de la malle. Il ne triche pas : il produit des entrées comme un joueur
 * et utilise les mêmes actions que l'interface.
 */
export class Bot {
  index = 0;
  private path: Array<[number, number]> = [];
  private pathFor = '';
  private repathT = 0;
  private stuckT = 0;
  private lastPos = { x: 0, y: 0 };
  private tries = 0;
  private fireToggle = false;
  private interactCd = 0;
  private jitter = 0.6;
  private warming = false;
  private kiting = false;
  private ignore = new Map<string, number>();
  private fightId = '';
  private fightT = 0;
  private fightHp = 0;
  private stashTrip = false;
  log: string[] = [];

  constructor(
    private readonly game: Game,
    private readonly route: readonly Step[] = ROUTE,
  ) {}

  get done(): boolean {
    return this.index >= this.route.length;
  }

  get step(): Step | undefined {
    return this.route[this.index];
  }

  /** Calcule l'entrée de la prochaine image. */
  think(dt: number): Input {
    const g = this.game;
    const s = g.s;
    const input: Input = { mx: 0, my: 0, run: false, aim: false, aimAngle: null, fire: false, interact: false, reload: false, flare: false };
    if (s.mode !== 'playing') return input;
    this.interactCd = Math.max(0, this.interactCd - dt);
    this.upkeep();
    const step = this.step;
    if (this.dodge(input)) return input;
    const threat = this.pickThreat(step);
    if (threat && this.stalled(threat, dt)) {
      this.ignore.set(threat.id, 12);
    } else if (threat) {
      this.fight(threat, input);
      return input;
    }
    if (!step) return input;
    if (this.warmUp(input)) return input;
    if (this.burnBodies(input)) return input;
    if (this.stashTrip) {
      const stove = this.game.zone.ents.find((x) => x.def.k === 'stove');
      if (!stove) this.stashTrip = false;
      else if (this.navigate(stove.x, stove.y, true, input, dt)) {
        this.manageChest([]);
        this.stashTrip = false;
        this.path = [];
        this.pathFor = '';
      }
      return input;
    }
    if (step.do !== 'combine' && s.zone !== step.zone) throw new Error(`Bot hors zone : attendu ${step.zone}, dans ${s.zone} (étape ${this.index})`);
    this.runStep(step, input, dt);
    return input;
  }

  /** Détour vers un poêle ou un brasero de la zone quand le froid devient dangereux. */
  private warmUp(input: Input): boolean {
    const s = this.game.s;
    if (s.p.cold < 72 && !this.warming) return false;
    const heat = this.game.zone.ents.find((e) => e.def.k === 'stove' || e.def.k === 'brazier');
    if (!heat) return false;
    this.warming = s.p.cold > 5;
    if (!this.warming) return false;
    if (this.navigate(heat.x, heat.y, true, input, 1 / 60)) {
      s.p.angle = Math.atan2(heat.y + 0.5 - s.p.y, heat.x + 0.5 - s.p.x);
    }
    return true;
  }

  /** Combat qui n'avance plus (ennemi inaccessible) : on l'ignore un moment. */
  private stalled(e: EnemyState, dt: number): boolean {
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

  /** Esquive latérale des éclats de glace qui arrivent. */
  private dodge(input: Input): boolean {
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

  /** Brûle les Gelés à terre tout proches tant qu'il reste des allumettes. */
  private burnBodies(input: Input): boolean {
    const g = this.game;
    const s = g.s;
    if (count(s.inv, 'allumettes') < 3) return false;
    const body = (s.enemies[s.zone] ?? []).find((e) => e.mode === 'down' && dist(e.x, e.y, s.p.x, s.p.y) < 3);
    if (!body) return false;
    if (dist(body.x, body.y, s.p.x, s.p.y) > 0.9) {
      this.navigate(Math.floor(body.x), Math.floor(body.y), false, input, 1 / 60);
      return true;
    }
    s.p.angle = Math.atan2(body.y - s.p.y, body.x - s.p.x);
    if (this.interactCd <= 0) {
      this.interactCd = 0.3;
      g.interact();
    }
    return true;
  }

  private advance(): void {
    this.index++;
    this.tries = 0;
    this.path = [];
    this.pathFor = '';
  }

  private upkeep(): void {
    const g = this.game;
    const s = g.s;
    if (s.p.hp < 60) {
      const reserve = !s.flags['lucien_sauve'] && (s.zone === 'labo' || count(s.inv, 'sel_ardent') > 0) ? 1 : 0;
      const nl = count(s.inv, 'laudanum');
      const spareLaudanum = nl > reserve && (s.flags['lucien_sauve'] || s.p.hp < 35 || nl > 1);
      const heals = spareLaudanum ? (['compresse', 'pansement', 'laudanum'] as const) : (['compresse', 'pansement'] as const);
      for (const id of heals) {
        const i = s.inv.findIndex((x) => x.id === id);
        if (i >= 0 && HEALS[id] !== undefined) {
          g.useItem(i);
          break;
        }
      }
    }
    // Combine compresse + alcool dès que possible.
    const ia = s.inv.findIndex((x) => x.id === 'alcool');
    const ic = s.inv.findIndex((x) => x.id === 'compresse');
    if (ia >= 0 && ic >= 0) g.combine(ia, ic);
    if (s.p.oil < 12) {
      const io = s.inv.findIndex((x) => x.id === 'huile');
      if (io >= 0) g.useItem(io);
    }
  }

  private pickThreat(step: Step | undefined): EnemyState | null {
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
    const crowd = (s.enemies[s.zone] ?? []).filter((o) => isAlive(o) && o.mode !== 'dormant' && dist(o.x, o.y, s.p.x, s.p.y) < 6).length;
    const knifeOk = (e.type === 'gele' && !e.revived && crowd <= 1 && s.p.hp > 45) || (e.type === 'cristal' && ammo('fusil') + ammo('revolver') < 30);
    if (hasW('revolver') && ammo('revolver') > 0 && !knifeOk) return 'revolver';
    if (hasW('fusil') && ammo('fusil') > 0 && big) return 'fusil';
    return 'couteau';
  }

  private fight(e: EnemyState, input: Input): void {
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
    const melee = e.type === 'gele' || e.type === 'veilleur';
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
      this.moveToward(e.x, e.y, input);
      return;
    }
    if (count(g.s.inv, 'fusee') > 0 && (e.type === 'mere' || (e.type === 'chauffeur' && e.mode === 'stun')) && d < 6.5 && p.cooldown <= 0) {
      p.angle = a;
      input.flare = true;
      return;
    }
    if (w === 'couteau') {
      const reach = 1.15 + ENEMIES[e.type].r - 0.25;
      if (d > reach) {
        if (d < 2.2 && lineOfSight(g.s, g.zone, p.x, p.y, e.x, e.y)) this.moveToward(e.x, e.y, input);
        else this.navigate(Math.floor(e.x), Math.floor(e.y), true, input, 1 / 60);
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

  private moveToward(x: number, y: number, input: Input): void {
    const p = this.game.s.p;
    const a = Math.atan2(y - p.y, x - p.x);
    input.mx = Math.cos(a) * 0.85;
    input.my = Math.sin(a) * 0.85;
  }

  private findEnt(zone: string, ch: string): Ent {
    const e = this.game.zone.ents.find((x) => x.ch === ch);
    if (!e) throw new Error(`Entité ${zone}:${ch} introuvable`);
    return e;
  }

  private stepDone(e: Ent): boolean {
    const s = this.game.s;
    const d = e.def;
    switch (d.k) {
      case 'item':
      case 'photo':
        return !!s.taken[e.key];
      case 'doc':
        return s.docs.includes(d.doc);
      case 'door':
        return lockOpen(s, e, d.lock);
      case 'socket':
        return !!s.flags[d.flag];
      default:
        return false;
    }
  }

  private runStep(step: Step, input: Input, dt: number): void {
    const g = this.game;
    const s = g.s;
    switch (step.do) {
      case 'combine': {
        const i = s.inv.findIndex((x) => x.id === step.a);
        const j = s.inv.findIndex((x) => x.id === step.b);
        if (i < 0 || j < 0) throw new Error(`Combinaison impossible : ${step.a} + ${step.b}`);
        g.combine(i, j);
        this.advance();
        return;
      }
      case 'goto':
        if (this.navigate(step.x, step.y, false, input, dt)) this.advance();
        return;
      case 'boss':
        if (s.flags[step.flag]) {
          this.advance();
          return;
        }
        // En attendant que le boss se montre, on reste près du centre.
        this.navigate(Math.floor(g.zone.w / 2), Math.floor(g.zone.h / 2), false, input, dt);
        return;
      default:
        break;
    }
    const e = this.findEnt(step.zone, step.ch);
    if (step.do === 'get' && (this.stepDone(e) || !entActive(s, e))) {
      if (!entActive(s, e) && !this.stepDone(e) && e.def.k !== 'door') throw new Error(`Entité inactive : ${e.key}`);
      this.advance();
      return;
    }
    const solid = entSolid(s, e);
    if (!this.navigate(e.x, e.y, solid, input, dt)) return;
    // Arrivée : on fait face et on agit.
    const p = s.p;
    p.angle = Math.atan2(e.y + 0.5 - p.y, e.x + 0.5 - p.x);
    if (this.interactCd > 0) return;
    this.interactCd = 0.25;
    const zoneBefore = s.zone;
    g.interact();
    const events = g.events.slice(-6);
    this.tries++;
    if (step.do === 'exit') {
      if (s.zone !== zoneBefore) this.advance();
    } else if (step.do === 'code') {
      g.submitCode(e.key, step.code);
      if (lockOpen(s, e, e.def.k === 'door' || e.def.k === 'exit' ? e.def.lock : undefined)) this.advance();
    } else if (step.do === 'organ') {
      g.playOrgan(['do', 'mi', 'sol', 'la', 'sol', 'mi']);
      this.advance();
    } else if (step.do === 'stove') {
      this.manageChest(step.take ?? []);
      g.payForSave();
      this.advance();
    } else if (this.stepDone(e)) {
      this.advance();
    } else if (events.some((x) => x.t === 'msg' && x.text.startsWith('Pas assez de place'))) {
      this.log.push(`Place manquante pour ${e.key}`);
      if (g.zone.ents.some((x) => x.def.k === 'stove')) this.stashTrip = true;
      else this.makeRoom();
    }
    if (this.tries > 12) {
      const last = g.events.filter((x) => x.t === 'msg').slice(-3);
      throw new Error(`Bot bloqué sur ${step.do} ${step.zone}:${'ch' in step ? step.ch : ''} — ${JSON.stringify(last)}`);
    }
  }

  /** Libère une case en abandonnant l'objet le moins utile (dernier recours, hors poêle). */
  private makeRoom(): void {
    const g = this.game;
    if (g.s.inv.some((x) => x.id === 'compresse') && g.s.p.hp < 100) {
      g.useItem(g.s.inv.findIndex((x) => x.id === 'compresse'));
      return;
    }
    for (const id of ['alcool', 'huile', 'compresse'] as const) {
      const i = g.s.inv.findIndex((x) => x.id === id);
      if (i >= 0) {
        if (id === 'huile' && g.s.p.oil < 90) g.useItem(i);
        else if (id === 'compresse' && g.s.p.hp < 100) g.useItem(i);
        else g.discard(i);
        return;
      }
    }
  }

  private manageChest(take: readonly ItemId[]): void {
    const g = this.game;
    const s = g.s;
    for (const id of take) {
      const i = s.chest.findIndex((x) => x.id === id);
      if (i >= 0) g.fromChest(i);
    }
    // Piles en double (huile, balles…) : on garde la première.
    for (let i = s.inv.length - 1; i >= 0; i--) {
      const id = s.inv[i]!.id;
      if (s.inv.findIndex((x) => x.id === id) < i) g.toChest(i);
    }
    let guard = 0;
    while (s.cap - s.inv.length < 4 && guard++ < 10) {
      const id = STASH_ORDER.find((x) => !take.includes(x) && s.inv.some((y) => y.id === x) && (ITEMS[x].cat !== 'arme' || s.p.weapon !== x));
      if (!id) break;
      g.toChest(s.inv.findIndex((x) => x.id === id));
    }
  }

  /** Suit un chemin A* ; renvoie true une fois arrivé (à côté de la cible si `adjacent`). */
  private navigate(tx: number, ty: number, adjacent: boolean, input: Input, dt: number): boolean {
    const g = this.game;
    const p = g.s.p;
    const px = Math.floor(p.x);
    const py = Math.floor(p.y);
    const near = adjacent ? dist(p.x, p.y, tx + 0.5, ty + 0.5) < 1.15 : dist(p.x, p.y, tx + 0.5, ty + 0.5) < 0.45;
    if (near) return true;
    const key = `${g.s.zone}:${tx},${ty}`;
    this.repathT -= dt;
    if (this.pathFor !== key || this.repathT <= 0 || this.path.length === 0) {
      const path = findPath(g.s, g.zone, px, py, tx, ty, { adjacent });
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
      this.lastPos = { x: p.x, y: p.y };
    }
    return false;
  }
}
