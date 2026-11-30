# Dette technique

Inventaire orienté impact produit. Chaque entrée indique la localisation, le risque et l’action proposée.

## Élevée

| # | Dette | Localisation | Impact | Action |
| --- | --- | --- | --- | --- |
| D1 | Catalogue de transitions dupliqué en trois exemplaires | `mobile/src/video/editing.ts`, `api/src/videos/transitions.ts`, `web/src/components/creation/transitions.ts` | Une valeur ajoutée d’un côté peut diverger | Extraire un petit paquet partagé ou générer les listes depuis un manifeste JSON |
| D2 | Aucun test d’intégration pour les nouvelles transitions | `api/test/videos.test.mjs` | Le graphe unitaire passe, mais l’encodage réel n’est pas couvert | Ajouter un scénario `transition: 'wipe'` avec export et `ffprobe` |
| D3 | Schéma API non versionné | `api/src/videos/video.schema.ts` | Une API ancienne refuse les nouvelles valeurs sans message exploitable | Ajouter une version de recette ou un endpoint de capacités ; erreur qui nomme la valeur refusée |
| D4 | Aperçu mono-lecteur | `mobile/src/video/ClipComposer.tsx`, `web/src/components/creation/CreateVideo.tsx` | La transition n’est pas visible avant l’export | Deux lecteurs synchronisés ou aperçu pré-rendu à la demande |

## Moyenne

| # | Dette | Localisation | Impact | Action |
| --- | --- | --- | --- | --- |
| D5 | Chaînes françaises codées en dur, sans i18n | `mobile/src`, `web/src` | FR/EN/PT impossibles à basculer sans duplication | Introduire un dictionnaire de copies et une locale ; voir `docs/copies/` |
| D6 | Erreurs génériques | « Vérifier les champs du formulaire » | L’utilisateur ne sait pas quel champ corriger | Erreur par champ, message localisé |
| D7 | Trois implémentations de la durée de montage | mobile, web, API | Un changement de règle peut diverger | Centraliser la formule dans un module de timeline partagé |
| D8 | Tests mobile sans appareil réel | `mobile/__tests__` | Les gestes natifs et le décodeur ne sont pas couverts | Tests Detox/Maestro sur appareil ou émulateur |
| D9 | Pas de test visuel automatisé | web et mobile | Les régressions de composition passent inaperçues | Captures de référence et comparaison, avec seuil |
| D10 | Pas de test iOS ni TalkBack | — | Parité non démontrée | Budget de validation avant diffusion large |
| D11 | Build web et serveur de développement partagent `.next` | `web/` | Un build pendant une session peut perturber le serveur | Sortie de build dédiée ou arrêt explicite validé par l’utilisateur |
| D12 | Reprise d’upload dépendante de `uploadedBytes` | `api/src/videos` | Un désaccord de taille peut bloquer la reprise | Test de reprise après coupure réseau, vérification d’intégrité |

## Faible

| # | Dette | Localisation | Impact | Action |
| --- | --- | --- | --- | --- |
| D13 | Panneau de séquences scrollable | `ClipComposer.tsx` | Cinq options visibles sur huit | Grille à deux colonnes ou hauteur adaptative |
| D14 | Libellés de transition longs dans un `select` web | `CreateVideo.tsx` | Menu dense sur petit écran | Afficher le détail sous le champ, pas dans l’option |
| D15 | Pas de favoris ni de recherche dans les catalogues | studio | Parcours long dès que les catalogues grandissent | Ajouter quand le catalogue dépasse 20 entrées |
| D16 | Captures de référence hétérogènes | `docs/research/capcut-tiktok/captures` | Comparaison visuelle manuelle | Normer les captures (même format, même état) |

## Dette acceptée

- Pas de retouche beauté ni d’effets AR.
- Pas de copie des catalogues CapCut/TikTok.
- Pas de VIP ni d’abonnement.
- Aperçu mono-lecteur tant que l’export reste la vérité et que l’interface le dit.

## Priorité de remboursement

1. **D2** avant toute nouvelle transition : sans test d’intégration, l’option suivante aggrave le risque.
2. **D3** avant la prochaine mise en production : le refus silencieux est déjà arrivé.
3. **D1** quand un troisième consommateur apparaît ou avant l’audio (les trois couches devront partager les presets).
4. **D5** avant toute ouverture EN/PT.
5. **D4** quand l’aperçu devient un critère commercial.
