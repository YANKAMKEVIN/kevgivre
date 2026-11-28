import { describe, expect, it } from 'vitest';
import { ENEMIES, hearNoise, isAlive, spawnEnemy, stepEnemies } from '../src/sim/enemies';
import { damageEnemy } from '../src/sim/combat';
import { addEnemy, arena, events, stepFor } from './helpers';

describe('IA des ennemis : perception', () => {
  it('les points de vie suivent la difficulté', () => {
    for (const [d, mult] of [
      ['veilleuse', 0.75],
      ['hiver', 1],
      ['blizzard', 1.3],
    ] as const) {
      const g = arena(d);
      const e = spawnEnemy(g, 'x', 'gele', 10, 4.5);
      expect(e.hp).toBe(Math.round(ENEMIES.gele.hp * mult));
      expect(e.maxHp).toBe(e.hp);
    }
  });

  it('un Gelé voit Élise à portée et en vue, et se met en chasse', () => {
    const g = arena();
    const e = addEnemy(g, 'gele', 12.5, 4.5);
    stepEnemies(g, 1 / 60);
    expect(e.mode).toBe('chase');
    expect(events(g)).toContainEqual({ t: 'enemyWake', enemy: 'gele', x: e.x, y: e.y });
  });

  it('lanterne éteinte : la vue des ennemis se réduit', () => {
    const g = arena();
    g.s.p.oil = 0;
    const e = addEnemy(g, 'gele', 12.5, 4.5);
    stepEnemies(g, 1 / 60);
    expect(e.mode).toBe('idle');
    g.s.p.oil = 50;
    stepEnemies(g, 1 / 60);
    expect(e.mode).toBe('chase');
  });

  it('hors de portée de vue, le Gelé ne réagit pas', () => {
    const g = arena();
    const e = addEnemy(g, 'gele', 6.5 + ENEMIES.gele.sight + 1, 4.5);
    stepEnemies(g, 1 / 60);
    expect(e.mode).toBe('idle');
  });

  it('le Veilleur est aveugle : immobile, Élise passe ; en courant, il l’entend', () => {
    const g = arena();
    const v = addEnemy(g, 'veilleur', 10.5, 4.5);
    stepFor(g, 1);
    expect(v.mode).toBe('idle');
    stepFor(g, 0.6, { mx: 1, run: true });
    expect(['search', 'chase', 'windup']).toContain(v.mode);
  });

  it('le Veilleur entend 1,6 fois plus loin que les autres', () => {
    const g = arena();
    const v = addEnemy(g, 'veilleur', 14.5, 4.5);
    const r = addEnemy(g, 'rampant', 14.5, 5.5);
    hearNoise(v, 6.5, 4.5, 6);
    hearNoise(r, 6.5, 4.5, 6);
    expect(v.mode).toBe('search');
    expect(r.mode).toBe('idle');
    expect(v.tx).toBe(6.5);
  });

  it('un dormant se réveille quand on s’approche, ou au bruit (étourdi d’abord)', () => {
    const g = arena();
    const a = addEnemy(g, 'gele', 8, 4.5, 'dormant');
    stepEnemies(g, 1 / 60);
    expect(a.mode).toBe('stun');
    const b = addEnemy(g, 'gele', 16, 4.5, 'dormant');
    hearNoise(b, 15, 4.5, 3);
    expect(b.mode).toBe('stun');
    stepFor(g, 1);
    expect(b.mode).not.toBe('dormant');
  });

  it('la Mère, les cristaux et le docteur ignorent le bruit', () => {
    const g = arena();
    for (const t of ['mere', 'cristal', 'docteur'] as const) {
      const e = spawnEnemy(g, t, t, 8, 4.5);
      hearNoise(e, 8, 4.5, 50);
      expect(e.mode).toBe('idle');
    }
  });

  it('chasse sans voir la cible : passe en recherche, puis abandonne', () => {
    const g = arena();
    const e = addEnemy(g, 'gele', 30.5, 4.5, 'chase');
    e.tx = e.x;
    e.ty = e.y;
    g.s.p.x = 6.5;
    g.s.p.oil = 0;
    stepEnemies(g, 1 / 60);
    expect(e.mode).toBe('search');
    for (let i = 0; i < 60 * 6; i++) stepEnemies(g, 1 / 60);
    expect(e.mode).toBe('idle');
  });
});

