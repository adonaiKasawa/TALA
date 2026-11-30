# Environnement de la campagne structurée

## Consignes du 12 novembre 2026

L’utilisateur demande désormais d’utiliser des vidéos existantes de son téléphone, choisies par l’assistant, et de ne plus générer de vidéos synthétiques. Trois sources réelles ont été retenues : un fichier de 17,817 s stocké en 1280 × 720 avec rotation de −90° (affichage portrait), un portrait de 11,123 s et un carré de 67,153 s. L’alias historique `TALA-REF-REAL-PAYSAGE.mp4` ne prouve donc pas un rendu paysage. Des copies byte pour byte sont regroupées dans un album distinct ; les originaux ne sont pas modifiés. [Métadonnées et empreintes des copies](metadata/real-media-20261112.json).

L’utilisateur demande également des captures nettes et exactes, **sans masque ni annotation ajoutée**. Pour cette nouvelle passe, les preuves partagées sont les PNG natifs de `adb exec-out screencap -p`, copiés sans recadrage, masquage, redimensionnement ou recompression. Les anciennes captures annotées restent l’historique de la passe précédente ; elles ne décrivent pas cette nouvelle consigne.

Les essais des applications de référence restent locaux et aucune vidéo n’est publiée sur CapCut ou TikTok.

## Relevé initial conservé

Relevé direct du 11 novembre 2026. Les fichiers français préexistants décrivent une campagne antérieure ; leurs comptes et pourcentages ne sont pas ajoutés automatiquement au nouveau journal.

| Propriété | Valeur directement relevée |
| --- | --- |
| Téléphone | TECNO CK7n, Android 14 / API 34 |
| Affichage | 1080 × 2400 px ; densité physique 480 dpi, sans surcharge lors du relevé |
| Langue système | fr-FR ; échelle de police 1,0 |
| CapCut | com.lemon.lvoverseas, 19.7.0, versionCode 19701600 |
| TikTok | com.zhiliaoapp.musically, 47.1.4, versionCode 2024701040 |
| Région des catalogues | Inconnue ; la langue ne permet pas de la déduire |
| Connexion et abonnement | Non vérifiés à ce stade ; aucun achat ni changement de compte |
| Réseau | Mode avion désactivé ; ce constat ne mesure ni la connectivité des serveurs ni leur latence |
| Permissions CapCut au relevé | Images/vidéos autorisées ; caméra et micro non autorisés |
| Permissions TikTok au relevé | Caméra/micro autorisés ; lecture générale images/vidéos non autorisée ; sélection visuelle limitée autorisée |

Preuve machine : [device.json](metadata/device.json). L’accueil CapCut effectivement affiché est clair ; le thème système ne doit pas être confondu avec celui de chaque écran.

## Outils réellement utilisés

ADB installé avec le SDK Android ; UI Automator pour hiérarchie, libellés et resource-id ; screencap pour états avant/après ; FFmpeg/FFprobe locaux pour produire et vérifier les sources. Le pilote vérifie l’application au premier plan avant toute action. Aucun autre agent ne manipule le téléphone. Les analyses, contrôles de schéma et recherches documentaires peuvent se dérouler en parallèle.

Les scripts PowerShell `.ps1` ne sont pas nécessaires : les pilotes et le générateur sont exécutés avec Node. Les mesures du temps d’un appel ADB ne sont pas assimilées à une latence UI. Les coordonnées ne sont utilisées qu’après inspection et calibration, lorsque la hiérarchie n’expose pas le contrôle.

## Médias synthétiques historiques — passe du 11 novembre uniquement

Le dossier isolé `DCIM/TALA-RESEARCH-20261111` contient : vidéo verticale de 6 s avec tonalité originale, vidéo paysage de 8 s avec tonalité, vidéo carrée de 4 s sans audio, vidéo de 61 s avec audio, deux images de couleur avec grille et une tonalité WAV de 12 s. Aucun média personnel n’est importé dans cette campagne. Les fichiers sont générés avec des sources de test FFmpeg.

[Durées, codecs, dimensions et SHA-256](metadata/test-media.json) · [Dossier et fichiers poussés](metadata/device-media-folder.json).

À cette date, un visage humain autorisé n’était pas fourni. Naviguer dans un panneau beauté ou déplacer un slider ne suffisait donc pas à valider son effet facial, son tracking ou son comportement en mouvement. Les masquages de l’ancienne passe sont historiques : depuis la consigne du 12 novembre, toutes les nouvelles captures de navigation restent natives et non retouchées.

## Disponibilité et limites

Les valeurs inconnues restent nulles dans le journal. Un badge payant ne prouve pas que tout le catalogue est inaccessible. Un téléchargement ou un écran d’attente ne prouve pas que l’effet a été appliqué. Les variations par compte, région, version et connexion doivent rester attachées à chaque observation.

Les captures brutes sont conservées dans `.local/reference-discovery/`, hors documentation partagée. Les preuves sont examinées et, au besoin, masquées avant indexation sous `screenshots/`. Les catalogues sont générés depuis `action-logs/actions.jsonl`, avec vérification des fichiers et empreinte du journal.
