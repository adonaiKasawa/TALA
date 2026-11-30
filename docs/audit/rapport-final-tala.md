# Rapport final — studio TALA et parité CapCut / TikTok

Date : 11 novembre 2026. Périmètre : application mobile Android, client web, API vidéo, référentiel CapCut 19.7.0 / TikTok 47.1.4. Ce rapport ne déclare validé que ce qui a été observé ; les limites sont listées avec le reste.

## 1. Livrables

| Livrable demandé | Emplacement | État |
| --- | --- | --- |
| Environnement, inventaire, guides, catalogues, écarts, design, journal | `docs/research/capcut-tiktok/` | Livré : 7 documents, 29 captures neutres |
| Plan de parité | `docs/plan/parite-capcut-tiktok.md` | Livré |
| QA mobile | `docs/qa/tala-mobile-feed-commentaires.md`, `docs/qa/tala-mobile-transitions.md`, `docs/qa/studio-mobile-refonte.md` | Livré |
| QA web | `docs/qa/tala-web-feed-commentaires.md`, `docs/qa/tala-web-studio-transitions.md` | Livré |
| Audit final mobile ↔ web | `docs/audit/audit-final-mobile-web.md` | Livré |
| Roadmap, risques, plan de test, dette | `docs/roadmap/` | Livré : 4 documents |
| Copies FR / EN / PT | `docs/copies/` | Livré |
| Rapport final | ce document | Livré |

## 2. Fonctionnalités livrées ou vérifiées

### Fil et commentaires mobile

- Envoi d’un commentaire au **premier appui**, y compris dans un `Modal` Android avec clavier.
- Composeur visible aux formats 320, 360 et 411 dp.
- Réponse, like, suppression, pagination, fermeture par × ou fond, agrandissement de la feuille.
- Swipe interrompu qui revient proprement à la vidéo courante.
- Captures et mesures : `docs/ux-audit/validation-report.md`.

### Studio mobile

- Import multi-clips (10 clips, 512 Mio), caméra, découpe, vitesse, réorganisation, suppression.
- Texte, texte minuté, stickers, dessin, cadrage, couleur, couverture.
- Timeline avec chevauchement, brouillon local, reprise.
- Publication privée par défaut, reprise d’upload.
- **8 transitions** : coupe franche, fondu au noir, fondu enchaîné, balayage, volet, ouverture circulaire, zoom, pixellisation.

### API et export

- Enum de transitions, schéma Zod, chevauchement générique.
- Graphe FFmpeg : `dissolve`, `slideleft`, `wipeleft`, `circleopen`, `zoomin`, `pixelize` ; `cut` en concaténation ; `fade` sans chevauchement.
- 8 tests unitaires de graphe.

### Web

- Fil, commentaires, profils, recherche et studio existants.
- Studio aligné sur le même catalogue de 8 transitions et le même calcul de durée.
- Typecheck, lint et build verts après modification.

## 3. Tests exécutés

| Test | Résultat |
| --- | --- |
| API — `timeline-graph.spec.ts` | 8/8 réussis |
| Mobile — suite Jest complète | 11 suites, 44 tests, 44 réussis |
| Mobile — `tsc --noEmit` | Réussi |
| API — build NestJS | Réussi |
| API — lint | 0 erreur après formatage |
| Web — `tsc --noEmit` | Réussi |
| Web — ESLint | Réussi |
| Web — build Next.js 16.4.4 | Réussi, exit 0, 10 pages |
| Mobile / API / web — catalogue | 8 identifiants identiques dans le même ordre, chevauchements identiques |
| Appareil — 2 clips de 6,06 s | 12,06 s en coupe franche |
| Appareil — Volet | 11,81 s, glyphe ⋈ |
| Appareil — reprise du brouillon | Transition et durée restaurées |
| Appareil — écran de publication | 11,81 s, 2 clips, privé |
| FFmpeg local — 6 filtres `xfade` | 6/6 encodés ; durée 1,767 s pour 1 s + 1 s − 0,25 s |
| Navigateur — fil public | 200, vidéo affichée |
| Navigateur — studio web | **Non observé** : connexion interrompue |

## 4. Couverture par groupe

Estimations argumentées, plafonnées par ce qui est réellement encodé côté TALA. Une option visible mais non exportée ne compte pas.

| Groupe | Couverture | Priorité |
| --- | --- | --- |
| G1 Capture & import | 65 % | P1 |
| G2 Timeline | 75 % | — |
| G3 Transitions | 35 % | P1 |
| G4 Filtres & couleur | 25 % | P1 |
| G5 Texte / stickers / dessin | 60 % | P2 |
| G6 Audio | 10 % | P1 |
| G7 Export | 20 % | P1 |
| G8 Modèles | 0 % | P2 |
| G9 Publication sociale | 55 % | — |
| G10 Web | 45 % | P2 |
| **Global pondéré** | **≈ 38 %** | |

La parité complète n’est pas atteinte. Le cœur « importer → monter → habiller → publier » est crédible ; l’audio, les presets d’export et la durée de transition sont les trois manques P0.

## 5. Écarts prioritaires

### P0

1. Bibliothèque audio absente.
2. Aucun choix de qualité d’export.
3. Durée de transition fixe.

### P1

4. Transition par jonction.
5. Filtres nommés avec vignettes.
6. Styles de texte avancés.
7. Modèles TALA.
8. Aperçu des transitions (mono-lecteur).
9. Retouche caméra non reprise (choix assumé).

### P2 / P3

10. Stickers image, masques, images clés.
11. Voix off, TTS, légendes automatiques.
12. Recherche et favoris dans les catalogues.
13. Effets TALA originaux, analytics.

## 6. Risques résiduels

| Risque | État | Conséquence |
| --- | --- | --- |
| API en cours non redémarrée | Ouvert | Un export `wipe` est refusé ; aucun encodage réel observé |
| Connexion web interrompue | Ouvert | Menu web à 8 options non observé visuellement |
| Aperçu mono-lecteur | Accepté | La transition n’est visible qu’à l’export |
| Un seul appareil Android | Ouvert | iOS, TalkBack, paysage non validés |
| Duplication du catalogue | Ouvert | Risque de divergence mobile / web / API |
| Pistes audio non licenciées | À venir | Ne pas ajouter de musique avant validation des droits |
| Captures personnelles | Maîtrisé | Aucune capture personnelle dans le dépôt |

## 7. Prochaines actions

1. **Redémarrer l’API** avec le schéma à jour, puis publier un montage « Volet » en privé et inspecter une frame de transition.
2. **Revalider le studio web** après rétablissement de la connexion : 8 options, durée, publication.
3. **P1.1 Audio** : 6 à 10 pistes libres de droits, volume, point d’entrée, fondu, export `amix`.
4. **P1.2 Presets d’export** : 720p / 1080p / 2K, 30/60 fps, estimation de taille.
5. **P1.4 Durée de transition** : 0,2 / 0,3 / 0,5 s avant d’ajouter d’autres transitions.
6. **Test d’intégration** `wipe` dans `api/test/videos.test.mjs` pour couvrir l’encodage réel.
7. **Validation iOS et TalkBack** avant diffusion large.

## 8. Verdict

Le studio mobile est fonctionnel et le catalogue de transitions est désormais cohérent entre mobile, web et API. La validation s’arrête toutefois avant l’encodage réel de la nouvelle transition, faute de redémarrage de l’API, et avant l’observation du menu web, faute de connexion. Ces deux points sont des vérifications à faire, pas des fonctionnalités à réécrire. Aucune option supplémentaire ne doit être annoncée avant d’avoir produit un export réel.
