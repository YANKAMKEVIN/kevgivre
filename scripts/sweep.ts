import { runBot } from '../src/bot/run';
import type { Difficulty } from '../src/sim/types';

/** Balayage : fait jouer le bot sur plusieurs graines et résume (npx tsx scripts/sweep.ts blizzard 1-8 [réessais]). */
const diff = (process.argv[2] ?? 'hiver') as Difficulty;
const [a, b] = (process.argv[3] ?? '1-6').split('-').map(Number) as [number, number?];
const retries = Number(process.argv[4] ?? 0);
let ok = 0;
for (let seed = a; seed <= (b ?? a); seed++) {
  const r = runBot(seed, diff, 3 * 3600, false, retries);
  if (r.ok) ok++;
  const s = r.game.s;
  console.log(
    `${diff} graine ${seed} : ${r.ok ? 'OK' : 'ÉCHEC'} étape ${r.bot.index} zone ${s.zone} chap ${s.chapter} réessais ${r.retries} t ${r.simSeconds.toFixed(0)}s${r.error ? ' — ' + r.error.slice(0, 90) : ''}`,
  );
}
console.log(`${ok}/${(b ?? a) - a + 1} parties terminées`);
