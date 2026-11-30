# Correspondance et architecture TALA Studio

Les preuves sur médias réels du **12 novembre** sont reliées dans [la session CapCut](real-media-session-20261112.md) et [la session caméra TikTok](tiktok-camera-session-20261112.md). Elles précisent notamment la coexistence des animations Intro/Sortie/Boucle, les panneaux qui se replient après un réglage et les catalogues dont les onglets suivent un carrousel continu. Ces observations alimentent les futurs contrats de projet et d’interface ; elles ne marquent pas ces fonctions comme implémentées dans TALA. Les ressources propriétaires des références restent exclues de l’intégration.

Ce document décrit le code présent dans le dépôt au début de l’opération d’exploration intensive. Il ne certifie pas une équivalence avec CapCut ou TikTok. Les comportements de référence doivent être reliés aux identifiants et preuves du nouveau journal d’observation avant de devenir des spécifications validées.

Les fichiers [inventaire.md](inventaire.md), [catalogues.md](catalogues.md) et [journal-actions.md](journal-actions.md) constituent un relevé hérité, partiel. Leurs pourcentages approximatifs ne sont pas repris comme mesure de couverture de cette opération. Une entrée visible, une interaction exécutée et un export vérifié sont trois niveaux de preuve distincts.

## Matrice de correspondance

« Code présent » signifie que les composants et le traitement correspondant existent. Cela ne signifie pas que la dernière version a été exécutée sur appareil ni que l’export correspond à chaque paramètre de l’aperçu.

