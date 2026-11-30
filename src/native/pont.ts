/** Branche l'application sur le pont Android : bouton retour et arrière-plan. */
import type { App } from '../app';
import type { JeuNatif } from './natif';
import { BOUTONS_RETOUR } from './retour';

export function pontNatif(app: App): JeuNatif {
  /** Bouton « retour » de l'écran affiché, s'il en a un. */
  const boutonRetour = (): HTMLElement | null => {
    for (const t of BOUTONS_RETOUR) {
      const el = app.screenLayer.querySelector<HTMLElement>(`[data-testid=${t}]`);
      if (el && !(el as HTMLButtonElement).disabled) return el;
    }
    return null;
  };
  return {
    etatRetour: () => ({ etat: app.state, bouton: !!boutonRetour() }),
    retour: (a) => {
      if (a === 'fermer') app.overlays.close();
      else if (a === 'pause') app.command('pause');
      else if (a === 'bouton') boutonRetour()?.click();
      else app.showTitle();
    },
    // L'appli passe derrière (true) ou revient (false) : comme un onglet caché.
    veille: (active) => {
      if (active) {
        app.suspendGame();
        if (app.state === 'playing') app.command('pause');
      }
      app.sound.suspend(active);
    },
  };
}
