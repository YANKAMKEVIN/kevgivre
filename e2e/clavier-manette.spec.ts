// Menus au clavier seul et à la manette : focus visible, flèches et croix, Tab piégé, Échap / B,
// et aucun appui fait dans un menu ne devient une action en jeu.
import { expect, test, type Page } from '@playwright/test';

import type {} from '../src/debug';

test.beforeEach(({ browserName }, info) => {
  test.skip(info.project.name !== 'desktop' || browserName !== 'chromium', 'clavier et manette : sur ordinateur');
});

const focused = (page: Page): Promise<string> =>
  page.evaluate(() => document.activeElement?.getAttribute('data-testid') ?? document.activeElement?.tagName ?? '');
const screen = (page: Page): Promise<string | null> =>
  page.evaluate(() => document.querySelector('.screen-layer [data-screen]')?.getAttribute('data-screen') ?? null);
const state = (page: Page): Promise<string> => page.evaluate(() => window.__kev!.state());
const player = (page: Page): Promise<{ x: number; y: number; cooldown: number }> => page.evaluate(() => window.__kev!.player()!);
const where = async (page: Page): Promise<{ x: number; y: number }> => {
  const { x, y } = await player(page);
  return { x, y };
};

/** Manette simulée (disposition standard) pilotée par le test. */
async function fakePad(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const pad = {
      connected: true,
      id: 'manette de test',
      index: 0,
      mapping: 'standard',
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    };
    (window as unknown as { __pad: typeof pad }).__pad = pad;
    navigator.getGamepads = (): Gamepad[] => [pad as unknown as Gamepad];
  });
}
const A = 0;
const B = 1;
const START = 9;
const UP = 12;
const DOWN = 13;
const LEFT = 14;
const RIGHT = 15;

/**
 * Appui bref sur un bouton de la manette : tenu pendant deux images au moins (le jeu lit la
 * manette une fois par image), puis relâché pendant deux images. On attend les images du
 * navigateur, pas une durée : sous charge, 90 ms peuvent tenir entre deux images.
 */
async function tap(page: Page, i: number): Promise<void> {
  await page.evaluate(async (b) => {
    const frames = (n: number): Promise<void> =>
      new Promise((done) => {
        const next = (): void => void (--n <= 0 ? done() : requestAnimationFrame(next));
        requestAnimationFrame(next);
      });
    const pad = (window as unknown as { __pad: { buttons: Array<{ pressed: boolean }> } }).__pad;
    pad.buttons[b]!.pressed = true;
    await frames(3);
    pad.buttons[b]!.pressed = false;
    await frames(3);
  }, i);
}

test('titre au clavier seul : focus d’entrée, flèches, Tab piégé, Entrée, Échap', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.logo')).toHaveText('Kevgivre');
  await expect.poll(() => focused(page)).toBe('play-now');
  await page.keyboard.press('ArrowDown');
  expect(await focused(page)).toBe('new-game');
  // « Charger » est grisé sans sauvegarde : les flèches le sautent.
  await page.keyboard.press('ArrowDown');
  expect(await focused(page)).toBe('gallery');
  await page.keyboard.press('ArrowDown');
  expect(await focused(page)).toBe('settings');
  await page.keyboard.press('ArrowDown');
  expect(await focused(page)).toBe('settings');
  // Tab boucle dans le menu, sans jamais en sortir.
  for (const want of ['play-now', 'new-game', 'gallery', 'settings', 'play-now']) {
    await page.keyboard.press('Tab');
    expect(await focused(page)).toBe(want);
  }
  await page.keyboard.press('Shift+Tab');
  expect(await focused(page)).toBe('settings');
  // Le focus se voit : sur la fiche, la ligne est cernée au stylo bleu.
  await expect(page.getByTestId('settings')).toHaveCSS('outline-color', 'rgb(39, 69, 122)');
  await expect(page.getByTestId('settings')).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('Enter');
  await expect.poll(() => screen(page)).toBe('settings');
  await page.keyboard.press('Escape');
  await expect.poll(() => screen(page)).toBe('title');
  await expect.poll(() => focused(page)).toBe('play-now');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect.poll(() => screen(page)).toBe('difficulty');
  expect(await focused(page)).toBe('diff-veilleuse');
  await page.keyboard.press('Escape');
  await expect.poll(() => screen(page)).toBe('title');
});

