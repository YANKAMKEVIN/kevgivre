import { describe, expect, it } from 'vitest';
import { WEAPONS } from '../src/data/items';
import {
  autoTarget,
  damageEnemy,
  hurtPlayer,
  killEnemy,
  melee,
  shoot,
  stepFires,
  stepProjectiles,
  throwFlare,
} from '../src/sim/combat';
import { ENEMIES, stepEnemies } from '../src/sim/enemies';
import { add, count } from '../src/sim/inventory';
import { NO_INPUT } from '../src/sim/ctx';
import { addEnemy, arena, events, stepFor } from './helpers';

describe('combat : coups portés', () => {
  it('le couteau touche devant, pas derrière, et étourdit', () => {
    const g = arena();
    const front = addEnemy(g, 'gele', 7.4, 4.5, 'chase');
    const back = addEnemy(g, 'gele', 5.6, 4.5, 'chase');
    melee(g);
    expect(front.hp).toBe(front.maxHp - WEAPONS.couteau.dmg);
    expect(front.mode).toBe('stun');
    expect(back.hp).toBe(back.maxHp);
    expect(events(g)[0]).toMatchObject({ t: 'swing' });
  });

  it('le couteau n’interrompt pas la charge d’un Rampant ni un boss', () => {
    const g = arena();
    const r = addEnemy(g, 'rampant', 7.4, 4.5, 'charge');
    const b = addEnemy(g, 'chauffeur', 7.4, 4.9, 'chase');
    melee(g);
    expect(r.mode).toBe('charge');
    expect(b.mode).toBe('chase');
    expect(r.hp).toBeLessThan(r.maxHp);
  });

  it('le revolver visé touche une cible dans l’axe', () => {
    const g = arena();
    const e = addEnemy(g, 'gele', 11.5, 4.5);
    g.s.p.aimT = 1;
    shoot(g, 'revolver');
    expect(e.hp).toBeLessThan(e.maxHp);
    const evs = events(g);
    expect(evs.some((x) => x.t === 'shot')).toBe(true);
    expect(evs.some((x) => x.t === 'hit')).toBe(true);
    // Le tir réveille et attire l'ennemi.
    expect(e.mode).toBe('chase');
  });

  it('un mur arrête la balle', () => {
    const g = arena();
    // Élise au nord du bâtiment du garde, la cible à l'intérieur.
    g.s.p.x = 8.5;
    g.s.p.y = 9.5;
    g.s.p.angle = Math.PI / 2;
    g.s.p.aimT = 1;
    const e = addEnemy(g, 'gele', 8.5, 13.5);
    for (let i = 0; i < 5; i++) shoot(g, 'revolver');
    expect(e.hp).toBe(e.maxHp);
  });

  it('le fusil fait plus mal de près que de loin et repousse', () => {
    const near = arena('hiver', 4);
    const far = arena('hiver', 4);
    const a = addEnemy(near, 'veilleur', 8.0, 4.5);
    const b = addEnemy(far, 'veilleur', 12.0, 4.5);
    near.s.p.aimT = 1;
    far.s.p.aimT = 1;
    shoot(near, 'fusil');
    shoot(far, 'fusil');
    expect(a.maxHp - a.hp).toBeGreaterThan(b.maxHp - b.hp);
    expect(a.x).toBeGreaterThan(8.0);
  });

  it('les balles traversent les corps à terre ; la détonation réveille les dormants', () => {
    const g = arena();
    const d = addEnemy(g, 'gele', 9.5, 4.5, 'down');
    const z = addEnemy(g, 'gele', 15.5, 7.5, 'dormant');
    const behind = addEnemy(g, 'gele', 12.5, 4.5);
    g.s.p.aimT = 1;
    shoot(g, 'revolver');
    expect(d.hp).toBe(d.maxHp);
    expect(behind.hp).toBeLessThan(behind.maxHp);
    expect(z.mode).toBe('stun');
  });

  it('tirer depuis la boucle consomme une balle ; à vide, déclenche le rechargement', () => {
    const g = arena();
    add(g.s.inv, g.s.cap, 'revolver', 1);
    add(g.s.inv, g.s.cap, 'balles', 6);
    g.s.p.weapon = 'revolver';
    g.s.p.mag.revolver = 1;
    g.step(1 / 60, { ...NO_INPUT, fire: true });
    expect(g.s.p.mag.revolver).toBe(0);
    stepFor(g, 1);
    g.step(1 / 60, { ...NO_INPUT, fire: true });
    expect(events(g).some((x) => x.t === 'empty')).toBe(true);
    expect(g.s.p.reloadT).toBeGreaterThan(0);
    stepFor(g, WEAPONS.revolver.reload + 0.1);
    expect(g.s.p.mag.revolver).toBe(6);
    expect(count(g.s.inv, 'balles')).toBe(0);
  });
});

