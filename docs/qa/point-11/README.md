# Point 11 — validation locale

Validation du 1 décembre 2026, avec Node 24.22.1 du projet. Aucun débit ou versement réel, aucune publication et aucune modification du téléphone personnel.

| Vérification | Résultat |
| --- | --- |
| Build API NestJS/Prisma | Réussi |
| Build AuthServer | Réussi |
| API : paiements, journal, soldes, retraits, remboursements et renouvellement | 12/12, PostgreSQL isolé et fournisseur simulé |
| API : identité et profils, dont nouvel endpoint financier HMAC réel | 13/13, AuthServer et PostgreSQL isolés |
| API : feed, watch-tracker, communauté, ranking, notifications et créateur | 41/41, bases de test isolées |
| API : vidéo et FFmpeg | 19/19 lors de la relance séparée ; encodages FFmpeg réels |
| Mobile : TypeScript | Réussi |
| Mobile : Jest complet | 78/78, 23 suites |
| Web : TypeScript et build Next.js | Réussis après la relance indiquée par le build ; alerte de sécurité Next.js 16.4.4 conservée |
| Web : navigateur Edge réel, API simulée | Réussi, 320/360/411/1440 px, aucun débordement horizontal ni erreur JavaScript |
| Lint API et endpoint AuthServer modifiés | Aucune erreur |
| Lint web complet | Aucune erreur ; un import inutilisé préexistant dans test/creator-dashboard.mjs |
| Migration locale | 202612010001_billing_flexpay appliquée à tala_db sur PostgreSQL local |

Le navigateur vérifie l'absence de checkout lorsque les paiements sont désactivés, le prix confirmé d'une vidéo exclusive, la clé d'idempotence, l'état en attente puis le droit acquis, les montants brut/net/commission et le retrait avec devis/MFA contextuelle. Les captures et le résultat machine sont dans [web/](web/results.json).

Le test financier vérifie les deux délais distincts de 48 heures, les réservations concurrentes, l’authentification des contrôles fournisseur, la comparaison référence/montant/devise, les callbacks sans effet comptable direct, la réponse de POST perdue sans second envoi, les droits exclusifs indépendants de l'abonnement, le remboursement et la dette après versement, l'immuabilité/équilibre SQL, la suppression d'identité et la couverture de plusieurs mois payés.

La vérification de propriété du bénéficiaire repose sur une attestation financière indépendante avec référence de dossier ; aucun fournisseur KYC n'est simulé comme déjà branché. Les tests d'identité réels prouvent que l'état interne exige un HMAC et reflète une suspension. Les tests financiers utilisent un faux endpoint d'identité HMAC pour les changements d'état synchrones et les preuves à usage unique.

Le premier passage mobile a rencontré un échec intermittent du test d'annulation de sticker et une attente d'ancien libellé dans l'espace créateur. Le libellé conditionnel a été corrigé ; la relance ciblée 14/14 puis le passage complet 78/78 ont réussi.

Les paiements et versements commerciaux restent désactivés. Endpoints HTTPS, compte marchand, contrat payout, frais/relevés fournisseur, dossiers bénéficiaires et distributions mobiles doivent encore être validés. Le module publicitaire et la facturation native ne font pas partie de ces preuves.

Total API : **85 tests distincts réussis**, validés par lots isolés (13 identité/profils + 12 finance + 41 autres services + 19 vidéo). La dernière exécution `billing videos` a réussi 31/31. La connexion PostgreSQL qui avait expiré au premier passage vidéo n’a pas échoué lors de cette relance.

Les archives restent exclues de Git. Les originaux FlexPay et les documents d’administration ajoutés par le propriétaire sont conservés sans modification ; ils ne constituent pas des secrets de configuration à recopier dans l’application.
