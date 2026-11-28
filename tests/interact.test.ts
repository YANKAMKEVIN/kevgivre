import { describe, expect, it } from 'vitest';
import { ITEMS } from '../src/data/items';
import { ZONE_IDS, type ZoneId } from '../src/world/types';
import type { Ent } from '../src/world/zone';
import { findInteraction, keyStillNeeded, runInteraction } from '../src/sim/interact';
import { add, count, MAX_CAPACITY } from '../src/sim/inventory';
import { scaledSupply } from '../src/sim/difficulty';
import { getZone, lockOpen } from '../src/sim/world';
import type { Game } from '../src/sim/game';
import { addEnemy, arena, events, makeGame, placeIn, stepFor } from './helpers';

const ent = (zone: ZoneId, ch: string): Ent => {
  const e = getZone(zone).anchor(ch);
  if (!e) throw new Error(`${zone}:${ch} introuvable`);
  return e;
};
const act = (g: Game, e: Ent): ReturnType<typeof runInteraction> =>
  runInteraction(g, { label: '', ent: e, x: e.x + 0.5, y: e.y + 0.5 });

/** Première entité du jeu qui satisfait le prédicat. */
function findEnt(pred: (e: Ent) => boolean): { zone: ZoneId; e: Ent } {
  for (const zone of ZONE_IDS) for (const e of getZone(zone).ents) if (pred(e)) return { zone, e };
  throw new Error('aucune entité');
}

describe('interactions : ramassage', () => {
  it('les munitions ramassées suivent la difficulté', () => {
    for (const d of ['veilleuse', 'hiver', 'blizzard'] as const) {
      const g = makeGame(d);
      act(g, ent('cour', 'e'));
      expect(count(g.s.inv, 'cartouches')).toBe(scaledSupply(4, d));
      expect(g.s.taken['cour:e']).toBe(true);
      expect(g.s.flags['has:cartouches']).toBe(true);
    }
    expect(scaledSupply(4, 'veilleuse')).toBeGreaterThan(scaledSupply(4, 'blizzard'));
    expect(scaledSupply(1, 'blizzard')).toBe(1);
  });

  it('les clés et objets uniques ne sont pas multipliés', () => {
    const g = makeGame('veilleuse');
    act(g, ent('cour', 'k'));
    expect(count(g.s.inv, 'cle_pavillon')).toBe(1);
  });

  it('sac plein : l’objet reste par terre avec un message', () => {
    const g = makeGame();
    while (g.s.inv.length < g.s.cap) g.s.inv.push({ id: 'fusible', n: 1 });
    act(g, ent('cour', 'h'));
    expect(count(g.s.inv, 'huile')).toBe(0);
    expect(g.s.taken['cour:h']).toBeUndefined();
    expect(events(g).some((x) => x.t === 'msg' && x.text.startsWith('Pas assez de place'))).toBe(true);
  });

  it('la première arme ramassée passe en main', () => {
    const g = makeGame();
    act(g, ent('cour', 'f'));
    expect(g.s.p.weapon).toBe('fusil');
  });

  it('une sacoche agrandit le sac de deux places, sans dépasser le maximum', () => {
    const { zone, e } = findEnt((x) => x.def.k === 'item' && x.def.item === 'sacoche');
    const g = makeGame();
    const cap = g.s.cap;
    act(g, e);
    expect(g.s.cap).toBe(cap + 2);
    expect(g.s.taken[e.key]).toBe(true);
    g.s.cap = MAX_CAPACITY - 1;
    delete g.s.taken[e.key];
    act(g, e);
    expect(g.s.cap).toBe(MAX_CAPACITY);
    expect(zone).toBeTruthy();
  });

  it('documents et photographies ne sont comptés qu’une fois', () => {
    const g = makeGame();
    expect(act(g, ent('cour', 'n'))).toEqual({ kind: 'ui' });
    act(g, ent('cour', 'n'));
    expect(g.s.docs.filter((d) => d === 'note_voiture').length).toBe(1);
    act(g, ent('cour', 'p'));
    act(g, ent('cour', 'p'));
    expect(g.s.photos).toEqual([1]);
    expect(g.s.taken['cour:p']).toBe(true);
  });
});

