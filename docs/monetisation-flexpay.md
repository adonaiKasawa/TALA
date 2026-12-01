# Point 11 — TALA et FlexPay

Travail du 1 décembre 2026. Règles confirmées par le propriétaire : USD uniquement ; abonnement plateforme sans publicité à 5 USD par mois ; prix des vidéos exclusives choisi par le créateur ; commission TALA de 30 % sur les pourboires et achats de vidéos ; retrait minimum de 200 USD. Les revenus deviennent retirables 48 heures après encaissement confirmé, et une demande de retrait attend encore 48 heures avant exécution.

Le renouvellement d'abonnement est manuel : les documents fournis ne spécifient pas de mandat récurrent. Un abonnement sans publicité ne donne pas automatiquement accès aux vidéos vendues séparément. Les vues ne créent aucune rémunération monétaire.

## Contrat de travail

- Montants en cents entiers, écritures équilibrées et immuables, version économique figée dans chaque opération.
- Encaissement Mobile Money `paymentService`, contrôle authentifié `check/:orderNumber`, payout `merchantPayOutService` selon la documentation générale v1.5. Les deux fichiers nommés Payout sont identiques et contiennent une procédure Mobigo ; la v1.03 de versement n'est donc pas disponible.
- Les callbacks sans signature documentée sont des indications : aucun solde ni droit n'est crédité avant un contrôle FlexPay authentifié, avec correspondance référence/montant/devise.
- Aucune relance automatique d'un POST financier dont l'issue est inconnue. Un délai réseau ou un arrêt après prise en charge déclenche un rapprochement, pas un second paiement.
- Les retraits réservent les fonds ; demande avec preuve MFA à usage unique liée aux paramètres immuables ; bénéficiaire vérifié et approbateur financier indépendant ; nouvel examen des soldes, délais et droits avant exécution.
- Les remboursements constatés sont rapprochés et révoquent les droits ; aucune API de remboursement initié ni de prélèvement récurrent n'est inventée.
- Activation désactivée par défaut. Les endpoints HTTPS, identifiants marchand et accès de vérification sont nécessaires à un essai fournisseur. Le payout dispose d'un verrou d'activation distinct.
- Le checkout FlexPay est réservé aux clients web explicitement autorisés. Les achats de contenus numériques dans les distributions App Store/Play nécessitent leur propre validation ; le mobile peut consulter les droits acquis et les revenus.

## Sources et réserves

Sources locales : `docs/flexpay-documentation/FlexPay_API_Documentation_v1_5-VF.pdf` (contrats Mobile Money, check et payout), document carte (paiement hébergé distinct), exemples PHP/Java. Les originaux ne sont pas modifiés et les exemples de tokens ne sont pas repris dans le code.

