import { ENEMIES } from '../sim/enemies';
import type { EnemyState } from '../sim/types';
import { TS } from './bake';

/** Créatures à part (loups, boss, cristaux) : dessins séparés de sprites.ts pour garder des fichiers courts. */
type G = CanvasRenderingContext2D;

export function blobShadow(g: G, x: number, y: number, r: number): void {
  g.fillStyle = 'rgba(0,0,0,0.4)';
  g.beginPath();
  g.ellipse(x + 2, y + 4, r, r * 0.7, 0, 0, Math.PI * 2);
  g.fill();
}

/** Loup de givre : silhouette allongée, pattes qui galopent, oreilles pointues. */
export function drawLoup(g: G, e: EnemyState, t: number): void {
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
export function drawDocteur(g: G, e: EnemyState, t: number): void {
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

export function drawCrystal(g: G, e: EnemyState, t: number): void {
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

export function drawMere(g: G, e: EnemyState, t: number): void {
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
