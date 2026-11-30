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
  toScreen(x: number, y: number, out: { x: number; y: number } = { x: 0, y: 0 }): { x: number; y: number } {
    out.x = ((x - this.viewX) * this.ppt) / this.dpr;
    out.y = ((y - this.viewY) * this.ppt) / this.dpr;
    return out;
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

  /** Lumières de la scène, tirées d'un réservoir réutilisé d'une image à l'autre. */
  private lightPool: Light[] = [];
  private lightList: Light[] = [];
  private pushLight(x: number, y: number, r: number, power: number, tint: string | null, cacheKey: string | null): void {
    const i = this.lightList.length;
    const l = (this.lightPool[i] ??= { x: 0, y: 0, r: 0, power: 0, tint: null, cacheKey: null });
    l.x = x;
    l.y = y;
    l.r = r;
    l.power = power;
    l.tint = tint;
    l.cacheKey = cacheKey;
    this.lightList.push(l);
  }

  private lights(game: Game, t: number): Light[] {
    const s = game.s;
    const p = s.p;
    this.lightList.length = 0;
    const flick = 1 + Math.sin(t * 13) * 0.03 + Math.sin(t * 7.3) * 0.03;
    this.pushLight(p.x, p.y, lightRadius(p.oil) * flick, p.oil > 0 ? 1 : 0.7, p.oil > 0 ? '255,170,80' : null, null);
    for (const e of game.zone.ents) {
      if (!entActive(s, e)) continue;
      if (e.def.k === 'stove' || e.def.k === 'brazier')
        this.pushLight(e.x + 0.5, e.y + 0.5, 3.6 + Math.sin(t * 9 + e.x) * 0.15, 0.95, '255,120,50', e.key);
    }
    if (game.zone.id === 'chaufferie') {
      for (const m of this.machineCenters(game)) this.pushLight(m.x, m.y, 4.5, 0.9, '255,110,40', m.key);
    }
    for (const f of s.fires) this.pushLight(f.x, f.y, 4.2 * Math.min(1, f.t), 1, '255,120,40', null);
    for (const pr of s.projectiles) if (pr.kind === 'flare') this.pushLight(pr.x, pr.y, 3, 1, '255,100,60', null);
    for (const fl of this.fx.flashes) this.pushLight(fl.x, fl.y, fl.r, 1, '255,220,160', null);
    for (const e of s.enemies[s.zone] ?? []) {
      if (e.mode === 'dead') continue;
      if (e.type === 'cristal' || e.type === 'mere')
        this.pushLight(e.x, e.y, e.type === 'mere' ? 5 : 2.6, 0.8, '120,200,255', null);
      else if (e.type === 'docteur') this.pushLight(e.x, e.y, 3.2, 0.85, '150,215,255', null);
      else if (e.type === 'chauffeur') this.pushLight(e.x, e.y, 2.5, 0.7, '255,120,40', null);
    }
    return this.lightList;
  }

  private machineCache: Array<{ x: number; y: number; key: string }> | null = null;
  private machineCenters(game: Game): Array<{ x: number; y: number; key: string }> {
    if (this.machineCache) return this.machineCache;
    const z = game.zone;
    const pts: Array<{ x: number; y: number; key: string }> = [];
    for (let y = 0; y < z.h; y += 2)
      for (let x = 0; x < z.w; x += 2)
        if (z.tile(x, y) === T.Machine) pts.push({ x: x + 0.5, y: y + 0.5, key: `m${x + 0.5},${y + 0.5}` });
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
    // Les polygones des lumières fixes changent quand une porte s'ouvre (un drapeau de plus).
    let version = 0;
    for (const f in s.flags) if (f) version++;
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

  /** Dégradé de vignettage et motif de grain, créés une fois (recréés si la taille change). */
  private vignette: CanvasGradient | null = null;
  private vignetteW = 0;
  private vignetteH = 0;
  private grainPattern: CanvasPattern | null = null;

  /** Vignettage, grain, givre sur l'écran, flash de douleur. */
  private post(game: Game, t: number): void {
    const g = this.g;
    const { w, h } = this;
    const p = game.s.p;
    if (!this.vignette || this.vignetteW !== w || this.vignetteH !== h) {
      const vg = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, 'rgba(0,0,0,0.65)');
      this.vignette = vg;
      this.vignetteW = w;
      this.vignetteH = h;
    }
    g.fillStyle = this.vignette;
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
      g.globalCompositeOperation = 'source-over'; // EXPÉRIENCE TEMPORAIRE
      const ox = Math.floor(Math.random() * 160);
      const oy = Math.floor(Math.random() * 160);
      const pat = (this.grainPattern ??= g.createPattern(this.grain, 'repeat'));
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
