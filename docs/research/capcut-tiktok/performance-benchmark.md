# Mesures de performance — références et TALA

Coupure de lecture : 11 novembre 2026, événements **CAPCUT-0014 à CAPCUT-0039** de la passe actuelle. CapCut est identifié comme version **19.7.0** dans l’index. Cette plage utilise un projet de médias synthétiques. Aucun écran privé, aucune notification de compte et aucune galerie personnelle ne sont reproduits ici.

## Résultat disponible à cette étape

**Aucune mesure de performance UX CapCut ou TikTok n’est établie par cette plage du journal.** Les champs `durationMs` et `video` y sont tous `null` dans l’index examiné. Un enregistrement de Position a été fourni séparément et est analysé ci-dessous ; sa présence ne constitue pas un chronométrage de latence UI. Les timestamps identifient la journalisation des événements ; ils ne mesurent pas l’instant du toucher, la présentation d’une frame ou l’achèvement d’un traitement.

Les délais entre deux événements incluent l’automatisation, les captures, l’extraction de l’arbre UI, l’analyse et les décisions de l’opérateur. Les soustraire ne donnerait pas une latence d’application. De même, la durée d’injection d’un swipe ne mesure pas la durée de réponse du panneau.

## Observations qualitatives autorisées par les preuves

| Parcours | Observation réelle | Preuve | Ce qui ne peut pas être chiffré |
| --- | --- | --- | --- |
| Import d’un projet | Bandeau **Chargement…** présent dans l’état après ajout ; vignettes de timeline visibles lors de l’observation suivante | [CAPCUT-0014 après](screenshots/CAPCUT-0014-AFTER.jpg) · [CAPCUT-0015 après](screenshots/CAPCUT-0015-AFTER.jpg) | Durée d’import, analyse média, temps jusqu’à première frame et part réseau |
| Sélection de clip | Un état sélectionné et une toolbar contextuelle sont visibles après l’appui Éditer | [CAPCUT-0016 après](screenshots/CAPCUT-0016-AFTER.jpg) | Temps toucher → rendu, budget frame et activité JS/UI |
| Défilement de toolbar | Plusieurs groupes de commandes sont révélés ; les deux dernières pages montrent le même groupe final | [CAPCUT-0017](screenshots/CAPCUT-0017-AFTER.jpg) à [CAPCUT-0023](screenshots/CAPCUT-0023-AFTER.jpg) | Fluidité pendant le geste, frames perdues et temps de chargement de chaque outil |
| Masques | Les captures montrent les réactions de forme, un Axe X modifié puis la remise à zéro avec annulation/confirmation | [CAPCUT-0025](screenshots/CAPCUT-0025-AFTER.jpg) à [CAPCUT-0039](screenshots/CAPCUT-0039-AFTER.jpg) | Coût GPU, FPS pendant lecture, latence de slider, mémoire et fidélité temporelle à l’export |

La durée **00:16** affichée par le projet décrit son contenu temporel. Ce n’est ni le temps de traitement, ni une mesure de chargement, ni une durée d’export chronométrée. Les paramètres réseau affichés dans la barre système ne constituent pas un benchmark du chargement d’un catalogue.

## Enregistrement de Position : métadonnées vérifiées

Fichier : [CAPCUT-MASK-POSITION-001.mp4](screen-recordings/CAPCUT-MASK-POSITION-001.mp4). Analyse FFprobe 9.0.2, flux vidéo v:0 et timestamps des frames décodées ; aucune action sur le téléphone par cette analyse.

| Propriété | Résultat du fichier |
| --- | --- |
| Taille | 665 615 octets |
| Durée conteneur / flux vidéo | **25,319333 s** ; distincte de la limite nominale de 25 s demandée au recorder |
| Codec et dimensions encodées | H.264, **720 × 1600** |
| Nombre de frames avec PTS | **91** |
| Premier / dernier PTS de frame | 0 / **23,303811 s** |
| Champ `avg_frame_rate` | `136500/37979`, environ **3,594** frames encodées par seconde en moyenne |
| Champ `r_frame_rate` | `59/1` ; ne pas l’interpréter comme 59 FPS de l’interface |
| Base de temps du flux | `1/90000` ; unité de représentation du conteneur, pas précision du toucher |
| Intervalles entre PTS consécutifs | Minimum **11,545 ms**, médiane **18,450 ms**, maximum **4 026,167 ms** ; aucun intervalle négatif ou nul dans cette extraction |
| Empreinte SHA-256 | `f0594285a960892a77c4d8863f26dab817321b1f8ea1e0db9d443f9e3184340b` |

