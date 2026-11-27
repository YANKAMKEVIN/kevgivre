import { ZONE_DEFS } from '../data/zones';
import type { GameState } from '../sim/types';
import { getZone, lockOpen } from '../sim/world';
import { isGroundTile, isSolidTile, T } from '../world/tiles';
import type { ZoneId } from '../world/types';

/**
 * Plan de la zone dessiné à partir des cases découvertes, à la manière d'un
 * relevé à l'encre : murs, portes ouvertes ou fermées, poêles, sorties, Élise.
 */
export function drawMap(canvas: HTMLCanvasElement, s: GameState, id: ZoneId, maxW: number, maxH: number): void {
  const z = getZone(id);
  const cell = Math.max(4, Math.floor(Math.min(maxW / z.w, maxH / z.h)));
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = z.w * cell * dpr;
  canvas.height = z.h * cell * dpr;
  canvas.style.width = `${z.w * cell}px`;
  canvas.style.height = `${z.h * cell}px`;
  const g = canvas.getContext('2d');
  if (!g) return;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = '#e8dfc8';
  g.fillRect(0, 0, z.w * cell, z.h * cell);
  const ex = s.explored[id] ?? '';
  const seen = (x: number, y: number): boolean => ex.charCodeAt(y * z.w + x) === 49;
  for (let y = 0; y < z.h; y++) {
    for (let x = 0; x < z.w; x++) {
      if (!seen(x, y)) continue;
      const t = z.tile(x, y);
      if (t === T.Wall || t === T.Void) g.fillStyle = '#2b2a2c';
      else if (t === T.Water) g.fillStyle = '#8fb2c4';
      else if (isSolidTile(t)) g.fillStyle = '#a69b86';
      else if (isGroundTile(t)) g.fillStyle = ZONE_DEFS[id].outdoor ? '#f4f1ea' : '#d7cdb5';
      else g.fillStyle = '#cfc4ab';
      g.fillRect(x * cell, y * cell, cell, cell);
    }
  }
  // Hachures sur l'inconnu, pour l'effet « carte incomplète ».
  g.strokeStyle = 'rgba(80,60,40,0.12)';
  g.lineWidth = 1;
  g.beginPath();
  for (let i = -z.h; i < z.w; i += 2) {
    g.moveTo(i * cell, 0);
    g.lineTo((i + z.h) * cell, z.h * cell);
  }
  g.stroke();
  const dot = (x: number, y: number, color: string, r = 0.38): void => {
    g.fillStyle = color;
    g.beginPath();
    g.arc((x + 0.5) * cell, (y + 0.5) * cell, cell * r, 0, Math.PI * 2);
    g.fill();
  };
  for (const e of z.ents) {
    if (!seen(e.x, e.y)) continue;
    const d = e.def;
    if (d.k === 'stove') dot(e.x, e.y, '#d2691e', 0.5);
    else if (d.k === 'exit') {
      g.fillStyle = lockOpen(s, e, d.lock) ? '#3d7a4a' : '#8e2a2a';
      g.fillRect(e.x * cell, e.y * cell, cell, cell);
    } else if (d.k === 'door') {
      g.fillStyle = lockOpen(s, e, d.lock) ? '#6e8f74' : '#a33a32';
      g.fillRect(e.x * cell + 1, e.y * cell + 1, cell - 2, cell - 2);
    } else if (
      (d.k === 'item' || d.k === 'doc' || d.k === 'photo') &&
      !s.taken[e.key] &&
      !(d.k === 'doc' && s.docs.includes(d.doc))
    ) {
      dot(e.x, e.y, '#7a5b2e', 0.22);
    }
  }
  if (s.zone === id) {
    g.save();
    g.translate(s.p.x * cell, s.p.y * cell);
    g.rotate(s.p.angle);
    g.fillStyle = '#c0392b';
    g.beginPath();
    g.moveTo(cell * 0.8, 0);
    g.lineTo(-cell * 0.5, cell * 0.45);
    g.lineTo(-cell * 0.5, -cell * 0.45);
    g.closePath();
    g.fill();
    g.restore();
  }
  g.strokeStyle = '#5a4a36';
  g.lineWidth = 2;
  g.strokeRect(1, 1, z.w * cell - 2, z.h * cell - 2);
}

/** Zones déjà visitées, dans l'ordre du sanatorium. */
export function visitedZones(s: GameState): ZoneId[] {
  return (Object.keys(ZONE_DEFS) as ZoneId[]).filter((id) => id === s.zone || (s.explored[id] ?? '').includes('1'));
}
