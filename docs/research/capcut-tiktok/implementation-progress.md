# Avancement de l’intégration TALA Studio

Actualisation du **12 novembre 2026** : l’étude sur appareil se poursuit avec les vidéos réelles autorisées et les PNG natifs non retouchés. [Parcours et export CapCut](real-media-session-20261112.md), [caméra TikTok](tiktok-camera-session-20261112.md), [47 libellés de filtres identifiés](camera-filters.md). Ce sont des preuves des applications de référence, sans nouvelle intégration de leurs ressources ou effets dans TALA. Les compteurs distinguent navigation, repérage de libellés, réglage essayé et export vérifié ; ils ne sont pas un compteur de clics.

État documentaire de l’opération d’exploration intensive. Les modifications du studio commencées avant cette demande sont conservées. Aucun changement de code mobile ou backend n’a été réalisé par le travail d’architecture de ce document.

## Comment lire l’état

| Niveau | Ce qu’il prouve |
| --- | --- |
| Code examiné | Modèle, contrôle ou traitement retrouvé dans les sources actuelles |
| Test automatisé exécuté | Résultat d’une exécution identifiée ; ne prouve pas l’utilisation réelle sur téléphone |
| Interaction observée | Action exécutée dans la bonne application, avec preuve associée |
| Export vérifié | Fichier réel contrôlé, avec recette, métadonnées et comparaison correspondante |
| Lot livré | Référence documentée, implémentation, tests, captures TALA et export vérifiés pour le périmètre annoncé |

Aucun lot n’est déclaré équivalent à CapCut/TikTok à partir de son seul nom, de sa présence dans un menu ou d’un rapport hérité.

## Éléments conservés et état de preuve

| Lot demandé | Existant examiné | Travail restant avant validation du lot |
| --- | --- | --- |
| 1. Timeline et clips | Timeline directe, modèle de temps global, clips ordonnés, trim, vitesses constantes, vignettes natives, sélection, réorganisation, suppression et historique local | Relier les gestes à la nouvelle exploration ; rejouer tous les gestes sur le binaire courant ; étendre l’historique au projet ; spécifier split/duplication et les pistes indépendantes |
| 2. Texte, polices et animations | Texte statique personnalisable et déplacé, décor global, texte minuté ASS | Cataloguer réellement polices/animations ; choisir des fontes autorisées ; modèle de calque temporel et rendu fidèle ; aucun moteur d’animation de texte présent |
| 3. Transitions | Huit identifiants présents à la fois côté mobile et dans le schéma/export serveur ; chevauchement global fixe de 0,25 s sauf cut/fade | Vérifier le binaire et le backend courants, tester chaque choix avec export ; duration variable et transition indépendante par jonction absentes ; ne pas confondre aperçu de travail et composition finale |
| 4. Effets vidéo | Quatre apparences de décor et corrections couleur | Inventaire des familles et paramètres ; moteur d’effets temporels original ; preuves client/serveur et coûts GPU |
| 5. Audio | Audio source, mute, vitesse constante, silence et fondu audio serveur associé aux chevauchements | Pistes audio, voix off, volumes, fades indépendants, waveform, ressources licenciées et tests de synchronisation |
| 6. Stickers et overlays | Emoji/textes et dessin statiques rendus dans un PNG global | Intervalles propres, assets originaux, transformation et animation ; ne pas présenter le PNG global comme multipiste |
| 7. Filtres et corrections | Contraste, saturation, intensité, ratios, zoom et positions | Références et plages exactes, tests des sliders, rendu colorimétrique comparable et limites HDR documentées |
| 8. Caméra et beauté | Capture native, avant/arrière, minuteur, son, durées, torche matérielle et prises multiples | Vérifier permissions et disponibilité matérielle ; consentement/médias autorisés pour les essais beauté ; aucun moteur facial ou AR présent |
| 9. Templates | Préréglages simples de cadrage/couleur | Modèle original de template, emplacements et assets autorisés ; rendu par le même moteur que le montage manuel |
| 10. Export et publication | Upload par blocs, reprise, aperçu encodé, couverture, visibilité, suivi serveur et publication | Rejouer pause/reprise, fermeture, erreurs et droits ; contrôler l’export courant ; distinguer environnement local et diffusion de production |

La matrice détaillée et les adaptations de modèle sont dans [tala-implementation-matrix.md](tala-implementation-matrix.md).

## Résultats hérités et exécutions précédentes

