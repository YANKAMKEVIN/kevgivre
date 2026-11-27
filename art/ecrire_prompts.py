# Kevgivre : écrit prompts/*.txt pour la génération d'images (Codex).
# Usage : python3 ecrire_prompts.py && ./tout.sh
import os

os.makedirs("prompts", exist_ok=True)
ADN = """PROJET : « Kevgivre », jeu vidéo ORIGINAL de survival horror. Hiver 1958, le sanatorium Sainte-Aube, perché sur le mont Vaurel dans les Alpes, est enseveli sous la neige. Un givre vivant, bleuté et cristallin, ronge les murs et transforme les patients en créatures pâles couvertes d'aiguilles de glace. L'héroïne, Élise Marchal, infirmière de 29 ans, cheveux bruns attachés, long manteau de laine bordeaux sombre, écharpe grise, tient une lanterne à huile ; elle cherche son petit frère Lucien, 17 ans, patient du sanatorium. Œuvre ORIGINALE : ne reprends aucun personnage, lieu, monstre, logo ni style signature d'un jeu, film ou série existant.

STYLE VERROUILLÉ (identique pour toutes les images du jeu) : peinture numérique cinématographique haut de gamme, digne d'un key art de jeu commercial ; clair-obscur dramatique ; palette froide bleu nuit (#0b1420), bleu acier (#3c5a74), blanc de givre (#cfe3ee) ; seule chaleur : la lumière ambrée d'une lanterne ou d'un poêle (#ffb35c) ; rouge sang sombre (#7a1620) très parcimonieux ; architecture Art déco alpine des années 1930 vieillie ; brume, neige en suspension, grain de film argentique, vignettage, profondeur de champ. Horreur suggérée et élégante, jamais gore. Pas de texte, pas de lettres, pas de chiffres, pas de logo, pas de signature, pas de filigrane."""
open("prompts/_ADN.txt", "w").write(ADN)


def w(i, txt):
    open(f"prompts/{i}.txt", "w").write(txt.strip() + "\n")


PAY = "Format PAYSAGE 16:9 (horizontal). "
CAR = "Format CARRÉ 1:1, portrait en buste, fond sombre simple. "

