import { ITEMS } from '../data/items';
import { ZONE_DEFS } from '../data/zones';
import type { SlotData } from '../save/save';
import { CHEST_CAPACITY, type Game } from '../sim/game';
import { count } from '../sim/inventory';
import { button, clear, formatClock, formatDate, h } from './dom';
import { slotEl } from './inventory';

/** Résumé d'un emplacement de sauvegarde. */
export function slotSummary(d: SlotData | null): string {
  if (!d) return 'Vide';
  return `${ZONE_DEFS[d.state.zone].name} · ${formatClock(d.state.time)} · ${formatDate(d.savedAt)}`;
}

/**
 * Le poêle : seul lieu sûr. On s'y réchauffe, on y sauvegarde (une allumette
 * en Hiver et Blizzard) et on y range ses affaires dans la malle partagée.
 */
export class StovePanel {
  readonly el: HTMLElement;
  private body: HTMLElement;

  constructor(
    private game: Game,
    private slots: () => Array<SlotData | null>,
    private onSave: (i: number) => boolean,
    private onClose: () => void,
    private click: () => void,
  ) {
    this.body = h('div.stove-body');
    this.el = h('div.panel.stove', { 'data-testid': 'stove' }, this.body);
    this.menu();
  }

  private menu(note = ''): void {
    clear(this.body);
    const cost = this.game.diff.saveCost;
    const matches = count(this.game.s.inv, 'allumettes');
    this.body.append(
      h('h3', {}, 'Le poêle'),
      h('p.hint', {}, 'La fonte ronronne. Ici, le froid recule et rien ne vous suit.'),
      note ? h('p.note', {}, note) : '',
      h(
        'div.menu',
        {},
        button(
          cost ? `Sauvegarder (1 allumette · ${matches} restantes)` : 'Sauvegarder',
          () => this.saveMenu(),
          '',
          'stove-save',
          cost && matches <= 0,
        ),
        button('Ouvrir la malle', () => this.chest(), '', 'stove-chest'),
        button('Repartir', this.onClose, 'ghost', 'close'),
      ),
    );
  }

  private saveMenu(): void {
    clear(this.body);
    const list = h('div.menu');
    this.slots().forEach((d, i) => {
      list.append(
        button(
          `Carnet ${i + 1} — ${slotSummary(d)}`,
          () => {
            this.click();
            const ok = this.onSave(i);
            this.menu(
              ok ? `Partie inscrite dans le carnet ${i + 1}.` : 'Impossible de sauvegarder : il vous faut une allumette.',
            );
          },
          'slot-btn',
          `save-slot-${i}`,
        ),
      );
    });
    this.body.append(
      h('h3', {}, 'Sauvegarder'),
      h('p.hint', {}, 'Choisissez un carnet. L’ancien contenu sera remplacé.'),
      list,
      button('Retour', () => this.menu(), 'ghost small', 'back'),
    );
  }

  private chest(sel = ''): void {
    clear(this.body);
    const s = this.game.s;
    const inv = h('div.grid');
    for (let i = 0; i < s.cap; i++) {
      inv.append(
        slotEl(s.inv[i], `bag-slot-${i}`, () => {
          if (!s.inv[i]) return;
          this.click();
          const name = ITEMS[s.inv[i]?.id ?? 'couteau'].name;
          const ok = this.game.toChest(i);
          this.chest(ok ? `Rangé : ${name}.` : 'Gardez au moins le couteau.');
        }),
      );
    }
    const chest = h('div.grid.chest-grid');
    s.chest.forEach((slot, i) => {
      chest.append(
        slotEl(slot, `chest-slot-${i}`, () => {
          this.click();
          const ok = this.game.fromChest(i);
          this.chest(ok ? `Repris : ${ITEMS[slot.id].name}.` : 'Votre sac est plein.');
        }),
      );
    });
    if (!s.chest.length) chest.append(h('p.hint', {}, 'La malle est vide.'));
    this.body.append(
      h('h3', {}, 'La malle'),
      h('p.hint', {}, 'Toutes les malles du sanatorium communiquent. Touchez un objet pour le déplacer.'),
      sel ? h('p.note', {}, sel) : '',
      h(
        'div.chest',
        {},
        h('section', {}, h('h4', {}, `Sac (${s.inv.length}/${s.cap})`), inv),
        h('section', {}, h('h4', {}, `Malle (${s.chest.length}/${CHEST_CAPACITY})`), chest),
      ),
      button('Retour', () => this.menu(), 'ghost small', 'back'),
    );
  }
}
