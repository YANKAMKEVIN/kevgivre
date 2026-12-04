/**
 * Sauvegarde versionnée et robuste :
 * - enveloppe { v, sum, data } avec somme de contrôle FNV-1a ;
 * - migrations successives depuis les anciennes versions ;
 * - copie de secours écrite avant chaque sauvegarde, relue si la principale est abîmée ;
 * - validation stricte : une donnée invalide est corrigée ou ignorée, jamais fatale.
 */
import { repairState } from '../sim/state';
import type { Difficulty, GameState } from '../sim/types';

export const SAVE_VERSION = 4;
export const SAVE_KEY = 'kevgivre.save';
export const BACKUP_KEY = 'kevgivre.save.bak';
export const SLOT_COUNT = 3;

export interface Settings {
  music: number;
  sfx: number;
  vibration: boolean;
  reducedMotion: boolean;
  lowQuality: boolean;
}

export interface SlotData {
  state: GameState;
  savedAt: number;
}

export interface BestRun {
  rank: string;
  time: number;
  difficulty: Difficulty;
}

export interface Profile {
  settings: Settings;
  slots: Array<SlotData | null>;
  /** Partie mise en veille quand l'application passe en arrière-plan (reprise unique). */
  suspend: SlotData | null;
  unlocks: { blizzard: boolean };
  /** Fins vues : chapitre I (aube / givre) et chapitre II (vallée sauvée / vallée perdue). */
  endings: { good: boolean; bad: boolean; valleyGood: boolean; valleyBad: boolean };
  best: BestRun | null;
  /** Photographies vues sur l'ensemble des parties (galerie). */
  photos: number[];
  /** Premiers gestes guidés déjà faits (0 : aucun, 1 : marcher, 2 : marcher puis agir). Voir sim/guide.ts. */
  guide: number;
  createdAt: number;
}

