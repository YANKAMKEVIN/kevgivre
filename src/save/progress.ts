import type { Rank } from '../sim/rank';
import type { GameState } from '../sim/types';
import type { Profile } from './save';

const RANK_ORDER = ['S', 'A', 'B', 'C'];

/** Fin du chapitre I : fin vue, Blizzard débloqué. Renvoie true si Blizzard vient d'être débloqué. */
export function recordChapter1(p: Profile, good: boolean): boolean {
  const unlocked = !p.unlocks.blizzard;
  p.unlocks.blizzard = true;
  if (good) p.endings.good = true;
  else p.endings.bad = true;
  p.suspend = null;
  return unlocked;
}

/** Fin finale : fin de la vallée vue et meilleur rang. */
export function recordFinal(p: Profile, s: GameState, rank: Rank, good: boolean): void {
  if (good) p.endings.valleyGood = true;
  else p.endings.valleyBad = true;
  const better =
    !p.best ||
    RANK_ORDER.indexOf(rank.letter) < RANK_ORDER.indexOf(p.best.rank) ||
    (rank.letter === p.best.rank && s.time < p.best.time);
  if (better) p.best = { rank: rank.letter, time: s.time, difficulty: s.difficulty };
  p.suspend = null;
}
