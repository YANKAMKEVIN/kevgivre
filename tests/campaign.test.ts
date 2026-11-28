import { describe, expect, it } from 'vitest';
import { runBot } from '../src/bot/run';

/** Parcours complet joué par le bot, avec les mêmes règles que le joueur. */
describe('campagne complète', () => {
  it.each([
    ['veilleuse', 1],
    ['hiver', 2],
    ['hiver', 3],
    // Blizzard : dégâts ×1,45, ressources ×0,7. Le bot s'en sort grâce à ses replis (esquives et reculs).
    ['blizzard', 1],
    ['blizzard', 2],
    ['blizzard', 3],
    ['blizzard', 5],
  ] as const)(
    '%s (graine %i) : le bot termine les deux chapitres avec la bonne fin',
    (d, seed) => {
      const r = runBot(seed, d);
      expect(r.error).toBeUndefined();
      expect(r.ok).toBe(true);
      expect(r.game.s.flags['lucien_sauve']).toBe(true);
      expect(r.game.s.chapter).toBe(2);
      expect(r.game.s.flags['tocsin']).toBe(true);
      expect(r.game.s.flags['docteur_mort']).toBe(true);
      expect(r.game.s.docs.length).toBeGreaterThanOrEqual(33);
      expect(r.game.s.photos.length).toBe(12);
    },
    300_000,
  );

  it('le chapitre I seul se termine et laisse la partie prête pour le chapitre II', () => {
    const r = runBot(2, 'hiver', 3 * 3600, true);
    expect(r.ok).toBe(true);
    expect(r.game.s.chapter).toBe(1);
    expect(r.game.s.photos.length).toBe(7);
  }, 240_000);
});
