import { describe, expect, it } from 'vitest';
import { DEATH_REASONS, deathCause, nextReward, performanceLine, spokenTime, WIN_KICKERS, winKicker } from '../src/sim/praise';
import { addEnemy, arena } from './helpers';

describe('praise : fin de chapitre', () => {
  it('6 à 8 surtitres de victoire, tous différents, qui varient d’une partie à l’autre', () => {
    expect(WIN_KICKERS.length).toBeGreaterThanOrEqual(6);
    expect(WIN_KICKERS.length).toBeLessThanOrEqual(8);
    expect(new Set(WIN_KICKERS).size).toBe(WIN_KICKERS.length);
    const seen = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const g = arena('hiver', seed);
      g.s.time = 1800 + seed * 37;
      seen.add(winKicker(g.s));
    }
    expect(seen.size).toBeGreaterThanOrEqual(5);
    const g = arena('hiver', 3);
    expect(winKicker(g.s)).toBe(winKicker(g.s)); // même partie, même surtitre
  });

  it('la phrase nomme la performance : temps, combats, sauvegardes, morts', () => {
    const g = arena();
    Object.assign(g.s, { time: 2530, kills: 18, saves: 0, deaths: 0 });
    expect(performanceLine(g.s)).toBe('En 42 min : 18 ennemis vaincus, sans jamais sauvegarder, sans une seule mort.');
    Object.assign(g.s, { time: 4000, kills: 1, saves: 2, deaths: 3 });
    expect(performanceLine(g.s)).toBe('En 1 h 07 : 1 ennemi vaincu, malgré 3 morts.');
    Object.assign(g.s, { kills: 0, deaths: 1 });
    expect(performanceLine(g.s)).toBe('En 1 h 07 : sans combattre, malgré 1 mort.');
    expect(spokenTime(5)).toBe('1 min');
  });

  it('la prochaine récompense vient en dernier et dit quoi viser', () => {
    const g = arena();
    expect(nextReward(g.s, { unlocked: true })).toMatch(/vallée.*Blizzard/);
    expect(nextReward(g.s, {})).toMatch(/vallée/);
    g.s.chapter = 2;
    expect(nextReward(g.s, { rank: { letter: 'B', title: '' } })).toMatch(/rang A/);
    expect(nextReward(g.s, { rank: { letter: 'S', title: '' } })).toMatch(/Blizzard/);
    g.s.difficulty = 'veilleuse';
    expect(nextReward(g.s, { rank: { letter: 'A', title: '' } })).toMatch(/rang S, en Hiver ou en Blizzard/);
    g.s.difficulty = 'blizzard';
    g.s.photos = [1, 2, 3];
    expect(nextReward(g.s, { rank: { letter: 'S', title: '' } })).toMatch(/9 photographies/);
    g.s.photos = Array.from({ length: 12 }, (_, i) => i + 1);
    expect(nextReward(g.s, { rank: { letter: 'S', title: '' } })).toMatch(/plus de secret/);
  });
});

describe('praise : la mort dit pourquoi', () => {
  it('l’ennemi le plus proche encore debout est désigné, avec la règle qui aurait sauvé Élise', () => {
    const g = arena();
    addEnemy(g, 'veilleur', g.s.p.x + 3, g.s.p.y, 'chase');
    addEnemy(g, 'gele', g.s.p.x + 1, g.s.p.y, 'strike');
    expect(deathCause(g.s)).toBe('gele');
    expect(DEATH_REASONS[deathCause(g.s)].rule).toMatch(/Brûlez/);
  });

  it('un ennemi à terre ou trop loin ne compte pas ; sans ennemi, le froid ou l’usure', () => {
    const g = arena();
    addEnemy(g, 'gele', g.s.p.x + 1, g.s.p.y, 'down');
    addEnemy(g, 'loup', g.s.p.x + 9, g.s.p.y, 'chase');
    expect(deathCause(g.s)).toBe('inconnu');
    g.s.p.cold = 95;
    expect(deathCause(g.s)).toBe('froid');
    expect(DEATH_REASONS.froid.rule).toMatch(/poêle/);
  });

  it('chaque cause a une explication et une règle, courtes', () => {
    for (const r of Object.values(DEATH_REASONS)) {
      expect(r.why.length).toBeGreaterThan(5);
      expect(r.rule.length).toBeLessThanOrEqual(80);
    }
  });
});
