import { Rng } from '../core/rng';
import { HEALS, ITEMS, WEAPONS, type ItemId, type WeaponId } from '../data/items';
import type { ZoneId } from '../world/types';
import type { Zone } from '../world/zone';
import { stepFires, stepProjectiles } from './combat';
import type { Ctx, Input } from './ctx';
import { DIFFICULTIES, type DifficultyDef } from './difficulty';
import { hearNoise, resetPathCache, stepEnemies, syncSpawns } from './enemies';
import { findInteraction, playOrgan, runInteraction, submitCode, type Interaction } from './interact';
import { add, combine, combineBlock, count, remove, transfer } from './inventory';
import { nearestFree } from './physics';
import { exploreAround, stepPlayer } from './player';
import { cloneState } from './state';
import type { GameEvent, GameState } from './types';
import { entActive, getZone, hasFlag } from './world';

export const CHEST_CAPACITY = 40;

/**
 * La partie : état sérialisable + règles. Aucune dépendance au DOM, entièrement
 * déterministe pour une même suite d'entrées (le bot et les tests s'en servent).
 */
export class Game implements Ctx {
  readonly rng: Rng;
  events: GameEvent[] = [];
  /** Instantané pris à l'entrée de la zone courante (« réessayer »). */
  checkpoint: GameState;
  private exploreT = 0;
  private triggerCheckT = 0;

  constructor(public s: GameState) {
    this.rng = new Rng(s.rng);
    resetPathCache();
    syncSpawns(this, (e) => entActive(this.s, e));
    this.checkpoint = cloneState(s);
  }

  get zone(): Zone {
    return getZone(this.s.zone);
  }
  get diff(): DifficultyDef {
    return DIFFICULTIES[this.s.difficulty];
  }

  emit(e: GameEvent): void {
    this.events.push(e);
  }

  noise(x: number, y: number, r: number): void {
    for (const e of this.s.enemies[this.s.zone] ?? []) hearNoise(e, x, y, r);
  }

  drainEvents(): GameEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  step(dt: number, input: Input): void {
    const s = this.s;
    if (s.mode !== 'playing') return;
    s.time += dt;
    stepPlayer(this, input, dt);
    if (s.mode !== 'playing') return;
    this.stepTriggers(dt);
    syncSpawns(this, (e) => entActive(this.s, e));
    stepEnemies(this, dt);
    stepProjectiles(this, dt);
    stepFires(this, dt);
    this.exploreT -= dt;
    if (this.exploreT <= 0) {
      this.exploreT = 0.25;
      exploreAround(this);
    }
    if (input.interact && s.mode === 'playing') this.interact();
    if (s.endT > 0) {
      s.endT -= dt;
      if (s.endT <= 0) {
        s.mode = 'ending';
        const good = s.chapter === 1 ? hasFlag(s, 'lucien_sauve') : hasFlag(s, 'lucien_sauve') && hasFlag(s, 'tocsin');
        this.emit({ t: 'ending', good, chapter: s.chapter });
      }
    }
    s.rng = this.rng.s;
  }

  private stepTriggers(dt: number): void {
    this.triggerCheckT -= dt;
    if (this.triggerCheckT > 0) return;
    this.triggerCheckT = 0.1;
    const p = this.s.p;
    for (const e of this.zone.ents) {
      if (e.def.k !== 'trigger' || this.s.flags[e.def.flag] || !entActive(this.s, e)) continue;
      if (Math.hypot(p.x - e.x - 0.5, p.y - e.y - 0.5) > e.def.r) continue;
      this.s.flags[e.def.flag] = true;
      if (e.def.msg) this.emit({ t: 'msg', text: e.def.msg });
    }
  }

  /** Interaction disponible (pour l'invite à l'écran). */
  currentInteraction(): Interaction | null {
    return findInteraction(this);
  }

  interact(): void {
    const it = findInteraction(this);
    if (!it) return;
    const r = runInteraction(this, it);
    if (r.kind === 'exit' && r.ent.def.k === 'exit') this.changeZone(r.ent.def.to, r.ent.def.at);
  }

  changeZone(to: ZoneId, at: string): void {
    const s = this.s;
    s.zone = to;
    s.projectiles = [];
    s.fires = [];
    resetPathCache();
    const z = this.zone;
    const anchor = z.anchor(at);
    const pos = anchor ? nearestFree(s, z, anchor.x, anchor.y) : { x: 2, y: 2 };
    s.p.x = pos.x;
    s.p.y = pos.y;
    if (anchor) s.p.angle = Math.atan2(pos.y - anchor.y - 0.5, pos.x - anchor.x - 0.5);
    s.p.aiming = false;
    s.p.kx = 0;
    s.p.ky = 0;
    syncSpawns(this, (e) => entActive(this.s, e));
    exploreAround(this);
    this.emit({ t: 'zone', id: to });
    this.checkpoint = cloneState(s);
  }

  // ——— Actions déclenchées par l'interface ———

