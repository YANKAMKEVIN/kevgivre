/**
 * Parcours complet de l'appli Android de KEVGIVRE sur un vrai Android (émulateur de la CI ou
 * téléphone branché en USB) : installation, démarrage, polices embarquées, pont natif, menus au
 * doigt, vraie exploration au doigt (bâton tactile, sac), bouton retour (menus, sac, pause,
 * titre), arrière-plan (partie en pause et gardée), paysage, travail du jeu par image, reprise au titre,
 * puis sortie de l'appli.
 *
 * Lancer : npm run mobile:test -- [chemin/vers/app.apk]
 * (APK de debug par défaut : il autorise l'inspection de la WebView par adb)
 */
import { spawn } from 'node:child_process';
import { createWriteStream, mkdirSync, readFileSync } from 'node:fs';
import { back, check, diag, finish, front, homeAndBack, inForeground, launch, MAX_WORK_P50, MAX_WORK_P95, measureFrames, rotate, screenPoint, sh, shot, sleep, tapOn, until, VERSION } from './android-kit.mjs';

const APK = process.argv[2] || 'android/app/build/outputs/apk/debug/app-debug.apk';
const etat = (page) => page.evaluate(() => window.__kev.state());
const ecranTitre = () => window.__kev.state() === 'title' && !!document.querySelector('[data-testid=new-game]');

/** Bouton retour, puis attente de l'état attendu. */
async function retourVers(page, libelle, fn, arg = null) {
  await back();
  if (await until(page, libelle, fn, 8000, arg)) check(true, libelle);
  else await diag(libelle);
}

/** Remet l'appli au premier plan et l'exploration en marche (l'écran d'accueil d'Android repasse
 * parfois devant l'appli sur l'émulateur, ce qui ouvre la pause). */
async function enJeu(page) {
  await front();
  for (let k = 0; k < 3 && (await etat(page)) === 'overlay'; k++) {
    await back();
    await sleep(500);
  }
}

// Journal d'Android en continu dans un fichier : il reste lisible même si la WebView ou l'émulateur s'arrête net.
mkdirSync('e2e/out', { recursive: true });
const journal = createWriteStream('e2e/out/logcat-continu.txt');
const logcat = spawn('adb', ['logcat', '-v', 'time'], { stdio: ['ignore', 'pipe', 'ignore'] });
logcat.stdout.pipe(journal);
const finJournal = () => {
  logcat.kill();
  const lignes = readFileSync('e2e/out/logcat-continu.txt', 'utf8').split('\n');
  const utiles = lignes.filter((l) => /chromium|WebView|renderer|lowmem|lmkd|kill|crash|SIGSEGV|OOM|ActivityManager|ActivityTaskManager|Capacitor|AndroidRuntime|DEBUG|libc|watchdog|Zygote/i.test(l));
  console.log(`      journal continu (${lignes.length} lignes), dernières lignes utiles :\n${utiles.slice(-80).map((l) => '      | ' + l.trim()).join('\n')}`);
};

