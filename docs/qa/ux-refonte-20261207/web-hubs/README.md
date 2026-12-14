# Explorer et Réception — validation web

Les composants existants ont été audités avant modification : messagerie directe et demandes dans Space.tsx, activités et préférences dans notifications, recherche et découverte côté API, passerelle community et captures locales de recherche TikTok/CapCut.

## Fonctionnement livré

- Réception : Tout, Messages et Activités ; compteurs globaux et recherche serveur transversale, filtres non lus et catégories réelles, demandes, échanges et pièces jointes vidéo existants, brouillons conservés pendant le changement d’onglet.
- Explorer : recommandations authentifiées ou catalogue public, recherche vidéos/personnes/hashtags/sons, suggestions issues des résultats réels, historique local distinct par compte et effaçable, filtres réels, tendances par pays/Afrique/communauté, pagination et défis existants.
- Services messagerie et notifications restent séparés. Aucun groupe, photo ou LIVE fictif ; aucune catégorie système/sécurité sans producteur.

## Vérification

Le script web/test/hubs-redesign.mjs ouvre le build de production .next-billing-build dans Microsoft Edge sans interface visible, avec des réponses API de contrat simulées. Il n’envoie aucun message réel et n’exécute aucun paiement. Les tests backend doivent valider séparément les autorisations et requêtes en base.

Le rapport report.json indique les contrôles et leur résultat. Les captures couvrent 320, 360, 411 et 1440 pixels. Après changement de largeur, le test laisse les transitions se terminer avant capture. Le rapport relève aussi les dimensions du rail et du contenu à 1440 pixels pour éviter une confusion avec un état transitoire du redimensionnement.

TypeScript global et ESLint ciblé ont passé sans erreur ni avertissement avant cette validation. Les images montrent des comptes et contenus de validation du test ; ces données ne sont pas introduites dans l’application.
