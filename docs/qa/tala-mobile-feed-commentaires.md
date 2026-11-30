# TALA mobile — fil et commentaires

Synthèse vérifiable de la refonte du fil et de la feuille de commentaires. Le détail des captures et des gestes se trouve dans `docs/ux-audit/validation-report.md` ; ce document conserve les résultats et les limites.

## Périmètre validé sur appareil

| Parcours | Résultat observé | Preuve |
| --- | --- | --- |
| Lecture, pause, reprise | Fonctionnels ; badge de pause centré | `../ux-audit/captures/18-pause-centree-final.png` |
| Double appui, appui long, son | Like, 2× et coupure du son observés | `../ux-audit/validation-report.md` |
| Swipe suivant / précédent | Changement de vidéo et reprise de lecture | `../ux-audit/captures/20-swipe-interrompu-avant.png` → `21-swipe-interrompu-apres.png` |
| Ouverture des commentaires | Voile, feuille à 74 %, vidéo en pause | `../ux-audit/captures/02-comments-initial-360dp.png` |
| Envoi d’un commentaire | **Un seul appui** publie et vide le champ | `../ux-audit/captures/07-composer-clavier-final-360dp.png` → `08-envoi-premier-appui-final.png` |
| Réponse | Publiée au premier appui, groupe déplié | `../ux-audit/captures/09-reponse-publiee-final.png` |
| Like d’un commentaire | Cœur rempli, compteur à 1 | `../ux-audit/captures/10-like-final.png` |
| Suppression | Confirmation puis disparition du commentaire et de ses réponses | `../ux-audit/captures/11-suppression-confirmation-final.png` |
| Clavier | Composeur visible aux formats 320, 360 et 411 dp | `../ux-audit/captures/14-comments-clavier-final-320dp.png`, `07-composer-clavier-final-360dp.png`, `16-comments-clavier-final-411dp.png` |
| Agrandir / replier | 94 % puis retour à 74 % | `../ux-audit/captures/12-feuille-agrandie-final.png` |
| Fermeture par × ou fond | Feuille fermée, lecture reprise | `../ux-audit/validation-report.md` |

Le défaut initial — premier appui qui fermait seulement le clavier — a été isolé dans un `Modal` Android : `onPress` n’était pas appelé. `SheetPressable` rétablit le déclenchement tactile natif sur les onze boutons de la feuille.

## Contrôles techniques

| Contrôle | Résultat du 11 novembre 2026 |
| --- | --- |
| `npm test` (mobile) | **11 suites, 44 tests, 44 réussis** |
| `npm run typecheck` (mobile) | Réussi |
| `npm run lint` (mobile) | 0 erreur ; avertissements préexistants |
| Contrat API | Inchangé pour le fil et les commentaires |

Les 44 tests couvrent notamment l’envoi unique, la déduplication de pagination, le like, l’isolation entre vidéos, le studio et les transitions. Ils ne remplacent pas les gestes sur appareil.

## Limites

1. **Android uniquement**, un seul appareil ; iOS et TalkBack non validés.
2. **Interruption transitoire** de `react-native-video` observée une fois après fermeture de la feuille ; « Réessayer la lecture » a restauré la lecture. Non reproduite ensuite, aucune correction à l’aveugle.
3. **Réponse partiellement masquée** par le composeur après publication tant que l’utilisateur ne défile pas.
4. **Compteur de commentaires absent du rail** : l’API du fil ne le fournit pas ; il n’a pas été inventé.
5. **Titres numériques** issus du backend, hors composition.
6. **Contenu incrusté** dans les vidéos sources (cœur, logo, textes) : ce n’est pas de l’interface TALA.
7. **Aucun test de charge** ni de réseau dégradé.

## Verdict

Les critères P0 du fil et des commentaires sont atteints et vérifiés sur appareil : envoi au premier appui, clavier qui ne masque pas le composeur, swipe interrompu propre, fonctions existantes préservées. Les limites ci-dessus restent ouvertes et documentées.
