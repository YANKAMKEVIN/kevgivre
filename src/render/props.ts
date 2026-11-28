import { hash2 } from '../core/rng';
import { T } from '../world/tiles';
import type { Zone } from '../world/zone';
import { isWallish, TS } from './bake';
import { PAL } from './palette';

type Ctx2D = CanvasRenderingContext2D;

export function drawProp(g: Ctx2D, zone: Zone, x: number, y: number, t: T): void {
  const px = x * TS;
  const py = y * TS;
  const cx = px + TS / 2;
  const cy = py + TS / 2;
  const shadow = (w: number, h: number): void => {
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.beginPath();
    g.ellipse(cx + 3, cy + 5, w, h, 0, 0, Math.PI * 2);
    g.fill();
  };
  switch (t) {
    case T.Bed: {
      shadow(TS * 0.45, TS * 0.42);
      g.fillStyle = PAL.iron;
      g.fillRect(px + 4, py + 2, TS - 8, TS - 4);
      g.fillStyle = PAL.sheet;
      g.fillRect(px + 6, py + 4, TS - 12, TS - 8);
      g.fillStyle = '#ffffff';
      g.fillRect(px + 8, py + 5, TS - 16, 8);
      g.fillStyle = 'rgba(120,140,160,0.35)';
      g.fillRect(px + 6, py + 16, TS - 12, 3);
      break;
    }
    case T.Table: {
      shadow(TS * 0.46, TS * 0.4);
      g.fillStyle = PAL.table;
      g.fillRect(px + 2, py + 3, TS - 4, TS - 6);
      g.fillStyle = 'rgba(255,255,255,0.07)';
      g.fillRect(px + 2, py + 3, TS - 4, 3);
      if (hash2(x, y, 41) > 0.6) {
        g.fillStyle = PAL.paper;
        g.fillRect(px + 8 + hash2(x, y, 42) * 10, py + 10, 10, 13);
      }
      break;
    }
    case T.Shelf: {
      g.fillStyle = PAL.shelf;
      g.fillRect(px, py + 2, TS, TS - 4);
      for (let i = 0; i < 6; i++) {
        const hue = hash2(x * 5 + i, y, 43);
        g.fillStyle = hue > 0.66 ? '#6b2b28' : hue > 0.33 ? '#2f4a3a' : '#5b5134';
        g.fillRect(px + 3 + i * 6, py + 6 + (i % 2) * 2, 5, TS - 16);
      }
      break;
    }
    case T.Crate:
      shadow(TS * 0.42, TS * 0.4);
      if (zone.id === 'chaufferie') {
        g.fillStyle = '#18161a';
        g.beginPath();
        g.arc(cx, cy, TS * 0.46, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = 'rgba(255,255,255,0.08)';
        for (let i = 0; i < 8; i++) g.fillRect(px + hash2(x, i, 44) * TS, py + hash2(i, y, 45) * TS, 3, 2);
      } else {
        g.fillStyle = PAL.crate;
        g.fillRect(px + 3, py + 3, TS - 6, TS - 6);
        g.strokeStyle = 'rgba(0,0,0,0.4)';
        g.strokeRect(px + 5.5, py + 5.5, TS - 11, TS - 11);
        g.beginPath();
        g.moveTo(px + 6, py + 6);
        g.lineTo(px + TS - 6, py + TS - 6);
        g.stroke();
      }
      break;
    case T.Pillar: {
      shadow(TS * 0.45, TS * 0.45);
      const gr = g.createRadialGradient(cx - 5, cy - 5, 2, cx, cy, TS * 0.48);
      gr.addColorStop(0, '#8b97a3');
      gr.addColorStop(1, '#2b333c');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(cx, cy, TS * 0.44, 0, Math.PI * 2);
      g.fill();
      break;
    }
    case T.Machine: {
      const gr = g.createRadialGradient(cx, cy, 2, cx, cy, TS * 0.7);
      gr.addColorStop(0, '#5a3a2a');
      gr.addColorStop(1, '#1d1512');
      g.fillStyle = gr;
      g.fillRect(px, py, TS, TS);
      g.strokeStyle = 'rgba(255,140,60,0.25)';
      g.strokeRect(px + 2.5, py + 2.5, TS - 5, TS - 5);
      for (let i = 0; i < 3; i++) {
        g.fillStyle = '#3b2c25';
        g.beginPath();
        g.arc(px + 8 + i * 12, py + 8, 2.5, 0, Math.PI * 2);
        g.fill();
      }
      break;
    }
    case T.Pew:
      shadow(TS * 0.5, TS * 0.3);
      g.fillStyle = PAL.pew;
      g.fillRect(px, py + 8, TS, TS - 16);
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.fillRect(px, py + 8, TS, 5);
      break;
    case T.Tree: {
      shadow(TS * 0.5, TS * 0.5);
      for (let i = 3; i >= 1; i--) {
        g.fillStyle = i === 3 ? '#0e1f1d' : i === 2 ? '#183330' : '#25463f';
        g.beginPath();
        g.arc(cx, cy, (TS * 0.18 * i) / 1.1 + 4, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = 'rgba(235,245,255,0.75)';
      for (let i = 0; i < 6; i++) {
        g.beginPath();
        g.arc(
          cx + (hash2(x, i, 51) - 0.5) * TS * 0.7,
          cy + (hash2(i, y, 52) - 0.5) * TS * 0.7,
          3 + hash2(x + i, y, 53) * 3,
          0,
          Math.PI * 2,
        );
        g.fill();
      }
      break;
    }
    case T.Car:
      shadow(TS * 0.5, TS * 0.42);
      g.fillStyle = '#2a2f36';
      g.fillRect(px, py + 5, TS, TS - 10);
      g.fillStyle = '#7d8a96';
      g.fillRect(px + 4, py + 9, TS - 8, TS - 18);
      g.fillStyle = 'rgba(235,245,255,0.8)';
      g.fillRect(px + 2, py + 5, TS - 4, 5);
      break;
    case T.Water: {
      g.fillStyle = '#9fc3d8';
      g.fillRect(px, py, TS, TS);
      g.strokeStyle = 'rgba(255,255,255,0.4)';
      g.beginPath();
      g.moveTo(px + 4, py + hash2(x, y, 61) * TS);
      g.lineTo(px + TS - 4, py + hash2(x, y, 62) * TS);
      g.stroke();
      g.strokeStyle = '#5d6b78';
      g.lineWidth = 3;
      g.strokeRect(px + 1.5, py + 1.5, TS - 3, TS - 3);
      g.lineWidth = 1;
      break;
    }
    case T.Gate:
      g.fillStyle = 'rgba(0,0,0,0.3)';
      g.fillRect(px, py + TS * 0.55, TS, 6);
      g.fillStyle = '#1d2228';
      for (let i = 0; i < 4; i++) g.fillRect(px + 4 + i * 10, py + 6, 3, TS - 10);
      g.fillRect(px, py + 10, TS, 3);
      g.fillRect(px, py + TS - 12, TS, 3);
      g.fillStyle = 'rgba(235,245,255,0.7)';
      g.fillRect(px, py + 8, TS, 2);
      break;
    case T.Lamppost:
      shadow(TS * 0.25, TS * 0.25);
      g.fillStyle = '#1b2026';
      g.beginPath();
      g.arc(cx, cy, 7, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#3a434c';
      g.beginPath();
      g.arc(cx, cy, 4, 0, Math.PI * 2);
      g.fill();
      break;
    case T.Rubble:
      for (let i = 0; i < 6; i++) {
        g.fillStyle = i % 2 ? '#4b525a' : '#30363c';
        g.fillRect(px + hash2(x, i, 71) * (TS - 10), py + hash2(i, y, 72) * (TS - 10), 8 + hash2(x, y + i, 73) * 6, 6);
      }
      break;
    case T.Pipe:
      g.fillStyle = '#3d4248';
      g.fillRect(px + TS * 0.3, py, TS * 0.4, TS);
      g.fillStyle = 'rgba(255,255,255,0.12)';
      g.fillRect(px + TS * 0.33, py, 3, TS);
      g.fillStyle = '#5a3a2a';
      g.fillRect(px + TS * 0.25, py + TS * 0.4, TS * 0.5, 6);
      break;
    case T.Doorway: {
      g.fillStyle = 'rgba(0,0,0,0.3)';
      const vertical = isWallish(zone.tile(x - 1, y)) && isWallish(zone.tile(x + 1, y));
      if (vertical) {
        g.fillRect(px, py, 4, TS);
        g.fillRect(px + TS - 4, py, 4, TS);
      } else {
        g.fillRect(px, py, TS, 4);
        g.fillRect(px, py + TS - 4, TS, 4);
      }
      break;
    }
    default:
      break;
  }
}
