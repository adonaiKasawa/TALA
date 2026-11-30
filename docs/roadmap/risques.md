# Registre des risques

Échelle : probabilité (P) et impact (I) de 1 à 5. Criticité = P × I. Revue à chaque incrément.

| # | Risque | P | I | Criticité | Signal | Réduction |
| --- | --- | --- | --- | --- | --- | --- |
| R1 | Décalage entre le schéma déployé et le code (`transition` refusée) | 5 | 4 | 20 | « Vérifier les champs du formulaire » à la publication | Versionner le schéma, redémarrer l’API après migration, test de contrat au démarrage |
| R2 | Export réel non observé pour une nouvelle option | 4 | 5 | 20 | Option visible, fichier absent ou inchangé | Aucune option annoncée sans export réel ; test d’intégration FFmpeg |
| R3 | Divergence des catalogues mobile / web / API | 4 | 3 | 12 | Libellés ou choix différents | Source unique à terme ; test de parité des listes ; revue croisée |
| R4 | Connexion web interrompue ou page compte en erreur | 3 | 4 | 12 | `?connexion=interrompue`, page d’erreur générique | Tracer le callback OIDC, vérifier les URLs de redirection, test E2E web |
| R5 | Coût et durée de rendu des transitions | 3 | 4 | 12 | Export > 60 s pour 30 s de vidéo | Limiter le nombre de jonctions, mesurer le worker, file d’attente |
| R6 | Pistes audio ou modèles non licenciés | 2 | 5 | 10 | Réclamation, piste retirée | Catalogue documenté, attribution, validation juridique |
| R7 | Fuite de médias personnels dans le dépôt | 2 | 5 | 10 | Visage ou lieu identifiable dans `docs/` | Captures neutres uniquement, revue avant commit, `.local/` ignoré |
| R8 | Qualité perçue du décodeur mobile | 3 | 3 | 9 | Saccades, reprise après pause | Mesures `gfxinfo`, test sur appareils plus faibles, mode économie |
| R9 | iOS et TalkBack non validés | 4 | 3 | 12 | Défaut découvert en production | Budget de test iOS et lecteur d’écran avant diffusion large |
| R10 | Perte de brouillon local | 2 | 4 | 8 | Montage absent après redémarrage | Sauvegarde validée, message si stockage saturé |
| R11 | Messages d’erreur génériques | 3 | 2 | 6 | L’utilisateur ne sait pas quoi corriger | Erreurs par champ, copie FR/EN/PT |
| R12 | Build exécuté pendant qu’un serveur de développement tourne | 2 | 3 | 6 | Page qui ne charge plus, chunks incohérents | Arrêter le serveur ou utiliser une sortie distincte avant build |
| R13 | Dépendance à FFmpeg local | 2 | 3 | 6 | Binaire absent sur une machine | Vérification au démarrage, documentation d’installation |
| R14 | Couverture estimée surestimée | 3 | 3 | 9 | Écart entre promesse et démo | Recalcul à chaque incrément, mention « estimation » |

## Seuils d’escalade

- **Criticité ≥ 16** : bloquant pour l’incrément ; décision explicite avant poursuite.
- **Criticité 10 à 15** : réduction obligatoire planifiée dans l’incrément suivant.
- **Criticité < 10** : suivi, revue trimestrielle.

## Risques acceptés

- Pas d’effets AR ni de retouche beauté : choix produit, pas une dette.
- Pas de copie des catalogues CapCut/TikTok : les noms et visuels TALA sont la référence.
- Aperçu mono-lecteur : accepté tant que l’export est la vérité visuelle et que l’interface le dit.

## Risques observés lors de la reprise du 11 novembre

1. **R1 réalisé** : l’API en cours d’exécution a refusé `wipe` ; aucun redémarrage n’a été effectué pour respecter la règle de non-gestion des services de l’utilisateur.
2. **R4 réalisé** : la connexion web de test s’est terminée sur `?connexion=interrompue` ; le studio web n’a pas pu être réobservé.
3. **R12 incidenté** : le build web a été lancé alors que le serveur web tournait ; le fil restait accessible, mais la page compte affichait une erreur générique. Aucun service n’a été arrêté ni redémarré.