- L’agent principal a exécuté **44 tests mobiles, 11 suites, tous passants**, avant les dernières évolutions retrouvées sur disque et avant cette nouvelle campagne de référence. Ce nombre n’est pas présenté comme résultat d’un test de l’état courant. Les suites de création et de temps global couvrent notamment le total 12 + 8 = 20 s, le chevauchement 0,25 s, les conversions temps source/projet et la réutilisation d’un envoi préparé.
- Un essai du paquet Android isolé `com.talamobile.creationqa` a effectivement retrouvé un brouillon après remplacement/redémarrage du paquet. Les captures de travail initiales sont sous `.local/studio/` ; elles n’ont pas toutes été examinées ni exportées dans ce document.
- La dernière tentative d’automatisation héritée de cette passe n’a pas pu obtenir l’état idle de l’interface après reprise du montage. L’élément timeline n’a donc pas pu être localisé dans ce dump. Cela empêche de déclarer le seek suivant validé ; ce résultat ne permet pas, à lui seul, de conclure à une panne du lecteur.
- [studio-mobile-refonte.md](../../qa/studio-mobile-refonte.md) contient un rapport plus avancé et des références à d’autres captures/exports. Il s’agit d’un **rapport hérité présent sur disque**, non d’actions exécutées par ce travail d’architecture. Ses preuves doivent être réconciliées avec les fichiers, versions et journaux correspondants avant de servir à la validation de cette opération.
- Le dossier de référence contient aussi un relevé hérité CapCut 19.7.0 / TikTok 47.1.4, avec des catalogues explicitement incomplets. Les versions, accès et éléments disponibles doivent être relevés à nouveau par l’exploration courante. Aucun pourcentage hérité n’est assimilé à la couverture demandée.

## Écarts documentaires à résoudre

Le contexte initial décrit trois transitions ; les sources examinées en contiennent huit. Le contrat codé actuel est retenu dans la matrice, sans supposer que le service démarré et l’APK installé ont déjà ce même catalogue. Leur empreinte et leur version doivent être conservées avec les essais.

Le rapport hérité décrit à un endroit l’audio comme coupé aux bornes pendant le fondu. Le code actuel de `timeline-graph.ts` construit `acrossfade=d=0.25` lorsque le chevauchement est actif. L’écoute et la mesure de la jonction restent à exécuter pour établir le comportement effectif ; la phrase du rapport ne remplace pas le contrôle du fichier.

## Portes de validation

| Porte | Condition de passage | État de cette opération |
| --- | --- | --- |
| G0 — Environnement | Appareil, applications, versions, langue, accès, permissions, médias et builds relevés | À compléter par le relevé courant de l’agent principal |
| G1 — Référence | Catégorie ouverte, variantes parcourues, paramètres/validation/annulation testés et preuves indexées | Exploration en cours ; aucune couverture exhaustive déclarée ici |
| G2 — Contrat TALA | Correspondance explicite, données, gestes, limites, licences et coût technique | Architecture initiale rédigée ; IDs de référence à rattacher |
| G3 — Implémentation | Capacités présentes côté UI, preview et export ; pas d’option fictive | Socle existant conservé ; extensions avancées non réalisées ici |
| G4 — Tests | Tests fonctionnels ciblés et parcours réels sur le binaire courant | Nouvelle exécution : 44 tests mobiles et 9 tests API unitaires passent ; parcours sur appareil toujours à distinguer |
| G5 — Fidélité | Même média/timestamp, recette et fichier exporté contrôlés, durée/ratio/audio cohérents | À établir par lot ; aperçu de travail seul insuffisant |
| G6 — Performance | Build de production/profilage, mesures du seek, rendu, threads et mémoire avec limites | Aucune nouvelle mesure produite par ce travail documentaire |
| G7 — Livraison | Captures TALA, comparaison argumentée, régressions et limites consignées | Non atteinte pour les lots avancés de cette mission |

## Suite de l’implémentation, conditionnée aux observations

1. Fiabiliser le socle de temps et les commandes de projet à partir des gestes effectivement observés. Conserver le chemin d’export V1 et ses tests.
2. Transformer les observations suffisantes en lots indépendants : d’abord texte/calques et jonctions, puis audio et effets. Le catalogue complet n’est pas requis pour commencer un lot dont les états et paramètres sont prouvés.
3. Introduire le projet versionné et son compilateur avant d’annoncer multipiste, transitions locales ou animations. Les nouveaux contrôles ne doivent pas précéder leur rendu réellement exportable.
4. Faire passer chaque lot par G4–G6 avec médias originaux et autorisés. Les ressources de CapCut/TikTok servent à l’étude comportementale ; leurs assets et moteurs ne sont pas copiés.

Cette liste est un ordre de réalisation technique. Elle ne marque aucune fonctionnalité avancée comme terminée et ne remplace pas les observations, tests et preuves attendus.

## Revalidation des sources et des huit transitions

Résultats enregistrés le **11 novembre 2026 à 17:07 UTC+1** dans [metadata/tala-transition-graph-check.json](metadata/tala-transition-graph-check.json). Le fichier conserve les commandes, les paramètres de génération, les limites et les SHA-256 des cinq sources de contrat examinées. Leurs empreintes ont été contrôlées à nouveau après les essais et n’avaient pas changé.

