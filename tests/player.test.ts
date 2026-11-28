import { describe, expect, it } from 'vitest';
import { WEAPONS } from '../src/data/items';
import { DIFFICULTIES } from '../src/sim/difficulty';
import { findPath } from '../src/sim/pathfinding';
import { circleBlocked, moveCircle, nearestFree } from '../src/sim/physics';
import { lightRadius, OIL_RATE, PLAYER_R } from '../src/sim/player';
import { add, count } from '../src/sim/inventory';
import { blocked, castRay, getZone, lineOfSight } from '../src/sim/world';
import { addEnemy, arena, events, makeGame, stepFor } from './helpers';

describe('joueuse : survie', () => {
  it('la lanterne consomme son huile ; éteinte, elle éclaire beaucoup moins', () => {
    const g = arena();
    g.s.p.oil = 50;
    stepFor(g, 10);
    expect(g.s.p.oil).toBeCloseTo(50 - OIL_RATE * 10, 1);
    expect(lightRadius(0)).toBeLessThan(lightRadius(1));
    expect(lightRadius(100)).toBeGreaterThan(lightRadius(10));
    g.s.p.oil = 0.001;
    stepFor(g, 1);
    expect(g.s.p.oil).toBe(0);
  });

  it('dehors, le froid monte plus vite en Blizzard qu’en Veilleuse', () => {
    const a = arena('veilleuse');
    const b = arena('blizzard');
    stepFor(a, 10);
    stepFor(b, 10);
    expect(b.s.p.cold).toBeGreaterThan(a.s.p.cold);
    expect(b.s.p.cold / a.s.p.cold).toBeCloseTo(DIFFICULTIES.blizzard.cold / DIFFICULTIES.veilleuse.cold, 1);
  });

  it('près du brasero, le froid redescend', () => {
    const g = makeGame();
    const br = g.zone.ents.find((e) => e.def.k === 'brazier');
    expect(br).toBeDefined();
    g.s.p.x = br!.x + 1.5;
    g.s.p.y = br!.y + 0.5;
    g.s.p.cold = 60;
    stepFor(g, 2);
    expect(g.s.p.cold).toBeLessThan(60);
  });

  it('transie, Élise perd des PV ; le froid ne tue qu’en Blizzard', () => {
    const h = arena('hiver');
    h.s.p.cold = 100;
    h.s.p.hp = 2;
    stepFor(h, 10);
    expect(h.s.p.hp).toBe(1);
    expect(h.s.mode).toBe('playing');
    const b = arena('blizzard');
    b.s.p.cold = 100;
    b.s.p.hp = 2;
    stepFor(b, 10);
    expect(b.s.mode).toBe('dead');
  });
});

describe('joueuse : déplacements et armes', () => {
  it('courir va plus vite que marcher, et fait du bruit qui attire', () => {
    const walk = arena();
    const run = arena();
    stepFor(walk, 1, { mx: 0.5 });
    stepFor(run, 1, { mx: 1, run: true });
    expect(run.s.p.x - 6.5).toBeGreaterThan((walk.s.p.x - 6.5) * 1.3);
    const g = arena();
    g.s.p.oil = 0;
    const e = addEnemy(g, 'gele', 12.5, 4.5);
    stepFor(g, 1, { mx: 1, run: true });
    expect(e.mode).not.toBe('idle');
  });

  it('les murs arrêtent Élise', () => {
    const g = arena();
    g.s.p.x = 2.5;
    stepFor(g, 2, { mx: -1 });
    expect(g.s.p.x).toBeGreaterThanOrEqual(1 + PLAYER_R - 1e-6);
  });

  it('viser améliore la précision avec le temps, pas au couteau', () => {
    const g = arena();
    add(g.s.inv, g.s.cap, 'revolver', 1);
    g.s.p.weapon = 'revolver';
    stepFor(g, 0.6, { aim: true, aimAngle: 0 });
    expect(g.s.p.aiming).toBe(true);
    expect(g.s.p.aimT).toBeCloseTo(1, 1);
    g.s.p.weapon = 'couteau';
    stepFor(g, 0.1, { aim: true });
    expect(g.s.p.aiming).toBe(false);
  });

  it('recharger prend du temps et ne prend que les balles nécessaires', () => {
    const g = arena();
    add(g.s.inv, g.s.cap, 'revolver', 1);
    add(g.s.inv, g.s.cap, 'balles', 10);
    g.s.p.weapon = 'revolver';
    g.s.p.mag.revolver = 2;
    g.step(1 / 60, {
      mx: 0,
      my: 0,
      run: false,
      aim: false,
      aimAngle: null,
      fire: false,
      interact: false,
      reload: true,
      flare: false,
    });
    expect(events(g).some((x) => x.t === 'reload')).toBe(true);
    stepFor(g, WEAPONS.revolver.reload / 2);
    expect(g.s.p.mag.revolver).toBe(2);
    stepFor(g, WEAPONS.revolver.reload);
    expect(g.s.p.mag.revolver).toBe(6);
    expect(count(g.s.inv, 'balles')).toBe(6);
  });

  it('recharger sans munitions affiche un message, chargeur plein ne fait rien', () => {
    const g = arena();
    g.s.p.weapon = 'revolver';
    stepFor(g, 1 / 60, { reload: true });
    expect(g.s.p.reloadT).toBe(0);
    expect(events(g).some((x) => x.t === 'msg' && x.text.startsWith('Plus de munitions'))).toBe(true);
    add(g.s.inv, g.s.cap, 'balles', 5);
    g.s.p.mag.revolver = 6;
    stepFor(g, 1 / 60, { reload: true });
    expect(g.s.p.reloadT).toBe(0);
  });

  it('pas de fusée : message ; une fusée : lancée', () => {
    const g = arena();
    stepFor(g, 1 / 60, { flare: true });
    expect(events(g).some((x) => x.t === 'msg' && x.text.includes('fusée'))).toBe(true);
    add(g.s.inv, g.s.cap, 'fusee', 1);
    stepFor(g, 1 / 60, { flare: true });
    expect(g.s.projectiles.some((p) => p.kind === 'flare')).toBe(true);
  });

  it('la carte se découvre autour d’Élise', () => {
    const g = arena();
    stepFor(g, 0.5);
    const ex = g.s.explored.cour ?? '';
    const z = g.zone;
    expect(ex.length).toBe(z.w * z.h);
    expect(ex[4 * z.w + 6]).toBe('1');
    expect(ex[22 * z.w + 40]).toBe('0');
  });
});

