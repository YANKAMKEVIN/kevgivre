/** Les sept photographies « d'avant le givre » : souvenirs à collectionner. */
export interface PhotoDef {
  id: number;
  title: string;
  caption: string;
  /** Illustration de zone réutilisée, virée au sépia. */
  art: string;
}

export const PHOTOS: readonly PhotoDef[] = [
  {
    id: 1,
    title: 'La fête de la neige, 1949',
    caption:
      'Des enfants en bonnets autour d’un bonhomme de neige, devant la fontaine. Au dos : « Lucien, 7 ans, le plus fier ».',
    art: 'zone_cour',
  },
  {
    id: 2,
    title: 'Le personnel au complet',
    caption: 'Douze blouses blanches alignées sur le perron. Un visage a été gratté à l’ongle : celui du docteur Vautrin.',
    art: 'zone_pavillon',
  },
  {
    id: 3,
    title: 'Salle commune, été',
    caption: 'Des fenêtres ouvertes, des rideaux qui volent. Il a fait chaud ici, autrefois.',
    art: 'zone_soins',
  },
  {
    id: 4,
    title: 'Lucien et Élise',
    caption: 'Deux enfants sur une luge, le frère devant, la sœur qui rit. Vous ne saviez pas qu’il l’avait gardée.',
    art: 'zone_enfants',
  },
  {
    id: 5,
    title: 'Fernand à la chaudière',
    caption: 'Le chauffeur pose, pelle à la main, souriant sous la suie. Il avait des mains gentilles.',
    art: 'zone_chaufferie',
  },
  {
    id: 6,
    title: 'Chorale de Noël, 1956',
    caption: 'Sœur Agathe dirige les enfants devant l’orgue. Sur la partition, les premières notes de l’hymne du sanatorium.',
    art: 'zone_chapelle',
  },
  {
    id: 7,
    title: 'Le cœur du glacier',
    caption: 'Une crevasse bleue photographiée au magnésium. Une annotation de Vautrin : « Elle respire. »',
    art: 'zone_coeur',
  },
];
