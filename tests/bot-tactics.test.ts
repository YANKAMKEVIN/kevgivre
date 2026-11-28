import { describe, expect, it } from 'vitest';
import { BotFighter } from '../src/bot/combat';
import { Navigator } from '../src/bot/nav';
import { NO_INPUT, type Input } from '../src/sim/ctx';
import type { Game } from '../src/sim/game';
import { findPath } from '../src/sim/pathfinding';
import { addEnemy, arena, makeGame, placeIn } from './helpers';

function fighterFor(g: Game): BotFighter {
  return new BotFighter(g, new Navigator(g));
}

/** Joue `seconds` secondes ; le bot ne fait que ses replis (esquive et recul) quand `tactics` est vrai. */
function survive(g: Game, seconds: number, tactics: boolean): void {
  const f = fighterFor(g);
  for (let i = 0; i < seconds * 60; i++) {
    const input: Input = { ...NO_INPUT };
    if (tactics && !f.dodge(input)) f.evade(input);
    g.step(1 / 60, input);
    g.drainEvents();
  }
}

describe('bot : tactiques de repli (Blizzard)', () => {
  it('recule hors de portée quand un Gelé arme son coup', () => {
    for (const tactics of [false, true]) {
      const g = arena('blizzard');
      const e = addEnemy(g, 'gele', 7.3, 4.5, 'chase');
      e.attackCd = 0;
      survive(g, 1.2, tactics);
      if (tactics) expect(g.s.p.hp).toBe(100);
      else expect(g.s.p.hp).toBeLessThan(100);
    }
  });

  it('recule aussi devant un Veilleur, en marchant pour ne pas se faire entendre', () => {
    const g = arena('blizzard');
    const e = addEnemy(g, 'veilleur', 7.4, 4.5, 'chase');
    e.mode = 'windup';
    e.t = 0.85;
    e.angle = Math.PI;
    const input: Input = { ...NO_INPUT };
    expect(fighterFor(g).evade(input)).toBe(true);
    expect(input.run).toBe(false);
    expect(Math.hypot(input.mx, input.my)).toBeGreaterThan(0.9);
    survive(g, 1, true);
    expect(g.s.p.hp).toBe(100);
  });

  it('fait un pas de côté devant le bond d’un Rampant', () => {
    for (const tactics of [false, true]) {
      const g = arena('blizzard');
      const e = addEnemy(g, 'rampant', 8.6, 4.5, 'chase');
      e.attackCd = 0;
      survive(g, 1.2, tactics);
      if (tactics) expect(g.s.p.hp).toBe(100);
      else expect(g.s.p.hp).toBeLessThan(100);
    }
  });

  it('le pas de côté est perpendiculaire au bond', () => {
    const g = arena('blizzard');
    const e = addEnemy(g, 'rampant', 8.6, 4.5, 'windup');
    e.vx = -1;
    e.vy = 0;
    e.t = 0.3;
    const input: Input = { ...NO_INPUT };
    expect(fighterFor(g).evade(input)).toBe(true);
    expect(Math.abs(input.mx)).toBeLessThan(0.01);
    expect(Math.abs(input.my)).toBeCloseTo(1, 5);
    expect(input.run).toBe(true);
  });

  it('traverse une salve d’éclats en éventail sans être touché', () => {
    for (const tactics of [false, true]) {
      const g = arena('blizzard');
      const p = g.s.p;
      // Salve du docteur : cinq éclats partis du même point, écartés de 0,22 rad, celui du milieu sur Élise.
      const ox = p.x + 4.5;
      for (let i = 0; i < 5; i++) {
        const a = Math.PI + (i - 2) * 0.22;
        const [cx, cy] = [Math.cos(a), Math.sin(a)];
        g.s.projectiles.push({ kind: 'shard', x: ox + cx, y: p.y + cy, vx: cx * 5.5, vy: cy * 5.5, ttl: 3, dmg: 13 });
      }
      survive(g, 1.2, tactics);
      if (tactics) expect(g.s.p.hp).toBe(100);
      else expect(g.s.p.hp).toBeLessThan(100);
    }
  });

  it('ne recule pas devant un ennemi qui n’attaque pas', () => {
    const g = arena('blizzard');
    addEnemy(g, 'gele', 7.3, 4.5, 'chase');
    const input: Input = { ...NO_INPUT };
    expect(fighterFor(g).evade(input)).toBe(false);
    expect(fighterFor(g).dodge(input)).toBe(false);
    expect(input.mx).toBe(0);
  });

  it('contourne l’arène du Chauffeur tant que ce n’est pas le moment du combat', () => {
    const g = makeGame('blizzard', 1);
    placeIn(g, 'chaufferie', 'z');
    for (const e of g.s.enemies.chaufferie ?? []) e.mode = 'dead';
    // Depuis le tableau électrique (en haut à droite) jusqu'au poêle (en haut à gauche).
    g.s.p.x = 38.5;
    g.s.p.y = 6.5;
    const trigger = g.zone.ents.find((x) => x.def.k === 'trigger')!;
    const r = trigger.def.k === 'trigger' ? trigger.def.r : 0;
    const raw = findPath(g.s, g.zone, 38, 6, 4, 1, { adjacent: true })!;
    // Sans précaution, le plus court chemin frôle l'arène…
    expect(raw.some(([x, y]) => Math.hypot(x - trigger.x, y - trigger.y) < r + 0.8)).toBe(true);
    // …le bot, lui, l'évite et arrive au poêle sans réveiller le boss.
    const nav = new Navigator(g);
    let arrived = false;
    for (let i = 0; i < 60 * 40 && !arrived; i++) {
      const input: Input = { ...NO_INPUT };
      arrived = nav.navigate(4, 1, true, input, 1 / 60);
      g.step(1 / 60, input);
      g.drainEvents();
    }
    expect(arrived).toBe(true);
    expect(g.s.flags['arene']).toBeFalsy();
  });

  it('va dans l’arène quand la destination s’y trouve', () => {
    const g = makeGame('hiver', 1);
    placeIn(g, 'chaufferie', 'z');
    for (const e of g.s.enemies.chaufferie ?? []) e.mode = 'dead';
    const nav = new Navigator(g);
    for (let i = 0; i < 60 * 40 && !g.s.flags['arene']; i++) {
      const input: Input = { ...NO_INPUT };
      nav.navigate(27, 12, false, input, 1 / 60);
      g.step(1 / 60, input);
      g.drainEvents();
    }
    expect(g.s.flags['arene']).toBe(true);
  });
});
