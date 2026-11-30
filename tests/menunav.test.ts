// Navigation des menus au clavier et à la manette : choix du voisin à l'écran, Tab piégé.
import { describe, expect, it } from 'vitest';
import { cycleIndex, nextIndex, type Box } from '../src/ui/spatial';

/** Grille 4 × 2 de cases de 64 px (le sac), puis un onglet au-dessus, un peu décalé. */
const grid: Box[] = [];
for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) grid.push({ x: 100 + c * 72, y: 100 + r * 72, w: 64, h: 64 });
const tab: Box = { x: 110, y: 50, w: 70, h: 42 };

describe('menus : voisin à l’écran', () => {
  it('dans une grille, les flèches suivent lignes et colonnes', () => {
    expect(nextIndex(grid, 0, 'right')).toBe(1);
    expect(nextIndex(grid, 1, 'left')).toBe(0);
    expect(nextIndex(grid, 1, 'down')).toBe(5);
    expect(nextIndex(grid, 6, 'up')).toBe(2);
    expect(nextIndex(grid, 3, 'right')).toBe(3); // rien à droite : on reste
    expect(nextIndex(grid, 4, 'down')).toBe(4);
  });

  it('un voisin aligné passe avant un voisin en biais plus proche (onglet au-dessus de la grille)', () => {
    const boxes = [...grid, tab];
    expect(nextIndex(boxes, 0, 'right')).toBe(1);
    expect(nextIndex(boxes, 0, 'up')).toBe(8);
    expect(nextIndex(boxes, 8, 'down')).toBe(0);
  });

  it('dans une liste verticale de largeurs différentes, bas et haut avancent d’un cran', () => {
    const list: Box[] = [
      { x: 0, y: 0, w: 300, h: 44 },
      { x: 0, y: 54, w: 200, h: 44 },
      { x: 50, y: 108, w: 120, h: 44 },
    ];
    expect(nextIndex(list, 0, 'down')).toBe(1);
    expect(nextIndex(list, 1, 'down')).toBe(2);
    expect(nextIndex(list, 2, 'up')).toBe(1);
    expect(nextIndex(list, 0, 'up')).toBe(0);
    expect(nextIndex(list, 0, 'right')).toBe(0);
  });

  it('sans voisin aligné, on va au plus proche en biais (bouton Retour sous des cartes)', () => {
    const cards: Box[] = [
      { x: 0, y: 0, w: 180, h: 120 },
      { x: 200, y: 0, w: 180, h: 120 },
      { x: 400, y: 0, w: 180, h: 120 },
      { x: 600, y: 140, w: 80, h: 44 },
    ];
    expect(nextIndex(cards, 2, 'down')).toBe(3);
    expect(nextIndex(cards, 3, 'up')).toBe(2);
  });

  it('sans élément de départ, on prend le premier ; liste vide : -1', () => {
    expect(nextIndex(grid, -1, 'down')).toBe(0);
    expect(nextIndex([], 0, 'down')).toBe(-1);
  });

  it('Tab et Maj+Tab bouclent dans le menu', () => {
    expect(cycleIndex(4, 0, false)).toBe(1);
    expect(cycleIndex(4, 3, false)).toBe(0);
    expect(cycleIndex(4, 0, true)).toBe(3);
    expect(cycleIndex(4, -1, false)).toBe(0);
    expect(cycleIndex(4, -1, true)).toBe(3);
    expect(cycleIndex(0, 0, false)).toBe(-1);
  });
});