describe('IA des ennemis : attaques', () => {
  it('un Gelé au contact arme son coup puis frappe', () => {
    const g = arena();
    const e = addEnemy(g, 'gele', 7.3, 4.5, 'chase');
    e.attackCd = 0;
    stepEnemies(g, 1 / 60);
    expect(e.mode).toBe('windup');
    expect(events(g)).toContainEqual({ t: 'enemyAttack', enemy: 'gele' });
    for (let i = 0; i < 60 && e.mode === 'windup'; i++) stepEnemies(g, 1 / 60);
    expect(e.mode).toBe('stun');
    expect(g.s.p.hp).toBe(100 - ENEMIES.gele.dmg);
    expect(e.attackCd).toBeGreaterThan(0);
  });

  it('esquiver pendant l’armement évite le coup', () => {
    const g = arena();
    const e = addEnemy(g, 'gele', 7.3, 4.5, 'chase');
    e.attackCd = 0;
    stepEnemies(g, 1 / 60);
    expect(e.mode).toBe('windup');
    g.s.p.x = 3.5;
    for (let i = 0; i < 60 && e.mode === 'windup'; i++) stepEnemies(g, 1 / 60);
    expect(g.s.p.hp).toBe(100);
  });

  it('le Rampant bondit de loin et blesse à l’arrivée', () => {
    const g = arena();
    const e = addEnemy(g, 'rampant', 8.6, 4.5, 'chase');
    e.attackCd = 0;
    stepEnemies(g, 1 / 60);
    expect(e.mode).toBe('windup');
    let charged = false;
    for (let i = 0; i < 90; i++) {
      stepEnemies(g, 1 / 60);
      if (e.mode === 'charge') charged = true;
    }
    expect(charged).toBe(true);
    expect(g.s.p.hp).toBe(100 - ENEMIES.rampant.dmg);
  });

  it('un Gelé abattu puis relevé est plus fort et plus rapide', () => {
    const g = arena();
    const e = addEnemy(g, 'gele', 15.5, 4.5);
    damageEnemy(g, e, 999, false);
    expect(e.mode).toBe('down');
    e.t = 0.01;
    stepEnemies(g, 1 / 60);
    expect(e.revived).toBe(true);
    expect(e.hp).toBe(Math.round(ENEMIES.gele.hp * 1.5));
    expect(e.mode).toBe('chase');
    expect(events(g).some((x) => x.t === 'revive')).toBe(true);
    // Plus rapide : il parcourt plus de chemin qu'un Gelé neuf dans le même temps.
    const fresh = addEnemy(g, 'gele', 15.5, 5.5, 'chase');
    const x0 = e.x;
    const f0 = fresh.x;
    for (let i = 0; i < 30; i++) stepEnemies(g, 1 / 60);
    expect(x0 - e.x).toBeGreaterThan(f0 - fresh.x);
  });

  it('un ennemi en chasse se rapproche d’Élise', () => {
    const g = arena();
    const e = addEnemy(g, 'gele', 14.5, 4.5, 'chase');
    e.tx = g.s.p.x;
    e.ty = g.s.p.y;
    e.t = 5;
    const d0 = Math.hypot(e.x - g.s.p.x, e.y - g.s.p.y);
    for (let i = 0; i < 60; i++) stepEnemies(g, 1 / 60);
    expect(Math.hypot(e.x - g.s.p.x, e.y - g.s.p.y)).toBeLessThan(d0 - 0.8);
  });

  it('un ennemi contourne un mur pour rejoindre sa cible (A*)', () => {
    const g = arena();
    // Bâtiment du garde en bas à gauche de la cour : on part au-dessus, on vise en dessous.
    g.s.p.x = 8.5;
    g.s.p.y = 18.5;
    const e = addEnemy(g, 'gele', 8.5, 9.5, 'chase');
    e.tx = g.s.p.x;
    e.ty = g.s.p.y;
    g.s.p.oil = 0;
    for (let i = 0; i < 60 * 20; i++) {
      e.mode = 'chase';
      e.t = 5;
      e.tx = g.s.p.x;
      e.ty = g.s.p.y;
      stepEnemies(g, 1 / 60);
    }
    expect(Math.hypot(e.x - g.s.p.x, e.y - g.s.p.y)).toBeLessThan(1.5);
    // Il est passé par le côté du bâtiment, jamais à travers.
    expect(e.x < 3 || e.x > 13 || e.y < 11 || e.y > 16).toBe(true);
  });
});

describe('IA des ennemis : séparation', () => {
  it('deux Gelés superposés s’écartent', () => {
    const g = arena();
    const a = addEnemy(g, 'gele', 15.5, 4.5, 'stun');
    const b = addEnemy(g, 'gele', 15.6, 4.5, 'stun');
    a.t = b.t = 100;
    for (let i = 0; i < 30; i++) stepEnemies(g, 1 / 60);
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(ENEMIES.gele.r * 2 - 1e-6);
  });

  it('bug corrigé : un ennemi listé après un immobile en est repoussé, l’immobile ne bouge pas', () => {
    const g = arena();
    const c = addEnemy(g, 'cristal', 15.5, 4.5);
    const e = addEnemy(g, 'gele', 15.7, 4.5, 'stun');
    e.t = 100;
    for (let i = 0; i < 30; i++) stepEnemies(g, 1 / 60);
    expect(c.x).toBe(15.5);
    expect(Math.hypot(c.x - e.x, c.y - e.y)).toBeGreaterThanOrEqual(ENEMIES.cristal.r + ENEMIES.gele.r - 1e-6);
  });

  it('les morts et les corps à terre ne sont pas repoussés', () => {
    const g = arena();
    const a = addEnemy(g, 'gele', 15.5, 4.5, 'stun');
    a.t = 100;
    const b = addEnemy(g, 'gele', 15.6, 4.5, 'down');
    b.t = 100;
    for (let i = 0; i < 10; i++) stepEnemies(g, 1 / 60);
    expect(b.x).toBe(15.6);
    expect(isAlive(b)).toBe(false);
  });
});
