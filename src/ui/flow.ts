import type { Profile, Settings } from '../save/save';
import type { Game } from '../sim/game';
import { deathCause } from '../sim/praise';
import type { Difficulty, GameEvent, GameState } from '../sim/types';

import { hasFlag } from '../sim/world';
import { h } from './dom';
import { chapter2Intro, chapterEndScreen } from './endings';
import { docReader } from './inventory';
import { keypad, organ } from './puzzles';
import { deathScreen, difficultyScreen, galleryScreen, loadScreen, pauseMenu, settingsScreen } from './screens';
import { titleScreen } from './titre';

/** Difficulté du « Jouer » de l'accueil : l'expérience prévue. */
export const DEFAULT_DIFFICULTY: Difficulty = 'hiver';

/** Actions de l'application dont les menus ont besoin. */
export interface MenuHost {
  /** Affiche un écran plein (remplace le précédent). */
  show(el: HTMLElement): void;
  newGame(d: Difficulty): void;
  loadSlot(i: number): void;
  changeSettings(s: Settings): void;
}

/** Écran titre et ses sous-écrans (difficulté, chargement, paramètres, galerie). */
export function titleMenu(p: Profile, host: MenuHost, cont: (() => void) | null, back: () => void): HTMLElement {
  return titleScreen(p, {
    cont,
    playNow: () => host.newGame(DEFAULT_DIFFICULTY),
    play: () => host.show(difficultyScreen(p, (d) => host.newGame(d), back)),
    load: () => host.show(loadScreen(p, (i) => host.loadSlot(i), back)),
    settings: () => host.show(settingsScreen(p.settings, (s) => host.changeSettings(s), back)),
    gallery: () => host.show(galleryScreen(p, back)),
  });
}

/** Écran de mort : ce qui a tué Élise, réessayer, charger une sauvegarde (s'il y en a) ou revenir au titre. */
export function deathMenu(p: Profile, host: MenuHost, s: GameState, a: { retry: () => void; title: () => void }): HTMLElement {
  const hasSave = p.slots.some(Boolean);
  const again = (): void => host.show(deathMenu(p, host, s, a));
  return deathScreen(deathCause(s), {
    retry: a.retry,
    load: hasSave ? () => host.show(loadScreen(p, (i) => host.loadSlot(i), again)) : null,
    title: a.title,
  });
}

/** Fin du chapitre I : bilan, puis introduction du chapitre II (ou retour au titre pour plus tard). */
export function chapterOneEnd(
  g: Game,
  good: boolean,
  unlocked: boolean,
  host: MenuHost,
  a: { next: () => void; later: () => void },
): HTMLElement {
  const intro = (): void => host.show(chapter2Intro(hasFlag(g.s, 'lucien_sauve'), a.next));
  return chapterEndScreen(g.s, good, unlocked, intro, a.later);
}

/**
 * Surcouche ouverte par un événement de jeu (document lu, serrure à code, orgue),
 * ou null si l'événement n'en ouvre pas.
 */
export function eventOverlay(
  e: GameEvent,
  g: Game,
  close: () => void,
  sfx: { click: () => void; note: (n: string) => void },
): HTMLElement | null {
  switch (e.t) {
    case 'doc':
      return h('div.panel.reader', {}, docReader(e.id, close));
    case 'code':
      return keypad('Serrure à combinaison', (c) => g.submitCode(e.key, c), close, sfx.click);
    case 'organ':
      return organ((n) => g.playOrgan(n), close, sfx.note);
    default:
      return null;
  }
}

/** Menu pause (reprendre, sac, paramètres, quitter) ; les paramètres s'ouvrent en surcouche et « Retour » y ramène. */
export function pauseOverlay(
  settings: () => Settings,
  host: MenuHost,
  overlay: { open: (el: HTMLElement) => void; close: () => void },
  bag: () => void,
  quit: () => void,
): HTMLElement {
  const menu = (): HTMLElement =>
    pauseMenu({
      resume: overlay.close,
      bag,
      settings: () =>
        overlay.open(
          h(
            'div.panel.settings-panel',
            {},
            settingsScreen(
              settings(),
              (s) => host.changeSettings(s),
              () => overlay.open(menu()),
            ),
          ),
        ),
      quit,
    });
  return menu();
}