describe('monde : collisions, rayons et chemins', () => {
  const cour = getZone('cour');

  it('moveCircle glisse le long d’un mur au lieu de s’y coller', () => {
    const s = makeGame().s;
    const m = moveCircle(s, cour, 1.5, 4.5, -1, 1, 0.3);
    expect(m.hitWall).toBe(true);
    expect(m.x).toBeGreaterThanOrEqual(1.3 - 1e-9);
    expect(m.y).toBeCloseTo(5.5);
  });

  it('nearestFree trouve une case libre à côté d’un obstacle', () => {
    const s = makeGame().s;
    const p = nearestFree(s, cour, 0, 0);
    expect(circleBlocked(s, cour, p.x, p.y, 0.3)).toBe(false);
  });

  it('castRay s’arrête au premier mur, lineOfSight en dépend', () => {
    const s = makeGame().s;
    expect(castRay(s, cour, 6.5, 4.5, Math.PI, 50)).toBeCloseTo(5.5);
    expect(castRay(s, cour, 6.5, 4.5, 0, 3)).toBe(3);
    expect(lineOfSight(s, cour, 6.5, 4.5, 12.5, 4.5)).toBe(true);
    expect(lineOfSight(s, cour, 8.5, 9.5, 8.5, 13.5)).toBe(false);
    expect(lineOfSight(s, cour, 3, 3, 3, 3)).toBe(true);
  });

  it('A* : chemin continu, sans traverser ni couper les coins', () => {
    const s = makeGame().s;
    const path = findPath(s, cour, 8, 9, 8, 18);
    expect(path).not.toBeNull();
    let [px, py] = [8, 9];
    for (const [x, y] of path!) {
      expect(Math.max(Math.abs(x - px), Math.abs(y - py))).toBe(1);
      expect(blocked(s, cour, x, y)).toBe(false);
      if (x !== px && y !== py) {
        expect(blocked(s, cour, x, py)).toBe(false);
        expect(blocked(s, cour, px, y)).toBe(false);
      }
      [px, py] = [x, y];
    }
    expect([px, py]).toEqual([8, 18]);
  });

  it('A* : départ = arrivée, but bloqué, but adjacent, budget épuisé', () => {
    const s = makeGame().s;
    expect(findPath(s, cour, 5, 5, 5, 5)).toEqual([]);
    expect(findPath(s, cour, 5, 5, 0, 0)).toBeNull();
    const adj = findPath(s, cour, 5, 4, 1, 4, { adjacent: true });
    expect(adj?.at(-1)).toEqual([2, 4]);
    expect(findPath(s, cour, 2, 2, 40, 22, { maxNodes: 10 })).toBeNull();
  });

  it('A* : une porte fermée coupe le passage, l’ouvrir le rétablit', () => {
    const g = makeGame();
    const door = cour.anchor('g')!;
    // Photo du garage, derrière la porte verrouillée.
    const photo = cour.anchor('p')!;
    expect(findPath(g.s, cour, 20, 14, photo.x, photo.y)).toBeNull();
    g.s.flags[`open:${door.key}`] = true;
    expect(findPath(g.s, cour, 20, 14, photo.x, photo.y)).not.toBeNull();
  });
});
