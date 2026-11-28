import { Game } from '../src/sim/game';
import { allSettableFlags } from '../src/sim/interact';
import { newGame } from '../src/sim/state';
import type { Difficulty, EnemyMode, EnemyState, GameEvent, GameState } from '../src/sim/types';
import { spawnEnemy } from '../src/sim/enemies';
import { ZONE_IDS, type EnemyType, type ZoneId } from '../src/world/types';
import { getZone } from '../src/sim/world';
import { NO_INPUT, type Input } from '../src/sim/ctx';

export function makeGame(d: Difficulty = 'hiver', seed = 1): Game {
  return new Game(newGame(seed, d));
}

/** État où toutes les serrures et mécanismes sont ouverts. */
export function allOpen(s: GameState): GameState {
  for (const f of allSettableFlags()) s.flags[f] = true;
  for (const id of ZONE_IDS)
    for (const e of getZone(id).ents) if (e.def.k === 'door' || e.def.k === 'exit') s.flags[`open:${e.key}`] = true;
  return s;
}

export function placeIn(g: Game, zone: ZoneId, at: string): void {
  g.changeZone(zone, at);
  g.drainEvents();
}

export function stepFor(g: Game, seconds: number, input: Partial<Input> = {}): void {
  const n = Math.round(seconds * 60);
  for (let i = 0; i < n; i++) g.step(1 / 60, { ...NO_INPUT, ...input });
}

/**
 * Cour dégagée pour tester l'IA et le combat : ennemis existants neutralisés,
 * Élise au milieu de la neige (ligne 4, aucun obstacle entre x = 2 et x = 19).
 */
export function arena(d: Difficulty = 'hiver', seed = 1): Game {
  const g = makeGame(d, seed);
  for (const e of g.s.enemies.cour ?? []) e.mode = 'dead';
  g.s.p.x = 6.5;
  g.s.p.y = 4.5;
  g.s.p.angle = 0;
  g.s.p.cold = 0;
  g.drainEvents();
  return g;
}

/** Ajoute un ennemi dans la zone courante. */
export function addEnemy(g: Game, type: EnemyType, x: number, y: number, mode: EnemyMode = 'idle'): EnemyState {
  const e = spawnEnemy(g, `test:${type}:${x}:${y}`, type, x, y);
  e.mode = mode;
  (g.s.enemies[g.s.zone] ??= []).push(e);
  return e;
}

export const events = (g: Game): GameEvent[] => g.drainEvents();
