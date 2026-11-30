/** Ce que fait le bouton retour du téléphone. */
export type ActionRetour = 'quitter' | 'fermer' | 'pause' | 'bouton' | 'titre';

/** Ce que voit le joueur au moment d'appuyer sur retour. */
export interface EtatRetour {
  /** État de l'application (title, playing, overlay, dead, ending). */
  etat: string;
  /** L'écran affiché a son propre bouton « Retour » (ou « Retour au titre »). */
  bouton: boolean;
}

/**
 * Bouton retour : il referme d'abord le panneau ouvert (pause, inventaire, carte, document) ; en
 * pleine exploration, il ouvre la pause ; sur un écran, il fait comme son bouton « Retour » ; au
 * titre, il quitte l'appli.
 */
export function actionRetour(e: EtatRetour): ActionRetour {
  if (e.etat === 'overlay') return 'fermer';
  if (e.etat === 'playing') return 'pause';
  if (e.bouton) return 'bouton';
  return e.etat === 'title' ? 'quitter' : 'titre';
}

/** Boutons « retour » des écrans, du plus naturel au repli. */
export const BOUTONS_RETOUR = ['back', 'chapter-title', 'ending-done'] as const;
