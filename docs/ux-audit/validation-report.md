# TALA mobile — rapport de validation

Périmètre : **feed vidéo et panneau de commentaires**. Toutes les validations ci-dessous ont été effectuées sur l'application réelle, sur un appareil Android physique. Aucun rendu non observé n'est déclaré validé.

## 1. Environnement et méthode

- Appareil : Android physique, 1080 × 2400 px, densité 480 → **360 × 800 dp** ; 1 dp = 3 px.
- Application : `com.talamobile`, build locale branchée sur Metro ; API (`:4001`) et serveur d'authentification (`:4000`) fournis par l'utilisateur, non arrêtés ni redémarrés.
- Captures : `adb exec-out screencap -p` ; bornes d'éléments : dumps `uiautomator` quand la vidéo est mise en pause ; interactions : `adb shell input tap/swipe/text/keyevent`.
- Les captures sont conservées dans `.local/ux-audit/before/` (état initial) et `.local/ux-audit/after/` (corrections et validations). La vidéo mise en pause pour les dumps n'est jamais utilisée comme preuve de lecture.
- Correspondance d'affichage : les captures sont examinées à 900 × 2000 px ; un point d'affichage = 1,2 px physique. Les coordonnées d'action sont les coordonnées physiques.

### Formats validés

| Format | Méthode | Preuves |
| --- | --- | --- |
| 320 × 800 dp | `adb shell wm density 540` sur 1080 × 2400 | `after/small-320-feed-settled.png`, `after/small-320-sheet.png`, `after/small-320-sheet-keyboard.png` |
| 360 × 800 dp | densité native 480 | `after/native-360-restored.png`, `after/fix-send-once.png`, `after/clean-comments.png` |
| 411 × 914 dp | `adb shell wm density 420` sur 1080 × 2400 | `after/large-411-feed.png`, `after/large-411-sheet.png`, `after/large-411-sheet-keyboard.png` |

La densité a été restaurée à 480 après les captures ; `adb shell wm density` retourne bien `Physical density: 480`. Aucune surcharge de taille n'est restée active.

## 2. Parcours observé avant correction

1. Feed en lecture, pause/reprise, double appui, appui long, swipe vertical : fonctionnels.
2. Ouverture des commentaires : voile, feuille à 74 %, vidéo en pause.
3. Saisie d'un commentaire : clavier ouvert, composeur visible au-dessus de l'IME.
4. **Défaut critique reproduit** : premier appui sur Envoyer → clavier fermé, texte conservé, aucune publication ; second appui → publication. Reproduit sur commentaire racine et sur réponse.
5. Cause isolée par instrumentation : dans le `Modal` Android avec IME, `touchstart`/`touchend` arrivent, mais `onPressIn`, `pressOut` et `onPress` ne sont jamais appelés. `keyboardShouldPersistTaps="always"` n'a rien changé ; un maintien de 150 ms a échoué de la même manière ; un écran de contrôle hors `Modal` (Messages) publie au premier appui.
6. Écarts visuels mesurés : chrome opaque à arête, onglets de largeurs inégales, deux contrôles isolés, légende plate, pause hors centre, glyphes texte, composeur hétérogène, rangées sans séparateur, etc. (voir `visual-gaps.md`).

## 3. Corrections vérifiées

### 3.1 Premier appui d'envoi

- Composant `mobile/src/feed/SheetPressable.tsx` intégré aux onze boutons de la feuille.
- Test réel, clavier ouvert, texte « QA8envoi » : `after/fix-typed.png` → **un seul appui** → `after/fix-send-once.png` : commentaire visible en cinquième position, champ vidé, clavier fermé.
- Test réel en réponse : `after/reply-typed.png` → **un seul appui** → `after/reply-sent-once.png` : « Masquer 1 réponse » apparaît, contexte retiré, champ vidé.
- Aucune double publication observée sur ces deux gestes.

### 3.2 Clavier et composeur

