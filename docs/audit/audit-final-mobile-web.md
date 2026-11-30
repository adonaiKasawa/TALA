# Audit final mobile ↔ web — TALA

Date : 11 novembre 2026. Périmètre : fil vidéo, commentaires, profils, recherche, studio de création mobile et web, publication. Référentiel comparatif : CapCut 19.7.0 et TikTok 47.1.4 observés sur le TECNO CK7n (`docs/research/capcut-tiktok/`).

## Verdict

| Domaine | État | Preuve |
| --- | --- | --- |
| Fil et commentaires mobile | **P0 corrigés et validés sur appareil** | Envoi au premier appui, clavier aux trois formats, swipe interrompu, 37 tests ; `docs/ux-audit/validation-report.md` |
| Studio mobile | **Refondu et utilisable** | Édition, timeline, texte minute, cadrage, couverture, brouillon, publication ; `docs/qa/studio-mobile-refonte.md` |
| Transitions | **8 choix alignés mobile / web / API** | Catalogue, schéma Zod, graphe FFmpeg, 8 tests ; `docs/qa/tala-mobile-transitions.md` |
| Fil, commentaires et profils web | **Validés avant cette reprise** | Build, ESLint, six viewports, lecture réelle ; `docs/design-validation.md` |
| Studio web | **Existant et aligné sur 8 transitions** | `web/src/components/creation/transitions.ts`, typecheck, lint et build du 11 novembre |
| Publication fin de chaîne | **Non revalidée après changement de schéma** | L’API en cours d’exécution n’a pas été redémarrée ; aucun export `wipe` observé |
| Référentiel CapCut/TikTok | **Livré** | 7 documents et 29 captures neutres |

La parité complète avec CapCut n’est pas atteinte et ne doit pas être annoncée. La couverture pondérée du parcours de création est estimée à **38 %** après l’incrément transitions (`docs/plan/parite-capcut-tiktok.md`).

## Méthode

- Lecture du code mobile (`mobile/src`), web (`web/src`) et API (`api/src`), puis exécution des contrôles.
- Validation sur appareil Android physique uniquement pour les parcours mobiles.
- Navigateur Edge pour le web ; la reprise du 11 novembre a rouvert le fil, mais pas le studio (voir limites).
- Toute affirmation visuelle renvoie à une capture ou à un test exécuté ; aucune capture CapCut personnelle n’est publiée.

## Matrice de cohérence

| Capacité | Mobile | Web | API / export | Verdict |
| --- | --- | --- | --- | --- |
| Capture caméra | Vision Camera, 15/60/180 s | `MediaRecorder`, minuteur, caméra avant/arrière | — | ◐ mobile non réobservé sur ce lancement ; web historique |
| Import galerie | Documents Picker, 10 clips, 512 Mio | Fichier local, 10 clips, 512 Mio | Upload par blocs | ✅ |
| Découpe / vitesse | Trim, 0,5–2× | Trim, 0,5–2× | `ClipEdit` | ✅ |
| Réorganisation / suppression | Timeline, poignées, suppression | Liste de clips, flèches, suppression | Ordre du tableau | ✅ |
| Transitions | 8 choix, chevauchement 0,25 s | 8 choix, même catalogue | Enum, Zod, `xfade` | ✅ code ; ◐ export non observé |
| Transition par jonction | Non, choix global | Non, choix global | Une seule valeur | ○ P1 |
| Durée de transition | Fixe | Fixe | 0,25 s | ○ P1 |
| Texte / texte minuté | Calques, ASS | Calques, ASS | `timedTexts` | ✅ |
| Stickers / dessin | Emoji, traits | Emoji, traits | Rendu PNG | ✅ |
| Cadrage / couleur | Aperçu et export | Aperçu et export | `framing`, `grading` | ✅ |
| Couverture | Instant ou image | Instant ou image | PNG normalisé | ✅ |
| Audio | Original ou muet | Original ou muet | `muted` | ○ P1 |
| Qualité d’export | Fixe | Fixe | Preset fixe | ○ P1 |
| Visibilité | Privé / public / lien | Privé / public / lien | Contrôle des droits | ✅ |
| Commentaires | Feuille, réponses, likes, suppression | Panneau, réponses, likes, suppression | API sociale | ✅ |
| Profils / recherche | Écrans dédiés | Routes dédiées | API | ✅ |
| Accessibilité | Libellés, rôles, cibles | HTML sémantique, clavier | — | ◐ TalkBack et WCAG non audités |

Légende : ✅ vérifié ; ◐ partiel ou non réobservé ; ○ absent.

## Écarts prioritaires restants

### P0 — crédibilité du studio

1. **Aucune bibliothèque audio.** Seuls l’audio d’origine et le mode muet existent. Une piste libre de droits, un point d’entrée, un volume et un fondu sont nécessaires avant de parler de montage musical.
2. **Aucun choix de qualité d’export.** La qualité est fixe alors que CapCut expose 480p → 4K, 24 → 60 fps et un débit. L’utilisateur ne peut pas arbitrer poids et qualité.
3. **Durée de transition non réglable.** Le chevauchement est fixé à 0,25 s ; CapCut permet 0,1 à 1,1 s.

### P1 — écart fort mais contournable

4. Transition par jonction au lieu d’un choix global.
5. Filtres nommés avec vignettes réelles, au-delà des quatre teintes.
6. Styles de texte (contour, ombre, fond, animations) et courbe.
7. Modèles TALA guidés, sans sons ni visuels propriétaires.
8. Retouche caméra : non reprise, choix assumé de ne pas copier les effets AR.
9. Aperçu des transitions : mobile et web restent mono-lecteur ; la transition n’est visible qu’à l’export.

### P2 — confort

10. Stickers image, masques, images clés, incrustation couleur.
11. Légendes automatiques, voix off, TTS.
12. Recherche et favoris dans les catalogues.
13. Édition web étendue au-delà du studio actuel (audio, presets, transitions par jonction).

### P3 — différenciation

14. Effets visuels TALA originaux, outils IA locaux ou licenciés, analytics par vidéo.

## Risques et limites de l’audit

- **Serveur non redémarré.** L’API lancée par l’utilisateur utilise l’ancien schéma ; publier `wipe` renvoie « Vérifier les champs du formulaire ». Le code, le schéma et les tests sont à jour, mais la chaîne d’encodage réelle n’a pas été observée.
- **Studio web non réobservé.** Lors de la reprise, `/compte` a affiché la page d’erreur générique et la connexion OIDC s’est terminée sur `?connexion=interrompue`. Le typecheck, le lint et le build passent ; l’échec de connexion n’est pas attribué au changement de transitions, mais il empêche une validation visuelle du menu à 8 options.
- **Un seul appareil Android.** iOS, TalkBack et les réseaux dégradés restent non validés.
- **Captures neutres uniquement.** Les médias personnels et les visages restent hors du dépôt.
- **Couverture estimée.** Les pourcentages sont des estimations argumentées, pas un décompte exhaustif des catalogues CapCut/TikTok.

## Conclusion

Le cœur mobile — fil, commentaires, studio, brouillon, publication privée — est cohérent et testé. L’incrément transitions est livré de bout en bout dans le code et aligné sur le web. Les trois écarts P0 restants (audio, qualité d’export, durée de transition) conditionnent la prochaine étape de crédibilité ; aucun ne doit être simulé par une option décorative.
