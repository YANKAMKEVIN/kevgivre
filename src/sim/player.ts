import { angleDiff, clamp, dist, turnTowards } from '../core/math';
import { WEAPONS } from '../data/items';
import { T } from '../world/tiles';
import { autoTarget, killPlayer, melee, shoot, throwFlare } from './combat';
import type { Ctx, Input } from './ctx';
import { count, remove } from './inventory';
import { moveCircle } from './physics';
import { entActive, lineOfSight } from './world';

export const PLAYER_R = 0.3;
const WALK = 2.9;
const RUN = 4.6;
/** Consommation d'huile par seconde. */
export const OIL_RATE = 0.12;

export function lightRadius(oil: number): number {
  return oil > 0 ? 4.2 + Math.min(1, oil / 30) * 2.4 : 1.7;
}

/** Une source de chaleur (poêle, brasero, chaudière, feu) est-elle proche ? */
export function nearHeat(ctx: Ctx): boolean {
  const p = ctx.s.p;
  for (const e of ctx.zone.ents) {
    if ((e.def.k === 'stove' || e.def.k === 'brazier') && entActive(ctx.s, e) && dist(p.x, p.y, e.x + 0.5, e.y + 0.5) < 3.2)
      return true;
  }
  if (ctx.zone.id === 'chaufferie') {
    const tx = Math.floor(p.x);
    const ty = Math.floor(p.y);
    for (let y = ty - 2; y <= ty + 2; y++)
      for (let x = tx - 2; x <= tx + 2; x++) if (ctx.zone.tile(x, y) === T.Machine) return true;
  }
  return false;
}

export function stepPlayer(ctx: Ctx, input: Input, dt: number): void {
  const s = ctx.s;
  const p = s.p;
  p.iframes = Math.max(0, p.iframes - dt);
  p.cooldown = Math.max(0, p.cooldown - dt);
  const w = WEAPONS[p.weapon];

  // Rechargement en cours.
  if (p.reloadT > 0) {
    p.reloadT -= dt;
    if (p.reloadT <= 0 && w.ammo) {
      const need = w.mag - p.mag[p.weapon];
      const got = remove(s.inv, w.ammo, need);
      p.mag[p.weapon] += got;
    }
  }

  // Recul après un coup.
  if (Math.abs(p.kx) + Math.abs(p.ky) > 0.01) {
    const m = moveCircle(s, ctx.zone, p.x, p.y, p.kx * dt, p.ky * dt, PLAYER_R);
    p.x = m.x;
    p.y = m.y;
    p.kx *= Math.pow(0.0005, dt);
    p.ky *= Math.pow(0.0005, dt);
  }

  const coldSlow = p.cold >= 50 ? 1.6 : 1;
  p.aiming = input.aim && p.weapon !== 'couteau' && p.reloadT <= 0;
  p.moving = false;
  p.running = false;
  const mlen = Math.hypot(input.mx, input.my);
  if (p.aiming) {
    p.aimT = clamp(p.aimT + dt / (0.5 * coldSlow), 0, 1);
    let target: number | null = input.aimAngle;
    if (target === null) {
      const t = autoTarget(ctx, w.range + 1, 1.7);
      if (t) target = Math.atan2(t.y - p.y, t.x - p.x);
      else if (mlen > 0.2) target = Math.atan2(input.my, input.mx);
    }
    if (target !== null) {
      const before = p.angle;
      p.angle = turnTowards(p.angle, target, dt * 7);
      // Tourner fait perdre un peu de précision.
      p.aimT = Math.max(0, p.aimT - Math.abs(angleDiff(before, p.angle)) * 0.6);
    }
  } else {
    p.aimT = Math.max(0, p.aimT - dt * 3);
    if (mlen > 0.15) {
      const run = input.run || mlen > 0.92;
      const speed = (run ? RUN : WALK) * Math.min(1, mlen) * (p.hp < 25 ? 0.8 : 1);
      const a = Math.atan2(input.my, input.mx);
      p.angle = turnTowards(p.angle, a, dt * 14);
      const m = moveCircle(s, ctx.zone, p.x, p.y, Math.cos(a) * speed * dt, Math.sin(a) * speed * dt, PLAYER_R);
      p.moving = Math.hypot(m.x - p.x, m.y - p.y) > 0.001;
      p.x = m.x;
      p.y = m.y;
      p.running = run && p.moving;
      if (p.moving) {
        p.stepT -= dt;
        if (p.stepT <= 0) {
          p.stepT = p.running ? 0.3 : 0.45;
          const snow = ctx.zone.tile(Math.floor(p.x), Math.floor(p.y)) === T.Snow;
          ctx.emit({ t: 'step', snow });
          if (p.running) ctx.noise(p.x, p.y, 5);
        }
      }
    }
  }

  // Tir / coup de couteau.
  if (input.fire && p.cooldown <= 0 && p.reloadT <= 0) {
    if (p.weapon === 'couteau') {
      const t = autoTarget(ctx, 1.8, 1.4);
      if (t) p.angle = Math.atan2(t.y - p.y, t.x - p.x);
      melee(ctx);
      p.cooldown = w.cooldown;
    } else if (p.mag[p.weapon] > 0) {
      if (!p.aiming) {
        const t = autoTarget(ctx, w.range, 1.2);
        if (t && input.aimAngle === null) p.angle = Math.atan2(t.y - p.y, t.x - p.x);
        else if (input.aimAngle !== null) p.angle = input.aimAngle;
      }
      p.mag[p.weapon]--;
      shoot(ctx, p.weapon);
      p.cooldown = w.cooldown;
      p.aimT *= 0.55;
    } else {
      ctx.emit({ t: 'empty' });
      p.cooldown = 0.3;
      startReload(ctx);
    }
  }
  if (input.reload) startReload(ctx);
  if (input.flare && p.cooldown <= 0) {
    if (throwFlare(ctx)) p.cooldown = 0.6;
    else ctx.emit({ t: 'msg', text: 'Vous n’avez pas de fusée de détresse.' });
  }

  stepSurvival(ctx, dt);
}

