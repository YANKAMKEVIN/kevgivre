/** Documents à lire : ils racontent l'histoire et donnent les solutions des énigmes. */

import { DOCS_CH2 } from './documents2';
import type { DocDef } from './documents-types';

export type { DocDef } from './documents-types';

const DOCS_CH1 = {
  lettre_lucien: {
    title: 'Lettre de Lucien (froissée dans ta poche)',
    art: 'portrait_lucien',
    body: [
      'Élise,',
      'Ici tout le monde dit que je vais mieux. Le docteur Vautrin m’a choisi pour un « traitement nouveau ». Il fait si froid la nuit que les vitres chantent.',
      'Je n’ai plus le droit d’écrire. Je glisse cette lettre au facteur en cachette. Viens me chercher, je t’en prie. Je ne sais plus si je rêve quand j’entends marcher dans les murs.',
      'Ton frère, Lucien. Chambre 12, aile des enfants.',
    ],
  },
  registre_gardien: {
    title: 'Registre du gardien',
    body: [
      '2 janvier. Plus de livraisons, la route est coupée. Le docteur dit que ça vaut mieux.',
      '9 janvier. Trois patients manquent à l’appel du soir. Sœur Agathe pleure dans la chapelle.',
      '14 janvier. J’ai vu Fernand, le chauffeur, descendre à la chaudière avec un sac qui bougeait.',
      '19 janvier. Le givre a traversé le mur de la loge. Il dessine des visages. Je garde la clé du pavillon sur moi et je ne bouge plus d’ici.',
    ],
  },
  note_voiture: {
    title: 'Ta voiture',
    body: [
      'La voiture a glissé dans le dernier virage et s’est couchée contre la grille. Le moteur ne repartira pas.',
      'Il ne reste que la lanterne de secours, un vieux couteau dans la boîte à gants et la lettre de Lucien.',
    ],
  },
  plaque_fontaine: {
    title: 'Plaque de la fontaine',
    body: ['« L’air pur guérit ce que la ville corrompt. » — Fontaine offerte par les familles des pensionnaires, hiver 1934.'],
  },
  plaque_fondation: {
    title: 'Plaque commémorative',
    body: [
      'SANATORIUM SAINTE-AUBE',
      'Fondé en 1932 par le docteur Anselme Vautrin, pour que la montagne rende aux enfants le souffle que la ville leur a volé.',
    ],
  },
  plaque_chapelle: {
    title: 'Plaque de la chapelle',
    body: ['« Le Soleil réchauffe, la Lune veille, l’Étoile guide. Que les trois astres rassemblés ouvrent la maison de Dieu. »'],
  },
  liste_accueil: {
    title: 'Liste de l’accueil',
    body: [
      'Aile des soins (clé verte) : infirmerie, pharmacie, bloc, archives, radiologie.',
      'Aile des enfants (clé bleue) : dortoirs, salle de jeux, classe, chambres 10 à 14.',
      'Chaufferie : accès par le rideau de fer, manivelle rangée chez les enfants « pour qu’ils n’y jouent pas ». Ironie de Fernand.',
      'La clé verte a été oubliée au réfectoire après le dîner du 18. Personne n’ose y retourner.',
    ],
  },
  journal_vautrin_1: {
    title: 'Journal du Dr Vautrin, I',
    art: 'portrait_vautrin',
    body: [
      'Le givre n’est pas de l’eau gelée. Il croît, il cherche la chaleur des corps, il apprend.',
      'Sous la chapelle, la source froide que les moines appelaient « le Cœur » pulse comme un organe.',
      'Si je parviens à le dompter, plus aucun enfant ne mourra de fièvre. Le froid soignera tout.',
    ],
  },
  mot_agathe_1: {
    title: 'Mot de Sœur Agathe',
    art: 'portrait_agathe',
    body: [
      'Que la personne qui lira ceci ferme les portes derrière elle.',
      'Ceux qui tombent ne sont pas morts : le givre les relève si on ne les brûle pas. Une allumette suffit, quand ils sont à terre. Le feu des fusées aussi.',
      'Que Dieu me pardonne, j’ai caché la clé de la crypte en haut du clocher, là où le docteur n’ose pas monter.',
    ],
  },
  ordonnance: {
    title: 'Note sur l’armoire à pharmacie',
    body: [
      'Le docteur a fait changer la combinaison de l’armoire. Sœur Agathe a choisi la date d’anniversaire du petit Marchal, « pour penser à lui chaque fois qu’on soigne quelqu’un ».',
      'Le jour, puis le mois, quatre chiffres.',
    ],
  },
  lettre_lucien_2: {
    title: 'Lettre de Lucien jamais envoyée',
    art: 'portrait_lucien',
    body: [
      'Élise, demain j’aurai dix-sept ans. Le 17 avril, tu te souviens ? Tu m’avais offert la boîte à musique de maman.',
      'Sœur Agathe dit qu’elle fera un gâteau. Le docteur dit que je ne dois plus manger chaud, que ça « dérange le traitement ».',
      'J’ai caché le cylindre de la boîte dans la classe, pour qu’il ne la confisque pas.',
    ],
  },
  rapport_bloc: {
    title: 'Rapport opératoire',
    body: [
      'Sujet n° 3. Injection de givre cultivé dans la moelle. Le sujet cesse de respirer puis se relève. Température : moins douze degrés. Il ne parle plus, mais il obéit au froid.',
      'Les sujets relevés se déplacent à quatre pattes après quelques jours. Je les appelle « rampants ». Ils fuient les coups de feu mais pas la lumière.',
    ],
  },
  dossier_lucien: {
    title: 'Dossier médical : L. Marchal',
    art: 'portrait_lucien',
    body: [
      'Patient : Lucien Marchal, 16 ans. Tuberculose légère, en bonne voie de guérison.',
      'Annotation du Dr Vautrin, à l’encre rouge : « Résistance exceptionnelle au givre. Sujet n° 12. Transfert au laboratoire. »',
      'Une clé bleue est agrafée au dossier, avec l’étiquette : « aile des enfants, à rendre à Sœur Agathe ».',
    ],
  },
  radiologie: {
    title: 'Avertissement de radiologie',
    body: [
      'Le patient de la salle de radiologie a perdu la vue mais entend tout. Il ne réagit pas à la lumière.',
      'Marchez. Ne courez jamais. Ne tirez que si vous êtes certain de l’abattre.',
    ],
  },
  journal_vautrin_2: {
    title: 'Journal du Dr Vautrin, II',
    art: 'portrait_vautrin',
    body: [
      'Fernand a voulu tout arrêter. Il a tenté de noyer la chaudière pour que le froid gagne et tue le Cœur. Imbécile : le Cœur adore le froid.',
      'Je l’ai laissé auprès de son feu. Le givre l’a pris malgré tout, et maintenant il garde la chaudière pour moi. Il a toujours aimé obéir.',
    ],
  },
  dessin_enfant: {
    title: 'Dessin d’enfant',
    body: [
      'Un dessin aux crayons de couleur : une grande dame blanche avec un voile, des enfants qui dorment dans la glace autour d’elle.',
      'Au dos : « La Mère Givre nous berce. On n’a plus jamais chaud. »',
    ],
  },
  cahier_classe: {
    title: 'Cahier de la classe',
    body: [
      'Leçon du jour : les astres. Le Soleil réchauffe, la Lune veille, l’Étoile guide.',
      'Sœur Agathe a ajouté au crayon : « Trois médaillons ouvrent la chapelle. Le Soleil dort dans la boîte de Lucien. »',
    ],
  },
  journal_lucien: {
    title: 'Journal de Lucien',
    art: 'portrait_lucien',
    body: [
      'Ils emmènent un enfant par nuit. On n’entend plus de toux dans le dortoir, seulement des craquements, comme un lac qui gèle.',
      'J’ai volé la manivelle du rideau de fer. Si Élise vient, elle pourra descendre à la chaufferie et rendre le courant. Sans courant, le laboratoire reste fermé.',
      'Les fusibles sont dans les ailes. Un au bloc, un dans la réserve.',
    ],
  },
  note_reserve: {
    title: 'Note punaisée à la réserve',
    body: ['Clé de la réserve laissée dans la salle de bains des enfants. Fernand'],
  },
  carnet_fernand: {
    title: 'Carnet de Fernand, le chauffeur',
    body: [
      'Il faut deux fusibles neufs au tableau. Le docteur les a fait retirer pour couper le laboratoire et la crypte.',
      'Si un jour la chaudière s’arrête, le givre montera dans tout le bâtiment. Le feu, c’est la seule chose qu’ils craignent.',
      'Les dernières pages sont couvertes de givre. On lit encore : « il me parle à travers les tuyaux ».',
    ],
  },
  hymne: {
    title: 'Partition : Hymne de Sainte-Aube',
    body: [
      'Hymne pour l’orgue, à jouer pour ouvrir le chemin des moines.',
      'Do — Mi — Sol — La — Sol — Mi',
      'Sœur Agathe a souligné la dernière note deux fois.',
    ],
  },
  mot_agathe_2: {
    title: 'Dernière prière de Sœur Agathe',
    art: 'portrait_agathe',
    body: [
      'J’ai joué l’hymne et la crypte s’est ouverte. En bas, la porte du laboratoire ne s’ouvre qu’avec le courant.',
      'Si quelqu’un descend : le docteur garde la clé de cristal dans son coffre. Le Cœur ne se brise qu’avec elle.',
      'Je suis trop vieille et j’ai trop froid. Je reste ici avec mes enfants.',
    ],
  },
  journal_vautrin_3: {
    title: 'Journal du Dr Vautrin, III',
    art: 'portrait_vautrin',
    body: [
      'Ordre d’entrée au laboratoire : sujet 3, puis sujet 7, puis sujet 12. Le coffre s’ouvre avec leurs numéros, dans cet ordre.',
      'Le sujet 12 est parfait. Le Cœur l’a choisi pour devenir la nouvelle Mère. Quand il sera entièrement pris, le givre descendra dans la vallée.',
    ],
  },
  protocole_serum: {
    title: 'Protocole du sérum de dégel',
    body: [
      'En cas d’exposition accidentelle : mêler le sel ardent à une dose de laudanum. Injecter dans la cuve.',
      'Le sel ardent est stocké en chambre froide. Personne n’y entre plus depuis l’incident du sujet 7.',
    ],
  },
  journal_vautrin_4: {
    title: 'Dernière page du Dr Vautrin',
    art: 'portrait_vautrin',
    body: [
      'Le Cœur ne m’obéit plus. Il m’appelle par mon prénom avec la voix de ma femme.',
      'Ses trois cristaux le protègent. Il faut les briser avant de toucher la Mère. Le feu les fend plus vite que le plomb.',
      'Je descends. Si je ne remonte pas, que quelqu’un brûle tout.',
    ],
  },
  telegramme: {
    title: 'Télégramme jamais parti',
    body: [
      'PRÉFECTURE CHAMBÉRY STOP ÉPIDÉMIE INCONNUE SANATORIUM SAINTE-AUBE STOP ENVOYER SECOURS ET LANCE-FLAMMES STOP NE PAS ENVOYER D’ENFANTS STOP',
    ],
  },
} satisfies Record<string, DocDef>;

export const DOCS = { ...DOCS_CH1, ...DOCS_CH2 };

export type DocId = keyof typeof DOCS;
export const DOC_IDS = Object.keys(DOCS) as DocId[];
export const getDoc = (id: DocId): DocDef => DOCS[id];
