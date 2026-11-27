import { ITEMS, WEAPONS } from '../data/items';
import { ZONE_DEFS } from '../data/zones';
import { ENEMIES } from '../sim/enemies';
import type { Game } from '../sim/game';
import type { Interaction } from '../sim/interact';
import type { ZoneId } from '../world/types';
import { art, button, h } from './dom';

interface Toast {
  el: HTMLElement;
  t: number;
}

/** Libellé de l'état de santé, à la manière d'un carnet médical. */
export function healthLabel(hp: number): { text: string; cls: string } {
  if (hp >= 70) return { text: 'Bien', cls: 'ok' };
  if (hp >= 40) return { text: 'Prudence', cls: 'warn' };
  if (hp >= 15) return { text: 'Danger', cls: 'bad' };
  return { text: 'Agonie', cls: 'bad' };
}

/**
 * Affichage tête haute : état d'Élise, froid, huile, arme, invite d'action,
 * messages, barre de boss, carton de zone et commandes tactiles.
 */
export class Hud {
  readonly el: HTMLElement;
  private hp: HTMLElement;
  private hpBar: HTMLElement;
  private cold: HTMLElement;
  private oil: HTMLElement;
  private weapon: HTMLElement;
  private ammo: HTMLElement;
  private prompt: HTMLElement;
  private log: HTMLElement;
  private boss: HTMLElement;
  private bossName: HTMLElement;
  private bossBar: HTMLElement;
  private card: HTMLElement;
  private cardT = 0;
  private toasts: Toast[] = [];
  private last = new Map<HTMLElement, string>();
  readonly touch: HTMLElement;

  constructor(onPause: () => void, onBag: () => void, onMap: () => void) {
    this.hp = h('div.vital-label', { 'data-testid': 'hp' });
    this.hpBar = h('div.ecg');
    this.cold = h('i');
    this.oil = h('i');
    this.weapon = h('div.weapon-name', { 'data-testid': 'weapon' });
    this.ammo = h('div.weapon-ammo', { 'data-testid': 'ammo' });
    this.prompt = h('div.prompt', { 'data-testid': 'prompt' });
    this.log = h('div.log', { 'aria-live': 'polite' });
    this.bossName = h('div.boss-name');
    this.bossBar = h('i');
    this.boss = h('div.boss', {}, this.bossName, h('div.boss-track', {}, this.bossBar));
    this.card = h('div.zone-card', { 'data-testid': 'zone-card' });
    this.touch = h(
      'div.touch',
      {},
      h('div.stick-zone', { 'data-testid': 'stick-zone' }, h('div.stick-base', {}, h('div.stick-knob'))),
      h(
        'div.pad',
        {},
        h('button.tbtn.t-aim', { 'data-testid': 'btn-aim', 'aria-label': 'Viser' }, 'Viser'),
        h('button.tbtn.t-fire', { 'data-testid': 'btn-fire', 'aria-label': 'Tirer' }, 'Tirer'),
        h('button.tbtn.t-action', { 'data-testid': 'btn-action', 'aria-label': 'Action' }, 'Action'),
        h('button.tbtn.t-reload', { 'data-testid': 'btn-reload', 'aria-label': 'Recharger' }, 'Rech.'),
        h('button.tbtn.t-flare', { 'data-testid': 'btn-flare', 'aria-label': 'Fusée' }, 'Fusée'),
      ),
      h(
        'div.tbar',
        {},
        h('button.tbtn.t-small', { 'data-testid': 'btn-bag' }, 'Sac'),
        h('button.tbtn.t-small', { 'data-testid': 'btn-map' }, 'Carte'),
      ),
    );
    const vitals = h(
      'div.vitals',
      {},
      h('div.vital-head', {}, h('span.vital-cap', {}, 'État'), this.hp),
      this.hpBar,
      h('div.meter.cold', { title: 'Froid' }, h('span', {}, 'Froid'), h('b', {}, this.cold)),
      h('div.meter.oil', { title: 'Huile de la lanterne' }, h('span', {}, 'Huile'), h('b', {}, this.oil)),
    );
    const top = h(
      'div.hud-top',
      {},
      vitals,
      h(
        'div.hud-right',
        {},
        h('div.weapon', {}, this.weapon, this.ammo),
        h(
          'div.hud-buttons',
          {},
          button('Sac', onBag, 'ghost small', 'bag'),
          button('Carte', onMap, 'ghost small', 'map'),
          button('❚❚', onPause, 'ghost small', 'pause'),
        ),
      ),
    );
    this.el = h('div.hud', { 'data-testid': 'hud' }, top, this.boss, this.prompt, this.log, this.card, this.touch);
  }

