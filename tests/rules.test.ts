import { describe, expect, it } from 'vitest';
import { ITEMS } from '../src/data/items';
import { damageEnemy, hurtPlayer } from '../src/sim/combat';
import { spawnEnemy } from '../src/sim/enemies';
import { count } from '../src/sim/inventory';
import { ORGAN_SOLUTION } from '../src/sim/interact';
import { computeRank } from '../src/sim/rank';
import { cloneState, isValidState, newGame } from '../src/sim/state';
import { getZone, hasFlag } from '../src/sim/world';
import { add } from '../src/sim/inventory';
import { makeGame, placeIn, stepFor } from './helpers';

describe('règles', () => {
  it('nouvelle partie : la cour, un couteau, une compresse, des allumettes', () => {
    const s = newGame(1, 'hiver');
    expect(s.zone).toBe('cour');
    expect(s.inv.map((x) => x.id)).toEqual(['couteau', 'compresse', 'allumettes']);
    expect(isValidState(s)).toBe(true);
    expect(isValidState({ ...s, zone: 'nulle-part' })).toBe(false);
  });

  it('la simulation est déterministe', () => {
    const a = makeGame('hiver', 9);
    const b = makeGame('hiver', 9);
    stepFor(a, 5, { mx: 0.6, my: -0.5 });
    stepFor(b, 5, { mx: 0.6, my: -0.5 });
    expect(JSON.stringify(a.s)).toBe(JSON.stringify(b.s));
  });

  it('marcher dans la neige refroidit, le poêle réchauffe', () => {
    const g = makeGame();
    stepFor(g, 20);
    expect(g.s.p.cold).toBeGreaterThan(5);
    placeIn(g, 'pavillon', 'z');
    const stove = g.zone.ents.find((e) => e.def.k === 'stove');
    expect(stove).toBeDefined();
    g.s.p.x = (stove?.x ?? 0) + 0.5;
    g.s.p.y = (stove?.y ?? 0) + 1.5;
    g.s.p.angle = -Math.PI / 2;
    g.interact();
    expect(g.s.p.cold).toBe(0);
    expect(g.drainEvents().some((e) => e.t === 'stove')).toBe(true);
  });

  it('sauvegarder au poêle coûte une allumette en Hiver, rien en Veilleuse', () => {
    const g = makeGame('hiver');
    const before = count(g.s.inv, 'allumettes');
    expect(g.payForSave()).toBe(true);
    expect(count(g.s.inv, 'allumettes')).toBe(before - 1);
    const v = makeGame('veilleuse');
    const n = count(v.s.inv, 'allumettes');
    expect(v.payForSave()).toBe(true);
    expect(count(v.s.inv, 'allumettes')).toBe(n);
  });

  it('un Gelé abattu se relève s’il n’est pas brûlé', () => {
    const g = makeGame('hiver');
    const e = spawnEnemy(g, 'test', 'gele', g.s.p.x + 6, g.s.p.y);
    g.s.enemies.cour = [e];
    damageEnemy(g, e, 999, false);
    expect(e.mode).toBe('down');
    stepFor(g, g.diff.reviveAfter + 2);
    expect(e.revived).toBe(true);
    expect(e.mode).not.toBe('down');
  });

  it('un Gelé brûlé ne revient pas', () => {
    const g = makeGame('hiver');
    const e = spawnEnemy(g, 'test', 'gele', g.s.p.x + 6, g.s.p.y);
    g.s.enemies.cour = [e];
    damageEnemy(g, e, 999, true);
    stepFor(g, 5);
    expect(e.mode).toBe('dead');
  });

  it('les dégâts subis dépendent de la difficulté', () => {
    const a = makeGame('veilleuse');
    const b = makeGame('blizzard');
    hurtPlayer(a, 20, a.s.p.x + 1, a.s.p.y);
    hurtPlayer(b, 20, b.s.p.x + 1, b.s.p.y);
    expect(100 - a.s.p.hp).toBeLessThan(100 - b.s.p.hp);
  });

  it('se soigner consomme l’objet', () => {
    const g = makeGame();
    g.s.p.hp = 50;
    g.useItem(g.s.inv.findIndex((x) => x.id === 'compresse'));
    expect(g.s.p.hp).toBe(80);
    expect(count(g.s.inv, 'compresse')).toBe(0);
  });

  it('la mort puis « réessayer » ramène à l’entrée de la zone', () => {
    const g = makeGame();
    const start = cloneState(g.s);
    stepFor(g, 2, { mx: 1 });
    hurtPlayer(g, 9999, g.s.p.x + 1, g.s.p.y);
    expect(g.s.mode).toBe('dead');
    g.retryFromCheckpoint();
    expect(g.s.p.x).toBeCloseTo(start.p.x);
    expect(g.s.deaths).toBe(1);
  });

  it('mauvais code refusé, bon code accepté', () => {
    const g = makeGame();
    placeIn(g, 'pavillon', 'z');
    const door = getZone('pavillon').ents.find((e) => e.def.k === 'door' && 'code' in e.def.lock);
    expect(door).toBeDefined();
    const key = door?.key ?? '';
    expect(g.submitCode(key, '0000')).toBe(false);
    expect(g.submitCode(key, '1932')).toBe(true);
    expect(g.s.flags[`open:${key}`]).toBe(true);
  });

  it('l’orgue n’accepte que l’hymne', () => {
    const g = makeGame();
    expect(g.playOrgan(['do', 're', 'mi', 'fa', 'sol', 'la'])).toBe(false);
    expect(g.playOrgan([...ORGAN_SOLUTION])).toBe(true);
    expect(g.s.flags['orgue']).toBe(true);
  });

  it('on ne peut pas jeter une clé', () => {
    const g = makeGame();
    g.s.inv.push({ id: 'cle_pavillon', n: 1 });
    expect(g.discard(g.s.inv.length - 1)).toBe(false);
    expect(ITEMS.cle_pavillon.cat).toBe('cle');
  });

  it('rang : rapide et sans sauvegarde vaut mieux', () => {
    const fast = newGame(1, 'hiver');
    fast.time = 50 * 60;
    const slow = newGame(1, 'hiver');
    slow.time = 4 * 3600;
    slow.saves = 12;
    expect(computeRank(fast).letter).toBe('S');
    expect(computeRank(slow).letter).toBe('C');
  });

  it('chapitre II : les clés du sanatorium disparaissent, armes et soins restent', () => {
    const g = makeGame('hiver', 2);
    add(g.s.inv, 8, 'revolver', 1);
    add(g.s.inv, 8, 'cle_crypte', 1);
    g.s.mode = 'ending';
    g.startChapter2();
    expect(g.s.chapter).toBe(2);
    expect(g.s.mode).toBe('playing');
    expect(g.s.zone).toBe('funiculaire');
    expect(g.s.p.hp).toBe(100);
    const ids = g.s.inv.map((x) => x.id);
    expect(ids).toContain('revolver');
    expect(ids).not.toContain('cle_crypte');
    expect(count(g.s.inv, 'allumettes')).toBeGreaterThanOrEqual(2);
    expect(isValidState(g.s)).toBe(true);
  });

  it('chapitre II : la bonne fin exige Lucien sauvé ET le tocsin', () => {
    for (const [lucien, tocsin, good] of [
      [true, true, true],
      [true, false, false],
      [false, true, false],
    ] as const) {
      const g = makeGame('hiver', 3);
      g.startChapter2();
      if (lucien) g.s.flags['lucien_sauve'] = true;
      if (tocsin) g.s.flags['tocsin'] = true;
      g.s.endT = 0.05;
      g.drainEvents();
      stepFor(g, 0.2);
      const end = g.drainEvents().find((e) => e.t === 'ending');
      expect(end).toEqual({ t: 'ending', good, chapter: 2 });
    }
  });

  it('le docteur Vautrin se fige après une salve, puis sa mort clôt le chapitre', () => {
    const g = makeGame('veilleuse', 4);
    g.startChapter2();
    placeIn(g, 'barrage', 'z');
    const doc = spawnEnemy(g, 'test:docteur', 'docteur', g.s.p.x + 4, g.s.p.y);
    doc.mode = 'chase';
    doc.aux = 0;
    g.s.enemies['barrage'] = [doc];
    let froze = false;
    for (let i = 0; i < 60 && !froze; i++) {
      g.step(1 / 60, {
        mx: 0,
        my: 0,
        run: false,
        aim: false,
        aimAngle: null,
        fire: false,
        interact: false,
        reload: false,
        flare: false,
      });
      if ((doc.mode as string) === 'stun' && g.s.projectiles.some((p) => p.kind === 'shard')) froze = true;
    }
    expect(froze).toBe(true);
    damageEnemy(g, doc, 99999, true);
    expect(hasFlag(g.s, 'docteur_mort')).toBe(true);
    expect(g.s.endT).toBeGreaterThan(0);
  });
});
