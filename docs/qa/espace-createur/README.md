# Espace créateur — validation du 20 novembre 2026

Lot : point 10 P0 du catalogue, gestion des contenus et statistiques. Le studio de montage et le parcours de publication restent en pause. Le suivi éditorial de modération et les fonctions financières attendent leurs modules respectifs ; ils ne sont pas cochés comme terminés.

## Résultats

| Vérification | Résultat | Portée |
| --- | --- | --- |
| Intégration API et régression | 36/36 | PostgreSQL réel isolé : creator, notifications, feed, watch-tracker, community |
| Tests unitaires des requêtes créateur | 2/2 | Journées UTC, changement d'année, limites et paramètres stricts |
| Tests React Native | 72/72, 20 suites | Dont 3 nouveaux tests du tableau créateur, modification et suppression confirmée |
| Compilation Nest | Réussie | API et nouveaux contrôleurs |
| TypeScript web et mobile | Réussi | Aucune erreur |
| ESLint ciblé web et mobile | Aucune erreur | Mobile : deux avertissements, `no-void` dans App et opacité inline du graphique |
| Build web de production | Réussi après nouvelle tentative | Next a émis un avertissement de sécurité lors de la première tentative ; aucune mise à jour de framework dans ce lot |
| Parcours navigateur | Réussi | Edge sans interface, build de production, réponses API de contrat simulées |
| Parcours Android | Réussi dans l'émulateur | APK existante, nouveau JavaScript Metro, API et PostgreSQL locaux réels |
| Migrations locales | Deux appliquées | Contrôle ultérieur : aucune migration en attente avec Node LTS |

Commandes reproductibles depuis la racine, sauf indication contraire :

```powershell
node scripts/test-api.mjs creator notifications feed watch-tracker community
cd mobile
node node_modules/jest/bin/jest.js --runInBand
node node_modules/typescript/bin/tsc --noEmit
cd ../web
node node_modules/typescript/bin/tsc --noEmit
node test/creator-dashboard.mjs
```

Le test navigateur nécessite une build web de production existante. Il démarre son propre serveur sur un port libre, ferme le navigateur et arrête ce serveur en fin de test. Les statistiques des captures web sont des fixtures de contrat, pas les statistiques d'un utilisateur réel.

## Ce qui est vérifié côté API

- Refus des visiteurs, comptes indisponibles et paramètres de propriétaire injectés.
- Aucune donnée d'un autre compte, curseurs liés au compte et aux filtres.
- Pagination de 24 brouillons en 20 + 4 éléments, recherche, états et formats.
- Modification réservée au propriétaire, suppression et exclusion des contenus supprimés.
- Ajout du seul delta accepté de visionnage ; les doublons et les sauts ne gonflent pas les mesures.
- Distinction des vues cumulées et des fenêtres de 7/28 jours, y compris une journée hors fenêtre.
- Effacement de l'historique sans effacement des agrégats déjà comptés.
- Abonnement accepté compté une seule fois par personne sur la période, demande privée en attente exclue.
- Suppression d'un profil et cascade des agrégats/acquisitions.
- Absence d'identifiants de spectateurs dans les réponses et absence de faux revenus.

## Captures web

Le parcours vérifie l'affichage des métriques, le changement de période, les brouillons, la recherche, la modification du titre/visibilité et la suppression annulée puis confirmée. Aucun appel de publication n'est effectué. Aucune erreur JavaScript n'a été relevée.

Les largeurs 320, 360, 411, 768 et 1440 px sont contrôlées sans débordement horizontal. La géométrie de la navigation est aussi contrôlée : barre inférieure sous 701 px, navigation latérale bornée au-dessus. Les captures retenues sont prises dans le viewport après stabilisation ; une première capture de page entière déformait la représentation de la navigation fixe et n'est pas retenue.

- [Ordinateur — 1440 px](web/dashboard-1440.png)
- [Petit écran — 320 px](web/dashboard-320.png)
- [360 px](web/dashboard-360.png), [411 px](web/dashboard-411.png), [768 px](web/dashboard-768.png)
- [Résultat automatique](web/results.json)
- [Script reproductible](../../../web/test/creator-dashboard.mjs)

## Android : données réelles et lecture effective

Appareil utilisé : `Medium_Phone_API_35`, `emulator-5554`. Aucun accès au téléphone personnel pendant ce lot.

Le compte dédié à la validation disposait d'une vidéo non répertoriée de scénario QA, utilisant un fichier H.264 réel déjà présent dans les médias locaux : 1600 × 720, durée 26,464 secondes. Aucune vidéo synthétique ni publication publique n'a été créée. Aucun brouillon personnel n'a été remplacé.

1. Ouverture du profil puis de l'espace créateur : compteurs à zéro.
2. Contrôle du même tableau sur 411, 360 et 320 dp, densité 420, puis restauration de la taille initiale.
3. Défilement vers le catalogue et ouverture de la vidéo par « Voir ».
4. Lecture jusqu'à la fin, puis retour au profil et à l'espace créateur.
5. Le backend a crédité **1 vue et 21 secondes de temps accepté**. Les 21 secondes sont la mesure remontée et validée par le suivi existant ; elles ne sont pas forcées à la durée du fichier.
6. Passage de 28 à 7 jours : valeurs conservées et dates du graphique adaptées.

Captures brutes, sans masque ni annotation ajoutée :

- [Avant lecture — 411 dp](android/dashboard-411dp.png)
- [Avant lecture — 360 dp](android/dashboard-360dp.png)
- [Avant lecture — 320 dp](android/dashboard-320dp.png)
- [Catalogue et vidéo du compte](android/08-video-dans-catalogue.png)
- [Fin de lecture](android/10-lecture-stable.png)
- [Après lecture — statistiques et période 7 jours](android/14-statistiques-stables.png)
- [Contrôle responsive](android/responsive.json)
- [Journal des clics](android/actions.jsonl)

Les fichiers `*-after.png` capturés immédiatement après un clic peuvent montrer le chargement. La capture `14-statistiques-stables.png` est celle retenue pour les mesures finales. Les premières captures de démarrage conservent aussi un incident du lanceur Android et un avertissement Fast Refresh ; ils ont disparu après rechargement via le menu développeur. Ils ne constituent pas les captures finales du tableau créateur.

## Limites et nettoyage

- La validation Android utilise l'APK déjà installée et Metro. Une nouvelle APK autonome n'a pas été produite : le précédent lot avait rencontré un téléchargement Gradle bloqué par le proxy. Aucun nouveau module natif n'est ajouté par l'espace créateur.
- iOS et appareil Android physique non vérifiés dans ce lot. Les tests automatisés des composants ne remplacent pas cette validation.
- Pas de mesure de performance ou de charge à grande échelle dans ce lot ; aucune amélioration chiffrée de performance annoncée.
- Les mesures commencent à la migration du 20 novembre. Les anciennes vues cumulées restent visibles, sans reconstitution de temps regardé ou d'acquisitions historiques.
- La modération éditoriale et les revenus/retraits restent indisponibles, sans résultats simulés.
- Vidéo, fichiers et acteur temporaires de validation supprimés après les captures. Le profil QA est conservé. Les captures gardent la preuve du scénario, ses métriques disparaissent ensuite conformément aux suppressions en cascade.
- Services de test et émulateur arrêtés à la fin. PostgreSQL est conservé.

Voir [la documentation fonctionnelle et technique](../../espace-createur.md) et [le catalogue mis à jour](../../fonctionnalites.md).
