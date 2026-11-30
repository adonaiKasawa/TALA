# Espace créateur — gestion et statistiques

Lot du 20 novembre 2026, issu du point 10 P0 de `fonctionnalites.md`. Le montage et le parcours de publication restent en pause ; leurs composants et leurs recettes ne sont pas modifiés par ce lot.

## Accès et parcours

- Web : « Espace créateur » dans la navigation ou l'espace compte, `/compte?onglet=creator`.
- Mobile : Profil → Espace créateur. Les cinq onglets principaux sont conservés.
- Les invités conservent le visionnage public. Les statistiques et la bibliothèque personnelle nécessitent une session et un profil actif.

Le tableau de bord présente les vues de la période, le temps regardé, les abonnés gagnés et les abonnés actuels. Le choix porte sur 7, 28 ou 90 jours, avec séparation shorts/vidéos longues et répartition quotidienne des vues. Les vues cumulées déjà enregistrées restent affichées séparément.

La bibliothèque contient les vidéos et les brouillons **déjà présents sur le serveur**. Elle propose recherche par titre, choix du format, filtres « Publiées », « Brouillons », « En traitement », « Prêtes » et « À vérifier », vingt résultats par page, informations de visibilité et dates, miniature disponible et métriques par vidéo. Une miniature indisponible produit un emplacement neutre, sans image inventée.

Le propriétaire peut modifier titre, description et visibilité, ou supprimer après confirmation. Ces actions réutilisent les endpoints existants et leurs contrôles de propriété. Changer la visibilité d'un brouillon ne le publie pas. Le bouton Voir concerne les vidéos publiées ; leur ouverture utilise les droits de lecture habituels, y compris pour un lien non répertorié.

Les brouillons enregistrés uniquement dans le studio local ne sont pas déplacés, réécrits ou supprimés. Leur éditeur existant reste inchangé. Sur mobile, « Bibliothèque des imports » ouvre la bibliothèque existante, sans ouvrir automatiquement la caméra.

## Mesures et limites d'interprétation

`CreatorAnalyticsState` conserve en base la date d'activation des nouvelles mesures. Les événements passés ne sont pas reconstruits à partir de traces incomplètes : l'historique peut avoir été effacé et les anciennes sessions expirent. Le tableau affiche donc cette date de début et distingue les vues cumulées des mesures par période.

`CreatorVideoDay` conserve des agrégats par vidéo et journée UTC, sans identifiant de spectateur. Dans la transaction de visionnage existante, le serveur ajoute uniquement le delta de temps accepté et, une seule fois par impression, la nouvelle vue validée. Un saut, un événement rejoué ou une séquence déjà acceptée ne gonfle pas ces compteurs. Les règles de comptage existantes restent inchangées : ce ne sont ni des spectateurs uniques, ni un indicateur garanti de trafic humain ou de vues rémunérables. Les lectures du créateur sont incluses comme auparavant.

Le temps regardé est crédité au jour UTC de réception de l'événement accepté. Un envoi couvrant minuit est crédité au jour de réception ; ce lot ne découpe pas rétrospectivement chaque seconde de lecture. L'API présente les durées en secondes entières, l'interface en secondes, minutes ou heures selon la valeur.

`CreatorAcquisition` enregistre les abonnements réellement acceptés. Une requête répétée ne crée pas de gain supplémentaire ; les réabonnements d'une même personne sont dédupliqués par jour à l'écriture et par période dans le compteur. Une demande privée en attente n'est pas comptée. Un désabonnement ultérieur conserve le gain historique dans la fenêtre de mesure. La suppression ou suspension d'un compte peut faire évoluer les totaux ; ils ne constituent pas un registre financier.

Effacer son historique de lecture ne retire pas les agrégats anonymes déjà crédités au créateur. Les agrégats sont liés au créateur et à la vidéo par clés étrangères ; supprimer un profil purge ses acquisitions et ses agrégats. Les vidéos supprimées sont exclues des résultats. Les totaux concernent donc les vidéos actuelles du compte, et peuvent baisser après suppression de contenu. La rétention est limitée aux fenêtres utiles de 90 jours, avec nettoyage horaire et index dédiés à la rétention et aux suppressions.

Les agrégations sont calculées dans PostgreSQL : le serveur ne charge pas tous les spectateurs ou toutes les sessions pour produire une statistique. Les réponses exposent uniquement les agrégats et les données des vidéos du compte connecté. Les curseurs sont liés au compte et aux filtres ; aucun identifiant de propriétaire n'est accepté depuis la requête.

## Traitement, modération et finances

Les états de fichier, d'encodage et de publication proviennent des vidéos existantes. « Fichier refusé » décrit un refus de traitement, pas une décision éditoriale. Le suivi des décisions de modération reste à raccorder au point 13 ; aucune mention « approuvée » n'est inventée.

Le panneau Revenus et versements explique que la monétisation n'est pas activée. Les champs estimés, validés, disponibles et versés restent `null`, sans devise choisie. Aucun solde nul fictif, bouton de retrait ou historique de paiement simulé n'est présenté. Ces fonctions attendent le module de monétisation du point 11, le prestataire et les règles commerciales validées.

## API et migrations

- `GET /api/v1/me/creator/overview?days=28` : métriques, formats, états, série quotidienne, début du suivi et capacités financières/modération.
- `GET /api/v1/me/creator/videos?days=28&status=all&kind=all&q=&cursor=…` : catalogue paginé privé.
- Modification : `PATCH /api/v1/videos/:id`, avec titre, description et visibilité seulement dans cette interface.
- Suppression : `DELETE /api/v1/videos/:id`, réservée au propriétaire, après confirmation côté client.

Les deux nouvelles routes sont documentées dans Swagger. Le BFF web les autorise comme lectures privées ; les mutations conservent sa protection CSRF.

Migrations appliquées à la base locale `tala_db` :

- `202611200001_creator_metrics` : agrégats quotidiens, acquisitions et date de démarrage.
- `202611200002_creator_retention_indexes` : index pour rétention et suppression par sujet.

Sur une autre installation, lancer `node node_modules/prisma/build/index.js migrate deploy` depuis `api` avant de démarrer cette version de l'API. Utiliser le runtime Node LTS du projet. Aucun service externe ni nouvelle clé n'est requis pour cet espace.

Voir [les résultats QA et captures](qa/espace-createur/README.md).

## Complément du 30 novembre : commentaires

L'espace créateur propose désormais « Gérer les commentaires » : consultation privée paginée, recherche, filtres, épinglage, suppression confirmée et restriction réversible. Les décisions éditoriales et la monétisation restent distinctes et non activées. Voir [le lot des points 9 et 10](points-9-10-messagerie-commentaires.md) et [sa validation](qa/points-9-10/README.md).
