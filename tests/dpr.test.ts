import { describe, expect, it } from 'vitest';
import { watchDpr, type DprHost } from '../src/render/dpr';

/** Fenêtre factice : chaque matchMedia renvoie une requête dont on peut déclencher le changement. */
function fakeHost(dpr: number): DprHost & { queries: string[]; change(): void; listeners(): number; devicePixelRatio: number } {
  const lists: Array<{ q: string; fns: Set<() => void> }> = [];
  const host = {
    devicePixelRatio: dpr,
    queries: [] as string[],
    matchMedia(q: string): MediaQueryList {
      const entry = { q, fns: new Set<() => void>() };
      lists.push(entry);
      host.queries.push(q);
      return {
        addEventListener: (_t: string, fn: () => void) => entry.fns.add(fn),
        removeEventListener: (_t: string, fn: () => void) => entry.fns.delete(fn),
      } as unknown as MediaQueryList;
    },
    /** Le navigateur signale que la requête courante ne correspond plus. */
    change(): void {
      const cur = lists[lists.length - 1]!;
      const fns = [...cur.fns];
      cur.fns.clear(); // { once: true }
      for (const fn of fns) fn();
    },
    listeners(): number {
      return lists.reduce((n, l) => n + l.fns.size, 0);
    },
  };
  return host;
}

describe('densité de pixels (changement d’écran ou de zoom)', () => {
  it('prévient avec la nouvelle densité et se réarme sur la nouvelle valeur', () => {
    const host = fakeHost(1);
    const seen: number[] = [];
    watchDpr((d) => seen.push(d), host);
    expect(host.queries).toEqual(['(resolution: 1dppx)']);
    host.devicePixelRatio = 2; // fenêtre glissée vers un écran Retina
    host.change();
    expect(seen).toEqual([2]);
    expect(host.queries.at(-1)).toBe('(resolution: 2dppx)');
    host.devicePixelRatio = 1.5; // zoom du navigateur
    host.change();
    expect(seen).toEqual([2, 1.5]);
    expect(host.queries.at(-1)).toBe('(resolution: 1.5dppx)');
    expect(host.listeners()).toBe(1);
  });

  it('s’arrête proprement', () => {
    const host = fakeHost(2);
    const seen: number[] = [];
    const stop = watchDpr((d) => seen.push(d), host);
    stop();
    expect(host.listeners()).toBe(0);
    host.change();
    expect(seen).toEqual([]);
  });

  it('ne fait rien sans matchMedia (vieux navigateurs, environnements de test)', () => {
    const seen: number[] = [];
    const stop = watchDpr((d) => seen.push(d), { devicePixelRatio: 1 });
    expect(seen).toEqual([]);
    expect(() => stop()).not.toThrow();
  });

  it('une densité nulle est traitée comme 1', () => {
    const host = fakeHost(0);
    watchDpr(() => undefined, host);
    expect(host.queries).toEqual(['(resolution: 1dppx)']);
  });
});
