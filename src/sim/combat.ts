import { angleDiff, dist } from '../core/math';
import { WEAPONS, type WeaponId } from '../data/items';
import { mereShielded } from './boss';
import type { Ctx } from './ctx';
import { ENEMIES, isAlive } from './enemies';
import { count, remove } from './inventory';
import { moveCircle } from './physics';
import type { EnemyState } from './types';
import { blocked, castRay } from './world';

/** Le joueur encaisse un coup. */
export function hurtPlayer(ctx: Ctx, raw: number, fromX: number, fromY: number): void {
  const p = ctx.s.p;
  if (p.iframes > 0 || ctx.s.mode !== 'playing') return;
  const dmg = Math.round(raw * ctx.diff.dmgTaken);
  p.hp -= dmg;
  p.iframes = 0.9;
  p.aiming = false;
  p.aimT = 0;
  const a = Math.atan2(p.y - fromY, p.x - fromX);
  p.kx = Math.cos(a) * 5;
  p.ky = Math.sin(a) * 5;
  ctx.emit({ t: 'hurt', dmg });
  if (p.hp <= 0) killPlayer(ctx);
}

export function killPlayer(ctx: Ctx): void {
  ctx.s.p.hp = 0;
  ctx.s.mode = 'dead';
  ctx.s.deaths++;
  ctx.emit({ t: 'death' });
}

/** Inflige des dégâts à un ennemi. `fire` : dégâts de feu (brûle les Gelés pour de bon). */
export function damageEnemy(ctx: Ctx, e: EnemyState, raw: number, fire: boolean, crit = false): void {
  if (!isAlive(e)) return;
  const def = ENEMIES[e.type];
  if (e.type === 'mere' && mereShielded(ctx)) {
    ctx.emit({ t: 'ricochet', x: e.x, y: e.y });
    return;
  }
  let dmg = raw * (fire ? def.fireMult : 1);
  if (e.mode === 'stun' && e.type === 'chauffeur') dmg *= 1.5;
  e.hp -= dmg;
  e.hurtT = 0.15;
  ctx.emit({ t: 'hit', x: e.x, y: e.y, crit, enemy: e.type });
  if (e.mode === 'dormant') {
    e.mode = 'stun';
    e.t = 0.4;
  } else if (e.mode === 'idle' || e.mode === 'search') {
    e.mode = 'chase';
    e.t = 5;
  }
  if (e.type !== 'veilleur') {
    e.tx = ctx.s.p.x;
    e.ty = ctx.s.p.y;
  }
  if (e.hp <= 0) killEnemy(ctx, e, fire);
}

export function killEnemy(ctx: Ctx, e: EnemyState, fire: boolean): void {
  e.hp = 0;
  // Un Gelé relevé a déjà été compté lors de sa première chute : un ennemi n'est compté qu'une fois.
  if (!e.revived) ctx.s.kills++;
  if (e.type === 'gele' && !fire && !e.revived && !e.id.startsWith('invoc:')) {
    e.mode = 'down';
    e.t = ctx.diff.reviveAfter;
  } else if (fire) {
    e.mode = 'burning';
    e.t = 1.6;
    ctx.emit({ t: 'burn', x: e.x, y: e.y });
  } else {
    e.mode = 'dead';
  }
  ctx.emit({ t: 'enemyDown', enemy: e.type, x: e.x, y: e.y });
  if (e.type === 'chauffeur') {
    ctx.s.flags['chauffeur_mort'] = true;
    ctx.emit({ t: 'msg', text: 'Le Chauffeur s’effondre dans un nuage de vapeur. Quelque chose brille sur le sol.' });
  }
  if (e.type === 'cristal') ctx.emit({ t: 'msg', text: 'Le cristal vole en éclats !' });
  if (e.type === 'docteur') {
    ctx.s.flags['docteur_mort'] = true;
    ctx.s.endT = 4;
    ctx.emit({ t: 'msg', text: 'Le docteur Vautrin s’effondre sur la glace. La fleur du lac se fend dans un long craquement.' });
    for (const o of ctx.s.enemies[ctx.s.zone] ?? []) if (isAlive(o)) o.mode = 'burning';
  }
  if (e.type === 'mere') {
    ctx.s.flags['mere_morte'] = true;
    ctx.s.endT = 4;
    for (const o of ctx.s.enemies[ctx.s.zone] ?? []) if (isAlive(o)) o.mode = 'burning';
  }
}

/** Cible automatique : l'ennemi vivant visible le plus proche dans un cône devant. */
export function autoTarget(ctx: Ctx, range: number, cone = 1.6): EnemyState | null {
  const p = ctx.s.p;
  let best: EnemyState | null = null;
  let bestD = Infinity;
  for (const e of ctx.s.enemies[ctx.s.zone] ?? []) {
    if (!isAlive(e) || e.mode === 'dormant') continue;
    const d = dist(p.x, p.y, e.x, e.y);
    if (d > range) continue;
    const a = Math.atan2(e.y - p.y, e.x - p.x);
    if (Math.abs(angleDiff(p.angle, a)) > cone) continue;
    if (castRay(ctx.s, ctx.zone, p.x, p.y, a, d) < d - 0.05) continue;
    // Les ennemis menaçants (proches) passent avant les cristaux.
    const score = d + (e.type === 'cristal' ? 4 : 0);
    if (score < bestD) {
      bestD = score;
      best = e;
    }
  }
  return best;
}

