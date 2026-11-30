# Vidéos longues et activité — lot P0

Périmètre : points 8 et 9 P0 de `fonctionnalites.md`. Le studio de montage et le parcours de publication restent en pause.

## Lecture longue

Les mêmes droits de lecture s'appliquent aux shorts et aux vidéos longues. Le visionnage public reste accessible sans connexion. Une vidéo longue ne boucle plus automatiquement ; les shorts conservent leur boucle.

Le lecteur propose des sauts de dix secondes, le plein écran, les vitesses 0,5 / 0,75 / 1 / 1,25 / 1,5 / 2 et les pistes de sous-titres réellement disponibles. La sélection de qualité dépend du média : source pour un MP4, variantes existantes pour un HLS. Android utilise la sélection ExoPlayer ; iOS applique un plafond de débit correspondant à une variante annoncée, avec le libellé « Qualité maximale ». Le navigateur utilise HLS.js lorsque nécessaire ; Safari conserve son adaptation native lorsqu'il ne fournit pas de sélection de variante. Aucune résolution fictive n'est affichée.

Android ouvre le lecteur natif en paysage en conservant le même décodeur, puis restaure l'orientation précédente. Les changements de dimensions pendant le plein écran ne doivent pas sélectionner une autre carte du fil. Sur le web, l'orientation paysage est demandée lorsque le navigateur autorise son verrouillage ; les navigateurs qui refusent cette API conservent leur plein écran habituel. Le bouton iOS Safari utilise le plein écran natif si l'API standard n'existe pas.

La reprise est privée, associée au profil connecté et partagée entre ses appareils. Les événements de visionnage existants enregistrent également la position des vidéos longues. La reprise ignore les positions inférieures à trois secondes, les vidéos terminées et les trois dernières secondes. Effacer l'historique efface aussi ces positions. Les lignes expirent après 90 jours. Les invités commencent au début ; aucun compte n'est exigé pour lire.

Les sauts n'augmentent pas les vues. Le suivi continue de distinguer position dans le média et temps réellement regardé.

Un lien explicite depuis l'activité ou l'historique peut ouvrir une vidéo non répertoriée après le même contrôle de droits que la lecture directe. Ces vidéos restent exclues du fil de découverte. Revenir à Accueil ou se déconnecter retire la cible temporaire de navigation sur mobile.

## Activité interne

Accès web : navigation « Notifications » ou `/compte?onglet=notifications` ; sur petit écran, également dans les options du fil et dans l'espace compte. Accès mobile : cloche du fil et compte → Notifications et préférences. Les cinq onglets de navigation sont conservés.

Événements reliés au backend : commentaire sur sa vidéo, réponse à son commentaire, mention par `@username`, abonnement, demande d'abonnement privé et acceptation. Les auto-notifications sont ignorées. Un commentaire ne crée qu'une notification par destinataire, avec priorité à la mention. Les abonnements répétés sont dédupliqués pour limiter le bruit.

La catégorie paiement et un point d'entrée interne transactionnel `NotificationsStore.payment(tx, profileId, eventId)` sont prêts pour le futur service de paiements. Aucun paiement, revenu ni versement n'est inventé ; ce service n'existe pas encore et devra appeler ce point après un événement financier validé.

La liste comporte pagination, compteur de non-lus, filtre des éléments chargés non lus, lecture individuelle ou globale et suppression. Toucher une notification résout sa cible côté serveur avant de naviguer. Le compteur et la première page s'actualisent toutes les 30 secondes uniquement lorsque l'application est visible, ainsi qu'au retour au premier plan.

Les préférences séparent quatre catégories — commentaires/réponses, mentions, abonnements, paiements — et deux canaux : dans TALA et sur les appareils activés. Elles concernent les événements futurs ; désactiver une catégorie ne supprime pas son historique. La désactivation globale supprime les appareils et coupe leurs catégories push, y compris après un renouvellement de jeton.

Les requêtes sont liées au profil du jeton AuthServer, jamais à un identifiant de destinataire fourni par le client. Blocages, sourdine/restriction, suspensions, statut et visibilité des vidéos sont revérifiés dans la liste, à l'ouverture et avant livraison. La suppression des profils, vidéos et commentaires supprime les notifications associées par clés étrangères.

## Push configurable, désactivé par défaut

Les notifications internes ne nécessitent aucun fournisseur. Firebase est utilisé uniquement pour le transport FCM Android/iOS ; l'authentification reste dans l'AuthServer NestJS. Le web utilise Web Push/VAPID.

