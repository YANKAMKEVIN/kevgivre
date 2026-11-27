import { ITEMS, type ItemId } from '../data/items';
import type { Game } from '../sim/game';

/** Objets que le bot range en priorité dans la malle quand la place manque. */
const STASH_ORDER: readonly ItemId[] = ['alcool', 'cartouches', 'fusil', 'fusee', 'compresse'];

/** Libère une case en abandonnant l'objet le moins utile (dernier recours, hors poêle). */
export function makeRoom(g: Game): void {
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

export function manageChest(g: Game, take: readonly ItemId[]): void {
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
    const id = STASH_ORDER.find(
      (x) => !take.includes(x) && s.inv.some((y) => y.id === x) && (ITEMS[x].cat !== 'arme' || s.p.weapon !== x),
    );
    if (!id) break;
    g.toChest(s.inv.findIndex((x) => x.id === id));
  }
}