describe('interactions : portes, serrures et mécanismes', () => {
  it('porte à clé : refus sans clé, ouverture avec, clé abandonnée si elle ne sert plus', () => {
    const g = makeGame();
    const door = ent('cour', 'z');
    expect(act(g, door)).toEqual({ kind: 'none' });
    expect(events(g).some((x) => x.t === 'locked')).toBe(true);
    add(g.s.inv, g.s.cap, 'cle_pavillon', 1);
    expect(act(g, door)).toEqual({ kind: 'exit', ent: door });
    expect(lockOpen(g.s, door, door.def.k === 'exit' ? door.def.lock : undefined)).toBe(true);
    expect(keyStillNeeded(g, 'cle_pavillon')).toBe(false);
    expect(count(g.s.inv, 'cle_pavillon')).toBe(0);
    // Une fois ouverte, la porte reste ouverte sans clé.
    expect(act(g, door)).toEqual({ kind: 'exit', ent: door });
  });

  it('porte à code : l’interaction ouvre le clavier', () => {
    const g = makeGame();
    act(g, ent('village', 'm'));
    expect(events(g)).toContainEqual({ t: 'code', key: 'village:m' });
  });

  it('passage conditionné par un mécanisme : message, puis ouverture quand le drapeau est levé', () => {
    const g = makeGame();
    const x = ent('village', 'x');
    expect(act(g, x)).toEqual({ kind: 'none' });
    expect(events(g)).toContainEqual({ t: 'msg', text: 'Un mur de glace bleue barre la route de la centrale.' });
    g.s.flags['glace_brisee'] = true;
    expect(act(g, x).kind).toBe('exit');
  });

  it('logement : il manque l’objet, puis il est posé et lève le drapeau', () => {
    const g = makeGame();
    const w = ent('village', 'w');
    act(g, w);
    expect(g.s.flags['glace_brisee']).toBeUndefined();
    add(g.s.inv, g.s.cap, 'dynamite', 1);
    act(g, w);
    expect(g.s.flags['glace_brisee']).toBe(true);
    expect(count(g.s.inv, 'dynamite')).toBe(0);
    expect(events(g).some((x) => x.t === 'socket')).toBe(true);
  });

  it('logement à plusieurs pièces : le message indique combien il en manque', () => {
    const { e } = findEnt((x) => x.def.k === 'socket' && (x.def.n ?? 1) > 1);
    if (e.def.k !== 'socket') throw new Error();
    const g = makeGame();
    add(g.s.inv, 12, e.def.item, 1);
    act(g, e);
    const msg = events(g).find((x) => x.t === 'msg');
    expect(msg && msg.t === 'msg' && msg.text).toContain(`(1/${e.def.n}`);
    add(g.s.inv, 12, e.def.item, (e.def.n ?? 1) - 1);
    act(g, e);
    expect(g.s.flags[e.def.flag]).toBe(true);
  });

  it('poêle : réchauffe, ravive la lanterne et ouvre le menu', () => {
    const g = makeGame();
    const { e } = findEnt((x) => x.def.k === 'stove');
    g.s.p.cold = 80;
    g.s.p.oil = 10;
    expect(act(g, e)).toEqual({ kind: 'ui' });
    expect(g.s.p.cold).toBe(0);
    expect(g.s.p.oil).toBe(50);
    g.s.p.oil = 80;
    act(g, e);
    expect(g.s.p.oil).toBe(80);
  });

  it('sauvegarder sans allumette est impossible en Hiver et en Blizzard', () => {
    for (const d of ['hiver', 'blizzard'] as const) {
      const g = makeGame(d);
      g.s.inv = g.s.inv.filter((x) => x.id !== 'allumettes');
      expect(g.payForSave()).toBe(false);
      expect(g.s.saves).toBe(0);
    }
  });
});

