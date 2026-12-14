# Stories et albums à la une TALA

Les profils web et Android proposent la publication depuis un fichier, la lecture des stories récentes et la lecture des albums à la une. Le propriétaire retrouve ses stories sous **Gérer mes stories et albums**. Il peut publier, supprimer une story, créer ou modifier un album, en ordonner le contenu par sélection et supprimer l’album.

L’accueil web et Android affiche une rangée de stories récentes. Un membre y voit ses stories et celles des profils auxquels il est abonné. Un visiteur voit les stories publiques. **Ajouter une story** ouvre le même formulaire que sur le profil. Ouvrir une story met la vidéo du fil en pause. Les albums et l’archive restent accessibles depuis le profil.

| Règle | Comportement |
| --- | --- |
| Story récente | Visible pendant exactement 24 heures selon les droits actuels du profil. |
| Archive | Privée pendant 30 jours après expiration. La purge retire ensuite les stories qui ne figurent dans aucun album. |
| À la une | Jusqu’à 10 albums par profil, jusqu’à 20 stories par album. Une story reste conservée tant qu’elle figure dans un album. |
| Suppression | Supprimer une story la retire de tous ses albums. Un album vide est retiré du profil. Supprimer seulement l’album préserve les stories encore admissibles à l’archive. |
| Publication | JPEG ou PNG, ou MP4 H.264/AAC jusqu’à 30 secondes et 1 920 pixels par côté. Le fichier doit peser au plus 6 Mio. La légende est facultative, avec 220 caractères maximum. |
| Conservation | Jusqu’à 60 stories conservées et 10 publications par période de 24 heures par profil. |

Le backend vérifie l’accès aux métadonnées et aux octets. Un profil privé exige un abonnement approuvé et les blocages ou suspensions rendent ses stories indisponibles. Les URLs de média passent toujours par ce contrôle. Le web transmet la session via sa passerelle et protège les mutations par contrôle d’origine et jeton CSRF. Sur Android, la lecture authentifiée utilise l’en-tête de session de l’API. La réponse média n’est pas mise en cache et permet une plage d’octets pour la vidéo.

`GET /api/v1/feed/stories` renvoie les métadonnées actives sans charger les médias, dans la limite de 24 profils. Les stories du membre apparaissent en premier, puis les autres profils sont classés selon leur dernière publication. Les stories d’un même profil se lisent de la plus ancienne à la plus récente. La rangée se rafraîchit au retour au premier plan, à l’expiration d’une story et après une publication.

Le serveur valide les fichiers, normalise les photos en JPEG et remultiplexe les MP4 avec FFmpeg. Il utilise le stockage PostgreSQL borné pour les petits médias afin de garder les écritures et suppressions cohérentes avec l’archive et compatibles avec plusieurs instances de l’API. Appliquer la migration additive `202612100001_stories` avant de démarrer cette version de l’API. FFmpeg et FFprobe doivent être disponibles comme pour les vidéos TALA.

Le scénario API utilise de vrais fichiers générés avec FFmpeg et une base PostgreSQL isolée. Il couvre publication, affichage privé, abonnement approuvé, expiration, lecture par plage, albums, blocage, suspension et purge. Le scénario navigateur `web/test/clients.e2e.mjs --social-only` utilise les services réels et vérifie la publication, la lecture, le refus d’une URL privée, la création d’album et la suppression. Les captures web utilisent des données de test à 320 et 360 px dans `docs/qa/stories-20261210`. Les tests de composants Android vérifient le sélecteur, l’envoi, le lecteur et la sélection d’une story expirée dans un album.

Pour l’accueil, 25 tests d’intégration API et 88 tests Android ont réussi. Le parcours web vérifie aussi la publication depuis l’accueil, la lecture, l’absence de story privée pour un visiteur et l’emplacement de la rangée sous les filtres aux deux largeurs. L’état vide de l’accueil Android a été vérifié via ADB sur le Tecno à 360 dp et sur l’émulateur. [Accueil web à 320 px](qa/stories-20261210/web-home-320.png) · [Lecteur à 360 px](qa/stories-20261210/web-home-player-360.png)

La migration est appliquée à la base de développement locale. La validation de ce lot a compté 47 tests API de régression et 87 tests Android. Le bundle Android a compilé. Les parcours de publication, lecture, gestion des albums et accès au profil privé ont également été vérifiés via ADB sur un Tecno CK7n à 360 dp. [Résultats et captures Android](qa/stories-20261210/android/README.md)

Le profil web charge les stories avec le [composant React](../web/src/components/profile/ProfileStories.tsx) et la [passerelle web des stories](../web/src/app/api/stories/). Le [composant Android](../mobile/src/social/ProfileStories.tsx) utilise le sélecteur natif et la session TALA. Les deux clients utilisent le [module NestJS](../api/src/stories/) et la même [migration PostgreSQL](../api/prisma/migrations/202612100001_stories/migration.sql).