test('paramètres au clavier : flèches sur un curseur, Espace sur une case, réglages gardés', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('settings').focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => focused(page)).toBe('set-music');
  const before = Number(await page.getByTestId('set-music').inputValue());
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  expect(await focused(page)).toBe('set-music');
  expect(Number(await page.getByTestId('set-music').inputValue())).toBeLessThan(before);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  expect(await focused(page)).toBe('set-vibration');
  const vib = await page.getByTestId('set-vibration').isChecked();
  await page.keyboard.press('Space');
  await expect(page.getByTestId('set-vibration')).toBeChecked({ checked: !vib });
  const prof = (await page.evaluate(() => window.__kev!.profile())) as { settings: { music: number; vibration: boolean } };
  expect(prof.settings.music).toBeLessThan(before / 100);
  expect(prof.settings.vibration).toBe(!vib);
});

test('partie au clavier seul : pause piégée, paramètres et retour, sac aux flèches, rien ne fuit en jeu', async ({ page }) => {
  await page.goto('/');
  // « Jouer » (le gros bouton) entre au sanatorium tout de suite, en difficulté Hiver.
  await expect.poll(() => focused(page)).toBe('play-now');
  await page.keyboard.press('Enter');
  await expect.poll(() => state(page)).toBe('playing');
  // Plus aucun bouton de menu n'a le focus en pleine partie.
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('pause-menu')).toBeVisible();
  await expect.poll(() => focused(page)).toBe('resume');
  // Les touches de jeu ne font rien pendant la pause, Tab reste dans le menu.
  const p0 = await where(page);
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(400);
  await page.keyboard.up('KeyW');
  expect(await where(page)).toEqual(p0);
  await page.keyboard.press('Tab');
  expect(await state(page)).toBe('overlay');
  expect(await focused(page)).toBe('pause-bag');
  // Paramètres, puis Échap : retour à la pause, pas à la partie.
  await page.keyboard.press('ArrowDown');
  expect(await focused(page)).toBe('pause-settings');
  await page.keyboard.press('Enter');
  await expect.poll(() => focused(page)).toBe('set-music');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('pause-menu')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect.poll(() => state(page)).toBe('playing');
  // Le sac : Tab l'ouvre sur la première case, les flèches parcourent la grille, Entrée examine.
  await page.keyboard.press('Tab');
  await expect(page.getByTestId('inventory')).toBeVisible();
  await expect.poll(() => focused(page)).toBe('inv-slot-0');
  await page.keyboard.press('ArrowRight');
  expect(await focused(page)).toBe('inv-slot-1');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('item-detail')).toContainText('Compresse');
  expect(await focused(page)).toBe('inv-slot-1');
  await page.keyboard.press('ArrowUp');
  expect(await focused(page)).toMatch(/^tab-/);
  await page.keyboard.press('Tab');
  await expect.poll(() => state(page)).toBe('playing');
  // Entrée sur « Reprendre » ne tire pas en revenant au jeu (Entrée est aussi la touche de tir).
  await page.keyboard.press('Escape');
  await expect.poll(() => focused(page)).toBe('resume');
  expect((await player(page)).cooldown).toBe(0);
  await page.keyboard.press('Enter');
  await expect.poll(() => state(page)).toBe('playing');
  await page.waitForTimeout(150);
  expect((await player(page)).cooldown).toBe(0);
  // Contre-épreuve : en jeu, Entrée frappe bien.
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await player(page)).cooldown).toBeGreaterThan(0);
});

