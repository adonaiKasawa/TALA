# Mise à jour Next.js — 1 décembre 2026

Next.js et eslint-config-next passent de **16.4.4 à 16.4.6**, version stable du registre npm au moment de l’intervention. React et React DOM restent en 19.3.0. Aucun changement de fonctionnalités, d’activation des paiements ou de contrat API n’est introduit.

Sources officielles : [versions npm](https://registry.npmjs.org/next/latest), [release 16.4.6](https://github.com/vercel/next.js/releases/tag/v16.4.6), [guide de mise à jour](https://nextjs.org/docs/app/getting-started/upgrading). Les guides inclus dans le paquet installé ont également été consultés.

Les deux paquets Next sont épinglés à la même version exacte. Le lockfile comprend les corrections compatibles des dépendances de développement, notamment cross-spawn et typescript-eslint. L’installation puis `npm audit fix --ignore-scripts` ont été effectués sans `--force`.

## Contrôles

- Audit npm du **web**, dépendances de développement comprises : 9 alertes avant (1 critique, 8 modérées), **0 après**. Cela ne constitue pas un audit des dépendances des autres services. Voir [dependencies.json](dependencies.json).
- Build de production sous Node 24.22.1 : réussi avec Next.js 16.4.6 et Turbopack, sans avertissement de vulnérabilité ni relance pour contourner une alerte. La vérification TypeScript intégrée passe.
- Identité : smoke navigateur réel dérivé de `web/test/clients.e2e.mjs`, limité au parcours inscription, vérification d’adresse, OAuth, création d’un profil privé, rejet CSRF et rafraîchissement de jetons d’accès expirés. AuthServer/API réels sur deux bases PostgreSQL temporaires, supprimées en fin de test. Aucune identité réelle, aucun email externe, aucun paiement réel.
- Paiements : scénario existant `web/test/billing-flow.mjs`, réponses API simulées, contrôle des prix et de l’idempotence, devis/proof MFA, brut/net/commission, accès exclusif et activation désactivée ; 320/360/411/1440 pixels. Voir [le résultat](billing/results.json).

Les scripts de contrat ont été exécutés depuis des copies temporaires dans `web/.local`, avec sorties redirigées vers ce dossier pour conserver les rapports historiques des points 9–11. Le build utilise le répertoire ignoré `.next-billing-build`. Les fichiers de configuration privés et les archives ne sont pas versionnés.

Les rapports historiques mentionnant l’ancienne alerte Next.js restent inchangés ; le guide courant FlexPay renvoie à cette correction. La validation de sécurité du framework ne remplace pas les conditions d’activation du compte marchand.

- Messagerie et commentaires : scénario existant `web/test/messages-creator-comments.mjs` réussi, avec API simulée, acceptation des demandes, pièce vidéo, conservation du brouillon et de la clé lors d’un échec, épingle, restriction, recherche et suppression. Responsive 320/360/411/1440 pixels, aucune erreur JavaScript. Voir [le résultat](social/results.json).
- Lint web : aucune erreur ; seul l’import inutilisé préexistant de `readFile` dans `test/creator-dashboard.mjs` reste signalé.

Le premier passage du scénario social a identifié une fixture antérieure au point 11, sans champs `monetization` et `moderation` pourtant présents dans le contrat API actuel. Cette fixture a été complétée dans le test existant ; la relance passe sans modification du code de l’application. Le scénario d’identité a aussi vérifié les cookies HttpOnly, l’absence de refresh token exposé, les requêtes concurrentes et la reprise après une indisponibilité simulée de l’API.
