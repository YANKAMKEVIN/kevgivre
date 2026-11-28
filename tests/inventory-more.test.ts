import { describe, expect, it } from 'vitest';
import { ITEMS, RECIPES, type ItemId } from '../src/data/items';
import { add, combine, combineBlock, compact, count, remove, room, transfer, BASE_CAPACITY } from '../src/sim/inventory';
import type { Slot } from '../src/sim/types';
import { makeGame } from './helpers';

/** Sac plein : 8 cases, chacune une pile entamée. */
function fullBag(): Slot[] {
  return [
    { id: 'compresse', n: 2 },
    { id: 'alcool', n: 2 },
    { id: 'couteau', n: 1 },
    { id: 'revolver', n: 1 },
    { id: 'fusil', n: 1 },
    { id: 'huile', n: 1 },
    { id: 'allumettes', n: 1 },
    { id: 'fusible', n: 1 },
  ];
}

describe('inventaire : cas limites', () => {
  it('room compte les piles entamées et les cases libres', () => {
    const stack = ITEMS.balles.stack;
    const inv: Slot[] = [{ id: 'balles', n: stack - 5 }];
    expect(room(inv, 1, 'balles')).toBe(5);
    expect(room(inv, 3, 'balles')).toBe(5 + 2 * stack);
    expect(room(inv, 1, 'compresse')).toBe(0);
  });

  it('add complète d’abord les piles existantes avant d’ouvrir une case', () => {
    const inv: Slot[] = [{ id: 'balles', n: 1 }];
    add(inv, 8, 'balles', 3);
    expect(inv).toEqual([{ id: 'balles', n: 4 }]);
  });

  it('add renvoie ce qui a réellement été ajouté quand le sac déborde', () => {
    const inv: Slot[] = [];
    const stack = ITEMS.compresse.stack;
    expect(add(inv, 2, 'compresse', 10)).toBe(2 * stack);
    expect(inv.length).toBe(2);
  });

  it('remove vide les piles depuis la fin et ne retire pas plus qu’il n’y a', () => {
    const inv: Slot[] = [
      { id: 'balles', n: 5 },
      { id: 'huile', n: 1 },
      { id: 'balles', n: 2 },
    ];
    expect(remove(inv, 'balles', 3)).toBe(3);
    expect(inv).toEqual([
      { id: 'balles', n: 4 },
      { id: 'huile', n: 1 },
    ]);
    expect(remove(inv, 'fusee', 1)).toBe(0);
    expect(remove(inv, 'balles', 99)).toBe(4);
    expect(inv).toEqual([{ id: 'huile', n: 1 }]);
  });

  it('compact respecte la taille des piles et l’ordre d’apparition', () => {
    const stack = ITEMS.balles.stack;
    const inv: Slot[] = [
      { id: 'huile', n: 1 },
      { id: 'balles', n: stack - 1 },
      { id: 'balles', n: stack - 1 },
    ];
    compact(inv);
    expect(inv.map((s) => s.id)).toEqual(['huile', 'balles', 'balles']);
    expect(inv[1]?.n).toBe(stack);
    expect(count(inv, 'balles')).toBe(2 * stack - 2);
  });

  it('transfer partiel : la case reste avec le reliquat', () => {
    const stack = ITEMS.balles.stack;
    const inv: Slot[] = [{ id: 'balles', n: 10 }];
    const chest: Slot[] = [{ id: 'balles', n: stack - 4 }];
    expect(transfer(inv, chest, 1, 0)).toBe(false);
    expect(inv).toEqual([{ id: 'balles', n: 6 }]);
    expect(count(chest, 'balles')).toBe(stack);
    expect(transfer(inv, chest, 1, 5)).toBe(false);
  });

  it('chaque recette est dans les deux sens et produit un objet existant', () => {
    for (const r of RECIPES) {
      for (const [a, b] of [
        [r.a, r.b],
        [r.b, r.a],
      ] as Array<[ItemId, ItemId]>) {
        const inv: Slot[] = [
          { id: a, n: 1 },
          { id: b, n: 1 },
        ];
        expect(combine(inv, BASE_CAPACITY, 0, 1)).toBe(r.out);
        expect(ITEMS[r.out]).toBeDefined();
        expect(count(inv, r.out)).toBe(r.n);
      }
    }
  });

  it('combiner une case avec elle-même ou une case vide ne fait rien', () => {
    const inv: Slot[] = [{ id: 'compresse', n: 2 }];
    expect(combine(inv, 8, 0, 0)).toBeNull();
    expect(combine(inv, 8, 0, 3)).toBeNull();
    expect(inv).toEqual([{ id: 'compresse', n: 2 }]);
  });

  it('bug corrigé : sac plein, la combinaison est refusée sans rien consommer ni dépasser la capacité', () => {
    const inv = fullBag();
    expect(combineBlock(inv, 8, 0, 1)).toBe('place');
    expect(combine(inv, 8, 0, 1)).toBeNull();
    expect(inv).toEqual(fullBag());
    expect(inv.length).toBeLessThanOrEqual(8);
  });

  it('sac plein mais une pile se vide : la combinaison passe', () => {
    const inv = fullBag();
    inv[0] = { id: 'compresse', n: 1 };
    expect(combineBlock(inv, 8, 0, 1)).toBeNull();
    expect(combine(inv, 8, 0, 1)).toBe('pansement');
    expect(inv.length).toBeLessThanOrEqual(8);
  });

  it('Game.combine explique pourquoi la combinaison échoue', () => {
    const g = makeGame();
    g.s.inv = fullBag();
    expect(g.combine(0, 1)).toBe(false);
    expect(g.drainEvents()).toContainEqual({ t: 'msg', text: 'Pas assez de place dans le sac pour le résultat.' });
    expect(g.combine(2, 3)).toBe(false);
    expect(g.drainEvents()).toContainEqual({ t: 'msg', text: 'Ces deux objets ne vont pas ensemble.' });
  });
});

