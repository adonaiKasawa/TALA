# Studio mobile TALA — contrat de réalisation

## Audit avant modification — 11 novembre 2026

Sources : `creation-publication-mobile.md`, journal de 276 actions et planches examinées couvrant les captures 001–276. L’incident 055–114 interdit d’utiliser ces images comme validation isolée. Elles renseignent seulement la composition précédente.

Le rail vertical concurrence le média. Les séquences sont représentées par des boutons, la transition peut rester sous le panneau visible et les poignées de découpe approchent le geste Retour Android. Le temps affiché en publication vient de `clipDuration(edit)` du clip actif : 8 s pour un projet de 20 s. L’aperçu boucle ce seul clip. Les copies sont supprimées au démontage : le brouillon ne survit pas à une fermeture.

## Inventaire technique

| Capacité | Implémentation conservée | Limite réelle |
| --- | --- | --- |
| Application | React Native 0.88.1, React 19.3, TypeScript | Android prioritaire ; iOS à valider séparément |
| Caméra / prises | Vision Camera 5.2.4, CaptureScreen/Chrome | 10 prises, limites 15/60/180 s ; pas d’effets AR |
| Import | Documents Picker 12.0.3, copies BlobUtil | 10 clips, 512 Mio côté client ; sélecteur système sans permission étendue |
| Lecture | react-native-video 6.19.3 | Décodage natif, métadonnées source ; aperçu de travail distinct de l’export FFmpeg |
| Découpe / vitesse | ClipEdit, TrimControl | Au moins 0,25 s source ; vitesses 0,5/1/1,5/2 |
| Transitions | timeline-graph.ts | Choix global (11 nov.) : coupe, fondu au noir, fondu enchaîné, balayage, volet, ouverture circulaire, zoom, pixellisation ; 0,25 s de chevauchement sauf coupe/fondu au noir. Voir `tala-mobile-transitions.md`. |
| Décor | ArtworkView, SVG 15.16.1, ViewShot 6.2.1 | PNG global au montage ; 8 textes/stickers, 40 traits ; positions normalisées |
| Texte minuté | timedTexts → sous-titres ASS | 8 textes, temps global, présentation imposée ; pas de pistes audio indépendantes |
| Couleur / cadrage | grading/framing → FFmpeg | Corrections Android en aperçu ; cadrage global, original contient, ratios recadrent sans étirement |
| Couverture | instant source / Nitro Image 0.15.2 | Image personnalisée normalisée PNG ; instant à convertir en temps global |
| Publication | API NestJS, upload par blocs, worker FFmpeg | Recette immuable à la création ; reprise par uploadedBytes, suivi des états réels |
| Confidentialité | API propriétaire et contrôle des droits | Publication privée par défaut ; aucun changement de contrat API prévu |

## Architecture cible

Le projet ordonné, ses coupes et sa transition constituent la source du temps. Un module pur calcule débuts, fins, chevauchements et conversion temps global ↔ source. La timeline et la publication utilisent ce même module. Le zoom temporel est seulement une échelle d’affichage.

La timeline reste visible sous l’aperçu : sélection directe, repère de lecture, scrubbing, clips, jonctions, ajout et suppression. Le maintien puis déplacement réordonne les clips ; des actions accessibles fournissent une alternative. Les outils occupent une bande horizontale inférieure. Un seul panneau contextuel est ouvert ; la vidéo reste visible. Suivant est dans l’en-tête.

Les éditions globales (décor, cadrage, couleur, textes minutés) restent globales, conformément à l’export. Une jonction ouvre la transition en précisant qu’elle s’applique à toutes les jonctions. Aucun faux multipiste audio ni transition indépendante.

Des métadonnées et vignettes Android sont extraites hors du thread UI, en série, avec images réduites et cache. Elles ne nécessitent pas un lecteur vidéo par vignette. Le sélecteur natif reste le fallback et ne réclame pas l’accès général à la photothèque.

Le brouillon local possède ses fichiers dans le répertoire documents privé. Son manifeste est écrit de façon sérialisée et restauré seulement si ses fichiers existent. Le suivi serveur conserve son ID pour reprendre le même envoi ; la suppression explicite ou la publication réussie libère le brouillon.

