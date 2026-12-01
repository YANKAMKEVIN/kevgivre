import { PHOTOS } from '../data/photos';
import type { Profile, Settings } from '../save/save';
import { DIFFICULTIES } from '../sim/difficulty';
import { DEATH_REASONS, type DeathCause } from '../sim/praise';
import type { Difficulty } from '../sim/types';
import { art, button, formatClock, h } from './dom';
import { slotSummary } from './stove';

/**
 * Écran titre : un seul gros bouton d'action sous le pouce (« Jouer », « Nouvelle partie » ou
 * « Reprendre »), le reste en boutons discrets.
 */
export function titleScreen(
  p: Profile,
  a: { cont: (() => void) | null; play: () => void; load: () => void; settings: () => void; gallery: () => void },
): HTMLElement {
  const saved = p.slots.some(Boolean);
  const cta = a.cont
    ? button('Reprendre', a.cont, 'primary cta', 'continue')
    : button(saved ? 'Nouvelle partie' : 'Jouer', a.play, 'primary cta', 'new-game');
  const more = h('nav.title-more', { 'aria-label': 'Autres choix' });
  if (a.cont) more.append(button('Nouvelle partie', a.play, 'ghost', 'new-game'));
  more.append(
    button('Charger', a.load, 'ghost', 'load', !saved),
    button('Galerie', a.gallery, 'ghost', 'gallery'),
    button('Paramètres', a.settings, 'ghost', 'settings'),
  );
  const best = p.best
    ? h(
        'div.best',
        {},
        `Meilleure fin : rang ${p.best.rank} en ${formatClock(p.best.time)} (${DIFFICULTIES[p.best.difficulty].label})`,
      )
    : '';
  return h(
    'section.screen.title',
    { 'data-screen': 'title' },
    art('titre', 'bg-art'),
    h('div.title-veil'),
    h(
      'div.title-box',
      {},
      h('h1.logo', {}, 'Kevgivre'),
      h(
        'p.tagline',
        {},
        'Sanatorium du Mont Vaurel, hiver 1958. Une lanterne, quelques allumettes, et votre frère quelque part sous la glace.',
      ),
      best,
      h('div.title-actions', {}, cta, more),
    ),
    h('div.foot', {}, 'Survival horror original · clavier, manette ou tactile'),
  );
}

/** Choix de la difficulté. */
export function difficultyScreen(p: Profile, pick: (d: Difficulty) => void, back: () => void): HTMLElement {
  const list = h('div.cards');
  for (const id of ['veilleuse', 'hiver', 'blizzard'] as Difficulty[]) {
    const d = DIFFICULTIES[id];
    const locked = id === 'blizzard' && !p.unlocks.blizzard;
    const card = h(
      'button.card',
      { type: 'button', 'data-testid': `diff-${id}`, disabled: locked, class: `card diff-${id}` },
      h('h3', {}, locked ? `${d.label} · verrouillé` : d.label),
      h('p', {}, locked ? 'Terminez le jeu une première fois pour affronter le Blizzard.' : d.desc),
    );
    card.addEventListener('click', () => !locked && pick(id));
    list.append(card);
  }
  return h(
    'section.screen.sheet',
    { 'data-screen': 'difficulty' },
    art('zone_cour', 'bg-art dim'),
    h('div.sheet-box', {}, h('h2', {}, 'Combien de nuit ?'), list, button('Retour', back, 'ghost', 'back')),
  );
}

/** Chargement d'un carnet de sauvegarde. */
export function loadScreen(p: Profile, load: (i: number) => void, back: () => void): HTMLElement {
  const list = h('div.menu');
  p.slots.forEach((d, i) =>
    list.append(button(`Carnet ${i + 1} — ${slotSummary(d)}`, () => load(i), 'slot-btn', `load-slot-${i}`, !d)),
  );
  return h(
    'section.screen.sheet',
    { 'data-screen': 'load' },
    art('zone_pavillon', 'bg-art dim'),
    h('div.sheet-box', {}, h('h2', {}, 'Charger une partie'), list, button('Retour', back, 'ghost', 'back')),
  );
}

