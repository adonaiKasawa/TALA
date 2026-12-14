# TALA — refonte des espaces sociaux

## Audit et contrat de réalisation

La refonte conserve le logo TALA, son accent or et ses surfaces sombres. Les références locales TikTok/CapCut (`docs/research/capcut-tiktok`, notamment le hub de création TikTok 008 et CAPCUT-0102-AFTER), l’inventaire `tala-reference-inventory.md` et `camera-navigation-profils.md` renseignent la densité des commandes, la priorité au contenu et les panneaux contextuels. La structure de profil hybride demandée sert de contrat produit ; aucune capture Instagram non retrouvée n’est présentée comme preuve étudiée.

Avant modification, les services de relations, demandes de messages, commentaires, notifications, recherche, découverte, sons, défis, collections, épingles, studio et facturation existaient déjà. Les problèmes identifiés étaient la multiplication des destinations, le profil public chargé sans contexte de session, l’absence de compteurs de réception globaux et les grilles qui réclamaient un accès de lecture complet pour afficher une miniature.

La navigation principale devient **Accueil, Explorer, Créer, Réception, Profil** sur le web et Android. Abonnements et favoris restent accessibles dans le fil et dans le profil ; Creator Studio, paiements et sécurité restent des destinations secondaires. Les anciennes adresses de messages et notifications ouvrent les sous-sections correspondantes de Réception.

Le profil privilégie un en-tête compact, l’identité et les compteurs, les actions autorisées, la biographie, les liens et les publications. La catégorie et la localisation sont des champs publics saisis volontairement, distincts du pays de personnalisation privé. Les épingles, republications, favoris, collections, brouillons et outils propriétaire réutilisent leurs services existants et leurs permissions. Les tokens partagés restent dans `web/src/app/tokens.css` et le thème mobile.

## Couverture fonctionnelle

| Demande | Réalisation et limites |
| --- | --- |
| Profil public/privé/vérifié | Gestion des demandes entrantes et retrait d’abonné côté propriétaire, vue liée à la session, demandes et relations réelles ; aucun contenu privé avant autorisation. Blocage réciproque ou suspension : profil indisponible. |
| Publications et outils créateur | Grilles, vues, épingles et republications ; favoris/collections/brouillons et Creator Studio selon propriétaire. |
| Réception unifiée | Onglets Tout, Messages, Activités, recherche, non-lus et demandes ; services et droits techniques séparés. |
| Activités | Commentaires, mentions, réactions, abonnements et paiements vérifiés ; filtres et préférences existants conservés. |
| Explorer | Recherche vidéos/personnes/hashtags/sons, historique local lié au compte, suggestions et recommandations réelles, filtres et défis existants. |
| Tendances | Pays ISO, Afrique ou communauté TALA ; sept jours, échantillon borné de 500 vidéos. Aucune tendance de ville ou plateforme externe inventée. |
| Stories et stories à la une | Réalisées dans le lot du 10 décembre sur le web et Android. Voir [le contrat des stories](tala-stories.md). |
| Publications photo, identifications, groupes, LIVE | Modèles et services encore absents. |
| Notifications système/sécurité | Pas de producteur métier existant : aucune activité fictive ajoutée. |
| Thèmes | Identité sombre conservée. Le basculement clair/sombre intégral des écrans historiques reste à réaliser. |

## Contrats et protection des données

- `GET /profiles/:username/overview` rassemble identité, relation, droits, compteurs, trois épingles et les 24 premières publications. La pagination suivante utilise le fil existant. Sans droit sur un compte privé : compteurs `null`, aucune biographie, localisation, catégorie, lien ni publication.
- `GET /me/inbox-overview` calcule les messages et activités non lus ainsi que les demandes entrantes, avec exclusion des refus, blocages, restrictions et suspensions. Les compteurs ne dépendent pas des cent conversations chargées.
- La recherche de conversations et les filtres d’activités sont appliqués côté serveur avant la limite ou pagination. Le curseur des activités est lié aux filtres et au destinataire ; le compteur d’activités reste global.
- `GET /videos/:id/thumbnail` délivre seulement une miniature signée cinq minutes après contrôle de visibilité. Il ne débloque ni lecture ni téléchargement d’une vidéo exclusive. Les grilles évitent ainsi la création de jetons de lecture inutiles.
- Les réactions sont notifiées de manière idempotente. Une annulation retire la notification correspondante. Les paiements ne produisent une notification qu’après vérification et écriture comptable, dans la même transaction.
- La migration additive `202612070001_profile_public_details` ajoute deux colonnes publiques vides par défaut ; aucune préférence existante n’est rendue publique.

## Vérification

Les tests API utilisent une base PostgreSQL isolée et supprimée ensuite. Les scénarios navigateur utilisent des réponses de contrat simulées, explicitement séparées du produit. Les preuves sont enregistrées sous `docs/qa/ux-refonte-20261207` et `docs/qa/refonte-ux-ui-20261207`. Les images Android contenant des informations du téléphone personnel restent hors des documents publiables. Les résultats exacts sont consignés dans les rapports de validation ; une compilation réussie ne constitue pas une vérification visuelle.

Les scénarios couvrent petits écrans, accès privé, blocages, recherche transversale, compteurs, filtres, conservation des brouillons de messages, erreurs et reprise, hors connexion et régressions financières. Les essais sur le téléphone connecté se limitent à la lecture et à la navigation ; aucune suppression, déconnexion, publication ou émission de message personnel n’est nécessaire.

## Résultats de validation

- Compilation de production Next.js 16.4.6 et compilation TypeScript API réussies.
- Régression API : 46 tests réussis sur PostgreSQL isolé (communauté, notifications, fil, facturation). Les scénarios incluent la confidentialité, la révocation de l’accès après retrait d’un abonné, les tendances et le filtrage géographique, la réception et la séparation miniature/lecture exclusive.
- Edge : profils, Réception, Explorer et navigation vérifiés à 320/360/411/768/1440 px selon les scénarios. Le parcours `web/test/clients.e2e.mjs --social-only` valide aussi avec les vrais services l’identité, la session, le profil privé propriétaire/invité, la protection CSRF, la Réception et Explorer. Le parcours vidéo complet a atteint l’envoi, mais la préparation média a dépassé son délai.
- Android : 85 tests passent sur 24 suites, ainsi que le contrôle de types et le lint ciblé. Les tests couvrent la confidentialité du profil, la pagination, la gestion des demandes, les épingles et les collections privées. Le studio sépare désormais les commandes d’ajout et de suppression de stickers dans l’historique, même dans la même fenêtre de 400 ms.
- Téléphone connecté : inspection des surfaces sociales à 360 dp et chargement de contenus réels dans Explorer. Les nouvelles actions authentifiées de propriétaire restent à vérifier sur appareil après reconnexion. La validation Android à 320 dp reste ouverte, le démarrage de l’émulateur ne permettant pas encore le chargement de l’application.

Le 10 décembre, le bundle Android de la refonte a été servi localement sur le port 8081 et vérifié par réponse HTTP 200. La redirection ADB du téléphone est en place pour ce port, l’API et l’identité. Metro tourne en mode de validation sans surveillance, car l’initialisation de la surveillance des fichiers Windows a échoué.