| Fonction de référence à observer | Preuve de référence à rattacher | Équivalent TALA présent | Architecture nécessaire pour dépasser l’existant | Priorité | État TALA constaté dans le code |
| --- | --- | --- | --- | --- | --- |
| Nouveau projet, import, albums, sélection multiple | Relevé hérité C1–C3 ; nouveaux IDs attendus | Photo Picker Android 13+, fallback Documents Picker, copies privées, jusqu’à 10 clips et 512 Mio côté client | Assets indépendants et reprise de permission limitée ; galerie intégrée uniquement si un besoin vérifié la justifie | P0 | Import vidéo codé ; images et audio autonomes absents du projet |
| Timeline, sélection, règle et scrubbing | Relevé hérité C4 ; gestes précis à mesurer | `StudioTimeline`, temps global, conversion vers position source, zoom d’affichage | Identifiants stables, horloge commune et commandes de projet ; mesure du seek et de la réponse tactile | P0 | Code présent ; comparaison gestuelle avec la référence non établie |
| Trim et vitesse constante | Relevé hérité C7–C8 ; plages et gestes à confirmer | Bornes source, vitesse 0,5/1/1,5/2, durée résultante | Préserver la distinction temps source / temps projet ; tester les combinaisons vitesse, découpe et transition | P0 | Client et FFmpeg présents ; pas de courbes de vitesse |
| Déplacement, réorganisation et suppression | Nouveaux IDs attendus | Maintien puis déplacement, actions accessibles, suppression avec confirmation dans la source actuelle | Commandes atomiques avec identité de clip ; historique de projet couvrant l’ordre et les suppressions | P0 | Manipulation directe codée ; historique actuel centré sur le clip actif |
| Split, duplication, gel et reverse | Entrées héritées C7–C8 ; toutes les interactions à confirmer | Pas de commandes dédiées dans le studio actuel | Deux instances de clip peuvent référencer un même asset pour split/duplication ; gel et reverse exigent un traitement et une représentation explicites | P1 | À développer ; aucun bouton fictif à annoncer |
| Jonctions et transitions | Relevé hérité C9–C11 ; chaque élément à identifier et tester | Huit choix dans le catalogue TALA actuel, sélecteur et traitement serveur | Transition par jonction, durée variable et validation du chevauchement ; migration de recette nécessaire | P0 | Choix global à toutes les jonctions ; aperçu de travail sans composition réelle du fondu |
| Transformation, ratio et crop | Relevé hérité C21/C27 incomplet | Original contient ; 9:16, 1:1 et 16:9 recadrent ; zoom 1–3, positions normalisées, guides et déplacement | Transformations par clip, rotation, flip et keyframes ; convention commune preview/export | P1 | Cadrage global présent ; rotation/flip/animation de transform non représentés |
| Arrière-plan, masque, opacité, blend et tracking | Nouveaux IDs attendus | Aucun modèle de masque, blending ou tracking | Compositeur de calques, alpha, masques paramétriques et pistes de transformation ; évaluation native/GPU mesurée | P2 | À développer |
| Texte, police, styles et transformations | Relevé hérité C14 ; polices et paramètres à cataloguer | Texte statique, couleur, taille, fond, déplacement normalisé, ordre de décor | Calque texte temporel avec fonte autorisée et versionnée, métriques identiques sur client et serveur | P1 | Décor PNG global au montage ; pas de choix de police ni rotation dans le modèle |
| Animations de texte et modèles typographiques | Nouveaux IDs attendus | Aucune animation de texte exportable | Keyframes déterministes, interpolation, timing d’entrée/sortie/boucle, rendu client/serveur cohérent | P1 | À développer après observation des comportements |
| Sous-titres manuels / automatiques | Relevé hérité C18 partiel | Huit textes minutés au temps global, générés en ASS à l’export | Sous-titres éditables par segments ; reconnaissance vocale comme tâche distincte, avec langue et correction manuelle | P1 | Manuel présent, présentation globale imposée ; reconnaissance vocale absente |
| Stickers et overlays | Relevé hérité C23 non atteint | Huit textes/stickers au total ; emoji rendus dans le décor global | Assets originaux/licenciés, calques avec intervalle, transform et alpha ; animation réellement rendue à l’export | P1 | Stickers textuels statiques présents ; catalogue animé absent |
| Dessin | Nouveaux IDs attendus | Traits normalisés, couleur, épaisseur, annulation/rétablissement de traits | Calque de dessin autonome et intervalle ; conserver la primitive vectorielle plutôt que dépendre du seul PNG | P1 | Jusqu’à 40 traits, 300 points par trait ; décor global |
| Filtres et correction | C22/C25 hérités non vérifiés | Original/chaud/frais/vignette ; contraste 0,75–1,5, saturation 0–2, intensité 0–1 | Effets identifiés et versionnés, paramètres par clip ; pipeline de couleur explicitant HDR/SDR et espace de travail | P1 | Corrections Android en aperçu, traitement FFmpeg ; pas de HSL, courbes ou LUT |
| Effets vidéo et effets corporels | Relevé hérité C12–C13 ; catalogues partiels | Aucun moteur d’effets temporels général | Effets originaux paramétriques, graphe temporel et compositeur ; coût GPU/mémoire avant enrichissement du catalogue | P2 | À développer ; les quatre apparences actuelles ne constituent pas un moteur d’effets |
| Audio source et mute | Relevé hérité C7/C15 | Son par clip conservé ou retiré ; silence synthétique si nécessaire | Gain par clip et règles de mixage ; distinguer retiming et correction de hauteur | P0 | Client/serveur présents ; `atempo` au traitement et `acrossfade` lors des transitions à chevauchement |
| Musique, sons, voix off et multipiste | Relevé hérité C15–C17 partiel | Pas de piste audio indépendante | Assets audio séparés, waveform réduite, gain, trim, fades, mixage et durée du projet | P1 | À développer ; aucune banque musicale à copier |
| TTS, effets de voix et réduction de bruit | Relevé hérité C26 non atteint | Aucun contrat correspondant | Tâches asynchrones avec provenance/licence, paramètres et preview audio ; analyse des coûts et capacités après recherche | P2 | À développer |
| Caméra, durées, minuteur, objectif et torche | Relevé hérité TikTok T3–T4 ; états à rejouer | Vision Camera, prises 15/60/180 s, minuteur 0/3/10 s, son, caméra avant/arrière et torche conditionnée au matériel | Conserver la capture native et la gestion de l’interruption ; vérifier le cycle caméra/micro et la durée de chaque prise | P1 | Code présent ; disponibilité matérielle et capture à revalider sur le terminal courant |
| Prises multiples | Nouveaux IDs TikTok attendus | Jusqu’à 10 prises, compteur, durée cumulée, annulation de la dernière et passage au montage | Assets persistants et transfert de propriété caméra → projet ; limite par prise et par projet explicites | P1 | Code présent ; pas de capture en pause/reprise dans un même fichier |
| Beauty et AR | Relevé hérité TikTok T5 superficiel | Aucun moteur de retouche faciale ou AR | Traitement natif/GPU et modèles légalement utilisables, consentement, cycle de vie des données, mesure sur matériel réel | P2 | Absent ; les effets couleur caméra ne sont pas des filtres de beauté |
| Templates | Relevé hérité TikTok T6–T8 et catalogue partiel | Deux préréglages de cadrage/couleur | Modèle de projet avec emplacements remplaçables, paramètres autorisés et ressources originales ; compilation vers le même moteur | P2 | Pas de système de templates vidéo |
| Export, aperçu final et publication | Relevé hérité CapCut C19–C20 ; publication TikTok non vérifiée | Upload reprenable, traitement serveur, aperçu encodé avant publication, couverture et visibilité | Profils d’export explicites et capacités annoncées par le serveur ; conserver les droits et l’ID d’envoi | P0 | Chaîne présente ; résolution/fps/bitrate/HDR ne sont pas des réglages proposés dans le studio |

