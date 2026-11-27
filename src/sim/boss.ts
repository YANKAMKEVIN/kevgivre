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
    const n = ring ? 12 : rage ? 7 : 5;
    for (let i = 0; i < n; i++) {
      const a = ring ? (i / n) * Math.PI * 2 : e.angle + (i - (n - 1) / 2) * 0.22;
      ctx.s.projectiles.push({
        kind: 'shard',
        x: e.x + Math.cos(a) * 1.3,
        y: e.y + Math.sin(a) * 1.3,
        vx: Math.cos(a) * 5,
        vy: Math.sin(a) * 5,
        ttl: 3,
        dmg: 14,
      });
    }
    ctx.emit({ t: 'enemyAttack', enemy: 'mere' });
  }
  if (e.aux2 <= 0) {
    e.aux2 = rage ? 10 : 13;
    const list = ctx.s.enemies[ctx.s.zone] ?? [];
    const summoned = list.filter((o) => o.id.startsWith('invoc:') && isAlive(o)).length;
    if (summoned < 2) {
      for (let k = 0; k < 12; k++) {
        const a = ctx.rng.range(-Math.PI, Math.PI);
        const x = e.x + Math.cos(a) * 4.5;
        const y = e.y + Math.sin(a) * 4.5;
        if (circleBlocked(ctx.s, ctx.zone, x, y, 0.4) || dist(x, y, p.x, p.y) < 2.5) continue;
        const g = spawnEnemy(ctx, `invoc:${ctx.s.summonSeq++}`, 'gele', x, y);
        g.mode = 'chase';
        g.t = 8;
        list.push(g);
        ctx.emit({ t: 'revive', x, y });
        break;
      }
    }
  }
}

/** La Mère est-elle encore protégée par ses cristaux ? */
export function mereShielded(ctx: Ctx): boolean {
  const list = ctx.s.enemies[ctx.s.zone] ?? [];
  return list.some((o) => o.type === 'cristal' && o.mode !== 'dead' && o.mode !== 'burning');
}
