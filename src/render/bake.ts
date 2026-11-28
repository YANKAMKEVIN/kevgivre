import { hash2 } from '../core/rng';
import { T } from '../world/tiles';
import type { Zone } from '../world/zone';
import { PAL } from './palette';
import { drawProp } from './props';

/** Taille d'une case dans les textures précalculées. */
export const TS = 40;

type Ctx2D = CanvasRenderingContext2D;

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

export const isWallish = (t: T): boolean => t === T.Wall || t === T.Void;

/**
 * Précalcule le décor statique d'une zone (sols, murs, mobilier) dans un canevas.
 * Les murs sont dessinés en fausse perspective : chapeau + face avant.
 */
export function bakeZone(zone: Zone): HTMLCanvasElement {
  const c = makeCanvas(zone.w * TS, zone.h * TS);
  const g = c.getContext('2d') as Ctx2D;
  g.fillStyle = PAL.void;
  g.fillRect(0, 0, c.width, c.height);
  for (let y = 0; y < zone.h; y++) {
    for (let x = 0; x < zone.w; x++) {
      const t = zone.tile(x, y);
      if (t === T.Void || t === T.Wall) continue;
      drawGround(g, zone, x, y, groundOf(zone, x, y, t));
    }
  }
  // Ombres portées au pied des murs.
  for (let y = 0; y < zone.h; y++) {
    for (let x = 0; x < zone.w; x++) {
      if (isWallish(zone.tile(x, y))) continue;
      if (isWallish(zone.tile(x, y - 1))) {
        const gr = g.createLinearGradient(0, y * TS, 0, y * TS + TS * 0.5);
        gr.addColorStop(0, 'rgba(0,0,0,0.55)');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr;
        g.fillRect(x * TS, y * TS, TS, TS * 0.5);
      }
      if (isWallish(zone.tile(x - 1, y))) {
        g.fillStyle = 'rgba(0,0,0,0.25)';
        g.fillRect(x * TS, y * TS, TS * 0.18, TS);
      }
    }
  }
  for (let y = 0; y < zone.h; y++) {
    for (let x = 0; x < zone.w; x++) {
      const t = zone.tile(x, y);
      if (t === T.Wall) drawWall(g, zone, x, y);
      else drawProp(g, zone, x, y, t);
    }
  }
  return c;
}

/** Sol à dessiner sous un meuble : celui des voisins. */
function groundOf(zone: Zone, x: number, y: number, t: T): T {
  const ground = [T.Floor, T.Tile, T.Wood, T.Snow, T.Ice, T.Carpet];
  if (ground.includes(t)) return t;
  if (t === T.Doorway) return zone.def.outdoor ? T.Snow : T.Floor;
  for (const [dx, dy] of [
    [-1, 0],
    [1, 0],
    [0, 1],
    [0, -1],
  ] as const) {
    const n = zone.tile(x + dx, y + dy);
    if (ground.includes(n)) return n;
  }
  return zone.def.outdoor ? T.Snow : T.Floor;
}

function noiseFill(g: Ctx2D, x: number, y: number, base: string, spots: string, amount: number, seed: number): void {
  g.fillStyle = base;
  g.fillRect(x * TS, y * TS, TS, TS);
  g.fillStyle = spots;
  for (let i = 0; i < amount; i++) {
    const rx = hash2(x * 7 + i, y * 13, seed) * TS;
    const ry = hash2(x * 11, y * 5 + i, seed + 1) * TS;
    const r = 0.6 + hash2(x + i, y - i, seed + 2) * 1.6;
    g.fillRect(x * TS + rx, y * TS + ry, r, r);
  }
}

