import type { ItemId } from '../data/items';
import type { ZoneId } from '../world/types';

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
];