export function startReload(ctx: Ctx): void {
  const p = ctx.s.p;
  const w = WEAPONS[p.weapon];
  if (!w.ammo || p.reloadT > 0 || p.mag[p.weapon] >= w.mag) return;
  if (count(ctx.s.inv, w.ammo) <= 0) {
    ctx.emit({ t: 'msg', text: 'Plus de munitions pour cette arme.' });
    return;
  }
  p.reloadT = w.reload;
  ctx.emit({ t: 'reload' });
}

/** Froid, huile, découverte de la carte. */
function stepSurvival(ctx: Ctx, dt: number): void {
  const s = ctx.s;
  const p = s.p;
  if (nearHeat(ctx)) p.cold = Math.max(0, p.cold - 9 * dt);
  else p.cold = Math.min(100, p.cold + ctx.zone.def.cold * ctx.diff.cold * dt * (p.running ? 0.6 : 1));
  if (p.cold >= 85) {
    p.hp -= 0.8 * dt;
    if (p.hp <= 1 && !ctx.diff.coldKills) p.hp = 1;
    if (p.hp <= 0) killPlayer(ctx);
  }
  p.oil = Math.max(0, p.oil - OIL_RATE * dt);
}

/** Marque les cases visibles autour du joueur (appelé quelques fois par seconde). */
export function exploreAround(ctx: Ctx): void {
  const s = ctx.s;
  const z = ctx.zone;
  let ex = s.explored[z.id];
  if (!ex || ex.length !== z.w * z.h) ex = '0'.repeat(z.w * z.h);
  const chars = ex.split('');
  const r = Math.ceil(lightRadius(s.p.oil));
  const px = Math.floor(s.p.x);
  const py = Math.floor(s.p.y);
  for (let y = py - r; y <= py + r; y++) {
    for (let x = px - r; x <= px + r; x++) {
      if (!z.inBounds(x, y)) continue;
      const i = y * z.w + x;
      if (chars[i] === '1') continue;
      if ((x - px) ** 2 + (y - py) ** 2 > r * r) continue;
      if (lineOfSight(s, z, s.p.x, s.p.y, x + 0.5, y + 0.5) || z.solidTile(x, y)) chars[i] = '1';
    }
  }
  s.explored[z.id] = chars.join('');
}
