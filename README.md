# Kevgivre

**Survival horror dans un sanatorium pris par les glaces.** Hiver 1958, Mont Vaurel : Élise force les grilles du
sanatorium où son petit frère Lucien a disparu. Une lanterne, quelques allumettes, un couteau de cuisine… et des
patients que le givre a changés en autre chose.

Jouable sur ordinateur (clavier, souris, manette) et sur mobile (joystick et boutons tactiles).

## Le jeu

- **8 zones** reliées entre elles : la cour d'honneur, le pavillon central, l'aile des soins, l'aile des enfants,
  la chaufferie, la chapelle et sa crypte, le laboratoire, le cœur du glacier.
- **Exploration à rebours** : clés, fusibles, manivelle, médaillons, portes à code ; on revient sans cesse sur ses pas.
- **Énigmes** : codes cachés dans les documents (date de fondation, anniversaire, ordre des sujets), hymne à rejouer à l'orgue.
- **28 documents** à lire (lettres, journaux du docteur Vautrin, rapports) et **7 photographies** à collectionner.
- **Ressources rares** : munitions comptées, soins à combiner (compresse + alcool = pansement), huile de lanterne,
  inventaire limité (sacoches pour l'agrandir) et malles partagées.
- **Le froid** monte dehors et dans les ailes mal chauffées ; les poêles réchauffent et servent de sauvegarde
  (une allumette par sauvegarde en Hiver et Blizzard).
- **Ennemis** : les Gelés se relèvent plus forts s'ils ne sont pas brûlés, les Rampants bondissent, les Veilleurs aveugles
  entendent chaque pas de course. Deux boss : le Chauffeur et la Mère Givre.
- **Deux fins**, un rang de fin (S à C), la difficulté **Blizzard** à débloquer, une galerie (fins, photos, bestiaire).

### Commandes

| Action                        | Clavier / souris              | Manette          | Tactile                    |
| ----------------------------- | ----------------------------- | ---------------- | -------------------------- |
| Marcher / courir              | ZQSD ou WASD, Maj pour courir | stick gauche, L3 | joystick (à fond = course) |
| Viser (précision croissante)  | clic droit ou K               | gâchette gauche  | Viser (maintenu)           |
| Tirer / frapper               | clic gauche ou J              | gâchette droite  | Tirer                      |
| Agir (ramasser, lire, ouvrir) | E ou Espace                   | A                | Action                     |
| Recharger / fusée             | R / F                         | X / B            | Rech. / Fusée              |
| Inventaire / carte / pause    | Tab / M / Échap               | Select / Start   | Sac / Carte / ❚❚           |

## Technique

- TypeScript strict, Vite, Canvas 2D, WebAudio entièrement synthétisé.
- Code modulaire : `core/` (maths, RNG, boucle à pas fixe), `data/` (objets, documents, zones), `world/` (tuiles, cartes),
  `sim/` (règles pures et déterministes), `bot/` (IA joueuse), `render/` (décor précalculé, lumière par lancer de rayons,
  sprites, effets), `ui/`, `input/`, `audio/`, `save/`.
- Sauvegarde versionnée : enveloppe avec somme de contrôle, migrations, copie de secours, validation stricte,
  mise en veille automatique quand l'application passe en arrière-plan.
- Perf mobile : décor précalculé par zone, calque d'obscurité à résolution réduite, polygones de lumière fixes en cache,
  densité de pixels plafonnée, mode « qualité économe ».

### Qualité

```bash
npm ci
npm run check      # types + lint + format + tests unitaires + build
npm run e2e        # Playwright : bureau + mobile, parcours complet par le bot
```

- **Tests unitaires** (Vitest) : cohérence des 8 cartes (accessibilité, clés, codes, sorties réciproques), inventaire,
  règles (froid, poêle, résurrection des Gelés, difficulté, mort et reprise, codes, orgue), sauvegarde (migrations,
  corruption, copie de secours), et **campagne complète** jouée par le bot sur plusieurs graines et difficultés.
- **Navigateur** : parcours d'interface sur bureau et sur téléphone, puis partie complète jusqu'à la fin par le bot.
- **CI bloquante** : GitHub Pages n'est publié que si tout passe.

## Développement

```bash
npm run dev
```

L'API de test `window.__kev` permet de lancer une partie et d'activer le bot (`__kev.start('hiver', 2); __kev.bot(true, 20)`).

Les illustrations (`public/art/`) sont générées à partir des prompts de `art/`.