Cette passe n’a utilisé ni appareil, ni requête API, ni base de données. Elle n’a démarré ou arrêté aucun service. Les médias ont transité uniquement dans des buffers et des pipes stdin/stdout ; aucun fichier vidéo de test n’a été écrit.

| Contrôle exécuté | Résultat | Portée exacte |
| --- | --- | --- |
| TypeScript mobile `tsc --noEmit` | Réussi, code de sortie 0 | Typage du mobile courant |
| Jest mobile `--runInBand --silent` | **44 tests, 11 suites, tous passants**, 36,476 s rapportées par Jest | Tests existants, avec services et médias simulés selon les suites ; pas de preuve Android |
| Jest API, `timeline-graph.spec.ts` et `app.controller.spec.ts` | **9 tests, 2 suites, tous passants**, 14,424 s rapportées par Jest | Huit cas de transition et un cas d’identification du service ; aucune connexion à PostgreSQL |
| Catalogue et schéma mobile/API | Huit noms identiques, huit acceptés par `createVideo`, nom inventé refusé | Sources TypeScript chargées en mémoire, sans utiliser un ancien `dist/` |
| Temps source/projet et offsets du graphe | Tous les contrôles croisés passent | Trois clips avec découpe et vitesses 2/0,5/1,5 ; aller-retour des temps échantillonné par pas de 0,031 s |
| Exécution des huit graphes FFmpeg | Huit rendus H.264 160 × 284 + AAC 48 kHz terminés sans erreur | Smoke test direct du graphe actuel ; aucune comparaison visuelle ni exécution du worker complet |

### Instantané du contrat temporel

Pour les clips source `[2,10] à 2×`, `[1,5] à 0,5×`, `[0,3] à 1,5×`, les durées de sortie sont 4, 8 et 2 s.

| Transition | Chevauchement par jonction | Durée totale | Débuts des clips et offsets des jonctions |
| --- | --- | --- | --- |
| `cut`, `fade` | 0 s | 14 s | 0 / 4 / 12 s ; aucun `xfade` |
| `dissolve`, `slide`, `wipe`, `circle`, `zoom`, `pixel` | 0,25 s | 13,5 s | 0 / 3,75 / 11,5 s ; offsets `xfade` 3,75 et 11,5 s |

Les tests API persistants vérifient déjà les six noms de filtres `xfade`, l’audio `acrossfade`, la concaténation cut et le fondu au noir. Les tests mobiles persistants de temps global ciblent surtout cut/fade/dissolve. Le contrôle croisé des huit transitions réalisé ici complète la preuve de cette passe ; il n’ajoute aucun test au code du projet.

### Rendus synthétiques réellement exécutés

Outil : **FFmpeg 9.0.2-essentials_build-www.gyan.dev**. Entrées originales générées par `lavfi` : mire `testsrc2` et barres `smptebars`, chacune 160 × 284 à 30 fps, sons sinusoïdaux 440/660 Hz à 48 kHz ; deux séquences de 2 s, seconde configurée sans son. Le même `timelineGraph` produit les filtres vidéo/audio. FFprobe lit le MP4 fragmenté produit en mémoire.

| Transitions rendues | Durée théorique | Durée conteneur observée | Écart |
| --- | --- | --- | --- |
| Cut et fade, chacune exécutée | 4 s | 4,021354 s | 21,354 ms |
| Les six transitions à chevauchement, chacune exécutée | 3,75 s | 3,788021 s | 38,021 ms |

La borne du smoke test est **1/30 + 1024/48000 ≈ 54,7 ms**, soit une image vidéo et une trame AAC. Les huit sorties passent cette borne. Il s’agit de métadonnées de durée, pas d’une mesure de latence tactile à la milliseconde.

Le mux fragmenté nécessaire à la sortie stdout et le preset `ultrafast` diffèrent du MP4 `+faststart`, preset `medium`/CRF14, produit par le worker. Dans ce conteneur fragmenté, `r_frame_rate` vaut 30/1 mais `avg_frame_rate` ne vaut pas exactement 30/1 ; aucune conclusion sur la cadence effective du fichier de production n’en est tirée. Le contrôle SSIM, le silence réel du second clip, la courbe du fondu audio, le pipeline API, les droits de lecture, Mux et la fidélité à l’aperçu Android n’ont pas été testés dans cette passe.

Aucun défaut de calcul ou nom de filtre invalide n’a été démontré par ces contrôles. Cela ne clôt pas les validations tactiles, visuelles et de publication. Les tests d’intégration `scripts/test-api.mjs` n’ont pas été exécutés : ils créent une base de test et les scénarios écrivent en base, hors du périmètre de cette sous-tâche sans modification de base ni de service.
