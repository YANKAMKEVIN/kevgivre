import type { App } from './app';
import { Bot } from './bot/bot';
import { workStats } from './core/loop';
import type { Difficulty, GameEvent } from './sim/types';

declare global {
  interface Window {
    __kev?: KevApi;
  }
}

/** API de test exposée à Playwright : pilotage du bot et lecture de l'état. */
export interface KevApi {
  state(): string;
  start(difficulty: Difficulty, seed?: number): void;
  bot(on: boolean, speed?: number): void;
  status(): {
    mode: string;
    zone: string;
    chapter: number;
    time: number;
    hp: number;
    docs: number;
    photos: number;
    step: number;
  } | null;
  /** Termine le chapitre en cours (Lucien sauvé) pour tester les écrans de fin. */
  endChapter(): void;
  profile(): unknown;
  player(): { x: number; y: number; cooldown: number } | null;
  saveToSlot(i: number): boolean;
  /** Rejoue un événement de jeu côté interface (document lu, serrure à code, orgue, poêle). */
  emit(e: GameEvent): void;
  /** Travail du jeu par image (simulation + rendu) depuis le dernier `resetWork()`. */
  work(): { frames: number; p50: number; p95: number };
  resetWork(): void;
}

export function installDebugApi(app: App): void {
  window.__kev = {
    state: () => app.state,
    start: (d, seed) => app.newGame(d, seed),
    bot: (on, speed = 1) => {
      if (!on || !app.game) app.bot = null;
      else if (!app.bot) app.bot = new Bot(app.game);
      app.loop.speed = on ? speed : 1;
    },
    status: () => {
      const g = app.game;
      if (!g) return null;
      return {
        mode: g.s.mode,
        zone: g.s.zone,
        chapter: g.s.chapter,
        time: g.s.time,
        hp: g.s.p.hp,
        docs: g.s.docs.length,
        photos: g.s.photos.length,
        step: app.bot?.index ?? -1,
      };
    },
    profile: () => JSON.parse(JSON.stringify(app.profile)) as unknown,
    player: () => (app.game ? { x: app.game.s.p.x, y: app.game.s.p.y, cooldown: app.game.s.p.cooldown } : null),
    saveToSlot: (i) => app.saveToSlot(i),
    emit: (e) => app['onEvent'](e),
    work: () => workStats(app.loop),
    resetWork: () => {
      app.loop.workCount = 0;
    },
    endChapter: () => {
      const g = app.game;
      if (!g) return;
      g.s.flags['lucien_sauve'] = true;
      g.s.endT = 0.05;
    },
  };
}
