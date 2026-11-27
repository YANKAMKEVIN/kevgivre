import { PHOTOS } from '../data/photos';
import type { Profile, Settings } from '../save/save';
import { DIFFICULTIES } from '../sim/difficulty';
import type { Rank } from '../sim/rank';
import type { Difficulty, GameState } from '../sim/types';
import { art, button, formatClock, h } from './dom';
import { slotSummary } from './stove';

/** Écran titre. */
export function titleScreen(
  p: Profile,
  a: { cont: (() => void) | null; play: () => void; load: () => void; settings: () => void; gallery: () => void },
): HTMLElement {
  const menu = h('nav.menu.title-menu');
  if (a.cont) menu.append(button('Reprendre', a.cont, 'primary', 'continue'));
  menu.append(
    button('Nouvelle partie', a.play, a.cont ? '' : 'primary', 'new-game'),
    button('Charger', a.load, '', 'load', !p.slots.some(Boolean)),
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
      menu,
      best,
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
      h('h3', {}, d.label),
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
  const range = (label: string, key: 'music' | 'sfx'): HTMLElement => {
    const input = h('input', { type: 'range', min: 0, max: 100, value: Math.round(st[key] * 100), 'data-testid': `set-${key}` });
    input.addEventListener('input', () => change({ ...st, [key]: Number(input.value) / 100 }));
    return h('label.row', {}, h('span', {}, label), input);
  };
  const toggle = (label: string, key: 'vibration' | 'reducedMotion' | 'lowQuality'): HTMLElement => {
    const input = h('input', { type: 'checkbox', checked: st[key], 'data-testid': `set-${key}` });
    input.addEventListener('change', () => change({ ...st, [key]: input.checked }));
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
];

/** Galerie : fins, photographies (toutes parties confondues) et bestiaire. */
export function galleryScreen(p: Profile, back: () => void): HTMLElement {
  const endings = h(
    'div.gallery-row',
    {},
    h(
      'figure.g-item',
      { class: p.endings.good ? 'g-item' : 'g-item locked' },
      p.endings.good ? art('fin_aube', 'g-art') : h('div.g-art'),
      h('figcaption', {}, p.endings.good ? 'L’aube' : 'Fin verrouillée'),
    ),
    h(
      'figure.g-item',
      { class: p.endings.bad ? 'g-item' : 'g-item locked' },
      p.endings.bad ? art('fin_givre', 'g-art') : h('div.g-art'),
      h('figcaption', {}, p.endings.bad ? 'Le givre' : 'Fin verrouillée'),
    ),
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
      h('h4', {}, `Photographies (${p.photos.length}/7)`),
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

/** Écran de mort. */
export function deathScreen(a: { retry: () => void; load: (() => void) | null; title: () => void }): HTMLElement {
  return h(
    'section.screen.death',
    { 'data-screen': 'death' },
    art('game_over', 'bg-art'),
    h('div.death-veil'),
    h(
      'div.death-box',
      {},
      h('h2', {}, 'Le givre vous a prise'),
      h('p', {}, 'La lanterne roule sur le sol et s’éteint.'),
      h(
        'nav.menu',
        {},
        button('Réessayer depuis l’entrée de la zone', a.retry, 'primary', 'retry'),
        a.load ? button('Charger un carnet', a.load, '', 'death-load') : '',
        button('Écran titre', a.title, 'ghost', 'death-title'),
      ),
    ),
  );
}

/** Écran de fin : texte, rang et statistiques. */
export function endingScreen(s: GameState, good: boolean, rank: Rank, unlocked: boolean, done: () => void): HTMLElement {
  const text = good
    ? [
        'La glace cède dans un soupir. Lucien ouvre les yeux, tousse, vous reconnaît.',
        'Vous sortez ensemble dans la cour au moment où le jour se lève sur le Mont Vaurel. Derrière vous, le sanatorium craque comme un lac au dégel.',
      ]
    : [
        'La Mère Givre s’effondre, mais la cuve de Lucien reste muette, scellée de blanc.',
        'Vous restez près de lui jusqu’à ce que la lanterne s’éteigne. Au matin, il y a deux silhouettes de plus dans la glace.',
      ];
  const stats = h(
    'dl.stats',
    {},
    h('dt', {}, 'Temps'),
    h('dd', {}, formatClock(s.time)),
    h('dt', {}, 'Sauvegardes'),
    h('dd', {}, String(s.saves)),
    h('dt', {}, 'Morts'),
    h('dd', {}, String(s.deaths)),
    h('dt', {}, 'Ennemis vaincus'),
    h('dd', {}, String(s.kills)),
    h('dt', {}, 'Documents'),
    h('dd', {}, String(s.docs.length)),
    h('dt', {}, 'Photographies'),
    h('dd', {}, `${s.photos.length} / 7`),
  );
  return h(
    'section.screen.ending',
    { 'data-screen': 'ending', 'data-good': good ? '1' : '0' },
    art(good ? 'fin_aube' : 'fin_givre', 'bg-art'),
    h('div.ending-veil'),
    h(
      'div.ending-box',
      {},
      h('h2', {}, good ? 'L’aube' : 'Le givre'),
      ...text.map((t) => h('p', {}, t)),
      h('div.rank', { 'data-testid': 'rank' }, h('span.rank-letter', {}, rank.letter), h('span.rank-title', {}, rank.title)),
      stats,
      unlocked ? h('p.unlock', {}, 'Difficulté Blizzard débloquée.') : '',
      !good ? h('p.hint', {}, 'Il existait peut-être un moyen de sauver Lucien. Le docteur Vautrin a laissé un protocole…') : '',
      button('Retour au titre', done, 'primary', 'ending-done'),
    ),
  );
}
