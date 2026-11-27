import { ZONE_DEFS } from '../data/zones';
import type { Lock, ZoneId } from '../world/types';
import { parseZone, type Ent, type Zone } from '../world/zone';
import type { GameState } from './types';

const cache = new Map<ZoneId, Zone>();
const entIndex = new Map<ZoneId, Map<number, Ent[]>>();

export function getZone(id: ZoneId): Zone {
  let z = cache.get(id);
  if (!z) {
    z = parseZone(ZONE_DEFS[id]);
    cache.set(id, z);
    const idx = new Map<number, Ent[]>();
    for (const e of z.ents) {
      const k = e.y * z.w + e.x;
      const list = idx.get(k) ?? [];
      list.push(e);
      idx.set(k, list);
    }
    entIndex.set(id, idx);
  }
  return z;
}

export const hasFlag = (s: GameState, f: string): boolean => s.flags[f] === true;

/** L'entité existe-t-elle dans l'état courant (conditions et ramassage) ? */
export function entActive(s: GameState, e: Ent): boolean {
  const d = e.def;
  if (d.needs && !hasFlag(s, d.needs)) return false;
  if (d.unless && hasFlag(s, d.unless)) return false;
  if (s.taken[e.key]) return false;
  return true;
}

/** Un verrou est-il ouvert ? (clé déjà utilisée, code trouvé ou drapeaux levés) */
export function lockOpen(s: GameState, e: Ent, lock: Lock | undefined): boolean {
  if (!lock) return true;
  if (hasFlag(s, `open:${e.key}`)) return true;
  if ('flags' in lock) return lock.flags.every((f) => hasFlag(s, f));
  return false;
}

/** L'entité bloque-t-elle le passage ? */
export function entSolid(s: GameState, e: Ent): boolean {
  switch (e.def.k) {
    case 'stove':
    case 'brazier':
    case 'socket':
    case 'organ':
    case 'exit':
    case 'lamp':
      return true;
    case 'door':
      return !lockOpen(s, e, e.def.lock);
    default:
      return false;
  }
}

export function entsAt(zone: Zone, x: number, y: number): readonly Ent[] {
  getZone(zone.id);
  return entIndex.get(zone.id)?.get(y * zone.w + x) ?? [];
}

/** Case infranchissable (décor ou entité solide active). */
export function blocked(s: GameState, zone: Zone, x: number, y: number): boolean {
  if (zone.solidTile(x, y)) return true;
  for (const e of entsAt(zone, x, y)) if (entActive(s, e) && entSolid(s, e)) return true;
  return false;
}

/** Case qui arrête la vue et la lumière. */
export function opaque(s: GameState, zone: Zone, x: number, y: number): boolean {
  if (zone.opaqueTile(x, y)) return true;
  for (const e of entsAt(zone, x, y)) {
    if ((e.def.k === 'door' || e.def.k === 'exit') && entActive(s, e) && entSolid(s, e)) return true;
  }
  return false;
}

/**
 * Lancer de rayon (DDA) depuis (x, y) ; renvoie la distance jusqu'au premier obstacle opaque,
 * plafonnée à `max`.
 */
export function castRay(s: GameState, zone: Zone, x: number, y: number, a: number, max: number): number {
  const dx = Math.cos(a);
  const dy = Math.sin(a);
  let mx = Math.floor(x);
  let my = Math.floor(y);
  const stepX = dx > 0 ? 1 : -1;
  const stepY = dy > 0 ? 1 : -1;
  const ddx = dx === 0 ? Infinity : Math.abs(1 / dx);
  const ddy = dy === 0 ? Infinity : Math.abs(1 / dy);
  let sx = dx > 0 ? (mx + 1 - x) * ddx : (x - mx) * ddx;
  let sy = dy > 0 ? (my + 1 - y) * ddy : (y - my) * ddy;
  let d = 0;
  for (let i = 0; i < 128; i++) {
    if (sx < sy) {
      d = sx;
      sx += ddx;
      mx += stepX;
    } else {
      d = sy;
      sy += ddy;
      my += stepY;
    }
    if (d >= max) return max;
    if (opaque(s, zone, mx, my)) return d;
  }
  return max;
}

/** Ligne de vue dégagée entre deux points. */
export function lineOfSight(s: GameState, zone: Zone, x0: number, y0: number, x1: number, y1: number): boolean {
  const d = Math.hypot(x1 - x0, y1 - y0);
  if (d < 1e-6) return true;
  return castRay(s, zone, x0, y0, Math.atan2(y1 - y0, x1 - x0), d) >= d - 1e-6;
}

/** Ligne de tir : les meubles bas n'arrêtent pas les balles, seuls les obstacles opaques. */
export const lineOfFire = lineOfSight;
