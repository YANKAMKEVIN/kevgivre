import { SIM_DT } from '../core/loop';
import { Game } from '../sim/game';
import { newGame } from '../sim/state';
import type { Difficulty } from '../sim/types';
import { Bot } from './bot';

export interface RunResult {
  ok: boolean;
  game: Game;
  bot: Bot;
  error?: string;
  simSeconds: number;
  /** Nombre de « réessayer » utilisés après une mort. */
  retries: number;
}

/**
 * Joue une partie complète sans affichage. `maxRetries` : comme un joueur, le bot peut
 * « réessayer » depuis l'entrée de la zone après une mort (0 = la première mort est un échec).
 */
export function runBot(
  seed: number,
  difficulty: Difficulty,
  maxSeconds = 3 * 3600,
  stopAfterChapter1 = false,
  maxRetries = 0,
): RunResult {
  const game = new Game(newGame(seed, difficulty));
  const bot = new Bot(game);
  let t = 0;
  let retries = 0;
  try {
    while (t < maxSeconds) {
      if (game.s.mode === 'ending') {
        if (game.s.chapter === 2 || stopAfterChapter1) break;
        game.startChapter2();
      }
      if (game.s.mode === 'dead' && retries < maxRetries) {
        retries++;
        game.retryFromCheckpoint();
        bot.onRetry();
      }
      if (game.s.mode === 'dead')
        throw new Error(`Mort dans ${game.s.zone} à l'étape ${bot.index} (${JSON.stringify(bot.step)})`);
      const input = bot.think(SIM_DT);
      game.step(SIM_DT, input);
      game.drainEvents();
      t += SIM_DT;
    }
  } catch (e) {
    return { ok: false, game, bot, error: (e as Error).message, simSeconds: t, retries };
  }
  return {
    ok: game.s.mode === 'ending' && (stopAfterChapter1 || game.s.chapter === 2),
    game,
    bot,
    simSeconds: t,
    retries,
    error: game.s.mode === 'ending' ? undefined : 'temps écoulé',
  };
}
