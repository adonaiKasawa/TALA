# Écarts entre CapCut/TikTok et TALA

Confrontation entre le relevé réel et le code TALA (mobile `mobile/src/video`, API `api/src/videos`, web `web/src`). Les priorités mesurent l’impact sur le parcours de création, pas la difficulté d’implémentation.

## P0 — bloque la crédibilité du studio

| Écart | Référence observée | État TALA | Preuve / code |
| --- | --- | --- | --- |
| Catalogue de transitions trop pauvre | 32 libellés visibles, catégories, durée 0,1–1,1 s | 3 choix : coupe, fondu au noir, fondu enchaîné 0,25 s fixes | `mobile/src/video/editing.ts`, `api/src/videos/timeline-graph.ts` |
| Durée de transition non réglable | Curseur 0,1 → 1,1 s | Chevauchement fixé à 0,25 s côté API | `api/src/videos/media-process.service.ts:207` |
| Aucun choix de qualité d’export | 480p → 4K, 24 → 60 fps, débit 5 → 100 | Qualité d’encodage fixe, pas de sélection utilisateur | `api/src/videos/media-process.service.ts` |
| Pas de bibliothèque audio | Musique, effets sonores, sons enregistrés, extraction | Audio d’origine ou clip muet uniquement | `ClipEdit.muted` |

**Décision de cette itération** : traiter le catalogue de transitions (8 choix) et rendre le chevauchement cohérent entre aperçu et export. Les trois autres points restent planifiés.

## P1 — écart fort mais contournable

| Écart | Référence | TALA |
| --- | --- | --- |
| Filtres | Catalogue par catégories, recherche, vignettes | 4 teintes (Original, Chaud, Frais, Vignette) + réglages contraste/saturation |
| Styles de texte | Polices, styles, effets, animations, trait/lueur/ombre/courbe | Texte, taille, couleur, fond, position, texte minuté |
| Musique synchronisée | Forme d’onde, entrée/sortie, favoris | Absent |
| Modèles TikTok | Cartes avec clips requis, application guidée | Absent |
| Transitions par jonction | Chaque jonction a sa transition | Transition globale à tout le projet |
| Retouche caméra | Beauté avant, désactivée arrière | Absent (choix assumé : pas d’effets AR) |

## P2 — parité de confort

- Stickers, superpositions, masques, images clés, incrustation couleur.
- Ratio/format et arrière-plan à l’export.
- Légendes automatiques avec styles.
- Voix off, effets de voix, TTS.
- Modèles et brouillons TikTok dans le hub de création.
- Éditeur web : le web TALA reste un client de consultation/publication, sans studio.
- Recherche/favoris dans les catalogues.

## P3 — différenciation et options avancées

- Effets corporels et photo.
- Outils IA (UHD par l’IA, AI Self, détourage).
- Collaboration, commentaires temporels, versions de montage.
- Analytics de performance par clip.

## Ce que TALA fait déjà aussi bien ou mieux

- Publication privée par défaut, contrôle propriétaire des médias.
- Reprise de brouillon local et reprise d’upload par blocs.
- Texte minuté exporté en ASS, vérifié dans les pixels.
- Cadrage et couleur réellement appliqués à l’export, pas seulement en aperçu.
- Interface FR cohérente, cibles tactiles et alternatives accessibles.

## Risques de parité mal comprise

1. **Copier les catalogues** sans le pipeline d’aperçu/export crée des options décoratives. Toute option ajoutée doit être encodée.
2. **Multiplier les transitions** sans contrôle de durée ni de poids de rendu peut allonger l’export et dégrader la qualité.
3. **Imiter TikTok** (modèles, sons) suppose des licences et des droits musicaux : hors périmètre tant que le catalogue n’est pas licencié.
4. **Les effets CapCut** propriétaires ne sont pas reproductibles ; TALA doit proposer ses propres presets, pas cloner les visuels.
