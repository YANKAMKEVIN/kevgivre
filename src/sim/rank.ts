import type { GameState } from './types';

export interface Rank {
  letter: 'S' | 'A' | 'B' | 'C';
  title: string;
}

/** Rang de fin de partie : temps, sauvegardes, morts et difficulté. */
export function computeRank(s: GameState): Rank {
  // Le barème vaut pour une partie complète ; le chapitre II double à peu près la durée.
  const min = s.time / 60 / (s.chapter === 2 ? 1.9 : 1);
  const bonus = s.difficulty === 'blizzard' ? 1.4 : s.difficulty === 'veilleuse' ? 0.75 : 1;
  const score = min / bonus + s.saves * 4 + s.deaths * 6;
  if (score < 70 && s.difficulty !== 'veilleuse') return { letter: 'S', title: 'Flamme éternelle' };
  if (score < 120) return { letter: 'A', title: 'Lanterne sûre' };
  if (score < 190) return { letter: 'B', title: 'Braise tenace' };
  return { letter: 'C', title: 'Dernière allumette' };
}
