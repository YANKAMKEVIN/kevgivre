import { describe, expect, it } from 'vitest';
import {
  BACKUP_KEY,
  checksum,
  decode,
  defaultProfile,
  encode,
  SAVE_KEY,
  SAVE_VERSION,
  sanitize,
  SaveStore,
  type StorageLike,
} from '../src/save/save';
import { newGame } from '../src/sim/state';

class Mem implements StorageLike {
  m = new Map<string, string>();
  fail = false;
  getItem(k: string): string | null {
    return this.m.get(k) ?? null;
  }
  setItem(k: string, v: string): void {
    if (this.fail) throw new Error('quota');
    this.m.set(k, v);
  }
  removeItem(k: string): void {
    this.m.delete(k);
  }
}

describe('sauvegarde', () => {
  it('aller-retour complet avec une partie en cours', () => {
    const p = defaultProfile(5);
    p.slots[1] = { state: newGame(3, 'hiver'), savedAt: 99 };
    p.photos = [2, 5];
    const back = decode(encode(p));
    expect(back).toEqual(p);
  });

  it('rejette une enveloppe altérée (somme de contrôle)', () => {
    const text = encode(defaultProfile());
    const env = JSON.parse(text) as { data: string };
    env.data = env.data.replace('"music":0.6', '"music":0.9');
    expect(decode(JSON.stringify(env))).toBeNull();
  });

  it('rejette le texte illisible et les versions du futur', () => {
    expect(decode('pas du json')).toBeNull();
    expect(decode(null)).toBeNull();
    const data = JSON.stringify(defaultProfile());
    expect(decode(JSON.stringify({ v: SAVE_VERSION + 1, sum: checksum(data), data }))).toBeNull();
  });

  it('migre une sauvegarde du prototype (v1)', () => {
    const state = newGame(1, 'veilleuse');
    const data = JSON.stringify({ slot: state, volume: 0.3 });
    const p = decode(JSON.stringify({ v: 1, sum: checksum(data), data }));
    expect(p?.settings.music).toBe(0.3);
    expect(p?.slots[0]?.state.seed).toBe(1);
    expect(p?.slots[1]).toBeNull();
  });

  it('migre une sauvegarde du chapitre I (v2) vers le chapitre II (v3)', () => {
    const state = newGame(4, 'hiver') as unknown as Record<string, unknown>;
    delete state.chapter;
    const v2 = {
      ...defaultProfile(1),
      slots: [{ state, savedAt: 12 }, null, null],
      endings: { good: true, bad: false },
    } as unknown as Record<string, unknown>;
    delete (v2.endings as Record<string, unknown>).valleyGood;
    const data = JSON.stringify(v2);
    const p = decode(JSON.stringify({ v: 2, sum: checksum(data), data }));
    expect(p).not.toBeNull();
    expect(p?.slots[0]?.state.chapter).toBe(1);
    expect(p?.slots[0]?.state.seed).toBe(4);
    expect(p?.endings).toEqual({ good: true, bad: false, valleyGood: false, valleyBad: false });
  });

  it('corrige les valeurs invalides sans planter', () => {
    const p = sanitize({
      settings: { music: 7, sfx: 'fort', vibration: 1 },
      slots: [{ state: { bidon: true } }],
      photos: [1, 1, 9, 'x', 3, 13],
      best: { rank: 'S', difficulty: 'enfer' },
    });
    expect(p.settings.music).toBe(1);
    expect(p.settings.sfx).toBe(0.85);
    expect(p.slots).toEqual([null, null, null]);
    expect(p.photos).toEqual([1, 9, 3]);
    expect(p.best).toBeNull();
  });

  it('relit la copie de secours si la principale est abîmée', () => {
    const mem = new Mem();
    const store = new SaveStore(mem);
    const a = defaultProfile();
    a.unlocks.blizzard = true;
    store.save(a);
    store.save(defaultProfile());
    mem.m.set(SAVE_KEY, '{cassé');
    expect(mem.m.has(BACKUP_KEY)).toBe(true);
    expect(store.load().unlocks.blizzard).toBe(true);
  });

  it('survit à un stockage plein ou absent', () => {
    const mem = new Mem();
    mem.fail = true;
    expect(new SaveStore(mem).save(defaultProfile())).toBe(false);
    expect(new SaveStore(null).load().slots).toEqual([null, null, null]);
  });
});