describe('combat : boss et cas particuliers', () => {
  it('la Mère Givre est invulnérable tant qu’un cristal tient', () => {
    const g = arena();
    const m = addEnemy(g, 'mere', 14.5, 4.5, 'chase');
    const c = addEnemy(g, 'cristal', 10.5, 7.5);
    damageEnemy(g, m, 100, false);
    expect(m.hp).toBe(m.maxHp);
    expect(events(g).some((x) => x.t === 'ricochet')).toBe(true);
    damageEnemy(g, c, 9999, false);
    damageEnemy(g, m, 100, false);
    expect(m.hp).toBe(m.maxHp - 100);
  });

  it('le feu fait plus mal aux Gelés, moins au Chauffeur', () => {
    const g = arena();
    const a = addEnemy(g, 'gele', 14.5, 4.5);
    const b = addEnemy(g, 'chauffeur', 14.5, 8.5);
    damageEnemy(g, a, 10, true);
    damageEnemy(g, b, 10, true);
    expect(a.maxHp - a.hp).toBe(10 * ENEMIES.gele.fireMult);
    expect(b.maxHp - b.hp).toBeCloseTo(10 * ENEMIES.chauffeur.fireMult);
  });

  it('le Chauffeur étourdi prend 50 % de dégâts en plus', () => {
    const g = arena();
    const b = addEnemy(g, 'chauffeur', 14.5, 8.5, 'stun');
    damageEnemy(g, b, 10, false);
    expect(b.maxHp - b.hp).toBe(15);
  });

  it('abattre le Chauffeur lève son drapeau ; une invocation ne se relève pas', () => {
    const g = arena();
    const b = addEnemy(g, 'chauffeur', 14.5, 8.5);
    killEnemy(g, b, false);
    expect(g.s.flags['chauffeur_mort']).toBe(true);
    const inv = addEnemy(g, 'gele', 12, 4.5);
    inv.id = 'invoc:1';
    killEnemy(g, inv, false);
    expect(inv.mode).toBe('dead');
  });

  it('la mort de la Mère Givre brûle ses servantes et lance la fin', () => {
    const g = arena();
    const m = addEnemy(g, 'mere', 14.5, 4.5, 'chase');
    const s = addEnemy(g, 'gele', 10.5, 7.5, 'chase');
    damageEnemy(g, m, 99999, true);
    expect(g.s.flags['mere_morte']).toBe(true);
    expect(s.mode).toBe('burning');
    expect(g.s.endT).toBeGreaterThan(0);
    stepFor(g, 4.2);
    expect(g.s.mode).toBe('ending');
  });

  it('visée automatique : l’ennemi proche passe avant le cristal, rien derrière soi', () => {
    const g = arena();
    addEnemy(g, 'cristal', 9.0, 4.5);
    const e = addEnemy(g, 'gele', 11.0, 4.5, 'chase');
    expect(autoTarget(g, 10)).toBe(e);
    g.s.p.angle = Math.PI;
    expect(autoTarget(g, 10)).toBeNull();
  });
});

