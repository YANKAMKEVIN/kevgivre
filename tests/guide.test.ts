import { describe, expect, it } from 'vitest';
import { GUIDE_DONE, guideProgress, guideStep, guideText, HAND_PATH, WALK_DONE } from '../src/sim/guide';
import { decode, defaultProfile, encode, MIGRATIONS, sanitize, SAVE_VERSION, checksum } from '../src/save/save';

const view = (done: number, walked = 0, canAct = false, live = true) => ({ done, walked, canAct, live });

describe('guide : premiers gestes, une règle à la fois', () => {
  it('nouvelle joueuse : la main montre d’abord comment marcher', () => {
    expect(guideStep(view(0))).toBe('marcher');
    // Même avec une action à portée dès le départ : marcher d'abord.
    expect(guideStep(view(0, 0, true))).toBe('marcher');
  });

  it('une fois quelques pas faits, la main se retire jusqu’à ce qu’une action soit possible', () => {
    expect(guideStep(view(0, WALK_DONE))).toBeNull();
    expect(guideStep(view(1, 3, false))).toBeNull();
    expect(guideStep(view(1, 3, true))).toBe('agir');
  });

  it('tout appris : plus jamais de main, même avec une action à portée', () => {
    expect(guideStep(view(GUIDE_DONE, 0, true))).toBeNull();
  });

  it('jamais pendant que le bot joue ou qu’un menu est ouvert', () => {
    expect(guideStep(view(0, 0, false, false))).toBeNull();
    expect(guideStep(view(1, 3, true, false))).toBeNull();
  });

  it('la progression avance dans l’ordre et ne recule jamais', () => {
    expect(guideProgress(0, 0, false)).toBe(0);
    expect(guideProgress(0, 0, true)).toBe(0); // agir avant d'avoir marché ne compte pas encore
    expect(guideProgress(0, WALK_DONE, false)).toBe(1);
    expect(guideProgress(1, 0, false)).toBe(1);
    expect(guideProgress(1, 0, true)).toBe(GUIDE_DONE);
    expect(guideProgress(GUIDE_DONE, 0, false)).toBe(GUIDE_DONE);
    expect(guideProgress(9, 0, false)).toBe(GUIDE_DONE);
    expect(guideProgress(-3, 0, false)).toBe(0);
  });

  it('consignes courtes, au doigt comme au clavier', () => {
    expect(guideText('marcher', true)).toMatch(/pouce/);
    expect(guideText('marcher', false)).toMatch(/ZQSD/);
    expect(guideText('agir', true)).toMatch(/Action/);
    expect(guideText('agir', false)).toMatch(/E ou Espace/);
    for (const t of [guideText('marcher', true), guideText('agir', false)]) expect(t.length).toBeLessThanOrEqual(40);
    expect(HAND_PATH.startsWith('M')).toBe(true);
  });
});

describe('guide : drapeau dans la sauvegarde versionnée', () => {
  it('un nouveau profil n’a encore rien appris, et le drapeau survit à l’enveloppe', () => {
    const p = defaultProfile();
    expect(p.guide).toBe(0);
    p.guide = GUIDE_DONE;
    expect(decode(encode(p))?.guide).toBe(GUIDE_DONE);
  });

  it('une valeur absurde est ramenée dans les bornes', () => {
    expect(sanitize({ guide: 7 }).guide).toBe(GUIDE_DONE);
    expect(sanitize({ guide: -1 }).guide).toBe(0);
    expect(sanitize({ guide: 'oui' }).guide).toBe(0);
  });

  it('migration v3 → v4 : un joueur qui a déjà une partie ne revoit pas la main', () => {
    expect(SAVE_VERSION).toBe(4);
    const m = MIGRATIONS[3]!;
    expect(m({ slots: [null, null, null], suspend: null, endings: {}, best: null }).guide).toBe(0);
    expect(m({ slots: [null, { state: {}, savedAt: 1 }, null] }).guide).toBe(2);
    expect(m({ slots: [], suspend: { state: {}, savedAt: 1 } }).guide).toBe(2);
    expect(m({ slots: [], endings: { good: true } }).guide).toBe(2);
  });

  it('une sauvegarde v3 se relit en v4, réglages gardés', () => {
    const data = JSON.stringify({ ...defaultProfile(), guide: undefined, settings: { music: 0.2, sfx: 0.3 } });
    const p = decode(JSON.stringify({ v: 3, sum: checksum(data), data }));
    expect(p?.guide).toBe(0);
    expect(p?.settings.music).toBe(0.2);
  });
});
