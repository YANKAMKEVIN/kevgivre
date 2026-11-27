import { angleDiff, dist } from '../core/math';
import { DOCS } from '../data/documents';
import { ITEMS, type ItemId } from '../data/items';
import { ZONE_DEFS } from '../data/zones';
import { ZONE_IDS, type Lock } from '../world/types';
import type { Ent } from '../world/zone';
import type { Ctx } from './ctx';
import { scaledSupply } from './difficulty';
import { add, count, has, MAX_CAPACITY, remove, room } from './inventory';
import type { EnemyState } from './types';
import { entActive, getZone, hasFlag, lockOpen } from './world';

export const ORGAN_SOLUTION: readonly string[] = ['do', 'mi', 'sol', 'la', 'sol', 'mi'];
export const ORGAN_NOTES: readonly string[] = ['do', 're', 'mi', 'fa', 'sol', 'la', 'si'];

export interface Interaction {
  label: string;
  /** Entité visée (absente pour un corps à brûler). */
  ent?: Ent;
  body?: EnemyState;
  x: number;
  y: number;
}

const REACH = 1.3;

/** Libellé court affiché au-dessus de l'action disponible. */
function labelFor(ctx: Ctx, e: Ent): string | null {
  const d = e.def;
  switch (d.k) {
    case 'item':
      return `Ramasser : ${ITEMS[d.item].name}`;
    case 'doc':
      return `Lire : ${DOCS[d.doc].title}`;
    case 'photo':
      return 'Ramasser une photographie';
    case 'door':
      return lockOpen(ctx.s, e, d.lock) ? null : 'Porte verrouillée';
    case 'exit':
      return d.label;
    case 'stove':
      return 'Poêle : se réchauffer, sauvegarder, malle';
    case 'brazier':
      return 'Brasero';
    case 'socket':
      return hasFlag(ctx.s, d.flag) ? null : d.label;
    case 'organ':
      return hasFlag(ctx.s, 'orgue') ? null : 'Grand orgue';
    default:
      return null;
  }
}

/** Interaction la plus pertinente à portée, ou null. */
export function findInteraction(ctx: Ctx): Interaction | null {
  const p = ctx.s.p;
  let best: Interaction | null = null;
  let bestScore = Infinity;
  const consider = (it: Interaction): void => {
    const d = dist(p.x, p.y, it.x, it.y);
    if (d > REACH) return;
    const facing = Math.abs(angleDiff(p.angle, Math.atan2(it.y - p.y, it.x - p.x)));
    const score = d + facing * 0.8;
    if (score < bestScore) {
      bestScore = score;
      best = it;
    }
  };
  for (const e of ctx.zone.ents) {
    if (!entActive(ctx.s, e)) continue;
    const label = labelFor(ctx, e);
    if (label) consider({ label, ent: e, x: e.x + 0.5, y: e.y + 0.5 });
  }
  for (const en of ctx.s.enemies[ctx.s.zone] ?? []) {
    if (en.mode === 'down') consider({ label: 'Brûler le corps (1 allumette)', body: en, x: en.x, y: en.y });
  }
  return best;
}

/** Une clé sert-elle encore quelque part ? */
export function keyStillNeeded(ctx: Ctx, item: ItemId): boolean {
  for (const zid of ZONE_IDS) {
    const z = getZone(zid);
    for (const e of z.ents) {
      const lock: Lock | undefined = e.def.k === 'door' || e.def.k === 'exit' ? e.def.lock : undefined;
      if (lock && 'key' in lock && lock.key === item && !lockOpen(ctx.s, e, lock)) return true;
      if (e.def.k === 'socket' && e.def.item === item && !hasFlag(ctx.s, e.def.flag)) return true;
    }
  }
  return false;
}

function discardIfUseless(ctx: Ctx, item: ItemId): void {
  if (keyStillNeeded(ctx, item) || !has(ctx.s.inv, item)) return;
  remove(ctx.s.inv, item, 99);
  ctx.emit({ t: 'msg', text: `${ITEMS[item].name} ne sert plus à rien : vous la laissez sur place.` });
}

