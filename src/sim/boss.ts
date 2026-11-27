import { dist } from '../core/math';
import { hurtPlayer } from './combat';
import type { Ctx } from './ctx';
import { ENEMIES, isAlive, moveTowards, spawnEnemy } from './enemies';
import { circleBlocked, moveCircle } from './physics';
import type { EnemyState } from './types';
import { lineOfSight } from './world';

/** Comportements des boss et des cristaux du Cœur. */
export function stepBoss(ctx: Ctx, e: EnemyState, dt: number): void {
  e.t -= dt;
  if (e.mode === 'burning') {
    if (e.t <= 0) e.mode = 'dead';
    return;
  }
  if (e.type === 'chauffeur') stepChauffeur(ctx, e, dt);
  else if (e.type === 'mere') stepMere(ctx, e, dt);
  else if (e.type === 'docteur') stepDocteur(ctx, e, dt);
}

/** Salve d'éclats de glace en éventail (ou en couronne si `ring`). */
function volley(ctx: Ctx, e: EnemyState, n: number, ring: boolean, from: number, speed: number, dmg: number): void {
  for (let i = 0; i < n; i++) {
    const a = ring ? (i / n) * Math.PI * 2 : e.angle + (i - (n - 1) / 2) * 0.22;
    ctx.s.projectiles.push({
      kind: 'shard',
      x: e.x + Math.cos(a) * from,
      y: e.y + Math.sin(a) * from,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      ttl: 3,
      dmg,
    });
  }
  ctx.emit({ t: 'enemyAttack', enemy: e.type });
}

/** Invoque une créature près du boss (au plus `max` invocations vivantes). */
function summon(ctx: Ctx, e: EnemyState, type: 'gele' | 'loup', max: number): void {
  const p = ctx.s.p;
  const list = ctx.s.enemies[ctx.s.zone] ?? [];
  const summoned = list.filter((o) => o.id.startsWith('invoc:') && isAlive(o)).length;
  if (summoned >= max) return;
  for (let k = 0; k < 12; k++) {
    const a = ctx.rng.range(-Math.PI, Math.PI);
    const x = e.x + Math.cos(a) * 4.5;
    const y = e.y + Math.sin(a) * 4.5;
    if (circleBlocked(ctx.s, ctx.zone, x, y, 0.4) || dist(x, y, p.x, p.y) < 2.5) continue;
    const g = spawnEnemy(ctx, `invoc:${ctx.s.summonSeq++}`, type, x, y);
    g.mode = 'chase';
    g.t = 8;
    list.push(g);
    ctx.emit({ t: 'revive', x, y });
    return;
  }
}

/**
 * Le docteur Vautrin : garde ses distances, tire des salves d'éclats, appelle
 * ses loups, et frappe au corps à corps si on l'approche. Après chaque salve,
 * il reste un instant figé : c'est le moment de tirer.
 */
function stepDocteur(ctx: Ctx, e: EnemyState, dt: number): void {
  const def = ENEMIES.docteur;
  const p = ctx.s.p;
  const rage = e.hp < e.maxHp * 0.5;
  const d = dist(e.x, e.y, p.x, p.y);
  e.aux2 -= dt;
  if (e.aux2 <= 0) {
    e.aux2 = rage ? 9 : 12;
    summon(ctx, e, 'loup', rage ? 2 : 1);
  }
  switch (e.mode) {
    case 'idle':
    case 'search':
    case 'chase': {
      e.mode = 'chase';
      e.angle = Math.atan2(p.y - e.y, p.x - e.x);
      e.aux -= dt;
      if (d < def.range && e.attackCd <= 0) {
        e.mode = 'windup';
        e.t = def.windup;
        ctx.emit({ t: 'enemyAttack', enemy: 'docteur' });
        return;
      }
      if (e.aux <= 0 && lineOfSight(ctx.s, ctx.zone, e.x, e.y, p.x, p.y)) {
        e.aux = rage ? 2.4 : 3.2;
        e.vx += 1;
        volley(ctx, e, rage ? 7 : 5, rage && e.vx % 3 === 0, 1, 5.5, 13);
        e.mode = 'stun';
        e.t = rage ? 0.6 : 0.9;
        return;
      }
      const speed = def.speed * ctx.diff.enemySpeed * (rage ? 1.25 : 1);
      if (d > 5.5) moveTowards(ctx, e, p.x, p.y, speed, dt);
      else if (d < 3.2) {
        const m = moveCircle(
          ctx.s,
          ctx.zone,
          e.x,
          e.y,
          ((e.x - p.x) / d) * speed * 0.6 * dt,
          ((e.y - p.y) / d) * speed * 0.6 * dt,
          def.r,
        );
        e.x = m.x;
        e.y = m.y;
      }
      return;
    }
    case 'windup':
      if (e.t > 0) return;
      if (d < def.range + 0.5) hurtPlayer(ctx, def.dmg, e.x, e.y);
      e.mode = 'stun';
      e.t = 0.7;
      e.attackCd = def.cooldown;
      return;
    case 'stun':
      if (e.t <= 0) e.mode = 'chase';
      return;
    default:
      return;
  }
}