La capture est à cadence variable, avec de longues périodes entre frames encodées. Ces écarts ne sont **pas** des preuves de frames UI perdues ou d’un décodeur saccadé : une interface statique et le comportement du recorder doivent être séparés de l’activité réelle de l’application. La durée jusqu’à la fin du conteneur dépasse le dernier PTS de frame ; elle ne fournit pas de nouvelles images échantillonnées après ce PTS.

La vidéo permet de revoir une évolution de règle et l’apparition d’un dialogue. Elle couvre CAPCUT-0032 puis la demande CAPCUT-0033, et non les annulations/confirmations ultérieures. Sans marqueur d’entrée tactile synchronisé, elle ne permet ni latence milliseconde toucher → aperçu, ni estimation de durée/easing d’une animation. Les chiffres ci-dessus décrivent **le fichier enregistré**, pas un benchmark de fluidité CapCut.

Commande reproductible, avec les chemins de cette recherche :

```powershell
& '.local/ffmpeg/ffmpeg-9.0.2-essentials_build/bin/ffprobe.exe' `
  -v error -select_streams v:0 -show_frames `
  -show_entries 'frame=best_effort_timestamp_time:stream=codec_name,width,height,r_frame_rate,avg_frame_rate,time_base,duration,nb_frames:format=duration,size' `
  -show_streams -show_format -of json `
  'docs/research/capcut-tiktok/screen-recordings/CAPCUT-MASK-POSITION-001.mp4'
```

## Matrice des mesures

`Non mesuré` signifie qu’aucun résultat exploitable n’est fourni par les preuves actuelles ; il ne signifie ni rapide, ni lent, ni défaillant.

| Parcours critique | Latence / traitement | Frame timing / fluidité | Mémoire | Limite actuelle |
| --- | --- | --- | --- | --- |
| Ouverture de projet et chargement de média CapCut | Non mesuré | Non mesuré | Non mesuré | Captures à deux moments, sans instrumentation temporelle |
| Démarrage d’aperçu | Non mesuré | Non mesuré | Non mesuré | Présence du lecteur seulement |
| Seek et scrubbing | Non mesuré | Non mesuré | Non mesuré | Pas de scénario temporel exécuté dans cette plage |
| Découpe et transition | Non mesuré | Non mesuré | Non mesuré | Commandes révélées, pas de benchmark exécuté |
| Sélection et réglage de masque | Non mesuré | Non mesuré | Non mesuré | États fixes ; sélection distincte d’une lecture continue |
| Texte, animation, filtre | Non mesuré | Non mesuré | Non mesuré | Aucun scénario mesuré dans cette plage |
| Caméra / beauté / AR TikTok | Non mesuré | Non mesuré | Non mesuré | Pas de preuve de cette passe dans la plage étudiée |
| Export CapCut / TikTok | Non mesuré | Non mesuré | Non mesuré | Pas de chronométrage ou de fichier analysé ici |

## Séparation des résultats TALA

Un microbenchmark du graphe de projet TALA exécuté en mémoire mesure des calculs de données : construction de timeline, durée ou conversion temps global/source, selon le scénario effectivement défini. Il ne mesure pas l’interface Android, le décodeur, le GPU, la génération des vignettes, la capture caméra ou l’encodage.

Il doit être publié dans une section ou un fichier de résultats **TALA — calculs en mémoire**, avec machine, runtime, taille du projet, répétitions, unité et distribution. Il ne permet pas de conclure que TALA a une latence de scrubbing comparable ou supérieure à CapCut/TikTok. Les tests unitaires passés constituent une preuve fonctionnelle, pas un résultat de performance vidéo.

À cette coupure, aucun nombre provenant d’un microbenchmark TALA n’est recopié dans cette page : les résultats devront être reliés à leur fichier de preuve et à leur scénario exact après réconciliation avec la tâche d’architecture.

## Protocole pour produire des mesures exploitables

