# Validation — vidéos longues et notifications

Date : 18 novembre 2026. Ce rapport distingue les tests automatiques, le navigateur réel et l'émulateur Android. Le studio de montage/publication n'a pas été repris.

## Résultats automatiques

- API : **31 tests d'intégration réussis** sur des bases PostgreSQL temporaires, supprimées par le lanceur après les tests. Commande : `node scripts/test-api.mjs notifications feed watch-tracker community` depuis la racine.
- API : **4 tests unitaires réussis** pour le chiffrement/déchiffrement, l'altération des secrets, les endpoints push autorisés, l'extraction des mentions et les règles de reprise.
- Mobile : **69 tests réussis, 19 suites**, comprenant commentaires, navigation, lecture, préférences, refus de permission et déconnexion du push. Commande depuis `mobile` : `node node_modules/jest/bin/jest.js --runInBand`.
- Build API, vérification TypeScript web/mobile et lint web ciblé réussis. Le lint mobile ciblé ne comporte pas d'erreur ; il conserve des avertissements de style (`no-void`, styles locaux).
- Swagger vérifié via `/docs-json` : notifications, préférences, appareils et reprise sont présents.
- Build web de production réussi après la relance signalée par l'outil Next. La version installée de Next.js déclenche un avertissement de sécurité connu par l'outil de build ; une mise à jour doit être planifiée. Ce lot ne modifie pas la version de Next.

### Ce que les tests API prouvent

La reprise est privée et ne crée aucune vue lors d'un saut. Les positions incohérentes sont refusées. Les notifications et leur curseur sont liés au destinataire ; un autre compte ne peut ni les lire ni les acquitter. Les commentaires et mentions sont dédupliqués. Les secrets d'appareils sont chiffrés et exclus des réponses HTTP. Les baux de livraison évitent deux prises simultanées ; une erreur temporaire est réessayée. Un blocage annule aussi une livraison déjà en attente. Les préférences, les non-lus, les suppressions et les cascades de suppression de profil sont vérifiés. La désactivation globale coupe les catégories push tout en préservant le canal interne.

Les transports externes sont remplacés par un double de test pendant ces tests : ils ne prouvent pas une réception FCM/APNs/Web Push réelle.

Les 31 tests ont été relancés après correction des liens explicites vers les vidéos non répertoriées : lecture autorisée par identifiant, absence du fil public et refus après blocage. Les 13 tests du lecteur et de la navigation mobile ont aussi été relancés après les derniers correctifs de retour à Accueil, déconnexion et synchronisation des commandes natives.

## Navigateur réel

Commande depuis `web` : `node test/notifications-long.mjs`. Exécution dans Edge sans profil personnel, sur un serveur Next de production temporaire. Les réponses API sont des fixtures explicites pour tester les contrats de l'interface ; la sécurité et les transactions réelles sont couvertes par les tests PostgreSQL ci-dessus.

Sur une autre machine, fournir le chemin d'une vidéo réelle compatible via `TALA_QA_VIDEO` : les fichiers privés de recherche ne sont pas nécessaires au produit et peuvent être absents du clone. `TALA_QA_LAYOUT=landscape` conserve les preuves de la seconde variante dans un sous-dossier distinct.

La lecture utilise un fichier vidéo réel déjà présent dans le projet privé de recherche, sans vidéo générée. Le serveur de test reproduit les réponses HTTP Range nécessaires aux déplacements dans le média.

Résultats : activité et préférences indépendantes ; bouton push indisponible sans fournisseur ; aucun débordement horizontal à 320, 360, 411 et 1440 px ; marquage comme lu ; résolution de la cible ; reprise à quatre secondes ; vidéo longue sans boucle ; vitesse 1,5× ; piste WebVTT ; sauts ±10 s et plein écran. Aucune erreur JavaScript de page relevée.

Preuves : [résultats machine](web/results.json), [320 px](web/notifications-preferences-320.png), [360 px](web/notifications-preferences-360.png), [411 px](web/notifications-preferences-411.png), [bureau](web/notifications-preferences-1440.png), [plein écran](web/long-fullscreen.png).

