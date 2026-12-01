import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { healthLabel } from '../src/ui/hud';
import { type Deficiency, contrast, deltaE, hex, simulate } from './support/vision';

const css = readFileSync(new URL('../src/styles/base.css', import.meta.url), 'utf8');
const token = (name: string) => {
  const m = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})\\b`));
  if (!m) throw new Error(`jeton introuvable : ${name}`);
  return hex(m[1]!);
};
const DEFICIENCIES: Deficiency[] = ['protanopie', 'deutéranopie', 'tritanopie'];

describe('palette : lisibilité (4,5:1 au moins)', () => {
  it('les textes sur la nuit', () => {
    for (const bg of ['void', 'night'] as const) {
      for (const fg of ['ink', 'ink-dim', 'frost', 'ice', 'amber', 'ok', 'warn', 'bad'] as const) {
        expect(contrast(token(fg), token(bg)), `${fg} sur ${bg}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('le bouton d’action : texte clair et gras sur l’ambre, du haut au bas du dégradé', () => {
    for (const bg of ['action-hi', 'action-lo'] as const) {
      expect(contrast(token('action-ink'), token(bg)), `action-ink sur ${bg}`).toBeGreaterThanOrEqual(4.5);
    }
    const base = readFileSync(new URL('../src/styles/base.css', import.meta.url), 'utf8');
    expect(base).toMatch(/\.btn\.cta \{[^}]*font: 700 2\dpx/);
    expect(base).toMatch(/text-shadow:\s*\n?\s*0 1px 0 var\(--action-edge\)/);
  });

  it('les documents : brun sur papier crème, jamais noir sur blanc', () => {
    expect(contrast(token('paper-ink'), token('paper'))).toBeGreaterThanOrEqual(4.5);
    expect(css).not.toMatch(/--paper:\s*#fff(fff)?\b/i);
    expect(css).not.toMatch(/--paper-ink:\s*#000(000)?\b/i);
  });

  it('les boutons grisés restent lisibles (plus d’opacité qui estompe le texte)', () => {
    expect(css).not.toMatch(/\.btn:disabled \{[^}]*opacity/);
    expect(css).toMatch(/\.btn:disabled \{[^}]*border-style: dashed/);
  });
});

describe('palette : daltonisme (ΔE ≥ 10 dans chaque simulation)', () => {
  it('les trois états de santé restent distincts', () => {
    const pairs = [
      ['ok', 'warn'],
      ['ok', 'bad'],
      ['warn', 'bad'],
    ] as const;
    for (const d of DEFICIENCIES) {
      for (const [a, b] of pairs) {
        expect(deltaE(simulate(token(a), d), simulate(token(b), d)), `${a} / ${b} en ${d}`).toBeGreaterThanOrEqual(10);
      }
    }
  });

  it('l’ambre d’action se distingue du givre et du sang', () => {
    for (const d of DEFICIENCIES) {
      for (const other of ['frost', 'ice', 'blood'] as const) {
        expect(deltaE(simulate(token('amber'), d), simulate(token(other), d)), `ambre / ${other} en ${d}`).toBeGreaterThanOrEqual(
          10,
        );
      }
    }
  });

  it('la santé n’est jamais portée par la couleur seule : un mot accompagne chaque état', () => {
    const words = [100, 50, 20, 5].map((hp) => healthLabel(hp).text);
    expect(new Set(words).size).toBe(4);
  });
});
