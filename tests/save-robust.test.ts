import { describe, expect, it } from 'vitest';
import { recordChapter1, recordFinal } from '../src/save/progress';
import {
  BACKUP_KEY,
  browserStorage,
  checksum,
  decode,
  defaultProfile,
  encode,
  MIGRATIONS,
  SAVE_KEY,
  SAVE_VERSION,
  SaveStore,
  sanitize,
  type StorageLike,
} from '../src/save/save';
import { cloneState, isValidState, newGame, repairState } from '../src/sim/state';
import type { GameState } from '../src/sim/types';
import { runBot } from '../src/bot/run';

const envelope = (v: number, data: unknown): string => {
  const text = JSON.stringify(data);
  return JSON.stringify({ v, sum: checksum(text), data: text });
};

class Mem implements StorageLike {
  m = new Map<string, string>();
  failGet = false;
  failSet = false;
  getItem(k: string): string | null {
    if (this.failGet) throw new Error('SecurityError');
    return this.m.get(k) ?? null;
  }
  setItem(k: string, v: string): void {
    if (this.failSet) throw new Error('QuotaExceededError');
    this.m.set(k, v);
  }
  removeItem(k: string): void {
    this.m.delete(k);
  }
}

describe('sauvegarde : enveloppe et migrations', () => {
  it('chaque version entre 1 et la version courante a sa migration', () => {
    for (let v = 1; v < SAVE_VERSION; v++) expect(MIGRATIONS[v]).toBeTypeOf('function');
  });

  it('bug corrigé : des données signées mais non objet ne font pas planter le chargement', () => {
    for (const data of [null, 42, 'texte', [1, 2], true]) {
      for (let v = 1; v <= SAVE_VERSION; v++) expect(() => decode(envelope(v, data))).not.toThrow();
      expect(decode(envelope(1, data))).toBeNull();
    }
  });

  it('versions absurdes refusées (0, négative, fractionnaire, texte)', () => {
    const p = defaultProfile();
    expect(decode(envelope(0, p))).toBeNull();
    expect(decode(envelope(-3, p))).toBeNull();
    expect(decode(envelope(1.5, p))).toBeNull();
    expect(decode(JSON.stringify({ v: '3', sum: 'x', data: '{}' }))).toBeNull();
    expect(decode(JSON.stringify({ v: 3, data: 5 }))).toBeNull();
    expect(decode('[]')).toBeNull();
    expect(decode('""')).toBeNull();
  });

  it('enveloppe tronquée (écriture interrompue) refusée', () => {
    const text = encode(defaultProfile());
    for (const cut of [1, 10, text.length / 2, text.length - 1]) expect(decode(text.slice(0, cut))).toBeNull();
  });

  it('chaîne complète v1 → v3 : réglages, partie et nouveaux champs', () => {
    const state = newGame(8, 'blizzard') as unknown as Record<string, unknown>;
    delete state.chapter;
    const p = decode(envelope(1, { slot: state, volume: 0.25 }));
    expect(p).not.toBeNull();
    expect(p?.settings.sfx).toBe(0.25);
    expect(p?.slots[0]?.state.chapter).toBe(1);
    expect(p?.slots[0]?.state.difficulty).toBe('blizzard');
    expect(p?.endings).toEqual({ good: false, bad: false, valleyGood: false, valleyBad: false });
    expect(p?.suspend).toBeNull();
  });

  it('v1 sans aucun champ : profil par défaut, sans planter', () => {
    const p = decode(envelope(1, {}));
    expect(p?.slots).toEqual([null, null, null]);
    expect(p?.settings.music).toBe(0.7);
  });

  it('v2 : la partie mise en veille gagne aussi son chapitre', () => {
    const st = newGame(5, 'hiver') as unknown as Record<string, unknown>;
    delete st.chapter;
    const p = decode(envelope(2, { ...defaultProfile(), suspend: { state: st, savedAt: 3 } }));
    expect(p?.suspend?.state.chapter).toBe(1);
  });

  it('aller-retour : une partie de fin de campagne reste identique', () => {
    const r = runBot(2, 'hiver', 3 * 3600, true);
    const prof = defaultProfile(1);
    prof.slots[2] = { state: r.game.s, savedAt: 1 };
    const back = decode(encode(prof));
    expect(back?.slots[2]?.state).toEqual(JSON.parse(JSON.stringify(r.game.s)));
  }, 120_000);
});

