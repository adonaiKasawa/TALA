# TALA mobile — spécification d'interaction

Périmètre : feed vidéo et panneau de commentaires. Toutes les valeurs ci-dessous correspondent au code livré et aux comportements observés sur l'appareil (1080 × 2400 px à 480 dpi). Les états visuels sont documentés dans `design-decisions.md`.

## 1. Surfaces et états

| État | Déclencheur | Résultat |
| --- | --- | --- |
| Feed | Par défaut | Vidéo active en lecture, onglets, capsule utilitaire, rail social, légende, progression, navigation basse. |
| Feuille repliée | Appui sur l'icône commentaires | Voile 0,56, feuille à 74 % de la hauteur, vidéo en pause. |
| Feuille agrandie | Appui sur la poignée, glissement vers le haut (> 40 dp ou vitesse < -0,5) | Feuille à 94 %, liste plus longue, composeur à l'identique. |
| Feuille avec clavier | Focus du champ | Hauteur limitée à l'espace au-dessus du clavier, composeur visible et entièrement au-dessus de l'IME. |
| Réponse | Appui sur « Répondre » | Contexte « Réponse à @… », champ focalisé, feuille agrandie. |
| Envoi en cours | Appui sur Envoyer avec texte | Bouton en attente, indicateur de chargement, champ et contexte figés. |
| Erreur | Échec réseau ou serveur | Message d'alerte dans la feuille, brouillon et contexte conservés. |
| Liste vide | Aucun commentaire | Bloc centré « Lancez la conversation ». |

## 2. Entrée et sortie de la feuille

- Entrée : translation depuis le bas sur 280 ms, fondu du voile ; la vidéo est mise en pause avant l'ouverture (`panelChanged(true)`).
- Sortie : bouton fermer, appui sur le fond visible au-dessus de la feuille, glissement vers le bas au-delà de 22 % de la hauteur ou vitesse > 0,8, touche retour Android (`onRequestClose`).
- Quand la feuille est repliée, un glissement vers le bas la ferme ; quand elle est agrandie, il la replie d'abord. Un second geste ferme.
- À la fermeture : voile retiré, lecture reprise à la position conservée, compteur et état de la vidéo inchangés.
- Toute ouverture charge la première page ; un changement de vidéo réinitialise texte, réponse, erreur, pages et replis.

## 3. Gestes

| Geste | Cible | Règle |
| --- | --- | --- |
| Appui simple sur la vidéo | Surface vidéo | Pause/reprise après la fenêtre de double appui (280 ms). |
| Double appui | Surface vidéo | Like de la vidéo, sans animation de cœur propre à TALA. |
| Triple appui | Surface vidéo | Coupe/rétablit le son. |
| Appui long | Surface vidéo | Lecture 2×, indicateur « ▶▶ 2× ». |
| Glissement vertical | Feed | Vidéo suivante/précédente ; la position de la vidéo quittée est conservée. |
| Glissement vertical | Liste de commentaires | Défilement de la liste uniquement ; la vidéo et le feed ne bougent pas. |
| Glissement vertical | Poignée | Suivi du doigt ; relâchement : agrandir, replier ou fermer selon 40 dp / 22 % / 0,8 de vitesse. |
| Glissement horizontal | Liste de commentaires | Non capturé par le PanResponder (il exige `|dy| > 8` et `|dy| > |dx|`), donc le scroll horizontal éventuel n'est pas volé. |

Le PanResponder de la poignée ne capture le geste qu'au-delà de 8 dp verticaux, ce qui laisse les appuis et les scrolls courts à la liste et aux boutons.

## 4. Composeur et clavier

- Champ : pilule de 48 dp minimum, hauteur maximale 112 dp, rayon 24, fond `raised`, texte 14.
- Bouton Envoyer : cercle de 48 dp, icône `send` 20 dp, désactivé à 0,4 tant que le texte est vide ou pendant l'envoi.
- Le clavier ne masque jamais le composeur : la feuille s'arrête au-dessus de l'IME et le composeur reste dans la zone visible. Vérifié aux formats 320, 360 et 411 dp.
- Le clavier ne ferme pas la feuille et ne fait pas perdre le brouillon.
- Une seule source de vérité (`keyboardTop`) pilote la hauteur et le retrait bas ; il n'y a pas de `KeyboardAvoidingView` concurrent.

## 5. Envoi d'un commentaire

1. Le texte est nettoyé de ses espaces. Un texte vide, ou un envoi déjà en cours, ne déclenche rien.
2. Le bouton passe en état occupé ; un second appui ne peut pas doubler la requête (`submitting`).
3. `POST /videos/:id/comments` avec `text` et, en mode réponse, `parentId`.
4. En cas de succès : texte vidé, contexte de réponse retiré, liste rechargée, focus conservé selon le clavier.
5. En cas d'échec : le texte et le contexte restent, un message d'alerte apparaît, le bouton redevient actif.
6. **Premier appui garanti avec clavier ouvert** : le bouton utilise `SheetPressable`, qui active l'action sur le relâchement tactile natif quand la négociation de responder est ignorée dans le `Modal` Android. Tolérance de mouvement 12 dp, garde anti-double 400 ms.
7. Une double activation accidentelle (native + Pressability) est neutralisée par la garde : un seul POST par geste.

