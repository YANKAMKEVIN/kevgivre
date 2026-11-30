import type { Input } from '../sim/ctx';

/** Commandes de l'interface (hors déplacement) déclenchées au clavier ou à la manette. */
export type UiCommand = 'inventory' | 'map' | 'pause' | 'back';

/**
 * Agrège clavier, souris, manette et commandes tactiles en une seule entrée
 * par image. Les actions ponctuelles sont des fronts montants.
 */
export class InputState {
  private keys = new Set<string>();
  private pressed = new Set<string>();
  mouse = { x: 0, y: 0, active: false, left: false, right: false };
  /** Joystick tactile (vecteur ≤ 1). */
  touchMove = { x: 0, y: 0 };
  touchAim = false;
  private touchEdges = new Set<'fire' | 'interact' | 'reload' | 'flare'>();
  private padPrev = new Set<number>();
  private padNow = new Set<number>();
  onCommand: (c: UiCommand) => void = () => {};
  /** Un menu a la main : ses touches ne sont ni des commandes ni des actions de jeu. */
  menuActive: () => boolean = () => false;
  /** Après un menu, les boutons de manette encore enfoncés sont ignorés jusqu'au relâchement. */
  private absorbPad = false;
  /** Centre de l'écran (position d'Élise) pour la visée à la souris. */
  center = { x: 0, y: 0 };

  attach(target: HTMLElement): void {
    window.addEventListener('keydown', (e) => {
      if (e.repeat || this.menuActive()) return;
      const k = e.code;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(k)) e.preventDefault();
      this.keys.add(k);
      this.pressed.add(k);
      if (k === 'Tab' || k === 'KeyI') this.onCommand('inventory');
      if (k === 'KeyM') this.onCommand('map');
      if (k === 'Escape' || k === 'KeyP') this.onCommand('pause');
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
    target.addEventListener('mousemove', (e) => {
      this.mouse.x = e.clientX;
      this.mouse.y = e.clientY;
      this.mouse.active = true;
    });
    target.addEventListener('mousedown', (e) => {
      if (e.button === 0) {
        this.mouse.left = true;
        this.pressed.add('Mouse0');
      }
      if (e.button === 2) this.mouse.right = true;
      this.mouse.active = true;
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouse.left = false;
      if (e.button === 2) this.mouse.right = false;
    });
    target.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  touchPress(a: 'fire' | 'interact' | 'reload' | 'flare'): void {
    this.touchEdges.add(a);
  }

  private down(...codes: string[]): boolean {
    return codes.some((c) => this.keys.has(c));
  }
  private edge(...codes: string[]): boolean {
    return codes.some((c) => this.pressed.has(c));
  }

  private pollPad(): { mx: number; my: number; ax: number; ay: number; aim: boolean; run: boolean } | null {
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = Array.from(pads).find((p) => p && p.connected);
    this.padPrev = this.padNow;
    this.padNow = new Set();
    if (!pad) return null;
    pad.buttons.forEach((b, i) => {
      if (b.pressed) this.padNow.add(i);
    });
    if (this.absorbPad) {
      // A, B ou Start qui viennent de refermer un menu ne deviennent pas une action en jeu.
      this.padPrev = new Set(this.padNow);
      this.absorbPad = false;
    }
    const dead = (v: number): number => (Math.abs(v) < 0.18 ? 0 : v);
    const pressedPad = (i: number): boolean => this.padNow.has(i) && !this.padPrev.has(i);
    if (pressedPad(9)) this.onCommand('pause');
    if (pressedPad(8) || pressedPad(3)) this.onCommand('inventory');
    if (pressedPad(0)) this.pressed.add('Pad0');
    if (pressedPad(2)) this.pressed.add('Pad2');
    if (pressedPad(7) || pressedPad(5)) this.pressed.add('PadFire');
    if (pressedPad(1)) this.pressed.add('PadFlare');
    return {
      mx: dead(pad.axes[0] ?? 0),
      my: dead(pad.axes[1] ?? 0),
      ax: dead(pad.axes[2] ?? 0),
      ay: dead(pad.axes[3] ?? 0),
      aim: this.padNow.has(6) || this.padNow.has(4),
      run: this.padNow.has(10) || this.padNow.has(1),
    };
  }

  /** Lit l'état courant et vide les fronts. */
  read(): Input {
    const pad = this.pollPad();
    let mx = (this.down('KeyD', 'ArrowRight') ? 1 : 0) - (this.down('KeyA', 'KeyQ', 'ArrowLeft') ? 1 : 0);
    let my = (this.down('KeyS', 'ArrowDown') ? 1 : 0) - (this.down('KeyW', 'KeyZ', 'ArrowUp') ? 1 : 0);
    const len = Math.hypot(mx, my);
    if (len > 0) {
      // Au clavier, marcher par défaut (0,85) ; Maj pour courir.
      mx = (mx / len) * 0.85;
      my = (my / len) * 0.85;
    }
    if (Math.hypot(this.touchMove.x, this.touchMove.y) > 0.05) {
      mx = this.touchMove.x;
      my = this.touchMove.y;
    }
    if (pad && Math.hypot(pad.mx, pad.my) > 0) {
      mx = pad.mx;
      my = pad.my;
    }
    const aimKey = this.down('KeyK', 'ShiftRight', 'ControlLeft') || this.mouse.right || this.touchAim || (pad?.aim ?? false);
    let aimAngle: number | null = null;
    if (this.mouse.active && (this.mouse.right || this.mouse.left))
      aimAngle = Math.atan2(this.mouse.y - this.center.y, this.mouse.x - this.center.x);
    if (pad && Math.hypot(pad.ax, pad.ay) > 0.3) aimAngle = Math.atan2(pad.ay, pad.ax);
    const input: Input = {
      mx,
      my,
      run: this.down('ShiftLeft') || (pad?.run ?? false),
      aim: aimKey,
      aimAngle,
      fire: this.edge('KeyJ', 'Mouse0', 'PadFire', 'Enter') || this.touchEdges.has('fire'),
      interact: this.edge('KeyE', 'Space', 'Pad0') || this.touchEdges.has('interact'),
      reload: this.edge('KeyR', 'Pad2') || this.touchEdges.has('reload'),
      flare: this.edge('KeyF', 'PadFlare') || this.touchEdges.has('flare'),
    };
    this.pressed.clear();
    this.touchEdges.clear();
    return input;
  }

  reset(): void {
    this.keys.clear();
    this.pressed.clear();
    this.touchEdges.clear();
    this.mouse.left = false;
    this.mouse.right = false;
    this.touchMove = { x: 0, y: 0 };
    this.touchAim = false;
    this.absorbPad = true;
  }
}
