# TALA — validation de la transformation

La passe la plus récente concerne les [VFX libres, stickers et aperçus animés](qa/studio-vfx/README.md) : 57 tests mobiles et 14 tests API ciblés réussis, trois vrais exports avec VFX, builds mobile/API/web réussies. Le rapport comprend les captures intactes et les limites des preuves. Les mesures de performance plus bas appartiennent à la passe précédente et ne constituent pas un résultat après ces changements. [Livraison précédente des catalogues](qa/studio-catalogs/README.md).

## État de référence

Le 13 novembre 2026, avant les changements du lot 1 : `node node_modules/jest/bin/jest.js --runInBand --silent` dans `mobile` : **44 tests, 11 suites, tous réussis**, 23,825 s. Ce temps est celui de la suite de tests, pas une mesure de fluidité de l'application.

Appareil détecté : TECNO CK7n physique, connecté par ADB. La disponibilité ne constitue pas une preuve d'exécution des nouveaux parcours. Les services existants n'ont pas été arrêtés.

## Lot 1 — vérification du 16 novembre

- Suite mobile finale : **53 tests réussis, 13 suites**, 82,123 s. Typage mobile réussi. Les régressions couvrent suppression/restauration, ordre, vitesse immédiate, transition, sélection hors historique, borne de 40 commandes et séparation vitesse/mute lors de clics rapprochés.
- Web : typage et lint ciblé réussis ; build optimisée réussie dans `.next-studio-build`. [Parcours automatisé](../web/test/studio-history.mjs) avec une vraie vidéo existante, sans média synthétique. API interceptée : la validation porte sur le composant, le lecteur navigateur et le contrat UI, pas sur l'authentification ni l'encodage serveur.
- Web : [résultat structuré](qa/tala-transformation/web/validation.json), [avant](qa/tala-transformation/web/01-before.png), [après historique](qa/tala-transformation/web/02-after-history.png), [320](qa/tala-transformation/web/history-320.png), [360](qa/tala-transformation/web/history-360.png), [411](qa/tala-transformation/web/history-411.png). Suppression, Undo/Redo, vitesse du lecteur, transition et invalidation de redo réussis. Le test utilise deux imports du même fichier réel ; les captures comparatives responsive sont mises en pause au temps source zéro.
- API : compilation Nest réussie. Aucun changement de contrat serveur nécessaire à ce lot ; nouvel export de montage non vérifié dans cette passe.

## Appareil et build adaptée

TECNO CK7n physique, 1080×2400, configuration de densité conservée. Variante `localProfile`, Hermes, `DEBUG=false`, bundle intégré, services locaux accessibles par ADB reverse. Elle remplace localement le même paquet, sans désinstallation ni effacement du brouillon. Les domaines de production restent vides et exigent HTTPS : cette variante n'est pas une application à distribuer.

Build réussie ; SHA-256 de l'APK installé : `d36ad99749aace5b456136c1b8da28ea4a9847de238857b9645fc3ec56384e10`. [Identification du scénario](qa/tala-transformation/device/profile-validation.json).

Le brouillon réel de deux clips (11,12 s + 13,63 s) est restauré. Retirer le second clip ramène le montage de 24,76 à 11,12 s. Annuler restaure les deux clips ; refaire reproduit le retrait ; annuler permet à nouveau de lire la source restaurée. Les originaux ne sont pas supprimés. Les médias retenus pour Undo sont référencés dans le brouillon, puis nettoyés avec sa suppression/remplacement ; l'historique de commandes reste limité à la session.

Preuves PNG natives, sans masquage, recadrage ni annotation : [confirmation](qa/tala-transformation/device/020-profile-remove-dialog-after.png), [clip retiré](qa/tala-transformation/device/021-profile-removed-after.png), [restauré](qa/tala-transformation/device/022-profile-restored-after.png), [rétabli](qa/tala-transformation/device/023-profile-redo-after.png), [restauré de nouveau](qa/tala-transformation/device/024-profile-restored-again-after.png), [fin de lecture](qa/tala-transformation/device/026-profile-playing.png). La capture 026 porte un nom historique « playing », mais l'inspection montre déjà la fin du clip : elle ne prouve pas un état de lecture en cours. [Journal des actions](qa/tala-transformation/device/actions.jsonl).

Une passe de capture rapide sans attendre UIAutomator fournit [lecture à 0:01](qa/tala-transformation/device/029-playing-early.png), [lecture ultérieure](qa/tala-transformation/device/030-playing-later.png) et [pause](qa/tala-transformation/device/031-paused.png). Le contrôle affiche bien pause en lecture ; la timeline et le média avancent. Ces captures montrent des timestamps différents pour constater la progression, elles ne servent pas à comparer le cadrage. Le téléphone est laissé avec le montage en pause.

## Mesures et limites

Sur le scénario regroupant retrait, confirmation, Undo/Redo et lecture, le relevé [gfxinfo](qa/tala-transformation/device/profile-ui-frames.txt) indique **267 frames UI, 93 janky (34,83 %)**, p50 18 ms, p90 21 ms, p95 22 ms, p99 28 ms. Ce résultat reste insuffisant pour déclarer la fluidité satisfaisante. Le scénario inclut l'automatisation et ses captures ; les phases ne sont pas isolées et le taux n'est pas comparable au précédent scénario debug.

PSS ponctuel : **437 791 Kio avant**, **388 680 Kio après**, [relevé avant](qa/tala-transformation/device/profile-memory-before.txt) et [après](qa/tala-transformation/device/profile-memory-after.txt). Cette variation n'est ni un gain démontré, ni une étude de fuite mémoire.

Ces relevés portent sur le rendu UI et la mémoire du processus. Ils ne mesurent pas séparément le décodeur, le thread JS, la latence tactile, le temps d'encodage ou les images réellement décodées. Aucune amélioration de performance n'est annoncée. Il reste à enregistrer une trace système par phase, mesurer sur un scénario identique avant/après, puis corriger les goulots identifiés.

Les fonctions multipiste, split/duplication, animations de texte, audio indépendant et nouveaux effets ne sont pas déclarées livrées. Les commentaires validés n'ont pas été modifiés.
