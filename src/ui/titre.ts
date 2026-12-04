import { PHOTOS } from '../data/photos';
import type { Profile } from '../save/save';
import { DIFFICULTIES } from '../sim/difficulty';
import { art, button, formatClock, h } from './dom';

/** Identifiants des cases de la fiche d'admission (ce sont aussi les `data-testid` des boutons). */
export type CaseFiche = 'continue' | 'play-now' | 'new-game' | 'load' | 'gallery' | 'settings';

/** Une ligne à cocher de la fiche : son libellé, l'annotation portée en marge et son état. */
export interface LigneFiche {
  id: CaseFiche;
  label: string;
  note: string;
  /** Case déjà cochée au stylo : l'action principale de l'écran. */
  cochee: boolean;
  disabled: boolean;
}

const pluriel = (n: number, mot: string): string => `${n} ${mot}${n > 1 ? 's' : ''}`;

/**
 * Lignes de la fiche d'admission, dans l'ordre de lecture. Une seule case est cochée d'avance :
 * reprendre la partie en veille s'il y en a une, sinon entrer au sanatorium.
 */
export function lignesFiche(p: Profile, reprise: boolean): LigneFiche[] {
  const carnets = p.slots.filter(Boolean).length;
  const premiere: LigneFiche = reprise
    ? { id: 'continue', label: 'Reprendre', note: 'partie en veille', cochee: true, disabled: false }
    : { id: 'play-now', label: 'Entrer', note: 'nuit d’hiver', cochee: true, disabled: false };
  return [
    premiere,
    { id: 'new-game', label: 'Nouvelle partie', note: 'trois nuits', cochee: false, disabled: false },
    {
      id: 'load',
      label: 'Charger',
      note: carnets ? pluriel(carnets, 'carnet') : 'aucun carnet',
      cochee: false,
      disabled: carnets === 0,
    },
    {
      id: 'gallery',
      label: 'Galerie',
      note: `${p.photos.length} cliché${p.photos.length > 1 ? 's' : ''} sur ${PHOTOS.length}`,
      cochee: false,
      disabled: false,
    },
    { id: 'settings', label: 'Paramètres', note: '', cochee: false, disabled: false },
  ];
}

/** Texte du tampon rouge : l'admission, puis le meilleur rang une fois le jeu terminé. */
export function tamponFiche(p: Profile): string {
  return p.best ? `Rang ${p.best.rank}` : 'Admise';
}

/** Titre tapé à la machine : une lettre par élément, pour la frappe inégale (le texte lu reste « Kevgivre »). */
function logo(): HTMLElement {
  const el = h('h1.logo', { 'aria-label': 'Kevgivre' });
  for (const c of 'Kevgivre') el.append(h('i', { 'aria-hidden': 'true' }, c));
  return el;
}

const champ = (nom: string, valeur: string): HTMLElement => h('p.fiche-ligne.champ', {}, h('span', {}, nom), h('u', {}, valeur));

/** Écran titre : la fiche d'admission du sanatorium, tapée à la machine, sous le givre. */
export function titleScreen(
  p: Profile,
  a: {
    cont: (() => void) | null;
    playNow: () => void;
    play: () => void;
    load: () => void;
    settings: () => void;
    gallery: () => void;
  },
): HTMLElement {
  const actions: Record<CaseFiche, () => void> = {
    continue: () => a.cont?.(),
    'play-now': a.playNow,
    'new-game': a.play,
    load: a.load,
    gallery: a.gallery,
    settings: a.settings,
  };
  const menu = h('nav.menu.title-menu');
  for (const l of lignesFiche(p, !!a.cont)) {
    const b = button(l.label, actions[l.id], l.cochee ? 'case primary' : 'case', l.id, l.disabled);
    if (l.note) b.append(h('small', {}, l.note));
    menu.append(b);
  }
  const best = p.best
    ? h(
        'div.best',
        {},
        `Meilleure fin : rang ${p.best.rank} en ${formatClock(p.best.time)} (${DIFFICULTIES[p.best.difficulty].label})`,
      )
    : '';
  return h(
    'section.screen.title',
    { 'data-screen': 'title', class: p.settings.reducedMotion ? 'screen title calme' : 'screen title' },
    art('titre', 'bg-art'),
    h('div.title-veil'),
    h(
      'div.fiche',
      {},
      h('div.fiche-tete', {}, h('span', {}, 'Sanatorium du Mont Vaurel'), h('span', {}, 'N° 0412')),
      logo(),
      h(
        'div.fiche-champs',
        {},
        h('p.fiche-ligne', {}, 'Fiche d’admission, hiver 1958'),
        champ('Visiteuse', 'Élise'),
        champ('Motif', 'retrouver Lucien'),
        h('div.tampon', { 'data-testid': 'tampon' }, tamponFiche(p)),
      ),
      menu,
      best,
    ),
    h('div.title-frost'),
    h('div.foot', {}, h('b', {}, '−11 °C'), h('span', {}, 'cour d’honneur')),
  );
}