let error = null;
try {
  const t0 = Date.now();
  const page = await launch(APK);
  await until(page, 'le jeu démarre', ecranTitre, 60000);
  check(true, `appli ouverte et écran titre affiché en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  // Charge les polices depuis les fichiers de l'appli (elles ne sont lues qu'à leur premier usage).
  await page.evaluate(() => Promise.all(['700 20px "Cormorant Garamond"', '400 20px "Special Elite"', '600 20px Inter'].map((f) => document.fonts.load(f))).then(() => document.fonts.ready)).catch(() => {});
  check(
    await page.evaluate(() => ['Cormorant Garamond', 'Special Elite', 'Inter'].every((n) => [...document.fonts].some((f) => f.family.replace(/"/g, '') === n && f.status === 'loaded'))),
    'polices embarquées chargées (hors ligne)',
  );
  check(await page.evaluate(() => window.Capacitor?.isNativePlatform() && document.documentElement.classList.contains('natif')), 'pont natif Capacitor actif');
  check((await sh('logcat -d -s Capacitor/Console:*')).includes(`KEVGIVRE natif prêt v${VERSION}`), `plugin App branché (journal : « natif prêt v${VERSION} »)`);
  check(await page.evaluate(() => !navigator.serviceWorker?.controller), "pas de service worker dans l'appli (fichiers déjà embarqués)");
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'portrait : aucun débordement horizontal');
  await shot('1-titre');

  // Menus au doigt ; le bouton retour fait comme leur bouton « Retour ».
  for (const [bouton, ecran] of [['settings', 'paramètres'], ['gallery', 'galerie'], ['new-game', 'difficulté']]) {
    await tapOn(page, `[data-testid=${bouton}]`);
    await until(page, `${ecran} au toucher`, () => !!document.querySelector('.screen-layer [data-testid=back]'));
    await retourVers(page, `retour depuis ${ecran} : titre`, ecranTitre);
  }

  // Nouvelle partie au doigt.
  await tapOn(page, '[data-testid=new-game]');
  await until(page, 'difficulté', () => !!document.querySelector('[data-testid=diff-hiver]'));
  // L'écran de difficulté arrive en fondu : si le premier toucher tombe pendant l'animation, on retouche.
  await sleep(800);
  for (let k = 0; k < 3 && (await page.evaluate(() => window.__kev.state())) !== 'playing'; k++) {
    if (await page.evaluate(() => !!document.querySelector('[data-testid=diff-hiver]'))) await tapOn(page, '[data-testid=diff-hiver]');
    await page.waitForFunction(() => window.__kev.state() === 'playing', null, { timeout: 8000 }).catch(() => {});
  }
  // La partie a pu démarrer puis passer en pause si l'écran d'accueil d'Android est repassé devant.
  if (!(await until(page, 'la partie commence', () => ['playing', 'overlay'].includes(window.__kev.state()), 20000))) {
    throw new Error(`la partie n'a pas commencé (état : ${await page.evaluate(() => window.__kev.state())}, écran : ${await page.evaluate(() => document.querySelector('.screen-layer [data-screen]')?.dataset.screen ?? 'aucun')})`);
  }
  await enJeu(page);
  await sleep(1500);

  // Bâton tactile : un vrai glissement du pouce vers le haut fait avancer Agathe.
  let bouge = false;
  for (let k = 0; k < 4 && !bouge; k++) {
    await enJeu(page);
    const p0 = await page.evaluate(() => window.__kev.player());
    const z = await page.evaluate(() => { const b = document.querySelector('[data-testid=stick-zone]').getBoundingClientRect(); return { x: b.left + 90, y: b.top + b.height * 0.6 }; });
    const a = await screenPoint(page, z.x, z.y);
    const b = await screenPoint(page, z.x, z.y - 50);
    await sh(`input swipe ${a.x} ${a.y} ${b.x} ${b.y} 1500`);
    const p1 = await page.evaluate(() => window.__kev.player());
    bouge = Math.hypot(p1.x - p0.x, p1.y - p0.y) > 0.5;
  }
  check(bouge, 'bâton tactile : le personnage avance au doigt');
  await shot('2-exploration');

  await enJeu(page);
  // Perf : le travail du jeu par image est jugé ; la cadence (affichage de l'émulateur) est donnée pour information.
  const { fps, work } = await measureFrames(page);
  console.log(`      cadence en exploration : ${fps.toFixed(1)} images/s (affichage de l'émulateur, pour information)`);
  check(
    work.frames >= 5 && work.p50 <= MAX_WORK_P50 && work.p95 <= MAX_WORK_P95,
    `travail du jeu par image en exploration : médiane ${work.p50.toFixed(1)} ms (max ${MAX_WORK_P50}), 95 % sous ${work.p95.toFixed(1)} ms (max ${MAX_WORK_P95}), ${work.frames} images`,
  );

  // Sac au doigt : le retour le referme ; en exploration, le retour ouvre la pause, puis la referme.
  await enJeu(page);
  await tapOn(page, '[data-testid=btn-bag]');
  await until(page, 'sac au toucher', () => !!document.querySelector('[data-testid=inventory]'));
  await shot('3-sac');
  await retourVers(page, 'retour sur le sac : il se referme, l’exploration reprend', () => window.__kev.state() === 'playing');
  await retourVers(page, "retour en exploration : pause (l'appli ne se ferme pas)", () => !!document.querySelector('[data-testid=pause-menu]'));
  await shot('4-pause');
  await retourVers(page, 'retour en pause : l’exploration reprend', () => window.__kev.state() === 'playing');

  // Arrière-plan (bouton accueil) : partie en pause et gardée pour la reprise.
  await enJeu(page);
  await page.evaluate(() => localStorage.removeItem('kevgivre.save'));
  await homeAndBack();
  await sleep(1500);
  const sauve = await page.evaluate(() => !!localStorage.getItem('kevgivre.save') && !!window.__kev.profile().suspend);
  const pause = (await etat(page)) === 'overlay';
  if (!check(sauve && pause, `après un passage en arrière-plan : partie en pause et gardée (sauvegarde : ${sauve})`)) await diag('après accueil');

  // Paysage (téléphone tenu à l'horizontale), en pause.
  if (!pause) await back();
  await rotate(page, 1);
  const land = await page.evaluate(() => {
    const inside = (sel) => { const b = document.querySelector(sel)?.getBoundingClientRect(); return !!b && b.width > 0 && b.left >= -1 && b.right <= innerWidth + 1 && b.top >= -1 && b.bottom <= innerHeight + 1; };
    const c = document.querySelector('[data-testid=game-canvas]').getBoundingClientRect();
    return { w: innerWidth, h: innerHeight, landscape: innerWidth > innerHeight, overflow: document.documentElement.scrollWidth > innerWidth + 1, canvas: c.width >= innerWidth - 1 && c.height >= innerHeight - 1, reprendre: inside('[data-testid=resume]'), quitter: inside('[data-testid=quit]') };
  });
  check(land.landscape && !land.overflow && land.canvas && land.reprendre && land.quitter, `paysage : jeu plein écran et menu de pause entier (${JSON.stringify(land)})`);
  await shot('5-paysage');
  await rotate(page, 0);

  // « Quitter vers le titre » au doigt : la partie est gardée ; puis sortie par le bouton retour.
  // Juste après le retour en portrait, Android peut encore avaler un toucher (rotation de l'écran
  // en cours de finalisation) : on attend l'écran titre, et on retouche tant que la pause est là.
  for (let k = 0; k < 3 && !(await page.evaluate(ecranTitre)); k++) {
    if (await page.evaluate(() => !!document.querySelector('[data-testid=quit]'))) await tapOn(page, '[data-testid=quit]');
    await page.waitForFunction(ecranTitre, null, { timeout: 8000 }).catch(() => {});
  }
  await until(page, 'titre après « Quitter »', ecranTitre, 8000);
  check(await page.evaluate(() => !!document.querySelector('[data-testid=continue]')), 'partie gardée : « Reprendre » proposé au titre');
  await sleep(800);
  await back();
  await sleep(2500);
  if (!check(!(await inForeground()), "retour depuis le titre : l'appli se ferme")) await diag('retour au titre');
} catch (e) {
  error = e;
  finJournal();
  if (/closed/.test(String(e))) {
    await diag('page de la WebView fermée').catch(() => {});
    console.log((await sh('logcat -d -v time').catch(() => '')).split('\n').filter((l) => /chromium|WebView|renderer|lowmem|lmkd|kill|crash|SIGSEGV|OOM/i.test(l)).slice(-40).map((l) => '      | ' + l.trim()).join('\n'));
  }
}
await finish(error);
