import { Sound } from './audio/audio';
import { Bot } from './bot/bot';
import { FixedLoop } from './core/loop';
import { InputState, type UiCommand } from './input/input';
import { setupTouch } from './input/touch';
import { Renderer } from './render/renderer';
import { recordChapter1, recordFinal } from './save/progress';
import { browserStorage, SaveStore, type Profile, type Settings } from './save/save';
import { hasFlag } from './sim/world';
import { Game } from './sim/game';
import { computeRank } from './sim/rank';
import { cloneState, newGame } from './sim/state';
import type { Difficulty, GameEvent } from './sim/types';
import { clear, h } from './ui/dom';
import { Hud } from './ui/hud';
import { docReader, InventoryPanel, type InvTab } from './ui/inventory';
import { chapter2Intro, chapterEndScreen, endingScreen } from './ui/endings';
import { keypad, organ } from './ui/puzzles';
import { deathScreen, difficultyScreen, galleryScreen, loadScreen, pauseMenu, settingsScreen, titleScreen } from './ui/screens';
import { StovePanel } from './ui/stove';

export type AppState = 'title' | 'playing' | 'overlay' | 'dead' | 'ending';

/** Chef d'orchestre : écrans, boucle de jeu, sauvegarde, son et entrées. */
export class App {
  state: AppState = 'title';
  game: Game | null = null;
  bot: Bot | null = null;
  readonly loop: FixedLoop;
  readonly store = new SaveStore(browserStorage());
  profile: Profile;
  readonly sound = new Sound();
  readonly input = new InputState();
  readonly renderer: Renderer;
  private hud: Hud;
  private overlayLayer: HTMLElement;
  private screenLayer: HTMLElement;
  private overlay: (HTMLElement & { cleanup?: () => void }) | null = null;
  private deathT = 0;
  private t = 0;
  private threat = 0;

