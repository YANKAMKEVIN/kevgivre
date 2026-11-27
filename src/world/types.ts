import type { DocId } from '../data/documents';
import type { ItemId } from '../data/items';

export type ZoneId =
  | 'cour'
  | 'pavillon'
  | 'soins'
  | 'enfants'
  | 'chaufferie'
  | 'chapelle'
  | 'labo'
  | 'coeur'
  | 'funiculaire'
  | 'village'
  | 'auberge'
  | 'mine'
  | 'centrale'
  | 'barrage';
export const ZONE_IDS: readonly ZoneId[] = [
  'cour',
  'pavillon',
  'soins',
  'enfants',
  'chaufferie',
  'chapelle',
  'labo',
  'coeur',
  'funiculaire',
  'village',
  'auberge',
  'mine',
  'centrale',
  'barrage',
];

/** Zones du chapitre II (la vallée). */
export const CHAPTER2_ZONES: ReadonlySet<ZoneId> = new Set(['funiculaire', 'village', 'auberge', 'mine', 'centrale', 'barrage']);

export type EnemyType = 'gele' | 'rampant' | 'veilleur' | 'chauffeur' | 'mere' | 'cristal' | 'loup' | 'docteur';

/** Verrou d'une porte ou d'une sortie. */
export type Lock = { key: ItemId } | { code: string } | { flags: readonly string[]; msg: string };

interface Cond {
  /** L'entité n'existe que si ce drapeau est levé. */
  needs?: string;
  /** L'entité disparaît dès que ce drapeau est levé. */
  unless?: string;
}

export type EntityDef = Cond &
  (
    | { k: 'start' }
    | { k: 'item'; item: ItemId; n?: number }
    | { k: 'doc'; doc: DocId }
    | { k: 'photo'; id: number }
    | { k: 'door'; lock: Lock }
    | { k: 'exit'; to: ZoneId; at: string; label: string; lock?: Lock }
    | { k: 'stove' }
    | { k: 'brazier' }
    | { k: 'lamp' }
    | { k: 'enemy'; e: EnemyType; dormant?: boolean }
    | { k: 'socket'; item: ItemId; n?: number; flag: string; label: string; done: string }
    | { k: 'trigger'; flag: string; r: number; msg?: string }
    | { k: 'organ' }
  );

export type EntityKind = EntityDef['k'];

export type Ambience = 'tempete' | 'couloirs' | 'enfants' | 'machines' | 'chapelle' | 'glace';

export interface ZoneDef {
  id: ZoneId;
  name: string;
  subtitle: string;
  /** Illustration de la carte de zone. */
  art: string;
  /** Gain de froid par seconde loin de toute chaleur. */
  cold: number;
  outdoor: boolean;
  ambience: Ambience;
  /** Teinte de l'obscurité (CSS). */
  dark: string;
  map: readonly string[];
  legend: Readonly<Record<string, EntityDef>>;
}
