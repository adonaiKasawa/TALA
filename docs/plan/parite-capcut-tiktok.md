# Plan de parité CapCut / TikTok → TALA

Document de pilotage. Il relie le référentiel (`docs/research/capcut-tiktok/`), l’audit TALA et les incréments livrés. Les pourcentages sont des estimations argumentées, pas des mesures de catalogues exhaustifs.

## Méthode de couverture

Pour chaque groupe : `couverture = 0,6 × fonctions visibles + 0,4 × profondeur de catalogue`, plafonnée par ce qui est réellement encodé côté TALA. Une option visible mais non exportée ne compte pas.

## Matrice de groupes

| Groupe | Référence observée | TALA aujourd’hui | Couverture | Priorité |
| --- | --- | --- | --- | --- |
| G1 Capture & import | Caméra, durées, galerie, multi-sélection | Caméra VisionCamera (indisponible sur ce lancement), import système multi-clips, brouillon | 65 % | P1 |
| G2 Timeline | Découpe, vitesse, réorganisation, suppression, zoom | Timeline avec sélection, déplacement, suppression, découpe, vitesse, zoom | 75 % | — |
| G3 Transitions | 32+ libellés, durée 0,1–1,1 s, par jonction | 8 transitions encodées, chevauchement 0,25 s, global | 35 % | P1 |
| G4 Filtres & couleur | Catalogues par catégories, recherche | 4 teintes + contraste/saturation, exportés | 25 % | P1 |
| G5 Texte / stickers / dessin | Polices, styles, effets, animations, courbe | Texte, taille, couleur, fond, 8 calques, stickers emoji, dessin, texte minuté ASS | 60 % | P2 |
| G6 Audio | Musique, SFX, enregistrement, extraction | Audio d’origine ou muet | 10 % | P1 |
| G7 Export | 480p→4K, 24→60 fps, débit, estimation | Qualité fixe, estimation de durée seulement | 20 % | P1 |
| G8 Modèles | Flux de modèles avec clips requis | Absent | 0 % | P2 |
| G9 Publication sociale | Visibilité, brouillons, destinations | Privé/public/lien, défis, reprise d’envoi | 55 % | — |
| G10 Web | Studio web existant : import, découpe, texte, cadrage, couverture, transitions | Aligné sur les 8 transitions ; audio et presets absents ; non réobservé le 11/11 | 45 % | P2 |

**Couverture globale pondérée du parcours de création** : environ **35 %** avant cet incrément, **38 %** après le catalogue de transitions. La parité complète n’est pas l’objectif : l’objectif est un studio crédible sur le cœur (importer → monter → habiller → publier).

## Ce qui a été livré le 11 novembre 2026

- Catalogue de 8 transitions avec chevauchement cohérent, libellés FR, persistance du brouillon.
- API : enum, schéma Zod, graphe FFmpeg `xfade` dédié, test unitaire 8/8.
- Studio web aligné sur le même catalogue et le même calcul de durée ; typecheck, lint et build verts.
- Panneau des séquences agrandi pour rendre le catalogue consultable.
- Documentation : référentiel CapCut/TikTok (8 fichiers + 29 captures neutres), QA transitions.

## Prochains incréments proposés

### P1 — crédibilité du studio (2 à 4 semaines)

1. **Bibliothèque audio minimale** : 6 à 10 pistes libres de droits, une piste par projet, point d’entrée, volume, fondu de sortie ; export `amix` + `atrim`. Couverture cible : G6 10 → 45 %.
2. **Presets d’export** : 720p / 1080p / 2K, 30/60 fps, estimation de taille ; validation des limites. G7 20 → 60 %.
3. **Filtres** : 8 à 12 presets nommés (chaud, frais, film, doux, contrasté…), appliqués via `grading` à l’export, vignettes réelles. G4 25 → 55 %.
4. **Durée de transition** : 0,2 / 0,3 / 0,5 s, appliquée au graphe. G3 35 → 50 %.

### P2 — confort et différenciation (1 à 2 mois)

5. **Transition par jonction** : étendre la recette à un tableau de transitions ; UI par jonction ; rétrocompatibilité.
6. **Templates TALA** : 3 modèles simples (montage rapide 3 clips, avant/après, texte rythmé), sans sons propriétaires.
7. **Texte avancé** : 3 styles (contour, ombre, fond), 2 animations d’entrée encodées en ASS, courbe de texte.
8. **Studio web** : édition limitée (trim, cover, titre, visibilité) pour cohérence mobile↔web.

### P3 — options avancées (trimestre)

9. Stickers/superpositions image, masques, images clés.
10. Voix off et effets de voix ; sous-titres automatiques si un service local/licencié est disponible.
11. Effets visuels supplémentaires (12 presets TALA, pas de clone CapCut).
12. Analytics de performance par vidéo.

## Règles de conception

- Aucune option sans encodage vérifié.
- Pas de catalogue propriétaire copié : noms et visuels TALA.
- Pas d’abonnement, pas de VIP, pas de contournement.
- Toute nouvelle transition ou piste audio doit être testée sur un export réel avant d’être annoncée.

## Indicateurs de réussite

| Indicateur | Seuil |
| --- | --- |
| Import → publication d’un montage 2 clips | < 3 min, sans erreur |
| Taux d’exports réussis | ≥ 98 % sur les recettes valides |
| Fonctions visibles non exportées | 0 |
| Tests unitaires timeline | 100 % verts |
| Temps de rendu 30 s / 1080p | ≤ 60 s sur la machine de QA |
