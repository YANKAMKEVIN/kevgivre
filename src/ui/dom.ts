/** Petits utilitaires DOM, sans framework. */

type Attrs = Record<string, string | number | boolean | undefined>;
type Child = Node | string | null | undefined | false;

/** Crée un élément : `h('button.primary', { 'data-testid': 'play' }, 'Jouer')`. */
export function h<K extends keyof HTMLElementTagNameMap>(
  spec: K | `${K}.${string}`,
  attrs: Attrs = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const [tag, ...classes] = spec.split('.') as [K, ...string[]];
  const el = document.createElement(tag);
  if (classes.length) el.className = classes.join(' ');
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (k === 'text') el.textContent = String(v);
    else if (k === 'html') el.innerHTML = String(v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children) if (c !== null && c !== undefined && c !== false) el.append(c);
  return el;
}

/** Bouton avec gestionnaire de clic. */
export function button(label: string, onClick: () => void, cls = '', testid?: string, disabled = false): HTMLButtonElement {
  const b = h('button', { class: `btn ${cls}`.trim(), 'data-testid': testid, disabled, type: 'button' }, label);
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!b.disabled) onClick();
  });
  return b;
}

/** Illustration d'art ; si le fichier manque, un dégradé de secours prend le relais. */
export function art(id: string, cls = 'art'): HTMLElement {
  const box = h('div', { class: `${cls} art-fallback`, 'data-art': id });
  const img = new Image();
  img.alt = '';
  img.decoding = 'async';
  img.loading = 'lazy';
  img.onload = (): void => box.classList.remove('art-fallback');
  img.onerror = (): void => img.remove();
  img.src = `art/${id}.webp`;
  box.append(img);
  return box;
}

export function clear(el: HTMLElement): void {
  while (el.firstChild) el.firstChild.remove();
}

export function formatClock(sec: number): string {
  const s = Math.floor(sec);
  const hh = Math.floor(s / 3600);
  const mm = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  const p = (n: number): string => String(n).padStart(2, '0');
  return hh > 0 ? `${hh} h ${p(mm)}` : `${p(mm)}:${p(ss)}`;
}

export function formatDate(ms: number): string {
  if (!ms) return '—';
  const d = new Date(ms);
  return d.toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}