Les jetons et abonnements sont chiffrés par AES-256-GCM dans PostgreSQL. Les fichiers privés et les configurations Firebase sont exclus de Git. Les endpoints Web Push sont limités aux fournisseurs reconnus. Une même destination ne peut pas être transférée silencieusement vers un autre compte. Limite : dix appareils par profil.

La livraison utilise une outbox PostgreSQL créée dans la transaction de l'événement métier. Un worker de l'API prend des baux exclusifs, réessaie avec délai croissant, abandonne après huit tentatives ou 24 heures et supprime les destinations invalides. Les erreurs persistées sont des codes techniques sans jetons. Le transport est « au moins une fois » : après une panne exactement entre envoi et acquittement, un doublon reste possible ; les identifiants de notification servent de tags de remplacement côté système. Ce n'est pas une garantie de livraison exactement une fois.

Le texte de l'écran verrouillé est générique, sans auteur, commentaire ni titre privé. Un clic doit repasser par l'API protégée. Aucune permission système n'est demandée au démarrage. L'activation se fait depuis les préférences ; sans configuration disponible, le bouton est désactivé et l'activité interne reste utilisable. La déconnexion détache le navigateur/appareil et invalide son jeton quand le fournisseur est joignable.

### Préparer les clés du backend

Depuis la racine, après installation des dépendances API :

```powershell
node .\scripts\setup-notifications.mjs --subject=mailto:contact@votre-domaine.tld
```

Remplacer le contact par une adresse réelle. Le script crée `api/.local/push-keys.json` sans afficher les clés et refuse d'écraser un fichier existant. Sauvegarder ce fichier en privé : changer sa clé de chiffrement rendrait les anciens abonnements illisibles. Les deux migrations du lot sont déjà appliquées à la base locale ; sur une autre installation, utiliser `prisma migrate deploy` depuis `api`.

Configuration dans `api/.env` :

```dotenv
PUSH_WEB_ENABLED=false
PUSH_FCM_ENABLED=false
PUSH_KEYS_PATH=.local/push-keys.json
PUSH_FIREBASE_CREDENTIALS_PATH=.local/firebase-service-account.json
```

Pour Web Push : créer les clés, servir le web en HTTPS en production (localhost convient au développement), passer `PUSH_WEB_ENABLED=true`, redémarrer l'API, puis activer ce navigateur depuis les préférences. Le service worker `/tala-push-sw.js` gère l'affichage et l'ouverture sécurisée de l'activité. L'autorisation du navigateur ne remplace pas les préférences TALA.

### Quand le projet Firebase sera disponible

1. Créer une application Android `com.talamobile` dans le projet Firebase. Placer son fichier dans `mobile/android/app/google-services.json`. Le plugin Google Services n'est appliqué que si ce fichier existe ; une build de développement sans Firebase reste possible.
2. Déposer la clé de compte de service FCM dans le chemin privé du backend ci-dessus. Ce fichier ne va jamais dans le client mobile ou dans Git. Activer l'API FCM HTTP v1 et accorder les permissions nécessaires au compte de service.
3. Passer `PUSH_FCM_ENABLED=true`, puis redémarrer l'API. Reconstruire l'application Android ; une simple actualisation Metro ne charge pas de nouveau module natif ni de fichier Firebase.
4. Pour iOS, choisir le véritable Bundle ID et l'équipe Apple dans Xcode, créer l'application Firebase correspondante, ajouter `GoogleService-Info.plist` à la cible et à ses ressources. Ajouter la clé APNs dans Firebase, vérifier Push Notifications et Background Modes → Remote notifications, puis installer les Pods sur un Mac. Le Podfile prépare les frameworks statiques ; les entitlements distinguent développement et production.
5. Dans TALA, activer cet appareil et accorder la permission système. Tester un événement social entre deux comptes réels distincts, au premier plan, en arrière-plan, application fermée, après déconnexion et après révocation.

Les configurations client sont volontairement absentes à ce stade. Il reste donc à vérifier la livraison réelle FCM/APNs/Web Push, le renouvellement réel des jetons et les clics depuis les notifications système. iOS nécessite une compilation et des essais sur Mac/appareil Apple.

### Références officielles

- [React Native Firebase — installation](https://rnfirebase.io/)
- [Messaging — usage](https://rnfirebase.io/messaging/usage)
- [Configuration iOS](https://rnfirebase.io/messaging/usage/ios-setup)
- [Firebase — configuration Android](https://firebase.google.com/docs/android/setup)
- [FCM HTTP v1](https://firebase.google.com/docs/cloud-messaging/send/v1-api)
- [Web Push — bibliothèque serveur](https://github.com/web-push-libs/web-push)

Les résultats exécutés et les limites de validation sont conservés dans [le rapport QA](qa/long-playback-notifications/README.md).
