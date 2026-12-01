/**
 * Main fantôme des premiers gestes (voir sim/guide.ts) : au doigt, elle glisse sur le bâton puis
 * touche « Action », la cible reste éclairée et le reste de l'écran s'assombrit ; au clavier, seule
 * la consigne s'affiche. Rien ne prend les touchers (pointer-events: none) : on joue « à travers ».
 * Écrit dans le DOM seulement quand le geste à montrer change (aucune allocation par image).
 */
import { dist } from '../core/math';
import type { Profile } from '../save/save';
import type { Game } from '../sim/game';
import type { GameEvent } from '../sim/types';
import { GUIDE_DONE, guideProgress, guideStep, guideText, HAND_PATH, type GuideStep } from '../sim/guide';
import { h } from './dom';

const SVG = 'http://www.w3.org/2000/svg';

/**
 * Suites d'un toucher sur « Action » : document lu, objet ramassé, serrure, orgue, poêle, photo,
 * porte franchie ou message (porte fermée, objet examiné). Comptées seulement quand la main montre « Action ».
 */
const ACTS = new Set<GameEvent['t']>(['doc', 'pickup', 'code', 'organ', 'stove', 'photo', 'zone', 'msg']);

export class Coach {
  readonly el: HTMLElement;
  private readonly hand: SVGSVGElement;
  private readonly text: HTMLElement;
  private step: GuideStep | null = null;
  private touch = false;
  private x0 = 0;
  private y0 = 0;
  private walked = 0;
  private acted = false;

  constructor(private readonly save: () => void) {
    this.hand = document.createElementNS(SVG, 'svg');
    this.hand.setAttribute('viewBox', '0 0 64 64');
    this.hand.setAttribute('class', 'coach-hand');
    this.hand.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(SVG, 'path');
    path.setAttribute('d', HAND_PATH);
    this.hand.append(path);
    this.text = h('div.coach-text', { role: 'status' });
    this.el = h('div.coach', { 'data-testid': 'coach', hidden: true }, h('div.coach-veil'), this.hand, this.text);
    window.addEventListener('resize', () => this.place());
  }

  /** Début (ou reprise) d'une partie : la distance parcourue part d'ici. */
  begin(g: Game): void {
    this.x0 = g.s.p.x;
    this.y0 = g.s.p.y;
    this.walked = 0;
    this.acted = false;
  }

  /** Événement de jeu : retient qu'Élise vient d'agir. */
  onEvent(e: GameEvent): void {
    if (this.step === 'agir' && ACTS.has(e.t)) this.acted = true;
  }

  /** À chaque image d'exploration : `live` = partie jouée par un humain (pas par le bot). */
  update(g: Game, p: Profile, live: boolean): void {
    if (p.guide >= GUIDE_DONE && this.step === null) return;
    this.walked = Math.max(this.walked, dist(this.x0, this.y0, g.s.p.x, g.s.p.y));
    const done = guideProgress(p.guide, this.walked, live && this.acted);
    this.acted = false;
    if (done !== p.guide) {
      p.guide = done;
      this.save();
    }
    const canAct = done === 1 && g.currentInteraction() !== null;
    const step = guideStep({ done, walked: this.walked, canAct, live });
    const touch = document.body.classList.contains('touch-on');
    if (step === this.step && touch === this.touch) return;
    this.step = step;
    this.touch = touch;
    this.el.hidden = step === null;
    if (step) {
      this.el.dataset.step = step;
      this.el.classList.toggle('doigt', touch);
      this.text.textContent = guideText(step, touch);
      this.place();
    }
  }

  /** Place la main et la lumière sur la cible du geste (bâton ou bouton « Action »). */
  private place(): void {
    if (!this.step || !this.touch) return;
    const sel = this.step === 'marcher' ? '.stick-base' : '[data-testid=btn-action]';
    const t = document.querySelector(sel)?.getBoundingClientRect();
    if (!t || !t.width) return;
    const cx = t.left + t.width / 2;
    const cy = t.top + t.height / 2;
    const s = this.el.style;
    s.setProperty('--cx', `${Math.round(cx)}px`);
    s.setProperty('--cy', `${Math.round(cy)}px`);
    s.setProperty('--r', `${Math.round(Math.max(t.width, t.height) / 2 + 14)}px`);
  }
}
