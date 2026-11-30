# Journal vérifiable et génération des catalogues

Depuis la consigne du 12 novembre 2026, la promotion accepte les **PNG natifs non retouchés** aussi bien que les JPEG approuvés de la passe précédente. Aucun traitement d’image n’est effectué par le promoteur. Les captures doivent rester explicitement approuvées, présentes sous `screenshots/`, et rattachées à une action réelle.

Le journal de cette mission est `action-logs/actions.jsonl` : un objet JSON par action réellement exécutée. Les documents existants en français restent des archives ; ils ne sont pas importés automatiquement comme de nouvelles observations. Le générateur ne crée jamais d’observations ni de preuves.

## Commandes

Depuis la racine du dépôt, dans PowerShell, sans script `.ps1` :

```powershell
node scripts/research/catalog.mjs append --input .local/research/observation.json
node scripts/research/catalog.mjs validate
node scripts/research/catalog.mjs generate
node --test scripts/research/catalog.test.mjs
node scripts/research/promote-reviewed.mjs import --review .local/research/review.json --raw-root .local/reference-discovery --root docs/research/capcut-tiktok --dry-run
node --test scripts/research/promote-reviewed.test.mjs
```

`append` vérifie le schéma, les fichiers de preuve et l’unicité de l’action avant d’ajouter une ligne. Il ne réécrit pas le journal. `generate` lit un instantané du journal et refuse la génération si une ligne est invalide. Une régénération ne modifie ni le journal ni les captures. `--root <dossier>` et `--source <journal>` permettent un lot séparé. `--skip-file-check` sert uniquement à une validation syntaxique provisoire ; la validation finale doit vérifier les fichiers.

## Promotion après examen des captures

`promote-reviewed.mjs` lit uniquement les métadonnées `index.jsonl` du dossier brut. Il ne lit, ne convertit et ne copie aucune capture brute. Les JPEG doivent avoir été créés, masqués si nécessaire et examinés par l’opérateur avant l’import.

Le review contient un tableau `entries`, avec uniquement les IDs approuvés. Chaque entrée doit annoter explicitement `verification`, `initialState`, `finalState`, `result` et `screenshots.before` / `screenshots.after`. Les deux JPEG finaux sont requis, présents sous `screenshots/`, dans le dossier documentaire. Les variantes JPEG approuvées peuvent compléter `screenshots.variants`. Le fichier peut aussi être directement un tableau JSON.

Les champs `visible`, `rawBefore` et `rawAfter` sont supprimés récursivement. Les autres champs hors schéma sont ignorés. Les références vidéo, métadonnées ou export ne sont reprises que si le review les approuve explicitement. L’application, la version, l’ID et le timestamp restent ceux de l’action source. Une sous-catégorie vide devient `null`. Une catégorie correspondant exactement à une famille normalisée fournit cette famille ; sinon l’opérateur doit la préciser lorsque nécessaire. Une famille invalide n’est pas inventée ni silencieusement remplacée.

`--dry-run` valide tout le lot sans écrire. Sans cette option, seuls les nouveaux IDs sont ajoutés, en un append après validation de tout le lot. Les IDs déjà documentés sont signalés et conservés tels quels ; une correction du review ne réécrit pas une ligne existante. Les IDs absents ou répétés, les fichiers manquants et les preuves hors dossier provoquent un refus sans publication partielle. Le journal brut reste intact.

## Format d’une action

Les champs suivants sont requis. Les valeurs inconnues ou non mesurées sont `null`, jamais des estimations présentées comme des mesures :

