# Studio — VFX libres, stickers et aperçus de transitions

Livraison du 16 novembre 2026. Les commentaires validés et les médias originaux sont préservés. Aucun contenu publié pendant ces vérifications.

## Ressources intégrées

Trois séquences animées à transparence : fumée (80 images), explosion (25 images), flammes (64 images). Source officielle : [Unity Labs Paris, Thomas ICHÉ / Unity Technologies](https://unity.com/blog/engine-platform/free-vfx-image-sequences-flipbooks), explicitement publiées sous [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Les archives TGA ont été converties en sprites PNG et adaptées à une grille entière ; cadence de lecture de 24 images/s choisie par TALA. Source, liens directs et empreintes : [manifest de provenance](../../licenses/unity-vfx-CC0.json). Import reproductible : `scripts/research/import-unity-vfx.py`, depuis les trois archives locales.

Aucun asset Motion Array intégré : la licence standard ne suffit pas à redistribuer des assets dans une application ([règles de l'éditeur](https://help.motionarray.com/hc/en-us/articles/20090083183901-Get-the-right-plan-for-your-use)). Le choix utilisateur est de rester sur des packs gratuits autorisant cet usage.

Les 105 stickers existants Fluent Emoji, sous MIT, restent disponibles avec catégories et recherche. La grille utilise cinq colonnes dans un panneau étroit, six à partir de 360 px/dp utiles. Ce seuil tient compte des marges du panneau : les viewports 320 et 360 ont cinq colonnes, le viewport 411 en a six. Les 18 décors graphiques statiques restent distincts des trois nouveaux VFX animés.

## Comportement

- VFX : sélection visuelle animée, début, durée, taille et position ; opacité réglable sur le web. Un VFX global à la fois dans ce modèle de projet. Prévisualisation temporelle et rendu FFmpeg avant transfert vers le fournisseur vidéo.
- Transitions : trente cartes avec les images des clips, sélection d'une carte et aperçu MP4 animé généré par le même graphe FFmpeg de transition. Un seul lecteur d'aperçu actif. Le choix de transition reste global au montage ; les jonctions indépendantes ne sont pas implémentées.
- L'aperçu de carte anime deux vignettes extraites des sources. Il illustre la transition ; il ne remplace pas la prévisualisation encodée du montage complet avec mouvements, recadrage, décor et audio. Les vignettes Android sont les premières/dernières images disponibles de chaque clip, pas une extraction exacte recalculée après chaque trim.
- Le service d'aperçu exige une session : uniquement deux JPEG bornés, packs de transitions autorisés, dimensions vérifiées avant décodage, délai maximal de dix secondes, deux rendus simultanés au maximum et un par compte, cache privé borné. Les fichiers temporaires sont supprimés. Les aperçus locaux clients sont nettoyés à la fermeture du panneau.
- L'historique conserve le VFX lors d'un changement de clip. Un défaut de sélection depuis le second clip a été corrigé puis couvert par le test de création et revérifié sur téléphone.

## Validation

57 tests mobiles réussis, 14 suites ; typage mobile réussi. 14 tests API ciblés réussis (VFX, texte minuté, graphe de montage), compilation Nest réussie. Build web de production réussie, typage et lint ciblé réussis. Build Android `localProfile` réussie, installée sans effacement de données sur le TECNO CK7n physique, 1080×2400, densité 480 (360 dp). APK SHA-256 : `b27be97aa30d206a1b53c464c4b90455cb7ec4ca9034a9fad3ef6ed51e6f3a6a`.

[Test web structuré](../tala-transformation/web/validation.json) : lecteur réel du navigateur et média réel, API interceptée, aucune publication. Historique, vitesse, suppression/restauration, aperçu animé, ajout de sticker, effet et texte animé, cinq/six colonnes aux trois largeurs. Captures : [transitions](../tala-transformation/web/transition-animated.png), [flammes](../tala-transformation/web/vfx-flame.png), [320](../tala-transformation/web/history-320.png), [360](../tala-transformation/web/history-360.png), [411](../tala-transformation/web/history-411.png).

Le premier test web a révélé que les vidéos en URL `data:` sont refusées par la sécurité du navigateur. Les aperçus utilisent maintenant une URL Blob révoquée à la fermeture. La politique de sécurité n'a pas été relâchée.

Le test web final a été rejoué avec succès contre la build compilée du port 3000, pas seulement le serveur de développement. Sur l'API locale, un POST sans authentification de 120 Ko vers `transition-preview` retourne 401 ; le même corps vers `videos` retourne 413. La limite de corps étendue est donc réservée aux vignettes d'aperçu ; la limite générale reste à 32 Ko. Les empreintes des trois packs sont identiques dans l'API, le mobile et le web.

Le vrai pipeline `MediaProcess.analyze` puis `prepare` a traité un média réel existant du téléphone, sans DB ni Mux, avec trois recettes :

| Recette | Durée | SSIM par rapport au montage de référence | Taille |
| --- | --- | --- | --- |
| Flammes sur un clip | 3 s | 0,993932 | 688 837 octets |
| Explosion + sticker + texte Pop | 3 s | 0,994534 | 653 264 octets |
| Fumée + deux clips + fondu enchaîné | 2,75 s | 0,993679 | 767 998 octets |

[Résultats structurés](pipeline-validation.json). Exports privés : [flammes](exports/flammes.mp4), [explosion, texte et sticker](exports/explosion-texte-sticker.mp4), [fumée sur montage](exports/fumee-montage.mp4). SSIM mesure ici la compression par rapport au rendu portant les mêmes effets ; ce n'est pas une mesure de qualité artistique ou de performance de l'interface.

Captures natives intactes : [catalogue animé](../tala-transformation/device/056-effects-fixed-after.png), [flammes appliquées](../tala-transformation/device/057-flame-fixed-playing.png), [grille cinq colonnes](../tala-transformation/device/065-open-stickers-after.png), [transition reçue du vrai backend local](../tala-transformation/device/061-dissolve-after.png). La dernière build ajoute un fond opaque derrière l'aperçu vidéo pour éviter que les vignettes fixes restent visibles dans ses bandes latérales. Le cœur bleu visible dans ces captures est un sticker du brouillon, pas un masque ajouté aux preuves. Les images ne sont ni recadrées ni annotées. Les changements de timestamp montrant l'animation ne constituent pas une comparaison de cadrage.

Après expiration de la session, l'utilisateur s'est reconnecté. Le brouillon de deux clips a été repris dans la dernière build installée ; [image de transition A](../tala-transformation/device/073-final-dissolve-after.png) et [image B](../tala-transformation/device/073-final-dissolve-frame-b.png) confirment la lecture animée et les bandes latérales opaques. Le bruit visible pendant cette transition correspond au filtre FFmpeg `dissolve` déjà utilisé par l'export ; ce n'est pas une corruption du fichier. Le libellé historique « Fondu enchaîné » reste à affiner pour distinguer cette dissolution par pixels d'un fondu alpha uniforme.

La [grille finale de cinq stickers par ligne](../tala-transformation/device/075-final-sticker-grid-after.png) est vérifiée dans cette même build. L'application est laissée sur ce catalogue, avec la vidéo en pause ; brouillon conservé et services locaux actifs. La densité physique du téléphone n'a pas été modifiée.

## Limites

Cette livraison ajoute trois packs VFX réels et licenciés ; elle ne prétend pas proposer un catalogue équivalent à CapCut. Pas de nouvel audio multipiste, tracking, segmentation de sujet ou calques VFX multiples. L'import Mux et la publication ne sont pas rejoués pendant ce lot. Les largeurs Android 320/411 dp restent à revalider sur appareil ; les tests de grille et les captures web couvrent les trois largeurs. Aucun gain de fluidité ou de mémoire annoncé : pas de nouvelle trace système de performance dans cette passe.
