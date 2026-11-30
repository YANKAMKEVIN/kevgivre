import { DOCS, getDoc, type DocId } from '../data/documents';
import { HEALS, ITEMS, type ItemId } from '../data/items';
import { PHOTOS } from '../data/photos';
import { ZONE_DEFS } from '../data/zones';
import { drawIcon } from '../render/icons';
import type { Game } from '../sim/game';
import type { Slot } from '../sim/types';
import { art, button, clear, h } from './dom';
import { healthLabel } from './hud';
import { drawMap, visitedZones } from './map';

export type InvTab = 'objets' | 'documents' | 'carte' | 'souvenirs';

/** Pictogramme d'objet sur un petit canevas net (densité d'écran prise en compte). */
export function iconCanvas(id: ItemId, size = 44): HTMLCanvasElement {
  const c = document.createElement('canvas');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  c.width = size * dpr;
  c.height = size * dpr;
  c.style.width = `${size}px`;
  c.style.height = `${size}px`;
  const g = c.getContext('2d');
  if (g) {
    g.scale(dpr, dpr);
    drawIcon(g, ITEMS[id].icon, size / 2, size / 2, size * 1.15, ITEMS[id].tint);
  }
  return c;
}

/** Case d'inventaire (objet et quantité). */
export function slotEl(
  slot: Slot | undefined,
  testid: string,
  onClick: () => void,
  selected = false,
  equipped = false,
): HTMLElement {
  const el = h('button.slot', {
    'data-testid': testid,
    type: 'button',
    class: `slot${selected ? ' sel' : ''}${equipped ? ' eq' : ''}${slot ? '' : ' empty'}`,
  });
  if (slot) {
    el.append(iconCanvas(slot.id));
    if (ITEMS[slot.id].stack > 1) el.append(h('span.qty', {}, String(slot.n)));
    el.title = ITEMS[slot.id].name;
  }
  el.addEventListener('click', onClick);
  return el;
}

/** Lecteur de document : papier jauni, illustration éventuelle. */
export function docReader(id: DocId, onBack: (() => void) | null): HTMLElement {
  const d = getDoc(id);
  const paper = h('article.paper', { 'data-testid': 'doc-reader' }, h('h3', {}, d.title), ...d.body.map((p) => h('p', {}, p)));
  if (d.art) paper.prepend(art(d.art, 'doc-art'));
  if (onBack) paper.append(button('Retour', onBack, 'ghost', 'doc-back'));
  return paper;
}

/**
 * Inventaire à onglets : objets (utiliser, combiner, jeter), documents lus,
 * plan des zones explorées et photographies trouvées.
 */
export class InventoryPanel {
  readonly el: HTMLElement;
  private body: HTMLElement;
  private tabs = new Map<InvTab, HTMLElement>();
  private sel = -1;
  private combining = -1;
  private mapZone: string;

  constructor(
    private game: Game,
    private tab: InvTab,
    private onClose: () => void,
    private sound: (k: 'click' | 'error') => void,
  ) {
    this.mapZone = game.s.zone;
    const bar = h('div.tabs', { role: 'tablist' });
    const labels: Array<[InvTab, string]> = [
      ['objets', 'Objets'],
      ['documents', 'Documents'],
      ['carte', 'Carte'],
      ['souvenirs', 'Souvenirs'],
    ];
    for (const [id, label] of labels) {
      const b = button(label, () => this.show(id), 'tab', `tab-${id}`);
      this.tabs.set(id, b);
      bar.append(b);
    }
    this.body = h('div.tab-body');
    this.el = h(
      'div.panel.inventory',
      { 'data-testid': 'inventory' },
      h('div.panel-head', {}, bar, button('Fermer', onClose, 'ghost small', 'close')),
      this.body,
    );
    this.show(tab);
  }

  show(tab: InvTab): void {
    this.tab = tab;
    for (const [id, b] of this.tabs) b.classList.toggle('on', id === tab);
    clear(this.body);
    if (tab === 'objets') this.renderItems();
    else if (tab === 'documents') this.renderDocs();
    else if (tab === 'carte') this.renderMap();
    else this.renderPhotos();
  }

