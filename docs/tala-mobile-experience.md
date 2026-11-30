# TALA — expérience mobile native

Date : 6 novembre 2026. Périmètre : application React Native `mobile/`, Android et iOS. Les modifications web et caméra déjà présentes au début de cette intervention ont été conservées.

## Référence et méthode

`1000278034.mp4` n'a pas été trouvé dans le dépôt, les pièces jointes accessibles, ni dans les répertoires Download/DCIM/Movies du téléphone initialement connecté. Aucune analyse image par image, cadence, position en pixels ou durée observée n'est donc revendiquée. Les durées ci-dessous sont des paramètres d'implémentation, pas des mesures de la référence.

La comparaison avant/après repose sur le code initial et les vérifications explicitement détaillées à la fin du rapport. Aucun chiffre de FPS ou de latence tactile n'est déduit d'un test de composants.

## Contrat visuel

La vidéo constitue la surface principale. Les commandes utilisent un rail latéral, les légendes ont une zone réservée et un dégradé de lisibilité. Les destinations restent accessibles au pouce. Le jaune TALA est réservé aux actions principales et aux états sélectionnés. Les outils de montage occupent un panneau contextuel distinct de l'aperçu.

Palette préservée : fond `#0e1012`, surface `#191b1e`, surface surélevée `#242629`, texte `#ffffff`, secondaire `#a4a4a8`, accent `#ffc64b`. Logo conservé.

Tokens : `mobile/src/components/theme.ts`. Espacements 4/8/12/16/20/24/32 ; rayons contrôle 10, panneau 20, capsule 999 ; cible commune 48 ; typographie titre 28/34, intertitre 18/24, corps 15/22, légende 12/18. Les contrôles spécifiques du lecteur conservent une cible minimale de 44 points.

## Catalogue des écrans et états

| Surface | Composants | États et actions |
|---|---|---|
| Accueil | FeedScreen, FeedCard | Découvrir, abonnements, favoris ; short/long ; chargement, erreur, vide ; filtre créateur/hashtag ; pagination |
| Lecture | FeedPlayer | chargement, buffering, lecture, pause, son, maintien accéléré, double appui like, erreur/retry, progression/seek, qualité, sous-titres |
| Description | FeedCard | résumé, expansion, scroll interne borné, hashtags, mentions, attribution audio |
| Actions | SocialActions | profil, abonnement, like, commentaires, sauvegarde, partage natif ; attente et échec API |
| Commentaires | CommentSheet | fermé, ouverture, intermédiaire, étendu, drag, fermeture ; chargement/vide/erreur ; pagination ; réponses repliables, like, suppression |
| Composer | CommentSheet | saisie, réponse ciblée, clavier, publication en attente, erreur conservant la saisie, succès confirmé |
| Préférences du fil | FeedScreen, Library | historique, contrôles, économie de données ; lecteur suspendu et scroll verrouillé |
| Découverte | SearchScreen, VideoGrid | recherche différée, chargement, résultats créateurs/vidéos/hashtags, vide/erreur |
| Profil | MyProfile, ProfileScreen | vidéos, republications, favoris privés, statistiques, modification, compte, brouillons |
| Création | CreateVideoWizard, CaptureScreen existant | caméra/import, reprise locale, confirmation de sortie, validation du média |
| Montage | ClipComposer, ArtworkView | preview ; texte/dessin/stickers ; vitesse, découpe, couverture, son ; outil contextuel ; buffering/erreur |
| Découpe | TrimControl | début, fin, curseur, seek, limites de sélection et temps aux centièmes |
| Publication | CreateVideoWizard | paramètres/visibilité ; upload par blocs, reprise, traitement, erreur, résultat backend |
| Lecture depuis grille | VideoSheet | chargement, lecture native, arrière-plan suspendu, erreur et nouvelle tentative |
| Navigation | App, BottomNavigation | cinq destinations, état actif, pression, clavier, retour Android vers destination précédente |
| Compte | écrans Security/Mfa/Sessions/Connections/Data existants | parcours et contrats conservés ; barre supérieure pouvant revenir à l'écran précédent |
| Messages | MessagesScreen existant | conversations, pagination, lecture, envoi ; navigation masquée pendant le clavier |

## Transitions implémentées

La chronologie de référence demandée ne peut pas être renseignée sans la vidéo. Ce tableau relie chaque transition implémentée à ses composants.

| ID | Déclencheur | Initial → final | Durée configurée | Mouvement et interruption |
|---|---|---|---|---|
| T01 | Ouvrir commentaires | hors viewport → panneau visible | 280 ms | translateY, ease-out cubic, pilote natif ; fermeture gardée contre doubles appels |
| T02 | Ouvrir commentaires | backdrop 0 → 1 | 220 ms | opacité native |
| T03 | Retour/fermer/backdrop | panneau → hors viewport | 220 ms | translateY, ease-in cubic ; backdrop 180 ms ; retour lecteur à la fin |
| T04 | Glisser la poignée | panneau → déplacement du doigt | sans tween | scroll réservé à la liste ; mouvement vertical de la poignée |
| T05 | Geste court/interrompu | déplacement → position de repos | 180 ms | translateY ; annulation du geste traitée |
| T06 | Étendre/réduire | environ 74 % → 94 % du viewport | 220 ms | hauteur bornée par safe area et clavier ; recalcul de layout intentionnel, à profiler |
| T07 | Ouvrir outil de montage | lecture/rail → aperçu suspendu/panneau | état React | outils secondaires masqués ; retour ferme d'abord l'outil ; texte conservé |
| T08 | Quitter éditeur | édition → reprise locale | transition modale native | confirmation avant abandon du fichier au niveau wizard |
| T09 | Swipe fil | vidéo active → nouvelle vidéo | snap natif | seuil de visibilité 75 %, stabilité 100 ms ; seul l'item actif lit ; mémoire voisine limitée |
| T10 | Retry lecture | échec → nouvel accès média | attente réseau réelle | ancien lecteur démonté, URL renouvelée, instance native recréée |
| T11 | Pression action | repos → feedback pressed | immédiat | opacité/scale ciblées, état API protégé ; aucune attente cosmétique avant requête |

