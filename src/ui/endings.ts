import type { Rank } from '../sim/rank';
import type { GameState } from '../sim/types';
import { hasFlag } from '../sim/world';
import { art, button, formatClock, h } from './dom';

interface EndingText {
  title: string;
  art: string;
  text: string[];
  hint: string;
}

/** Textes de fin du chapitre I (sanatorium). */
export function chapter1Text(good: boolean): EndingText {
  return good
    ? {
        title: 'L’aube',
        art: 'fin_aube',
        text: [
          'La glace cède dans un soupir. Lucien ouvre les yeux, tousse, vous reconnaît.',
          'Vous sortez ensemble dans la cour au moment où le jour se lève. Mais en contrebas, une coulée de givre lumineux descend la pente vers le village de Saint-Aubin.',
        ],
        hint: '',
      }
    : {
        title: 'Le givre',
        art: 'fin_givre',
        text: [
          'La Mère Givre s’effondre, mais la cuve de Lucien reste muette, scellée de blanc.',
          'Vous restez près de lui jusqu’à l’aube. En bas, dans la vallée, une lueur bleue avance vers le village.',
        ],
        hint: 'Il existait peut-être un moyen de sauver Lucien. Le docteur Vautrin a laissé un protocole…',
      };
}

/** Textes de la fin finale (chapitre II), selon Lucien et le tocsin. */
export function chapter2Text(s: GameState): EndingText {
  const lucien = hasFlag(s, 'lucien_sauve');
  const tocsin = hasFlag(s, 'tocsin');
  if (lucien && tocsin)
    return {
      title: 'La vallée',
      art: 'fin_vallee',
      text: [
        'La fleur de glace s’effondre dans le lac. Au village, les gens sortent de l’église où le tocsin les avait rassemblés, vivants.',
        'Lucien vous attend sur le parvis, une couverture sur les épaules. Le soleil se lève sur Saint-Aubin pour la première fois depuis des semaines.',
      ],
      hint: '',
    };
  if (tocsin)
    return {
      title: 'Les survivants',
      art: 'fin_vallee',
      text: [
        'Le village est sauvé : le tocsin a réuni tout le monde dans l’église avant que le froid ne frappe.',
        'Rosine vous serre contre elle. Vous pensez à la cuve muette, là-haut, et vous ne dites rien.',
      ],
      hint: 'Lucien aurait pu être sauvé au sanatorium.',
    };
  return {
    title: 'Les cendres de givre',
    art: 'fin_cendres',
    text: [
      lucien
        ? 'Vautrin est mort, mais sans le tocsin, personne n’a quitté les maisons. Au matin, Saint-Aubin est un village de verre. Lucien vous prend la main sans un mot.'
        : 'Vautrin est mort, mais sans le tocsin, personne n’a quitté les maisons. Au matin, Saint-Aubin est un village de verre, et vous êtes seule pour le voir.',
    ],
    hint: 'Le curé du village parlait d’une cloche à faire sonner…',
  };
}

function stats(s: GameState): HTMLElement {
  const rows: Array<[string, string]> = [
    ['Temps', formatClock(s.time)],
    ['Sauvegardes', String(s.saves)],
    ['Morts', String(s.deaths)],
    ['Ennemis vaincus', String(s.kills)],
    ['Documents', String(s.docs.length)],
    ['Photographies', `${s.photos.length} / 12`],
  ];
  return h('dl.stats', {}, ...rows.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)]));
}

/** Fin du chapitre I : on peut enchaîner sur la vallée ou revenir au titre (la partie est gardée). */
export function chapterEndScreen(
  s: GameState,
  good: boolean,
  unlocked: boolean,
  next: () => void,
  title: () => void,
): HTMLElement {
  const t = chapter1Text(good);
  return h(
    'section.screen.ending',
    { 'data-screen': 'chapter-end', 'data-good': good ? '1' : '0' },
    art(t.art, 'bg-art'),
    h('div.ending-veil'),
    h(
      'div.ending-box',
      {},
      h('div.chapter-tag', {}, 'Fin du chapitre I'),
      h('h2', {}, t.title),
      ...t.text.map((x) => h('p', {}, x)),
      stats(s),
      unlocked ? h('p.unlock', {}, 'Difficulté Blizzard débloquée.') : '',
      t.hint ? h('p.hint', {}, t.hint) : '',
      h(
        'nav.menu',
        {},
        button('Chapitre II : la vallée', next, 'primary', 'chapter2'),
        button('Retour au titre (reprendre plus tard)', title, 'ghost', 'chapter-title'),
      ),
    ),
  );
}

/** Ouverture du chapitre II. */
export function chapter2Intro(lucien: boolean, go: () => void): HTMLElement {
  return h(
    'section.screen.ending',
    { 'data-screen': 'chapter2-intro' },
    art('chapitre2', 'bg-art'),
    h('div.ending-veil'),
    h(
      'div.ending-box',
      {},
      h('div.chapter-tag', {}, 'Chapitre II'),
      h('h2', {}, 'La vallée'),
      h(
        'p',
        {},
        'Dans le bureau du directeur, une page manque au journal : Vautrin n’est pas mort. Il est descendu vers Saint-Aubin, le germe du Cœur dans la poitrine.',
      ),
      h(
        'p',
        {},
        lucien
          ? 'Vous installez Lucien près du poêle de la loge et vous lui promettez de revenir. Puis vous prenez le chemin de la gare haute.'
          : 'Vous refermez la porte du laboratoire sur la cuve silencieuse. Il reste un village à prévenir. Vous prenez le chemin de la gare haute.',
      ),
      button('Descendre vers la vallée', go, 'primary', 'chapter2-go'),
    ),
  );
}

/** Fin finale : texte, rang et statistiques. */
export function endingScreen(s: GameState, good: boolean, rank: Rank, done: () => void): HTMLElement {
  const t = chapter2Text(s);
  return h(
    'section.screen.ending',
    { 'data-screen': 'ending', 'data-good': good ? '1' : '0' },
    art(t.art, 'bg-art'),
    h('div.ending-veil'),
    h(
      'div.ending-box',
      {},
      h('div.chapter-tag', {}, 'Fin'),
      h('h2', {}, t.title),
      ...t.text.map((x) => h('p', {}, x)),
      h('div.rank', { 'data-testid': 'rank' }, h('span.rank-letter', {}, rank.letter), h('span.rank-title', {}, rank.title)),
      stats(s),
      t.hint ? h('p.hint', {}, t.hint) : '',
      button('Retour au titre', done, 'primary', 'ending-done'),
    ),
  );
}
