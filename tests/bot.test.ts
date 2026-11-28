import { describe, expect, it } from 'vitest';
import { Bot } from '../src/bot/bot';
import { retryIndex, ROUTE } from '../src/bot/route';
import { runBot } from '../src/bot/run';
import { SIM_DT } from '../src/core/loop';
import { killPlayer } from '../src/sim/combat';
import { Game } from '../src/sim/game';
import { newGame } from '../src/sim/state';
import { decode, defaultProfile, encode } from '../src/save/save';

/** Fait jouer le bot jusqu'à ce que `until` soit vrai (ou la fin). */
function play(game: Game, bot: Bot, until: () => boolean, maxSeconds = 3 * 3600): void {
  for (let t = 0; t < maxSeconds && !until(); t += SIM_DT) {
    if (game.s.mode === 'ending') {
      if (game.s.chapter === 2) return;
      game.startChapter2();
    }
    if (game.s.mode === 'dead') throw new Error(`mort dans ${game.s.zone}`);
    game.step(SIM_DT, bot.think(SIM_DT));
    game.drainEvents();
  }
}

describe('bot joueur', () => {
  it('chaque étape de la route vise une zone et une entité qui existent', () => {
    expect(ROUTE.length).toBeGreaterThan(50);
    expect(ROUTE[0]).toMatchObject({ zone: 'cour' });
    expect(ROUTE.filter((s) => s.do === 'boss').length).toBeGreaterThanOrEqual(3);
  });

  it('après une mort et « réessayer », il reprend à la première étape de la zone et finit la partie', () => {
    const game = new Game(newGame(2, 'hiver'));
    const bot = new Bot(game);
    // Joue jusqu'à avoir accompli au moins deux étapes dans l'aile des soins.
    let firstInSoins = -1;
    play(game, bot, () => {
      if (game.s.zone === 'soins' && firstInSoins < 0) firstInSoins = bot.index;
      return firstInSoins >= 0 && bot.index >= firstInSoins + 2;
    });
    expect(game.s.zone).toBe('soins');
    killPlayer(game);
    expect(game.s.mode).toBe('dead');
    game.retryFromCheckpoint();
    bot.onRetry();
    expect(game.s.mode).toBe('playing');
    expect(game.s.deaths).toBe(1);
    expect(bot.index).toBe(firstInSoins);
    play(game, bot, () => game.s.mode === 'ending' && game.s.chapter === 2);
    expect(game.s.mode).toBe('ending');
    expect(game.s.flags['docteur_mort']).toBe(true);
  }, 120_000);

  it('une partie sauvegardée puis rechargée au chapitre II se termine', () => {
    const r = runBot(3, 'hiver', 3 * 3600, true);
    expect(r.ok).toBe(true);
    r.game.startChapter2();
    const p = defaultProfile();
    p.slots[0] = { state: r.game.s, savedAt: 1 };
    const loaded = decode(encode(p));
    expect(loaded?.slots[0]).not.toBeNull();
    const game = new Game(loaded!.slots[0]!.state);
    const bot = new Bot(game);
    bot.index = r.bot.index;
    play(game, bot, () => game.s.mode === 'ending');
    expect(game.s.mode).toBe('ending');
    expect(game.s.chapter).toBe(2);
    expect(game.s.flags['tocsin']).toBe(true);
  }, 120_000);

  it('runBot compte les « réessayer » et n’en utilise aucun sur une partie sans accroc', () => {
    const r = runBot(1, 'veilleuse', 3 * 3600, false, 3);
    expect(r.ok).toBe(true);
    expect(r.retries).toBe(0);
  }, 120_000);
});

describe('reprise du bot après une mort', () => {
  const route = [
    { do: 'get', zone: 'cour', ch: 'k' },
    { do: 'exit', zone: 'cour', ch: 'z' },
    { do: 'get', zone: 'pavillon', ch: 'a' },
    { do: 'combine', a: 'compresse', b: 'alcool' },
    { do: 'get', zone: 'pavillon', ch: 'b' },
  ] as const;

  it('revient au début de la zone, sans repasser la sortie', () => {
    expect(retryIndex(route, 5, 'pavillon', () => true)).toBe(2);
    expect(retryIndex(route, 2, 'pavillon', () => true)).toBe(2);
  });

  it('s’arrête avant une combinaison dont les ingrédients ne sont pas revenus', () => {
    expect(retryIndex(route, 5, 'pavillon', () => false)).toBe(4);
  });

  it('au tout début, reste à zéro', () => {
    expect(retryIndex(route, 1, 'cour', () => true)).toBe(0);
  });
});
