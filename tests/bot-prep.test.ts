import { describe, expect, it } from 'vitest';
import { manageChest } from '../src/bot/chest';
import { BotFighter } from '../src/bot/combat';
import { Navigator } from '../src/bot/nav';
import { NO_INPUT, type Input } from '../src/sim/ctx';
import { count } from '../src/sim/inventory';
import { addEnemy, arena, makeGame } from './helpers';

/** Préparation des boss : la malle n'est plus un piège à soins, et la Mère se finit au couteau. */
describe('bot : préparation des boss', () => {
  const stocked = () => {
    const g = makeGame('blizzard');
    g.s.cap = 12;
    g.s.inv = [
      { id: 'couteau', n: 1 },
      { id: 'revolver', n: 1 },
      { id: 'compresse', n: 1 },
    ];
    g.s.chest = [
      { id: 'compresse', n: 3 },
      { id: 'compresse', n: 3 },
      { id: 'alcool', n: 1 },
      { id: 'fusee', n: 1 },
      { id: 'fusil', n: 1 },
      { id: 'cartouches', n: 3 },
      { id: 'balles', n: 6 },
    ];
    return g;
  };

  it('au dernier poêle avant un boss, il reprend soins, fusées et munitions laissés dans la malle', () => {
    const g = stocked();
    manageChest(g, ['fusil', 'cartouches'], true);
    const s = g.s;
    expect(count(s.inv, 'fusil')).toBe(1);
    expect(count(s.inv, 'cartouches')).toBe(3);
    expect(count(s.inv, 'compresse')).toBe(7);
    expect(count(s.inv, 'alcool')).toBe(1);
    expect(count(s.inv, 'fusee')).toBe(1);
    expect(count(s.inv, 'balles')).toBe(6);
    expect(s.inv.length).toBeLessThanOrEqual(s.cap);
    expect(s.chest.length).toBe(0);
  });

  it('ne dépasse jamais la capacité du sac', () => {
    const g = stocked();
    g.s.cap = 6;
    manageChest(g, ['fusil', 'cartouches'], true);
    expect(g.s.inv.length).toBe(6);
    // Les soins passent avant les munitions de réserve.
    expect(count(g.s.inv, 'cartouches')).toBe(3);
    expect(count(g.s.inv, 'alcool')).toBe(1);
    expect(count(g.s.inv, 'compresse')).toBe(3);
    expect(count(g.s.inv, 'balles')).toBe(0);
  });

  it('à un poêle ordinaire, il garde des cases libres et laisse les soins en réserve', () => {
    const g = stocked();
    manageChest(g, []);
    expect(count(g.s.inv, 'compresse')).toBe(1);
    expect(g.s.cap - g.s.inv.length).toBeGreaterThanOrEqual(4);
  });

  const mereFight = (inv: { id: 'couteau' | 'revolver' | 'balles'; n: number }[]): Input => {
    const g = arena('blizzard');
    g.s.inv = inv;
    g.s.p.weapon = 'couteau';
    const mere = addEnemy(g, 'mere', 9.5, 4.5, 'chase');
    mere.hp = 150;
    const input: Input = { ...NO_INPUT };
    new BotFighter(g, new Navigator(g)).fight(mere, input);
    return input;
  };

  it('sans munitions ni fusée, il va au contact de la Mère au lieu de reculer sans fin', () => {
    expect(mereFight([{ id: 'couteau', n: 1 }]).mx).toBeGreaterThan(0);
  });

  it('avec une arme à feu chargée, il garde ses distances avec la Mère', () => {
    const input = mereFight([
      { id: 'couteau', n: 1 },
      { id: 'revolver', n: 1 },
      { id: 'balles', n: 12 },
    ]);
    expect(input.mx).toBeLessThan(0);
  });
});