Règles de distribution consultées le 1 décembre 2026 : [Apple 3.1](https://developer.apple.com/app-store/review/guidelines/#payments), [Google Play Payments](https://support.google.com/googleplay/android-developer/answer/10281818). La présence d'un fournisseur de paiement ne vaut pas autorisation d'un checkout externe dans une application distribuée par un store.

Les parcours, commandes et limites sont détaillés ci-dessous. Aucune transaction réelle ni activation commerciale n’est déclarée.

## Parcours livrés

- Web : `Compte → Paiements et revenus`, souscription mensuelle manuelle, achat depuis le verrou d'une vidéo ou soutien depuis sa page, historique et soldes. Le studio permet au propriétaire de fixer le prix d'une vidéo et de suspendre les ventes sans rendre la vidéo gratuite.
- Mobile : `Paramètres → Paiements et revenus` ou espace créateur ; consultation des droits, des soldes et de l'historique. Aucun bouton de checkout FlexPay ni redirection vers un achat numérique externe n'est ajouté.
- Retrait web : bénéficiaire proposé, vérification indépendante avec référence du dossier, devis immuable de dix minutes, preuve AuthServer `/account/step-up` valable deux minutes et liée au devis, réservation, attente de 48 heures, approbation indépendante et transmission unique.
- Administration financière web/API : file des bénéficiaires, retraits et contestations. La permission exige le rôle `admin`, un sujet présent dans l'habilitation financière serveur et une MFA TOTP datant de moins de cinq minutes. La clôture d'une contestation est motivée ; elle ne simule aucun remboursement.
- Un contrôle authentifié de l'état du compte du créateur auprès de l'AuthServer précède chaque versement. L'endpoint interne HMAC `identity-account/:id` n'accepte pas de session empruntée et ne remplace pas le contrôle des sessions pour les requêtes utilisateur.

## Comptabilité et délais

Les montants de l'API sont des chaînes de cents entiers : `500` représente 5 USD. La commission sur pourboire/vidéo est arrondie au cent le plus proche, demi-cent vers le haut ; le créateur reçoit le reste exact. Exemple : 10 USD encaissés = 3 USD TALA + 7 USD créateur. Un abonnement de 5 USD revient intégralement à la plateforme ; aucune deuxième commission de 30 % n'est prélevée sur le retrait.

Le journal équilibre encaissements, dette envers les créateurs, revenu plateforme et versements. Des contraintes PostgreSQL refusent les journaux non scellés ou déséquilibrés, les modifications/suppressions d'écritures, les mutations de paramètres économiques des opérations et l'altération de l'audit. Les dates de disponibilité et les réserves sont vérifiées avec un verrou transactionnel par portefeuille.

Exemple en UTC : encaissement confirmé lundi à 10 h ; ses revenus deviennent disponibles mercredi à 10 h. Si la demande de retrait est confirmée mercredi à 11 h, sa date d'exécution minimale est vendredi à 11 h. L'intervention du contrôle financier reste nécessaire. Les calendriers d'abonnement avancent d'un mois civil UTC avec ajustement au dernier jour du mois, pas d'une durée arbitraire de trente jours.

Un remboursement confirmé inverse une seule fois le journal source et révoque le droit associé. Après un retrait déjà payé, il peut créer une dette : le solde comptable reste négatif et le solde retirable est bloqué à zéro. Une contestation ouverte ou un remboursement en cours retient les revenus concernés. Une reprise de versement fournisseur nécessite un examen ; aucune restitution automatique de réserve n'est déduite d'un callback.

Les suppressions de profil/compte révoquent les droits et bénéficiaires et effacent les téléphones conservés pour cet utilisateur. Elles annulent les demandes non transmises. Les écritures et références de rapprochement sont conservées sous une clé de propriétaire pseudonyme, sans cascade de suppression vers la comptabilité.

## Configuration et mise en service

Voir `api/.env.example`. Aucun secret ni endpoint marchand n'est fourni par les exemples PDF dans le code.

| Paramètre | Rôle |
| --- | --- |
| `BILLING_ENABLED=false` | Activation des nouveaux encaissements et du module fournisseur ; désactivée par défaut |
| `BILLING_WEB_CLIENT_IDS` | Liste des client IDs OAuth web autorisés au checkout, séparés par virgules |
| `BILLING_FINANCE_SUBJECTS` | Sujets OAuth autorisés au contrôle financier ; rôle admin et MFA récente également requis |
| `BILLING_DATA_KEY` | Secret AES-256-GCM de 32 octets au format hexadécimal ; gestion et sauvegarde hors Git |
| `IDENTITY_SYNC_KEY` | Secret HMAC commun avec l'AuthServer ; obligatoire lorsque les paiements sont activés |
| `FLEXPAY_BASE_URL` | Origine HTTPS de confiance fournie par FlexPay, sans chemin ni paramètres |
| `FLEXPAY_MERCHANT` / `FLEXPAY_TOKEN` | Identifiants du compte marchand obtenus auprès du fournisseur |
| `FLEXPAY_CALLBACK_URL` | URL HTTPS publique de `/api/v1/billing/flexpay/callback` |
| `FLEXPAY_PAYOUTS_ENABLED=false` | Verrou distinct des versements |
| `FLEXPAY_PAYOUT_CONTRACT_VERIFIED=false` | Attestation opérationnelle du contrat de versement, jamais inférée d'un nom de fichier |

La migration additive est `api/prisma/migrations/202612010001_billing_flexpay/migration.sql`. Régénérer Prisma et déployer la migration avant de redémarrer l'API et l'AuthServer. Le script de tests utilise une base temporaire distincte et la supprime à la fin.

Avant activation : obtenir le compte marchand, les origines HTTPS et les droits `check`, valider le contrat de versement et les frais/relevés de règlement, tester les trois encaissements puis un versement en environnement fournisseur, vérifier les dossiers bénéficiaires et habilitations, et documenter le rapprochement des frais externes. Les écritures actuelles décrivent les montants nominaux confirmés par ordre ; elles ne remplacent pas un rapprochement de relevé bancaire ou un contrat de frais absent. Ne pas commercialiser un avantage de publicité supprimée avant de valider le comportement réel de l'inventaire publicitaire.

Le droit sans publicité est exposé par l'API ; le produit ne comporte actuellement aucun module d'inventaire publicitaire. La facturation native, les cadeaux virtuels, les séries payantes, les justificatifs fiscaux et l'initiation de remboursements restent hors de cette livraison.

## Exploitation et incidents

Le poller rapproche au maximum vingt ordres par passage toutes les quinze secondes, avec temporisation d'une minute pour les opérations en attente et vérification quotidienne des encaissements confirmés. Un callback connu peut réveiller le contrôle, au plus une fois par minute par ordre. Un callback inconnu reçoit une réponse générique. Les contrôles comparent référence, montant nominal, USD et numéro d'ordre si présent dans la réponse documentée.

Un POST est marqué comme tenté avant l'appel réseau. Après une interruption, un envoi resté en transmission passe en issue inconnue et garde ses réserves. Une intention jamais transmise expire après dix minutes. Aucun appel au fournisseur n'est relancé automatiquement pour résoudre une issue inconnue. Obtenir l'ordre auprès du marchand/FlexPay, puis utiliser le rapprochement financier : celui-ci vérifie le fournisseur et ne transmet pas une nouvelle demande de débit/versement.

Le désarmement complet du module fournisseur suspend aussi les contrôles automatiques : organiser le rapprochement des opérations en cours avant une coupure prolongée. Les droits aux vidéos restent contrôlés même si la vente est désactivée. Les URLs de lecture déjà émises restent valables pendant leur courte durée de signature existante ; il n'y a aucune promesse de DRM ou de révocation rétroactive des téléchargements.

Ne pas changer la clé de chiffrement pendant qu'il reste des opérations à transmettre ; prévoir une migration de clé et une sauvegarde des secrets. Ne pas vider les tables financières ni supprimer une opération à issue inconnue. Les réserves ne se libèrent qu'après un état fournisseur vérifié ou une annulation autorisée avant transmission.

## Validation

Les rapports et captures de navigateur sont dans `docs/qa/point-11/`. La validation navigateur utilise des réponses API simulées, sans débit ; les tests API utilisent PostgreSQL isolé, un faux fournisseur HTTP et une identité HMAC de test. Aucun essai FlexPay réel n'est déclaré.

Commandes depuis la racine, avec Node 24 du projet :

```powershell
& authserver/.local/node24/node-v24.22.1-win-x64/node.exe scripts/test-api.mjs billing api
# Pour le navigateur, construire web avec NEXT_DIST_DIR=.next-billing-build,
# puis depuis web : node test/billing-flow.mjs
# Depuis mobile : node node_modules/typescript/bin/tsc --noEmit
# puis node node_modules/jest/bin/jest.js --runInBand
```

L’alerte du build sur Next.js 16.4.4 a été corrigée le 1 décembre 2026 par la mise à jour vers 16.4.6 et de ses dépendances de développement. Le build passe sans cette alerte et l’audit npm du web est vide. Voir [la validation de mise à jour](qa/next-upgrade/README.md). Cette correction ne vaut pas validation du compte marchand FlexPay.

Résultat final : 85 tests API distincts et 78 tests mobiles réussis, builds API/AuthServer/web et parcours navigateur responsive validés. Voir [le rapport de validation](qa/point-11/README.md) pour les lots, limites et captures.
