import { Sound } from './audio/audio';
import { Bot } from './bot/bot';
import { FixedLoop } from './core/loop';
import { InputState, type UiCommand } from './input/input';
import { setupTouch } from './input/touch';
import { Renderer } from './render/renderer';
import { recordChapter1, recordFinal } from './save/progress';
import { browserStorage, SaveStore, type Profile, type Settings } from './save/save';
import { Game } from './sim/game';
import { computeRank } from './sim/rank';
import { cloneState, newGame, threatLevel } from './sim/state';
import type { Difficulty, GameEvent } from './sim/types';
import { wirePlatform } from './platform';
import { Coach } from './ui/coach';
import { clear, h } from './ui/dom';
import { Hud } from './ui/hud';
import { InventoryPanel, type InvTab } from './ui/inventory';
import { appMenus, type MenuNav } from './ui/menunav';
import { OverlayLayer } from './ui/overlay';
import { endingScreen } from './ui/endings';
import { chapterOneEnd, deathMenu, eventOverlay, pauseOverlay, titleMenu, type MenuHost } from './ui/flow';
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
  readonly coach = new Coach(() => this.persist());
  readonly nav: MenuNav;
  readonly overlays: OverlayLayer;
  readonly screenLayer: HTMLElement;
  private deathT = 0;
  private t = 0;
  private threat = 0;
  private readonly close = (): void => this.overlays.close();
  private readonly click = (): void => this.sound.ui('click');

  constructor(private root: HTMLElement) {
    this.profile = this.store.load();
    const canvas = h('canvas.game', { 'data-testid': 'game-canvas' });
    this.renderer = new Renderer(canvas);
    this.hud = new Hud(
      () => this.command('pause'),
      () => this.openInventory('objets'),
      () => this.openInventory('carte'),
    );
    this.overlays = new OverlayLayer({
      opened: () => {
        this.input.reset();
        this.sound.ui('open');
        if (this.state === 'playing') this.setState('overlay');
      },
      closed: () => {
        this.input.reset();
        this.sound.ui('close');
        if (this.state === 'overlay') this.setState('playing');
      },
    });
    this.screenLayer = h('div.screen-layer');
    root.append(canvas, this.hud.el, this.coach.el, this.overlays.el, this.screenLayer);
    this.input.attach(canvas);
    this.input.onCommand = (c): void => this.command(c);
    this.nav = appMenus(this);
    setupTouch(
      this.hud.el,
      this.input,
      () => this.openInventory('objets'),
      () => this.openInventory('carte'),
    );
    this.applySettings(this.profile.settings);
    wirePlatform({
      resize: () => this.renderer.resize(window.innerWidth, window.innerHeight),
      gesture: () => this.sound.unlock(),
      pageHide: () => this.suspendGame(),
      visibility: (hidden) => {
        if (hidden) {
          this.suspendGame();
          if (this.state === 'playing') this.command('pause');
          // Onglet caché : plus aucune image ni pas de simulation (batterie).
          this.loop.stop();
        } else {
          this.loop.start();
        }
        this.sound.suspend(hidden);
      },
    });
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

  /** Ce que les menus peuvent demander à l'application. */
  private readonly menus: MenuHost = {
    show: (el) => this.showScreen(el),
    newGame: (d) => this.newGame(d),
    loadSlot: (i) => this.loadSlot(i),
    changeSettings: (s) => this.changeSettings(s),
  };

  showTitle(): void {
    this.overlays.close();
    this.game = null;
    this.bot = null;
    this.setState('title');
    this.sound.ambience('tempete');
    const cont = this.profile.suspend ? (): void => this.resumeSuspend() : null;
    this.showScreen(titleMenu(this.profile, this.menus, cont, () => this.showTitle()));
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
    this.overlays.close();
    this.input.reset();
    this.setState('playing');
    this.sound.ambience(game.zone.def.ambience);
    this.hud.zoneCard(game.s.zone);
    this.coach.begin(game);
  }

  /** Mise en veille : la partie en cours est gardée pour une reprise unique. */
  suspendGame(): void {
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
    this.nav.poll(dt);
    const g = this.game;
    if (!g) return;
    const live = this.state === 'playing' || this.state === 'dead';
    this.t += live ? dt : 0;
    this.renderer.render(g, this.t, live ? dt : 0);
    this.renderer.bottomPad = document.body.classList.contains('touch-on') ? 0.3 : 0;
    this.input.center = this.renderer.toScreen(g.s.p.x, g.s.p.y, this.input.center);
    if (this.state === 'playing') {
      this.hud.update(g, g.currentInteraction(), dt);
      this.coach.update(g, this.profile, !this.bot);
      this.threat = threatLevel(g.s);
      this.sound.update(dt, g.s.p.hp, this.threat);
    }
  }

  private onEvent(e: GameEvent): void {
    const g = this.game;
    if (!g) return;
    this.sound.onEvent(e);
    this.renderer.fx.onEvent(e);
    const human = !this.bot;
    this.coach.onEvent(e);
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
      case 'code':
      case 'organ': {
        const sfx = { click: this.click, note: (n: string) => this.sound.note(n) };
        const el = human ? eventOverlay(e, g, this.close, sfx) : null;
        if (el) this.overlays.show(el);
        break;
      }
      case 'stove':
        if (human) this.openStove();
        break;
      case 'death':
        this.overlays.close();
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

  openInventory(tab: InvTab): void {
    const g = this.game;
    if (!g || (this.state !== 'playing' && this.state !== 'overlay')) return;
    const panel = new InventoryPanel(g, tab, this.close, (k) => this.sound.ui(k));
    this.overlays.show(panel.el);
  }

  private openStove(): void {
    const g = this.game;
    if (!g) return;
    const panel = new StovePanel(
      g,
      () => this.profile.slots,
      (i) => this.saveToSlot(i),
      this.close,
      this.click,
    );
    this.overlays.show(panel.el);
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
      if (this.state === 'overlay') this.overlays.close();
      else this.openInventory(c === 'map' ? 'carte' : 'objets');
      return;
    }
    if (this.state === 'overlay') {
      this.overlays.close();
      return;
    }
    if (this.state !== 'playing') return;
    const quit = (): void => {
      this.overlays.close();
      this.suspendGame();
      this.showTitle();
    };
    const overlay = { open: (el: HTMLElement) => this.overlays.show(el), close: this.close };
    this.overlays.show(
      pauseOverlay(
        () => this.profile.settings,
        this.menus,
        overlay,
        () => this.openInventory('objets'),
        quit,
      ),
    );
  }

  // ——— Fins de partie ———

  private showDeath(): void {
    const g = this.game;
    if (!g) return;
    const retry = (): void => {
      g.retryFromCheckpoint();
      g.s.mode = 'playing';
      this.begin(g);
    };
    this.showScreen(deathMenu(this.profile, this.menus, g.s, { retry, title: () => this.showTitle() }));
  }

  private finish(good: boolean, chapter: 1 | 2): void {
    const g = this.game;
    if (!g) return;
    this.overlays.close();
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
      const later = (): void => {
        g.startChapter2();
        g.drainEvents();
        this.suspendGame();
        this.showTitle();
      };
      this.showScreen(chapterOneEnd(g, good, unlocked, this.menus, { next: () => this.startChapter2(), later }));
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