export interface StorageLike {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

export const defaultSettings = (): Settings => ({
  music: 0.6,
  sfx: 0.85,
  vibration: true,
  reducedMotion: false,
  lowQuality: false,
});
export const defaultProfile = (now = 0): Profile => ({
  settings: defaultSettings(),
  slots: [null, null, null],
  suspend: null,
  unlocks: { blizzard: false },
  endings: { good: false, bad: false, valleyGood: false, valleyBad: false },
  best: null,
  photos: [],
  guide: 0,
  createdAt: now,
});

export function checksum(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

type Migration = (old: Record<string, unknown>) => Record<string, unknown>;

/** migrations[n] transforme la version n en version n+1. */
export const MIGRATIONS: Record<number, Migration> = {
  // v1 (prototype) : { slot: GameState | null, volume: number }
  1: (old) => {
    const vol = typeof old.volume === 'number' ? old.volume : 0.7;
    const slot = old.slot && typeof old.slot === 'object' ? { state: old.slot, savedAt: 0 } : null;
    return {
      settings: { music: vol, sfx: vol, vibration: true, reducedMotion: false, lowQuality: false },
      slots: [slot, null, null],
      suspend: null,
      unlocks: { blizzard: false },
      endings: { good: false, bad: false },
      best: null,
      photos: [],
      createdAt: 0,
    };
  },
  // v2 → v3 : ajout du chapitre II (champ `chapter` des parties, fins de la vallée).
  2: (old) => {
    const withChapter = (slot: unknown): unknown => {
      if (!slot || typeof slot !== 'object') return slot;
      const sl = slot as Record<string, unknown>;
      if (!sl.state || typeof sl.state !== 'object') return slot;
      return { ...sl, state: { chapter: 1, ...(sl.state as Record<string, unknown>) } };
    };
    const endings = old.endings && typeof old.endings === 'object' ? old.endings : {};
    return {
      ...old,
      slots: Array.isArray(old.slots) ? old.slots.map(withChapter) : [],
      suspend: withChapter(old.suspend),
      endings: { valleyGood: false, valleyBad: false, ...endings },
    };
  },
  // v3 → v4 : premiers gestes guidés. Un joueur qui a déjà une partie (carnet, partie en veille,
  // fin vue) sait marcher et agir : la main fantôme ne lui est pas montrée.
  3: (old) => {
    const filled = (v: unknown): boolean => !!v && typeof v === 'object';
    const en = (old.endings && typeof old.endings === 'object' ? old.endings : {}) as Record<string, unknown>;
    const played =
      (Array.isArray(old.slots) && old.slots.some(filled)) ||
      filled(old.suspend) ||
      filled(old.best) ||
      Object.values(en).some((x) => x === true);
    return { ...old, guide: played ? 2 : 0 };
  },
};

const num = (v: unknown, lo: number, hi: number, d: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d;
const bool = (v: unknown, d: boolean): boolean => (typeof v === 'boolean' ? v : d);

function sanitizeSlot(v: unknown): SlotData | null {
  if (!v || typeof v !== 'object') return null;
  const r = v as Record<string, unknown>;
  const state = repairState(r.state);
  if (!state) return null;
  return { state, savedAt: num(r.savedAt, 0, Number.MAX_SAFE_INTEGER, 0) };
}

/** Valide et normalise des données quelconques en Profile. */
export function sanitize(raw: unknown): Profile {
  const base = defaultProfile();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Record<string, unknown>;
  const st = (r.settings ?? {}) as Record<string, unknown>;
  const d = defaultSettings();
  const slotsRaw = Array.isArray(r.slots) ? r.slots : [];
  const slots: Array<SlotData | null> = [];
  for (let i = 0; i < SLOT_COUNT; i++) slots.push(sanitizeSlot(slotsRaw[i]));
  const un = (r.unlocks ?? {}) as Record<string, unknown>;
  const en = (r.endings ?? {}) as Record<string, unknown>;
  let best: BestRun | null = null;
  if (r.best && typeof r.best === 'object') {
    const b = r.best as Record<string, unknown>;
    if (typeof b.rank === 'string' && ['veilleuse', 'hiver', 'blizzard'].includes(b.difficulty as string)) {
      best = { rank: b.rank.slice(0, 2), time: num(b.time, 0, 1e9, 0), difficulty: b.difficulty as Difficulty };
    }
  }
  return {
    settings: {
      music: num(st.music, 0, 1, d.music),
      sfx: num(st.sfx, 0, 1, d.sfx),
      vibration: bool(st.vibration, d.vibration),
      reducedMotion: bool(st.reducedMotion, d.reducedMotion),
      lowQuality: bool(st.lowQuality, d.lowQuality),
    },
    slots,
    suspend: sanitizeSlot(r.suspend),
    unlocks: { blizzard: bool(un.blizzard, false) },
    endings: {
      good: bool(en.good, false),
      bad: bool(en.bad, false),
      valleyGood: bool(en.valleyGood, false),
      valleyBad: bool(en.valleyBad, false),
    },
    best,
    photos: Array.isArray(r.photos)
      ? [...new Set(r.photos.filter((x): x is number => Number.isInteger(x) && x >= 1 && x <= 12))]
      : [],
    guide: Math.round(num(r.guide, 0, 2, 0)),
    createdAt: num(r.createdAt, 0, Number.MAX_SAFE_INTEGER, 0),
  };
}

export function encode(p: Profile): string {
  const data = JSON.stringify(p);
  return JSON.stringify({ v: SAVE_VERSION, sum: checksum(data), data });
}

/** Décode une enveloppe ; null si elle est illisible ou corrompue. */
export function decode(text: string | null): Profile | null {
  if (!text) return null;
  let env: unknown;
  try {
    env = JSON.parse(text);
  } catch {
    return null;
  }
  if (!env || typeof env !== 'object') return null;
  const e = env as Record<string, unknown>;
  if (typeof e.v !== 'number' || typeof e.data !== 'string') return null;
  if (e.v > SAVE_VERSION) return null;
  if (e.sum !== checksum(e.data)) return null;
  let data: unknown;
  try {
    data = JSON.parse(e.data);
  } catch {
    return null;
  }
  // Une somme de contrôle juste ne garantit pas un contenu sain (sauvegarde écrite par une version boguée).
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  let v = e.v;
  let obj = data as Record<string, unknown>;
  try {
    while (v < SAVE_VERSION) {
      const m = MIGRATIONS[v];
      if (!m) return null;
      obj = m(obj);
      v++;
    }
    return sanitize(obj);
  } catch {
    return null;
  }
}

export class SaveStore {
  constructor(private readonly storage: StorageLike | null) {}

  load(): Profile {
    if (!this.storage) return defaultProfile(Date.now());
    let main: string | null = null;
    let bak: string | null = null;
    try {
      main = this.storage.getItem(SAVE_KEY);
      bak = this.storage.getItem(BACKUP_KEY);
    } catch {
      return defaultProfile(Date.now());
    }
    return decode(main) ?? decode(bak) ?? defaultProfile(Date.now());
  }

  save(p: Profile): boolean {
    if (!this.storage) return false;
    try {
      const prev = this.storage.getItem(SAVE_KEY);
      if (prev && decode(prev)) this.storage.setItem(BACKUP_KEY, prev);
      this.storage.setItem(SAVE_KEY, encode(p));
      return true;
    } catch {
      return false;
    }
  }
}

/** Accès sûr à localStorage (navigation privée, stockage bloqué…). */
export function browserStorage(): StorageLike | null {
  try {
    const s = window.localStorage;
    const k = '__kevgivre_test__';
    s.setItem(k, '1');
    s.removeItem(k);
    return s;
  } catch {
    return null;
  }
}