/** Tente d'ouvrir un verrou ; renvoie true s'il est (désormais) ouvert. */
function tryLock(ctx: Ctx, e: Ent, lock: Lock | undefined): boolean {
  if (lockOpen(ctx.s, e, lock) || !lock) return true;
  if ('key' in lock) {
    if (has(ctx.s.inv, lock.key)) {
      ctx.s.flags[`open:${e.key}`] = true;
      ctx.emit({ t: 'unlock' });
      ctx.emit({ t: 'msg', text: `Vous utilisez : ${ITEMS[lock.key].name}.` });
      discardIfUseless(ctx, lock.key);
      return true;
    }
    ctx.emit({ t: 'locked' });
    ctx.emit({
      t: 'msg',
      text: lock.key === 'manivelle' ? 'Un rideau de fer. Il faudrait une manivelle.' : 'C’est fermé à clé.',
    });
    return false;
  }
  if ('code' in lock) {
    ctx.emit({ t: 'code', key: e.key });
    return false;
  }
  ctx.emit({ t: 'locked' });
  ctx.emit({ t: 'msg', text: lock.msg });
  return false;
}

export type InteractResult = { kind: 'none' } | { kind: 'exit'; ent: Ent } | { kind: 'ui' };

/** Exécute l'interaction. Une sortie ouverte est renvoyée à l'appelant pour le changement de zone. */
export function runInteraction(ctx: Ctx, it: Interaction): InteractResult {
  const s = ctx.s;
  if (it.body) {
    if (count(s.inv, 'allumettes') <= 0) {
      ctx.emit({ t: 'msg', text: 'Il vous faudrait une allumette pour le brûler.' });
      return { kind: 'none' };
    }
    remove(s.inv, 'allumettes', 1);
    it.body.mode = 'burning';
    it.body.t = 1.6;
    ctx.emit({ t: 'burn', x: it.body.x, y: it.body.y });
    ctx.emit({ t: 'msg', text: 'Le corps s’embrase et fond en sifflant. Celui-là ne se relèvera plus.' });
    return { kind: 'none' };
  }
  const e = it.ent;
  if (!e) return { kind: 'none' };
  const d = e.def;
  switch (d.k) {
    case 'item':
      pickUp(ctx, e, d.item, d.n ?? 1);
      return { kind: 'none' };
    case 'doc':
      if (!s.docs.includes(d.doc)) s.docs.push(d.doc);
      ctx.emit({ t: 'doc', id: d.doc });
      return { kind: 'ui' };
    case 'photo':
      s.taken[e.key] = true;
      if (!s.photos.includes(d.id)) s.photos.push(d.id);
      ctx.emit({ t: 'photo', id: d.id });
      ctx.emit({ t: 'msg', text: `Photographie ${d.id}/12 : un souvenir d’avant le givre.` });
      return { kind: 'none' };
    case 'door':
      tryLock(ctx, e, d.lock);
      return { kind: 'none' };
    case 'exit':
      if (tryLock(ctx, e, d.lock)) return { kind: 'exit', ent: e };
      return { kind: 'none' };
    case 'stove':
      s.p.cold = 0;
      if (s.p.oil < 50) {
        s.p.oil = 50;
        ctx.emit({ t: 'msg', text: 'Vous ravivez la mèche de la lanterne aux braises du poêle.' });
      }
      ctx.emit({ t: 'stove' });
      return { kind: 'ui' };
    case 'brazier':
      s.p.cold = 0;
      ctx.emit({ t: 'msg', text: 'La chaleur du brasero vous rend vos doigts.' });
      return { kind: 'none' };
    case 'socket': {
      const n = d.n ?? 1;
      if (count(s.inv, d.item) >= n) {
        remove(s.inv, d.item, n);
        s.flags[d.flag] = true;
        ctx.emit({ t: 'socket', flag: d.flag });
        ctx.emit({ t: 'msg', text: d.done });
      } else {
        const have = count(s.inv, d.item);
        const hint = n > 1 ? ` (${have}/${n} ${ITEMS[d.item].name.toLowerCase()})` : '';
        ctx.emit({ t: 'locked' });
        ctx.emit({ t: 'msg', text: `${d.label} : il manque quelque chose${hint}.` });
      }
      return { kind: 'none' };
    }
    case 'organ':
      ctx.emit({ t: 'organ' });
      return { kind: 'ui' };
    default:
      return { kind: 'none' };
  }
}

