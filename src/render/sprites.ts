import { ITEMS } from '../data/items';
import { ENEMIES } from '../sim/enemies';
import type { EnemyState, GameState, Player } from '../sim/types';
import { hasFlag, lockOpen } from '../sim/world';
import type { Ent } from '../world/zone';
import { TS } from './bake';
import { drawIcon } from './icons';
import { PAL } from './palette';

type G = CanvasRenderingContext2D;

function blobShadow(g: G, x: number, y: number, r: number): void {
  g.fillStyle = 'rgba(0,0,0,0.4)';
  g.beginPath();
  g.ellipse(x + 2, y + 4, r, r * 0.7, 0, 0, Math.PI * 2);
  g.fill();
}

/** Élise vue de dessus : manteau bordeaux, écharpe, lanterne. */
export function drawPlayer(g: G, p: Player, t: number): void {
  const x = p.x * TS;
  const y = p.y * TS;
  const bob = p.moving ? Math.sin(t * (p.running ? 18 : 11)) : 0;
  blobShadow(g, x, y, TS * 0.32);
  g.save();
  g.translate(x, y);
  g.rotate(p.angle);
  if (p.iframes > 0 && Math.floor(t * 20) % 2 === 0) g.globalAlpha = 0.55;
  // Jambes (balancement).
  g.fillStyle = '#1e1a1c';
  g.fillRect(-4 + bob * 3, -7, 7, 5);
  g.fillRect(-4 - bob * 3, 2, 7, 5);
  // Manteau.
  g.fillStyle = PAL.player;
  g.beginPath();
  g.ellipse(0, 0, TS * 0.22, TS * 0.3, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.08)';
  g.beginPath();
  g.ellipse(-2, -4, TS * 0.14, TS * 0.2, 0, 0, Math.PI * 2);
  g.fill();
  // Écharpe.
  g.fillStyle = '#7c838a';
  g.fillRect(-3, -9, 7, 18);
  // Tête et chignon.
  g.fillStyle = PAL.hair;
  g.beginPath();
  g.arc(0, 0, TS * 0.15, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = PAL.skin;
  g.beginPath();
  g.arc(2.5, 0, TS * 0.09, -1.2, 1.2);
  g.fill();
  // Arme ou lanterne en main.
  if (p.aiming && p.weapon !== 'couteau') {
    g.fillStyle = '#2a2d31';
    g.fillRect(6, -2, p.weapon === 'fusil' ? 20 : 13, 4);
    g.fillStyle = PAL.skin;
    g.fillRect(6, -3, 4, 6);
  } else {
    g.fillStyle = '#3a3026';
    g.fillRect(6, 7, 6, 7);
    g.fillStyle = p.oil > 0 ? '#ffd28a' : '#4a3a28';
    g.fillRect(7, 8, 4, 4);
  }
  g.restore();
}

/** Loup de givre : silhouette allongée, pattes qui galopent, oreilles pointues. */
function drawLoup(g: G, e: EnemyState, t: number): void {
  const r = ENEMIES.loup.r * TS;
  const x = e.x * TS;
  const y = e.y * TS;
  blobShadow(g, x, y, r);
  g.save();
  g.translate(x, y);
  const down = e.mode === 'down' || e.mode === 'burning';
  g.rotate(down ? e.angle + Math.PI / 2 : e.angle);
  const body = e.hurtT > 0 ? '#ffffff' : '#9fb6c8';
  const run = e.mode === 'chase' || e.mode === 'charge' ? Math.sin(t * 22 + e.x) * 5 : 0;
  g.strokeStyle = body;
  g.lineWidth = 3;
  g.beginPath();
  for (const s of [-1, 1]) {
    g.moveTo(r * 0.5, s * r * 0.3);
    g.lineTo(r * 0.6 + run * s, s * r * 0.95);
    g.moveTo(-r * 0.5, s * r * 0.3);
    g.lineTo(-r * 0.6 - run * s, s * r * 0.95);
  }
  g.stroke();
  g.fillStyle = body;
  g.beginPath();
  g.ellipse(0, 0, r * 1.15, r * 0.55, 0, 0, Math.PI * 2);
  g.fill();
  // Queue.
  g.beginPath();
  g.moveTo(-r * 1.0, 0);
  g.lineTo(-r * 1.7, Math.sin(t * 9) * 4);
  g.stroke();
  // Tête, museau, oreilles.
  g.fillStyle = e.hurtT > 0 ? '#ffffff' : '#c6d6e2';
  g.beginPath();
  g.ellipse(r * 1.15, 0, r * 0.45, r * 0.38, 0, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.moveTo(r * 1.45, -r * 0.18);
  g.lineTo(r * 1.9, 0);
  g.lineTo(r * 1.45, r * 0.18);
  g.fill();
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(r * 1.0, s * r * 0.2);
    g.lineTo(r * 0.85, s * r * 0.62);
    g.lineTo(r * 1.2, s * r * 0.3);
    g.fill();
  }
  // Aiguilles de givre sur l'échine.
  g.fillStyle = 'rgba(230,248,255,0.9)';
  for (let i = 0; i < 5; i++) {
    const px = -r * 0.7 + i * r * 0.35;
    g.beginPath();
    g.moveTo(px - 2, 0);
    g.lineTo(px, -r * 0.75);
    g.lineTo(px + 2, 0);
    g.fill();
  }
  g.fillStyle = e.mode === 'windup' ? '#ff6a5a' : '#eaf6ff';
  g.fillRect(r * 1.3, -r * 0.2, 2.5, 2.5);
  g.fillRect(r * 1.3, r * 0.1, 2.5, 2.5);
  g.restore();
}

/** Le docteur Vautrin transformé : blouse déchirée, cœur de givre, ailes de stalactites. */
function drawDocteur(g: G, e: EnemyState, t: number): void {
  const r = ENEMIES.docteur.r * TS;
  const x = e.x * TS;
  const y = e.y * TS;
  blobShadow(g, x, y, r * 1.2);
  g.save();
  g.translate(x, y);
  // Ailes de stalactites, qui frémissent.
  g.fillStyle = 'rgba(190,230,255,0.75)';
  for (let i = 0; i < 6; i++) {
    const a = e.angle + Math.PI + (i - 2.5) * 0.32;
    const len = r * (1.6 + Math.sin(t * 3 + i) * 0.15);
    g.beginPath();
    g.moveTo(Math.cos(a + 0.12) * r * 0.5, Math.sin(a + 0.12) * r * 0.5);
    g.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    g.lineTo(Math.cos(a - 0.12) * r * 0.5, Math.sin(a - 0.12) * r * 0.5);
    g.fill();
  }
  g.rotate(e.angle);
  const flash = e.hurtT > 0;
  // Blouse.
  g.fillStyle = flash ? '#ffffff' : '#d9dee2';
  g.beginPath();
  g.ellipse(0, 0, r * 0.8, r, 0, 0, Math.PI * 2);
  g.fill();
  // Cœur de givre lumineux.
  const pulse = 0.6 + Math.sin(t * 5) * 0.25;
  const glow = g.createRadialGradient(0, 0, 1, 0, 0, r * 0.6);
  glow.addColorStop(0, `rgba(200,240,255,${pulse})`);
  glow.addColorStop(1, 'rgba(120,200,255,0)');
  g.fillStyle = glow;
  g.beginPath();
  g.arc(0, 0, r * 0.6, 0, Math.PI * 2);
  g.fill();
  // Tête, lunettes.
  g.fillStyle = flash ? '#ffffff' : '#e8eef2';
  g.beginPath();
  g.arc(r * 0.45, 0, r * 0.38, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#3a4b5a';
  g.lineWidth = 1.5;
  g.beginPath();
  g.arc(r * 0.62, -r * 0.14, 3, 0, Math.PI * 2);
  g.arc(r * 0.62, r * 0.14, 3, 0, Math.PI * 2);
  g.stroke();
  // Bras tendus pendant la salve.
  if (e.mode === 'windup' || e.mode === 'stun') {
    g.strokeStyle = '#d9dee2';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(0, -r * 0.7);
    g.lineTo(r * 1.3, -r * 0.4);
    g.moveTo(0, r * 0.7);
    g.lineTo(r * 1.3, r * 0.4);
    g.stroke();
  }
  g.restore();
}

/** Créatures du givre. */
export function drawEnemy(g: G, e: EnemyState, t: number): void {
  if (e.mode === 'dead') return;
  const def = ENEMIES[e.type];
  const x = e.x * TS;
  const y = e.y * TS;
  const r = def.r * TS;
  if (e.type === 'cristal') return drawCrystal(g, e, t);
  if (e.type === 'mere') return drawMere(g, e, t);
  if (e.type === 'docteur') return drawDocteur(g, e, t);
  if (e.type === 'loup') return drawLoup(g, e, t);
  blobShadow(g, x, y, r);
  g.save();
  g.translate(x, y);
  const down = e.mode === 'down' || e.mode === 'burning' || e.mode === 'dormant';
  g.rotate(down ? e.angle + Math.PI / 2 : e.angle);
  const shake = e.mode === 'windup' ? Math.sin(t * 60) * 1.5 : 0;
  g.translate(shake, 0);
  const flash = e.hurtT > 0;
  const body = flash
    ? '#ffffff'
    : e.revived
      ? '#7d98b2'
      : e.type === 'veilleur'
        ? PAL.veilleur
        : e.type === 'rampant'
          ? PAL.rampant
          : PAL.gele;
  if (e.type === 'chauffeur') {
    g.fillStyle = flash ? '#fff' : '#3b2a24';
    g.beginPath();
    g.ellipse(0, 0, r * 0.9, r, 0, 0, Math.PI * 2);
    g.fill();
    const glow = g.createRadialGradient(0, 0, 2, 0, 0, r * 0.6);
    glow.addColorStop(0, e.mode === 'stun' ? '#ffffff' : '#ffb14a');
    glow.addColorStop(1, 'rgba(255,90,30,0)');
    g.fillStyle = glow;
    g.beginPath();
    g.arc(0, 0, r * 0.6, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#5c6066';
    g.fillRect(r * 0.4, r * 0.3, r * 0.9, r * 0.28);
    g.fillStyle = PAL.frost;
    for (let i = 0; i < 5; i++) g.fillRect(-r * 0.8 + i * 6, -r * 0.9, 3, 8);
    g.restore();
    return;
  }
  if (e.type === 'rampant') {
    g.strokeStyle = body;
    g.lineWidth = 3;
    const leg = Math.sin(t * 16 + e.x) * 4;
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(8 + leg * s, s * 12);
      g.lineTo(14, s * 9);
      g.moveTo(0, 0);
      g.lineTo(-8 - leg * s, s * 11);
      g.lineTo(-13, s * 8);
      g.stroke();
    }
  }
  g.fillStyle = body;
  g.beginPath();
  g.ellipse(0, 0, r * (e.type === 'rampant' ? 0.9 : 0.75), r, 0, 0, Math.PI * 2);
  g.fill();
  // Aiguilles de glace.
  g.fillStyle = 'rgba(230,248,255,0.9)';
  const spikes = e.type === 'veilleur' ? 7 : 4;
  for (let i = 0; i < spikes; i++) {
    const a = Math.PI * 0.6 + (i / spikes) * Math.PI * 0.8;
    g.beginPath();
    g.moveTo(Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.8);
    g.lineTo(Math.cos(a) * r * 1.35, Math.sin(a) * r * 1.35);
    g.lineTo(Math.cos(a + 0.2) * r * 0.6, Math.sin(a + 0.2) * r * 0.8);
    g.fill();
  }
  // Tête et bras tendus.
  g.fillStyle = flash ? '#fff' : '#e8f2f7';
  g.beginPath();
  g.arc(r * 0.35, 0, r * 0.42, 0, Math.PI * 2);
  g.fill();
  if (e.type !== 'rampant') {
    g.strokeStyle = body;
    g.lineWidth = 3;
    const reach = e.mode === 'windup' || e.mode === 'chase' ? r * 1.2 : r * 0.6;
    g.beginPath();
    g.moveTo(0, -r * 0.6);
    g.lineTo(reach, -r * 0.5);
    g.moveTo(0, r * 0.6);
    g.lineTo(reach, r * 0.5);
    g.stroke();
  }
  // Yeux.
  g.fillStyle = e.type === 'veilleur' ? '#9fb8c8' : e.revived ? '#ff5a4a' : '#ffffff';
  g.fillRect(r * 0.5, -3, 3, 2);
  g.fillRect(r * 0.5, 1, 3, 2);
  if (e.mode === 'burning') {
    g.fillStyle = `rgba(255,${120 + Math.sin(t * 30) * 60},40,0.8)`;
    g.beginPath();
    g.arc(0, 0, r * (1 + Math.sin(t * 25) * 0.15), 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

function drawCrystal(g: G, e: EnemyState, t: number): void {
  const x = e.x * TS;
  const y = e.y * TS;
  const pulse = 0.7 + Math.sin(t * 3 + e.x) * 0.3;
  g.save();
  g.translate(x, y);
  g.fillStyle = `rgba(120,220,255,${0.25 * pulse})`;
  g.beginPath();
  g.arc(0, 0, TS * 0.9, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = e.hurtT > 0 ? '#ffffff' : '#9fe3ff';
  g.beginPath();
  g.moveTo(0, -TS * 0.75);
  g.lineTo(TS * 0.3, 0);
  g.lineTo(0, TS * 0.45);
  g.lineTo(-TS * 0.3, 0);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.6)';
  g.beginPath();
  g.moveTo(0, -TS * 0.7);
  g.lineTo(TS * 0.1, 0);
  g.lineTo(0, TS * 0.3);
  g.fill();
  g.restore();
}

function drawMere(g: G, e: EnemyState, t: number): void {
  const x = e.x * TS;
  const y = e.y * TS;
  const r = ENEMIES.mere.r * TS;
  g.save();
  g.translate(x, y);
  const halo = g.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 2.2);
  halo.addColorStop(0, 'rgba(180,235,255,0.5)');
  halo.addColorStop(1, 'rgba(120,200,255,0)');
  g.fillStyle = halo;
  g.beginPath();
  g.arc(0, 0, r * 2.2, 0, Math.PI * 2);
  g.fill();
  // Voile et draps.
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.sin(t + i) * 0.08;
    g.fillStyle = i % 2 ? 'rgba(220,240,250,0.85)' : 'rgba(170,210,230,0.85)';
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(Math.cos(a) * r * 1.3, Math.sin(a) * r * 1.3);
    g.lineTo(Math.cos(a + 0.5) * r * 1.1, Math.sin(a + 0.5) * r * 1.1);
    g.fill();
  }
  g.fillStyle = e.hurtT > 0 ? '#ffffff' : '#eef8fc';
  g.beginPath();
  g.arc(0, 0, r * 0.5, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#5d7a8f';
  g.beginPath();
  g.arc(-r * 0.15, -r * 0.1, 3, 0, Math.PI * 2);
  g.arc(r * 0.15, -r * 0.1, 3, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/** Objets, documents, portes et installations posés sur la carte. */
export function drawEntity(g: G, s: GameState, ent: Ent, t: number): void {
  const d = ent.def;
  const x = ent.x * TS;
  const y = ent.y * TS;
  const cx = x + TS / 2;
  const cy = y + TS / 2;
  switch (d.k) {
    case 'item': {
      const glint = 0.5 + Math.sin(t * 4 + ent.x) * 0.5;
      g.fillStyle = `rgba(255,220,150,${0.12 + glint * 0.18})`;
      g.beginPath();
      g.arc(cx, cy, TS * 0.42, 0, Math.PI * 2);
      g.fill();
      drawIcon(g, ITEMS[d.item].icon, cx, cy, TS * 0.62, ITEMS[d.item].tint);
      g.fillStyle = `rgba(255,255,255,${glint})`;
      g.fillRect(cx + 8, cy - 10, 2, 2);
      break;
    }
    case 'doc':
      g.save();
      g.translate(cx, cy);
      g.rotate(((ent.x * 7 + ent.y * 3) % 5) * 0.15 - 0.3);
      g.fillStyle = s.docs.includes(d.doc) ? '#b8b09c' : PAL.paper;
      g.fillRect(-8, -10, 16, 20);
      g.fillStyle = 'rgba(40,40,50,0.6)';
      for (let i = 0; i < 4; i++) g.fillRect(-5, -6 + i * 4, 10, 1);
      g.restore();
      if (!s.docs.includes(d.doc)) {
        g.fillStyle = `rgba(255,240,200,${0.4 + Math.sin(t * 3) * 0.3})`;
        g.fillRect(cx + 7, cy - 12, 3, 3);
      }
      break;
    case 'photo':
      g.fillStyle = '#f1ece0';
      g.fillRect(cx - 9, cy - 7, 18, 14);
      g.fillStyle = '#6b6258';
      g.fillRect(cx - 7, cy - 5, 14, 9);
      break;
    case 'door':
    case 'exit': {
      const open = lockOpen(s, ent, d.lock);
      if (d.k === 'door' && open) break;
      g.fillStyle = d.k === 'exit' ? '#3a2a20' : '#4a3626';
      g.fillRect(x + 2, y + 2, TS - 4, TS - 4);
      g.strokeStyle = 'rgba(0,0,0,0.5)';
      g.strokeRect(x + 6.5, y + 6.5, TS - 13, TS - 13);
      g.fillStyle = '#c9a24a';
      g.fillRect(cx + 8, cy, 4, 4);
      if (!open) {
        const col = d.lock && 'code' in d.lock ? '#7fd0ff' : d.lock && 'flags' in d.lock ? '#d98aff' : '#ffcf6a';
        g.fillStyle = col;
        g.globalAlpha = 0.5 + Math.sin(t * 2.5) * 0.3;
        g.fillRect(cx - 3, cy - 4, 6, 8);
        g.globalAlpha = 1;
      }
      break;
    }
    case 'stove':
      g.fillStyle = '#1b1b1e';
      g.fillRect(x + 4, y + 3, TS - 8, TS - 6);
      g.fillStyle = `rgba(255,${130 + Math.sin(t * 9) * 30},50,0.9)`;
      g.fillRect(x + 11, y + TS - 15, TS - 22, 8);
      g.fillStyle = '#2b2b30';
      g.fillRect(cx - 3, y - 4, 6, 8);
      break;
    case 'brazier': {
      g.fillStyle = '#26221f';
      g.beginPath();
      g.arc(cx, cy, TS * 0.36, 0, Math.PI * 2);
      g.fill();
      for (let i = 0; i < 4; i++) {
        g.fillStyle = i % 2 ? '#ffb35c' : '#ff6a2a';
        const fl = Math.sin(t * 12 + i * 2) * 3;
        g.beginPath();
        g.arc(cx + (i - 1.5) * 5, cy - 2 + fl, 5, 0, Math.PI * 2);
        g.fill();
      }
      break;
    }
    case 'socket': {
      const done = hasFlag(s, d.flag);
      g.fillStyle = '#2a2f36';
      g.fillRect(x + 6, y + 6, TS - 12, TS - 12);
      g.fillStyle = done ? ITEMS[d.item].tint : 'rgba(0,0,0,0.6)';
      g.beginPath();
      g.arc(cx, cy, 7, 0, Math.PI * 2);
      g.fill();
      if (!done) {
        g.strokeStyle = `rgba(220,200,140,${0.4 + Math.sin(t * 2) * 0.3})`;
        g.stroke();
      }
      break;
    }
    case 'organ':
      g.fillStyle = '#2b2018';
      g.fillRect(x - TS * 0.2, y + 4, TS * 1.4, TS - 8);
      g.fillStyle = '#e8e2d0';
      for (let i = 0; i < 7; i++) g.fillRect(x - TS * 0.1 + i * 7, y + TS - 14, 5, 8);
      g.fillStyle = '#9fb8c8';
      for (let i = 0; i < 6; i++) g.fillRect(x + i * 7, y - 10, 4, 16);
      break;
    default:
      break;
  }
}