  private set(el: HTMLElement, text: string): void {
    if (this.last.get(el) === text) return;
    this.last.set(el, text);
    el.textContent = text;
  }

  /** Largeur et classe écrites seulement si elles changent (évite d'invalider le style à chaque image). */
  private lastWidth = new Map<HTMLElement, string>();
  private lastClass = new Map<HTMLElement, string>();
  private width(el: HTMLElement, pct: number): void {
    const v = `${Math.round(pct)}%`;
    if (this.lastWidth.get(el) === v) return;
    this.lastWidth.set(el, v);
    el.style.width = v;
  }
  private cls(el: HTMLElement, v: string): void {
    if (this.lastClass.get(el) === v) return;
    this.lastClass.set(el, v);
    el.className = v;
  }

  message(text: string): void {
    const el = h('div.toast', {}, text);
    this.log.append(el);
    this.toasts.push({ el, t: 4.5 + text.length * 0.03 });
    while (this.toasts.length > 4) this.toasts.shift()?.el.remove();
  }

  zoneCard(id: ZoneId): void {
    const d = ZONE_DEFS[id];
    this.card.replaceChildren(art(d.art, 'zc-art'), h('div.zc-name', {}, d.name), h('div.zc-sub', {}, d.subtitle));
    this.card.classList.add('on');
    this.cardT = 4.2;
  }

  update(game: Game, it: Interaction | null, dt: number): void {
    const s = game.s;
    const p = s.p;
    const hl = healthLabel(p.hp);
    this.set(this.hp, hl.text);
    this.cls(this.hp, `vital-label ${hl.cls}`);
    this.cls(this.hpBar, `ecg ${hl.cls}`);
    this.width(this.cold, p.cold);
    this.cold.parentElement?.parentElement?.classList.toggle('alert', p.cold > 70);
    this.width(this.oil, p.oil);
    this.oil.parentElement?.parentElement?.classList.toggle('alert', p.oil < 15);
    this.set(this.weapon, ITEMS[p.weapon].name);
    const reloading = p.reloadT > 0 ? 'Recharge…' : game.ammoLabel();
    this.set(this.ammo, WEAPONS[p.weapon].ammo ? reloading : 'Corps à corps');
    this.set(this.prompt, it ? it.label : '');
    this.prompt.classList.toggle('on', !!it);

    const boss = (s.enemies[s.zone] ?? []).find((e) => ENEMIES[e.type].boss && e.mode !== 'dead' && e.mode !== 'dormant');
    this.boss.classList.toggle('on', !!boss);
    if (boss) {
      this.set(this.bossName, ENEMIES[boss.type].name);
      this.width(this.bossBar, Math.max(0, (boss.hp / boss.maxHp) * 100));
    }

    for (const t of this.toasts) {
      t.t -= dt;
      if (t.t < 0.6) t.el.classList.add('fade');
    }
    // Retrait en place : pas de nouveau tableau à chaque image.
    for (let i = this.toasts.length - 1; i >= 0; i--) {
      const t = this.toasts[i] as Toast;
      if (t.t > 0) continue;
      t.el.remove();
      this.toasts.splice(i, 1);
    }
    if (this.cardT > 0) {
      this.cardT -= dt;
      if (this.cardT <= 0) this.card.classList.remove('on');
    }
  }
}