describe('combat : dégâts subis, projectiles et feu', () => {
  it('invulnérabilité brève après un coup, recul et mort à 0 PV', () => {
    const g = arena();
    hurtPlayer(g, 20, 5.5, 4.5);
    expect(g.s.p.hp).toBe(80);
    expect(g.s.p.kx).toBeGreaterThan(0);
    hurtPlayer(g, 20, 5.5, 4.5);
    expect(g.s.p.hp).toBe(80);
    g.s.p.iframes = 0;
    hurtPlayer(g, 500, 5.5, 4.5);
    expect(g.s.mode).toBe('dead');
    expect(g.s.p.hp).toBe(0);
    expect(events(g).some((x) => x.t === 'death')).toBe(true);
  });

  it('un éclat de glace blesse Élise puis disparaît ; un mur l’arrête', () => {
    const g = arena();
    g.s.projectiles.push({ kind: 'shard', x: 9.5, y: 4.5, vx: -6, vy: 0, ttl: 3, dmg: 10 });
    for (let i = 0; i < 60 && g.s.projectiles.length; i++) stepProjectiles(g, 1 / 60);
    expect(g.s.p.hp).toBe(90);
    expect(g.s.projectiles).toEqual([]);
    g.s.projectiles.push({ kind: 'shard', x: 2.5, y: 4.5, vx: -6, vy: 0, ttl: 3, dmg: 10 });
    for (let i = 0; i < 60 && g.s.projectiles.length; i++) stepProjectiles(g, 1 / 60);
    expect(g.s.projectiles).toEqual([]);
  });

  it('une fusée consomme l’objet, allume un feu qui brûle un Gelé à terre', () => {
    const g = arena();
    expect(throwFlare(g)).toBe(false);
    add(g.s.inv, g.s.cap, 'fusee', 1);
    const down = addEnemy(g, 'gele', 10.5, 4.5, 'down');
    down.t = 100;
    const target = addEnemy(g, 'gele', 10.5, 4.6, 'chase');
    target.t = 100;
    expect(throwFlare(g)).toBe(true);
    expect(count(g.s.inv, 'fusee')).toBe(0);
    for (let i = 0; i < 60 && g.s.fires.length === 0; i++) stepProjectiles(g, 1 / 60);
    expect(g.s.fires.length).toBe(1);
    stepFires(g, 1 / 60);
    expect(down.mode).toBe('burning');
    for (let i = 0; i < 60 * 5; i++) stepFires(g, 1 / 60);
    expect(target.hp).toBeLessThan(target.maxHp);
    expect(g.s.fires).toEqual([]);
  });

  it('se tenir près d’un feu réchauffe', () => {
    const g = arena();
    g.s.p.cold = 50;
    g.s.fires.push({ x: 7.5, y: 4.5, r: 1.5, t: 3 });
    for (let i = 0; i < 60; i++) stepFires(g, 1 / 60);
    expect(g.s.p.cold).toBeLessThan(40);
  });

  it('un corps qui brûle finit par disparaître', () => {
    const g = arena();
    const e = addEnemy(g, 'gele', 12, 4.5, 'burning');
    e.t = 1.6;
    for (let i = 0; i < 120; i++) stepEnemies(g, 1 / 60);
    expect(e.mode).toBe('dead');
  });
});

describe('combat : compteur d’ennemis vaincus', () => {
  it('un Gelé abattu, relevé puis abattu de nouveau ne compte qu’une fois', () => {
    const g = arena();
    const e = addEnemy(g, 'gele', 7.4, 4.5, 'chase');
    damageEnemy(g, e, 999, false);
    expect(e.mode).toBe('down');
    expect(g.s.kills).toBe(1);
    // Il se relève…
    e.t = 0;
    stepEnemies(g, 1 / 60);
    expect(e.revived).toBe(true);
    // …et retombe pour de bon.
    damageEnemy(g, e, 9999, false);
    expect(e.mode).toBe('dead');
    expect(g.s.kills).toBe(1);
  });

  it('brûler un corps à terre ne recompte pas l’ennemi', () => {
    const g = arena();
    const e = addEnemy(g, 'gele', 7.4, 4.5, 'chase');
    damageEnemy(g, e, 999, false);
    g.s.fires.push({ x: e.x, y: e.y, r: 1.5, t: 1 });
    stepFires(g, 1 / 60);
    expect(e.mode).toBe('burning');
    expect(g.s.kills).toBe(1);
  });

  it('chaque ennemi différent compte une fois', () => {
    const g = arena();
    const a = addEnemy(g, 'gele', 7.4, 4.5, 'chase');
    const b = addEnemy(g, 'rampant', 9.4, 4.5, 'chase');
    damageEnemy(g, a, 999, true);
    damageEnemy(g, b, 999, false);
    killEnemy(g, addEnemy(g, 'veilleur', 11.4, 4.5, 'chase'), false);
    expect(g.s.kills).toBe(3);
  });
});
