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
  {
    id: 8,
    title: 'Inauguration du funiculaire, 1931',
    caption: 'Des messieurs en chapeau devant la cabine pavoisée. Le jeune docteur Vautrin coupe le ruban, souriant.',
    art: 'zone_funiculaire',
  },
  {
    id: 9,
    title: 'Le bal du 14 juillet',
    caption: 'Des lampions sur la place de Saint-Aubin, un accordéon, des couples qui tournent autour de la fontaine.',
    art: 'zone_village',
  },
  {
    id: 10,
    title: 'Rosine et son fils',
    caption: 'Derrière le comptoir du Chamois, une femme ronde et rieuse pose la main sur l’épaule d’un garçon en casquette.',
    art: 'zone_auberge',
  },
  {
    id: 11,
    title: 'Les mineurs de Sainte-Barbe',
    caption: 'Une rangée de visages blanchis de sel, lampes au front. Au dos : « Dernier poste avant la fermeture ».',
    art: 'zone_mine',
  },
  {
    id: 12,
    title: 'La première turbine, 1949',
    caption: 'L’ingénieur Ferrand, fier, à côté d’une turbine neuve plus haute que trois hommes.',
    art: 'zone_centrale',
  },
];

export const PHOTO_COUNT = PHOTOS.length;
