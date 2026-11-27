import type { DocId } from '../data/documents';
import type { ItemId, WeaponId } from '../data/items';
import type { EnemyType, ZoneId } from '../world/types';

export type Difficulty = 'veilleuse' | 'hiver' | 'blizzard';

export interface Slot {
  id: ItemId;
  n: number;
}

export interface Player {
  x: number;
  y: number;
  /** Direction du regard (radians). */
  angle: number;
  hp: number;
  /** 0 → 100. Au-delà de 80, le froid blesse. */
  cold: number;
  /** Huile de la lanterne, 0 → 100. */
  oil: number;
  weapon: WeaponId;
  /** Munitions chargées par arme. */
  mag: Record<WeaponId, number>;
  aiming: boolean;
  /** Précision acquise pendant la visée, 0 → 1. */
  aimT: number;
  cooldown: number;
  reloadT: number;
  iframes: number;
  /** Dernier déplacement effectif (pour l'animation). */
  moving: boolean;
  running: boolean;
  stepT: number;
  /** Recul lors d'un coup reçu. */
  kx: number;
  ky: number;
}

export type EnemyMode =
  'dormant' | 'idle' | 'chase' | 'search' | 'windup' | 'strike' | 'charge' | 'stun' | 'down' | 'burning' | 'dead';

export interface EnemyState {
  /** Clé de l'entité d'origine (« zone:ancre »), ou clé générée pour les invocations. */
  id: string;
  type: EnemyType;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  mode: EnemyMode;
  /** Minuterie du mode courant. */
  t: number;
  angle: number;
  /** Dernière position connue de la proie. */
  tx: number;
  ty: number;
  /** Gelé relevé par le givre (plus rapide, plus fort). */
  revived: boolean;
  /** Cible d'élan pour une charge ou un bond. */
  vx: number;
  vy: number;
  attackCd: number;
  /** Compteur générique (invocations, salves…). */
  aux: number;
  aux2: number;
  hurtT: number;
}

export interface Projectile {
  kind: 'shard' | 'flare';
  x: number;
  y: number;
  vx: number;
  vy: number;
  ttl: number;
  dmg: number;
}

export interface FireZone {
  x: number;
  y: number;
  r: number;
  t: number;
}

export type Mode = 'playing' | 'dead' | 'ending';

export interface GameState {
  seed: number;
  rng: number;
  difficulty: Difficulty;
  /** Chapitre en cours : I (le sanatorium) ou II (la vallée). */
  chapter: 1 | 2;
  mode: Mode;
  zone: ZoneId;
  p: Player;
  inv: Slot[];
  cap: number;
  chest: Slot[];
  flags: Record<string, true>;
  taken: Record<string, true>;
  docs: DocId[];
  photos: number[];
  enemies: Partial<Record<ZoneId, EnemyState[]>>;
  /** Cases découvertes par zone, une chaîne de « 0 »/« 1 ». */
  explored: Partial<Record<ZoneId, string>>;
  time: number;
  saves: number;
  kills: number;
  deaths: number;
  /** Minuterie de fin après la chute de la Mère Givre. */
  endT: number;
  projectiles: Projectile[];
  fires: FireZone[];
  summonSeq: number;
}

export type GameEvent =
  | { t: 'msg'; text: string }
  | { t: 'pickup'; item: ItemId; n: number }
  | { t: 'doc'; id: DocId }
  | { t: 'photo'; id: number }
  | { t: 'zone'; id: ZoneId }
  | { t: 'shot'; weapon: WeaponId; x: number; y: number; a: number }
  | { t: 'swing'; x: number; y: number; a: number }
  | { t: 'empty' }
  | { t: 'reload' }
  | { t: 'hit'; x: number; y: number; crit: boolean; enemy: EnemyType }
  | { t: 'ricochet'; x: number; y: number }
  | { t: 'hurt'; dmg: number }
  | { t: 'enemyDown'; enemy: EnemyType; x: number; y: number }
  | { t: 'enemyWake'; enemy: EnemyType; x: number; y: number }
  | { t: 'enemyAttack'; enemy: EnemyType }
  | { t: 'burn'; x: number; y: number }
  | { t: 'flare'; x: number; y: number }
  | { t: 'unlock' }
  | { t: 'locked' }
  | { t: 'socket'; flag: string }
  | { t: 'stove' }
  | { t: 'code'; key: string }
  | { t: 'organ' }
  | { t: 'heal' }
  | { t: 'step'; snow: boolean }
  | { t: 'boss'; name: string }
  | { t: 'revive'; x: number; y: number }
  | { t: 'death' }
  | { t: 'ending'; good: boolean; chapter: 1 | 2 };
