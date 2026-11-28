import type { ItemId, WeaponId } from './items';

/** Armes, soins et recettes de combinaison. */
export interface WeaponDef {
  ammo: ItemId | null;
  mag: number;
  /** Dégâts par projectile. */
  dmg: number;
  pellets: number;
  /** Dispersion (radians) sans visée puis à visée complète. */
  spreadMax: number;
  spreadMin: number;
  range: number;
  cooldown: number;
  reload: number;
  /** Rayon du bruit émis (cases). */
  noise: number;
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  couteau: {
    ammo: null,
    mag: 0,
    dmg: 18,
    pellets: 1,
    spreadMax: 0,
    spreadMin: 0,
    range: 1.15,
    cooldown: 0.45,
    reload: 0,
    noise: 1,
  },
  revolver: {
    ammo: 'balles',
    mag: 6,
    dmg: 34,
    pellets: 1,
    spreadMax: 0.22,
    spreadMin: 0.02,
    range: 11,
    cooldown: 0.42,
    reload: 1.6,
    noise: 11,
  },
  fusil: {
    ammo: 'cartouches',
    mag: 2,
    dmg: 22,
    pellets: 6,
    spreadMax: 0.42,
    spreadMin: 0.24,
    range: 6.5,
    cooldown: 0.85,
    reload: 2.2,
    noise: 14,
  },
};

/** Soins rendus par chaque objet de soin. */
export const HEALS: Partial<Record<ItemId, number>> = { compresse: 30, pansement: 65, laudanum: 100 };

/** Recettes de combinaison (ordre indifférent). */
export const RECIPES: ReadonlyArray<{ a: ItemId; b: ItemId; out: ItemId; n: number }> = [
  { a: 'compresse', b: 'alcool', out: 'pansement', n: 1 },
  { a: 'sel_ardent', b: 'laudanum', out: 'serum', n: 1 },
];

export function findRecipe(a: ItemId, b: ItemId): { out: ItemId; n: number } | null {
  for (const r of RECIPES) if ((r.a === a && r.b === b) || (r.a === b && r.b === a)) return { out: r.out, n: r.n };
  return null;
}