/** Paramètres (volumes, vibrations, confort visuel). */
export function settingsScreen(st: Settings, change: (s: Settings) => void, back: () => void): HTMLElement {
  // Chaque réglage part des valeurs courantes (pas de celles à l'ouverture) : sinon toucher
  // aux vibrations après le volume remettait le volume d'avant.
  let cur = { ...st };
  const set = (patch: Partial<Settings>): void => change((cur = { ...cur, ...patch }));
  const range = (label: string, key: 'music' | 'sfx'): HTMLElement => {
    const input = h('input', { type: 'range', min: 0, max: 100, value: Math.round(st[key] * 100), 'data-testid': `set-${key}` });
    input.addEventListener('input', () => set({ [key]: Number(input.value) / 100 }));
    return h('label.row', {}, h('span', {}, label), input);
  };
  const toggle = (label: string, key: 'vibration' | 'reducedMotion' | 'lowQuality'): HTMLElement => {
    const input = h('input', { type: 'checkbox', checked: st[key], 'data-testid': `set-${key}` });
    input.addEventListener('change', () => set({ [key]: input.checked }));
    return h('label.row', {}, h('span', {}, label), input);
  };
  return h(
    'section.screen.sheet',
    { 'data-screen': 'settings' },
    h(
      'div.sheet-box',
      {},
      h('h2', {}, 'Paramètres'),
      h(
        'div.form',
        {},
        range('Ambiance', 'music'),
        range('Effets', 'sfx'),
        toggle('Vibrations', 'vibration'),
        toggle('Réduire les secousses', 'reducedMotion'),
        toggle('Qualité économe (téléphones modestes)', 'lowQuality'),
      ),
      h(
        'div.controls-help',
        {},
        h('h4', {}, 'Commandes'),
        h(
          'p',
          {},
          'Clavier : ZQSD / WASD pour marcher, Maj pour courir, clic droit ou K pour viser, clic ou J pour tirer, E ou Espace pour agir, R recharger, F fusée, Tab inventaire, M carte, Échap pause.',
        ),
        h(
          'p',
          {},
          'Tactile : joystick à gauche, boutons à droite. Viser stabilise l’arme : plus vous attendez, plus le tir est précis.',
        ),
      ),
      button('Retour', back, 'ghost', 'back'),
    ),
  );
}

const BESTIARY: Array<{ art: string; name: string; text: string }> = [
  {
    art: 'bestiaire_gele',
    name: 'Le Gelé',
    text: 'Un patient pris par le givre. Il tombe, mais se relève plus vif si l’on ne brûle pas son corps.',
  },
  { art: 'bestiaire_rampant', name: 'Le Rampant', text: 'Rapide, bas, il bondit depuis l’ombre. Un coup de fusil l’arrête net.' },
  {
    art: 'bestiaire_veilleur',
    name: 'Le Veilleur',
    text: 'Aveugle, il entend chaque pas. Marchez lentement et il ne saura jamais que vous étiez là.',
  },
  {
    art: 'boss_chauffeur',
    name: 'Le Chauffeur',
    text: 'Fernand, ou ce qu’il en reste. Il charge en ligne droite : faites-le heurter un mur.',
  },
  { art: 'boss_mere', name: 'La Mère Givre', text: 'Le cœur du glacier. Ses cristaux la protègent : brisez-les d’abord.' },
  {
    art: 'bestiaire_loup',
    name: 'Le Loup de givre',
    text: 'Les chiens du village, changés par le sel bleu. Ils chassent en meute et bondissent : reculez, puis tirez.',
  },
  {
    art: 'boss_docteur',
    name: 'Le docteur Vautrin',
    text: 'Le germe du Cœur bat dans sa poitrine. Après chaque salve, il se fige un instant.',
  },
];

