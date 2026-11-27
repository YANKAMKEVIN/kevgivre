import { isAnchorChar, isGroundTile, isOpaqueTile, isSolidTile, T, TILE_CHARS } from './tiles';
import type { EntityDef, ZoneDef, ZoneId } from './types';

/** Entité placée sur la carte. `x`, `y` : case (coin haut-gauche). */
export interface Ent {
  /** Identifiant global stable : « zone:ancre ». */
  key: string;
  ch: string;
  x: number;
  y: number;
  def: EntityDef;
}

export class Zone {
  readonly id: ZoneId;
  readonly w: number;
  readonly h: number;
  readonly tiles: Uint8Array;
  readonly ents: readonly Ent[];
  private readonly anchors: Map<string, Ent>;

  constructor(
    readonly def: ZoneDef,
    w: number,
    h: number,
    tiles: Uint8Array,
    ents: Ent[],
  ) {
    this.id = def.id;
    this.w = w;
    this.h = h;
    this.tiles = tiles;
    this.ents = ents;
    this.anchors = new Map(ents.map((e) => [e.ch, e]));
  }

  inBounds(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }
  tile(x: number, y: number): T {
    if (!this.inBounds(x, y)) return T.Void;
    return this.tiles[y * this.w + x] as T;
  }
  solidTile(x: number, y: number): boolean {
    return isSolidTile(this.tile(x, y));
  }
  opaqueTile(x: number, y: number): boolean {
    return isOpaqueTile(this.tile(x, y));
  }
  anchor(ch: string): Ent | undefined {
    return this.anchors.get(ch);
  }
}

/** Analyse une carte ASCII. Lève une erreur explicite en cas d'incohérence. */
export function parseZone(def: ZoneDef): Zone {
  const rows = def.map;
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  const tiles = new Uint8Array(w * h);
  const ents: Ent[] = [];
  const seen = new Set<string>();
  const charAt = (x: number, y: number): string => rows[y]?.[x] ?? ' ';

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const c = charAt(x, y);
      if (isAnchorChar(c)) {
        const ed = def.legend[c];
        if (!ed) throw new Error(`${def.id} : ancre « ${c} » sans légende (${x},${y})`);
        if (seen.has(c)) throw new Error(`${def.id} : ancre « ${c} » en double`);
        seen.add(c);
        ents.push({ key: `${def.id}:${c}`, ch: c, x, y, def: ed });
        tiles[y * w + x] = groundUnder(charAt, x, y, def.outdoor);
        continue;
      }
      const t = TILE_CHARS[c];
      if (t === undefined) throw new Error(`${def.id} : caractère inconnu « ${c} » (${x},${y})`);
      tiles[y * w + x] = t;
    }
  }
  for (const c of Object.keys(def.legend)) {
    if (!seen.has(c)) throw new Error(`${def.id} : légende « ${c} » absente de la carte`);
  }
  return new Zone(def, w, h, tiles, ents);
}

function groundUnder(charAt: (x: number, y: number) => string, x: number, y: number, outdoor: boolean): T {
  for (const [dx, dy] of [
    [-1, 0],
    [1, 0],
    [0, 1],
    [0, -1],
  ] as const) {
    const t = TILE_CHARS[charAt(x + dx, y + dy)];
    if (t !== undefined && isGroundTile(t) && t !== T.Doorway) return t;
  }
  return outdoor ? T.Snow : T.Floor;
}
