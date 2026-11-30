# Validation — points 9 et 10

Date : 30 novembre 2026. Périmètre : demandes de messages, vidéo jointe et modération des commentaires dans l'espace créateur. Les tests utilisent des comptes et bases temporaires ou des fixtures explicites ; aucun message réel n'est envoyé à un utilisateur.

## API et stockage

Première passe : 20 tests d'intégration réussis, suites `community` et `creator`, sur PostgreSQL isolé avec application réelle des migrations. Tests nouveaux : introduction unique sous concurrence, retries et conflit de contenu, refus du tiers et de l'auto-acceptation, messages non lus avant décision, acceptation/refus, vidéo devenue privée, blocage, propriété des commentaires, pagination et curseur lié au compte, filtre des restrictions, épingle unique et suppression en cascade.

Régression élargie : **38/38 tests réussis** avec `community creator notifications feed watch-tracker`. Compilation Nest et lint ciblé des contrôleurs, services et documentation Swagger réussis. Le test couvre également le refus d'un identifiant d'émetteur injecté et les échanges avec une personne qui suit déjà l'émetteur.

Après le dernier durcissement de l'épinglage en cas de suppression concurrente, les 20 tests `community creator` ont été relancés avec succès. Les quatre nouveaux tests mobiles ont également été revérifiés après les derniers ajustements de navigation.

La migration locale a été précédée d'un contrôle des migrations en attente. Seule la migration additive de ce lot était en attente. Aucun reset ni migration destructive.

## Mobile

Tests ciblés : demandes sans composer avant acceptation, absence d'acquittement prématuré, pièce jointe et texte conservés après échec, clé de retry stable, actions propriétaires des commentaires, confirmation avant suppression, restriction réutilisant son contrat existant. Les tests de l'espace créateur existant sont également conservés.

Suite complète : **76/76 tests réussis, 22 suites**. TypeScript mobile réussi et lint sans erreur sur les nouveaux composants et tests. Le lint de l'écran créateur existant conserve son avertissement d'opacité inline du graphique ; ce graphique n'est pas modifié par ce lot.

Une validation de composants React Native ne remplace pas le clavier, les gestes ou le rendu natif sur appareil. Le téléphone personnel et ses brouillons ne sont pas utilisés pour ce lot. iOS et validation native sur appareil restent à effectuer.

## Navigateur

Script : `web/test/messages-creator-comments.mjs`. Il lance une build de production isolée sur un port libre, utilise Edge sans profil personnel et intercepte les API avec des fixtures de contrat. Il ne teste donc pas l'authentification réelle ni le BFF contre une API en production ; les permissions serveur sont vérifiées par les tests PostgreSQL.

Le scénario couvre demande, acceptation, pièce vidéo, échec/retry et conservation de saisie, puis recherche/épinglage/restriction/suppression des commentaires et responsive. Les résultats finaux sont écrits dans `web/results.json` avec les captures. Les captures de fixtures ne représentent pas les statistiques ou messages d'un vrai compte.

Recette exécutée avec succès, sans erreur JavaScript de page : [résultats](web/results.json), [demande](web/01-request-411.png), [vidéo partagée et composer](web/02-shared-video-411.png), [commentaires à 320 px](web/03-comments-320.png), [360 px](web/03-comments-360.png), [411 px](web/03-comments-411.png), [1440 px](web/03-comments-1440.png). La suppression est vérifiée après annulation puis confirmation. Aucun débordement horizontal dans ces quatre largeurs pour l'écran des commentaires.

Build web isolée et vérification TypeScript réussies après la relance demandée par l'outil de sécurité Next.js. Aucun serveur de développement existant n'a été arrêté pour ces builds.

## Limites

- Pas de nouvelle validation de charge, de FPS ni de mémoire ; aucune amélioration de performance mesurée annoncée.
- La boîte de conversations conserve sa limite de 100 éléments ; une pagination complète de la boîte reste à prévoir.
- Les sources de vidéos du sélecteur sont le fil et la recherche existants ; aucun droit supplémentaire n'est accordé par un partage.
- La version Next.js installée déclenche un avertissement de vulnérabilité pendant le build. La relance autorisée par l'outil a réussi ; la mise à jour de sécurité reste nécessaire avant diffusion.
- Aucun déploiement public ni service externe de notification n'a été activé.

## Reproduire

```powershell
# Depuis la racine, après compilation de l'API
node scripts/test-api.mjs community creator notifications feed watch-tracker
# Depuis mobile
node node_modules/jest/bin/jest.js --runInBand
node node_modules/typescript/bin/tsc --noEmit
# Depuis web, après build avec NEXT_DIST_DIR=.next-points9-10-build
node test/messages-creator-comments.mjs
```

Employer le runtime Node 24 LTS du projet pour les builds et l'intégration PostgreSQL.
