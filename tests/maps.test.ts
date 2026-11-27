import { describe, expect, it } from 'vitest';
import { DOCS } from '../src/data/documents';
import { ITEMS } from '../src/data/items';
import { ZONE_DEFS } from '../src/data/zones';
import { allSettableFlags } from '../src/sim/interact';
import { newGame } from '../src/sim/state';
import { getZone } from '../src/sim/world';
import { unreachableEntities } from '../src/world/reach';
import { ZONE_IDS } from '../src/world/types';
import { parseZone } from '../src/world/zone';
import { allOpen } from './helpers';

describe('cartes', () => {
  it.each(ZONE_IDS)('%s : lignes de même largeur et légende complète', (id) => {
    const def = ZONE_DEFS[id];
    const widths = new Set(def.map.map((r) => r.length));
    expect(widths.size).toBe(1);
    expect(() => parseZone(def)).not.toThrow();
  });

  it.each(ZONE_IDS)('%s : toutes les entités sont accessibles une fois les serrures ouvertes', (id) => {
    const s = allOpen(newGame(1, 'hiver'));
    expect(unreachableEntities(s, getZone(id))).toEqual([]);
  });

  it('chaque sortie mène à une ancre existante de la zone voisine', () => {
    for (const id of ZONE_IDS) {
      for (const e of getZone(id).ents) {
        if (e.def.k !== 'exit') continue;
        expect(getZone(e.def.to).anchor(e.def.at), `${e.key} → ${e.def.to}:${e.def.at}`).toBeDefined();
      }
    }
  });

  it('les sorties sont réciproques', () => {
    for (const id of ZONE_IDS) {
      for (const e of getZone(id).ents) {
        if (e.def.k !== 'exit') continue;
        const back = getZone(e.def.to).ents.some((x) => x.def.k === 'exit' && x.def.to === id);
        expect(back, `${e.key}`).toBe(true);
      }
    }
  });

  it('toute clé exigée existe quelque part dans le monde', () => {
    const items = new Set<string>();
    for (const id of ZONE_IDS) for (const e of getZone(id).ents) if (e.def.k === 'item') items.add(e.def.item);
    for (const id of ZONE_IDS) {
      for (const e of getZone(id).ents) {
        const d = e.def;
        if ((d.k === 'door' || d.k === 'exit') && d.lock && 'key' in d.lock)
          expect(items.has(d.lock.key), `${e.key} : ${d.lock.key}`).toBe(true);
        if (d.k === 'socket' && d.item !== 'serum') expect(items.has(d.item), `${e.key} : ${d.item}`).toBe(true);
      }
    }
  });

  it('tout drapeau exigé peut être levé', () => {
    const settable = allSettableFlags();
    for (const id of ZONE_IDS) {
      for (const e of getZone(id).ents) {
        const d = e.def;
        if (d.needs && !d.needs.startsWith('open:')) expect(settable.has(d.needs), `${e.key} needs ${d.needs}`).toBe(true);
        if ((d.k === 'door' || d.k === 'exit') && d.lock && 'flags' in d.lock)
          for (const f of d.lock.flags) expect(settable.has(f), `${e.key} : ${f}`).toBe(true);
      }
    }
  });

  it('chaque code de porte est donné par un document', () => {
    const texts = Object.values(DOCS)
      .flatMap((d) => d.body)
      .join(' ');
    for (const id of ZONE_IDS) {
      for (const e of getZone(id).ents) {
        const d = e.def;
        if ((d.k === 'door' || d.k === 'exit') && d.lock && 'code' in d.lock) {
          const code = d.lock.code;
          // Certains codes sont des énigmes : l'indice est indirect.
          const clues: Record<string, RegExp> = {
            '1704': /17 avril/,
            '3712': /sujet 3, puis sujet 7, puis sujet 12/,
            '1898': /mil huit cent quatre-vingt-dix-huit/,
            '2614': /vingt-six mètres quatorze/,
          };
          const found = texts.includes(code) || (clues[code]?.test(texts) ?? false);
          expect(found, `code ${code}`).toBe(true);
        }
      }
    }
  });

  it('chaque document et chaque photographie sont placés une seule fois', () => {
    const docs: string[] = [];
    const photos: number[] = [];
    for (const id of ZONE_IDS) {
      for (const e of getZone(id).ents) {
        if (e.def.k === 'doc') docs.push(e.def.doc);
        if (e.def.k === 'photo') photos.push(e.def.id);
      }
    }
    expect(new Set(docs).size).toBe(docs.length);
    expect([...photos].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    for (const d of docs) expect(DOCS).toHaveProperty(d);
  });

  it('les objets du monde sont définis', () => {
    for (const id of ZONE_IDS) for (const e of getZone(id).ents) if (e.def.k === 'item') expect(ITEMS).toHaveProperty(e.def.item);
  });
});
