# TALA mobile — catalogue de transitions (11 novembre 2026)

Incrément de parité issu du relevé CapCut (`docs/research/capcut-tiktok/catalogues.md`). Objectif : passer de 3 transitions à un catalogue de 8 choix réellement encodés, avec un chevauchement cohérent entre timeline, aperçu de travail et export.

## Modifications

| Couche | Fichier | Changement |
| --- | --- | --- |
| Modèle mobile | `mobile/src/video/editing.ts` | Catalogue typé `transitionCatalog` : coupe, fondu au noir, fondu enchaîné, balayage, volet, ouverture circulaire, zoom, pixellisation ; `transitionOverlap` (0,25 s) et `transitionLabel` |
| Timeline | `mobile/src/video/studio-project.ts` | Le chevauchement n’est plus limité à `dissolve` : toute transition à chevauchement décale le début du clip suivant |
| Éditeur | `ClipComposer.tsx`, `SequenceControls.tsx`, `StudioTimeline.tsx` | Les 8 choix sont proposés ; le panneau des séquences est plus haut (48 %) ; le libellé d’accessibilité de la jonction suit le choix |
| Brouillon | `studio-draft.ts`, `CreateVideoWizard.tsx` | Validation et garde de durée minimale généralisées à tout chevauchement |
| API | `api/src/videos/transitions.ts`, `video.schema.ts`, `media-process.service.ts`, `timeline-graph.ts` | Enum étendu, chevauchement générique, mapping FFmpeg `dissolve → dissolve`, `slide → slideleft`, `wipe → wipeleft`, `circle → circleopen`, `zoom → zoomin`, `pixel → pixelize` |
| Web | `web/src/components/creation/transitions.ts`, `CreateVideo.tsx` | Même catalogue, menu à 8 options, durée corrigée ; voir `tala-web-studio-transitions.md` |

## Preuves exécutées

| Test | Résultat |
| --- | --- |
| Jest `api/src/videos/timeline-graph.spec.ts` | 8/8 — chaque transition produit le bon `xfade`, `cut` concatène, `fade` reste sans chevauchement |
| Jest mobile, suite complète | 11 suites, 44 tests, 44 réussis |
| `tsc --noEmit` mobile | OK |
| Build NestJS | OK |
| Studio web | Même catalogue, typecheck / lint / build verts ; comparaison des trois catalogues réussie ; menu non réobservé (connexion interrompue), voir `tala-web-studio-transitions.md` |
| ESLint fichiers modifiés | 0 erreur (avertissements préexistants côté mobile) |
| Appareil : import de 2 clips neutres (2 × 6,06 s) | Total 12,06 s, 2 clips |
| Appareil : ouverture de la jonction | Panneau « Séquences », 8 choix accessibles par défilement |
| Appareil : application de « Volet » | Total 11,81 s (12,06 − 0,25), glyphe ⋈ sur la jonction |
| Appareil : sortie puis « Reprendre mon montage » | Transition et durée 11,81 s restaurées |
| Appareil : écran de publication | 11,81 s · 2 clips, visibilité « Moi uniquement » |
| FFmpeg local : 6 filtres `xfade` | 6/6 encodés sur deux clips neutres de 1 s ; durée 1,767 s (1 + 1 − 0,25, arrondi à 30 fps) ; fichiers dans `.local/qa-transition/` |
| Comparaison mobile / API / web | Mêmes 8 identifiants dans le même ordre, chevauchements identiques |

Captures : `docs/qa/tala-mobile-transitions/*.jpg` (clips neutres uniquement).

## Limites constatées

1. **Publication refusée par l’API en cours d’exécution.** Le serveur lancé par l’utilisateur utilise l’ancien schéma (`cut|fade|dissolve`) et répond « Vérifier les champs du formulaire » pour `wipe`. Le code compilé et le test unitaire sont à jour, mais le processus n’a pas été redémarré : la politique de session interdit de gérer les services de l’utilisateur. Il faut redémarrer l’API pour valider l’encodage réel du volet.
2. **Chaîne API non observée.** Les six filtres ont été encodés localement avec FFmpeg sur des clips neutres, mais aucun export `wipe` n’a traversé l’API et le worker faute de serveur à jour. La différence entre un filtre local et la recette complète (cadrage, couleur, audio, textes) reste à vérifier.
3. **Aperçu de travail mono-lecteur.** L’éditeur ne simule pas le `xfade` ; il affiche la jonction et la durée. La vérité visuelle reste l’export encodé, conformément au contrat du studio.
4. **Transition globale.** Le choix s’applique à toutes les jonctions et le panneau le dit ; CapCut permet une transition par jonction.
5. **Durée fixe.** 0,25 s pour les chevauchements, 0,2 s par côté pour le fondu au noir ; le curseur 0,1–1,1 s de CapCut n’est pas repris.
6. **Panneau scrollable.** Cinq choix sont visibles à la fois ; les trois premiers demandent un défilement vers le haut. Une grille à deux colonnes serait préférable.

## Prochaine vérification recommandée

Après redémarrage de l’API par l’utilisateur : reprendre un montage à deux clips, choisir « Volet », publier en privé, puis vérifier la durée (11,81 s) et une frame pendant la transition. Sinon, exécuter la suite d’intégration `api/test/videos.test.mjs` avec une recette `transition: 'wipe'`.
