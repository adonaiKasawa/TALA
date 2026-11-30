# Plan de test — studio et parité

Ce plan décrit les contrôles qui font foi. Un test unitaire ne remplace pas un export réel ; un export réel ne remplace pas une observation d’interface. Chaque incrément doit fournir les preuves des niveaux concernés.

## Niveaux

| Niveau | Portée | Outils | Preuve attendue |
| --- | --- | --- | --- |
| L1 — Unitaire | Calculs de timeline, durées, libellés, validation | Jest API et mobile | Sortie de test nommée |
| L2 — Contrat | Schémas Zod, recettes, enum de transitions | Jest / tests d’API | Requête valide et refus explicite |
| L3 — Graphe FFmpeg | Filtres, offsets, `xfade`, `concat`, `amix` | Jest `timeline-graph.spec.ts` | Chaîne de filtres comparée |
| L4 — Intégration API | Création, upload, worker, états | `scripts/test-api.mjs` | Vidéo traitée et lisible |
| L5 — Appareil | Gestes, clavier, reprise, publication | ADB, captures, `uiautomator` | Capture + résultat observé |
| L6 — Navigateur | Fil, commentaires, studio, responsive | Edge / Playwright | Capture + absence d’erreur JS |
| L7 — Non-régression | Suites complètes | Typecheck, lint, builds | Sorties vertes |

## Commandes de référence

| Cible | Commande |
| --- | --- |
| API unitaire | `npm test` dans `api/` |
| API intégration | `npm run test:integration` dans `api/` |
| API vidéos | `npm run test:videos` dans `api/` |
| API build / lint | `npm run build` / `npm run lint` dans `api/` |
| Mobile unitaire | `npm test` dans `mobile/` |
| Mobile typecheck / lint | `npm run typecheck` / `npm run lint` dans `mobile/` |
| Web typecheck / lint / build | `npm run typecheck` / `npm run lint` / `npm run build` dans `web/` |
| Web E2E | `npm run test:e2e` dans `web/` |

## Matrice par incrément

### Transitions (livré)

| Cas | Niveau | Résultat attendu |
| --- | --- | --- |
| `dissolve` → `dissolve` | L3 | `xfade=transition=dissolve` à l’offset attendu |
| `slide` → `slideleft` | L3 | Offset 1,750000 sur deux clips de 2 s |
| `wipe` → `wipeleft` | L3 | Offset identique, filtre dédié |
| `circle` → `circleopen` | L3 | Offset identique |
| `zoom` → `zoomin` | L3 | Offset identique |
| `pixel` → `pixelize` | L3 | Offset identique |
| `cut` | L3 | `concat`, aucun `xfade` |
| `fade` | L3 | Filtres de fondu, aucun chevauchement |
| Deux clips de 6,06 s + Volet | L5 | Total 11,81 s, glyphe ⋈ |
| Reprise du brouillon | L5 | Transition et durée restaurées |
| Publication | L4/L5 | **Bloqué** : API en cours non redémarrée |
| Menu web à 8 options | L6 | **Non observé** : connexion interrompue |

### Audio (P1.1)

- Piste absente : export identique à aujourd’hui.
- Piste présente : audio audible, volume respecté, fondu de sortie.
- Piste plus longue que la vidéo : coupée à la durée du montage.
- Piste plus courte : silence après la fin, pas de boucle implicite.
- Export réel de 10 s avec une piste, vérifié à l’oreille et par `ffprobe`.

### Presets d’export (P1.2)

- Chaque combinaison offerte produit les dimensions et le framerate annoncés.
- Les combinaisons interdites sont refusées côté API, pas seulement masquées.
- L’estimation de taille reste dans ±20 % du fichier réel.

### Filtres (P1.3)

- Chaque vignette correspond au rendu exporté sur une mire.
- L’intensité 0 redonne l’original.
- Aucun preset n’est affiché sans paramètres encodés.

### Durée de transition (P1.4)

- Chaque durée déplace correctement le début du clip suivant.
- Un clip trop court est refusé avec un message qui nomme la contrainte.
- La durée choisie survit au brouillon et à la publication.

## Matrice appareil

| Axe | Valeurs | Statut |
| --- | --- | --- |
| Android portrait | 360 × 800 dp | Validé |
| Android petit | 320 × 711 dp | Validé (fil/commentaires) |
| Android grand | 411 × 914 dp | Validé (fil/commentaires) |
| Android paysage | — | Non validé |
| iOS | — | Non validé |
| TalkBack | — | Non validé |
| Clavier | Ouvert / fermé / changement de champ | Validé (commentaires) |
| Interruption | Appel, retour, swipe partiel | Partiellement validé |
| Réseau lent | — | Non validé |
| Mémoire faible | — | Non validé |

## Données de test

- Clips neutres de 6 s, couleurs unies, sans visage ni lieu identifiable.
- Comptes QA `tala.qa1` et `tala.qa2`, email vérifié via Mailpit local.
- Aucune donnée personnelle dans les captures publiées.
- Les essais CapCut/TikTok utilisent les mêmes clips neutres ou des écrans publics.

## Critères de sortie d’un incrément

1. L1 à L4 verts pour les fichiers modifiés.
2. Un export réel produit et inspecté pour chaque nouvelle option.
3. Un parcours appareil ou navigateur couvre le cas nominal et un cas d’erreur.
4. Aucune option visible non encodée.
5. Les limites sont écrites dans le document QA de l’incrément.
6. Aucun service de l’utilisateur n’est arrêté ou redémarré sans accord.

## Preuves et conservation

- Captures neutres dans `docs/qa/<incrément>/`.
- Captures personnelles interdites dans le dépôt ; usage local uniquement.
- Sorties de tests recopiées dans le document QA, pas seulement dans le terminal.
- Un échec connu reste documenté comme échec, jamais converti en « limite acceptable » sans décision explicite.

## Limites du plan

- Pas de test de charge du worker.
- Pas de test de licence audio automatisé.
- Pas de test multi-appareils simultané.
- Pas de test d’accessibilité automatisé (axe) sur le web.
- Pas de test de rendu iOS.