/** Galerie : fins, photographies (toutes parties confondues) et bestiaire. */
export function galleryScreen(p: Profile, back: () => void): HTMLElement {
  const ending = (seen: boolean, id: string, name: string): HTMLElement =>
    h(
      'figure.g-item',
      { class: seen ? 'g-item' : 'g-item locked' },
      seen ? art(id, 'g-art') : h('div.g-art'),
      h('figcaption', {}, seen ? name : 'Fin verrouillée'),
    );
  const endings = h(
    'div.gallery-row',
    {},
    ending(p.endings.good, 'fin_aube', 'Chapitre I : l’aube'),
    ending(p.endings.bad, 'fin_givre', 'Chapitre I : le givre'),
    ending(p.endings.valleyGood, 'fin_vallee', 'Chapitre II : la vallée'),
    ending(p.endings.valleyBad, 'fin_cendres', 'Chapitre II : les cendres de givre'),
  );
  const photos = h('div.gallery-row');
  for (const ph of PHOTOS) {
    const ok = p.photos.includes(ph.id);
    photos.append(
      h(
        'figure.g-item',
        { class: ok ? 'g-item sepia' : 'g-item locked' },
        ok ? art(ph.art, 'g-art') : h('div.g-art'),
        h('figcaption', {}, ok ? ph.title : `Photographie ${ph.id}`),
      ),
    );
  }
  const beasts = h('div.gallery-row');
  for (const b of BESTIARY)
    beasts.append(h('figure.g-item', {}, art(b.art, 'g-art'), h('figcaption', {}, h('b', {}, b.name), h('span', {}, b.text))));
  return h(
    'section.screen.sheet',
    { 'data-screen': 'gallery' },
    h(
      'div.sheet-box.wide',
      {},
      h('h2', {}, 'Galerie'),
      h('h4', {}, 'Fins'),
      endings,
      h('h4', {}, `Photographies (${p.photos.length}/12)`),
      photos,
      h('h4', {}, 'Bestiaire'),
      beasts,
      button('Retour', back, 'ghost', 'back'),
    ),
  );
}

/** Menu de pause. */
export function pauseMenu(a: { resume: () => void; bag: () => void; settings: () => void; quit: () => void }): HTMLElement {
  return h(
    'div.panel.pause',
    { 'data-testid': 'pause-menu' },
    h('h2', {}, 'Pause'),
    h(
      'nav.menu',
      {},
      button('Reprendre', a.resume, 'primary', 'resume'),
      button('Inventaire', a.bag, '', 'pause-bag'),
      button('Paramètres', a.settings, 'ghost', 'pause-settings'),
      button('Quitter vers le titre', a.quit, 'ghost', 'quit'),
    ),
    h('p.hint', {}, 'La progression n’est conservée qu’aux poêles. Quitter met la partie en veille pour une reprise.'),
  );
}

/** Écran de mort : court, il dit ce qui a tué Élise et la règle qui l'aurait sauvée ; on réessaie d'un toucher. */
export function deathScreen(
  cause: DeathCause,
  a: { retry: () => void; load: (() => void) | null; title: () => void },
): HTMLElement {
  const r = DEATH_REASONS[cause];
  return h(
    'section.screen.death',
    { 'data-screen': 'death', 'data-cause': cause },
    art('game_over', 'bg-art'),
    h('div.death-veil'),
    h(
      'div.death-box',
      {},
      h('h2', {}, 'Le givre vous a prise'),
      h('p.why', { 'data-testid': 'death-why' }, r.why),
      h('p.rule', {}, h('span.rule-mark', { 'aria-hidden': 'true' }, '✦'), ' ', r.rule),
      h(
        'nav.menu',
        {},
        button('Réessayer', a.retry, 'primary cta', 'retry'),
        h('p.retry-note', {}, 'Vous reprenez à l’entrée de la zone.'),
        a.load ? button('Charger un carnet', a.load, 'ghost', 'death-load') : '',
        button('Écran titre', a.title, 'ghost', 'death-title'),
      ),
    ),
  );
}
