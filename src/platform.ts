import { watchDpr } from './render/dpr';

/** Réactions de l'application aux événements du navigateur. */
export interface PlatformHooks {
  /** Taille de la fenêtre ou densité de pixels changée (autre écran, zoom). */
  resize(): void;
  /** Onglet caché ou de nouveau visible. */
  visibility(hidden: boolean): void;
  /** La page est quittée (fermeture, navigation, application mise en arrière-plan sur mobile). */
  pageHide(): void;
  /** Premier geste de l'utilisateur (déverrouille le son). */
  gesture(): void;
}

/** Branche les événements du navigateur ; le mode tactile est détecté au premier toucher. */
export function wirePlatform(hooks: PlatformHooks): void {
  window.addEventListener('resize', () => hooks.resize());
  watchDpr(() => hooks.resize());
  hooks.resize();
  window.addEventListener('pointerdown', () => hooks.gesture());
  window.addEventListener('keydown', () => hooks.gesture());
  window.addEventListener('touchstart', () => document.body.classList.add('touch-on'), { passive: true });
  if (window.matchMedia?.('(pointer: coarse)').matches) document.body.classList.add('touch-on');
  document.addEventListener('visibilitychange', () => hooks.visibility(document.hidden));
  window.addEventListener('pagehide', () => hooks.pageHide());
}
