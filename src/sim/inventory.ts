import { findRecipe, ITEMS, type ItemId } from '../data/items';
import type { Slot } from './types';

export const BASE_CAPACITY = 8;
export const MAX_CAPACITY = 12;

export function count(inv: readonly Slot[], id: ItemId): number {
  let n = 0;
  for (const s of inv) if (s.id === id) n += s.n;
  return n;
}

export const has = (inv: readonly Slot[], id: ItemId, n = 1): boolean => count(inv, id) >= n;

/** Combien d'unités de `id` peuvent encore entrer. */
export function room(inv: readonly Slot[], cap: number, id: ItemId): number {
  const stack = ITEMS[id].stack;
  let free = 0;
  for (const s of inv) if (s.id === id) free += stack - s.n;
  free += Math.max(0, cap - inv.length) * stack;
  return free;
}

/** Ajoute jusqu'à `n` unités ; renvoie le nombre réellement ajouté. */
export function add(inv: Slot[], cap: number, id: ItemId, n: number): number {
  const stack = ITEMS[id].stack;
  let left = n;
  for (const s of inv) {
    if (left <= 0) break;
    if (s.id !== id || s.n >= stack) continue;
    const k = Math.min(left, stack - s.n);
    s.n += k;
    left -= k;
  }
  while (left > 0 && inv.length < cap) {
    const k = Math.min(left, stack);
    inv.push({ id, n: k });
    left -= k;
  }
  return n - left;
}

/** Retire jusqu'à `n` unités ; renvoie le nombre retiré. */
export function remove(inv: Slot[], id: ItemId, n: number): number {
  let left = n;
  for (let i = inv.length - 1; i >= 0 && left > 0; i--) {
    const s = inv[i] as Slot;
    if (s.id !== id) continue;
    const k = Math.min(left, s.n);
    s.n -= k;
    left -= k;
    if (s.n <= 0) inv.splice(i, 1);
  }
  return n - left;
}

/** Regroupe les piles incomplètes d'un même objet. */
export function compact(inv: Slot[]): void {
  const order: ItemId[] = [];
  const totals = new Map<ItemId, number>();
  for (const s of inv) {
    if (!totals.has(s.id)) order.push(s.id);
    totals.set(s.id, (totals.get(s.id) ?? 0) + s.n);
  }
  inv.length = 0;
  for (const id of order) {
    let n = totals.get(id) ?? 0;
    const stack = ITEMS[id].stack;
    while (n > 0) {
      const k = Math.min(n, stack);
      inv.push({ id, n: k });
      n -= k;
    }
  }
}

/** Pourquoi deux cases ne se combinent pas : pas de recette, ou pas de place pour le résultat. */
export type CombineBlock = 'recette' | 'place';

/** Vérifie une combinaison sans rien modifier ; null si elle est possible. */
export function combineBlock(inv: readonly Slot[], cap: number, i: number, j: number): CombineBlock | null {
  const a = inv[i];
  const b = inv[j];
  if (!a || !b || i === j) return 'recette';
  const r = findRecipe(a.id, b.id);
  if (!r) return 'recette';
  const after = inv.map((s) => ({ ...s }));
  remove(after, a.id, 1);
  remove(after, b.id, 1);
  return room(after, cap, r.out) >= r.n ? null : 'place';
}

/**
 * Combine deux cases. Renvoie l'objet obtenu, ou null si la recette n'existe pas
 * ou si le résultat ne tient pas dans le sac (rien n'est alors consommé).
 */
export function combine(inv: Slot[], cap: number, i: number, j: number): ItemId | null {
  if (combineBlock(inv, cap, i, j)) return null;
  const a = inv[i] as Slot;
  const b = inv[j] as Slot;
  const r = findRecipe(a.id, b.id) as { out: ItemId; n: number };
  const ida = a.id;
  const idb = b.id;
  remove(inv, ida, 1);
  remove(inv, idb, 1);
  add(inv, cap, r.out, r.n);
  return r.out;
}

/** Déplace une case entière d'un inventaire à l'autre ; renvoie true si tout a été déplacé. */
export function transfer(from: Slot[], to: Slot[], toCap: number, index: number): boolean {
  const s = from[index];
  if (!s) return false;
  const moved = add(to, toCap, s.id, s.n);
  s.n -= moved;
  if (s.n <= 0) from.splice(index, 1);
  return moved > 0 && s.n <= 0;
}
