import { ORGAN_NOTES, ORGAN_SOLUTION } from '../sim/interact';
import { button, h } from './dom';

/** Clavier à combinaison (portes à code). */
export function keypad(title: string, submit: (code: string) => boolean, onClose: () => void, click: () => void): HTMLElement {
  let code = '';
  const screen = h('div.kp-screen', { 'data-testid': 'kp-screen' }, '____');
  const render = (): void => {
    screen.textContent = code.padEnd(4, '_');
  };
  const pad = h('div.kp-keys');
  const press = (d: string): void => {
    click();
    if (code.length >= 4) code = '';
    code += d;
    render();
  };
  for (const d of ['1', '2', '3', '4', '5', '6', '7', '8', '9']) pad.append(button(d, () => press(d), 'kp-key', `key-${d}`));
  pad.append(
    button('C', () => ((code = ''), render()), 'kp-key ghost', 'key-clear'),
    button('0', () => press('0'), 'kp-key', 'key-0'),
    button(
      'OK',
      () => {
        if (code.length !== 4) return;
        if (submit(code)) onClose();
        else {
          screen.classList.remove('shake');
          void screen.offsetWidth;
          screen.classList.add('shake');
          code = '';
          render();
        }
      },
      'kp-key ok',
      'key-ok',
    ),
  );
  const ok = (): HTMLButtonElement | null => pad.querySelector<HTMLButtonElement>('[data-testid=key-ok]');
  const onKey = (e: KeyboardEvent): void => {
    if (/^Digit\d$|^Numpad\d$/.test(e.code)) {
      press(e.code.slice(-1));
      // Chiffres tapés au clavier : le focus passe sur OK, Entrée valide (et ne retape pas un chiffre).
      ok()?.focus({ preventScroll: true });
    }
    // Entrée sur un bouton du cadran le valide déjà (navigation des menus) : ne pas valider deux fois.
    if (e.code === 'Enter' && !el.contains(document.activeElement)) ok()?.click();
    if (e.code === 'Backspace') {
      code = code.slice(0, -1);
      render();
    }
  };
  window.addEventListener('keydown', onKey);
  const el = h(
    'div.panel.keypad',
    { 'data-testid': 'keypad' },
    h('h3', {}, title),
    h('p.hint', {}, 'Une combinaison à quatre chiffres.'),
    screen,
    pad,
    button('Partir', onClose, 'ghost small', 'close'),
  );
  (el as HTMLElement & { cleanup?: () => void }).cleanup = (): void => window.removeEventListener('keydown', onKey);
  return el;
}

const NOTE_LABEL: Record<string, string> = { do: 'Do', re: 'Ré', mi: 'Mi', fa: 'Fa', sol: 'Sol', la: 'La', si: 'Si' };

/** Clavier de l'orgue : rejouer l'hymne note à note. */
export function organ(play: (notes: string[]) => boolean, onClose: () => void, note: (n: string) => void): HTMLElement {
  let seq: string[] = [];
  const staff = h('div.staff', { 'data-testid': 'organ-seq' });
  const render = (): void => {
    staff.replaceChildren(
      ...Array.from({ length: ORGAN_SOLUTION.length }, (_, i) =>
        h('span', { class: seq[i] ? 'n on' : 'n' }, seq[i] ? (NOTE_LABEL[seq[i] as string] ?? '') : '·'),
      ),
    );
  };
  const keys = h('div.organ-keys');
  for (const n of ORGAN_NOTES) {
    keys.append(
      button(
        NOTE_LABEL[n] ?? n,
        () => {
          note(n);
          seq.push(n);
          render();
          if (seq.length === ORGAN_SOLUTION.length) {
            const ok = play(seq);
            if (ok) setTimeout(onClose, 900);
            else {
              staff.classList.remove('shake');
              void staff.offsetWidth;
              staff.classList.add('shake');
              seq = [];
              setTimeout(render, 500);
            }
          }
        },
        'organ-key',
        `organ-${n}`,
      ),
    );
  }
  render();
  return h(
    'div.panel.organ',
    { 'data-testid': 'organ' },
    h('h3', {}, 'Le grand orgue'),
    h('p.hint', {}, 'Les touches jaunies attendent un air que les enfants chantaient.'),
    staff,
    keys,
    h(
      'div.actions',
      {},
      button('Recommencer', () => ((seq = []), render()), 'ghost small', 'organ-reset'),
      button('Partir', onClose, 'ghost small', 'close'),
    ),
  );
}
