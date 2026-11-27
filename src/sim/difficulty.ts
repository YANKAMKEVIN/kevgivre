import type { Difficulty } from './types';

export interface DifficultyDef {
  label: string;
  desc: string;
  /** Multiplicateur des dégâts subis. */
  dmgTaken: number;
  enemyHp: number;
  enemySpeed: number;
  /** Multiplicateur des munitions et soins ramassés. */
  supplies: number;
  cold: number;
  /** Une sauvegarde coûte-t-elle une allumette ? */
  saveCost: boolean;
  /** Délai avant qu'un Gelé à terre ne se relève (s). */
  reviveAfter: number;
  /** Le froid peut-il tuer ? */
  coldKills: boolean;
}

export const DIFFICULTIES: Record<Difficulty, DifficultyDef> = {
  veilleuse: {
    label: 'Veilleuse',
    desc: 'Pour l’histoire. Sauvegardes gratuites, ennemis moins coriaces, provisions généreuses.',
    dmgTaken: 0.6,
    enemyHp: 0.75,
    enemySpeed: 0.9,
    supplies: 1.5,
    cold: 0.6,
    saveCost: false,
    reviveAfter: 90,
    coldKills: false,
  },
  hiver: {
    label: 'Hiver',
    desc: 'L’expérience prévue. Chaque sauvegarde brûle une allumette, chaque balle compte.',
    dmgTaken: 1,
    enemyHp: 1,
    enemySpeed: 1,
    supplies: 1,
    cold: 1,
    saveCost: true,
    reviveAfter: 50,
    coldKills: false,
  },
  blizzard: {
    label: 'Blizzard',
    desc: 'Débloqué après une première fin. Ressources rares, Gelés qui se relèvent vite, le froid tue.',
    dmgTaken: 1.45,
    enemyHp: 1.3,
    enemySpeed: 1.1,
    supplies: 0.7,
    cold: 1.35,
    saveCost: true,
    reviveAfter: 30,
    coldKills: true,
  },
};

/** Quantité réellement ramassée pour une ressource selon la difficulté. */
export function scaledSupply(n: number, d: Difficulty): number {
  return Math.max(1, Math.round(n * DIFFICULTIES[d].supplies));
}
