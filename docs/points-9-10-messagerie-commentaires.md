# Points 9 et 10 — messagerie et commentaires créateur

Lot du 30 novembre 2026. Il complète les notifications et l'espace créateur existants. Le studio, les brouillons, les recettes d'encodage et les finances ne sont pas modifiés.

## Point 9 : demandes et vidéos partagées

Les conversations existantes restent acceptées. Une nouvelle conversation devient une demande, sauf si le destinataire suit déjà son émetteur. Le contrôle existant des comptes privés reste appliqué. Une demande entrante n'apparaît dans la boîte du destinataire qu'après son premier message ; aucun accusé de lecture n'est émis avant acceptation.

L'émetteur peut envoyer une seule introduction, texte et/ou vidéo, puis doit attendre. Seul le destinataire peut accepter ou refuser. Les décisions identiques sont rejouables ; une décision contraire après traitement est refusée. Un refus ne permet pas de recréer une nouvelle paire pour contourner la décision. Les refus sont retirés de la boîte ; blocages, restrictions et suspensions continuent de fermer l'accès.

Les deux clients proposent les onglets Conversations et Demandes. Une demande affiche les actions Accepter/Refuser ; le composer apparaît seulement quand le serveur autorise l'envoi. Le bouton Vidéo ouvre une sélection depuis le fil ou la recherche. La vidéo peut accompagner un texte ou être envoyée seule. Le mobile réutilise son lecteur ; le web ouvre le visionnage existant.

Le serveur stocke une référence vidéo, sans copie de titre ou d'image. Il revalide les droits de l'expéditeur à l'envoi puis ceux du participant à chaque consultation, y compris dans les aperçus de la boîte. Une vidéo supprimée, privée ou bloquée devient une carte « Vidéo indisponible », sans titre ni identifiant divulgué. Le partage ne donne aucun nouveau droit de lecture.

Les retries utilisent la même clé `clientId` pour une intention inchangée. Une clé réutilisée pour un autre texte ou une autre pièce jointe produit un conflit. Les transactions sérialisent les envois, les décisions et les modifications de relation ; deux introductions concurrentes ne passent pas ensemble.

Contrats ajoutés ou étendus :

- `GET /me/conversations` : champs additifs `status` et `incomingRequest`, limite existante de 100 conversations.
- `POST /me/conversations` : retrouve une paire existante ou ouvre une demande.
- `GET /conversations/:id/messages?before=…` : 50 messages par page, champs `status`, `incomingRequest`, `canSend` et cartes `video` contrôlées.
- `POST /conversations/:id/messages` : `{ clientId, text?, videoId? }`, au moins un texte non vide ou une vidéo.
- `PUT /conversations/:id/request` : `{ accept: boolean }`, destinataire uniquement.
- `PUT /conversations/:id/read` : retourne `read:false` pour une demande non acceptée.

## Point 10 : commentaires du créateur

Accès : Profil/Espace créateur → Gérer les commentaires, sur web et mobile. La liste privée rassemble uniquement les commentaires des vidéos du compte connecté, y compris les auteurs restreints pour permettre leur gestion.

Recherche textuelle, filtres Tous/Épinglés/Auteurs restreints et pagination de 20 éléments. Les réponses sont identifiées. Le propriétaire peut épingler/désépingler, supprimer un commentaire et ses réponses après confirmation, restreindre un auteur ou retirer cette restriction. La confirmation précise que la restriction concerne l'ensemble des commentaires de l'auteur sur ses vidéos ainsi que leurs conversations privées.

Une seule épingle est conservée par vidéo, même sous concurrence. Épingler ne contourne pas la confidentialité ni les restrictions. Ces outils ne sont pas une décision de modération éditoriale, une approbation de contenu ou une procédure d'appel.

- `GET /me/creator/comments?filter=all|pinned|restricted&q=…&videoId=…&cursor=…`.
- `PUT /me/creator/comments/:id` : `{ pinned: boolean }`.
- `DELETE /me/creator/comments/:id` : suppression propriétaire et cascade des réponses.
- Restrictions : contrats existants `/creators/:username/relations/restrict`, sans nouvelle sémantique cachée.

Le BFF web autorise précisément ces routes et conserve la protection de session/CSRF. Les contrats sont décrits dans Swagger.

## Migration et livraison

Migration additive `202611300001_message_requests_video` : statut de conversation, initiateur de demande et référence vidéo facultative. Les lignes antérieures reçoivent `accepted`. Aucun effacement de compte, conversation ou média. Le statut et l'appartenance de l'initiateur sont contraints en base.

Sur une autre installation, générer le client Prisma et appliquer les migrations avant de démarrer l'API mise à jour. Utiliser Node 24 LTS. Les clients et l'API doivent être livrés ensemble pour présenter les demandes correctement. Aucune nouvelle dépendance ni configuration fournisseur n'est requise.

## Portée restante

Le point 9 reste partiel : activation réelle des push FCM/APNs/Web Push, stories, groupes, notifications des nouvelles publications et protections adaptées aux mineurs ne sont pas livrés par ce lot. Les transports push déjà codés restent conditionnés aux configurations et essais des fournisseurs.

Le point 10 reste partiel : spectateurs uniques, complétion/rétention, attribution d'audience, programmation et comparaison ne sont pas ajoutés. Les revenus et versements attendent toujours le point 11 ; les décisions éditoriales attendent le point 13. Aucun total de progression globale n'est déduit de ces trois cases terminées.

Les résultats exécutés, captures et limites sont détaillés dans [le rapport QA](qa/points-9-10/README.md).
