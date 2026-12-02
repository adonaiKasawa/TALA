# TALA Admin — Référentiel d’administration et de gouvernance

Ce document conserve la vision fournie pour le **TALA Control Center**, le portail interne qui doit permettre de piloter les comptes, les contenus, les recommandations, l’économie et les opérations de TALA. Il décrit le périmètre cible, les règles de conception et les phases proposées. L’état d’implémentation de ces capacités reste à vérifier dans les lots correspondants.

Le [catalogue des fonctionnalités à cocher](fonctionnalite_administration.md) permet de suivre la livraison de chaque capacité du back-office.

## Sommaire

- [Modules et fonctionnalités](#modules-et-fonctionnalités)
- [Règles métier](#règles-métier)
- [Rôles et périmètres](#rôles-et-périmètres)
- [Niveaux de sécurité](#niveaux-de-sécurité)
- [Approbation des opérations critiques](#approbation-des-opérations-critiques)
- [Matrice des actions sensibles](#matrice-des-actions-sensibles)
- [Contrôles techniques et supervision](#contrôles-techniques-et-supervision)
- [Capacités avancées](#capacités-avancées)
- [Architecture cible](#architecture-cible)
- [Plan de réalisation et points à préciser](#plan-de-réalisation-et-points-à-préciser)
- [Documents connexes](#documents-connexes)

## Modules et fonctionnalités

| Nº | Module | Fonctionnalités |
| --- | --- | --- |
| 1 | Command Center | Indicateurs en direct, croissance, santé des services, revenus, alertes et incidents. |
| 2 | User Management | Recherche de comptes, statuts, restrictions, sanctions, récupération sécurisée, révocation de sessions et historique. |
| 3 | Creator Management | Vérification des créateurs, éligibilité à la monétisation, audiences, contrats et performances. |
| 4 | Content Moderation | Signalements, vidéos, commentaires, images, profils et lives, infractions, sanctions, preuves et recours. |
| 5 | Algorithm Control | Paramètres de recommandation, tests A/B, diversité, exploration, anti-spam, qualité et retour à une version stable. |
| 6 | Monetization | Revenus créateurs, commissions, retenues, soldes, paiements, remboursements et rapprochement. |
| 7 | Ads Manager | Annonceurs, campagnes, ciblage, diffusion, dépenses, budgets et prévention des fraudes. |
| 8 | Trust & Safety | Enquêtes sur les bots, faux comptes, harcèlement, abus et réseaux frauduleux. |
| 9 | IAM & Security | Identités administratives, rôles, permissions, sessions, clés de sécurité, privilèges temporaires et incidents. |
| 10 | Infrastructure & SRE | Disponibilité, performances API, CDN, stockage, transcodage et files de traitement. |
| 11 | Analytics & BI | Rétention, engagement, acquisition, cohortes, revenus, audiences et rapports. |
| 12 | Support Center | Tickets, réclamations, incidents utilisateurs, appels et assistance. |
| 13 | Compliance & Legal | Conservation des données, demandes légales, protection des mineurs et droits d’auteur. |
| 14 | Platform Configuration | Paramètres globaux, régions, langues, activation de fonctionnalités et déploiements progressifs. |
| 15 | Audit & Governance | Traçabilité, contrôles d’accès, approbations, séparation des tâches et enquêtes internes. |

## Règles métier

### Comptes utilisateurs

- Rechercher par identifiant, pseudonyme, pays, statut ou signalement. Limiter les données visibles au périmètre et à la finalité de la mission.
- Suspendre temporairement ou définitivement un compte selon la politique applicable. Restreindre distinctement la publication, les commentaires, les lives, la messagerie et la monétisation.
- Révoquer les sessions compromises, déclencher un parcours de récupération sécurisé, enquêter sur les comportements anormaux et consulter les sanctions et recours. Vérifier les comptes ciblés avant toute restriction groupée.
- Interdire la récupération des mots de passe et l’usurpation silencieuse d’identité. Réserver tout accès aux messages privés aux cas couverts par une base légale et une procédure spécifiquement autorisée.

### Contenus et recours

- Classer les contenus et prioriser les signalements par gravité et urgence. Associer l’analyse automatisée à une validation humaine pour les cas sensibles.
- Retirer un contenu, le restreindre par région ou limiter son éligibilité aux recommandations selon une politique publiée. Appliquer des sanctions graduées, motivées et assorties d’une durée lorsqu’elles sont temporaires.
- Détecter le spam, les fraudes, la manipulation, les doublons et les signalements abusifs. Conserver les versions, preuves et décisions, permettre les recours et mesurer les erreurs de modération.

### Recommandations

- Gérer les poids des signaux de visionnage, de satisfaction, d’abonnement et d’interaction. Diversifier les créateurs, langues, régions et catégories et tester de nouveaux contenus auprès d’audiences pertinentes.
- Détecter les vues artificielles et réseaux d’engagement, réduire la diffusion des contenus répétitifs, trompeurs ou indésirables et analyser les anomalies de distribution.
- Versionner les paramètres, expérimenter par tests A/B, déployer progressivement et permettre un retour immédiat à la dernière configuration stable.
- Encadrer les interventions exceptionnelles par un motif, une limite et une trace d’audit. Interdire la manipulation directe des comportements individuels et le favoritisme secret envers un créateur, un annonceur ou une opinion.

### Finance et publicité

- Appliquer les critères d’éligibilité TALA, calculer et valider les revenus, distinguer les soldes disponibles, bloqués et en attente, puis versionner les commissions.
- Gérer les annonceurs, les campagnes, les budgets, les dépenses et les signaux de fraude publicitaire.
- Intégrer les prestataires selon les marchés, notamment pour les paiements via Mobile Money ou compte bancaire. Rapprocher automatiquement les opérations, traiter les contestations et remboursements, et produire les rapports par pays et devise.
- Séparer le changement de bénéficiaire, l’initiation, l’approbation et l’exécution d’un paiement. Contrôler les conflits de fonctions sur chaque transaction, y compris lorsque la personne détient plusieurs rôles.

## Rôles et périmètres

Le moteur combine le **RBAC** (droits attribués par rôle), l’**ABAC** (conditions évaluées selon le contexte), les accès **JIT** (privilèges accordés pour une durée limitée) et la séparation des tâches. Le périmètre tient compte du pays, de l’équipe, de la ressource, de la sensibilité des données, de la durée de session et du niveau de risque. La politique s’applique aussi au fondateur et au Platform Owner.

| Rôle | Périmètre principal |
| --- | --- |
| Platform Owner | Gouvernance et décisions stratégiques. |
| Security Administrator | IAM, sécurité et incidents. |
| Compliance Officer | Conformité, audits et obligations légales. |
| Trust & Safety Lead | Politiques et supervision de la modération. |
| Content Moderator | Traitement des contenus signalés. |
| Creator Operations | Gestion des créateurs et de leur éligibilité. |
| Finance Administrator | Revenus, commissions et rapprochements. |
| Payment Approver | Approbation indépendante des paiements. |
| Ads Administrator | Publicité et annonceurs. |
| Algorithm Engineer | Expériences et paramètres de recommandation. |
| SRE / Platform Engineer | Infrastructure, performances et déploiements. |
| Support Agent | Assistance aux utilisateurs dans les limites du dossier traité. |
| Read-Only Auditor | Consultation sécurisée des journaux et des preuves. |

## Niveaux de sécurité

| Niveau | Actions typiques | Contrôles attendus |
| --- | --- | --- |
| L1 — Lecture standard | Indicateurs, agrégats et données non sensibles. | Session authentifiée et permission de lecture. |
| L2 — Opérations courantes | Support, modération simple et configuration limitée. | MFA et permissions métier. |
| L3 — Opérations sensibles | Suspension de compte, données personnelles et enquêtes de fraude. | MFA résistant au phishing, réauthentification selon le contexte et motif obligatoire. |
| L4 — Opérations critiques | Paiements, privilèges élevés et paramètres globaux de recommandation. | Approbation indépendante, accès temporaire et audit renforcé. |
| L5 — Urgence exceptionnelle | Accès de secours lors d’un incident majeur. | Procédure *break-glass*, identité nominative, alertes immédiates et revue obligatoire après usage. Les protections légales, financières et d’audit s’appliquent pendant l’urgence. |

## Approbation des opérations critiques

Le workflow **Maker–Checker** s’applique notamment aux paiements au-delà des seuils définis, aux changements de coordonnées de paiement, aux hausses de plafonds, aux attributions de privilèges, aux exports sensibles, aux déploiements algorithmiques majeurs et aux suppressions massives.

1. **Demande.** Le Maker précise l’action, la cible, le motif, l’impact attendu et la durée.
2. **Évaluation du risque.** Le moteur vérifie les droits, le contexte, les limites et les conflits de fonctions.
3. **Décision.** Un Checker indépendant approuve ou consigne le motif du refus.
4. **Exécution.** Le serveur réévalue les autorisations au moment d’agir et exécute l’opération de manière idempotente pendant la fenêtre autorisée.
5. **Vérification.** Le système journalise le résultat de manière immuable, envoie les notifications prévues et permet un retour arrière lorsque l’opération le permet.

## Matrice des actions sensibles

Les colonnes indiquent la responsabilité dans l’action. Les droits effectifs restent soumis au rôle, au périmètre et au niveau de sécurité.

| Action | Agent | Responsable | Sécurité ou approbateur |
| --- | --- | --- | --- |
| Consulter un profil public | Autorisé | Autorisé | Autorisé |
| Consulter une donnée personnelle sensible | Motif spécifique | Selon mandat | Autorisation et audit |
| Masquer une vidéo manifestement abusive | Selon la politique | Autorisé | Audit |
| Suspendre définitivement un compte soumis à validation | Proposer | Approuver selon le seuil | Revue possible |
| Modifier une règle de recommandation globale | Refusé | Proposer selon la fonction | Validation indépendante |
| Changer un bénéficiaire de paiement | Refusé | Proposer selon la fonction | Validation Finance indépendante |
| Accorder un privilège critique | Refusé | Proposer | Approbation IAM indépendante |
| Désactiver les journaux d’audit | Refusé | Refusé | Refusé |
| Exporter massivement des données privées | Refusé | Autorisation exceptionnelle | Double contrôle, base légale et traçabilité |

## Contrôles techniques et supervision

| Domaine | Contrôle attendu |
| --- | --- |
| Identité | OIDC, comptes administratifs nominatifs et MFA FIDO2/WebAuthn. |
| Autorisation | Vérification côté serveur pour chaque demande, refus par défaut et moindre privilège. |
| Privilèges | Attribution JIT, expiration automatique et révocation immédiate. |
| Sessions | Cookies sécurisés, rotation, expiration, révocation et renforcement de l’authentification selon le risque. |
| Réseau et appareils | Accès privé ou contrôle d’accès Zero Trust avec restrictions adaptatives. Postes approuvés et état de sécurité vérifié pour les actions critiques. |
| Secrets et données | Coffre de secrets et gestion des clés, rotation, chiffrement, masquage et accès selon la finalité. Exclusion des secrets en clair des journaux. |
| Protection des API | Limitation de débit, validation des entrées, autorisation au niveau de l’objet et protection contre les requêtes sortantes non autorisées. |
| Détection | SIEM, analyse des comportements, alertes en temps réel et suivi des incidents. |
| Audit | Journal immuable des authentifications, refus, accès sensibles, usages de privilèges et modifications. Intégrité et rétention contrôlées. |
| Résilience | Sauvegardes chiffrées et testées, plan de reprise et procédures d’urgence. |
| Livraison | Analyses SAST, DAST et SCA, détection des secrets et signature des artefacts. |
| Gouvernance des accès | Revues périodiques, certification des droits et suppression automatique des droits expirés. |

Le **Security Center** permet de consulter et révoquer les sessions administratives, d’isoler un compte compromis et de repérer les connexions anormales, tentatives d’élévation de privilèges, droits excessifs, accès à des comptes ou données sensibles, opérations massives et exports suspects. Il suit la gravité, les responsables et les mesures correctives des incidents, et produit des preuves en limitant l’exposition des données personnelles.

## Capacités avancées

| Capacité | Périmètre |
| --- | --- |
| TALA Admin Intelligence | Détection de fraudes et d’anomalies financières, regroupement des signalements et suggestions de modération explicables, avec validation humaine pour les décisions sensibles. |
| Multi-Country Governance | Administrations régionales, politiques adaptées par pays, langues, devises, fiscalité et prestataires de paiement locaux. |
| Simulation & Impact Preview | Estimation de l’impact d’un changement de politique, de commission ou d’algorithme, versionnement et retour arrière. |
| Privileged Access Management (PAM) | Accès temporaires liés à une mission, approbations multiples, surveillance et révocation automatique. |
| Transparency & Accountability | Justifications de sanctions, recours, traçabilité interne et rapports publics de transparence. |

## Architecture cible

```text
TALA Admin Web
  └─ Admin API Gateway / BFF
       ├─ Identité, sessions et moteur d’autorisation
       ├─ Accès privilégiés et workflow d’approbation
       ├─ Modules métier, sécurité et configuration de la plateforme
       └─ Collecte des événements d’audit, SIEM, analyses et rapports
```

Ce découpage décrit les responsabilités fonctionnelles. Le portail passe par la couche API d’administration, qui vérifie l’accès et appelle les services métier via des API sécurisées. Les traitements asynchrones utilisent des files d’événements et les données sont conservées dans des stockages protégés. Le découpage de déploiement reste à adapter à l’architecture du dépôt.

Le modèle de données cible comprend `AdminUsers`, `AdminSessions`, `Roles`, `Permissions`, `RolePermissions`, `AdminRoleAssignments`, `AccessPolicies`, `PrivilegedAccessGrants`, `ApprovalRequests`, `ApprovalDecisions`, `AuditEvents` et `SecurityIncidents`.

Exemples d’identifiants de permission à valider avec les contrats du backend. Le préfixe `payout` est utilisé de façon cohérente dans les exemples de paiement.

```text
users.profile.read
users.sensitive.read
users.suspend.request
users.suspend.approve
content.moderate
content.appeal.review
creator.verify
creator.monetization.review
payout.initiate
payout.approve
payout.execute
ads.campaign.manage
algorithm.experiment.create
algorithm.experiment.approve
security.session.revoke
iam.role.assign.request
iam.role.assign.approve
audit.events.read
```

## Plan de réalisation et points à préciser

| Phase proposée | Priorités |
| --- | --- |
| P0 — Fondations | Authentification forte, RBAC/ABAC, administration des comptes, modération et audit. |
| P1 — Gouvernance | Maker–Checker, sécurité des sessions, Trust & Safety, recours et support. |
| P2 — Économie | Créateurs, publicités, monétisation, paiements et antifraude. |
| P3 — Intelligence | Algorithmes, expérimentations, analyses et détection intelligente. |
| P4 — Enterprise | PAM complet, gouvernance multi-pays, conformité avancée et automatisation. |

Avant de détailler chaque lot, préciser les seuils et plafonds, les durées de session et de privilèges, les délais de conservation, les conditions d’accès aux données sensibles, les périmètres par pays et les prestataires de paiement. Pour retrouver les décisions lors de l’implémentation, renseigner pour chaque action le module, la permission, le périmètre, le niveau L1–L5, l’approbation requise et l’événement d’audit attendu.

## Documents connexes

- Périmètre produit et priorités proposées. [Catalogue des fonctionnalités](../fonctionnalites.md)
- Organisation du backend et service d’identité. [Architecture backend](../architecture-backend.md) · [AuthServer NestJS](../authserver-nestjs.md)
- Exigences de sécurité de l’identité et état de leur vérification. [Menaces AuthServer](../authserver-menaces.md) · [Conformité AuthServer](../authserver-conformite.md)
- Parcours créateur et contexte du moteur de recommandation. [Espace créateur](../espace-createur.md) · [Recommandations vidéo](../recommandations-video-conversation.md)
- Point d’entrée de la documentation du projet. [Index de la documentation](../README.md)