  private renderItems(): void {
    const s = this.game.s;
    const grid = h('div.grid');
    for (let i = 0; i < s.cap; i++) {
      const slot = s.inv[i];
      grid.append(
        slotEl(
          slot,
          `inv-slot-${i}`,
          () => this.clickSlot(i),
          i === this.sel || i === this.combining,
          !!slot && slot.id === s.p.weapon,
        ),
      );
    }
    // Au clavier et à la manette, le sac s'ouvre sur la première case.
    grid.firstElementChild?.setAttribute('data-autofocus', '');
    const hl = healthLabel(s.p.hp);
    const status = h(
      'div.inv-status',
      {},
      h('span', {}, 'État : ', h('b', { class: hl.cls }, hl.text)),
      h('span', {}, `Places : ${s.inv.length} / ${s.cap}`),
    );
    const detail = h('div.detail', { 'data-testid': 'item-detail' });
    const slot = s.inv[this.sel];
    if (this.combining >= 0) {
      detail.append(
        h('p.hint', {}, `Combiner « ${ITEMS[s.inv[this.combining]?.id ?? 'couteau'].name} » avec… (choisissez un objet)`),
        button('Annuler', () => this.resetSel(), 'ghost small'),
      );
    } else if (slot) {
      const def = ITEMS[slot.id];
      const actions = h('div.actions');
      if (def.cat === 'arme')
        actions.append(
          button(
            s.p.weapon === slot.id ? 'En main' : 'Équiper',
            () => this.act(() => this.game.useItem(this.sel)),
            '',
            'inv-use',
            s.p.weapon === slot.id,
          ),
        );
      else if (HEALS[slot.id] !== undefined || slot.id === 'huile')
        actions.append(button('Utiliser', () => this.act(() => this.game.useItem(this.sel)), '', 'inv-use'));
      actions.append(button('Combiner', () => this.startCombine(), 'ghost', 'inv-combine'));
      if (def.cat !== 'cle' && def.cat !== 'special' && slot.id !== 'couteau')
        actions.append(button('Jeter', () => this.act(() => this.game.discard(this.sel)), 'ghost danger', 'inv-discard'));
      detail.append(iconCanvas(slot.id, 72), h('h3', {}, def.name), h('p', {}, def.desc), actions);
    } else {
      detail.append(h('p.hint', {}, 'Touchez un objet pour l’examiner. Deux objets peuvent parfois se combiner.'));
    }
    this.body.append(h('div.items', {}, h('div.items-left', {}, grid, status), detail));
  }

  private act(f: () => void): void {
    f();
    this.sound('click');
    this.resetSel();
  }

  private resetSel(): void {
    this.sel = -1;
    this.combining = -1;
    this.show('objets');
  }

  private startCombine(): void {
    this.combining = this.sel;
    this.sel = -1;
    this.show('objets');
  }

  private clickSlot(i: number): void {
    if (this.combining >= 0) {
      if (i !== this.combining && this.game.s.inv[i]) {
        const ok = this.game.combine(this.combining, i);
        this.sound(ok ? 'click' : 'error');
      }
      this.resetSel();
      return;
    }
    this.sel = this.game.s.inv[i] ? i : -1;
    this.sound('click');
    this.show('objets');
  }

  private renderDocs(): void {
    const s = this.game.s;
    const list = h('div.doc-list');
    for (const id of s.docs) list.append(button(DOCS[id].title, () => this.openDoc(id), 'doc-item', `doc-${id}`));
    if (!s.docs.length) list.append(h('p.hint', {}, 'Aucun document.'));
    this.body.append(list);
  }

  private openDoc(id: DocId): void {
    clear(this.body);
    this.body.append(docReader(id, () => this.show('documents')));
  }

  private renderMap(): void {
    const s = this.game.s;
    const chips = h('div.chips');
    for (const id of visitedZones(s))
      chips.append(
        button(
          ZONE_DEFS[id].name,
          () => ((this.mapZone = id), this.show('carte')),
          id === this.mapZone ? 'chip on' : 'chip',
          `map-${id}`,
        ),
      );
    const canvas = h('canvas.map-canvas', { 'data-testid': 'map-canvas' });
    const wrap = h('div.map-wrap', {}, canvas);
    const legend = h(
      'div.legend',
      {},
      h('span', {}, h('i.lg-stove'), 'Poêle'),
      h('span', {}, h('i.lg-open'), 'Passage ouvert'),
      h('span', {}, h('i.lg-locked'), 'Verrouillé'),
      h('span', {}, h('i.lg-item'), 'Objet repéré'),
    );
    this.body.append(chips, wrap, legend);
    const id = visitedZones(s).find((z) => z === this.mapZone) ?? s.zone;
    requestAnimationFrame(() =>
      drawMap(canvas, s, id, Math.max(200, wrap.clientWidth - 8), Math.max(160, window.innerHeight * 0.55)),
    );
  }

  private renderPhotos(): void {
    const s = this.game.s;
    const grid = h('div.photos');
    for (const ph of PHOTOS) {
      const found = s.photos.includes(ph.id);
      const card = h('figure.photo', { class: `photo${found ? '' : ' missing'}`, 'data-testid': `photo-${ph.id}` });
      if (found) card.append(art(ph.art, 'photo-img'), h('figcaption', {}, h('b', {}, ph.title), h('span', {}, ph.caption)));
      else
        card.append(
          h('div.photo-img'),
          h('figcaption', {}, h('b', {}, `Photographie ${ph.id}`), h('span', {}, 'Pas encore trouvée.')),
        );
      grid.append(card);
    }
    this.body.append(h('p.hint', {}, `${s.photos.length} / 12 photographies`), grid);
  }
}