## Contrat visuel et tactile

Fond #08090b, surfaces #17191d/#24262b, texte blanc cassé, secondaire #aaa7a2, sélection/action #ffc64b. Espacement 4/8/12/16/24 dp. En-tête 52 dp, cibles ≥44 dp, glyphes 22–24 dp, libellés 11–14 sp, titre 16 sp. Bord sélectionné jaune 2 dp ; une information ne dépend jamais de la couleur seule. Zones temporelles en chiffres tabulaires.

La timeline réserve 32 dp de chaque côté aux gestes système ; les poignées sont manipulées à l’intérieur. Un drag temporel ne doit pas se transformer en réorganisation : celle-ci exige un maintien. Une terminaison de geste relâche le mode actif. Les sliders exposent des actions d’accessibilité et une valeur. Les limites du projet sont bornées avant chaque seek.

| Interaction | Déclenchement / état final | Annulation et interruption |
| --- | --- | --- |
| Sélection | Appui sur clip → contour et outils contextuels | Aucun changement de recette par sélection |
| Scrub | Glisser la règle → pause + seek global | Fin du geste conserve la position ; bascule d’application suspend la lecture |
| Découpe | Poignée → bornes source, durée recalculée | Minimum 0,25 s ; geste système reste hors zone |
| Réorganisation | Maintien puis déplacement → ordre confirmé au relâchement | Terminaison annule le déplacement |
| Outil | Appui → panneau unique | Retour ferme d’abord l’outil ; texte validé explicitement |
| Transition | Jonction → choix temporaire, durée indiquée | Annuler conserve la recette ; Appliquer valide globalement |
| Publication | Suivant → détails, retour → même projet | Aucun pourcentage d’encodage inventé |

Les mouvements de montage sont directs (aucune interpolation du temps). La réduction des animations désactive les transitions de présentation. Les durées de présentation existantes restent à éprouver sur appareil ; aucun gain de performance n’est présumé.

## Validation exécutée sur appareil — 11 novembre 2026

Appareil : 1026125336001332, 1080 × 2400 à 480 dpi (360 × 800 dp). APK QA release non débogable (`com.talamobile.creationqa`), reconstruit après chaque correction avec `qa.init.gradle` ; les changements JS ne sont donc jamais supposés actifs sans réinstallation vérifiée. Le backend local (auth 4000, API 4001) était déjà lancé et n’a pas été redémarré.

Captures de travail : `.local/ux-audit/studio/studio-61.png` à `studio-103.png`, plus `export-junction-16.2.jpg` et `export-junction-16.4.jpg` extraites du fichier exporté. Les numéros cités ci-dessous sont ceux des captures réellement examinées.

### Parcours vérifiés à l’écran

| Essai | Observation réelle | Capture |
| --- | --- | --- |
| Reprise de brouillon | Feuille « Votre montage vous attend » puis éditeur rouvert avec 1 clip, 0.5×, 9.98 s et décor conservé | 62, 63 |
| Découpe et vitesse | Panneau Découper : « Début 0.00 s / Fin 9.98 s », cohérent avec « Clip 1 · 9.98 s » à 0.5× | 64 |
| Glissement de poignée | Fin ramenée à 7.22 s ; montage, clip, libellé et lecteur (0:07) recalculés ensemble | 65 |
| Annuler / refaire | Annuler restaure 9.98 s et active Refaire | 66 |
| Import d’un second clip | Sélecteur système (fallback) → 2 clips, montage 17.98 s, jonction visible | 69–71 |
| Suppression de clip | Dialogue « Supprimer le clip 2 ? Sa copie locale sera effacée du brouillon. » avec Annuler / Supprimer | 72 |
| Transitions | Jonction → panneau Séquences, Appliquer épinglé dans l’en-tête ; Fondu enchaîné appliqué → 17.73 s et badge de jonction modifié | 73, 74 |
| Publication | « 17.73 s · 2 clips · 1:1 · Short », identique à l’éditeur | 75 |
| Clavier de publication | CTA « Enregistrer ma vidéo privée » visible au-dessus du clavier, titre focalisé lisible | 76, 85 |
| Export privé | États réels : « Analyse des médias… », bouton désactivé « Un instant… », puis « Votre vidéo privée est prête. TALA-QA-01 » | 78, 79 |
| Petit format 320 dp | En-tête, timeline, zoom, clip et panneau Découper sans chevauchement ; barre d’outils défilante (Découper, Vitesse, Couverture atteignables) | 86–90 |
| Grand format 411 dp | En-tête, timeline, publication et actions secondaires accessibles par défilement | 91–95 |

