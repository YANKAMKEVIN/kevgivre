/** Catalogue des objets. Toute la logique d'inventaire s'appuie sur ces définitions. */

export type WeaponId = 'couteau' | 'revolver' | 'fusil';

export type ItemId =
  | WeaponId
  | 'balles'
  | 'cartouches'
  | 'fusee'
  | 'compresse'
  | 'alcool'
  | 'pansement'
  | 'laudanum'
  | 'huile'
  | 'allumettes'
  | 'sacoche'
  | 'cle_pavillon'
  | 'cle_garage'
  | 'cle_soins'
  | 'cle_enfants'
  | 'cle_reserve'
  | 'cle_crypte'
  | 'cle_coeur'
  | 'fusible'
  | 'manivelle'
  | 'cylindre'
  | 'medaillon_soleil'
  | 'medaillon_lune'
  | 'medaillon_etoile'
  | 'sel_ardent'
  | 'serum'
  | 'levier'
  | 'cle_auberge'
  | 'corde'
  | 'dynamite'
  | 'cle_barrage';

export type ItemCategory = 'arme' | 'munition' | 'soin' | 'ressource' | 'cle' | 'special';

export interface ItemDef {
  name: string;
  desc: string;
  cat: ItemCategory;
  /** Quantité maximale par case d'inventaire. */
  stack: number;
  /** Couleur d'accent de l'icône. */
  tint: string;
  /** Pictogramme dessiné par le rendu (voir render/icons.ts). */
  icon: IconId;
}

export type IconId =
  | 'knife'
  | 'revolver'
  | 'shotgun'
  | 'bullets'
  | 'shells'
  | 'flare'
  | 'gauze'
  | 'bottle'
  | 'bandage'
  | 'vial'
  | 'oil'
  | 'matches'
  | 'bag'
  | 'key'
  | 'fuse'
  | 'crank'
  | 'cylinder'
  | 'medal'
  | 'salt'
  | 'syringe'
  | 'rope'
  | 'dynamite';

