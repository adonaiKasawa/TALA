# Navigation sur vidéos réelles — 12 novembre 2026

Cette passe utilise des vidéos déjà présentes sur le téléphone, conformément à la demande du porteur de TALA. Aucun nouveau média synthétique n’est créé. Les copies de travail conservent les octets des originaux, vérifiés par SHA-256 ; les originaux restent inchangés.

## Preuves natives

Chaque action enregistrée depuis `CAPCUT-0040` dispose de PNG avant/après issus de `adb exec-out screencap -p`. Aucune annotation, aucun bandeau, aucun masque de confidentialité, aucun recadrage ou redimensionnement n’y est ajouté. Les informations explicatives restent dans le journal Markdown/JSONL. Les cadres de sélection, sliders et autres éléments présents dans les captures appartiennent à l’application observée.

Le [manifeste des captures](metadata/native-captures-20261112.json) conserve dimensions et empreintes. L’égalité octet par octet entre chaque PNG documentaire et son original ADB local a été vérifiée. Les JPEG annotés des anciennes passes restent des archives et ne décrivent pas la nouvelle méthode.

## Projet et médias

Le nouveau projet CapCut `1112-01` contient deux clips réels : portrait de 11,123 s et fichier HEVC de 17,817 s. L’éditeur affiche environ 30 s avec sa fin automatique. Cette valeur d’interface ne remplace pas une mesure FFprobe du futur export.

Le fichier HEVC porte l’alias historique `TALA-REF-REAL-PAYSAGE.mp4`, choisi depuis ses dimensions de stockage 1280 × 720. FFprobe révèle une rotation de −90°, soit un affichage portrait 720 × 1280. Il ne constitue donc pas une preuve de vidéo horizontale. Le troisième média disponible est carré 360 × 360, environ 67,15 s. [Métadonnées réelles](metadata/real-media-20261112.json).

## Actions et réactions observées

| Action | Réaction confirmée | Limite / preuve |
| --- | --- | --- |
| Import de deux clips depuis l’album isolé | Le compteur passe de 1 à 2 ; l’éditeur s’ouvre avec une timeline d’environ 30 s. | [0045](screenshots/CAPCUT-0045-AFTER.png), [0046](screenshots/CAPCUT-0046-AFTER.png). Aucun export à cette étape. |
| Ajouter du texte sans avoir focalisé le champ | La première saisie n’ajoute pas le texte attendu. | Tentative échouée consignée, puis correction par focalisation du vrai champ. [0049](screenshots/CAPCUT-0049-AFTER.png). |
| Focaliser le champ, puis saisir `TALA regards reels` | La phrase exacte apparaît dans le champ ; fermer le clavier la conserve. | [0053](screenshots/CAPCUT-0053-AFTER.png), [0054](screenshots/CAPCUT-0054-AFTER.png), [0055](screenshots/CAPCUT-0055-AFTER.png). |
| Choisir Montserrat | Sélection visible et aperçu du texte actualisé. Le panneau se replie automatiquement. | [0058](screenshots/CAPCUT-0058-AFTER.png). Police non extraite, export non vérifié. |
| Déployer puis parcourir Français | Plusieurs pages avec recouvrement ; deux gestes finaux ne déplacent plus la grille. | [0065](screenshots/CAPCUT-0065-AFTER.png), [0080](screenshots/CAPCUT-0080-AFTER.png), [rapport de parcours](metadata/fonts-fr-scan-20261112.json). Les 24 premiers noms sont identifiés, pas tous appliqués. |
| Parcourir Classique | Même méthode ; bas de liste chargée visible avec plusieurs écritures. | [0081](screenshots/CAPCUT-0081-AFTER.png), [0094](screenshots/CAPCUT-0094-AFTER.png), [rapport de parcours](metadata/fonts-classique-scan-20261112.json). Le catalogue distant n’est pas déclaré épuisé. |
| Ouvrir Styles, Trait, Lueur, Arrière-plan, Ombre, Courbe | Les palettes ou préréglages correspondants sont affichés. | [0095](screenshots/CAPCUT-0095-AFTER.png) à [0100](screenshots/CAPCUT-0100-AFTER.png). Une ouverture n’est pas une validation de chaque couleur ou paramètre. |
| Activer la courbe | Le préréglage est entouré, Intensité apparaît et le texte devient courbe dans l’aperçu. | [0101](screenshots/CAPCUT-0101-AFTER.png), [0102](screenshots/CAPCUT-0102-AFTER.png). |
| Déplacer Intensité vers la droite | Le curseur change de position et le panneau se replie automatiquement. | [0102](screenshots/CAPCUT-0102-AFTER.png). Aucune valeur numérique déduite de la position du doigt. |
| Tenter de désactiver la courbe avec les anciennes coordonnées | Le contrôle n’est pas atteint, la courbe reste sélectionnée. | **Échec d’automatisation**, pas défaut prouvé de CapCut. [0103](screenshots/CAPCUT-0103-AFTER.png). |
| Ouvrir Animations | Intro, Sortie et Boucle apparaissent ; le panneau peut être déployé. | [0104](screenshots/CAPCUT-0104-AFTER.png), [0105](screenshots/CAPCUT-0105-AFTER.png). |
| Choisir Fondu en ouverture | Le préréglage devient sélectionné, un contrôle de durée apparaît et un aperçu est déclenché. | [0106](screenshots/CAPCUT-0106-AFTER.png). Une capture fixe ne mesure pas son mouvement ni sa fidélité à l’export. |

