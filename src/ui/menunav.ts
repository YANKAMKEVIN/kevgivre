import { BOUTONS_RETOUR } from '../native/retour';
import type { OverlayLayer } from './overlay';
import { cycleIndex, nextIndex, type Dir } from './spatial';

/** Ce que la navigation des menus demande à l'application. */
export interface NavHost {
  /** Conteneur du menu qui a la main (surcouche ouverte ou écran), ou null en pleine partie. */
  scope(): HTMLElement | null;
  /** Une surcouche de jeu est ouverte (pause, sac, poêle, document…). */
  overlayOpen(): boolean;
  /** Le sac est la surcouche ouverte (Tab, qui l'ouvre, le referme). */
  inventoryOpen(): boolean;
  /** Commande de jeu (referme la surcouche ouverte, comme en jeu). */
  command(c: 'inventory' | 'map' | 'pause'): void;
}

const FOCUSABLE = 'button:not(:disabled), input:not(:disabled), [tabindex]:not([tabindex="-1"])';
/** Boutons « retour » des sous-pages (malle, document) puis des écrans. */
const BACK_IDS = ['doc-back', ...BOUTONS_RETOUR];
const KEY_DIR: Record<string, Dir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
/** Croix de la manette (disposition standard) : haut, bas, gauche, droite. */
const PAD_DIR: Array<[number, Dir]> = [
  [12, 'up'],
  [13, 'down'],
  [14, 'left'],
  [15, 'right'],
];
const FIRST_REPEAT = 0.35;
const NEXT_REPEAT = 0.12;

const visible = (el: HTMLElement): boolean => el.getClientRects().length > 0;

/**
 * Menus au clavier et à la manette : un bouton a toujours le focus (le bouton principal à
 * l'ouverture, le même après un rafraîchissement), flèches et croix vont au voisin à l'écran,
 * Tab reste piégé dans le menu, Entrée / Espace / A valident, Échap / B reviennent en arrière.
 * Tant qu'un menu a la main, aucune touche n'atteint le jeu (voir `InputState.menuActive`).
 */
export class MenuNav {
  private lastId = '';
  private padPrev = new Set<number>();
  private padNow = new Set<number>();
  private wasActive = false;
  private held: Dir | null = null;
  private repeat = 0;

  constructor(private readonly host: NavHost) {}

  /** Branche le clavier et suit les calques (écrans, surcouches) pour garder le focus dedans. */
  attach(layers: HTMLElement[]): void {
    window.addEventListener('keydown', (e) => this.onKey(e), true);
    // Le contour de focus se montre au clavier et à la manette, pas après un clic ou un toucher.
    window.addEventListener('pointerdown', () => document.body.classList.remove('nav-visible'), true);
    for (const layer of layers) {
      layer.addEventListener('focusin', (e) => {
        const id = (e.target as HTMLElement).getAttribute('data-testid');
        if (id) this.lastId = id;
      });
      new MutationObserver(() => this.refocus()).observe(layer, { childList: true, subtree: true });
    }
  }

  active(): boolean {
    return this.host.scope() !== null;
  }

  private items(scope: HTMLElement): HTMLElement[] {
    return Array.from(scope.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(visible);
  }

  private preferred(scope: HTMLElement): HTMLElement | null {
    const list = this.items(scope);
    return (
      list.find((el) => el.hasAttribute('data-autofocus')) ??
      list.find((el) => el.classList.contains('primary')) ??
      list[0] ??
      null
    );
  }

  /** Remet le focus dans le menu qui a la main (ou l'en retire quand la partie reprend). */
  refocus(): void {
    const scope = this.host.scope();
    const cur = document.activeElement as HTMLElement | null;
    if (!scope) {
      if (cur && cur !== document.body && cur.closest('.screen-layer, .overlay-layer')) cur.blur();
      return;
    }
    if (cur && scope.contains(cur) && visible(cur)) return;
    const again = this.lastId ? scope.querySelector<HTMLElement>(`[data-testid="${this.lastId}"]`) : null;
    const target = again && this.items(scope).includes(again) ? again : this.preferred(scope);
    target?.focus({ preventScroll: true });
  }

  private current(scope: HTMLElement): HTMLElement | null {
    const cur = document.activeElement as HTMLElement | null;
    return cur && scope.contains(cur) && visible(cur) ? cur : null;
  }

  /** Va au voisin dans la direction ; s'il n'y en a pas, fait défiler le panneau (long document). */
  move(dir: Dir): void {
    const scope = this.host.scope();
    if (!scope) return;
    const list = this.items(scope);
    const cur = this.current(scope);
    if (!cur) {
      this.refocus();
      return;
    }
    const boxes = list.map((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left, y: r.top, w: r.width, h: r.height };
    });
    const i = nextIndex(boxes, list.indexOf(cur), dir);
    const next = list[i];
    if (next && next !== cur) {
      next.focus({ preventScroll: true });
      next.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    } else if (dir === 'up' || dir === 'down') this.scroll(cur, dir === 'down' ? 1 : -1);
  }

