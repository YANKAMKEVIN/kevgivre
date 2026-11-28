import { angleDiff, clamp, dist } from '../core/math';
import type { EnemyType } from '../world/types';
import type { Ent } from '../world/zone';
import { hurtPlayer } from './combat';
import type { Ctx } from './ctx';
import { stepBoss } from './boss';
import { findPath } from './pathfinding';
import { moveCircle } from './physics';
import type { EnemyState } from './types';
import { lineOfSight } from './world';

export interface EnemyDef {
  name: string;
  hp: number;
  r: number;
  speed: number;
  /** Portée de vue (0 = aveugle). */
  sight: number;
  dmg: number;
  range: number;
  windup: number;
  cooldown: number;
  /** Multiplicateur des dégâts du feu. */
  fireMult: number;
  boss: boolean;
}

export const ENEMIES: Record<EnemyType, EnemyDef> = {
  gele: {
    name: 'Gelé',
    hp: 70,
    r: 0.36,
    speed: 1.2,
    sight: 7,
    dmg: 18,
    range: 0.95,
    windup: 0.55,
    cooldown: 1.3,
    fireMult: 1.5,
    boss: false,
  },
  rampant: {
    name: 'Rampant',
    hp: 40,
    r: 0.33,
    speed: 2.9,
    sight: 8,
    dmg: 12,
    range: 2.4,
    windup: 0.38,
    cooldown: 1.3,
    fireMult: 1.5,
    boss: false,
  },
  veilleur: {
    name: 'Veilleur',
    hp: 150,
    r: 0.45,
    speed: 2.0,
    sight: 0,
    dmg: 30,
    range: 1.1,
    windup: 0.85,
    cooldown: 1.6,
    fireMult: 1.5,
    boss: false,
  },
  chauffeur: {
    name: 'Le Chauffeur',
    hp: 1000,
    r: 0.8,
    speed: 1.55,
    sight: 30,
    dmg: 28,
    range: 1.7,
    windup: 0.7,
    cooldown: 1.2,
    fireMult: 0.6,
    boss: true,
  },
  mere: {
    name: 'La Mère Givre',
    hp: 1100,
    r: 1.3,
    speed: 0,
    sight: 30,
    dmg: 14,
    range: 0,
    windup: 0,
    cooldown: 0,
    fireMult: 2,
    boss: true,
  },
  cristal: {
    name: 'Cristal',
    hp: 160,
    r: 0.55,
    speed: 0,
    sight: 0,
    dmg: 0,
    range: 0,
    windup: 0,
    cooldown: 0,
    fireMult: 2.5,
    boss: false,
  },
  loup: {
    name: 'Loup de givre',
    hp: 55,
    r: 0.34,
    speed: 3.3,
    sight: 9,
    dmg: 14,
    range: 2.6,
    windup: 0.42,
    cooldown: 1.5,
    fireMult: 1.6,
    boss: false,
  },
  docteur: {
    name: 'Le docteur Vautrin',
    hp: 1300,
    r: 0.7,
    speed: 1.5,
    sight: 30,
    dmg: 26,
    range: 1.5,
    windup: 0.6,
    cooldown: 1.2,
    fireMult: 0.8,
    boss: true,
  },
};

export function spawnEnemy(ctx: Ctx, id: string, type: EnemyType, x: number, y: number, dormant = false): EnemyState {
  const def = ENEMIES[type];
  const hp = Math.round(def.hp * ctx.diff.enemyHp);
  return {
    id,
    type,
    x,
    y,
    hp,
    maxHp: hp,
    mode: dormant ? 'dormant' : 'idle',
    t: 0,
    angle: ctx.rng.range(-Math.PI, Math.PI),
    tx: x,
    ty: y,
    revived: false,
    vx: 0,
    vy: 0,
    attackCd: 1,
    aux: 2.5,
    aux2: 8,
    hurtT: 0,
  };
}

/** Fait apparaître les ennemis de la zone dont les conditions viennent d'être remplies. */
export function syncSpawns(ctx: Ctx, active: (e: Ent) => boolean): void {
  const list = (ctx.s.enemies[ctx.s.zone] ??= []);
  for (const ent of ctx.zone.ents) {
    if (ent.def.k !== 'enemy' || !active(ent)) continue;
    if (list.some((e) => e.id === ent.key)) continue;
    list.push(spawnEnemy(ctx, ent.key, ent.def.e, ent.x + 0.5, ent.y + 0.5, ent.def.dormant ?? false));
    if (ENEMIES[ent.def.e].boss) ctx.emit({ t: 'boss', name: ENEMIES[ent.def.e].name });
  }
}

export const isAlive = (e: EnemyState): boolean => e.mode !== 'dead' && e.mode !== 'down' && e.mode !== 'burning';

