# Kevgivre

**Survival horror dans un sanatorium pris par les glaces.** Hiver 1958, Mont Vaurel : Élise force les grilles du
sanatorium où son petit frère Lucien a disparu. Une lanterne, quelques allumettes, un couteau de cuisine… et des
patients que le givre a changés en autre chose.

Deux chapitres qui se suivent dans la même partie :

- **Chapitre I — Le sanatorium** : retrouver Lucien au cœur du glacier.
- **Chapitre II — La vallée** : descendre par le funiculaire vers Saint-Aubin-du-Vaurel, où le givre a gagné le village,
  la mine et la centrale du barrage, et arrêter le docteur Vautrin avant qu'il ne noie la vallée.

Jouable sur ordinateur (clavier, souris, manette) et sur mobile (joystick et boutons tactiles).

## Premiers pas (version 1.3)

- **Accueil** : la fiche d'admission de 1958. Une seule case est cochée d'avance (« Entrer » ou « Reprendre »),
  seule couleur d'action de l'écran, large et haute (au moins 240 × 52 px). Elle est au milieu de la fiche et non
  à 75 % de la hauteur : c'est le choix de l'identité visuelle.
- **Un toucher avant de jouer** : « Entrer » lance la partie en difficulté Hiver ; « Nouvelle partie » garde le choix.
- **Premiers gestes guidés**, une règle à la fois : une main fantôme glisse sur le bâton (marcher), puis touche
  « Action » dès qu'un objet est à portée ; la cible reste éclairée, le reste s'assombrit, et la main ne prend aucun
  toucher. Au clavier, seule la consigne s'affiche. Une fois appris, le guidage ne revient plus (gardé dans la
  sauvegarde, format v4).
- **Fins de chapitre** : un surtitre qui change d'une partie à l'autre, une phrase qui nomme la performance (temps,
  combats, sauvegardes, morts), puis la prochaine récompense ; tout arrive en file, toutes les 300 ms.
- **Mort** : courte, elle dit ce qui a tué Élise et la règle qui l'aurait sauvée ; « Réessayer » relance d'un toucher.

## Le jeu

- **14 zones** reliées entre elles. Chapitre I : la cour d'honneur, le pavillon central, l'aile des soins, l'aile des
  enfants, la chaufferie, la chapelle et sa crypte, le laboratoire, le cœur du glacier. Chapitre II : la gare haute du
  funiculaire, la place du village, l'auberge du Chamois, la mine Sainte-Barbe, la centrale, le barrage.