| Format | Observation | Preuve |
| --- | --- | --- |
| 320 dp | Feuille presque pleine hauteur, composeur intégralement au-dessus du clavier, bouton Envoyer visible | `after/small-320-sheet-keyboard.png` |
| 360 dp | Composeur au-dessus du clavier, pas de chevauchement, texte et bouton lisibles | `after/fix-typed.png` |
| 411 dp | Même comportement, aucun élément tronqué | `after/large-411-sheet-keyboard.png` |

Retour clavier fermé : la feuille revient à 74 %, le texte est conservé tant qu'il n'est pas envoyé (`after/small-320-keyboard-closed.png`).

### 3.3 Interactions de la feuille

| Action | Résultat observé | Preuve |
| --- | --- | --- |
| Fermer par « × » | Feuille fermée, lecture reprise, aucun badge pause | `after/close-x-again.png` |
| Fermer par appui sur le fond | Feuille fermée, lecture reprise | `after/backdrop-close2.png`, `after/close-backdrop-again.png` |
| Agrandir par la poignée | Passage à 94 %, contenu et composeur visibles | `after/sheet-expanded.png` |
| Replier par la poignée | Retour à 74 % | `after/sheet-collapsed.png` |
| Défiler la liste | Position de la vidéo inchangée | `after/scroll-list.png` |
| Répondre puis envoyer | Réponse publiée au premier appui, groupe déplié | `after/reply-sent-once.png` |
| Aimer un commentaire | Cœur rempli et compteur à 1 | `after/like-comment.png` |
| Supprimer | Dialogue de confirmation, puis suppression du commentaire et de ses réponses | `after/delete-confirm.png`, `after/delete-done.png` |
| Pause/reprise vidéo | Badge centré, disparition au second appui | `after/tap-pause.png`, `after/tap-resume.png` |
| Swipe suivant/précédent | Changement de vidéo, lecture relancée, pas de chevauchement | `after/feed-swipe-next.png`, `after/feed-swipe-back.png` |
| Swipe interrompu (glissement partiel puis inverse) | Retour à la vidéo courante, plein écran, lecture en cours, aucun état intermédiaire bloqué | `after/pre-interrupt.png` → `after/post-interrupt.png` |

### 3.4 Validation visuelle des corrections

- Chrome supérieur : dégradé sans arête, lisible sur image claire (`after/close-resume.png`).
- Onglets égaux avec indicateur court centré (`after/close-resume.png`, `after/small-320-feed-settled.png`).
- Capsule utilitaire unique, engrenage réservé aux options (`after/tap-resume.png`).
- Pause centrée (`after/tap-pause.png`).
- Légende hiérarchisée, rail resserré, badge d'abonnement superposé (`after/feed-swipe-back.png`).
- Feuille : icônes `close`/`send`, composeur en pilule, séparateurs, actions compactes (`after/clean-comments.png`, `after/fix-typed.png`).
- Navigation basse sans trait doré (`after/close-resume.png`).
- Petits et grands formats : composition conservée, aucun débordement (`after/small-320-*`, `after/large-411-*`).

## 4. Vérifications techniques

| Vérification | Résultat |
| --- | --- |
| `npm run typecheck` (mobile) | **Passe** |
| `npm run lint` (mobile) | **0 erreur**, 8 avertissements préexistants (`no-void`, `no-shadow`) dans capture/création |
| `jest` (mobile) | **10 suites, 37 tests, 37 réussis** |
| Nouveau test | `mobile/__tests__/sheet-pressable.test.tsx` : 3 tests (déclenchement tactile natif, annulation au dépassement de 12 dp, bouton désactivé) |

Le test `comments.test.tsx` existant couvre la déduplication de pagination, le double POST, le like et l'isolation entre vidéos ; il passe sans modification.

## 5. Non-régression et hygiène

- Contrats API inchangés ; aucune modification backend.
- Aucune autre page modifiée, à l'exception du retrait purement visuel du trait de navigation (G14).
- Commentaires de test supprimés via l'interface : « QA mobile feed », « QA1envoi », « QA4envoi », « QA8envoi » et la réponse de test. Seul le commentaire réel « C'est magnifique le message 😍😍😍🥰 » subsiste.
- Densité d'écran restaurée ; services de l'utilisateur (API, auth, Metro) laissés en fonctionnement.
- Comptes de test créés et vérifiés par courriel via Mailpit, identifiants consignés dans `LANCER_APP_COMMAND.txt` à la demande de l'utilisateur.