## Contrat actuel à préserver

- Le montage est une seule séquence ordonnée de clips vidéo. Les bornes sont en secondes source ; le temps du montage inclut la vitesse et les chevauchements.
- La transition est globale. Le catalogue lu dans `editing.ts` et `api/src/videos/transitions.ts` contient `cut`, `fade`, `dissolve`, `slide`, `wipe`, `circle`, `zoom`, `pixel`. `cut` et `fade` ne retirent pas de temps ; les six autres retirent **0,25 s par jonction**. Le fondu au noir dure au plus 0,2 s de chaque côté concerné. Un clip participant à un chevauchement doit durer au moins 0,5 s en sortie.
- `timeline-graph.ts` utilise respectivement `dissolve`, `slideleft`, `wipeleft`, `circleopen`, `zoomin`, `pixelize` pour FFmpeg. Cette correspondance de code ne démontre pas une équivalence visuelle avec un élément CapCut portant un nom voisin.
- Les textes/stickers/dessins et les apparences du décor sont aplatis en un PNG global. Les textes minutés sont un second mécanisme, limité à huit intervalles et à une présentation ASS globale. Ces deux voies ne constituent pas un véritable montage multipiste.
- Cadrage et correction sont globaux dans un montage multiclips. Chaque vidéo conserve sa coupe, sa vitesse et son retrait du son.
- Le lecteur de travail avance d’un clip au suivant avec un seul décodeur. Il saute la portion entrante déjà comptée dans un chevauchement, mais ne compose pas les deux images de la transition. Le fichier retourné par l’aperçu encodé est la preuve du véritable rendu serveur.
- La recette est fixée à la création du brouillon serveur. L’aperçu encodé et la publication réutilisent son ID. Toute évolution de recette après préparation doit gérer explicitement une nouvelle révision plutôt que publier silencieusement une ancienne version.

## Architecture progressive proposée

### 1. Modèle de projet indépendant du rendu

Introduire un format versionné, sans changer immédiatement le transport existant : `Project { version, assets, tracks, transitions, canvas, exportProfile }`. Un asset porte un identifiant, sa durée, ses dimensions, son orientation, sa provenance/licence et un emplacement privé. Plusieurs instances peuvent le référencer sans recopier le média. Un clip porte son `assetId`, ses bornes source, sa position projet et sa vitesse. Les calques texte, image et dessin possèdent chacun un intervalle, une transformation et un ordre de composition.

Les temps du projet doivent avoir une unité entière documentée, avec conversions explicites vers secondes et timestamps des médias. Les images/samples ne doivent pas être assimilés à une horloge universelle à 30 fps. Les règles de ripple, de snap, de recouvrement et de durée totale sont des fonctions pures testables. Un adaptateur conserve la recette actuelle pour les projets qui n’utilisent que les capacités V1.

### 2. Commandes et historique du projet

Séparer `select`/`seek`/`zoom` (état d’interface) de `trim`/`split`/`move`/`delete`/`addLayer` (commandes persistantes). Une transaction représente un geste ; son annulation restaure assets référencés, ordre, intervalles et sélection pertinente. L’historique actuel peut rester pour les réglages locaux pendant cette migration, mais ne doit pas être présenté comme annulation complète d’un projet multipiste.

### 3. Un graphe de rendu commun, deux exécuteurs

Compiler le projet vers un plan déterministe : sources actives, positions, transformations, mélange, textes, effets et mixage audio à l’instant demandé. Réutiliser `MediaProcess`, FFprobe, les contrôles de fichiers, la file de tâches et les filtres FFmpeg existants dans l’exécuteur serveur. Le client conserve le lecteur simple pour les projets compatibles ; un compositeur natif ou un aperçu proxy encodé prend en charge les projets complexes.

L’ajout de décodeurs doit être motivé par une composition réellement visible et limité à une fenêtre bornée. Les vignettes et waveforms sont des dérivés réduits mis en cache, pas des lecteurs cachés. La fidélité est vérifiée sur les mêmes assets et timestamps avant d’annoncer un effet comme opérationnel.