const paths = new Map<string, { path: Array<[number, number]>; t: number }>();

/** Avance vers une cible, en ligne droite si possible, sinon par A*. */
export function moveTowards(ctx: Ctx, e: EnemyState, tx: number, ty: number, speed: number, dt: number): boolean {
  const d = dist(e.x, e.y, tx, ty);
  if (d < 0.05) return true;
  let gx = tx;
  let gy = ty;
  if (!lineOfSight(ctx.s, ctx.zone, e.x, e.y, tx, ty) || d > 9) {
    let cached = paths.get(e.id);
    if (!cached || cached.t <= 0) {
      const p = findPath(ctx.s, ctx.zone, Math.floor(e.x), Math.floor(e.y), Math.floor(tx), Math.floor(ty), { maxNodes: 2500 });
      cached = { path: p ?? [], t: 0.6 + ctx.rng.next() * 0.3 };
      paths.set(e.id, cached);
    }
    cached.t -= dt;
    while (cached.path.length && dist(e.x, e.y, cached.path[0]![0] + 0.5, cached.path[0]![1] + 0.5) < 0.35) cached.path.shift();
    const next = cached.path[0];
    if (!next) return false;
    gx = next[0] + 0.5;
    gy = next[1] + 0.5;
  }
  const a = Math.atan2(gy - e.y, gx - e.x);
  e.angle = a;
  const step = Math.min(speed * dt, dist(e.x, e.y, gx, gy));
  const r = ENEMIES[e.type].r;
  const m = moveCircle(ctx.s, ctx.zone, e.x, e.y, Math.cos(a) * step, Math.sin(a) * step, Math.min(r, 0.42));
  e.x = m.x;
  e.y = m.y;
  return false;
}

/** Le joueur est-il visible pour cet ennemi ? */
function seesPlayer(ctx: Ctx, e: EnemyState): boolean {
  const def = ENEMIES[e.type];
  if (def.sight <= 0) return false;
  const p = ctx.s.p;
  const lit = p.oil > 0 ? 1 : 0.55;
  const d = dist(e.x, e.y, p.x, p.y);
  if (d > def.sight * lit) return false;
  return lineOfSight(ctx.s, ctx.zone, e.x, e.y, p.x, p.y);
}

/** Réaction à un bruit (appelée par la simulation). */
export function hearNoise(e: EnemyState, x: number, y: number, r: number): void {
  if (!isAlive(e) || e.type === 'cristal' || e.type === 'mere' || e.type === 'docteur') return;
  const d = Math.hypot(e.x - x, e.y - y);
  // Le Veilleur entend deux fois plus loin.
  const reach = e.type === 'veilleur' ? r * 1.6 : r;
  if (d > reach) return;
  e.tx = x;
  e.ty = y;
  if (e.mode === 'dormant') {
    e.mode = 'stun';
    e.t = 0.9;
  } else if (e.mode === 'idle' || e.mode === 'search') {
    e.mode = e.type === 'veilleur' ? 'search' : 'chase';
    e.t = 4;
  } else if (e.type === 'veilleur' && e.mode === 'chase') {
    e.t = 4;
  }
}

export function stepEnemies(ctx: Ctx, dt: number): void {
  const list = ctx.s.enemies[ctx.s.zone];
  if (!list) return;
  for (const e of list) {
    e.hurtT = Math.max(0, e.hurtT - dt);
    e.attackCd = Math.max(0, e.attackCd - dt);
    if (e.mode === 'dead') continue;
    const def = ENEMIES[e.type];
    if (def.boss || e.type === 'cristal') {
      stepBoss(ctx, e, dt);
      continue;
    }
    stepCommon(ctx, e, dt);
  }
  separate(ctx, list);
}

