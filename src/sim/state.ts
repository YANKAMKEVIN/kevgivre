import { DOCS } from '../data/documents';
import type { ItemId } from '../data/items';
import { ZONE_IDS, type ZoneId } from '../world/types';
import { BASE_CAPACITY } from './inventory';
import type { Difficulty, GameState } from './types';
import { getZone } from './world';

export const START_ZONE: ZoneId = 'cour';

export function newGame(seed: number, difficulty: Difficulty): GameState {
  const zone = getZone(START_ZONE);
  const start = zone.ents.find((e) => e.def.k === 'start');
  if (!start) throw new Error('Pas de point de départ');
  const inv: Array<{ id: ItemId; n: number }> = [
    { id: 'couteau', n: 1 },
    { id: 'compresse', n: 1 },
    { id: 'allumettes', n: difficulty === 'blizzard' ? 1 : 2 },
  ];
  return {
    seed,
    rng: seed >>> 0 || 1,
    difficulty,
    chapter: 1,
    mode: 'playing',
    zone: START_ZONE,
    p: {
      x: start.x + 0.5,
      y: start.y + 0.5,
      angle: -Math.PI / 2,
      hp: 100,
      cold: 10,
      oil: 70,
      weapon: 'couteau',
      mag: { couteau: 0, revolver: 0, fusil: 0 },
      aiming: false,
      aimT: 0,
      cooldown: 0,
      reloadT: 0,
      iframes: 0,
      moving: false,
      running: false,
      stepT: 0,
      kx: 0,
      ky: 0,
    },
    inv,
    cap: BASE_CAPACITY,
    chest: [],
    flags: {},
    taken: {},
    docs: ['lettre_lucien'],
    photos: [],
    enemies: {},
    explored: {},
    time: 0,
    saves: 0,
    kills: 0,
    deaths: 0,
    endT: 0,
    projectiles: [],
    fires: [],
    summonSeq: 0,
  };
}

export const cloneState = (s: GameState): GameState => JSON.parse(JSON.stringify(s)) as GameState;

/** Vérifie qu'un objet a la forme d'un GameState jouable (validation de sauvegarde). */
export function isValidState(v: unknown): v is GameState {
  if (!v || typeof v !== 'object') return false;
  const s = v as Partial<GameState>;
  const num = (x: unknown): boolean => typeof x === 'number' && Number.isFinite(x);
  if (!ZONE_IDS.includes(s.zone as ZoneId)) return false;
  if (!s.p || !num(s.p.x) || !num(s.p.y) || !num(s.p.hp)) return false;
  if (!Array.isArray(s.inv) || !Array.isArray(s.chest) || !num(s.cap)) return false;
  if (!s.flags || typeof s.flags !== 'object' || !s.taken || typeof s.taken !== 'object') return false;
  if (!Array.isArray(s.docs) || !s.docs.every((d) => d in DOCS)) return false;
  if (!['veilleuse', 'hiver', 'blizzard'].includes(s.difficulty as string)) return false;
  if (s.chapter !== 1 && s.chapter !== 2) return false;
  return true;
}