### Cohérence de durée, éditeur → publication → export

Le même projet (2 clips, un à 0.5×, fondu enchaîné de 0.25 s) affichait 17.73 s dans l’éditeur et 17.73 s en publication. La vidéo créée côté service (`cf34f02d-7f68-4865-bb91-a399436b1bf9`) est persistée `published`, `private`, `short`, 360 × 360 à 30 fps, avec une durée de **17.725365716057855 s**. L’écart avec l’affichage (17.73 s) est de 0.0046 s, sous la tolérance d’arrondi d’un centième. Le ratio 1:1 est conservé ; aucune déformation n’a été observée dans l’aperçu ni signalée par les dimensions du fichier.

### Passe avec vidéos réelles de l’appareil

Les essais précédents utilisaient une mire synthétique. Cette passe a importé deux vidéos réellement présentes dans la galerie du terminal, via le sélecteur photo Android.

| Essai | Observation réelle | Capture |
| --- | --- | --- |
| Import galerie | Deux vidéos réelles sélectionnées dans le sélecteur ; éditeur « 2 clips », montage 75.42 s, clip 1 de 16.42 s et clip 2 de 59.00 s | 96 |
| Lecture | L’aperçu dépasse la jonction 16.42 s et continue sur le clip 2 ; aucune image figée | — |
| Découpe | Poignée droite du clip 2 déplacée : « Fin 12.11 s », clip 2 · 12.11 s, montage 28.53 s, lecteur recalculé | 97 |
| Fondu enchaîné | Jonction → « Fondu enchaîné · 0,25 s de chevauchement » → montage 28.28 s, badge de jonction modifié | 98 |
| Publication | « 28.28 s · 2 clips · Original · Short » ; le champ Titre était prérempli avec le nom du fichier source (« 1000283304 ») et a été remplacé par « TALA-QA-vraie-video » | 99 |
| Export privé | « Votre vidéo privée est prête. TALA-QA-vraie-video », puis brouillon local libéré : « Créer » ne propose plus de reprise | 100 |
| Profil | La nouvelle vidéo apparaît dans « Vidéos 2 » à côté de la vidéo de test précédente | 101 |
| Relecture | Le fichier exporté se lit dans l’application (00:03 / 00:28) et ExoPlayer prend le focus audio `USAGE_MEDIA` | 102 |
| Second import | Une autre vidéo réelle (15.33 s) s’ouvre seule, avec audio en aperçu (focus audio pris par l’éditeur) | 103 |

Preuves côté service pour la vidéo `f8cb5721-1f1d-4888-9cf3-985e9112d5e3` : statut `published`, visibilité `private`, `short`, dimensions **576 × 1024**, 30 fps, durée persistée **28.279684698296418 s** (affichage 28.28 s, écart 0.0003 s). Le fichier `prepared.mp4` contrôlé avec `ffprobe` contient une piste vidéo H.264 576 × 1024 à 30 fps **et une piste audio AAC 48 kHz stéréo** ; durée conteneur 28.300 s. `volumedetect` mesure −18.8 dB en moyenne et −3.9 dB au pic, donc l’audio source n’est pas perdu à l’export. Les images extraites à 16.2 s et 16.4 s montrent la superposition des deux clips au fondu enchaîné (`export-junction-16.2.jpg`, `export-junction-16.4.jpg`).

### Défauts constatés et corrigés pendant cette passe