test('serrure à code et document au clavier : chiffres puis Entrée, Échap referme', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => window.__kev!.start('hiver', 3));
  await page.evaluate(() => window.__kev!.emit({ t: 'code', key: 'test' }));
  await expect(page.getByTestId('keypad')).toBeVisible();
  await expect.poll(() => focused(page)).toBe('key-1');
  await page.keyboard.type('12');
  await page.keyboard.press('Enter'); // code incomplet : rien n'est validé, aucun chiffre retapé
  await expect(page.getByTestId('kp-screen')).toHaveText('12__');
  await page.keyboard.type('34');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('kp-screen')).toHaveText('____'); // mauvais code, une seule validation
  // Aux flèches : 5 est sous 2, Entrée le tape.
  await page.getByTestId('key-1').focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  expect(await focused(page)).toBe('key-5');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('kp-screen')).toHaveText('5___');
  await page.keyboard.press('Escape');
  await expect.poll(() => state(page)).toBe('playing');
  // Un long document : focus sur « Retour », les flèches le font défiler, Échap le referme.
  await page.setViewportSize({ width: 800, height: 360 });
  await page.evaluate(() => window.__kev!.emit({ t: 'doc', id: 'lettre_lucien' }));
  await expect(page.getByTestId('doc-reader')).toBeVisible();
  await expect.poll(() => focused(page)).toBe('doc-back');
  const panel = page.locator('.panel.reader');
  const top = (): Promise<number> => panel.evaluate((el) => el.scrollTop);
  expect(await top()).toBe(0);
  await page.keyboard.press('ArrowDown');
  await expect.poll(top).toBeGreaterThan(0);
  await page.keyboard.press('Escape');
  await expect.poll(() => state(page)).toBe('playing');
});

test('manette : titre, difficulté, partie, pause et paramètres à la croix, A et B ; rien ne fuit en jeu', async ({ page }) => {
  await fakePad(page);
  await page.goto('/');
  await expect.poll(() => focused(page)).toBe('play-now');
  await tap(page, DOWN);
  expect(await focused(page)).toBe('new-game');
  await tap(page, DOWN);
  expect(await focused(page)).toBe('gallery');
  await tap(page, UP);
  expect(await focused(page)).toBe('new-game');
  await tap(page, A);
  await expect.poll(() => screen(page)).toBe('difficulty');
  await tap(page, B);
  await expect.poll(() => screen(page)).toBe('title');
  await expect.poll(() => focused(page)).toBe('play-now');
  await tap(page, DOWN);
  await tap(page, A);
  await expect.poll(() => focused(page)).toBe('diff-veilleuse');
  await tap(page, RIGHT);
  expect(await focused(page)).toBe('diff-hiver');
  await tap(page, A);
  await expect.poll(() => state(page)).toBe('playing');
  // Start ouvre la pause (une seule fois : le menu ignore l'appui qui l'a ouvert).
  await tap(page, START);
  await expect(page.getByTestId('pause-menu')).toBeVisible();
  await expect.poll(() => focused(page)).toBe('resume');
  await tap(page, DOWN);
  await tap(page, DOWN);
  expect(await focused(page)).toBe('pause-settings');
  await tap(page, A);
  await expect.poll(() => focused(page)).toBe('set-music');
  // Gauche / droite règlent le volume.
  const vol = Number(await page.getByTestId('set-music').inputValue());
  await tap(page, LEFT);
  expect(Number(await page.getByTestId('set-music').inputValue())).toBe(Math.max(0, vol - 10));
  await tap(page, B);
  await expect(page.getByTestId('pause-menu')).toBeVisible();
  // B referme la pause (qu'il ne lance pas de fusée au retour en jeu : tests/input-pad.test.ts).
  await tap(page, B);
  await expect.poll(() => state(page)).toBe('playing');
  // A sur « Reprendre » rend la main au jeu, sans focus resté sur un bouton.
  await tap(page, START);
  await expect.poll(() => focused(page)).toBe('resume');
  await tap(page, A);
  await expect.poll(() => state(page)).toBe('playing');
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
  await tap(page, START);
  await tap(page, START);
  await expect.poll(() => state(page)).toBe('playing');
});