### 4. Évolution du contrat seulement lorsque nécessaire

Une transition par jonction, des assets audio/images et des couches animées ne peuvent pas être encodés honnêtement dans les champs V1 actuels. Le schéma strict devra alors accepter une version explicite ou un nouveau contrat de rendu. Le découpage actuel d’un flux concaténé en blocs `bytes` vidéo ne suffit pas pour des assets hétérogènes. Réutiliser le mécanisme de transfert reprenable, en ajoutant des identités et validations d’assets, plutôt que lui attribuer silencieusement une nouvelle signification.

Les brouillons locaux, la propriété des contenus, le contrôle des droits, les états de traitement et la publication privée par défaut restent des invariants. L’éditeur peut évoluer indépendamment de la publication et du fil social.

## Dépendances et ressources

Les métadonnées `package.json` des versions installées déclarent MIT pour React Native 0.88.1, react-native-video 6.19.3, Vision Camera 5.2.4, SVG 15.16.1, BlobUtil 0.25.1, ViewShot 6.2.1 et Documents Picker 12.0.3. Ce relevé local ne remplace pas l’inventaire des notices et dépendances transitives nécessaire à une distribution.

Aucune nouvelle bibliothèque lourde n’est retenue ici. Fonts, musique, voix, stickers, LUT et modèles AR requièrent une provenance et une licence propres. Les ressources observées dans CapCut ou TikTok ne deviennent pas des assets TALA. Le choix d’un moteur GPU ou d’un fournisseur de reconnaissance vocale reste conditionné à un prototype mesuré et aux droits d’usage.

## Tests nécessaires pour chaque lot

Chaque lot lie ses IDs de référence, ses commandes de projet, ses données, ses contrôles, ses captures TALA et un export témoin. Le corpus comporte vidéo avec/sans audio, 9:16/16:9/1:1, image fixe et mix de clips. Les cas comprennent annuler/refaire, interruption, suppression de source, permission limitée et reprise.

Pour le rendu : comparer les mêmes timestamps de preview et d’export, contrôler dimensions/cadrage/couleur, moments d’apparition et audio. Mesurer la durée avec FFprobe en distinguant durée du montage, piste vidéo et conteneur. Une tolérance initiale de validation doit être calculée selon la cadence et l’encodage réel ; à 30 fps et AAC 48 kHz, une image plus une trame AAC représente environ 54,7 ms, ce qui est un budget à justifier, pas une dispense de vérifier un décalage cumulatif.

Pour la performance : build identifiée, même appareil/médias, CPU JS/UI, FrameTimeline, PSS et événements de seek/chargement. Les relevés `gfxinfo` seuls ne démontrent pas la fluidité du décodeur. Une opération mesurée via automatisation doit annoncer si elle inclut le coût ADB, du réseau ou d’une capture d’écran.

## Sources de code examinées

`mobile/src/video/`: `studio-project.ts`, `editing.ts`, `StudioTimeline.tsx`, `ClipComposer.tsx`, `CreateVideoWizard.tsx`, `studio-draft.ts`, `useStudioHistory.ts`, `artwork.ts`, `CaptureScreen.tsx` ; module Android `StudioMediaModule.kt`.

`api/src/videos/`: `video.schema.ts`, `transitions.ts`, `timeline-graph.ts`, `framing.ts`, `timed-text.ts`, `media-process.service.ts`. Le contenu du disque est la base de cet inventaire ; le binaire installé, sa version et les services effectivement lancés doivent être relevés séparément.

## Vérification ciblée du contrat actuel

Une nouvelle passe sans appareil ni base a validé le typage mobile, **44 tests mobiles et 9 tests API unitaires**. Les huit identifiants mobile/API, leur acceptation par le schéma, les durées avec découpe/vitesse et les offsets des jonctions ont été comparés directement depuis les sources courantes. Les huit graphes ont également été rendus en mémoire par FFmpeg 9.0.2 avec des médias synthétiques.

Les commandes, empreintes et résultats structurés sont dans [metadata/tala-transition-graph-check.json](metadata/tala-transition-graph-check.json), avec leur interprétation dans [implementation-progress.md](implementation-progress.md). Cette preuve concerne le contrat et le graphe FFmpeg : elle ne certifie ni une équivalence CapCut/TikTok, ni le pipeline API complet, ni la fidélité de l’aperçu Android.
