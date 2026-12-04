// Au doigt, sur petits téléphones (debout et couchés) : chaque bouton du menu affiché fait au moins
// 44 px de côté, tient dans l'écran (après défilement du panneau) et n'est recouvert par rien.
import { expect, test, type Page } from '@playwright/test';

import type {} from '../src/debug';

const SCREENS = [
  { name: 'Pixel 7', width: 412, height: 839 },
  { name: 'iPhone SE debout', width: 375, height: 667 },
  { name: 'iPhone SE couché', width: 667, height: 375 },
  { name: 'petit Android', width: 320, height: 568 },
];

test.beforeEach(({ browserName }, info) => {
  test.skip(info.project.name !== 'mobile' || browserName !== 'chromium', 'écrans tactiles : projet mobile');
});

/** Défauts des cibles du menu actif (surcouche ouverte, sinon écran, sinon commandes de jeu). */
async function audit(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    // On mesure une fois les apparitions finies (panneau qui monte, écran en fondu).
    const finite = document.getAnimations().filter((a) => Number.isFinite(Number(a.effect?.getComputedTiming().endTime)));
    await Promise.all(finite.map((a) => a.finished.catch(() => null)));
    const scope =
      document.querySelector<HTMLElement>('.overlay-layer > *') ??
      document.querySelector<HTMLElement>('.screen-layer > *') ??
      document.querySelector<HTMLElement>('.hud')!;
    const targets = Array.from(scope.querySelectorAll<HTMLElement>('button, input[type=range], label.row')).filter(
      (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden',
    );
    const bad: string[] = [];
    for (const el of targets) {
      el.scrollIntoView({ block: 'center', inline: 'center' });
      const r = el.getBoundingClientRect();
      const name = el.getAttribute('data-testid') ?? el.textContent?.trim().slice(0, 20) ?? el.tagName;
      const range = el instanceof HTMLInputElement;
      if (r.height < 44 || (!range && r.width < 44)) bad.push(`${name} ${Math.round(r.width)}×${Math.round(r.height)}`);
      if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) bad.push(`${name} hors écran`);
      else {
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        if (!hit || !(hit === el || el.contains(hit) || (el instanceof HTMLLabelElement && el.control === hit)))
          bad.push(`${name} recouvert par ${hit?.className || hit?.tagName}`);
      }
    }
    return bad;
  });
}

for (const s of SCREENS) {
  test(`${s.name} (${s.width}×${s.height}) : cibles de 44 px, dans l’écran, non recouvertes`, async ({ page }) => {
    await page.setViewportSize({ width: s.width, height: s.height });
    await page.goto('/');
    await expect(page.locator('.logo')).toHaveText('Kevgivre');
    const check = async (where: string): Promise<void> => expect(await audit(page), where).toEqual([]);
    await check('titre');
    await page.getByTestId('new-game').click();
    await check('difficulté');
    await page.getByTestId('back').click();
    await page.getByTestId('settings').click();
    await check('paramètres');
    await page.getByTestId('back').click();
    await page.getByTestId('gallery').click();
    await check('galerie');
    await page.getByTestId('back').click();
    await page.evaluate(() => window.__kev!.start('hiver', 2));
    await expect.poll(() => page.evaluate(() => window.__kev!.state())).toBe('playing');
    await check('commandes de jeu');
    await page.getByTestId('pause').click();
    await check('pause');
    await page.getByTestId('pause-settings').click();
    await check('paramètres en pause');
    await page.getByTestId('back').click();
    await page.getByTestId('pause-bag').click();
    await check('sac');
    await page.getByTestId('inv-slot-1').click();
    await check('sac, objet examiné');
    await page.getByTestId('tab-documents').click();
    await check('documents');
    await page.getByTestId('tab-carte').click();
    await check('carte');
    await page.getByTestId('close').click();
    for (const e of [{ t: 'stove' }, { t: 'code', key: 'test' }, { t: 'organ' }, { t: 'doc', id: 'lettre_lucien' }] as const) {
      await page.evaluate((ev) => window.__kev!.emit(ev), e);
      await expect(page.locator('.overlay-layer > *')).toBeVisible();
      await check(e.t);
      await page.evaluate(() => (document.querySelector('[data-testid=close], [data-testid=doc-back]') as HTMLElement).click());
      await expect.poll(() => page.evaluate(() => window.__kev!.state())).toBe('playing');
    }
    await page.evaluate(() => window.__kev!.emit({ t: 'death' }));
    await expect(page.getByTestId('retry')).toBeVisible();
    await check('mort');
    await page.getByTestId('retry').click();
    await expect.poll(() => page.evaluate(() => window.__kev!.state())).toBe('playing');
    await page.evaluate(() => window.__kev!.endChapter());
    await expect(page.getByTestId('chapter2')).toBeVisible();
    await check('fin du chapitre I');
    await page.getByTestId('chapter2').click();
    await check('ouverture du chapitre II');
  });
}