  private scroll(from: HTMLElement, sign: number): void {
    for (let el: HTMLElement | null = from.parentElement; el; el = el.parentElement) {
      if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)) {
        el.scrollBy({ top: sign * 120 });
        return;
      }
    }
  }

  /** Tab / Maj+Tab : élément suivant ou précédent, en bouclant dans le menu. */
  cycle(back: boolean): void {
    const scope = this.host.scope();
    if (!scope) return;
    const list = this.items(scope);
    const cur = this.current(scope);
    const next = list[cycleIndex(list.length, cur ? list.indexOf(cur) : -1, back)];
    next?.focus({ preventScroll: true });
    next?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  /** Échap / B : bouton « Retour » de la page s'il y en a un, sinon referme la surcouche. */
  back(): void {
    const scope = this.host.scope();
    if (!scope) return;
    for (const id of BACK_IDS) {
      const b = scope.querySelector<HTMLButtonElement>(`[data-testid="${id}"]`);
      if (b && !b.disabled && visible(b)) {
        b.click();
        return;
      }
    }
    if (this.host.overlayOpen()) this.host.command('pause');
  }

  /** A / Start : valide l'élément qui a le focus. */
  activate(): void {
    const scope = this.host.scope();
    if (!scope) return;
    const cur = this.current(scope);
    if (cur) cur.click();
    else this.refocus();
  }

  private onKey(e: KeyboardEvent): void {
    if (!this.active()) return;
    document.body.classList.add('nav-visible');
    const k = e.code;
    const cur = document.activeElement as HTMLElement | null;
    const slider = cur instanceof HTMLInputElement && cur.type === 'range';
    const dir = KEY_DIR[k];
    let handled = true;
    if (dir && !(slider && (dir === 'left' || dir === 'right'))) {
      this.move(dir);
    } else if (k === 'Tab') {
      if (this.host.inventoryOpen()) this.host.command('inventory');
      else this.cycle(e.shiftKey);
    } else if (k === 'Escape') {
      if (!e.repeat) this.back();
    } else if (this.host.overlayOpen() && !e.repeat && (k === 'KeyI' || k === 'KeyM' || k === 'KeyP')) {
      this.host.command(k === 'KeyI' ? 'inventory' : k === 'KeyM' ? 'map' : 'pause');
    } else handled = false;
    if (handled) {
      e.preventDefault();
      e.stopPropagation();
    }
  }

  /** Manette, à chaque image : croix ou stick pour aller, A valider, B revenir, Start, Select. */
  poll(dt: number): void {
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = Array.from(pads).find((p) => p && p.connected) ?? null;
    const prev = this.padPrev;
    this.padPrev = this.padNow;
    this.padNow = prev;
    this.padNow.clear();
    if (pad) pad.buttons.forEach((b, i) => b.pressed && this.padNow.add(i));
    const active = this.active();
    if (!active || !this.wasActive) {
      // Un menu qui vient de s'ouvrir ignore ce qui est déjà enfoncé (Start qui a ouvert la pause).
      this.wasActive = active;
      this.held = null;
      return;
    }
    if (!pad) return;
    if (this.padNow.size || Math.abs(pad.axes[0] ?? 0) > 0.5 || Math.abs(pad.axes[1] ?? 0) > 0.5)
      document.body.classList.add('nav-visible');
    const edge = (i: number): boolean => this.padNow.has(i) && !this.padPrev.has(i);
    let dir: Dir | null = null;
    for (const [i, d] of PAD_DIR) if (this.padNow.has(i)) dir = d;
    const ax = pad.axes[0] ?? 0;
    const ay = pad.axes[1] ?? 0;
    if (!dir && Math.max(Math.abs(ax), Math.abs(ay)) > 0.5)
      dir = Math.abs(ax) > Math.abs(ay) ? (ax > 0 ? 'right' : 'left') : ay > 0 ? 'down' : 'up';
    if (dir !== this.held) {
      this.held = dir;
      this.repeat = FIRST_REPEAT;
      if (dir) this.padMove(dir);
    } else if (dir) {
      // Une image qui a traîné (téléphone chargé) ne compte que pour 1/10 s : la répétition
      // demande que la direction soit vue tenue sur plusieurs images, pas un seul long saut.
      this.repeat -= Math.min(dt, 0.1);
      if (this.repeat <= 0) {
        this.repeat = NEXT_REPEAT;
        this.padMove(dir);
      }
    }
    if (edge(0)) this.activate();
    else if (edge(1)) this.back();
    else if (edge(9)) {
      if (this.host.overlayOpen()) this.host.command('pause');
      else this.activate();
    } else if ((edge(8) || edge(3)) && this.host.overlayOpen()) this.host.command('inventory');
  }

  /** À la manette, gauche / droite règlent un curseur (volume) au lieu de quitter la ligne. */
  private padMove(dir: Dir): void {
    const cur = document.activeElement;
    if (cur instanceof HTMLInputElement && cur.type === 'range' && (dir === 'left' || dir === 'right')) {
      const step = (Number(cur.max) - Number(cur.min)) / 10 || 1;
      cur.value = String(Number(cur.value) + (dir === 'right' ? step : -step));
      cur.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }
    this.move(dir);
  }
}

/** Ce que `appMenus` lit de l'application. */
export interface MenuApp {
  readonly overlays: OverlayLayer;
  readonly screenLayer: HTMLElement;
  readonly state: string;
  readonly input: { menuActive: () => boolean };
  command(c: 'inventory' | 'map' | 'pause'): void;
}

/**
 * Menus de l'application : la surcouche ouverte, sinon l'écran affiché hors partie. Tant qu'un
 * menu a la main, le clavier n'atteint plus le jeu.
 */
export function appMenus(app: MenuApp): MenuNav {
  const { overlays, screenLayer } = app;
  const nav = new MenuNav({
    scope: () => overlays.open ?? (app.state === 'playing' ? null : (screenLayer.firstElementChild as HTMLElement | null)),
    overlayOpen: () => overlays.open !== null,
    inventoryOpen: () => overlays.open?.dataset.testid === 'inventory',
    command: (c) => app.command(c),
  });
  nav.attach([screenLayer, overlays.el]);
  app.input.menuActive = (): boolean => nav.active();
  return nav;
}
