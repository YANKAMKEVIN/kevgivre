import { Game } from '../src/sim/game';
import { allSettableFlags } from '../src/sim/interact';
import { newGame } from '../src/sim/state';
import type { Difficulty, GameState } from '../src/sim/types';
import { ZONE_IDS, type ZoneId } from '../src/world/types';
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