1. Relever le même appareil, version d’app, résolution, densité, orientation, mode d’alimentation et conditions thermiques. Distinguer version commerciale de référence, build TALA de production/profilage et build debug.
2. Fixer un jeu de médias originaux identifié par empreinte, codec, résolution, FPS et audio. Utiliser le même timestamp, ratio et état de lecture pour les comparaisons de cadrage. Garder les projets courts/longs et les cas multiclips séparés.
3. Séparer démarrage à froid, réouverture d’un projet déjà décodé et catalogues déjà mis en cache. Un téléchargement est mesuré à part d’un changement de rendu local.
4. Pour une latence tactile, définir précisément départ et arrivée : événement d’entrée, première modification visuelle puis éventuel résultat média. Une vidéo 30 FPS ne justifie pas une précision inférieure à son intervalle d’image ; relever aussi les timestamps réels et les frames dupliquées.
5. Pour le scrubbing, distinguer déplacement du playhead, requête de seek, fin native du seek et première image effectivement présentée. Une notification de fin de seek n’est pas une mesure jusqu’à l’affichage physique.
6. Capturer des traces de frame timing et d’ordonnancement lorsque les accès le permettent, par phases : repos, lecture, scrub, trim, panneau, changement de clip, effet et export. Définir des fenêtres et signaler l’effet de l’automatisation.
7. Relever la mémoire avant le parcours, après chargement, après répétitions et après fermeture. Un seul relevé ne prouve ni fuite ni absence de fuite.
8. Pour l’export, chronométrer début demandé → fichier final disponible, vérifier le résultat avec FFprobe et comparer des frames aux mêmes instants. Distinguer envoi, attente serveur, traitement et téléchargement.
9. Répéter les scénarios dans des conditions maîtrisées, publier nombre d’essais, valeurs individuelles ou distributions et erreurs. Ne pas comparer deux échantillons non équivalents comme une amélioration certaine.

Les captures synchrones et les dumps UI peuvent modifier le rythme d’exécution. Une passe fonctionnelle riche en captures et une passe de mesure légère doivent être identifiées séparément ; les contrôles de paquet au premier plan restent nécessaires dans les deux cas.

## Critère d’acceptation d’un futur résultat

Chaque chiffre devra porter application/version, build, scénario, média, méthode, début/fin mesurés, nombre d’essais, résolution temporelle, fichier source et limites. Sans ces éléments, conserver **non mesuré**. Aucun gain de performance TALA ni équivalence avec un éditeur de référence n’est annoncé par ce document.

## Passe du 12 novembre — vidéos réelles et navigation dans les polices

Les médias réels et leur rotation effective sont décrits dans [real-media-20261112.json](metadata/real-media-20261112.json). L’alias `PAYSAGE` ne doit pas être utilisé pour classer les comparaisons 16:9 : son flux stocké en 1280 × 720 porte une rotation de −90° et s’affiche en portrait.

| Parcours CapCut 19.7.0, TECNO CK7n | TOTAL PSS au début | TOTAL PSS à la fin | Portée |
| --- | --- | --- | --- |
| Polices Français, panneau ouvert et défilements avec recouvrement | 943 694 Ko | 899 274 Ko | Deux échantillons `dumpsys meminfo`, [rapport brut](metadata/fonts-fr-scan-20261112.json) |
| Polices Classique, même principe | 904 202 Ko | 867 968 Ko | Deux échantillons `dumpsys meminfo`, [rapport brut](metadata/fonts-classique-scan-20261112.json) |

Ces relevés ne sont pas un pic mémoire, un profil continu ou un test de fuite. Ils ne démontrent ni réduction durable de mémoire ni amélioration de performance. Le réseau, les caches, le ramasse-miettes et l’automatisation ne sont pas isolés. Les dimensions natives et l’égalité des octets des captures figurent dans [le manifeste](metadata/native-captures-20261112.json).

Les temps de commande ADB, les attentes volontaires et les dumps UI restent exclus de toute estimation de latence tactile. Les essais d’animations sont des observations fonctionnelles ; sans instrumentation des événements d’entrée et des frames présentées, ils ne fournissent pas de mesure toucher → rendu. Aucun résultat de décodage vidéo n’est déduit de ces relevés mémoire.
