import { describe, expect, it } from 'vitest';
import { add, combine, compact, count, has, remove, room, transfer } from '../src/sim/inventory';
import type { Slot } from '../src/sim/types';

describe('inventaire', () => {
  it('empile jusqu’à la limite puis ouvre une nouvelle case', () => {
    const inv: Slot[] = [];
    expect(add(inv, 8, 'balles', 40)).toBe(40);
    expect(count(inv, 'balles')).toBe(40);
    expect(inv.length).toBeGreaterThan(1);
  });

  it('refuse ce qui dépasse la capacité', () => {
    const inv: Slot[] = [];
    expect(add(inv, 1, 'couteau', 1)).toBe(1);
    expect(add(inv, 1, 'revolver', 1)).toBe(0);
    expect(room(inv, 1, 'revolver')).toBe(0);
  });

  it('retire et supprime les cases vides', () => {
    const inv: Slot[] = [{ id: 'compresse', n: 2 }];
    expect(remove(inv, 'compresse', 1)).toBe(1);
    expect(has(inv, 'compresse')).toBe(true);
    remove(inv, 'compresse', 5);
    expect(inv).toEqual([]);
  });

  it('compresse + alcool donne un pansement', () => {
    const inv: Slot[] = [
      { id: 'compresse', n: 1 },
      { id: 'alcool', n: 1 },
    ];
    expect(combine(inv, 8, 0, 1)).toBe('pansement');
    expect(count(inv, 'pansement')).toBe(1);
    expect(count(inv, 'compresse')).toBe(0);
  });

  it('une combinaison impossible ne touche à rien', () => {
    const inv: Slot[] = [
      { id: 'couteau', n: 1 },
      { id: 'alcool', n: 1 },
    ];
    expect(combine(inv, 8, 0, 1)).toBeNull();
    expect(inv.length).toBe(2);
  });

  it('transfère une case entière vers la malle', () => {
    const inv: Slot[] = [{ id: 'balles', n: 12 }];
    const chest: Slot[] = [];
    expect(transfer(inv, chest, 40, 0)).toBe(true);
    expect(inv).toEqual([]);
    expect(count(chest, 'balles')).toBe(12);
  });

  it('regroupe les piles incomplètes', () => {
    const inv: Slot[] = [
      { id: 'balles', n: 3 },
      { id: 'compresse', n: 1 },
      { id: 'balles', n: 4 },
    ];
    compact(inv);
    expect(inv.filter((s) => s.id === 'balles').length).toBe(1);
    expect(count(inv, 'balles')).toBe(7);
  });
});
