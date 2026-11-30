import { h } from './dom';

type OverlayEl = HTMLElement & { cleanup?: () => void };

/** Calque des surcouches (sac, lecteur, poêle, pause…) : une seule ouverte à la fois. */
export class OverlayLayer {
  readonly el = h('div.overlay-layer');
  private current: OverlayEl | null = null;

  /** Surcouche ouverte, ou null. */
  get open(): HTMLElement | null {
    return this.current;
  }

  constructor(private readonly hooks: { opened: () => void; closed: () => void }) {}

  show(el: OverlayEl): void {
    this.close();
    this.current = el;
    this.el.append(el);
    this.el.classList.add('on');
    this.hooks.opened();
  }

  /** Ferme la surcouche ouverte (sans effet s'il n'y en a pas). */
  close(): void {
    const el = this.current;
    if (!el) return;
    el.cleanup?.();
    el.remove();
    this.current = null;
    this.el.classList.remove('on');
    this.hooks.closed();
  }
}