Le même scénario passe avec un second fichier réel horizontal H.264 de 1600 × 720 : [résultats horizontaux](web/landscape/results.json), [plein écran horizontal](web/landscape/long-fullscreen.png). Un fichier source HEVC essayé auparavant ne décodait pas dans l'Edge de test ; il a été remplacé par ce fichier H.264 déjà existant. Aucun média de test synthétique n'a été généré. La compatibilité des sources brutes ne remplace pas le transcodage du pipeline de publication.

## Android et limites natives

Seul `emulator-5554` / `Medium_Phone_API_35` est utilisé. Le téléphone branché n'est pas piloté. Les captures sont brutes, sans masques. Les scénarios utilisent un compte QA déjà créé, une notification réservée à ce compte et une copie non répertoriée d'une vidéo réelle ; ces données temporaires sont nettoyées après vérification.

**La nouvelle APK n'a pas pu être produite.** Les problèmes de fusion du manifeste Firebase ont été corrigés, ainsi que deux index Gradle corrompus après une interruption. La compilation Kotlin a progressé, puis CMake a requis `com.google.prefab:cli:2.1.0`, absent du cache. Gradle échoue sur la résolution de `dl.google.com`. Une requête de téléchargement officielle via la configuration système renvoie **407** depuis le proxy de la banque. Aucune restriction réseau n'a été contournée.

L'émulateur exécute donc l'APK existante du 17 novembre avec le nouveau JavaScript Metro. Une vérification explicite des modules natifs empêche le chargement de Firebase dans une ancienne APK et évite l'écran d'erreur. Ce parcours est aussi testé automatiquement.

Cette vérification peut valider l'activité, les préférences et la lecture JavaScript ; elle **ne valide pas** le nouveau module natif d'orientation ni l'intégration binaire Firebase. Il faudra reconstruire et réinstaller la nouvelle APK après configuration du proxy autorisé, puis refaire les essais de plein écran paysage/retour et de push.

Parcours réellement observés dans l'émulateur avec l'API locale : cloche avec un non-lu ; liste d'activité ; ouverture/fermeture des préférences ; désactivation puis réactivation du canal interne des commentaires ; présentation à 411, 360 et 320 dp ; ouverture d'une vidéo non répertoriée depuis la notification ; disparition du non-lu ; lecture d'une vidéo réelle horizontale ; arrêt à 26 secondes sans boucle ; recul vers 16 secondes en restant en pause.

Preuves : [matrice Android](android/responsive.json), [320 dp](android/preferences-320dp.png), [360 dp](android/preferences-360dp.png), [411 dp](android/preferences-411dp.png), [activité](android/08-activite-chargee.png), [vidéo arrivée à la fin](android/18-video-longue-chargee.png), [recul de dix secondes](android/19-recul-dix-secondes-after.png). Les actions et les captures intermédiaires restent dans `android/actions.jsonl` ; une capture prise pendant un chargement décrit ce chargement, pas un écran final.

Les réglages de lecture ont aussi été ouverts et la vitesse 1,5× sélectionnée : [capture](android/22-vitesse-selectionnee.png). La notification du scénario a été retrouvée marquée comme lue en base avant nettoyage. La vidéo, son commentaire, la notification, le profil auteur temporaire et les fichiers média du scénario ont été supprimés. Le compte QA préexistant est conservé. AuthServer, API, Metro, Mailpit et l'émulateur lancés pour cette vérification sont arrêtés ; les ports applicatifs ont été vérifiés libres.

## Encore à vérifier

- Compilation finale et installation de la nouvelle APK Android après résolution du téléchargement Google.
- Plein écran paysage et restauration de l'orientation sur cette nouvelle APK, téléphone réel compris.
- Build iOS sur Mac, signature, capacités APNs et sélection du plafond de qualité avec HLS réel.
- Réception réelle FCM/APNs/Web Push, rotation des jetons et navigation depuis les notifications système, après configuration des fournisseurs.
- Événements de paiement réels après implémentation du service financier. Aucun événement financier fictif n'est envoyé.

Voir [le guide de configuration](../../notifications-et-videos-longues.md) et les cases encore ouvertes du [catalogue](../../fonctionnalites.md).
