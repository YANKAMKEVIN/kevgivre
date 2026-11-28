import { expect, test, type Page } from '@playwright/test';

import type {} from '../src/debug';

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('fonts.g') && !m.text().includes('art/')) errors.push(m.text());
  });
  return errors;
}

const state = (page: Page): Promise<string> => page.evaluate(() => window.__kev!.state());

test('titre → difficulté → partie, inventaire, documents, carte, pause', async ({ page }, info) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await expect(page.locator('.logo')).toHaveText('Kevgivre');
  await expect(page.getByTestId('load')).toBeDisabled();
  await page.screenshot({ path: info.outputPath('titre.png') });
  await page.getByTestId('new-game').click();
  await expect(page.getByTestId('diff-blizzard')).toBeDisabled();
  await page.getByTestId('diff-hiver').click();
  expect(await state(page)).toBe('playing');
  await expect(page.getByTestId('hp')).toHaveText('Bien');
  const before = await page.evaluate(() => window.__kev!.player()!);
  if (info.project.name === 'mobile') {
    await expect(page.getByTestId('btn-action')).toBeVisible();
    const zone = await page.getByTestId('stick-zone').boundingBox();
    const x = zone!.x + 90;
    const y = zone!.y + zone!.height * 0.6;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y - 50, { steps: 5 });
    await page.waitForTimeout(800);
    await page.mouse.up();
    await page.getByTestId('btn-bag').click();
  } else {
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(800);
    await page.keyboard.up('KeyW');
    await page.keyboard.press('Tab');
  }
  const after = await page.evaluate(() => window.__kev!.player()!);
  expect(after.y).toBeLessThan(before.y - 0.5);
  await page.screenshot({ path: info.outputPath('partie.png') });
  await expect(page.getByTestId('inventory')).toBeVisible();
  expect(await state(page)).toBe('overlay');
  await page.getByTestId('inv-slot-1').click();
  await expect(page.getByTestId('item-detail')).toContainText('Compresse');
  await page.getByTestId('tab-documents').click();
  await page.getByTestId('doc-lettre_lucien').click();
  await expect(page.getByTestId('doc-reader')).toContainText('Lucien');
  await page.getByTestId('tab-carte').click();
  await expect(page.getByTestId('map-canvas')).toBeVisible();
  await page.getByTestId('close').click();
  expect(await state(page)).toBe('playing');
  await page.getByTestId('pause').click();
  await expect(page.getByTestId('pause-menu')).toBeVisible();
  await page.getByTestId('resume').click();
  expect(await state(page)).toBe('playing');
  // Quitter met la partie en veille, « Reprendre » la rend.
  await page.getByTestId('pause').click();
  await page.getByTestId('quit').click();
  await expect(page.getByTestId('continue')).toBeVisible();
  await page.getByTestId('continue').click();
  expect(await state(page)).toBe('playing');
  expect(errors).toEqual([]);
});

test('parcours complet : le bot finit les deux chapitres, fin et rang affichés, profil sauvegardé', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'Parcours complet joué une fois, sur desktop');
  test.setTimeout(900_000);
  const errors = watchErrors(page);
  await page.goto('/');
  await page.evaluate(() => {
    window.__kev!.start('veilleuse', 1);
    window.__kev!.bot(true, 40);
  });
  // Une sauvegarde au poêle, comme un joueur prudent.
  await page.evaluate(() => window.__kev!.saveToSlot(0));
  await page.waitForFunction(() => ['ending', 'dead'].includes(window.__kev!.state()), undefined, {
    timeout: 840_000,
    polling: 500,
  });
  expect(await state(page)).toBe('ending');
  expect((await page.evaluate(() => window.__kev!.status()))?.chapter).toBe(2);
  await expect(page.locator('[data-screen=ending]')).toHaveAttribute('data-good', '1');
  await expect(page.getByTestId('rank')).toBeVisible();
  await page.screenshot({ path: info.outputPath('fin.png') });
  await page.getByTestId('ending-done').click();
  await page.reload();
  const profile = (await page.evaluate(() => window.__kev!.profile())) as {
    unlocks: { blizzard: boolean };
    endings: { good: boolean; valleyGood: boolean };
    photos: number[];
  };
  expect(profile.unlocks.blizzard).toBe(true);
  expect(profile.endings.good).toBe(true);
  expect(profile.endings.valleyGood).toBe(true);
  expect(profile.photos.length).toBe(12);
  await expect(page.getByTestId('load')).toBeEnabled();
  await page.getByTestId('new-game').click();
  await expect(page.getByTestId('diff-blizzard')).toBeEnabled();
  expect(errors).toEqual([]);
});

test('fin du chapitre I : écran de transition puis chapitre II dans la vallée', async ({ page }, info) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await page.evaluate(() => {
    window.__kev!.start('hiver', 5);
    window.__kev!.endChapter();
  });
  await expect(page.getByTestId('chapter2')).toBeVisible();
  await page.screenshot({ path: info.outputPath('fin-chapitre1.png') });
  await page.getByTestId('chapter2').click();
  await expect(page.getByTestId('chapter2-go')).toBeVisible();
  await page.screenshot({ path: info.outputPath('intro-chapitre2.png') });
  await page.getByTestId('chapter2-go').click();
  await page.waitForFunction(() => window.__kev!.state() === 'playing');
  const st = await page.evaluate(() => window.__kev!.status());
  expect(st?.chapter).toBe(2);
  expect(st?.zone).toBe('funiculaire');
  const profile = (await page.evaluate(() => window.__kev!.profile())) as { endings: { good: boolean } };
  expect(profile.endings.good).toBe(true);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: info.outputPath('funiculaire.png') });
  expect(errors).toEqual([]);
});

test('une sauvegarde corrompue ne casse pas le jeu', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('kevgivre.save', '{corrompu'));
  const errors = watchErrors(page);
  await page.goto('/');
  await expect(page.getByTestId('new-game')).toBeVisible();
  expect(errors).toEqual([]);
});

test('stockage bloqué (navigation privée stricte) : le jeu démarre et se joue quand même', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('bloqué', 'SecurityError');
      },
    });
  });
  const errors = watchErrors(page);
  await page.goto('/');
  await page.getByTestId('new-game').click();
  await page.getByTestId('diff-hiver').click();
  expect(await state(page)).toBe('playing');
  expect(errors).toEqual([]);
});

test('onglet caché : la partie se met en pause, plus rien ne tourne, puis elle reprend', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await page.evaluate(() => window.__kev!.start('hiver', 1));
  expect(await state(page)).toBe('playing');
  const setHidden = (hidden: boolean): Promise<void> =>
    page.evaluate((h) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (h ? 'hidden' : 'visible') });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
  await setHidden(true);
  expect(await state(page)).toBe('overlay');
  await expect(page.getByTestId('pause-menu')).toBeVisible();
  // La partie est mise en veille dans le profil pour une reprise après fermeture.
  const prof = (await page.evaluate(() => window.__kev!.profile())) as { suspend: unknown };
  expect(prof.suspend).not.toBeNull();
  const t0 = (await page.evaluate(() => window.__kev!.status()))!.time;
  await page.waitForTimeout(400);
  expect((await page.evaluate(() => window.__kev!.status()))!.time).toBe(t0);
  await setHidden(false);
  await page.getByTestId('resume').click();
  expect(await state(page)).toBe('playing');
  await expect
    .poll(async () => (await page.evaluate(() => window.__kev!.status()))!.time, { timeout: 10_000 })
    .toBeGreaterThan(t0);
  expect(errors).toEqual([]);
});