/** Tir d'une arme à feu dans la direction du regard. */
export function shoot(ctx: Ctx, weapon: WeaponId): void {
  const p = ctx.s.p;
  const w = WEAPONS[weapon];
  const spread = w.spreadMax + (w.spreadMin - w.spreadMax) * p.aimT;
  ctx.emit({ t: 'shot', weapon, x: p.x, y: p.y, a: p.angle });
  ctx.noise(p.x, p.y, w.noise);
  const list = ctx.s.enemies[ctx.s.zone] ?? [];
  for (let k = 0; k < w.pellets; k++) {
    const a = p.angle + ctx.rng.range(-spread, spread);
    const wall = castRay(ctx.s, ctx.zone, p.x, p.y, a, w.range);
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    let hit: EnemyState | null = null;
    let hitT = wall;
    for (const e of list) {
      if (!isAlive(e) || e.mode === 'dormant') continue;
      const r = ENEMIES[e.type].r;
      const ox = e.x - p.x;
      const oy = e.y - p.y;
      const t = ox * dx + oy * dy;
      if (t < 0 || t > hitT) continue;
      const perp2 = ox * ox + oy * oy - t * t;
      if (perp2 > r * r) continue;
      hit = e;
      hitT = t;
    }
    if (!hit) continue;
    const crit = weapon === 'revolver' && p.aimT >= 0.98 && ctx.rng.chance(0.4);
    const falloff = weapon === 'fusil' ? Math.max(0.35, 1 - hitT / w.range) : 1;
    damageEnemy(ctx, hit, w.dmg * falloff * (crit ? 2.6 : 1), false, crit);
    if (weapon === 'fusil' && hit.type !== 'chauffeur' && hit.type !== 'mere' && hit.type !== 'cristal' && isAlive(hit)) {
      const m = moveCircle(ctx.s, ctx.zone, hit.x, hit.y, dx * 0.12, dy * 0.12, ENEMIES[hit.type].r);
      hit.x = m.x;
      hit.y = m.y;
    }
  }
}

/** Coup de couteau en arc devant le joueur. */
export function melee(ctx: Ctx): void {
  const p = ctx.s.p;
  const w = WEAPONS.couteau;
  ctx.emit({ t: 'swing', x: p.x, y: p.y, a: p.angle });
  for (const e of ctx.s.enemies[ctx.s.zone] ?? []) {
    if (!isAlive(e)) continue;
    const d = dist(p.x, p.y, e.x, e.y);
    if (d > w.range + ENEMIES[e.type].r) continue;
    if (Math.abs(angleDiff(p.angle, Math.atan2(e.y - p.y, e.x - p.x))) > 1.0) continue;
    damageEnemy(ctx, e, w.dmg, false);
    const interruptible = e.mode !== 'windup' || e.type === 'gele';
    if (isAlive(e) && !ENEMIES[e.type].boss && e.type !== 'cristal' && e.mode !== 'charge' && interruptible) {
      e.mode = 'stun';
      e.t = 0.35;
    }
  }
}

/** Lance une fusée de détresse. Renvoie false si aucune n'est disponible. */
export function throwFlare(ctx: Ctx): boolean {
  const s = ctx.s;
  if (count(s.inv, 'fusee') <= 0) return false;
  remove(s.inv, 'fusee', 1);
  const t = autoTarget(ctx, 7, 1.2);
  const a = t ? Math.atan2(t.y - s.p.y, t.x - s.p.x) : s.p.angle;
  const range = t ? Math.min(6, dist(s.p.x, s.p.y, t.x, t.y)) : 4.5;
  s.projectiles.push({ kind: 'flare', x: s.p.x, y: s.p.y, vx: Math.cos(a) * 9, vy: Math.sin(a) * 9, ttl: range / 9, dmg: 0 });
  ctx.emit({ t: 'flare', x: s.p.x, y: s.p.y });
  ctx.noise(s.p.x, s.p.y, 4);
  return true;
}

export function stepProjectiles(ctx: Ctx, dt: number): void {
  const s = ctx.s;
  const keep = [];
  for (const pr of s.projectiles) {
    pr.ttl -= dt;
    const nx = pr.x + pr.vx * dt;
    const ny = pr.y + pr.vy * dt;
    const wall = blocked(s, ctx.zone, Math.floor(nx), Math.floor(ny));
    if (pr.kind === 'flare') {
      if (wall || pr.ttl <= 0) {
        s.fires.push({ x: wall ? pr.x : nx, y: wall ? pr.y : ny, r: 1.5, t: 5 });
        ctx.emit({ t: 'burn', x: pr.x, y: pr.y });
        continue;
      }
    } else {
      if (wall || pr.ttl <= 0) continue;
      if (dist(nx, ny, s.p.x, s.p.y) < 0.42) {
        hurtPlayer(ctx, pr.dmg, pr.x, pr.y);
        continue;
      }
    }
    pr.x = nx;
    pr.y = ny;
    keep.push(pr);
  }
  s.projectiles = keep;
}

export function stepFires(ctx: Ctx, dt: number): void {
  const s = ctx.s;
  for (const f of s.fires) {
    f.t -= dt;
    for (const e of s.enemies[s.zone] ?? []) {
      if (dist(e.x, e.y, f.x, f.y) > f.r + ENEMIES[e.type].r) continue;
      if (e.mode === 'down') {
        e.mode = 'burning';
        e.t = 1.6;
        ctx.emit({ t: 'burn', x: e.x, y: e.y });
      } else if (isAlive(e)) {
        damageEnemy(ctx, e, 55 * dt, true);
      }
    }
    if (dist(s.p.x, s.p.y, f.x, f.y) < f.r + 1) s.p.cold = Math.max(0, s.p.cold - 12 * dt);
  }
  s.fires = s.fires.filter((f) => f.t > 0);
}