describe('sauvegarde : validation et réparation des parties', () => {
  const base = (): GameState => newGame(1, 'hiver');

  it('une partie neuve est valide et inchangée par la réparation', () => {
    const s = base();
    expect(isValidState(s)).toBe(true);
    expect(repairState(cloneState(s))).toEqual(s);
  });

  it('irrécupérable : zone inconnue, position absente, pas un objet', () => {
    expect(repairState({ ...base(), zone: 'atlantide' })).toBeNull();
    expect(repairState({ ...base(), p: { ...base().p, x: Number.NaN } })).toBeNull();
    expect(repairState({ ...base(), p: undefined })).toBeNull();
    expect(repairState(null)).toBeNull();
    expect(repairState([])).toBeNull();
    expect(repairState({ ...base(), difficulty: 'enfer' })).toBeNull();
    expect(repairState({ ...base(), chapter: 3 })).toBeNull();
  });

  it('objets inconnus ou quantités invalides retirés de l’inventaire et de la malle', () => {
    const s = base() as unknown as Record<string, unknown>;
    s.inv = [{ id: 'couteau', n: 1 }, { id: 'sabre_laser', n: 1 }, { id: 'compresse', n: -2 }, { id: 'balles', n: 1.5 }, null];
    s.chest = [
      { id: 'balles', n: 9999 },
      { id: 'huile', n: 1 },
    ];
    expect(isValidState(s)).toBe(false);
    const r = repairState(s);
    expect(r?.inv).toEqual([{ id: 'couteau', n: 1 }]);
    expect(r?.chest).toEqual([{ id: 'huile', n: 1 }]);
  });

  it('champs secondaires manquants recréés (projectiles, feux, photos, compteurs)', () => {
    const s = base() as unknown as Record<string, unknown>;
    for (const k of ['projectiles', 'fires', 'photos', 'enemies', 'explored', 'summonSeq', 'kills', 'endT']) delete s[k];
    expect(isValidState(s)).toBe(false);
    const r = repairState(s);
    expect(r).not.toBeNull();
    expect(r?.projectiles).toEqual([]);
    expect(r?.fires).toEqual([]);
    expect(r?.photos).toEqual([]);
    expect(r?.summonSeq).toBe(0);
  });

  it('valeurs hors bornes ramenées dans les limites', () => {
    const s = base();
    s.p.cold = 500;
    s.p.oil = -4;
    s.p.hp = 250;
    s.cap = 99;
    (s.p as unknown as Record<string, unknown>).weapon = 'bazooka';
    s.p.mag.revolver = 40;
    s.photos = [1, 2, 99];
    const r = repairState(s);
    expect(r?.p.cold).toBe(100);
    expect(r?.p.oil).toBe(0);
    expect(r?.p.hp).toBe(100);
    expect(r?.cap).toBe(12);
    expect(r?.p.weapon).toBe('couteau');
    expect(r?.p.mag.revolver).toBe(6);
    expect(r?.photos).toEqual([1, 2]);
  });

  it('documents inconnus ignorés (version future ou corruption)', () => {
    const s = base() as unknown as Record<string, unknown>;
    s.docs = ['lettre_lucien', 'doc_du_futur', 7];
    expect(repairState(s)?.docs).toEqual(['lettre_lucien']);
  });

  it('sanitize répare un emplacement plutôt que de le perdre', () => {
    const st = base() as unknown as Record<string, unknown>;
    delete st.fires;
    const p = sanitize({ slots: [{ state: st, savedAt: 4 }] });
    expect(p.slots[0]?.state.fires).toEqual([]);
    expect(p.slots[0]?.savedAt).toBe(4);
  });

  it('sanitize ne partage pas l’objet d’origine (pas d’effet de bord)', () => {
    const st = base();
    const raw = { slots: [{ state: st, savedAt: 1 }] };
    const p = sanitize(raw);
    p.slots[0]!.state.inv.push({ id: 'huile', n: 1 });
    expect(st.inv.some((x) => x.id === 'huile')).toBe(false);
  });

  it('meilleur rang : lettre tronquée, difficulté inconnue refusée', () => {
    expect(sanitize({ best: { rank: 'SSS', time: 10, difficulty: 'hiver' } }).best).toEqual({
      rank: 'SS',
      time: 10,
      difficulty: 'hiver',
    });
    expect(sanitize({ best: { rank: 'A', time: -5, difficulty: 'hiver' } }).best?.time).toBe(0);
  });
});

describe('sauvegarde : stockage', () => {
  it('stockage illisible (navigation privée) : profil par défaut', () => {
    const mem = new Mem();
    mem.failGet = true;
    const p = new SaveStore(mem).load();
    expect(p.slots).toEqual([null, null, null]);
  });

  it('principale et secours abîmées : profil par défaut', () => {
    const mem = new Mem();
    mem.m.set(SAVE_KEY, 'xx');
    mem.m.set(BACKUP_KEY, '{"v":3}');
    expect(new SaveStore(mem).load().unlocks.blizzard).toBe(false);
  });

  it('une principale abîmée n’écrase pas la copie de secours au prochain enregistrement', () => {
    const mem = new Mem();
    const store = new SaveStore(mem);
    const good = defaultProfile();
    good.unlocks.blizzard = true;
    store.save(good);
    store.save(good);
    mem.m.set(SAVE_KEY, '{cassé');
    const next = defaultProfile();
    next.photos = [3];
    expect(store.save(next)).toBe(true);
    expect(decode(mem.m.get(BACKUP_KEY) ?? null)?.unlocks.blizzard).toBe(true);
    expect(store.load().photos).toEqual([3]);
  });

  it('browserStorage renvoie null hors navigateur sans lever d’erreur', () => {
    expect(browserStorage()).toBeNull();
  });
});

describe('progression du profil', () => {
  it('fin du chapitre I : débloque Blizzard une seule fois', () => {
    const p = defaultProfile();
    p.suspend = { state: newGame(1, 'hiver'), savedAt: 0 };
    expect(recordChapter1(p, true)).toBe(true);
    expect(p.endings.good).toBe(true);
    expect(p.suspend).toBeNull();
    expect(recordChapter1(p, false)).toBe(false);
    expect(p.endings.bad).toBe(true);
  });

  it('fin finale : meilleur rang conservé, temps départage à rang égal', () => {
    const p = defaultProfile();
    const s = newGame(1, 'hiver');
    s.chapter = 2;
    s.time = 5000;
    recordFinal(p, s, { letter: 'B', title: '' }, false);
    expect(p.best).toEqual({ rank: 'B', time: 5000, difficulty: 'hiver' });
    expect(p.endings.valleyBad).toBe(true);
    s.time = 9000;
    recordFinal(p, s, { letter: 'C', title: '' }, true);
    expect(p.best?.rank).toBe('B');
    expect(p.endings.valleyGood).toBe(true);
    s.time = 4000;
    recordFinal(p, s, { letter: 'B', title: '' }, true);
    expect(p.best?.time).toBe(4000);
    s.time = 99999;
    recordFinal(p, s, { letter: 'A', title: '' }, true);
    expect(p.best?.rank).toBe('A');
  });
});
