# TALA web — fil, commentaires et profils

Synthèse des validations web existantes et de la reprise du 11 novembre 2026. Les preuves détaillées restent dans `docs/design-validation.md` et `.local/design-regard/` ; les captures publiées ne contiennent pas de données personnelles.

## Périmètre validé avant cette reprise

| Parcours | Résultat | Preuve |
| --- | --- | --- |
| Fil vidéo | Lecture réelle, pause, son, plein écran, navigation | `design-validation.md` |
| Six viewports | 1440, 1024, 768, 390, 320 × 640, 320 × 568 ; aucun débordement horizontal | `design-validation.md` |
| Rail d’actions | Entièrement dans le cadre après correction du petit portrait | `design-validation.md` |
| Commentaires | Ouverture / fermeture par Échap, composeur, réponses, likes | scénario navigateur |
| Profils et recherche | Routes dédiées, rendu vérifié | `design-validation.md` |
| États vide, erreur, hors ligne | Réessai et messages contrôlés | `design-validation.md` |
| Accessibilité de base | HTML sémantique, focus, libellés, cibles ≥ 44 px | `design-validation.md` |

Les parcours d’inscription, vérification d’email, OIDC, profil privé, CSRF, MFA et récupération ont été validés lors du lot précédent. Ces résultats ne sont pas rejoués ici.

## Reprise du 11 novembre

| Contrôle | Résultat |
| --- | --- |
| `GET /` | 200, fil affiché, 13 vidéos, lecteur présent |
| Navigation principale | Découvrir, Abonnements, Favoris, Recherche, Créer, Messages, Profil, Historique, Paramètres |
| `/compte` sans session | Page d’erreur générique « This page couldn’t load » |
| Connexion OIDC avec compte QA | Page d’autorisation affichée, puis `/?connexion=interrompue` |
| Typecheck / lint / build | Réussis (build Next.js 16.4.4, exit 0) |

Le fil public reste utilisable. L’échec de connexion empêche de revalider le studio et les écrans de compte dans cette session. Il n’est pas attribué au changement de transitions, qui ne touche ni l’authentification ni le routage.

## Limites

1. **Session web non rétablie** : compte, messages, paramètres et studio non réobservés.
2. **Un seul navigateur** : Edge ; Firefox et Safari non validés.
3. **Pas d’audit WCAG complet** : les contrôles portent sur la sémantique, le focus et les tailles de cible.
4. **Pas de réseau dégradé** ni de test de charge.
5. **Pas de test visuel automatisé** : les captures sont comparées manuellement.

## Verdict

Le fil, les commentaires, les profils et la recherche web ont été validés avant cette reprise, avec six tailles d’écran et une lecture réelle. La reprise confirme que le fil public fonctionne et que le build est sain. La connexion et le studio restent à revalider dès que la session OIDC aboutit.
