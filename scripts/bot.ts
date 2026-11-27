import { SIM_DT } from '../src/core/loop';
import { Bot } from '../src/bot/bot';
import { Game } from '../src/sim/game';
import { newGame } from '../src/sim/state';
import type { Difficulty } from '../src/sim/types';
const diff = (process.argv[2] ?? 'hiver') as Difficulty;
const seed = Number(process.argv[3] ?? 1);
const verbose = process.argv.includes('-v');
const game = new Game(newGame(seed, diff));
const bot = new Bot(game);
let t = 0;
let last = -1;
let err = '';
try {
  while (t < 3 * 3600 && game.s.mode === 'playing') {
    const inp = bot.think(SIM_DT);
    game.step(SIM_DT, inp);
    for (const e of game.drainEvents()) {
      if (verbose && (e.t === 'msg' || e.t === 'hurt' || e.t === 'death'))
        console.log(`  [${t.toFixed(1)}] ${e.t} ${'text' in e ? e.text : 'dmg' in e ? e.dmg : ''}`);
    }
    if (bot.index !== last) {
      last = bot.index;
      const s = game.s;
      console.log(
        `${t.toFixed(0).padStart(5)}s #${bot.index} ${JSON.stringify(bot.step)} hp${s.p.hp.toFixed(0)} cold${s.p.cold.toFixed(0)} oil${s.p.oil.toFixed(0)} ${game.ammoLabel()} inv=${s.inv.map((x) => x.id + (x.n > 1 ? 'x' + x.n : '')).join(',')}`,
      );
    }
    t += SIM_DT;
  }
} catch (e) {
  err = (e as Error).message;
}
const s = game.s;
console.log(
  s.mode,
  err,
  `pos ${s.p.x.toFixed(1)},${s.p.y.toFixed(1)} zone ${s.zone} hp ${s.p.hp.toFixed(0)} t ${t.toFixed(0)} kills ${s.kills}`,
);
console.log(bot.log.join('\n'));
if (process.argv.includes('-e')) {
  const s2 = game.s;
  console.log(
    'ennemis',
    JSON.stringify((s2.enemies[s2.zone] ?? []).map((e) => [e.type, e.mode, e.x.toFixed(1), e.y.toFixed(1), Math.round(e.hp)])),
  );
  console.log('step', JSON.stringify(bot.step), 'warming?', s2.p.cold);
}
