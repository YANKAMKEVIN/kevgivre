/** Navigation des menus aux flèches et à la croix : choix du voisin à l'écran (logique pure, sans DOM). */

export type Dir = 'up' | 'down' | 'left' | 'right';

/** Rectangle à l'écran (pixels CSS). */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Écart entre deux intervalles [a0, a1] et [b0, b1] (0 s'ils se chevauchent). */
function gap(a0: number, a1: number, b0: number, b1: number): number {
  if (a1 < b0) return b0 - a1;
  if (b1 < a0) return a0 - b1;
  return 0;
}

/**
 * Indice de l'élément vers lequel aller depuis `from` dans la direction donnée, ou `from` s'il
 * n'y a rien de ce côté. On prend le plus proche dans la direction, en pénalisant l'écart de
 * côté : dans une grille, « droite » reste sur la même ligne (un voisin aligné passe toujours
 * avant un voisin en biais) ; dans une liste, « bas » descend d'un cran même si les boutons n'ont
 * pas la même largeur.
 */
export function nextIndex(boxes: readonly Box[], from: number, dir: Dir): number {
  const a = boxes[from];
  if (!a) return boxes.length ? 0 : -1;
  const horizontal = dir === 'left' || dir === 'right';
  const sign = dir === 'right' || dir === 'down' ? 1 : -1;
  const ac = horizontal ? a.x + a.w / 2 : a.y + a.h / 2;
  let best = from;
  let bestScore = Infinity;
  boxes.forEach((b, i) => {
    if (i === from) return;
    const bc = horizontal ? b.x + b.w / 2 : b.y + b.h / 2;
    const along = (bc - ac) * sign;
    if (along <= 1) return;
    const side = horizontal ? gap(a.y, a.y + a.h, b.y, b.y + b.h) : gap(a.x, a.x + a.w, b.x, b.x + b.w);
    // Un voisin aligné (qui chevauche sur l'autre axe) passe toujours avant un voisin en biais.
    const score = along + side * 3 + (side > 0 ? 100_000 : 0);
    if (score < bestScore) {
      bestScore = score;
      best = i;
    }
  });
  return best;
}

/** Indice suivant (ou précédent) dans l'ordre de lecture, en bouclant : Tab piégé dans le menu. */
export function cycleIndex(count: number, from: number, back: boolean): number {
  if (count <= 0) return -1;
  if (from < 0) return back ? count - 1 : 0;
  return (from + (back ? count - 1 : 1)) % count;
}