function stepCommon(ctx: Ctx, e: EnemyState, dt: number): void {
  const def = ENEMIES[e.type];
  const p = ctx.s.p;
  const speed = def.speed * ctx.diff.enemySpeed * (e.revived ? 1.75 : 1);
  const d = dist(e.x, e.y, p.x, p.y);
  e.t -= dt;
  switch (e.mode) {
    case 'dormant':
      if (d < 2.1) {
        e.mode = 'stun';
        e.t = 0.9;
        ctx.emit({ t: 'enemyWake', enemy: e.type, x: e.x, y: e.y });
      }
      return;
    case 'down':
      if (e.t <= 0) {
        e.revived = true;
        e.hp = Math.round(def.hp * 1.5 * ctx.diff.enemyHp);
        e.maxHp = e.hp;
        e.mode = 'chase';
        e.t = 6;
        ctx.emit({ t: 'revive', x: e.x, y: e.y });
      }
      return;
    case 'burning':
      if (e.t <= 0) e.mode = 'dead';
      return;
    case 'stun':
      if (e.t <= 0) {
        e.mode = 'chase';
        e.tx = p.x;
        e.ty = p.y;
        e.t = 5;
      }
      return;
    case 'idle':
      if (seesPlayer(ctx, e)) {
        e.mode = 'chase';
        e.t = 5;
        ctx.emit({ t: 'enemyWake', enemy: e.type, x: e.x, y: e.y });
      } else if (e.type === 'veilleur' && p.moving && d < (p.running ? 7 : 1.5)) {
        hearNoise(e, p.x, p.y, 10);
      } else {
        e.angle += Math.sin(ctx.s.time * 0.7 + e.x) * dt * 0.5;
      }
      return;
    case 'search':
    case 'chase': {
      const sees = seesPlayer(ctx, e);
      if (sees || (e.type === 'veilleur' && p.moving && d < (p.running ? 7 : 1.5))) {
        e.tx = p.x;
        e.ty = p.y;
        e.t = e.type === 'veilleur' ? 3 : 5;
        e.mode = 'chase';
      }
      if (e.mode === 'chase' && d < def.range && e.attackCd <= 0 && lineOfSight(ctx.s, ctx.zone, e.x, e.y, p.x, p.y)) {
        e.mode = 'windup';
        e.t = def.windup * (e.revived ? 0.75 : 1);
        e.angle = Math.atan2(p.y - e.y, p.x - e.x);
        e.vx = Math.cos(e.angle);
        e.vy = Math.sin(e.angle);
        ctx.emit({ t: 'enemyAttack', enemy: e.type });
        return;
      }
      const arrived = moveTowards(ctx, e, e.tx, e.ty, e.mode === 'search' ? speed * 0.7 : speed, dt);
      if ((arrived || e.t <= 0) && !sees) {
        e.mode = e.mode === 'chase' ? 'search' : 'idle';
        e.t = 4;
      }
      return;
    }
    case 'windup':
      if (e.t > 0) return;
      if (e.type === 'rampant' || e.type === 'loup') {
        e.mode = 'charge';
        e.t = 0.32;
        return;
      }
      if (d < def.range + 0.35 && Math.abs(angleDiff(e.angle, Math.atan2(p.y - e.y, p.x - e.x))) < 1.2) {
        hurtPlayer(ctx, def.dmg * (e.revived ? 1.2 : 1), e.x, e.y);
      }
      e.mode = 'stun';
      e.t = 0.45;
      e.attackCd = def.cooldown;
      return;
    case 'charge': {
      const m = moveCircle(ctx.s, ctx.zone, e.x, e.y, e.vx * 7.5 * dt, e.vy * 7.5 * dt, def.r);
      e.x = m.x;
      e.y = m.y;
      if (dist(e.x, e.y, p.x, p.y) < def.r + 0.35) {
        hurtPlayer(ctx, def.dmg, e.x, e.y);
        e.t = 0;
      }
      if (e.t <= 0 || m.hitWall) {
        e.mode = 'stun';
        e.t = 0.6;
        e.attackCd = def.cooldown;
      }
      return;
    }
    default:
      return;
  }
}

/**
 * Écarte les ennemis qui se chevauchent. Les immobiles (Mère Givre, cristaux) ne bougent
 * pas mais repoussent les autres de toute la distance, quel que soit l'ordre de la liste.
 */
function separate(ctx: Ctx, list: EnemyState[]): void {
  for (let i = 0; i < list.length; i++) {
    const a = list[i] as EnemyState;
    if (!isAlive(a)) continue;
    const ra = ENEMIES[a.type];
    for (let j = i + 1; j < list.length; j++) {
      const b = list[j] as EnemyState;
      if (!isAlive(b)) continue;
      const rb = ENEMIES[b.type];
      const aMoves = ra.speed > 0;
      const bMoves = rb.speed > 0;
      if (!aMoves && !bMoves) continue;
      const min = ra.r + rb.r;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d >= min || d < 1e-4) continue;
      const share = aMoves && bMoves ? 2 : 1;
      const push = clamp((min - d) / share, 0, 0.1);
      if (aMoves) {
        const ma = moveCircle(ctx.s, ctx.zone, a.x, a.y, (-dx / d) * push, (-dy / d) * push, ra.r * 0.9);
        a.x = ma.x;
        a.y = ma.y;
      }
      if (bMoves) {
        const mb = moveCircle(ctx.s, ctx.zone, b.x, b.y, (dx / d) * push, (dy / d) * push, rb.r * 0.9);
        b.x = mb.x;
        b.y = mb.y;
      }
    }
  }
}

export function resetPathCache(): void {
  paths.clear();
}
