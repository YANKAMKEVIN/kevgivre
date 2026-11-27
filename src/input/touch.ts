import type { InputState } from './input';

/** Joystick virtuel et boutons tactiles. */
export function setupTouch(root: HTMLElement, input: InputState, onBag: () => void, onMap: () => void): void {
  const zone = root.querySelector<HTMLElement>('[data-testid=stick-zone]');
  const knob = root.querySelector<HTMLElement>('.stick-knob');
  const base = root.querySelector<HTMLElement>('.stick-base');
  if (!zone || !knob || !base) return;
  let pid: number | null = null;
  let ox = 0;
  let oy = 0;
  const R = 56;
  const place = (x: number, y: number): void => {
    base.style.left = `${x}px`;
    base.style.top = `${y}px`;
  };
  zone.addEventListener('pointerdown', (e) => {
    pid = e.pointerId;
    zone.setPointerCapture(e.pointerId);
    const r = zone.getBoundingClientRect();
    ox = e.clientX - r.left;
    oy = e.clientY - r.top;
    place(ox, oy);
    base.classList.add('on');
    knob.style.transform = 'translate(-50%,-50%)';
  });
  zone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pid) return;
    const r = zone.getBoundingClientRect();
    let dx = e.clientX - r.left - ox;
    let dy = e.clientY - r.top - oy;
    const d = Math.hypot(dx, dy);
    if (d > R) {
      dx = (dx / d) * R;
      dy = (dy / d) * R;
    }
    knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    // Petite poussée = marche, poussée franche = course.
    const k = Math.min(1, d / R);
    input.touchMove = { x: (dx / R) * (k > 0.9 ? 1 : 0.85), y: (dy / R) * (k > 0.9 ? 1 : 0.85) };
  });
  const end = (e: PointerEvent): void => {
    if (e.pointerId !== pid) return;
    pid = null;
    input.touchMove = { x: 0, y: 0 };
    knob.style.transform = 'translate(-50%,-50%)';
    base.classList.remove('on');
  };
  zone.addEventListener('pointerup', end);
  zone.addEventListener('pointercancel', end);

  const bind = (id: string, down: () => void, up?: () => void): void => {
    const b = root.querySelector<HTMLElement>(`[data-testid=${id}]`);
    if (!b) return;
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      b.classList.add('down');
      down();
    });
    const release = (): void => {
      b.classList.remove('down');
      up?.();
    };
    b.addEventListener('pointerup', release);
    b.addEventListener('pointercancel', release);
    b.addEventListener('pointerleave', release);
  };
  bind(
    'btn-aim',
    () => (input.touchAim = true),
    () => (input.touchAim = false),
  );
  bind('btn-fire', () => input.touchPress('fire'));
  bind('btn-action', () => input.touchPress('interact'));
  bind('btn-flare', () => input.touchPress('flare'));
  bind('btn-reload', () => input.touchPress('reload'));
  bind('btn-bag', onBag);
  bind('btn-map', onMap);
}
