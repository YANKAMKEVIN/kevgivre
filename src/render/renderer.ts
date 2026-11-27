import { clamp, lerp } from '../core/math';
import { ENEMIES } from '../sim/enemies';
import type { Game } from '../sim/game';
import { lightRadius } from '../sim/player';
import { entActive, hasFlag } from '../sim/world';
import { T } from '../world/tiles';
import type { ZoneId } from '../world/types';
import { bakeZone, makeCanvas, TS } from './bake';
import { Fx, Weather } from './fx';
import { LightLayer, type Light } from './light';
import { drawEnemy, drawEntity, drawPlayer } from './sprites';

const POWERED: ReadonlySet<ZoneId> = new Set(['pavillon', 'soins', 'enfants', 'chaufferie', 'labo']);

/** Rendu Canvas 2D du jeu : décor précalculé, entités, lumière, post-traitement. */
export class Renderer {
  readonly g: CanvasRenderingContext2D;
  readonly fx = new Fx();
  private baked = new Map<ZoneId, HTMLCanvasElement>();
  private light = new LightLayer();
  private weather = new Weather(160);
  private grain: HTMLCanvasElement;
  private camX = 0;
  private camY = 0;
  private camZone = '';
  w = 1;
  h = 1;
  ppt = 48;
  dpr = 1;
  /** Part basse de l'écran masquée par les commandes tactiles (0 → 1) : la caméra peut dépasser le bord de la carte d'autant. */
  bottomPad = 0;
  /** Coin haut-gauche de la vue (en cases), mis à jour à chaque image. */
  viewX = 0;
  viewY = 0;
  /** Qualité réduite (téléphones modestes) : lumière plus grossière, moins d'effets. */
  low = false;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.g = canvas.getContext('2d', { alpha: false }) as CanvasRenderingContext2D;
    this.grain = makeCanvas(160, 160);
    const gg = this.grain.getContext('2d') as CanvasRenderingContext2D;
    const img = gg.createImageData(160, 160);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.random() * 255;
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    gg.putImageData(img, 0, 0);
  }

  resize(cssW: number, cssH: number): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, this.low ? 1.25 : 2);
    this.w = Math.floor(cssW * this.dpr);
    this.h = Math.floor(cssH * this.dpr);
    this.canvas.width = this.w;
    this.canvas.height = this.h;
    // Environ 15 cases de large sur ordinateur, 9 sur un téléphone en portrait.
    const perTile = Math.min(cssW / (cssW < cssH ? 9.5 : 15), cssH / 10);
    this.ppt = clamp(perTile, 30, 96) * this.dpr;
    this.light.resize(this.w, this.h, this.low ? 0.33 : 0.5);
  }

  /** Position écran (px CSS) d'un point du monde. */
  toScreen(x: number, y: number): { x: number; y: number } {
    return { x: ((x - this.viewX) * this.ppt) / this.dpr, y: ((y - this.viewY) * this.ppt) / this.dpr };
  }

  /** Oublie les décors précalculés (changement de qualité). */
  invalidate(): void {
    this.baked.clear();
  }

  private bakedFor(id: ZoneId, game: Game): HTMLCanvasElement {
    let c = this.baked.get(id);
    if (!c) {
      c = bakeZone(game.zone);
      this.baked.set(id, c);
    }
    return c;
  }

  /** Lumières de la scène. */
  private lights(game: Game, t: number): Light[] {
    const s = game.s;
    const p = s.p;
    const flick = 1 + Math.sin(t * 13) * 0.03 + Math.sin(t * 7.3) * 0.03;
    const out: Light[] = [
      {
        x: p.x,
        y: p.y,
        r: lightRadius(p.oil) * flick,
        power: p.oil > 0 ? 1 : 0.7,
        tint: p.oil > 0 ? '255,170,80' : null,
        cacheKey: null,
      },
    ];
    for (const e of game.zone.ents) {
      if (!entActive(s, e)) continue;
      if (e.def.k === 'stove' || e.def.k === 'brazier') {
        out.push({
          x: e.x + 0.5,
          y: e.y + 0.5,
          r: 3.6 + Math.sin(t * 9 + e.x) * 0.15,
          power: 0.95,
          tint: '255,120,50',
          cacheKey: e.key,
        });
      }
    }
    if (game.zone.id === 'chaufferie') {
      for (const m of this.machineCenters(game))
        out.push({ x: m.x, y: m.y, r: 4.5, power: 0.9, tint: '255,110,40', cacheKey: `m${m.x},${m.y}` });
    }
    for (const f of s.fires)
      out.push({ x: f.x, y: f.y, r: 4.2 * Math.min(1, f.t), power: 1, tint: '255,120,40', cacheKey: null });
    for (const pr of s.projectiles) {
      if (pr.kind === 'flare') out.push({ x: pr.x, y: pr.y, r: 3, power: 1, tint: '255,100,60', cacheKey: null });
    }
    for (const fl of this.fx.flashes) out.push({ x: fl.x, y: fl.y, r: fl.r, power: 1, tint: '255,220,160', cacheKey: null });
    for (const e of s.enemies[s.zone] ?? []) {
      if ((e.type === 'cristal' || e.type === 'mere') && e.mode !== 'dead')
        out.push({ x: e.x, y: e.y, r: e.type === 'mere' ? 5 : 2.6, power: 0.8, tint: '120,200,255', cacheKey: null });
      if (e.type === 'docteur' && e.mode !== 'dead')
        out.push({ x: e.x, y: e.y, r: 3.2, power: 0.85, tint: '150,215,255', cacheKey: null });
      if (e.type === 'chauffeur' && e.mode !== 'dead')
        out.push({ x: e.x, y: e.y, r: 2.5, power: 0.7, tint: '255,120,40', cacheKey: null });
    }
    return out;
  }

  private machineCache: Array<{ x: number; y: number }> | null = null;
  private machineCenters(game: Game): Array<{ x: number; y: number }> {
    if (this.machineCache) return this.machineCache;
    const z = game.zone;
    const pts: Array<{ x: number; y: number }> = [];
    for (let y = 0; y < z.h; y += 2)
      for (let x = 0; x < z.w; x += 2) if (z.tile(x, y) === T.Machine) pts.push({ x: x + 0.5, y: y + 0.5 });
    this.machineCache = pts;
    return pts;
  }

  render(game: Game, t: number, dt: number): void {
    const g = this.g;
    const s = game.s;
    const zone = game.zone;
    this.fx.step(dt);
    if (this.camZone !== s.zone) {
      this.camZone = s.zone;
      this.machineCache = null;
      this.camX = s.p.x;
      this.camY = s.p.y;
    }
    // Caméra : suit Élise, avec une légère avance dans la direction du regard.
    const lead = s.p.aiming ? 1.6 : 0.6;
    this.camX = lerp(this.camX, s.p.x + Math.cos(s.p.angle) * lead, Math.min(1, dt * 5));
    this.camY = lerp(this.camY, s.p.y + Math.sin(s.p.angle) * lead, Math.min(1, dt * 5));
    const viewW = this.w / this.ppt;
    const viewH = this.h / this.ppt;
    const sh = this.fx.offset(t);
    let cx = this.camX - viewW / 2 + sh.x;
    let cy = this.camY - viewH / 2 + sh.y;
    if (zone.w > viewW) cx = clamp(cx, 0, zone.w - viewW);
    else cx = (zone.w - viewW) / 2;
    const pad = viewH * this.bottomPad;
    cy += pad / 2;
    if (zone.h > viewH - pad) cy = clamp(cy, 0, zone.h - viewH + pad);
    else cy = (zone.h - viewH + pad) / 2;
    this.viewX = cx;
    this.viewY = cy;

    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#020407';
    g.fillRect(0, 0, this.w, this.h);
    const k = this.ppt / TS;
    g.setTransform(k, 0, 0, k, -cx * this.ppt, -cy * this.ppt);
    g.imageSmoothingEnabled = true;
    g.drawImage(this.bakedFor(s.zone, game), 0, 0);

    for (const e of zone.ents) if (entActive(s, e)) drawEntity(g, s, e, t);
    const enemies = s.enemies[s.zone] ?? [];
    for (const e of enemies) if (e.mode === 'down' || e.mode === 'dormant') drawEnemy(g, e, t);
    for (const f of s.fires) this.drawFire(g, f.x, f.y, f.r, t);
    drawPlayer(g, s.p, t);
    for (const e of enemies) if (e.mode !== 'down' && e.mode !== 'dormant') drawEnemy(g, e, t);
    for (const pr of s.projectiles) {
      g.fillStyle = pr.kind === 'flare' ? '#ff7a4a' : '#d8f4ff';
      g.beginPath();
      g.arc(pr.x * TS, pr.y * TS, pr.kind === 'flare' ? 5 : 4, 0, Math.PI * 2);
      g.fill();
    }
    this.fx.draw(g);
    // Indicateur de charge du Chauffeur.
    for (const e of enemies) {
      if (e.mode === 'windup' && ENEMIES[e.type].boss) {
        g.strokeStyle = 'rgba(255,90,60,0.6)';
        g.lineWidth = 3;
        g.beginPath();
        g.arc(e.x * TS, e.y * TS, ENEMIES[e.type].r * TS * 1.4, 0, Math.PI * 2);
        g.stroke();
      }
    }

    // Obscurité.
    g.setTransform(1, 0, 0, 1, 0, 0);
    const lights = this.lights(game, t);
    const powered = hasFlag(s, 'courant') && POWERED.has(s.zone);
    const ambient = zone.def.outdoor ? 0.13 : powered ? 0.2 : s.zone === 'chaufferie' ? 0.1 : 0.05;
    const version = `${Object.keys(s.flags).length}`;
    this.light.render(s, zone, lights, zone.def.dark, ambient, cx, cy, this.ppt, version);
    g.drawImage(this.light.canvas, 0, 0, this.w, this.h);
    LightLayer.glows(g, lights, cx, cy, this.ppt);

    this.weather.draw(g, this.w, this.h, t, cx, cy, zone.def.outdoor);
    this.post(game, t);
  }

  private drawFire(g: CanvasRenderingContext2D, x: number, y: number, r: number, t: number): void {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + t * 2;
      const d = r * 0.5 * (0.6 + Math.sin(t * 9 + i) * 0.3);
      g.fillStyle = i % 2 ? 'rgba(255,170,60,0.8)' : 'rgba(255,90,30,0.7)';
      g.beginPath();
      g.arc((x + Math.cos(a) * d) * TS, (y + Math.sin(a) * d) * TS, 7 + Math.sin(t * 13 + i) * 3, 0, Math.PI * 2);
      g.fill();
    }
  }

  /** Vignettage, grain, givre sur l'écran, flash de douleur. */
  private post(game: Game, t: number): void {
    const g = this.g;
    const { w, h } = this;
    const p = game.s.p;
    const vg = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.65)');
    g.fillStyle = vg;
    g.fillRect(0, 0, w, h);
    if (p.cold > 45) {
      const k = clamp((p.cold - 45) / 55, 0, 1);
      const fg = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * (0.55 - k * 0.2), w / 2, h / 2, Math.max(w, h) * 0.7);
      fg.addColorStop(0, 'rgba(200,235,255,0)');
      fg.addColorStop(1, `rgba(200,235,255,${0.55 * k})`);
      g.fillStyle = fg;
      g.fillRect(0, 0, w, h);
    }
    const danger = p.hp < 30 ? (0.5 + Math.sin(t * 6) * 0.5) * 0.35 : 0;
    const hurt = Math.max(this.fx.hurt * 0.5, danger);
    if (hurt > 0) {
      const rg = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.7);
      rg.addColorStop(0, 'rgba(120,10,20,0)');
      rg.addColorStop(1, `rgba(120,10,20,${hurt})`);
      g.fillStyle = rg;
      g.fillRect(0, 0, w, h);
    }
    if (!this.low) {
      g.globalAlpha = 0.05;
      g.globalCompositeOperation = 'overlay';
      const ox = Math.floor(Math.random() * 160);
      const oy = Math.floor(Math.random() * 160);
      const pat = g.createPattern(this.grain, 'repeat');
      if (pat) {
        g.save();
        g.translate(-ox, -oy);
        g.fillStyle = pat;
        g.fillRect(0, 0, w + 160, h + 160);
        g.restore();
      }
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = 1;
    }
  }
}
