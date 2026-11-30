# Roadmap de parité P1–P3

Document opérationnel dérivé de `docs/plan/parite-capcut-tiktok.md` et de `docs/audit/audit-final-mobile-web.md`. Les estimations sont des ordres de grandeur pour une personne à temps plein, tests et documentation compris.

## Point de départ — 11 novembre 2026

| Acquis | Limite |
| --- | --- |
| Fil et commentaires mobile fiables | Un seul appareil Android validé |
| Studio mobile : import, découpe, vitesse, texte, cadrage, couleur, couverture, brouillon | Aperçu mono-lecteur |
| 8 transitions alignées mobile / web / API | Durée fixe, choix global |
| Publication privée par défaut, reprise d’upload | Export réel non observé après changement de schéma |
| Web : fil, commentaires, profils, recherche, studio | Studio web non réobservé le 11 novembre (connexion interrompue) |

Couverture estimée : **38 %** du parcours de création pondéré.

## Séquencement

```
P1.1 Audio ──► P1.2 Presets d’export ──► P1.3 Filtres ──► P1.4 Durée de transition
                                                              │
P2.1 Transition par jonction ◄────────────────────────────────┘
P2.2 Modèles TALA ──► P2.3 Texte avancé ──► P2.4 Alignement studio web
P3.1 Stickers/masques ──► P3.2 Voix off/TTS ──► P3.3 Effets TALA ──► P3.4 Analytics
```

L’audio passe en premier : il conditionne la crédibilité d’un montage et se teste indépendamment des transitions. Les presets d’export viennent ensuite parce qu’ils bornent le coût de rendu des incréments suivants.

## P1 — crédibilité du studio (2 à 4 semaines)

### P1.1 Bibliothèque audio minimale

**Valeur** : monter sur une musique, pas seulement sur le son d’origine.

- API : table ou manifeste de 6 à 10 pistes libres de droits, durée, attribution, URL ; schéma `audio: { trackId, start, volume, fadeOut }` ; graphe `amix` + `atrim` + `afade`.
- Mobile : sélecteur de piste, extrait, volume, point d’entrée, fondu de sortie ; lecture d’aperçu avec la piste ; brouillon.
- Web : même sélecteur dans le studio existant.
- Tests : unitaire du graphe, contrat Zod, export réel de 10 s avec une piste.
- Acceptation : une piste par projet, audible à l’export, silence si absente ; aucune piste non licenciée.
- Estimation : 5 à 8 jours. Couverture G6 : 10 → 45 %.

### P1.2 Presets d’export

**Valeur** : choisir qualité, format et poids avant publication.

- API : `exportPreset` (`720p`, `1080p`, `2k` ; 30/60 fps), validation des combinaisons, estimation de taille, plafonds.
- Mobile et web : sélection, estimation, message si le preset dépasse une limite.
- Tests : contrat, génération FFmpeg, export réel 720p et 1080p.
- Acceptation : le fichier produit correspond au preset ; l’estimation est à ±20 % ; aucun preset indisponible n’est affiché.
- Estimation : 4 à 6 jours. Couverture G7 : 20 → 60 %.

### P1.3 Filtres nommés

**Valeur** : un rendu créatif reproductible, pas quatre teintes anonymes.

- API : 8 à 12 presets nommés (chaud, frais, film, doux, contrasté, monochrome…), paramètres `grading` documentés, vignettes générées depuis une image de référence TALA.
- Mobile et web : grille avec vignettes réelles, intensité, retour à l’original.
- Tests : comparaison de paramètres, export réel sur une mire.
- Acceptation : chaque vignette correspond au preset exporté ; aucune option sans encodage.
- Estimation : 5 à 7 jours. Couverture G4 : 25 → 55 %.

### P1.4 Durée de transition

**Valeur** : caler le rythme du montage.

- Mobile, web et API : 0,2 / 0,3 / 0,5 s, appliquée au chevauchement et au graphe ; garde de durée minimale par clip.
- Tests : chaque durée produit un offset correct ; le refus sous 0,5 s par clip reste explicite.
- Acceptation : la durée choisie se retrouve dans la timeline et dans l’export.
- Estimation : 2 à 3 jours. Couverture G3 : 35 → 50 %.

## P2 — confort et différenciation (1 à 2 mois)

### P2.1 Transition par jonction

- API : `transitions: TransitionName[]` de longueur `clips - 1`, rétrocompatibilité avec `transition`.
- Mobile : sélection sur la jonction, pas seulement sur le projet ; timeline et brouillon.
- Web : même modèle.
- Acceptation : deux jonctions peuvent différer ; un ancien brouillon reste lisible.
- Estimation : 5 à 7 jours.

### P2.2 Modèles TALA

- Trois modèles simples : montage rapide 3 clips, avant/après, texte rythmé.
- Aucun son ni visuel propriétaire ; structure et durée vérifiées.
- Acceptation : un modèle produit un brouillon éditable, pas un rendu figé.

### P2.3 Texte avancé

- Trois styles (contour, ombre, fond), deux animations d’entrée encodées en ASS, courbe simple.
- Acceptation : le style est visible dans l’export, pas seulement dans l’aperçu.

### P2.4 Alignement du studio web

- Le studio web existe déjà ; il doit recevoir l’audio, les presets et les transitions par jonction.
- Acceptation : mêmes capacités que le mobile pour un montage simple ; aucune divergence de catalogue.

## P3 — options avancées (trimestre)

| Incrément | Contenu | Prérequis |
| --- | --- | --- |
| P3.1 Stickers et masques | Stickers image, masques simples, images clés | Pipeline de composition |
| P3.2 Voix off et TTS | Enregistrement, effets de voix, synthèse licenciée | Audio P1.1 |
| P3.3 Effets TALA | 12 presets originaux, pas de clone CapCut | Filtres P1.3 |
| P3.4 Analytics | Vues, rétention, interactions par vidéo | API analytique |

## Indicateurs de sortie

| Indicateur | Seuil P1 | Seuil P2 |
| --- | --- | --- |
| Import → publication d’un montage 2 clips | < 3 min, sans erreur | < 2 min avec audio |
| Exports réussis sur recettes valides | ≥ 98 % | ≥ 99 % |
| Options visibles non exportées | 0 | 0 |
| Tests timeline et recettes | 100 % verts | 100 % verts |
| Divergence mobile / web | Aucune sur le catalogue | Aucune sur le parcours simple |

## Règles

- Aucune option sans encodage vérifié.
- Aucun catalogue propriétaire copié : noms, vignettes et visuels TALA.
- Pas d’abonnement, pas de VIP, pas de contournement.
- Toute fonction annoncée est testée sur un export réel avant documentation.