w("titre", PAY + "ILLUSTRATION CLÉ de l'écran titre. Élise vue de dos, petite dans le tiers gauche, lanterne levée, face à l'immense façade du sanatorium Sainte-Aube la nuit dans une tempête de neige : grand bâtiment Art déco à trois ailes, balcons de cure, fenêtres sombres sauf une seule faiblement éclairée en bleu, givre qui grimpe sur les murs comme des veines. Large espace de ciel sombre en haut à droite pour placer le titre.")
w("zone_cour", PAY + "La cour d'honneur enneigée du sanatorium la nuit : grille en fer forgé à demi ouverte, voiture des années 1950 accidentée contre un réverbère éteint, traces de pas qui s'effacent, la façade au loin. Lumière ambrée de la lanterne au premier plan.")
w("zone_pavillon", PAY + "Le grand hall rotonde du pavillon central : coupole de verre fissurée couverte de neige, escalier double en marbre, lustre tombé au sol, comptoir d'accueil, fauteuils renversés, givre bleu qui court sur les colonnes. Un poêle en fonte rougeoie dans un coin.")
w("zone_soins", PAY + "Couloir de l'aile des soins : carrelage vert pâle, lits à roulettes, paravents en tissu, chariot de flacons, lampes au plafond éteintes, une porte de bloc opératoire entrouverte d'où sort une lumière bleue glacée. Silhouette pâle floue au fond.")
w("zone_enfants", PAY + "Dortoir de l'aile des enfants : rangées de petits lits de fer, poupées de chiffon, cheval à bascule, dessins d'enfants punaisés, boîte à musique ouverte sur une table, givre en forme de petites mains sur les vitres.")
w("zone_chaufferie", PAY + "La chaufferie au sous-sol : immense chaudière en fonte à la gueule rougeoyante, tuyaux, vannes, manomètres, vapeur, passerelles métalliques, tas de charbon. Contraste fort entre le feu orange et le givre bleu qui gagne les parois.")
w("zone_chapelle", PAY + "La chapelle du sanatorium : nef étroite, bancs, grand orgue aux tuyaux couverts de stalactites, vitraux abstraits brisés laissant entrer la neige, cierges éteints, autel recouvert d'un drap blanc. Lumière de lune bleue.")
w("zone_labo", PAY + "Le laboratoire secret creusé sous la glace : paroi de glace translucide où l'on devine des formes figées, cuves de verre, appareils électriques des années 1950, câbles, carnets épars, tableau noir couvert de schémas illisibles.")
w("zone_coeur", PAY + "Le Cœur du Givre : une immense caverne de glace bleue sous le sanatorium, au centre une colonne de cristal palpitante d'une lueur intérieure, des racines de givre qui rayonnent vers les murs, des silhouettes humaines prises dans la glace. Élise minuscule au premier plan avec sa lanterne.")
w("portrait_elise", CAR + "Élise Marchal, infirmière déterminée et épuisée, visage éclairé par sa lanterne par en dessous, flocons dans les cheveux, regard droit.")
w("portrait_lucien", CAR + "Lucien Marchal, 17 ans, patient du sanatorium, pyjama rayé et gilet de laine, visage pâle et doux, cernes, petit givre sur les cils, photographie peinte un peu passée.")
w("portrait_vautrin", CAR + "Le docteur Anselme Vautrin, directeur du sanatorium, 60 ans, blouse blanche, lunettes rondes, barbe grise taillée, regard fiévreux et brillant, mains gantées.")
w("portrait_agathe", CAR + "Sœur Agathe, religieuse infirmière âgée, cornette blanche, visage ridé et bienveillant mais terrifié, chapelet de bois serré dans la main.")
w("bestiaire_gele", CAR + "Le Gelé : ancien patient transformé, silhouette humaine maigre en chemise d'hôpital, peau bleu pâle translucide, aiguilles de glace qui sortent des épaules, yeux blancs. Inquiétant, pas gore.")
w("bestiaire_rampant", CAR + "Le Rampant : créature basse à quatre pattes, corps humain désarticulé couvert de givre, longs bras fins, se déplace comme une araignée. Inquiétant, pas gore.")
w("bestiaire_veilleur", CAR + "Le Veilleur : grande silhouette aveugle aux yeux cousus de glace, tête penchée pour écouter, oreilles démesurées de cristal, longs doigts. Inquiétant, pas gore.")
w("boss_chauffeur", CAR + "Le Chauffeur : ancien homme d'entretien colossal fusionné avec des tuyaux de la chaudière, poitrine rougeoyante comme une braise, bras droit en pelle à charbon, givre et vapeur mêlés.")
w("boss_mere", CAR + "La Mère Givre : immense figure féminine faite de glace et de draps d'hôpital, voile de religieuse cristallisé, visage serein et vide, bras ouverts dont pendent des stalactites.")
w("fin_aube", PAY + "Fin heureuse : à l'aube, la tempête s'est calmée, Élise soutient son frère Lucien enroulé dans une couverture, ils descendent un chemin enneigé ; derrière eux le sanatorium s'effondre sous la neige, ciel rose et or pâle.")
w("fin_givre", PAY + "Fin sombre : Élise seule, à genoux dans la neige devant le sanatorium, la lanterne éteinte posée à côté d'elle, une silhouette pâle à une fenêtre du bâtiment, ciel gris bleu.")
w("game_over", PAY + "Écran de mort : la lanterne d'Élise renversée sur un sol carrelé couvert de givre, sa flamme qui s'éteint, des pieds nus bleuâtres qui s'approchent dans l'ombre.")

