// Manette : un bouton qui vient de refermer un menu ne devient pas une action en jeu.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { InputState } from '../src/input/input';

const pad = { connected: true, buttons: Array.from({ length: 17 }, () => ({ pressed: false })), axes: [0, 0, 0, 0] };
const hold = (i: number, on: boolean): void => {
  pad.buttons[i]!.pressed = on;
};

describe('manette et menus', () => {
  vi.stubGlobal('navigator', { getGamepads: () => [pad] });
  afterEach(() => pad.buttons.forEach((b) => (b.pressed = false)));

  it('un appui neuf sur A est une action, une seule fois', () => {
    const input = new InputState();
    input.read();
    hold(0, true);
    expect(input.read().interact).toBe(true);
    expect(input.read().interact).toBe(false);
  });

  it('A encore enfoncé après la fermeture d’un menu (reset) est ignoré jusqu’au relâchement', () => {
    const input = new InputState();
    input.read();
    hold(0, true);
    input.reset();
    expect(input.read().interact).toBe(false);
    expect(input.read().interact).toBe(false);
    hold(0, false);
    input.read();
    hold(0, true);
    expect(input.read().interact).toBe(true);
  });

  it('B qui referme la pause ne lance pas de fusée ; Start ne rouvre pas la pause', () => {
    const input = new InputState();
    const commands: string[] = [];
    input.onCommand = (c): void => void commands.push(c);
    input.read();
    hold(1, true);
    hold(9, true);
    input.reset();
    const r = input.read();
    expect(r.flare).toBe(false);
    expect(commands).toEqual([]);
  });

  it('les touches tapées pendant un menu ne sont pas des actions de jeu', () => {
    const listeners: Record<string, (e: { code: string; repeat: boolean; preventDefault(): void }) => void> = {};
    vi.stubGlobal('window', { addEventListener: (t: string, f: never) => (listeners[t] = f) });
    const input = new InputState();
    input.attach({ addEventListener: () => undefined } as unknown as HTMLElement);
    let menu = true;
    input.menuActive = (): boolean => menu;
    const commands: string[] = [];
    input.onCommand = (c): void => void commands.push(c);
    const key = (code: string): void => listeners['keydown']!({ code, repeat: false, preventDefault: () => undefined });
    key('Enter');
    key('KeyE');
    key('Escape');
    expect(input.read()).toMatchObject({ fire: false, interact: false });
    expect(commands).toEqual([]);
    menu = false;
    key('KeyE');
    key('Escape');
    expect(input.read().interact).toBe(true);
    expect(commands).toEqual(['pause']);
    vi.unstubAllGlobals();
  });
});
