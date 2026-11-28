import { DOCS } from '../data/documents';
import { ITEMS, WEAPONS, type ItemId } from '../data/items';
import { PHOTO_COUNT } from '../data/photos';
import { ZONE_IDS, type ZoneId } from '../world/types';
import { BASE_CAPACITY, MAX_CAPACITY } from './inventory';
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

const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);

/** Une case d'inventaire valide : objet connu, quantité entière entre 1 et la taille de pile. */
function isValidSlot(v: unknown): boolean {
  if (!isObj(v)) return false;
  const def = ITEMS[v.id as ItemId];
  return !!def && Number.isInteger(v.n) && (v.n as number) >= 1 && (v.n as number) <= def.stack;
}

/** Vérifie qu'un objet a la forme d'un GameState jouable (validation de sauvegarde). */
export function isValidState(v: unknown): v is GameState {
  if (!isObj(v)) return false;
  const s = v as Partial<GameState>;
  if (!ZONE_IDS.includes(s.zone as ZoneId)) return false;
  if (!isObj(s.p) || !isNum(s.p.x) || !isNum(s.p.y) || !isNum(s.p.hp)) return false;
  if (!isNum(s.p.angle) || !isNum(s.p.cold) || !isNum(s.p.oil)) return false;
  if (!(s.p.weapon in WEAPONS) || !isObj(s.p.mag)) return false;
  if (!Array.isArray(s.inv) || !s.inv.every(isValidSlot)) return false;
  if (!Array.isArray(s.chest) || !s.chest.every(isValidSlot)) return false;
  if (!isNum(s.cap) || s.cap < BASE_CAPACITY || s.cap > MAX_CAPACITY) return false;
  if (!isObj(s.flags) || !isObj(s.taken)) return false;
  if (!Array.isArray(s.docs) || !s.docs.every((d) => d in DOCS)) return false;
  if (!Array.isArray(s.photos) || !isObj(s.enemies) || !isObj(s.explored)) return false;
  if (!Array.isArray(s.projectiles) || !Array.isArray(s.fires)) return false;
  if (!isNum(s.time) || !isNum(s.rng) || !isNum(s.seed)) return false;
  if (!['veilleuse', 'hiver', 'blizzard'].includes(s.difficulty as string)) return false;
  if (!['playing', 'dead', 'ending'].includes(s.mode as string)) return false;
  if (s.chapter !== 1 && s.chapter !== 2) return false;
  return true;
}

/**
 * Répare ce qui peut l'être dans une partie relue (champs secondaires manquants,
 * objets inconnus, valeurs hors bornes) sans jamais inventer de progression.
 * Renvoie null si la partie est irrécupérable (zone ou position inconnues…).
 */
export function repairState(v: unknown): GameState | null {
  if (!isObj(v) || !isObj(v.p)) return null;
  const r = { ...v } as Record<string, unknown>;
  const p = { ...(v.p as Record<string, unknown>) };
  const num = (x: unknown, lo: number, hi: number, d: number): number => (isNum(x) ? Math.min(hi, Math.max(lo, x)) : d);
  p.angle = num(p.angle, -1e6, 1e6, -Math.PI / 2);
  p.hp = num(p.hp, -1e6, 100, 100);
  p.cold = num(p.cold, 0, 100, 0);
  p.oil = num(p.oil, 0, 100, 50);
  if (!((p.weapon as string) in WEAPONS)) p.weapon = 'couteau';
  const mag = isObj(p.mag) ? p.mag : {};
  p.mag = {
    couteau: 0,
    revolver: num(mag.revolver, 0, WEAPONS.revolver.mag, 0),
    fusil: num(mag.fusil, 0, WEAPONS.fusil.mag, 0),
  };
  for (const k of ['aimT', 'cooldown', 'reloadT', 'iframes', 'stepT', 'kx', 'ky'] as const) p[k] = num(p[k], -1e6, 1e6, 0);
  for (const k of ['aiming', 'moving', 'running'] as const) p[k] = p[k] === true;
  r.p = p;
  const slots = (x: unknown): unknown[] =>
    Array.isArray(x) ? x.filter(isValidSlot).map((sl) => ({ ...(sl as Record<string, unknown>) })) : [];
  r.inv = slots(v.inv);
  r.chest = slots(v.chest);
  r.cap = Number.isInteger(v.cap) ? num(v.cap, BASE_CAPACITY, MAX_CAPACITY, BASE_CAPACITY) : BASE_CAPACITY;
  if (!isObj(r.flags)) r.flags = {};
  if (!isObj(r.taken)) r.taken = {};
  if (Array.isArray(r.docs)) r.docs = r.docs.filter((d) => typeof d === 'string' && d in DOCS);
  r.photos = Array.isArray(r.photos) ? r.photos.filter((x) => Number.isInteger(x) && x >= 1 && x <= PHOTO_COUNT) : [];
  if (!isObj(r.enemies)) r.enemies = {};
  if (!isObj(r.explored)) r.explored = {};
  if (!Array.isArray(r.projectiles)) r.projectiles = [];
  if (!Array.isArray(r.fires)) r.fires = [];
  if (!['playing', 'dead', 'ending'].includes(r.mode as string)) r.mode = 'playing';
  r.seed = num(r.seed, 0, 0xffffffff, 1);
  r.rng = num(r.rng, 0, 0xffffffff, 1);
  for (const k of ['time', 'saves', 'kills', 'deaths', 'summonSeq'] as const) r[k] = num(r[k], 0, 1e9, 0);
  // endT devient légèrement négatif une fois la fin déclenchée : seul un nombre invalide est remplacé.
  r.endT = num(r.endT, -1e9, 1e9, 0);
  return isValidState(r) ? r : null;
}

/** Menace (0 → 1) : proximité de l'ennemi en chasse ou en attaque le plus proche (musique, battements). */
export function threatLevel(s: GameState): number {
  let threat = 0;
  for (const e of s.enemies[s.zone] ?? []) {
    if (e.mode === 'chase' || e.mode === 'windup' || e.mode === 'charge')
      threat = Math.max(threat, 1 - Math.min(1, Math.hypot(e.x - s.p.x, e.y - s.p.y) / 9));
  }
  return threat;
}
