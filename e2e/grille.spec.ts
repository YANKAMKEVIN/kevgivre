// Grille tirée du top 10 mobile, mesurée sur un téléphone debout (Pixel 7) : bouton d'action sous le
// pouce, deux touchers au plus avant de jouer, main fantôme jusqu'aux premiers gestes (faits en moins
// de 10 s), textes lisibles, cibles d'au moins 44 px, mort qui dit pourquoi et se relance d'un toucher.
import { expect, test, type CDPSession, type Page } from '@playwright/test';

import type {} from '../src/debug';

test.beforeEach(({ browserName }, info) => {
  test.skip(info.project.name !== 'mobile' || browserName !== 'chromium', 'téléphone debout : projet mobile');
});

/** Attend la fin des animations d'entrée, puis que `sel` soit visible et immobile sur deux images. */
async function settled(page: Page, sel: string): Promise<void> {
  await expect(page.locator(sel).first()).toBeVisible();
  await page.evaluate(async (s) => {
    const finite = document.getAnimations().filter((a) => Number.isFinite(Number(a.effect?.getComputedTiming().endTime)));
    await Promise.all(finite.map((a) => a.finished.catch(() => null)));
    const frame = (): Promise<void> => new Promise((r) => requestAnimationFrame(() => r()));
    const box = (): string => JSON.stringify(document.querySelector(s)?.getBoundingClientRect());
    for (let k = 0, last = ''; k < 60; k++) {
      await frame();
      const now = box();
      if (now === last) return;
      last = now;
    }
  }, sel);
}

/** Textes visibles de l'écran dont le contraste (alpha et opacités composés) passe sous 4,5:1. */
function lowContrast(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const parse = (s: string): number[] => {
      const m = (s.match(/[\d.]+/g) ?? ['0', '0', '0', '0']).map(Number);
      return [m[0] ?? 0, m[1] ?? 0, m[2] ?? 0, m[3] ?? 1];
    };
    const lin = (v: number): number => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    const lum = (c: number[]): number => 0.2126 * lin(c[0]!) + 0.7152 * lin(c[1]!) + 0.0722 * lin(c[2]!);
    const over = (top: number[], bot: number[]): number[] => [0, 1, 2].map((k) => top[k]! * top[3]! + bot[k]! * (1 - top[3]!));
    const bad: string[] = [];
    for (const el of Array.from(document.querySelectorAll<HTMLElement>('.screen-layer *, .overlay-layer *, .hud *'))) {
      if (!Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent?.trim())) continue;
      const r = el.getBoundingClientRect();
      if (!r.width || getComputedStyle(el).visibility === 'hidden') continue;
      const chain: HTMLElement[] = [];
      let op = 1;
      for (let e: HTMLElement | null = el; e; e = e.parentElement) {
        chain.push(e);
        op *= Number(getComputedStyle(e).opacity);
      }
      if (op < 0.05) continue;
      let bg = [5, 9, 14]; // fond de la page (--void)
      for (const e of chain.reverse()) {
        const c = parse(getComputedStyle(e).backgroundColor);
        if (c[3]! > 0) bg = over(c, bg);
      }
      const fg = parse(getComputedStyle(el).color);
      const [a, b] = [lum(over([fg[0]!, fg[1]!, fg[2]!, fg[3]! * op], bg)), lum(bg)];
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      if (ratio < 4.5) bad.push(`« ${el.textContent!.trim().slice(0, 24)} » ${ratio.toFixed(2)}:1`);
    }
    return bad;
  });
}

/** Cibles tactiles visibles de moins de 44 × 44 px. */
function smallTargets(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>('button, input'))
      .filter((e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden')
      .map((e) => [e, e.getBoundingClientRect()] as const)
      .filter(([, r]) => r.width < 44 || r.height < 44)
      .map(([e, r]) => `${e.dataset.testid ?? e.className} ${Math.round(r.width)}×${Math.round(r.height)}`),
  );
}

/** Glissé du pouce (vrais évènements tactiles) depuis (x, y), vers le haut (dir = -1) ou le bas (1), tenu `ms`. */
async function thumb(cdp: CDPSession, page: Page, x: number, y: number, dir = -1, ms = 700): Promise<void> {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let k = 1; k <= 6; k++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y + dir * k * 9 }] });
    await page.waitForTimeout(60);
  }
  await page.waitForTimeout(ms);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

