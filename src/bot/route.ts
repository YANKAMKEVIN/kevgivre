import type { ItemId } from '../data/items';
import { CHAPTER2_ZONES, type ZoneId } from '../world/types';

/** Une étape du parcours complet joué par le bot. */
export type Step =
  /** Aller jusqu'à l'entité et interagir (objet, document, serrure, alvéole…). */
  | { do: 'get'; zone: ZoneId; ch: string }
  /** Emprunter une sortie (change de zone). */
  | { do: 'exit'; zone: ZoneId; ch: string }
  | { do: 'code'; zone: ZoneId; ch: string; code: string }
  | { do: 'organ'; zone: ZoneId; ch: string }
  /** Poêle : sauvegarde et rangement de la malle. */
  | { do: 'stove'; zone: ZoneId; ch: string; take?: ItemId[] }
  /** Aller sur une case (déclencheurs). */
  | { do: 'goto'; zone: ZoneId; x: number; y: number }
  /** Combattre jusqu'à la mort du boss nommé. */
  | { do: 'boss'; zone: ZoneId; flag: string }
  | { do: 'combine'; a: ItemId; b: ItemId };

const g = (zone: ZoneId, ...chs: string[]): Step[] => chs.map((ch) => ({ do: 'get', zone, ch }));

/** Le parcours de référence : toutes les énigmes, les deux boss et la bonne fin. */
export const ROUTE: readonly Step[] = [
  // Cour : la loge du gardien.
  ...g('cour', 'n', 'd', 'k', 'a', 'c', 'h'),
  { do: 'exit', zone: 'cour', ch: 'z' },
  // Pavillon : plaque du salon, bureau du directeur, réfectoire.
  ...g('pavillon', 'o', 'i', 'l', 'a'),
  { do: 'code', zone: 'pavillon', ch: 'd', code: '1932' },
  ...g('pavillon', 'x', 'r', 'b', 'g', 't', 'h'),
  ...g('pavillon', 'k', 'q', 'e', 'p'),
  { do: 'stove', zone: 'pavillon', ch: 's' },
  // Retour au garage pour le fusil.
  { do: 'exit', zone: 'pavillon', ch: 'z' },
  ...g('cour', 'g', 'f', 'e', 'p'),
  { do: 'exit', zone: 'cour', ch: 'z' },
  // Aile des soins.
  { do: 'exit', zone: 'pavillon', ch: 'f' },
  ...g('soins', 'm', 'o', 'a'),
  { do: 'stove', zone: 'soins', ch: 's' },
  ...g('soins', 'g', 'c', 'x', 'b', 'r', 'f'),
  ...g('soins', 'v', 'h', 'e', 'p'),
  { do: 'code', zone: 'soins', ch: 'd', code: '1704' },
  ...g('soins', 'l', 'u', 'k', 'q'),
  { do: 'exit', zone: 'soins', ch: 'z' },
  ...g('pavillon', 'v'),
  // Aile des enfants.
  { do: 'exit', zone: 'pavillon', ch: 'y' },
  ...g('enfants', 'w', 'h', 'b', 'c', 'm', 'o'),
  ...g('enfants', 'n', 'k', 'd', 'f'),
  ...g('enfants', 'j', 'l', 'p', 'r'),
  ...g('enfants', 'q', 'e', 'g'),
  { do: 'stove', zone: 'enfants', ch: 's' },
  { do: 'exit', zone: 'enfants', ch: 'z' },
  ...g('pavillon', 'u'),
  // Chaufferie : courant et Chauffeur.
  { do: 'exit', zone: 'pavillon', ch: 'j' },
  ...g('chaufferie', 'c', 'i', 'e', 'g', 'b', 'v', 'f', 'h', 'a'),
  { do: 'stove', zone: 'chaufferie', ch: 's', take: ['fusil', 'cartouches'] },
  { do: 'goto', zone: 'chaufferie', x: 27, y: 12 },
  { do: 'boss', zone: 'chaufferie', flag: 'chauffeur_mort' },
  ...g('chaufferie', 'm', 'o'),
  { do: 'exit', zone: 'chaufferie', ch: 'z' },
  ...g('pavillon', 'w'),
  // Chapelle, clocher, crypte.
  { do: 'exit', zone: 'pavillon', ch: 'c' },
  ...g('chapelle', 'h', 'b', 'f', 'c'),
  { do: 'stove', zone: 'chapelle', ch: 's' },
  { do: 'organ', zone: 'chapelle', ch: 'o' },
  ...g('chapelle', 'k', 'p'),
  ...g('chapelle', 'e', 'g', 'm'),
  { do: 'exit', zone: 'chapelle', ch: 'x' },
  // Laboratoire.
  ...g('labo', 'a', 'i'),
  { do: 'stove', zone: 'labo', ch: 's' },
  ...g('labo', 'g', 'b', 'v', 'p', 'q'),
  { do: 'code', zone: 'labo', ch: 'd', code: '3712' },
  ...g('labo', 'k', 'r', 'e', 'w'),
  { do: 'combine', a: 'sel_ardent', b: 'laudanum' },
  ...g('labo', 't'),
  { do: 'exit', zone: 'labo', ch: 'y' },
  // Le Cœur du Givre.
  ...g('coeur', 'f', 'g', 'c', 'b'),
  { do: 'stove', zone: 'coeur', ch: 's', take: ['fusil', 'cartouches', 'fusee'] },
  { do: 'goto', zone: 'coeur', x: 16, y: 7 },
  { do: 'boss', zone: 'coeur', flag: 'mere_morte' },
  // ——— Chapitre II : la vallée ———
  // Gare haute : levier du treuil.
  ...g('funiculaire', 'c'),
  { do: 'stove', zone: 'funiculaire', ch: 's' },
  ...g('funiculaire', 'h', 'a', 'b', 'e', 'd', 'l', 'm'),
  { do: 'exit', zone: 'funiculaire', ch: 'y' },
  // Village : documents, clé de l'auberge.
  ...g('village', 'p', 'f', 'k', 'd', 'a'),
  { do: 'exit', zone: 'village', ch: 'u' },
  // Auberge : la corde de la cloche.
  ...g('auberge', 'l', 'n', 'a', 'h', 'c', 'e', 'r', 'p'),
  { do: 'stove', zone: 'auberge', ch: 's' },
  { do: 'exit', zone: 'auberge', ch: 'z' },
  // Le tocsin, puis la mine.
  ...g('village', 'c', 'b', 'e', 'h', 'g'),
  { do: 'code', zone: 'village', ch: 'm', code: '1898' },
  { do: 'exit', zone: 'village', ch: 'm' },
  ...g('mine', 'b', 'h', 'c', 'f', 'r', 'i', 'p', 'd'),
  { do: 'exit', zone: 'mine', ch: 'z' },
  // Le mur de glace, la centrale.
  ...g('village', 'w'),
  { do: 'exit', zone: 'village', ch: 'x' },
  { do: 'stove', zone: 'centrale', ch: 's' },
  ...g('centrale', 'n', 'c', 'b', 'p'),
  { do: 'code', zone: 'centrale', ch: 'd', code: '2614' },
  ...g('centrale', 'k', 'v', 'l'),
  { do: 'exit', zone: 'centrale', ch: 'y' },
  // La crête du barrage : le docteur Vautrin.
  ...g('barrage', 'f', 'b', 'c'),
  { do: 'stove', zone: 'barrage', ch: 's', take: ['fusil', 'cartouches', 'fusee'] },
  { do: 'goto', zone: 'barrage', x: 20, y: 11 },
  { do: 'boss', zone: 'barrage', flag: 'docteur_mort' },
];

/** Index de l'étape à jouer : au chapitre II, on saute ce qui reste du chapitre I. */
export function chapterSkip(route: readonly Step[], index: number, chapter: 1 | 2): number {
  const st = route[index];
  if (chapter !== 2 || !st || !('zone' in st) || CHAPTER2_ZONES.has(st.zone)) return index;
  const next = route.findIndex((r, i) => i > index && 'zone' in r && CHAPTER2_ZONES.has(r.zone));
  return next > 0 ? next : index;
}

/**
 * Index de reprise après « réessayer » (retour à l'entrée de la zone) : on revient à la
 * première étape jouée dans la zone, puisque tout ce qui y a été fait a été annulé.
 * Une combinaison annulée est rejouée si ses deux ingrédients sont revenus (`has`).
 */
export function retryIndex(route: readonly Step[], index: number, zone: ZoneId, has: (item: ItemId) => boolean): number {
  let i = index;
  while (i > 0) {
    const prev = route[i - 1] as Step;
    if (prev.do === 'combine') {
      if (!has(prev.a) || !has(prev.b)) break;
    } else if (prev.zone !== zone || prev.do === 'exit') break;
    i--;
  }
  return i;
}
