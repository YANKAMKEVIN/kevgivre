/**
 * Mots de fin de chapitre et de mort, purs et testables : un surtitre qui change d'une partie à
 * l'autre, une phrase qui nomme ce que la joueuse a fait, ce qui l'attend ensuite ; et, à la mort,
 * ce qui l'a tuée et la règle qui l'aurait sauvée.
 */
import { dist } from '../core/math';
import type { EnemyType } from '../world/types';
import type { Rank } from './rank';
import type { GameState } from './types';

/** Surtitres d'un chapitre mené à son terme : ils varient d'une partie à l'autre. */
export const WIN_KICKERS = [
  'La flamme tient',
  'Nuit traversée',
  'Le givre recule',
  'Lanterne haute',
  'Sang-froid',
  'Survivante',
  'Aube gagnée',
  'Le froid n’a pas suffi',
] as const;

/** Surtitre choisi pour cette partie (même partie, même surtitre). */
export function winKicker(s: GameState): string {
  const mix = Math.imul((s.seed ^ Math.floor(s.time) ^ (s.chapter << 20)) >>> 0, 0x9e3779b1) >>> 0;
  const k = (mix >>> 16) % WIN_KICKERS.length;
  return WIN_KICKERS[k] as string;
}

const pl = (n: number, one: string, many: string): string => `${n} ${n > 1 ? many : one}`;

/** Temps lisible dans une phrase : « 42 min », « 1 h 05 ». */
export function spokenTime(sec: number): string {
  const m = Math.max(1, Math.round(sec / 60));
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`;
}

/** Une phrase qui nomme la performance du chapitre (ou de la partie entière). */
export function performanceLine(s: GameState): string {
  const parts = [s.kills > 0 ? pl(s.kills, 'ennemi vaincu', 'ennemis vaincus') : 'sans combattre'];
  if (s.saves === 0) parts.push('sans jamais sauvegarder');
  parts.push(s.deaths === 0 ? 'sans une seule mort' : `malgré ${pl(s.deaths, 'mort', 'morts')}`);
  return `En ${spokenTime(s.time)} : ${parts.join(', ')}.`;
}

/** Rang suivant (voir computeRank). */
const NEXT_RANK: Partial<Record<Rank['letter'], Rank['letter']>> = { C: 'B', B: 'A', A: 'S' };

/**
 * Ce qui attend ensuite, affiché en dernier. Chapitre I : la vallée (et le Blizzard s'il vient
 * d'être débloqué). Fin : le rang suivant, le Blizzard ou les photographies qui manquent.
 */
export function nextReward(s: GameState, a: { rank?: Rank; unlocked?: boolean }): string {
  if (s.chapter === 1) {
    return a.unlocked
      ? 'Prochaine étape : la vallée de Saint-Aubin. Et le Blizzard vous attend pour la prochaine partie.'
      : 'Prochaine étape : la vallée de Saint-Aubin, en contrebas du funiculaire.';
  }
  const next = a.rank ? NEXT_RANK[a.rank.letter] : undefined;
  if (next) {
    const veilleuse = next === 'S' && s.difficulty === 'veilleuse';
    return veilleuse
      ? 'Prochain défi : le rang S, en Hiver ou en Blizzard.'
      : `Prochain défi : le rang ${next}, avec moins de morts et de sauvegardes.`;
  }
  if (s.difficulty !== 'blizzard') return 'Prochain défi : traverser la nuit en Blizzard.';
  if (s.photos.length < 12) return `Prochain défi : les ${12 - s.photos.length} photographies qui manquent à la galerie.`;
  return 'Rang S en Blizzard, galerie complète : le Mont Vaurel n’a plus de secret pour vous.';
}

export type DeathCause = EnemyType | 'froid' | 'inconnu';

/** Ce qui a tué Élise : l'ennemi le plus proche encore debout, sinon le froid. */
export function deathCause(s: GameState, reach = 4): DeathCause {
  let best: EnemyType | null = null;
  let bestD = reach;
  for (const e of s.enemies[s.zone] ?? []) {
    if (e.mode === 'dead' || e.mode === 'down' || e.mode === 'dormant' || e.hp <= 0) continue;
    const d = dist(e.x, e.y, s.p.x, s.p.y);
    if (d <= bestD) {
      bestD = d;
      best = e.type;
    }
  }
  if (best) return best;
  if (s.p.cold >= 85) return 'froid';
  return 'inconnu';
}

/** Pourquoi c'est arrivé, et la règle qui aurait sauvé Élise (tirée du bestiaire et des règles). */
export const DEATH_REASONS: Record<DeathCause, { why: string; rule: string }> = {
  gele: { why: 'Un Gelé vous a rattrapée.', rule: 'Brûlez les Gelés tombés : sinon, ils se relèvent plus forts.' },
  rampant: { why: 'Un Rampant a bondi de l’ombre.', rule: 'Un coup de fusil l’arrête net.' },
  veilleur: { why: 'Un Veilleur vous a entendue.', rule: 'Il est aveugle : marchez au lieu de courir.' },
  chauffeur: { why: 'Le Chauffeur vous a écrasée.', rule: 'Esquivez sa charge pour qu’il heurte un mur.' },
  mere: { why: 'La Mère Givre vous a prise.', rule: 'Ses cristaux la protègent : brisez-les d’abord.' },
  cristal: { why: 'Les éclats d’un cristal vous ont fauchée.', rule: 'Brisez les cristaux de la Mère Givre d’abord.' },
  loup: { why: 'Les loups de givre vous ont encerclée.', rule: 'Ils chassent en meute : reculez, puis tirez.' },
  docteur: { why: 'Le docteur Vautrin vous a abattue.', rule: 'Après chaque salve, il se fige un instant : frappez alors.' },
  froid: { why: 'Le froid vous a eue.', rule: 'Passé le seuil, il ronge la santé : réchauffez-vous près d’un poêle.' },
  inconnu: { why: 'Vos forces vous ont lâchée.', rule: 'Soignez-vous plus tôt : compresse et alcool font un pansement.' },
};
