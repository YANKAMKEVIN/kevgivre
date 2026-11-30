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

/** Avant un boss : soins et munitions repris dans la malle, par ordre de priorité. */
const BOSS_KIT: readonly ItemId[] = ['pansement', 'alcool', 'compresse', 'fusee', 'balles', 'cartouches'];

/**
 * Rangement de la malle au poêle. `take` : objets repris. `boss` : dernier poêle avant un boss,
 * on remplit le sac avec les soins et les munitions laissés dans la malle (BOSS_KIT) au lieu
 * de garder des cases libres.
 */
export function manageChest(g: Game, take: readonly ItemId[], boss = false): void {
  const s = g.s;
  for (const id of take) {
    const i = s.chest.findIndex((x) => x.id === id);
    if (i >= 0) g.fromChest(i);
  }
  const keep = boss ? [...take, ...BOSS_KIT] : take;
  if (boss) {
    for (const id of BOSS_KIT) {
      // Une pile peut n'être reprise qu'en partie (complément d'une pile du sac) : on continue tant qu'il y a de la place.
      const room = (): boolean => s.inv.length < s.cap || s.inv.some((x) => x.id === id && x.n < ITEMS[id].stack);
      for (let guard = 0; guard < 20 && room(); guard++) {
        const i = s.chest.findIndex((x) => x.id === id);
        if (i < 0) break;
        g.fromChest(i);
      }
    }
  }
  // Piles en double (huile, balles…) : on garde la première, sauf la trousse du boss.
  for (let i = s.inv.length - 1; i >= 0; i--) {
    const id = s.inv[i]!.id;
    if (!keep.includes(id) && s.inv.findIndex((x) => x.id === id) < i) g.toChest(i);
  }
  if (boss) return;
  let guard = 0;
  while (s.cap - s.inv.length < 4 && guard++ < 10) {
    const id = STASH_ORDER.find(
      (x) => !take.includes(x) && s.inv.some((y) => y.id === x) && (ITEMS[x].cat !== 'arme' || s.p.weapon !== x),
    );
    if (!id) break;
    g.toChest(s.inv.findIndex((x) => x.id === id));
  }
}
