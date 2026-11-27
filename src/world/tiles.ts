/** Tuiles du décor : caractère ASCII de la carte → propriétés. */

export const enum T {
  Void = 0,
  Wall,
  Floor,
  Tile,
  Wood,
  Snow,
  Ice,
  Carpet,
  Doorway,
  Bed,
  Table,
  Shelf,
  Crate,
  Pillar,
  Machine,
  Pew,
  Tree,
  Car,
  Water,
  Gate,
  Lamppost,
  Rubble,
  Pipe,
}

export const TILE_CHARS: Readonly<Record<string, T>> = {
  ' ': T.Void,
  '#': T.Wall,
  '.': T.Floor,
  ':': T.Tile,
  '=': T.Wood,
  '~': T.Snow,
  '^': T.Ice,
  '_': T.Carpet,
  '+': T.Doorway,
  B: T.Bed,
  T: T.Table,
  K: T.Shelf,
  X: T.Crate,
  O: T.Pillar,
  H: T.Machine,
  P: T.Pew,
  Y: T.Tree,
  V: T.Car,
  W: T.Water,
  G: T.Gate,
  L: T.Lamppost,
  '%': T.Rubble,
  I: T.Pipe,
};

const SOLID = new Set<T>([
  T.Void,
  T.Wall,
  T.Bed,
  T.Table,
  T.Shelf,
  T.Crate,
  T.Pillar,
  T.Machine,
  T.Pew,
  T.Tree,
  T.Car,
  T.Water,
  T.Gate,
  T.Lamppost,
  T.Rubble,
  T.Pipe,
]);
const OPAQUE = new Set<T>([T.Void, T.Wall, T.Shelf, T.Pillar, T.Machine]);
const GROUND = new Set<T>([T.Floor, T.Tile, T.Wood, T.Snow, T.Ice, T.Carpet, T.Doorway]);

export const isSolidTile = (t: T): boolean => SOLID.has(t);
export const isOpaqueTile = (t: T): boolean => OPAQUE.has(t);
export const isGroundTile = (t: T): boolean => GROUND.has(t);
/** Les tuiles « ancres » (chiffres et minuscules) désignent des entités. */
export const isAnchorChar = (c: string): boolean => /^[0-9a-z]$/.test(c);