describe('inventaire du joueur (actions de l’interface)', () => {
  it('équiper une arme, remplir la lanterne, refuser une lanterne pleine', () => {
    const g = makeGame();
    add(g.s.inv, g.s.cap, 'revolver', 1);
    add(g.s.inv, g.s.cap, 'huile', 2);
    g.useItem(g.s.inv.findIndex((x) => x.id === 'revolver'));
    expect(g.s.p.weapon).toBe('revolver');
    g.s.p.oil = 10;
    g.useItem(g.s.inv.findIndex((x) => x.id === 'huile'));
    expect(g.s.p.oil).toBe(100);
    expect(count(g.s.inv, 'huile')).toBe(1);
    g.useItem(g.s.inv.findIndex((x) => x.id === 'huile'));
    expect(count(g.s.inv, 'huile')).toBe(1);
  });

  it('un soin à pleine santé n’est pas gaspillé, le laudanum réchauffe', () => {
    const g = makeGame();
    g.useItem(g.s.inv.findIndex((x) => x.id === 'compresse'));
    expect(count(g.s.inv, 'compresse')).toBe(1);
    add(g.s.inv, g.s.cap, 'laudanum', 1);
    g.s.p.cold = 90;
    g.s.p.hp = 10;
    g.useItem(g.s.inv.findIndex((x) => x.id === 'laudanum'));
    expect(g.s.p.hp).toBe(100);
    expect(g.s.p.cold).toBe(0);
  });

  it('jeter l’arme en main remet le couteau ; le couteau ne se jette pas', () => {
    const g = makeGame();
    add(g.s.inv, g.s.cap, 'revolver', 1);
    g.useItem(g.s.inv.findIndex((x) => x.id === 'revolver'));
    expect(g.discard(g.s.inv.findIndex((x) => x.id === 'revolver'))).toBe(true);
    expect(g.s.p.weapon).toBe('couteau');
    expect(g.discard(g.s.inv.findIndex((x) => x.id === 'couteau'))).toBe(false);
  });

  it('malle : aller-retour d’une case', () => {
    const g = makeGame();
    const i = g.s.inv.findIndex((x) => x.id === 'compresse');
    expect(g.toChest(i)).toBe(true);
    expect(count(g.s.chest, 'compresse')).toBe(1);
    expect(count(g.s.inv, 'compresse')).toBe(0);
    expect(g.fromChest(0)).toBe(true);
    expect(count(g.s.inv, 'compresse')).toBe(1);
  });
});
