import type { Zone } from '../world/zone';
import type { GameState } from './types';
import { blocked } from './world';

/** Le cercle (x, y, r) chevauche-t-il une case bloquante ? */
export function circleBlocked(s: GameState, zone: Zone, x: number, y: number, r: number): boolean {
  const x0 = Math.floor(x - r);
  const x1 = Math.floor(x + r);
  const y0 = Math.floor(y - r);
  const y1 = Math.floor(y + r);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      if (!blocked(s, zone, tx, ty)) continue;
      const cx = Math.max(tx, Math.min(x, tx + 1));
      const cy = Math.max(ty, Math.min(y, ty + 1));
      if ((x - cx) ** 2 + (y - cy) ** 2 < r * r) return true;
    }
  }
  return false;
}

/**
 * Déplace un cercle en glissant le long des murs (axe X puis axe Y, en sous-pas).
 * Renvoie la nouvelle position.
 */
export function moveCircle(
  s: GameState,
  zone: Zone,
  x: number,
  y: number,
  dx: number,
  dy: number,
  r: number,
): { x: number; y: number; hitWall: boolean } {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / (r * 0.5)));
  let hitWall = false;
  for (let i = 0; i < steps; i++) {
    const nx = x + dx / steps;
    if (!circleBlocked(s, zone, nx, y, r)) x = nx;
    else hitWall = true;
    const ny = y + dy / steps;
    if (!circleBlocked(s, zone, x, ny, r)) y = ny;
    else hitWall = true;
  }
  return { x, y, hitWall };
}

/** Case libre la plus proche de (tx, ty), en spirale. */
export function nearestFree(s: GameState, zone: Zone, tx: number, ty: number, r = 0.3): { x: number; y: number } {
  for (let rad = 1; rad < 6; rad++) {
    const cands: Array<[number, number]> = [];
    for (let dy = -rad; dy <= rad; dy++) {
      for (let dx = -rad; dx <= rad; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== rad) continue;
        cands.push([tx + dx, ty + dy]);
      }
    }
    // Priorité aux voisins orthogonaux, puis au sud (on « entre » par une porte).
    cands.sort((a, b) => score(a) - score(b));
    for (const [x, y] of cands) {
      if (!circleBlocked(s, zone, x + 0.5, y + 0.5, r)) return { x: x + 0.5, y: y + 0.5 };
    }
  }
  return { x: tx + 0.5, y: ty + 0.5 };

  function score([x, y]: [number, number]): number {
    const dx = x - tx;
    const dy = y - ty;
    return Math.abs(dx) + Math.abs(dy) + (dx !== 0 && dy !== 0 ? 0.5 : 0);
  }
}
