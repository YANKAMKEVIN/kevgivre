import type { GameState } from '../sim/types';
import { blocked, entSolid } from '../sim/world';
import type { Zone } from './zone';

/**
 * Cases atteignables depuis (sx, sy) en 4-connexité, dans l'état donné.
 * Sert aux tests de cohérence des cartes.
 */
export function reachable(s: GameState, zone: Zone, sx: number, sy: number): Set<number> {
  const seen = new Set<number>([sy * zone.w + sx]);
  const queue: Array<[number, number]> = [[sx, sy]];
  while (queue.length) {
    const [x, y] = queue.shift() as [number, number];
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const nx = x + dx;
      const ny = y + dy;
      const k = ny * zone.w + nx;
      if (seen.has(k) || !zone.inBounds(nx, ny) || blocked(s, zone, nx, ny)) continue;
      seen.add(k);
      queue.push([nx, ny]);
    }
  }
  return seen;
}

/** Entités inaccessibles quand toutes les serrures sont ouvertes. */
export function unreachableEntities(s: GameState, zone: Zone): string[] {
  const start = zone.ents.find((e) => e.def.k === 'start' || e.ch === 'z');
  if (!start) return ['(pas de point d’entrée)'];
  // Départ : une case libre voisine de l'entrée.
  let from: [number, number] | null = null;
  for (const [dx, dy] of [
    [0, 1],
    [0, -1],
    [1, 0],
    [-1, 0],
    [0, 0],
  ] as const) {
    if (!blocked(s, zone, start.x + dx, start.y + dy)) {
      from = [start.x + dx, start.y + dy];
      break;
    }
  }
  if (!from) return ['(entrée murée)'];
  const r = reachable(s, zone, from[0], from[1]);
  const out: string[] = [];
  for (const e of zone.ents) {
    const ok = entSolid(s, e)
      ? [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ].some(([dx, dy]) => r.has((e.y + (dy as number)) * zone.w + e.x + (dx as number)))
      : r.has(e.y * zone.w + e.x);
    if (!ok) out.push(`${e.key} (${e.def.k}) en ${e.x},${e.y}`);
  }
  return out;
}
