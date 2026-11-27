import { describe, expect, it } from 'vitest';
import { runBot } from '../src/bot/run';

/** Parcours complet joué par le bot, avec les mêmes règles que le joueur. */
describe('campagne complète', () => {
  it.each([
    ['veilleuse', 1],
    ['hiver', 2],
    ['hiver', 3],
  ] as const)(
    '%s (graine %i) : le bot termine le jeu avec la bonne fin',
    (d, seed) => {
      const r = runBot(seed, d);
      expect(r.error).toBeUndefined();
      expect(r.ok).toBe(true);
      expect(r.game.s.flags['lucien_sauve']).toBe(true);
      expect(r.game.s.docs.length).toBeGreaterThanOrEqual(20);
      expect(r.game.s.photos.length).toBe(7);
    },
    240_000,
  );
});