  constructor(private root: HTMLElement) {
    this.profile = this.store.load();
    const canvas = h('canvas.game', { 'data-testid': 'game-canvas' });
    this.renderer = new Renderer(canvas);
    this.hud = new Hud(
      () => this.command('pause'),
      () => this.openInventory('objets'),
      () => this.openInventory('carte'),
    );
    this.overlayLayer = h('div.overlay-layer');
    this.screenLayer = h('div.screen-layer');
    root.append(canvas, this.hud.el, this.overlayLayer, this.screenLayer);
    this.input.attach(canvas);
    this.input.onCommand = (c): void => this.command(c);
    setupTouch(
      this.hud.el,
      this.input,
      () => this.openInventory('objets'),
      () => this.openInventory('carte'),
    );
    this.applySettings(this.profile.settings);
    const resize = (): void => this.renderer.resize(window.innerWidth, window.innerHeight);
    window.addEventListener('resize', resize);
    resize();
    const unlock = (): void => this.sound.unlock();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    window.addEventListener('touchstart', () => document.body.classList.add('touch-on'), { passive: true });
    if (window.matchMedia?.('(pointer: coarse)').matches) document.body.classList.add('touch-on');
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.suspendGame();
        if (this.state === 'playing') this.command('pause');
        // Onglet caché : plus aucune image ni pas de simulation (batterie).
        this.loop.stop();
      } else {
        this.loop.start();
      }
      this.sound.suspend(document.hidden);
    });
    window.addEventListener('pagehide', () => this.suspendGame());
    this.loop = new FixedLoop(
      (dt) => this.step(dt),
      (_a, frameDt) => this.frame(frameDt),
    );
    this.showTitle();
    this.loop.start();
  }

  private setState(s: AppState): void {
    this.state = s;
    document.body.dataset.state = s;
  }

  // ——— Écrans ———

  private showScreen(el: HTMLElement): void {
    clear(this.screenLayer);
    this.screenLayer.append(el);
  }

  showTitle(): void {
    this.closeOverlay();
    this.game = null;
    this.bot = null;
    this.setState('title');
    this.sound.ambience('tempete');
    this.showScreen(
      titleScreen(this.profile, {
        cont: this.profile.suspend ? () => this.resumeSuspend() : null,
        play: () =>
          this.showScreen(
            difficultyScreen(
              this.profile,
              (d) => this.newGame(d),
              () => this.showTitle(),
            ),
          ),
        load: () =>
          this.showScreen(
            loadScreen(
              this.profile,
              (i) => this.loadSlot(i),
              () => this.showTitle(),
            ),
          ),
        settings: () =>
          this.showScreen(
            settingsScreen(
              this.profile.settings,
              (s) => this.changeSettings(s),
              () => this.showTitle(),
            ),
          ),
        gallery: () => this.showScreen(galleryScreen(this.profile, () => this.showTitle())),
      }),
    );
  }

  private changeSettings(s: Settings): void {
    this.profile.settings = s;
    this.applySettings(s);
    this.persist();
  }

  private applySettings(s: Settings): void {
    this.sound.setVolumes(s.music, s.sfx);
    this.renderer.fx.setReducedMotion(s.reducedMotion);
    if (this.renderer.low !== s.lowQuality) {
      this.renderer.low = s.lowQuality;
      this.renderer.resize(window.innerWidth, window.innerHeight);
    }
  }

  private persist(): void {
    this.store.save(this.profile);
  }

  // ——— Parties ———

  newGame(d: Difficulty, seed = (Date.now() & 0x7fffffff) >>> 0): void {
    this.begin(new Game(newGame(seed, d)));
  }

  private loadSlot(i: number): void {
    const slot = this.profile.slots[i];
    if (!slot) return;
    this.begin(new Game(cloneState(slot.state)));
  }

  private resumeSuspend(): void {
    const sus = this.profile.suspend;
    if (!sus) return;
    this.profile.suspend = null;
    this.persist();
    this.begin(new Game(cloneState(sus.state)));
  }

  private begin(game: Game): void {
    this.sound.unlock();
    this.game = game;
    game.s.mode = 'playing';
    this.renderer.invalidate();
    clear(this.screenLayer);
    this.closeOverlay();
    this.input.reset();
    this.setState('playing');
    this.sound.ambience(game.zone.def.ambience);
    this.hud.zoneCard(game.s.zone);
  }

  /** Mise en veille : la partie en cours est gardée pour une reprise unique. */
  private suspendGame(): void {
    const g = this.game;
    if (!g || g.s.mode !== 'playing' || this.bot) return;
    this.profile.suspend = { state: cloneState(g.s), savedAt: Date.now() };
    this.persist();
  }

  // ——— Boucle ———

  private step(dt: number): void {
    const g = this.game;
    if (!g) return;
    if (this.state === 'playing') {
      let input = this.input.read();
      if (this.bot) {
        try {
          input = this.bot.think(dt);
        } catch (err) {
          console.warn('[bot]', (err as Error).message);
          this.bot = null;
        }
      }
      g.step(dt, input);
      for (const e of g.drainEvents()) this.onEvent(e);
    }
    if (this.state === 'dead' && this.deathT > 0) {
      this.deathT -= dt;
      if (this.deathT <= 0) this.showDeath();
    }
  }

  private frame(dt: number): void {
    const g = this.game;
    if (!g) return;
    const live = this.state === 'playing' || this.state === 'dead';
    this.t += live ? dt : 0;
    this.renderer.render(g, this.t, live ? dt : 0);
    this.renderer.bottomPad = document.body.classList.contains('touch-on') ? 0.3 : 0;
    this.input.center = this.renderer.toScreen(g.s.p.x, g.s.p.y, this.input.center);
    if (this.state === 'playing') {
      this.hud.update(g, g.currentInteraction(), dt);
      let threat = 0;
      for (const e of g.s.enemies[g.s.zone] ?? []) {
        if (e.mode === 'chase' || e.mode === 'windup' || e.mode === 'charge')
          threat = Math.max(threat, 1 - Math.min(1, Math.hypot(e.x - g.s.p.x, e.y - g.s.p.y) / 9));
      }
      this.threat = threat;
      this.sound.update(dt, g.s.p.hp, this.threat);
    }
  }

  private onEvent(e: GameEvent): void {
    const g = this.game;
    if (!g) return;
    this.sound.onEvent(e);
    this.renderer.fx.onEvent(e);
    const human = !this.bot;
    switch (e.t) {
      case 'msg':
        this.hud.message(e.text);
        break;
      case 'zone':
        this.hud.zoneCard(e.id);
        this.sound.ambience(g.zone.def.ambience);
        this.sound.stinger('zone');
        break;
      case 'boss':
        this.hud.message(`${e.name} se dresse devant vous.`);
        this.sound.stinger('boss');
        break;
      case 'hurt':
        if (this.profile.settings.vibration) navigator.vibrate?.(e.dmg > 20 ? 120 : 60);
        break;
      case 'photo':
        if (!this.profile.photos.includes(e.id)) {
          this.profile.photos.push(e.id);
          this.persist();
        }
        break;
      case 'doc':
        if (human)
          this.openOverlay(
            h(
              'div.panel.reader',
              {},
              docReader(e.id, () => this.closeOverlay()),
            ),
          );
        break;
      case 'stove':
        if (human) this.openStove();
        break;
      case 'code':
        if (human)
          this.openOverlay(
            keypad(
              'Serrure à combinaison',
              (c) => g.submitCode(e.key, c),
              () => this.closeOverlay(),
              () => this.sound.ui('click'),
            ),
          );
        break;
      case 'organ':
        if (human)
          this.openOverlay(
            organ(
              (n) => g.playOrgan(n),
              () => this.closeOverlay(),
              (n) => this.sound.note(n),
            ),
          );
        break;
      case 'death':
        this.closeOverlay();
        this.setState('dead');
        this.deathT = 1.6;
        this.sound.stinger('death');
        break;
      case 'ending':
        this.finish(e.good, e.chapter);
        break;
      default:
        break;
    }
  }

  // ——— Surcouches ———

  private openOverlay(el: HTMLElement): void {
    this.closeOverlay();
    this.overlay = el;
    this.overlayLayer.append(el);
    this.overlayLayer.classList.add('on');
    this.input.reset();
    this.sound.ui('open');
    if (this.state === 'playing') this.setState('overlay');
  }

  closeOverlay(): void {
    if (!this.overlay) return;
    this.overlay.cleanup?.();
    this.overlay.remove();
    this.overlay = null;
    this.overlayLayer.classList.remove('on');
    this.input.reset();
    this.sound.ui('close');
    if (this.state === 'overlay') this.setState('playing');
  }

  openInventory(tab: InvTab): void {
    const g = this.game;
    if (!g || (this.state !== 'playing' && this.state !== 'overlay')) return;
    const panel = new InventoryPanel(
      g,
      tab,
      () => this.closeOverlay(),
      (k) => this.sound.ui(k),
    );
    this.openOverlay(panel.el);
  }

  private openStove(): void {
    const g = this.game;
    if (!g) return;
    const panel = new StovePanel(
      g,
      () => this.profile.slots,
      (i) => this.saveToSlot(i),
      () => this.closeOverlay(),
      () => this.sound.ui('click'),
    );
    this.openOverlay(panel.el);
  }

  /** Sauvegarde au poêle (renvoie false s'il manque une allumette). */
  saveToSlot(i: number): boolean {
    const g = this.game;
    if (!g || !g.payForSave()) return false;
    this.profile.slots[i] = { state: cloneState(g.s), savedAt: Date.now() };
    this.persist();
    return true;
  }

  command(c: UiCommand): void {
    if (c === 'inventory' || c === 'map') {
      if (this.state === 'overlay') this.closeOverlay();
      else this.openInventory(c === 'map' ? 'carte' : 'objets');
      return;
    }
    if (this.state === 'overlay') {
      this.closeOverlay();
      return;
    }
    if (this.state !== 'playing') return;
    this.openOverlay(
      pauseMenu({
        resume: () => this.closeOverlay(),
        bag: () => this.openInventory('objets'),
        settings: () =>
          this.openOverlay(
            h(
              'div.panel.settings-panel',
              {},
              settingsScreen(
                this.profile.settings,
                (s) => this.changeSettings(s),
                () => this.closeOverlay(),
              ),
            ),
          ),
        quit: () => {
          this.closeOverlay();
          this.suspendGame();
          this.showTitle();
        },
      }),
    );
  }

  // ——— Fins de partie ———

  private showDeath(): void {
    const hasSave = this.profile.slots.some(Boolean);
    this.showScreen(
      deathScreen({
        retry: () => {
          const g = this.game;
          if (!g) return;
          g.retryFromCheckpoint();
          g.s.mode = 'playing';
          this.begin(g);
        },
        load: hasSave
          ? () =>
              this.showScreen(
                loadScreen(
                  this.profile,
                  (i) => this.loadSlot(i),
                  () => this.showDeath(),
                ),
              )
          : null,
        title: () => this.showTitle(),
      }),
    );
  }

  private finish(good: boolean, chapter: 1 | 2): void {
    const g = this.game;
    if (!g) return;
    this.closeOverlay();
    this.setState('ending');
    this.sound.stinger('ending');
    const p = this.profile;
    if (chapter === 1) {
      const unlocked = recordChapter1(p, good);
      this.persist();
      if (this.bot) {
        this.startChapter2();
        return;
      }
      this.showScreen(
        chapterEndScreen(
          g.s,
          good,
          unlocked,
          () => this.showScreen(chapter2Intro(hasFlag(g.s, 'lucien_sauve'), () => this.startChapter2())),
          () => {
            g.startChapter2();
            g.drainEvents();
            this.suspendGame();
            this.showTitle();
          },
        ),
      );
      return;
    }
    const rank = computeRank(g.s);
    recordFinal(p, g.s, rank, good);
    this.persist();
    this.showScreen(endingScreen(g.s, good, rank, () => this.showTitle()));
  }

  /** Enchaîne sur le chapitre II avec la même partie. */
  startChapter2(): void {
    const g = this.game;
    if (!g) return;
    g.startChapter2();
    for (const e of g.drainEvents()) this.onEvent(e);
    this.begin(g);
  }
}