function drawGround(g: Ctx2D, zone: Zone, x: number, y: number, t: T): void {
  const px = x * TS;
  const py = y * TS;
  const h = hash2(x, y, 3);
  switch (t) {
    case T.Snow: {
      noiseFill(g, x, y, h > 0.5 ? PAL.snow : PAL.snow2, 'rgba(255,255,255,0.35)', 10, 1);
      if (h > 0.82) {
        g.fillStyle = 'rgba(90,120,150,0.18)';
        g.beginPath();
        g.ellipse(px + TS * 0.5, py + TS * 0.5, TS * 0.4, TS * 0.18, h * 3, 0, Math.PI * 2);
        g.fill();
      }
      break;
    }
    case T.Ice: {
      noiseFill(g, x, y, h > 0.5 ? PAL.ice : PAL.ice2, 'rgba(220,245,255,0.25)', 6, 2);
      g.strokeStyle = 'rgba(200,235,255,0.22)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(px + hash2(x, y, 9) * TS, py);
      g.lineTo(px + hash2(x, y, 10) * TS, py + TS * 0.5);
      g.lineTo(px + hash2(x, y, 11) * TS, py + TS);
      g.stroke();
      break;
    }
    case T.Tile: {
      g.fillStyle = (x + y) % 2 === 0 ? PAL.tileA : PAL.tileB;
      g.fillRect(px, py, TS, TS);
      g.strokeStyle = 'rgba(0,0,0,0.25)';
      g.strokeRect(px + 0.5, py + 0.5, TS - 1, TS - 1);
      if (h > 0.85) {
        g.fillStyle = 'rgba(30,40,35,0.35)';
        g.fillRect(px + h * 20, py + 6, 10, 3);
      }
      break;
    }
    case T.Wood: {
      g.fillStyle = PAL.wood;
      g.fillRect(px, py, TS, TS);
      for (let i = 0; i < 4; i++) {
        g.fillStyle = hash2(x, y * 4 + i, 4) > 0.5 ? PAL.wood2 : PAL.wood3;
        g.fillRect(px, py + i * (TS / 4), TS, TS / 4 - 1);
        g.fillStyle = 'rgba(0,0,0,0.3)';
        const off = ((x * 3 + i * 7) % 4) * (TS / 4);
        g.fillRect(px + off, py + i * (TS / 4), 1, TS / 4);
      }
      break;
    }
    case T.Carpet: {
      g.fillStyle = PAL.carpet;
      g.fillRect(px, py, TS, TS);
      g.strokeStyle = PAL.carpet2;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(px + TS / 2, py + 6);
      g.lineTo(px + TS - 6, py + TS / 2);
      g.lineTo(px + TS / 2, py + TS - 6);
      g.lineTo(px + 6, py + TS / 2);
      g.closePath();
      g.stroke();
      break;
    }
    default:
      noiseFill(g, x, y, h > 0.5 ? PAL.floor : PAL.floor2, 'rgba(0,0,0,0.25)', 12, 5);
      g.strokeStyle = 'rgba(0,0,0,0.18)';
      g.strokeRect(px + 0.5, py + 0.5, TS - 1, TS - 1);
  }
  // Givre qui ronge les bords en intérieur.
  if (!zone.def.outdoor && hash2(x, y, 21) > 0.9) {
    g.fillStyle = 'rgba(190,225,245,0.12)';
    g.beginPath();
    g.arc(px + hash2(x, y, 22) * TS, py + hash2(x, y, 23) * TS, 6 + hash2(x, y, 24) * 10, 0, Math.PI * 2);
    g.fill();
  }
}

function drawWall(g: Ctx2D, zone: Zone, x: number, y: number): void {
  const px = x * TS;
  const py = y * TS;
  const below = zone.tile(x, y + 1);
  const faceVisible = !isWallish(below);
  const outdoor = zone.def.outdoor;
  g.fillStyle = outdoor ? PAL.stoneTop : PAL.wallTop;
  g.fillRect(px, py, TS, TS);
  // Liseré du chapeau.
  g.fillStyle = 'rgba(255,255,255,0.05)';
  g.fillRect(px, py, TS, 2);
  if (faceVisible) {
    const fh = TS * 0.55;
    const fy = py + TS - fh;
    g.fillStyle = outdoor ? PAL.stoneFace : PAL.wallFace;
    g.fillRect(px, fy, TS, fh);
    // Soubassement et lambris.
    g.fillStyle = outdoor ? 'rgba(0,0,0,0.25)' : PAL.wainscot;
    g.fillRect(px, py + TS - fh * 0.4, TS, fh * 0.4);
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(px, fy, TS, 2);
    if (!outdoor && hash2(x, y, 31) > 0.7) {
      // Givre qui coule le long du mur.
      g.fillStyle = 'rgba(200,235,255,0.28)';
      const fx = px + hash2(x, y, 32) * (TS - 8);
      g.beginPath();
      g.moveTo(fx, fy);
      g.lineTo(fx + 8, fy);
      g.lineTo(fx + 4, fy + fh * (0.5 + hash2(x, y, 33) * 0.5));
      g.closePath();
      g.fill();
    }
    if (outdoor) {
      g.strokeStyle = 'rgba(0,0,0,0.2)';
      for (let i = 1; i < 3; i++) {
        g.beginPath();
        g.moveTo(px, fy + (fh / 3) * i);
        g.lineTo(px + TS, fy + (fh / 3) * i);
        g.stroke();
      }
      g.fillStyle = 'rgba(240,248,255,0.5)';
      g.fillRect(px, fy - 3, TS, 4);
    }
  }
}