describe('interactions : corps et ciblage', () => {
  it('brûler un corps coûte une allumette et l’empêche de se relever', () => {
    const g = arena();
    const body = addEnemy(g, 'gele', 7.3, 4.5, 'down');
    body.t = 100;
    const it = findInteraction(g);
    expect(it?.body).toBe(body);
    const before = count(g.s.inv, 'allumettes');
    runInteraction(g, it!);
    expect(count(g.s.inv, 'allumettes')).toBe(before - 1);
    expect(body.mode).toBe('burning');
  });

  it('sans allumette, le corps reste là', () => {
    const g = arena();
    g.s.inv = g.s.inv.filter((x) => x.id !== 'allumettes');
    const body = addEnemy(g, 'gele', 7.3, 4.5, 'down');
    runInteraction(g, { label: '', body, x: body.x, y: body.y });
    expect(body.mode).toBe('down');
  });

  it('l’interaction choisie est la plus proche dans le regard, à portée seulement', () => {
    const g = makeGame();
    const h = ent('cour', 'h');
    g.s.p.x = h.x + 0.5;
    g.s.p.y = h.y + 1.5;
    g.s.p.angle = -Math.PI / 2;
    expect(findInteraction(g)?.ent).toBe(h);
    expect(findInteraction(g)?.label).toBe(`Ramasser : ${ITEMS.huile.name}`);
    g.s.p.y = h.y + 3.5;
    expect(findInteraction(g)).toBeNull();
  });

  it('Game.interact sur une sortie ouverte change de zone et pose un point de reprise', () => {
    const g = makeGame();
    g.s.flags['open:cour:z'] = true;
    const z = ent('cour', 'z');
    g.s.p.x = z.x + 0.5;
    g.s.p.y = z.y + 1.5;
    g.s.p.angle = -Math.PI / 2;
    g.drainEvents();
    g.interact();
    expect(g.s.zone).toBe('pavillon');
    expect(events(g)).toContainEqual({ t: 'zone', id: 'pavillon' });
    expect(g.checkpoint.zone).toBe('pavillon');
  });
});

describe('événements scénarisés', () => {
  it('un déclencheur lève son drapeau et affiche son message une seule fois', () => {
    const g = makeGame();
    placeIn(g, 'soins', 'z');
    const t = ent('soins', 't');
    if (t.def.k !== 'trigger') throw new Error();
    expect(g.s.enemies.soins?.some((e) => e.id === 'soins:2')).toBe(false);
    g.s.p.x = t.x + 0.5;
    g.s.p.y = t.y + 0.5;
    stepFor(g, 0.2);
    expect(g.s.flags['bloc_alerte']).toBe(true);
    const msgs = events(g).filter((x) => x.t === 'msg' && x.text === (t.def.k === 'trigger' ? t.def.msg : ''));
    expect(msgs.length).toBe(1);
    // Les Rampants conditionnés par l'alerte apparaissent.
    expect(g.s.enemies.soins?.some((e) => e.id === 'soins:2')).toBe(true);
    stepFor(g, 0.5);
    expect(events(g).filter((x) => x.t === 'msg' && x.text === (t.def.k === 'trigger' ? t.def.msg : '')).length).toBe(0);
  });

  it('chaque déclencheur du jeu a un rayon positif et un drapeau unique', () => {
    const flags = new Set<string>();
    for (const zone of ZONE_IDS)
      for (const e of getZone(zone).ents) {
        if (e.def.k !== 'trigger') continue;
        expect(e.def.r).toBeGreaterThan(0);
        expect(flags.has(e.def.flag)).toBe(false);
        flags.add(e.def.flag);
      }
    expect(flags.size).toBeGreaterThan(0);
  });

  it('l’apparition d’un boss est annoncée', () => {
    const { zone, e } = findEnt((x) => x.def.k === 'enemy' && x.def.e === 'chauffeur');
    const g = makeGame();
    g.drainEvents();
    if (e.def.needs) g.s.flags[e.def.needs] = true;
    placeIn(g, 'cour', 's');
    g.changeZone(zone, getZone(zone).ents.find((x) => x.def.k === 'exit')?.ch ?? 'z');
    expect(g.drainEvents().some((x) => x.t === 'boss')).toBe(true);
  });
});