`motion` centralise press 90, micro 180, state 220, sheet 280 ms. Tous les consommateurs n'emploient pas tous les tokens. `useReducedMotion` observe le réglage système ; les tweens du panneau sont supprimés et le montage utilise une présentation sans animation lorsque demandé. Aucune durée mesurée sur matériel n'est revendiquée.

## Avant/après et garanties

| Avant dans le code inspecté | Après intégré |
|---|---|
| Commentaires dans une modale plein écran, composer dans le ScrollView | Bottom sheet avec backdrop, poignée, deux hauteurs, liste virtualisée et composer fixe |
| Réponses listées avec indication générique | Regroupement parent/enfant, repli, réponse ciblée, pagination dédupliquée |
| Saisie perdue en démontant les commentaires | Panneau conservé, saisie retenue à réouverture ; erreur de publication conservant le texte |
| Son commandé principalement par gestes cachés | Bouton accessible visible et préférence partagée pendant les swipes |
| Retry pouvant réutiliser le lecteur en échec | Nouvelle URL, démontage et recréation du lecteur natif |
| Préférences pouvant laisser la lecture active | Suspension pendant les panneaux et l'arrière-plan, scroll verrouillé pendant les préférences |
| Légende sans couche de lisibilité/expansion | Dégradé, exclusion du rail et description extensible bornée |
| Outils superposés à l'aperçu de montage | Panneau contextuel sous l'aperçu, commandes secondaires masquées |
| Retour système quittant directement le montage | Fermeture de l'outil, retour montage/paramètres, confirmation d'abandon |
| Navigation basée sur minWidth fixes | Cinq colonnes flexibles, création libellée, état actif, retour historique, masquage au clavier |

Aucun endpoint, contrat d'authentification ou format d'upload n'a été changé. Les likes de commentaires utilisent le vrai contrat `/comments/:id/like`. Aucun nombre total de commentaires ou avatar absent de l'API n'est inventé ; le panneau indique les éléments chargés et utilise les initiales des auteurs. Aucune musique, filtre ou effet non pris en charge n'a été simulé.

Les mutations sont protégées contre les doubles appels et les réponses réseau obsolètes sont ignorées. Le préchargement reste limité aux voisins et s'arrête en arrière-plan. Le montage est repris en mémoire tant que le wizard reste monté ; il n'est pas persisté entre redémarrages. L'upload entamé conserve la reprise existante côté serveur. Le succès dépend toujours de la réponse backend.

## Validation et limites

Résultats finaux consignés après exécution dans la section ci-dessous. La compilation Android debug ne valide pas à elle seule le JavaScript chargé par Metro.

Points restant à qualifier sur matériel : Safari/iOS et gestes natifs, encoche/Dynamic Island, clavier iPhone, petits écrans à 320 points, rotation avec clavier, pliables, grandes tailles de police, mémoire sur longues sessions, réseau lent/interrompu en upload, rendu exporté comparé à la preview, FPS 60/120 Hz. La modification de hauteur du panneau pendant le snap mérite un profilage sur petit Android. Le partage public de production dépend du domaine configuré, comme auparavant.

Le client web mobile n'a pas été refondu par cette intervention ; ses modifications préexistantes ne constituent pas une validation de Safari/Chrome mobile. Cette livraison native ne doit pas être présentée comme une certification de tous les critères du brief.

## Validation finale exécutée · 9 novembre 2026

- `jest` : 9 suites, 34 tests réussis. `tsc --noEmit` : 0 erreur. ESLint sur les fichiers modifiés : 0 erreur, 2 avertissements préexistants dans `CaptureScreen.tsx` (`no-shadow` sur `timer`, `no-void`), sans incidence fonctionnelle.
- Appareil Android physique 1080×2400 / densité 480 (`com.talamobile`, Metro sur 8081, API 4001, authserver 4000 en reverse adb), parcouru après les corrections : grille de profil en tuiles 354×630 px réellement 9:16 (écart 2 dp), recherche avec avatars créateurs, puce #tala de 44 dp et résultat 9:16, barre d’options caméra à 44 dp avec état actif ambre, rail d’actions du feed dans l’ordre like/commentaire/partage/enregistrement/options, légende sans chevauchement, feuille de commentaires conservant le composer au-dessus du clavier (`adjustResize` confirmé dans le manifeste).
- Le changement de grille repose sur `useWindowDimensions` et une hauteur `width × 16 / 9` explicite : la version précédente en pourcentages/`aspectRatio` rendait des tuiles paysage sur cet appareil.
- La section Défis communautaires a désormais un padding partagé (titre à 20 dp), un état de chargement et un état vide réel; elle n’est plus collée au bord ni silencieuse en erreur.
- Le doublon de contrôle audio de la caméra a été supprimé : la pastille « Son original » reste l’unique commande.
- Limite honnête : un fil de messages n’a pas pu être testé en direct, un seul compte local (`mbulaa`) existant. Le rendu clavier y est vérifié par configuration et composants, pas par conversation réelle.
- La vidéo de référence `1000278034.mp4` n’était pas disponible; aucune observation n’en a été tirée.