function pickUp(ctx: Ctx, e: Ent, item: ItemId, base: number): void {
  const s = ctx.s;
  const def = ITEMS[item];
  if (item === 'sacoche') {
    s.taken[e.key] = true;
    s.cap = Math.min(MAX_CAPACITY, s.cap + 2);
    ctx.emit({ t: 'pickup', item, n: 1 });
    ctx.emit({ t: 'msg', text: 'Une sacoche de cuir : deux places de plus dans votre inventaire.' });
    return;
  }
  const n = def.cat === 'munition' || def.cat === 'soin' || def.cat === 'ressource' ? scaledSupply(base, s.difficulty) : base;
  if (room(s.inv, s.cap, item) < n) {
    ctx.emit({ t: 'msg', text: `Pas assez de place pour : ${def.name}. Rangez quelque chose dans une malle.` });
    return;
  }
  add(s.inv, s.cap, item, n);
  s.taken[e.key] = true;
  s.flags[`has:${item}`] = true;
  ctx.emit({ t: 'pickup', item, n });
  ctx.emit({ t: 'msg', text: n > 1 ? `Ramassé : ${def.name} ×${n}.` : `Ramassé : ${def.name}.` });
  if (def.cat === 'arme' && s.p.weapon === 'couteau') {
    s.p.weapon = item as typeof s.p.weapon;
    ctx.emit({ t: 'msg', text: `${def.name} en main.` });
  }
}

/** Code saisi sur un clavier à chiffres. */
export function submitCode(ctx: Ctx, key: string, code: string): boolean {
  const e = ctx.zone.ents.find((x) => x.key === key);
  if (!e || (e.def.k !== 'door' && e.def.k !== 'exit')) return false;
  const lock = e.def.lock;
  if (!lock || !('code' in lock)) return false;
  if (code !== lock.code) {
    ctx.emit({ t: 'locked' });
    ctx.emit({ t: 'msg', text: 'Le mécanisme refuse la combinaison.' });
    return false;
  }
  ctx.s.flags[`open:${e.key}`] = true;
  ctx.emit({ t: 'unlock' });
  ctx.emit({ t: 'msg', text: 'Un déclic. La serrure cède.' });
  return true;
}

export function playOrgan(ctx: Ctx, notes: readonly string[]): boolean {
  const ok = notes.length === ORGAN_SOLUTION.length && notes.every((n, i) => n === ORGAN_SOLUTION[i]);
  if (!ok) {
    ctx.emit({ t: 'msg', text: 'Les tuyaux gémissent, faux. Rien ne bouge.' });
    return false;
  }
  ctx.s.flags['orgue'] = true;
  ctx.emit({ t: 'socket', flag: 'orgue' });
  ctx.emit({ t: 'msg', text: 'L’hymne résonne. Derrière l’autel, une dalle glisse dans un grondement.' });
  return true;
}

/** Tous les drapeaux levés par le jeu (sert aux tests de cohérence). */
export function allSettableFlags(): Set<string> {
  const out = new Set<string>(['orgue', 'chauffeur_mort', 'mere_morte']);
  for (const zid of ZONE_IDS) {
    for (const [, d] of Object.entries(ZONE_DEFS[zid].legend)) {
      if (d.k === 'socket' || d.k === 'trigger') out.add(d.flag);
      if (d.k === 'item') out.add(`has:${d.item}`);
    }
  }
  return out;
}