## 6. Captures livrées

Sélection copiée dans `docs/ux-audit/captures/` (jeu complet dans `.local/ux-audit/`) :

| Catégorie | Fichiers |
| --- | --- |
| Initial | `01-feed-initial-360dp.png`, `02-comments-initial-360dp.png`, `03-comments-clavier-initial-360dp.png`, `04-feed-initial-320dp.png`, `05-feed-initial-411dp.png` |
| Final feed | `06-feed-final-360dp.png`, `17-feed-final-restaure.png`, `18-pause-centree-final.png` |
| Commentaires corrigés | `07-composer-clavier-final-360dp.png`, `08-envoi-premier-appui-final.png`, `09-reponse-publiee-final.png`, `10-like-final.png`, `11-suppression-confirmation-final.png`, `12-feuille-agrandie-final.png` |
| Petit et grand formats | `13-feed-final-320dp.png`, `14-comments-clavier-final-320dp.png`, `15-feed-final-411dp.png`, `16-comments-clavier-final-411dp.png` |
| Preuve de contenu incrusté | `19-contenu-incruste-reference.png` |
| Interruption de swipe | `20-swipe-interrompu-avant.png`, `21-swipe-interrompu-apres.png` |

## 7. Réserves et défauts résiduels

1. **Interruption de lecture transitoire.** Une fois, juste après une fermeture du panneau, la vidéo a affiché « La lecture a été interrompue. Réessayez. ». Le bouton « Réessayer la lecture » a restauré la lecture (`after/retry-playback.png`). Le défaut ne s'est pas reproduit sur les deux fermetures suivantes (`after/close-x-again.png`, `after/close-backdrop-again.png`). Il est attribué à `react-native-video`, pas à la feuille ; aucune correction n'a été tentée à l'aveugle.
2. **Réponse partiellement sous le composeur.** Après publication d'une réponse, la nouvelle ligne peut rester partiellement masquée par le composeur tant que l'utilisateur ne défile pas. Aucun défilement automatique n'a été ajouté ; ce n'était pas un critère d'acceptation.
3. **Compteur de commentaires absent du rail.** L'API du feed ne fournit pas ce compteur ; il n'a pas été inventé. Les captures montrent uniquement le compteur de likes.
4. **Titres numériques.** « 1000278036 » est la donnée réelle du backend ; la correction relève de la publication, pas de la composition.
5. **Contenu incrusté.** Le cœur jaune, le logo TikTok et les textes « Mon histoire / Bonjour chez vous » sont dans les vidéos sources (`reference/frame-24s.png`) ; ils ne sont pas des éléments d'interface.
6. **Périmètre de test.** Android uniquement, un seul appareil ; iOS non observé. Aucun test TalkBack ; seules les propriétés d'accessibilité du code et la navigation tactile ont été vérifiées.
7. **Référence vidéo.** La vidéo de référence nommée dans le brief reste absente ; les comparaisons se fondent sur les images extraites du média réellement servi.

## 8. Verdict d'acceptation

| Critère | Verdict |
| --- | --- |
| Envoi de commentaire au premier appui | **Atteint et vérifié sur appareil** |
| Clavier ne masque jamais le composeur | **Atteint aux trois formats** |
| Scroll des commentaires sans conflit avec le swipe vidéo | **Atteint** |
| Animations interrompues proprement | **Atteint** (retour de drag, fermeture, swipe partiel inversé — `captures/20-swipe-interrompu-avant.png` → `captures/21-swipe-interrompu-apres.png`) |
| Fonctionnalités existantes préservées | **Atteint** (réponse, like, suppression, pagination, lecture, swipe) |
| Absence de régression détectée | **Aucune régression fonctionnelle observée** ; réserves ci-dessus |

La mission n'est pas déclarée terminée au motif que le code compile : elle est validée sur les parcours réellement exécutés, avec les limites explicitement listées.