## Conséquences pour l’automatisation et TALA

CapCut replie automatiquement certains panneaux après sélection ou manipulation. Les coordonnées calibrées dans le panneau déployé deviennent invalides dans le panneau replié. Il faut relire la hiérarchie et privilégier le resource-id du contrôle avant chaque nouveau geste. L’échec `0103` reste dans le journal pour rendre cette limite visible.

La vidéo peut progresser lors des aperçus automatiques. Deux captures prises à des instants différents ne permettent pas de conclure à un changement de cadrage ou à une différence de qualité. Les futures comparaisons doivent fixer le même média, le même timestamp, le ratio et l’état de lecture.

Les catégories ouvertes, les noms repérés et les réglages appliqués sont comptés séparément. Ni la gratuité, ni les droits d’embarquer les ressources, ni la réussite à l’export ne sont inférés d’une icône de téléchargement ou d’une sélection visible.

Cette passe ne modifie pas le moteur TALA et n’annonce aucun gain de performance. Le relevé riche en captures sert aux comportements ; une mesure de latence doit utiliser une instrumentation et un scénario distincts.

## Suite : restauration, animations et export réel

Le brouillon `1112-01` a été rouvert depuis l’accueil. Sa piste `TALA regards reels` est conservée. Après ouverture du sous-menu Texte, la piste remonte verticalement ; la première tentative de la sélectionner avec les anciennes coordonnées n’atteint pas le segment (`0109`). Le recalibrage sur les limites de la piste dans la hiérarchie permet sa sélection (`0110`). Ce second échec de coordonnées reste documenté.

La désactivation de la courbe est confirmée dans `0114` : `resetTextCurve` devient sélectionné et `textCurve` ne l’est plus. Les trois catégories d’animations sont ouvertes : Intro (`0115`), Sortie (`0116`), Boucle (`0117`). Battement est appliqué à la boucle (`0118`), puis son curseur est déplacé vers Lent (`0119`). Le contrôle ne fournit pas de valeur numérique lisible ; aucune durée n’est inventée. L’intro Fondu en ouverture reste sélectionnée lors du retour à Intro (`0120`). Fondu est ensuite appliqué à la sortie (`0123`).

L’[enregistrement natif de l’application de Battement](screen-recordings/CAPCUT-REAL-TEXT-BATTEMENT-20261112.mp4) dure 24,982 s selon FFprobe, en 1080 × 2400. Il montre la sélection et l’aperçu sur le clip réel. Il n’est pas annoté et n’affiche pas de repère tactile ajouté. Il ne mesure pas la latence de l’interface. [Métadonnées de l’enregistrement](metadata/real-text-recording-20261112.json).

L’export utilise **720p, 30 FPS, réglage de débit 10 Mbit/s**, avec **Ultra HD IA désactivé** dans `0126` et flux optique déjà désactivé. La touche Exporter est exécutée dans `0127`. Le garde de premier plan du pilote signale une absence transitoire de l’application pendant la transition : ce signal n’est pas interprété comme un échec d’encodage. L’état final natif indique **Enregistrement effectué sur l’appareil** et un nouveau fichier MP4 est retrouvé dans MediaStore. Aucun second export, abonnement ou partage n’est déclenché.

| Vérification du fichier réel | Résultat |
| --- | --- |
| Dimensions et cadence | 720 × 1280, H.264, 30 FPS |
| Audio | AAC ; piste présente, écoute qualitative non validée |
| Durée du conteneur | 30,800 s selon FFprobe ; distincte des 30,837 s initialement annoncées par MediaStore |
| Taille | 29 486 657 octets |
| Décodage complet | `ffmpeg -v error -i EXPORT -f null -` termine sans erreur |
| Images relues dans le fichier | À 0,1 s, texte peu opaque ; à 1,5 s, phrase blanche lisible ; à 2,8 s, phrase peu opaque ; à 12 s, le deuxième clip apparaît sans ce texte |
| Fin automatique | À 29,5 s, logo CapCut sur fond noir ; cette fin appartient au projet de référence, sans réutilisation de son asset dans TALA |
| Portée de la validation | Fichier créé, décodable, deux clips et texte constatés à ces instants. Ni conservation parfaite de qualité, ni fidélité temporelle complète de chaque animation ne sont déclarées. |

[Paramètres, empreinte et rapport FFprobe complet de l’export](metadata/capcut-real-export-20261112.json), [confirmation native 0127](screenshots/CAPCUT-0127-AFTER.png), [aperçu local 0128](screenshots/CAPCUT-0128-AFTER.png). Les images décodées pour inspection sont séparées des captures de navigation ; aucun PNG ADB n’est retouché pour réaliser cette analyse.

Le [MP4 exporté sur les clips réels](exports/CAPCUT-REAL-20261112.mp4) est conservé ici par copie inchangée, avec empreinte identique au fichier vérifié. Il sert de témoin de référence CapCut ; il n’est pas un export TALA.