# ——— Chapitre II : la vallée ———
CH2 = "CHAPITRE II : le givre a quitté le sanatorium et descend vers Saint-Aubin-du-Vaurel, petit village alpin au pied du mont, avec sa mine de sel et son barrage hydroélectrique Art déco. Même style verrouillé. "
w("chapitre2", PAY + CH2 + "Illustration d'ouverture : Élise, petite au premier plan sur un quai de funiculaire enneigé, regarde en contrebas le village de Saint-Aubin dans la vallée, toits couverts de neige, clocher, et au loin le grand barrage dont le lac est gelé d'un bleu surnaturel ; une coulée de givre lumineux descend la pente vers le village. Grand ciel sombre à droite.")
w("zone_funiculaire", PAY + CH2 + "La station haute du funiculaire : salle des machines avec grande roue à câble et engrenages, cabine de bois et de laiton suspendue sur des rails pentus qui plongent dans la brume, guichet, banc, lampes à globe éteintes, givre sur les engrenages.")
w("zone_village", PAY + CH2 + "La place du village de Saint-Aubin la nuit : fontaine gelée, église au clocher pointu, maisons alpines aux volets clos, auberge à l'enseigne en fer forgé (sans texte), lampadaires éteints, charrette renversée, traces de griffes dans la neige, un chien de givre aux yeux pâles à l'angle d'une ruelle.")
w("zone_auberge", PAY + CH2 + "La salle commune de l'auberge : poutres, cheminée de pierre où rougeoient des braises, tables renversées, chopes, horloge comtoise arrêtée, escalier de bois vers l'étage, fenêtres givrées. Refuge chaud et inquiétant.")
w("zone_mine", PAY + CH2 + "Les galeries de la mine de sel : parois blanches et rosées scintillantes, rails de wagonnets, wagonnet renversé, étais de bois, lampes de mineur, cristaux de givre bleu qui envahissent le sel, profondeur obscure.")
w("zone_centrale", PAY + CH2 + "La salle des turbines de la centrale hydroélectrique : immenses turbines Art déco alignées, pupitres de commande à cadrans, passerelles, grands vitrages donnant sur le barrage, givre qui fige les machines, une seule lampe de service ambrée.")
w("zone_barrage", PAY + CH2 + "La crête du barrage la nuit : long mur de béton Art déco, lac gelé d'un bleu lumineux d'un côté, vide vertigineux de l'autre, et au centre du lac une immense fleur de glace qui pousse, tempête de neige.")
w("portrait_rosine", CAR + CH2 + "Rosine Faure, aubergiste du village, 50 ans, tablier, châle de laine, chignon gris, visage rond fatigué et courageux, une lampe à pétrole à la main.")
w("portrait_ferrand", CAR + CH2 + "Paul Ferrand, ingénieur de la centrale, 40 ans, casque de chantier, veste de cuir, lunettes de protection relevées, moustache, givre sur les épaules, regard hanté.")
w("bestiaire_loup", CAR + CH2 + "Le Loup de givre : ancien chien de berger transformé, pelage hérissé d'aiguilles de glace, côtes visibles sous une peau translucide bleutée, yeux blancs, gueule fumante. Inquiétant, pas gore.")
w("boss_docteur", CAR + CH2 + "Le docteur Vautrin transformé : sa blouse blanche déchirée laisse voir un torse de cristal où bat un cœur de givre lumineux, sa barbe et ses lunettes sont prises dans la glace, des ailes de stalactites dans son dos, regard extatique. Inquiétant, pas gore.")
w("fin_vallee", PAY + CH2 + "Fin heureuse : à l'aube, les villageois emmitouflés sortent de l'église dont la cloche vient de sonner, Élise au milieu d'eux avec Lucien, le barrage au loin libéré de sa fleur de glace, soleil pâle sur la neige.")
w("fin_cendres", PAY + CH2 + "Fin amère : au matin, le village de Saint-Aubin entièrement figé dans le givre, maisons translucides, Élise seule sur la place, lanterne à la main, qui regarde vers le barrage silencieux.")
