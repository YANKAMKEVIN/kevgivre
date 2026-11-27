import type { GameState } from '../sim/types';
import { castRay } from '../sim/world';
import type { Zone } from '../world/zone';
import { makeCanvas, TS } from './bake';

export interface Light {
  x: number;
  y: number;
  r: number;
  /** 0 → 1 : intensité au centre. */
  power: number;
  /** Lumière chaude ajoutée en mode additif (CSS rgba sans alpha final). */
  tint: string | null;
  /** Clé de cache du polygone (lumières fixes) ; null = recalculé à chaque image. */
  cacheKey: string | null;
}

/**
 * Polygone de visibilité (lancer de rayons sur la grille). `out` permet de réutiliser
 * un tampon (lumières mobiles recalculées à chaque image) au lieu d'en allouer un.
 */
export function visibility(
  s: GameState,
  zone: Zone,
  x: number,
  y: number,
  r: number,
  rays: number,
  out: Float32Array = new Float32Array(rays * 2),
): Float32Array {
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2;
    // Petit dépassement pour éclairer la face des murs.
    const d = Math.min(r, castRay(s, zone, x, y, a, r) + 0.35);
    out[i * 2] = x + Math.cos(a) * d;
    out[i * 2 + 1] = y + Math.sin(a) * d;
  }
  return out;
}

const DYNAMIC_RAYS = 140;

/**
 * Calque d'obscurité : un voile sombre percé par les lumières, calculé à
 * résolution réduite pour le mobile, puis étiré sur l'écran.
 */
export class LightLayer {
  readonly canvas: HTMLCanvasElement;
  private readonly g: CanvasRenderingContext2D;
  private cache = new Map<string, Float32Array>();
  private cacheZone = '';
  private cacheVersion = -1;
  /** Tampons réutilisés pour les lumières mobiles (aucune allocation par image). */
  private scratch: Float32Array[] = [];

  constructor(private scale = 0.5) {
    this.canvas = makeCanvas(2, 2);
    this.g = this.canvas.getContext('2d') as CanvasRenderingContext2D;
  }

  resize(w: number, h: number, scale: number): void {
    this.scale = scale;
    const cw = Math.ceil(w * scale);
    const ch = Math.ceil(h * scale);
    if (this.canvas.width !== cw || this.canvas.height !== ch) {
      this.canvas.width = cw;
      this.canvas.height = ch;
    }
  }

  /**
   * Dessine le calque. `camX`, `camY` : coin haut-gauche de la vue (en cases) ;
   * `ppt` : pixels écran par case.
   */
  render(
    s: GameState,
    zone: Zone,
    lights: Light[],
    dark: string,
    ambient: number,
    camX: number,
    camY: number,
    ppt: number,
    version: number,
  ): void {
    if (this.cacheZone !== zone.id || this.cacheVersion !== version) {
      this.cache.clear();
      this.cacheZone = zone.id;
      this.cacheVersion = version;
    }
    const g = this.g;
    const k = ppt * this.scale;
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    g.globalAlpha = 1 - ambient;
    g.fillStyle = dark;
    g.fillRect(0, 0, this.canvas.width, this.canvas.height);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'destination-out';
    let dyn = 0;
    for (const l of lights) {
      const sx = (l.x - camX) * k;
      const sy = (l.y - camY) * k;
      const sr = l.r * k;
      if (sx < -sr || sy < -sr || sx > this.canvas.width + sr || sy > this.canvas.height + sr) continue;
      let poly: Float32Array | undefined;
      if (l.cacheKey) {
        poly = this.cache.get(l.cacheKey);
        if (!poly) {
          poly = visibility(s, zone, l.x, l.y, l.r, 96);
          this.cache.set(l.cacheKey, poly);
        }
      } else {
        const buf = (this.scratch[dyn] ??= new Float32Array(DYNAMIC_RAYS * 2));
        dyn++;
        poly = visibility(s, zone, l.x, l.y, l.r, DYNAMIC_RAYS, buf);
      }
      const gr = g.createRadialGradient(sx, sy, 0, sx, sy, sr);
      gr.addColorStop(0, `rgba(0,0,0,${l.power})`);
      gr.addColorStop(0.55, `rgba(0,0,0,${l.power * 0.75})`);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.beginPath();
      for (let i = 0; i < poly.length; i += 2) {
        const px = ((poly[i] as number) - camX) * k;
        const py = ((poly[i + 1] as number) - camY) * k;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.closePath();
      g.fill();
    }
    g.globalCompositeOperation = 'source-over';
  }

  /** Lueurs colorées additives (lanterne, feu). */
  static glows(g: CanvasRenderingContext2D, lights: Light[], camX: number, camY: number, ppt: number): void {
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const l of lights) {
      if (!l.tint) continue;
      const sx = (l.x - camX) * ppt;
      const sy = (l.y - camY) * ppt;
      const sr = l.r * ppt * 0.9;
      const gr = g.createRadialGradient(sx, sy, 0, sx, sy, sr);
      gr.addColorStop(0, `rgba(${l.tint},${0.22 * l.power})`);
      gr.addColorStop(1, `rgba(${l.tint},0)`);
      g.fillStyle = gr;
      g.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
    }
    g.restore();
  }
}

export const TILE_PX = TS;