  useItem(i: number): void {
    const s = this.s;
    const slot = s.inv[i];
    if (!slot) return;
    const def = ITEMS[slot.id];
    if (def.cat === 'arme') {
      s.p.weapon = slot.id as WeaponId;
      s.p.reloadT = 0;
      this.emit({ t: 'msg', text: `${def.name} en main.` });
      return;
    }
    const heal = HEALS[slot.id];
    if (heal !== undefined) {
      if (s.p.hp >= 100 && slot.id !== 'laudanum') {
        this.emit({ t: 'msg', text: 'Vous n’êtes pas blessée.' });
        return;
      }
      s.p.hp = Math.min(100, s.p.hp + heal);
      if (slot.id === 'laudanum') s.p.cold = 0;
      remove(s.inv, slot.id, 1);
      this.emit({ t: 'heal' });
      this.emit({ t: 'msg', text: `${def.name} : vous vous sentez mieux.` });
      return;
    }
    if (slot.id === 'huile') {
      if (s.p.oil > 92) {
        this.emit({ t: 'msg', text: 'La lanterne est déjà pleine.' });
        return;
      }
      s.p.oil = 100;
      remove(s.inv, 'huile', 1);
      this.emit({ t: 'msg', text: 'Vous remplissez la lanterne. La flamme reprend.' });
      return;
    }
    if (slot.id === 'fusee') {
      this.emit({ t: 'msg', text: 'Les fusées se lancent avec la touche dédiée (F ou bouton Fusée).' });
      return;
    }
    this.emit({ t: 'msg', text: def.desc });
  }

  combine(i: number, j: number): boolean {
    const block = combineBlock(this.s.inv, this.s.cap, i, j);
    const out = block ? null : combine(this.s.inv, this.s.cap, i, j);
    if (!out) {
      const text =
        block === 'place' ? 'Pas assez de place dans le sac pour le résultat.' : 'Ces deux objets ne vont pas ensemble.';
      this.emit({ t: 'msg', text });
      return false;
    }
    this.emit({ t: 'msg', text: `Vous obtenez : ${ITEMS[out].name}.` });
    return true;
  }

  discard(i: number): boolean {
    const slot = this.s.inv[i];
    if (!slot) return false;
    const def = ITEMS[slot.id];
    if (def.cat === 'cle' || def.cat === 'special' || slot.id === 'couteau') {
      this.emit({ t: 'msg', text: 'Mieux vaut garder cela.' });
      return false;
    }
    this.s.inv.splice(i, 1);
    if (def.cat === 'arme' && this.s.p.weapon === slot.id) this.s.p.weapon = 'couteau';
    return true;
  }

  toChest(i: number): boolean {
    const slot = this.s.inv[i];
    if (!slot || slot.id === 'couteau') return false;
    const wasWeapon = slot.id === this.s.p.weapon;
    const ok = transfer(this.s.inv, this.s.chest, CHEST_CAPACITY, i);
    if (ok && wasWeapon) this.s.p.weapon = 'couteau';
    return ok;
  }

  fromChest(i: number): boolean {
    const ok = transfer(this.s.chest, this.s.inv, this.s.cap, i);
    if (!ok) this.emit({ t: 'msg', text: 'Votre inventaire est plein.' });
    return ok;
  }

  /** Coût d'une sauvegarde au poêle. Renvoie false s'il manque une allumette. */
  payForSave(): boolean {
    if (this.diff.saveCost) {
      if (count(this.s.inv, 'allumettes') <= 0) return false;
      remove(this.s.inv, 'allumettes', 1);
    }
    this.s.saves++;
    return true;
  }

  submitCode(key: string, code: string): boolean {
    return submitCode(this, key, code);
  }

  playOrgan(notes: readonly string[]): boolean {
    return playOrgan(this, notes);
  }

  /**
   * Passage au chapitre II : Élise garde ses armes, munitions et soins ; les clés et
   * objets d'énigme du sanatorium disparaissent. La malle est conservée.
   */
  startChapter2(): void {
    const s = this.s;
    if (s.chapter === 2) return;
    s.chapter = 2;
    s.mode = 'playing';
    s.endT = 0;
    const keep = (id: ItemId): boolean => ITEMS[id].cat !== 'cle' && ITEMS[id].cat !== 'special';
    s.inv = s.inv.filter((x) => keep(x.id));
    s.chest = s.chest.filter((x) => keep(x.id));
    s.p.hp = 100;
    s.p.cold = 0;
    s.p.oil = Math.max(s.p.oil, 80);
    add(s.inv, s.cap, 'allumettes', 2);
    if (!s.inv.some((x) => x.id === s.p.weapon)) s.p.weapon = 'couteau';
    this.changeZone('funiculaire', 'z');
  }

  /** Recommencer depuis l'entrée de la zone (après une mort). */
  retryFromCheckpoint(): void {
    const deaths = this.s.deaths;
    this.s = cloneState(this.checkpoint);
    this.s.deaths = deaths;
    this.rng.s = this.s.rng;
    resetPathCache();
  }

  ammoLabel(): string {
    const p = this.s.p;
    const w = WEAPONS[p.weapon];
    if (!w.ammo) return '∞';
    return `${p.mag[p.weapon]} / ${count(this.s.inv, w.ammo)}`;
  }
}