| Défaut | Correction | Preuve |
| --- | --- | --- |
| « Appliquer » de transition sous la partie visible du panneau | Action épinglée dans l’en-tête du panneau Séquences | 73 |
| Panneau texte et CTA de publication masqués par le clavier edge-to-edge | Hauteur du clavier suivie via les événements `Keyboard`, `paddingBottom` appliqué au conteneur | 76, 85 |
| « Suivant » paraissait actif alors qu’il était bloqué | État désactivé explicite et styles atténués | passe précédente |
| Labels de découpe en secondes source à 0.5× (Fin 4.99 s pour un clip de 9.98 s) | `TrimControl` reçoit la vitesse et affiche les secondes de sortie, y compris la valeur d’accessibilité | 64 |
| Suppression de clip irréversible sans avertissement | Dialogue destructif avec Annuler / Supprimer | 72 |
| Badge de jonction recouvrant vignettes et libellés | Badge 24 × 24 déplacé, glyphes distincts, zone tactile élargie | 71, 74 |
| Poignées de découpe peu visibles et aide coupée dans la piste | Poignées 18 dp avec liseré sombre, aide déplacée sous la piste | 64, 65 |
| En-tête de publication rogné sous la barre d’état | Marge haute `insets.top + 8` sur les étapes publication et brouillon | 84, 94 |

### Limites et résidus non résolus

- **Clavier de publication** : le CTA épinglé reste au-dessus du clavier, mais il recouvre le champ « Votre légende » tant que le clavier est ouvert. Le titre focalisé reste visible ; faire défiler la page ferme le clavier (`keyboardDismissMode="on-drag"`). Aucun champ n’est inaccessible, mais la légende demande un geste supplémentaire. Ce compromis n’a pas été redessiné.
- **Barre d’outils à 320 dp** : elle est défilante et le cinquième outil n’apparaît que partiellement en bord d’écran. Tous les outils restent atteignables par défilement, mais l’indice de continuité repose sur cette coupe volontaire.
- **Publication à 411 dp** : « Choisir un défi communautaire » et « Prévisualiser l’export » passent sous la ligne de flottaison ; ils sont accessibles par défilement. L’action primaire reste épinglée.
- **Relance de la caméra** : la caméra du terminal de test est indisponible (« Caméra indisponible. Vous pouvez importer depuis la galerie. »). La capture n’a pas pu être rejouée dans cette passe ; seul le chemin galerie a été exercé.
- **Reprise après coupure réseau, pause/reprise d’envoi, republication d’un brouillon échoué** : non exécutées dans cette passe. Le code expose uniquement les états renvoyés par le service, mais ces scénarios restent à prouver.
- **Réorganisation par maintien** : validée lors de la passe précédente ; non rejouée après la dernière reconstruction. Le code de réorganisation n’a pas changé depuis.
- **iOS** : non exécuté ; l’architecture et les gestes Android décrits ici ne préjugent pas du rendu iOS.
- **Résolution d’export** : le fichier 1:1 produit par le service est en 360 × 360 (source 360p). Le ratio est respecté, mais le niveau de définition dépend du pipeline backend et n’a pas été modifié.
- **Vidéos réelles** : seules des sources portrait ont été exercées dans cette passe ; aucun clip paysage réel n’a été importé, donc le cadrage 16:9 avec du contenu réel reste non observé. Le sélecteur photo ne montre pas les noms de fichiers à l’application ; l’identification exacte des sources n’a pas été consignée.
- **Titre par défaut** : il reprend le nom du fichier source sans extension. Pour les vidéos réelles de cette galerie, cela donne un identifiant numérique (« 1000283304 ») qu’il faut remplacer manuellement ; ce comportement n’a pas été redessiné.
- **Audio à la jonction** : le fondu enchaîné chevauche 0.25 s de vidéo, tandis que l’audio de chaque clip est coupé à ses bornes. Aucun défaut audible n’a été constaté à la relecture, mais ce point n’a pas été mesuré séparément.
- Les transitions restent globales à toutes les jonctions et les textes minutés partagent la présentation globale : ce sont des choix de contrat d’export, pas des régressions UI.