export const ITEMS: Record<ItemId, ItemDef> = {
  couteau: {
    name: 'Couteau de cuisine',
    desc: 'Lame courte. Silencieux, inusable, mais il faut aller au contact.',
    cat: 'arme',
    stack: 1,
    tint: '#c9d3da',
    icon: 'knife',
  },
  revolver: {
    name: 'Revolver d’ordonnance',
    desc: 'Six coups. Viser longtemps permet un tir à la tête.',
    cat: 'arme',
    stack: 1,
    tint: '#9aa7b1',
    icon: 'revolver',
  },
  fusil: {
    name: 'Fusil de chasse',
    desc: 'Deux coups. Une gerbe de plombs qui renverse tout à courte portée.',
    cat: 'arme',
    stack: 1,
    tint: '#a07a52',
    icon: 'shotgun',
  },
  balles: {
    name: 'Balles de revolver',
    desc: 'Calibre 8 mm, en vrac dans une boîte en carton.',
    cat: 'munition',
    stack: 30,
    tint: '#d8b45a',
    icon: 'bullets',
  },
  cartouches: {
    name: 'Cartouches',
    desc: 'Cartouches de chasse à plombs.',
    cat: 'munition',
    stack: 12,
    tint: '#c4473d',
    icon: 'shells',
  },
  fusee: {
    name: 'Fusée de détresse',
    desc: 'À lancer. Le feu brûle le givre : les Gelés touchés ne se relèvent plus.',
    cat: 'munition',
    stack: 4,
    tint: '#ff6a3d',
    icon: 'flare',
  },
  compresse: {
    name: 'Compresse',
    desc: 'Soigne un peu. Combinée à de l’alcool, elle devient un pansement.',
    cat: 'soin',
    stack: 3,
    tint: '#e8e2d4',
    icon: 'gauze',
  },
  alcool: {
    name: 'Alcool médical',
    desc: 'À combiner avec une compresse.',
    cat: 'soin',
    stack: 3,
    tint: '#8fc1d6',
    icon: 'bottle',
  },
  pansement: { name: 'Pansement désinfecté', desc: 'Soigne beaucoup.', cat: 'soin', stack: 3, tint: '#f1efe6', icon: 'bandage' },
  laudanum: {
    name: 'Laudanum',
    desc: 'Soigne entièrement et réchauffe le corps.',
    cat: 'soin',
    stack: 2,
    tint: '#b5523b',
    icon: 'vial',
  },
  huile: {
    name: 'Fiole d’huile',
    desc: 'Remplit la lanterne. Sans lumière, on ne voit plus rien venir.',
    cat: 'ressource',
    stack: 3,
    tint: '#e0a43a',
    icon: 'oil',
  },
  allumettes: {
    name: 'Allumettes',
    desc: 'Pour rallumer un poêle et sauvegarder, ou brûler un Gelé à terre.',
    cat: 'ressource',
    stack: 10,
    tint: '#e9c46a',
    icon: 'matches',
  },
  sacoche: {
    name: 'Sacoche de cuir',
    desc: 'Deux places de plus dans l’inventaire.',
    cat: 'special',
    stack: 1,
    tint: '#8a5a3c',
    icon: 'bag',
  },
  cle_pavillon: {
    name: 'Clé du pavillon',
    desc: 'Grosse clé en laiton. Étiquette : « Entrée principale ».',
    cat: 'cle',
    stack: 1,
    tint: '#d4a94a',
    icon: 'key',
  },
  cle_garage: {
    name: 'Clé du garage',
    desc: 'Petite clé grasse, accrochée à un porte-clés en forme de roue.',
    cat: 'cle',
    stack: 1,
    tint: '#9b8a6a',
    icon: 'key',
  },
  cle_soins: {
    name: 'Clé de l’aile des soins',
    desc: 'Clé émaillée de vert, symbole d’une croix.',
    cat: 'cle',
    stack: 1,
    tint: '#6fbf8a',
    icon: 'key',
  },
  cle_enfants: {
    name: 'Clé de l’aile des enfants',
    desc: 'Clé émaillée de bleu, un petit cheval gravé.',
    cat: 'cle',
    stack: 1,
    tint: '#6fa3d6',
    icon: 'key',
  },
  cle_reserve: {
    name: 'Clé de la réserve',
    desc: 'Clé en fer, étiquette : « Réserve — linge et fournitures ».',
    cat: 'cle',
    stack: 1,
    tint: '#a3a3a3',
    icon: 'key',
  },
  cle_crypte: {
    name: 'Clé de la crypte',
    desc: 'Clé noire et froide, ornée d’une croix pattée.',
    cat: 'cle',
    stack: 1,
    tint: '#5b6b7c',
    icon: 'key',
  },
  cle_coeur: {
    name: 'Clé de cristal',
    desc: 'Une clé taillée dans la glace. Elle ne fond pas.',
    cat: 'cle',
    stack: 1,
    tint: '#9fe3ff',
    icon: 'key',
  },
  fusible: {
    name: 'Fusible en porcelaine',
    desc: 'Gros fusible industriel. Le tableau de la chaufferie en réclame deux.',
    cat: 'special',
    stack: 2,
    tint: '#e6e1d3',
    icon: 'fuse',
  },
  manivelle: {
    name: 'Manivelle',
    desc: 'Manivelle en fonte. Elle doit actionner un rideau métallique.',
    cat: 'special',
    stack: 1,
    tint: '#7c8790',
    icon: 'crank',
  },
  cylindre: {
    name: 'Cylindre de boîte à musique',
    desc: 'Un cylindre hérissé de picots. Il manque une boîte pour le jouer.',
    cat: 'special',
    stack: 1,
    tint: '#c9a24a',
    icon: 'cylinder',
  },
  medaillon_soleil: {
    name: 'Médaillon du Soleil',
    desc: 'Médaillon doré. Il s’emboîte quelque part.',
    cat: 'special',
    stack: 1,
    tint: '#f2c14e',
    icon: 'medal',
  },
  medaillon_lune: {
    name: 'Médaillon de la Lune',
    desc: 'Médaillon d’argent. Il s’emboîte quelque part.',
    cat: 'special',
    stack: 1,
    tint: '#cfd8e3',
    icon: 'medal',
  },
  medaillon_etoile: {
    name: 'Médaillon de l’Étoile',
    desc: 'Médaillon de cuivre. Il s’emboîte quelque part.',
    cat: 'special',
    stack: 1,
    tint: '#d9895b',
    icon: 'medal',
  },
  sel_ardent: {
    name: 'Sel ardent',
    desc: 'Cristaux rouges, tièdes au toucher. Le docteur s’en servait pour ses sérums.',
    cat: 'special',
    stack: 1,
    tint: '#e0533d',
    icon: 'salt',
  },
  serum: {
    name: 'Sérum de dégel',
    desc: 'Une seringue de liquide ambré. Il pourrait sauver quelqu’un du givre.',
    cat: 'special',
    stack: 1,
    tint: '#ffb35c',
    icon: 'syringe',
  },
  levier: {
    name: 'Levier du treuil',
    desc: 'Une barre d’acier coudée, gravée « Funiculaire du Vaurel ». Elle s’emboîte dans un treuil.',
    cat: 'cle',
    stack: 1,
    tint: '#b9c3cb',
    icon: 'crank',
  },
  cle_auberge: {
    name: 'Clé de l’auberge',
    desc: 'Une lourde clé de laiton attachée à un chamois de bois.',
    cat: 'cle',
    stack: 1,
    tint: '#d8b45a',
    icon: 'key',
  },
  corde: {
    name: 'Corde de chanvre',
    desc: 'Une longue corde neuve. Assez solide pour remplacer celle d’une cloche.',
    cat: 'cle',
    stack: 1,
    tint: '#c9a46a',
    icon: 'rope',
  },
  dynamite: {
    name: 'Bâtons de dynamite',
    desc: 'Trois bâtons de la mine, mèche courte. À manier avec respect.',
    cat: 'cle',
    stack: 1,
    tint: '#c0392b',
    icon: 'dynamite',
  },
  cle_barrage: {
    name: 'Clé du barrage',
    desc: 'Une clé plate d’acier, étiquetée « Crête — accès réservé ».',
    cat: 'cle',
    stack: 1,
    tint: '#9fd6ff',
    icon: 'key',
  },
};

export const ITEM_IDS = Object.keys(ITEMS) as ItemId[];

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