const centre = async (page: Page, sel: string): Promise<{ x: number; y: number }> => {
  const b = (await page.locator(sel).boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};

test('grille : bouton sous le pouce, deux touchers, gestes guidés en moins de 10 s, mort expliquée', async ({
  page,
  context,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const t0 = Date.now();
  await page.goto('/');
  await settled(page, '[data-testid=new-game]');
  const H = page.viewportSize()!.height;

  // Accueil : un seul gros bouton d'action, au moins 240 × 52, centré entre 72 et 79 % de la hauteur.
  const cta = page.getByTestId('new-game');
  await expect(cta).toHaveText('Jouer');
  const b = (await cta.boundingBox())!;
  const at = (b.y + b.height / 2) / H;
  expect(b.width, 'largeur du bouton principal').toBeGreaterThanOrEqual(240);
  expect(b.height, 'hauteur du bouton principal').toBeGreaterThanOrEqual(52);
  expect(at, `bouton principal à ${(at * 100).toFixed(1)} % de la hauteur`).toBeGreaterThanOrEqual(0.72);
  expect(at).toBeLessThanOrEqual(0.79);
  expect(await page.locator('.screen-layer .btn.primary').count(), 'une seule couleur d’action').toBe(1);
  expect(
    await cta.evaluate((e) => parseFloat(getComputedStyle(e).fontSize) >= 20 && Number(getComputedStyle(e).fontWeight) >= 700),
  ).toBe(true);
  expect(await lowContrast(page), 'contrastes de l’accueil').toEqual([]);
  expect(await smallTargets(page), 'cibles de l’accueil').toEqual([]);

  // Deux touchers au plus avant de jouer : « Jouer », puis la difficulté.
  let taps = 0;
  await cta.tap();
  taps++;
  await settled(page, '[data-testid=diff-hiver]');
  expect(await lowContrast(page), 'contrastes du choix de difficulté').toEqual([]);
  expect(await smallTargets(page), 'cibles du choix de difficulté').toEqual([]);
  await page.getByTestId('diff-hiver').tap();
  taps++;
  await expect.poll(() => page.evaluate(() => window.__kev!.state())).toBe('playing');
  expect(taps, 'touchers avant de jouer').toBeLessThanOrEqual(2);
  expect(await smallTargets(page), 'commandes de jeu').toEqual([]);

  // La main fantôme montre le bâton, sans prendre aucun toucher.
  const coach = page.getByTestId('coach');
  await expect(coach).toBeVisible();
  await expect(coach).toHaveAttribute('data-step', 'marcher');
  await settled(page, '.coach-hand');
  expect(await coach.evaluate((e) => getComputedStyle(e).pointerEvents)).toBe('none');
  const stick = await centre(page, '.stick-base');
  const hand = (await page.locator('.coach-hand').boundingBox())!;
  expect(hand.x < stick.x && hand.x + hand.width > stick.x, 'la main est posée sur le bâton').toBe(true);
  const under = await page.evaluate(
    ({ x, y }) => document.elementFromPoint(x, y)?.closest('[data-testid]')?.getAttribute('data-testid'),
    stick,
  );
  expect(under, 'sous la main, c’est le bâton qui reçoit le toucher').toBe('stick-zone');

  // Premier geste « à travers » la main : Élise avance, en moins de 10 s depuis le lancement.
  const cdp = await context.newCDPSession(page);
  const p0 = await page.evaluate(() => window.__kev!.player()!);
  await thumb(cdp, page, stick.x, stick.y);
  const p1 = await page.evaluate(() => window.__kev!.player()!);
  expect(Math.hypot(p1.x - p0.x, p1.y - p0.y), 'Élise avance au pouce').toBeGreaterThan(1);
  const firstGesture = (Date.now() - t0) / 1000;
  expect(firstGesture, `premier geste fait en ${firstGesture.toFixed(1)} s`).toBeLessThan(10);

  // Deuxième règle, seulement une fois une action à portée : la main touche « Action ». Le premier
  // pas a pu éloigner Élise de la voiture : on redescend vers elle à petits pas.
  const reach = (): Promise<boolean> =>
    coach.evaluate((e) => !(e as HTMLElement).hidden && e.getAttribute('data-step') === 'agir');
  for (let k = 0; k < 6 && !(await reach()); k++) {
    await thumb(cdp, page, stick.x, stick.y, 1, 150);
    await page.waitForTimeout(200);
  }
  await expect(coach).toBeVisible();
  await expect(coach).toHaveAttribute('data-step', 'agir');
  await settled(page, '.coach-hand');
  const action = await centre(page, '[data-testid=btn-action]');
  await page.touchscreen.tap(action.x, action.y);
  // Selon l'endroit où le premier pas a mené Élise : document à lire (on le referme) ou grille franchie.
  await page.waitForTimeout(600);
  if ((await page.evaluate(() => window.__kev!.state())) === 'overlay') await page.getByTestId('doc-back').tap();
  await expect.poll(() => page.evaluate(() => window.__kev!.state())).toBe('playing');
  await expect(coach).toBeHidden();
  expect(
    await page.evaluate(() => (window.__kev!.profile() as { guide: number }).guide),
    'gestes retenus dans la sauvegarde',
  ).toBe(2);

  // Mort : courte, elle dit pourquoi, et « Réessayer » relance d'un toucher.
  await page.evaluate(() => window.__kev!.emit({ t: 'death' }));
  await settled(page, '[data-testid=retry]');
  await expect(page.getByTestId('death-why')).not.toBeEmpty();
  expect(await page.locator('.screen-layer .btn.primary').count()).toBe(1);
  expect(await lowContrast(page), 'contrastes de l’écran de mort').toEqual([]);
  expect(await smallTargets(page), 'cibles de l’écran de mort').toEqual([]);
  await page.getByTestId('retry').tap();
  await expect.poll(() => page.evaluate(() => window.__kev!.state())).toBe('playing');

  // Au retour, la partie se reprend d'un toucher et la main ne revient plus.
  await page.reload();
  await settled(page, '[data-testid=continue]');
  const again = (await page.getByTestId('continue').boundingBox())!;
  expect((again.y + again.height / 2) / H).toBeGreaterThanOrEqual(0.72);
  await page.getByTestId('continue').tap();
  await expect.poll(() => page.evaluate(() => window.__kev!.state())).toBe('playing');
  await page.waitForTimeout(500);
  await expect(coach).toBeHidden();
  expect(errors).toEqual([]);
});
