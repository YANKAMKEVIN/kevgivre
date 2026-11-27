import type { DocDef } from './documents-types';

/** Documents du chapitre II : la vallée de Saint-Aubin. */
export const DOCS_CH2 = {
  journal_vautrin_5: {
    title: 'Journal du Dr Vautrin, V (gare haute)',
    art: 'portrait_vautrin',
    body: [
      'La Mère est tombée, mais j’emporte son germe dans ma poitrine. Je le sens battre à la place de mon cœur.',
      'Le lac du barrage est assez grand pour lui. Quand il y fleurira, toute la vallée dormira sous la glace, sans douleur, sans fièvre.',
      'J’ai démonté le levier du treuil et je l’ai jeté dans la salle des contrepoids. Personne ne me suivra.',
    ],
  },
  note_cabine: {
    title: 'Consigne du funiculaire',
    body: [
      'Pour descendre : engager le levier dans le treuil principal, puis monter en cabine.',
      'Le levier de rechange est rangé dans la salle des contrepoids, au fond à droite.',
      'En cas de gel des câbles, ne pas insister. — Le chef de gare.',
    ],
  },
  lettre_maire: {
    title: 'Avis du maire, placardé sur la fontaine',
    body: [
      'Habitants de Saint-Aubin : à la suite des « incidents » de la mine, le couvre-feu est avancé à six heures du soir.',
      'Gardez vos chiens attachés. Ceux qui se sont échappés ne sont plus vos chiens.',
      'En cas de danger, le tocsin sonnera depuis l’église et chacun s’y réfugiera. La corde de la cloche a été arrachée ; Rosine en garde une neuve à l’auberge.',
    ],
  },
  plaque_mine: {
    title: 'Plaque de bronze du monument aux mineurs',
    body: [
      'Mine de sel Sainte-Barbe. Ouverte en l’an de grâce mil huit cent quatre-vingt-dix-huit.',
      'À nos frères restés sous la montagne.',
      'Quelqu’un a écrit à la craie dessous : « le cadenas de la grille, c’est l’année, bande d’ânes ».',
    ],
  },
  priere_cure: {
    title: 'Mot du curé, sur la porte de l’église',
    body: [
      'Mes enfants, la cloche ne sonne plus. Sans tocsin, les fermes de la Combe ne sauront jamais qu’il faut fuir.',
      'Si l’un de vous trouve une corde solide, qu’il la passe à la poulie du clocher. Dieu fera le reste.',
    ],
  },
  lettre_rosine: {
    title: 'Lettre de Rosine, l’aubergiste',
    art: 'portrait_rosine',
    body: [
      'À qui lira ceci : je suis partie chercher mon fils à la centrale. Le docteur du sanatorium y est entré hier soir, tout blanc, avec des loups qui le suivaient comme des chiens de berger.',
      'La corde neuve pour la cloche est dans le grenier, sous la lucarne. Le feu de la cheminée tient encore. Servez-vous, et refermez derrière vous.',
    ],
  },
  registre_auberge: {
    title: 'Registre de l’auberge du Chamois',
    body: [
      '18 janvier. Chambre 3 : M. Paul Ferrand, ingénieur, « pour une semaine ».',
      '20 janvier. Les mineurs du poste de nuit ne sont pas redescendus. Ferrand a fait sauter l’éboulement avec la dynamite de la mine, sans succès.',
      '22 janvier. La route de la centrale est barrée par un mur de glace qui a poussé en une nuit. Ferrand dit que seule la dynamite en viendra à bout. Il en reste au fond de la mine.',
    ],
  },
  carnet_mineur: {
    title: 'Carnet d’un mineur',
    body: [
      'Le sel brille bleu au fond de la galerie Saint-Jean. Le contremaître dit que c’est du gypse. Ce n’est pas du gypse.',
      'Les chiens du village descendent la nuit lécher les parois. Ils remontent changés.',
      'J’ai caché les derniers bâtons de dynamite dans la réserve du fond, derrière les wagonnets. Qu’on ne les laisse pas aux loups.',
    ],
  },
  rapport_ferrand: {
    title: 'Rapport de l’ingénieur Ferrand',
    art: 'portrait_ferrand',
    body: [
      'Centrale de la Combe. Relevé du niveau du lac, août 1957 : vingt-six mètres quatorze. Jamais si haut.',
      'Par précaution, j’ai réglé la serrure du poste de commande sur ce niveau, sans la virgule. Seul le personnel le connaît.',
      'La clé de la crête est restée au poste de commande. Si le lac gèle, il faudra ouvrir les vannes de fond, quoi qu’il en coûte.',
    ],
  },
  journal_vautrin_6: {
    title: 'Journal du Dr Vautrin, VI (centrale)',
    art: 'portrait_vautrin',
    body: [
      'L’ingénieur a voulu ouvrir les vannes. Il dort maintenant, tranquille, dans la salle des turbines.',
      'Ce soir je planterai le germe au milieu du lac. La fleur s’ouvrira à l’aube.',
      'Élise, si c’est vous qui lisez : vous avez sauvé un enfant. J’en sauverai mille, de la fièvre, de la faim, du temps. Ne me suivez pas sur la crête.',
    ],
  },
  consigne_barrage: {
    title: 'Consigne de sécurité de la crête',
    body: [
      'Accès à la crête interdit par grand froid. Les gardiens se réchauffent dans la guérite, au départ de la passerelle.',
      'En cas d’intrusion : prévenir la gendarmerie de Moûtiers et faire sonner le tocsin du village.',
    ],
  },
  dessin_village: {
    title: 'Dessin d’enfant, retrouvé dans la neige',
    body: [
      'Au crayon de couleur : l’église, la cloche avec des petits traits autour, et des bonshommes qui courent vers elle.',
      'Écrit en grosses lettres : « QUAND ÇA SONNE ON VA À L’ÉGLISE ».',
    ],
  },
  telegramme_2: {
    title: 'Télégramme reçu à la poste de Saint-Aubin',
    body: [
      'GENDARMERIE MOÛTIERS À MAIRIE SAINT-AUBIN STOP ROUTE COUPÉE PAR AVALANCHE STOP SECOURS DANS TROIS JOURS STOP TENEZ BON STOP',
    ],
  },
} satisfies Record<string, DocDef>;
