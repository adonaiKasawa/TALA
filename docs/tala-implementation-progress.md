# TALA — progression de la transformation

Lot des 17–18 novembre : [suppression de stickers, découpe précise et effets organisés](qa/studio-tools/README.md). Mobile et web : retrait réversible des stickers, zoom 64× et temps source à trois décimales ; catégories d’effets, intensité, comparaison et rejeu. Correction Android du champ démonté par l’ouverture du clavier et de la grille à densité fractionnaire. 62 tests mobiles et 15 tests API ciblés réussis ; export réel de découpe vérifié. Le brouillon modifié par le propriétaire a été préservé ; les essais suivants utilisent l’émulateur et un compte de vérification distinct.

Livraison du 17 novembre : [durée réglable des transitions](qa/transition-duration/README.md), 0,1 à 3 s selon les clips, sauvegarde mobile, historique des deux clients, aperçu et export avec audio. 58 tests mobiles et 17 tests API ciblés réussis ; vrais exports vérifiés. Voir le rapport pour les conditions de relance et les limites de validation Android.

Dernière livraison : [VFX libres, grille de stickers et aperçus de transitions du 16 novembre](qa/studio-vfx/README.md). Trois packs Unity CC0 animés intégrés au mobile, au web et au rendu serveur ; grille cinq/six colonnes ; cartes sur les images des clips avec un aperçu animé actif. 57 tests mobiles et 14 tests API ciblés réussis, builds mobile/API/web réussies. Les limites et les exports privés figurent dans ce rapport. Les lignes historiques ci-dessous décrivent les lots précédents.

Mission du 13 novembre 2026, en cours. [Matrice](tala-feature-gap.md) · [Validation](tala-validation-report.md) · [Travaux restants](tala-remaining-work.md).

| Lot | Périmètre | État | Preuve / limite |
| --- | --- | --- | --- |
| Inventaire | Fichiers récursifs, empreintes, observations individuelles | En cours | Générateur `scripts/research/build-tala-inventory.mjs` ; l'inventaire automatique ne remplace pas la relecture visuelle de chaque média |
| 1 | Historique du projet mobile et web, retrait réversible des clips | Validée | Parcours mobile sur appareil physique en localProfile, parcours web avec média réel et API interceptée ; limites de validation détaillées dans le rapport |
| Profilage local | Variante Android optimisée, services HTTP locaux | Validée | `assembleLocalProfile`, installation sans effacement de données, Hermes et DEBUG=false ; production reste conditionnée aux domaines HTTPS |
| 2 | Identités de clips, split/duplication et sauvegarde robuste | Non commencée | Nécessite de distinguer instance de clip et fichier source |
| 3 | Transitions par jonction, réglages d'export et parité du rendu | En cours | Catalogue passé à 30 transitions ; rendus FFmpeg vérifiés, choix par jonction et aperçu composé encore absents |
| 4 | Texte temporel, animations, styles et fontes licenciées | En cours | Cinq animations + sans, huit styles sur textes minutés ; fontes supplémentaires et calques libres animés encore absents |
| Catalogues et panneaux | Timeline contextuelle, options défilantes, stickers, effets graphiques | Validée | 105 stickers, 18 effets originaux, parcours mobile/web, [preuves et limites](qa/studio-catalogs/README.md) |
| 5 | Audio multipiste et calques / images clés | Non commencée | Modèle de projet et compilation de rendu à étendre |
| 6 | Caméra et harmonisation web/mobile | Non commencée | Fonctionnalités existantes à préserver et vérifier sur matériel |
| 7 | Validation sociale et profilage final | En cours | Premier relevé UI et PSS sur localProfile ; phases isolées et traces JS/décodeur encore nécessaires |

Aucune nouvelle dépendance lourde, migration destructive, réinitialisation de base ou mise en production. Les originaux des médias restent inchangés.

## Vérification du 16 novembre

53 tests mobiles réussis (13 suites), typage mobile/web et lint ciblé réussis ; build API et build web isolée réussies. Captures natives et mesures : [rapport](tala-validation-report.md). Le lot 1 valide les commandes couvertes, pas un studio multipiste complet, ni les effets des références. Les autres lots restent à implémenter.

Passe suivante du 16 novembre : **54 tests mobiles**, **11 tests API ciblés**, **44 rendus FFmpeg sur média réel**. Les nouvelles versions web et API sont chargées par le lanceur local ; build Android mise à jour sans suppression des données. [Panneaux et catalogues](qa/studio-catalogs/README.md).