function stepChauffeur(ctx: Ctx, e: EnemyState, dt: number): void {
  const def = ENEMIES.chauffeur;
  const p = ctx.s.p;
  const rage = e.hp < e.maxHp * 0.5;
  const speed = def.speed * ctx.diff.enemySpeed * (rage ? 1.3 : 1);
  const d = dist(e.x, e.y, p.x, p.y);
  switch (e.mode) {
    case 'idle':
    case 'search':
    case 'chase': {
      e.mode = 'chase';
      if (d < def.range && e.attackCd <= 0) {
        e.mode = 'windup';
        e.aux = 0;
        e.t = def.windup * (rage ? 0.75 : 1);
        e.angle = Math.atan2(p.y - e.y, p.x - e.x);
        ctx.emit({ t: 'enemyAttack', enemy: 'chauffeur' });
        return;
      }
      if (d > 3 && d < 10 && e.attackCd <= 0 && lineOfSight(ctx.s, ctx.zone, e.x, e.y, p.x, p.y)) {
        e.mode = 'windup';
        e.aux = 1;
        e.t = rage ? 0.65 : 0.9;
        e.angle = Math.atan2(p.y - e.y, p.x - e.x);
        e.vx = Math.cos(e.angle);
        e.vy = Math.sin(e.angle);
        ctx.emit({ t: 'enemyAttack', enemy: 'chauffeur' });
        return;
      }
      moveTowards(ctx, e, p.x, p.y, speed, dt);
      return;
    }
    case 'windup':
      if (e.t > 0) return;
      if (e.aux === 1) {
        e.mode = 'charge';
        e.t = 1.4;
        return;
      }
      if (d < def.range + 0.5) hurtPlayer(ctx, def.dmg, e.x, e.y);
      e.mode = 'stun';
      e.t = 0.5;
      e.attackCd = def.cooldown;
      return;
    case 'charge': {
      const m = moveCircle(ctx.s, ctx.zone, e.x, e.y, e.vx * 8.5 * dt, e.vy * 8.5 * dt, def.r);
      e.x = m.x;
      e.y = m.y;
      if (dist(e.x, e.y, p.x, p.y) < def.r + 0.4) {
        hurtPlayer(ctx, 30, e.x, e.y);
        e.mode = 'stun';
        e.t = 0.8;
        e.attackCd = 1.5;
      } else if (m.hitWall) {
        // Il s'assomme contre le décor : fenêtre de tir.
        e.mode = 'stun';
        e.t = 2.2;
        e.attackCd = 2;
        ctx.emit({ t: 'msg', text: 'Le Chauffeur s’écrase contre la fonte, sonné !' });
      } else if (e.t <= 0) {
        e.mode = 'stun';
        e.t = 0.6;
        e.attackCd = 1.2;
      }
      return;
    }
    case 'stun':
      if (e.t <= 0) e.mode = 'chase';
      return;
    default:
      return;
  }
}

function stepMere(ctx: Ctx, e: EnemyState, dt: number): void {
  if (e.mode !== 'idle' && e.mode !== 'chase') return;
  const p = ctx.s.p;
  const rage = e.hp < e.maxHp * 0.5;
  e.angle = Math.atan2(p.y - e.y, p.x - e.x);
  // Lente dérive autour de son point d'origine.
  e.x += Math.cos(ctx.s.time * 0.4) * 0.15 * dt;
  e.y += Math.sin(ctx.s.time * 0.31) * 0.12 * dt;
  e.aux -= dt;
  e.aux2 -= dt;
  if (e.aux <= 0) {
    e.aux = rage ? 2.6 : 3.6;
    e.vx += 1;
    const ring = rage && e.vx % 3 === 0;
    volley(ctx, e, ring ? 12 : rage ? 7 : 5, ring, 1.3, 5, 14);
  }
  if (e.aux2 <= 0) {
    e.aux2 = rage ? 10 : 13;
    summon(ctx, e, 'gele', 2);
  }
}

/** La Mère est-elle encore protégée par ses cristaux ? */
export function mereShielded(ctx: Ctx): boolean {
  const list = ctx.s.enemies[ctx.s.zone] ?? [];
  return list.some((o) => o.type === 'cristal' && o.mode !== 'dead' && o.mode !== 'burning');
}
