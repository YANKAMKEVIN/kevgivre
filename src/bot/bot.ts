import { dist } from '../core/math';
import { HEALS } from '../data/items';
import { NO_INPUT, type Input } from '../sim/ctx';
import type { Game } from '../sim/game';
import { count } from '../sim/inventory';
import { entActive, entSolid, lockOpen } from '../sim/world';
import type { Ent } from '../world/zone';
import { makeRoom, manageChest } from './chest';
import { BotFighter } from './combat';
import { Navigator } from './nav';
import { chapterSkip, retryIndex, ROUTE, type Step } from './route';

/**
 * Bot qui joue la partie complète en suivant ROUTE : navigation A*, combat, soins,
 * gestion de la malle. Il ne triche pas : il produit des entrées comme un joueur
 * et utilise les mêmes actions que l'interface.
 */
export class Bot {
  index = 0;
  private tries = 0;
  private interactCd = 0;
  private warming = false;
  private stashTrip = false;
  private readonly nav: Navigator;
  private readonly fighter: BotFighter;
  log: string[] = [];

  constructor(
    private readonly game: Game,
    private readonly route: readonly Step[] = ROUTE,
  ) {
    this.nav = new Navigator(game);
    this.fighter = new BotFighter(game, this.nav);
  }

  private navigate(tx: number, ty: number, adjacent: boolean, input: Input, dt: number): boolean {
    return this.nav.navigate(tx, ty, adjacent, input, dt);
  }

  get done(): boolean {
    return this.index >= this.route.length;
  }

  get step(): Step | undefined {
    return this.route[this.index];
  }

  /** Au passage au chapitre II, saute les étapes restantes du chapitre I. */
  private syncChapter(): void {
    const next = chapterSkip(this.route, this.index, this.game.s.chapter);
    if (next === this.index) return;
    this.index = next;
    this.nav.clearPath();
  }

  /** Calcule l'entrée de la prochaine image. */
  think(dt: number): Input {
    const g = this.game;
    const s = g.s;
    const input: Input = { ...NO_INPUT };
    if (s.mode !== 'playing' || s.endT > 0) return input;
    this.syncChapter();
    this.interactCd = Math.max(0, this.interactCd - dt);
    this.upkeep();
    const step = this.step;
    if (this.fighter.dodge(input) || this.fighter.evade(input)) return input;
    const threat = this.fighter.pickThreat(step);
    if (threat && this.fighter.stalled(threat, dt)) {
      this.fighter.ignoreFor(threat, 12);
    } else if (threat) {
      this.fighter.fight(threat, input);
      return input;
    }
    if (!step) return input;
    if (this.warmUp(input)) return input;
    if (this.burnBodies(input)) return input;
    if (this.stashTrip) {
      const stove = this.game.zone.ents.find((x) => x.def.k === 'stove');
      if (!stove) this.stashTrip = false;
      else if (this.navigate(stove.x, stove.y, true, input, dt)) {
        manageChest(this.game, []);
        this.stashTrip = false;
        this.nav.clearPath();
      }
      return input;
    }
    if (step.do !== 'combine' && s.zone !== step.zone)
      throw new Error(`Bot hors zone : attendu ${step.zone}, dans ${s.zone} (étape ${this.index})`);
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

  /** Après « réessayer » : reprend à la première étape de la zone, sans plan en cours. */
  onRetry(): void {
    const s = this.game.s;
    this.index = retryIndex(this.route, this.index, s.zone, (it) => count(s.inv, it) > 0);
    [this.tries, this.warming, this.stashTrip] = [0, false, false];
    this.nav.reset();
    this.fighter.reset();
  }

  private advance(): void {
    this.index++;
    this.tries = 0;
    this.nav.clearPath();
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
      manageChest(
        this.game,
        step.take ?? [],
        this.route.some((r, i) => i > this.index && r.do === 'boss' && r.zone === step.zone),
      );
      g.payForSave();
      this.advance();
    } else if (this.stepDone(e)) {
      this.advance();
    } else if (events.some((x) => x.t === 'msg' && x.text.startsWith('Pas assez de place'))) {
      this.log.push(`Place manquante pour ${e.key}`);
      if (g.zone.ents.some((x) => x.def.k === 'stove')) this.stashTrip = true;
      else makeRoom(this.game);
    }
    if (this.tries > 12) {
      const last = g.events.filter((x) => x.t === 'msg').slice(-3);
      throw new Error(`Bot bloqué sur ${step.do} ${step.zone}:${'ch' in step ? step.ch : ''} — ${JSON.stringify(last)}`);
    }
  }
}