| Champ | Contenu |
| --- | --- |
| `id` | ID unique de l’action, p. ex. `CAPCUT-ACTION-0001` |
| `timestamp` | Date ISO avec fuseau, relevée pendant l’action |
| `application` | `CapCut` ou `TikTok` |
| `version` | Version installée constatée |
| `environmentId` | ID facultatif de l’environnement : compte, région et configuration consignés sans secrets |
| `screen` | Écran réellement ouvert |
| `category`, `subcategory` | Catégorie réelle et sous-catégorie, ou `null` pour la seconde |
| `family` | Famille normalisée recommandée, liste ci-dessous |
| `featureId` | Identité stable d’un élément dans son application/version/environnement |
| `featureName` | Libellé exact affiché, troncature conservée |
| `action`, `control` | Geste effectué et commande ciblée ; contrôle `null` si non identifié |
| `value` | Paramètres visibles : texte, nombre, objet ou `null` |
| `initialState`, `finalState`, `result` | Description factuelle de l’avant, de l’après et de la réaction |
| `screenshots` | `{ "before": null, "after": "screenshots/…png", "variants": [] }` |
| `video` | Enregistrement relatif au dossier de recherche ou `null` |
| `durationMs` | Nombre réellement mesuré ou `null` |
| `measurementMethod` | Méthode facultative : timestamps vidéo, horloge monotone, etc. |
| `availability` | `unknown`, `free`, `paid`, `login-required`, `region-unavailable`, `offline`, `unavailable` |
| `error` | Motif de l’échec/blocage, sinon `null` |
| `verification` | `identified`, `opened`, `tested`, `export-verified`, `blocked`, `failed` |
| `exportProof` | Fichier de vérification de sortie, obligatoire pour `export-verified` |
| `evidenceFiles` | Fichiers de métadonnées facultatifs, notamment pour attester un accès indisponible sans inventer une capture d’application |
| `catalog` | Facultatif : `{ "id": "…", "dynamic": true, "exhausted": false }` |

Familles : `project`, `timeline`, `transform`, `transitions`, `video-effects`, `filters`, `text`, `fonts`, `text-animations`, `stickers`, `audio`, `templates`, `export`, `camera`, `beauty`, `ar`, `publication`.

Tous les chemins de preuve sont relatifs à `docs/research/capcut-tiktok/`. Le validateur refuse les chemins extérieurs, les URL et les fichiers absents. Les alias `captureBefore`, `captureAfter`, `screenshot` et `capture` sont acceptés à l’import, sans changer le statut de vérification. Des paramètres supplémentaires, comme les plages, l’ordre dans le catalogue, les contraintes ou la méthode de mesure, peuvent être ajoutés à l’objet et seront conservés.

## Ce que signifient les compteurs

- Identifié : une identité apparaît dans le journal avec une preuve ; le nom seul ne démontre pas un essai.
- Inspecté : au moins un événement `opened`, `tested` ou `export-verified`.
- Testé : événement explicitement `tested` ou `export-verified`, avec captures avant/après ou vidéo.
- Documenté : identité présente dans le catalogue généré et traçable à une preuve.
- Non accessible : élément non inspecté avec un blocage consigné ou une indisponibilité observée. Un badge payant visible n’est pas automatiquement un blocage.
- Export vérifié : événement `export-verified` avec preuve de sortie supplémentaire.
- Pourcentage : nombre testé divisé par nombre identifié dans le périmètre ; il ne mesure jamais tout le catalogue mondial.

Une catégorie n’est complète dans son périmètre observé que si tous ses catalogues déclarés sont non dynamiques et explicitement épuisés, tous les éléments accessibles sont testés et aucun échec n’est recensé. Sans attestation de fin, même 100 % des éléments identifiés ne clôt pas la catégorie. Les erreurs de chargement réseau doivent être consignées séparément d’un temps de rendu ou d’animation.

## Fichiers générés

`capcut-catalog.md`, `tiktok-camera-catalog.md`, `transitions.md`, `video-effects.md`, `audio-effects.md`, `stickers.md`, `text-animations.md`, `beauty-filters.md`, `feature-coverage.md`, `action-journal.md` et `metadata/catalog-summary.json`.

L’empreinte SHA-256 du journal figure dans chaque document et dans le résumé JSON. Elle permet de savoir si les documents correspondent au même état du journal. Les répétitions d’une action enrichissent l’historique d’une même identité, sans gonfler le nombre de fonctionnalités. La clé comprend application, version, environnement, catégorie, sous-catégorie et ID. Deux versions, catégories ou environnements ne sont pas fusionnés.