- **Exploration à rebours** : clés, fusibles, manivelle, médaillons, portes à code ; on revient sans cesse sur ses pas.
- **Énigmes** : codes cachés dans les documents (date de fondation, anniversaire, ordre des sujets), hymne à rejouer à l'orgue.
- **39 documents** à lire (lettres, journaux du docteur Vautrin, rapports) et **12 photographies** à collectionner.
- **Ressources rares** : munitions comptées, soins à combiner (compresse + alcool = pansement), huile de lanterne,
  inventaire limité (sacoches pour l'agrandir) et malles partagées.
- **Le froid** monte dehors et dans les ailes mal chauffées ; les poêles réchauffent et servent de sauvegarde
  (une allumette par sauvegarde en Hiver et Blizzard).
- **Ennemis** : les Gelés se relèvent plus forts s'ils ne sont pas brûlés, les Rampants bondissent, les Veilleurs aveugles
  entendent chaque pas de course, les loups givrés chassent en meute dans la vallée. Trois boss : le Chauffeur,
  la Mère Givre et le docteur Vautrin.
- **Quatre fins** (deux par chapitre : sauver Lucien, puis sonner le tocsin pour évacuer le village), un rang final
  (S à C), la difficulté **Blizzard** à débloquer, une galerie (fins, photos, bestiaire).

### Commandes

| Action                        | Clavier / souris              | Manette           | Tactile                    |
| ----------------------------- | ----------------------------- | ----------------- | -------------------------- |
| Marcher / courir              | ZQSD ou WASD, Maj pour courir | stick gauche, L3  | joystick (à fond = course) |
| Viser (précision croissante)  | clic droit ou K               | gâchette gauche   | Viser (maintenu)           |
| Tirer / frapper               | clic gauche ou J              | gâchette droite   | Tirer                      |
| Agir (ramasser, lire, ouvrir) | E ou Espace                   | A                 | Action                     |
| Recharger / fusée             | R / F                         | X / B             | Rech. / Fusée              |
| Inventaire / carte / pause    | Tab / M / Échap               | Select / Start    | Sac / Carte / ❚❚           |
| Menus : aller, valider        | flèches (ou Tab), Entrée      | croix ou stick, A | toucher                    |
| Menus : revenir               | Échap                         | B                 | Retour                     |

Tous les menus se pilotent sans souris : à l'ouverture, le bouton principal a le focus (contour ambré), Tab reste
dans le menu, et un appui fait dans un menu (Entrée, Espace, A, B…) ne devient jamais une action en jeu. Dans le
sac, Tab le referme ; dans la serrure à code, on peut taper les chiffres puis Entrée. Au doigt, chaque cible fait
au moins 44 px, du petit Android (320 px) à l'iPhone SE couché.

## Appli Android

L'APK se télécharge depuis le téléphone : <https://github.com/yankamkevin/kevgivre/releases/latest/download/kevgivre.apk> (l'ouvrir, puis autoriser l'installation).

- Plein écran, écran toujours allumé, icône et écran de démarrage tirés de l'illustration du titre (la silhouette à la lanterne devant le sanatorium gelé).
- Bouton retour :
  - il referme d'abord le panneau ouvert (pause, sac, carte, document) ;
  - en pleine exploration, il ouvre la pause ;
  - sur un écran (paramètres, galerie, difficulté, fin), il fait comme son bouton « Retour » ;
  - au titre, il quitte l'appli.
- Quand l'appli passe derrière, la partie se met en pause, le son se coupe et la partie est gardée pour la reprise.
- Tout est embarqué, polices comprises : l'appli marche hors ligne.

La CI (`.github/workflows/android.yml`) construit l'APK, le fait jouer au doigt sur un émulateur Android (`e2e/android.mjs` : exploration au bâton tactile, sac, bouton retour, arrière-plan, paysage, travail du jeu par image : médiane ≤ 16 ms et 95 % ≤ 33 ms ; la cadence de l'émulateur sans carte graphique, 3 à 5 images/s, n'est donnée que pour information) puis le publie dans les Releases à chaque fusion. Signature : secrets `ANDROID_KEYSTORE_BASE64` et `ANDROID_KEYSTORE_PASSWORD`, créés par `bash mobile/creer-cle.sh`.

## Appli iOS

Le même jeu existe en appli iPhone et iPad (Capacitor), construite et lancée sur un simulateur iPhone à chaque PR (`.github/workflows/ios.yml`, `e2e/ios.mjs`).

- **Usages d'iOS** : plein écran sans barre d'état, indicateur d'accueil discret (un premier glisser du bas ne quitte pas la partie par mégarde), interface hors de l'encoche et de la barre d'accueil (`env(safe-area-inset-*)`), pas de rebond de la page. Le **glisser depuis le bord gauche** fait ce que fait le bouton retour d'Android ; l'appli ne se ferme jamais d'elle-même (règle de l'App Store). En arrière-plan, la partie se met en pause.
- **Icône et démarrage** : `npm run mobile:icones-ios` (même source que l'icône Android).
- **Version** : `npm run mobile:ios` reprend la version de `package.json` (et le numéro de build, comme le versionCode d'Android).

```bash
npm run mobile:ios      # jeu construit -> ios/ (Mac avec Xcode pour la suite)
open ios/App/App.xcodeproj
```

**Ce qu'il reste à faire de ton côté (Kevin)** : sans compte Apple Developer (99 $ par an), l'appli n'est pas signée ; elle tourne sur le simulateur mais ne s'installe ni sur un vrai iPhone, ni sur TestFlight, ni sur l'App Store. Avec le compte, il faudra créer l'identifiant `dev.kevin.kevgivre` dans App Store Connect et ajouter aux secrets du dépôt le certificat de distribution et une clé d'API App Store Connect ; la CI pourra alors publier sur TestFlight.

## Technique

- TypeScript strict, Vite, Canvas 2D, WebAudio entièrement synthétisé.
- Code modulaire : `core/` (maths, RNG, boucle à pas fixe), `data/` (objets, documents, zones), `world/` (tuiles, cartes),
  `sim/` (règles pures et déterministes), `bot/` (IA joueuse), `render/` (décor précalculé, lumière par lancer de rayons,
  sprites, effets), `ui/`, `input/`, `audio/`, `save/`.
- Sauvegarde versionnée : enveloppe avec somme de contrôle, migrations, copie de secours, validation stricte,
  mise en veille automatique quand l'application passe en arrière-plan.
- Perf mobile : décor précalculé par zone, calque d'obscurité à résolution réduite, polygones de lumière fixes en cache,
  densité de pixels plafonnée et recalculée au changement d'écran ou de zoom, boucle arrêtée quand l'onglet est
  caché, mode « qualité économe ».

### Qualité

```bash
npm ci
npm run check      # types + tailles (400 lignes max par fichier) + lint + tests unitaires + build
npm run e2e        # Playwright : bureau + mobile, parcours complet par le bot
```

- **Tests unitaires** (Vitest, 277 tests) : cohérence des 14 cartes (accessibilité, clés, codes, sorties réciproques),
  inventaire et combinaisons (sac plein compris), règles (froid, poêle, résurrection des Gelés, difficulté, mort et
  reprise, codes, orgue), IA des ennemis (vue, ouïe du Veilleur, armement, bonds, contournement A\*, séparation),
  combat (couteau, revolver, fusil, fusées, feu, boss), interactions et événements scénarisés, A\* et collisions,
  boucle à pas fixe, sauvegarde (migrations, enveloppe tronquée, réparation des parties, stockage bloqué), et
  **campagne complète des deux chapitres** jouée par le bot sur plusieurs graines et difficultés, **Blizzard compris**
  (le bot esquive les bonds et les salves, recule devant les coups armés, reprend soins et munitions dans la malle
  avant chaque boss), y compris après une mort (« réessayer ») et après un rechargement de sauvegarde. Les graines
  Blizzard 1 à 24 sont toutes jouées en CI. `npx tsx scripts/sweep.ts blizzard 1-100` mesure le taux de réussite
  du bot (98/100 sans « réessayer », Hiver 40/40).
- **Navigateur** : parcours d'interface sur bureau et sur téléphone, partie complète jusqu'à la fin par le bot,
  sauvegarde corrompue, stockage bloqué, onglet caché (pause et arrêt de la boucle), changement de densité de pixels,
  menus au clavier seul et à la manette simulée (`e2e/clavier-manette.spec.ts`), et sur quatre téléphones debout et
  couchés, chaque bouton de chaque menu mesuré (≥ 44 px, dans l'écran, non recouvert : `e2e/petits-ecrans.spec.ts`).
  Tout nouvel écran ou bouton y ajoute son cas. La **grille top 10** (`e2e/grille.spec.ts`, téléphone debout) mesure
  le bouton principal (taille et hauteur), les touchers avant de jouer (2 au plus), le premier geste (moins de 10 s),
  la main fantôme (visible, traversée par le toucher, puis disparue), les contrastes et les cibles ; la palette est
  vérifiée en protanopie, deutéranopie et tritanopie (`tests/palette.test.ts`).
- **CI bloquante** : GitHub Pages n'est publié que si tout passe, y compris la garde de taille (`npm run sizes` :
  aucun fichier de code ni de style de plus de 400 lignes ; les styles sont rangés par écran dans `src/styles/`).

## À décider par Kevin

- **Bouchon dans la chapelle** : trois ennemis collés à Élise (un Veilleur et deux Gelés) peuvent rester en
  « poursuite » sans avancer ni frapper, coincés entre eux. Peu probable pour un joueur qui bouge, mais c'est du
  comportement d'ennemi (game design) : rien n'a été changé.
- **Focus d'entrée du choix de difficulté** : au clavier et à la manette, le focus arrive sur « Veilleuse » (la
  première carte). Le mettre sur « Hiver » (« l'expérience prévue ») serait un choix de présentation.

## Développement

```bash
npm run dev
```

L'API de test `window.__kev` permet de lancer une partie et d'activer le bot (`__kev.start('hiver', 2); __kev.bot(true, 20)`).

Les illustrations (`public/art/`) sont générées à partir des prompts de `art/`.
