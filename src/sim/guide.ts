/**
 * Premiers gestes guidés de la toute première partie : une règle à la fois, apprise en jouant.
 * D'abord marcher (la main glisse sur le bâton), puis, dès qu'un objet est à portée, agir
 * (la main touche « Action »). Le guidage s'arrête pour de bon une fois les deux gestes faits :
 * leur nombre est gardé dans le profil (`Profile.guide`).
 */

export type GuideStep = 'marcher' | 'agir';

/** Nombre de gestes guidés : le profil vaut GUIDE_DONE quand tout a été appris. */
export const GUIDE_DONE = 2;

/** Distance (en cases) à parcourir pour que « marcher » compte comme appris. */
export const WALK_DONE = 1;

export interface GuideView {
  /** Gestes déjà appris (profil). */
  done: number;
  /** Distance parcourue depuis le début de la partie, en cases. */
  walked: number;
  /** Une action est-elle possible là où se tient Élise (invite affichée) ? */
  canAct: boolean;
  /** Partie jouée par un humain, en exploration (pas de bot, pas de menu ouvert). */
  live: boolean;
}

/** Le geste à montrer maintenant, ou null (rien à montrer, ou plus jamais). */
export function guideStep(v: GuideView): GuideStep | null {
  if (!v.live || v.done >= GUIDE_DONE) return null;
  if (v.done < 1) return v.walked >= WALK_DONE ? null : 'marcher';
  return v.canAct ? 'agir' : null;
}

/** Gestes appris après cette observation (jamais en arrière). `acted` : Élise vient d'agir. */
export function guideProgress(done: number, walked: number, acted: boolean): number {
  let d = Math.max(0, Math.min(GUIDE_DONE, done));
  if (d < 1 && walked >= WALK_DONE) d = 1;
  if (d === 1 && acted) d = GUIDE_DONE;
  return d;
}

/** Consigne qui accompagne la main, au doigt ou au clavier. */
export function guideText(step: GuideStep, touch: boolean): string {
  if (step === 'marcher') return touch ? 'Glissez le pouce pour marcher' : 'ZQSD ou flèches pour marcher';
  return touch ? 'Touchez « Action » pour examiner' : 'E ou Espace pour examiner';
}

/** Main fantôme (index tendu vers le haut), dessinée dans une boîte de 64 × 64. */
export const HAND_PATH =
  'M24 30V12a5 5 0 0110 0v14l12.6 3.2A6 6 0 0151 35.6L49 50a8 8 0 01-8 7H30.5a8 8 0 01-6.4-3.2L13.6 39.7a4.4 4.4 0 016.8-5.5L24 38z';