## 6. Réponse

- « Répondre » attache `reply` au commentaire racine, affiche le contexte et ouvre le clavier.
- La fermeture du contexte (`×`) retire la réponse sans vider le texte déjà saisi.
- Après publication, la liste est rechargée et le groupe de réponses est déplié (« Masquer 1 réponse »).
- Le parent et ses réponses sont supprimés ensemble ; la suppression d'une réponse simple retire uniquement cette réponse.

## 7. Like et suppression d'un commentaire

- Like : `PUT /comments/:id/like` ou `DELETE` selon l'état, mise à jour optimiste désactivée (confirmation serveur), compteur et cœur issus de la réponse.
- Suppression : dialogue natif « Supprimer ce commentaire ? » avec avertissement sur les réponses, puis `DELETE /videos/:id/comments/:commentId`. En cas d'annulation, rien n'est modifié.
- Pendant une mutation, le bouton concerné est désactivé pour éviter les doubles requêtes.

## 8. Chargement, pagination et erreurs

- Première page chargée à l'ouverture ; bouton « Voir plus de commentaires » pour la page suivante, verrouillé pendant le chargement.
- Les réponses suivent le curseur commun et sont dédupliquées par identifiant.
- Une réponse réseau d'une vidéo précédente ne remplace jamais la liste de la vidéo courante (génération incrémentale).
- Une erreur de chargement s'affiche dans la feuille avec une action « Réessayer ».
- Une erreur d'envoi ne doit jamais être confondue avec une erreur de rafraîchissement : le texte reste tant que le POST n'a pas réussi.

## 9. Lectures et interruptions

- Ouverture de la feuille : la vidéo se met en pause ; fermeture : reprise.
- Un changement de vidéo pendant une requête de commentaires invalide la réponse (génération).
- Un glissement interrompu sur la poignée revient à 0 en 180 ms (`onPanResponderTerminate`), sans laisser la feuille à mi-course.
- Un swipe vidéo partiel puis inversé avant stabilisation revient à la vidéo courante en plein écran, en lecture, sans état intermédiaire bloqué (vérifié : `after/pre-interrupt.png` → `after/post-interrupt.png`).
- Le mode mouvement réduit supprime toutes les durées d'entrée, de sortie et de retour.

## 10. Accessibilité

- Rôles bouton, libellés explicites, états `selected`/`disabled`/`busy`/`expanded`.
- `accessibilityViewIsModal` et `onAccessibilityEscape` sur la feuille.
- Cibles 44–48 dp ; actions textuelles 32 dp + `hitSlop` 6 dp.
- Non vérifié : navigation TalkBack complète. À ne pas présenter comme testée.

## 11. Critères d'acceptation et résultat observé

| Critère | Résultat | Preuve |
| --- | --- | --- |
| L'envoi fonctionne au premier appui, clavier ouvert | **Réussi** sur commentaire racine et sur réponse | `after/fix-typed.png` → `after/fix-send-once.png` ; `after/reply-typed.png` → `after/reply-sent-once.png` |
| Le clavier ne masque jamais le composeur | **Réussi** à 320, 360 et 411 dp | `after/fix-typed.png`, `after/small-320-sheet-keyboard.png`, `after/large-411-sheet-keyboard.png` |
| Le scroll des commentaires n'entre pas en conflit avec le swipe vidéo | **Réussi** (feuille `Modal`, PanResponder vertical réservé à la poignée) | `after/scroll-list.png` |
| Les animations de feuille s'interrompent proprement | **Réussi** sur retour de drag et fermeture ; pas de capture image par image | implémentation `onPanResponderTerminate`, observation |
| Les fonctionnalités existantes continuent de marcher | **Réussi** : répondre, aimer, supprimer, pagination, replier les réponses, fermer/reprendre, swiper, pause/reprise | `after/reply-sent-once.png`, `after/like-comment.png`, `after/delete-confirm.png`, `after/feed-swipe-next.png` |

## 12. Cas limites et réserves

- Un relâchement tactile sans mouvement active l'action même si le système n'envoie pas de `press` ; c'est voulu et testé.
- Une pression maintenue puis un glissement de plus de 12 dp annule l'action : le bouton se comporte comme une cible, pas comme un déclencheur au relâchement systématique.
- Après publication d'une réponse, la nouvelle réponse peut rester partiellement sous le composeur tant que l'utilisateur ne défile pas ; ce point est consigné dans `validation-report.md` et n'était pas un critère d'acceptation.
- Une interruption de lecture transitoire (message « La lecture a été interrompue ») a été observée une fois après fermeture du panneau ; le bouton « Réessayer la lecture » a restauré la lecture, et l'erreur ne s'est pas reproduite sur deux fermetures suivantes.
