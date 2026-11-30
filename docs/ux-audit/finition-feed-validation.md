# Finition et mesures du fil mobile

Le [comparatif des trois fonds](finition-feed-options.md) a conduit à retenir l’ambiance colorée dérivée de la miniature. Le fond utilise une image de 48 dp agrandie et atténuée. Il reste sombre si la miniature est absente ou si l’économie de données est active. Le cadre vidéo conserve ses proportions. Le fond ne crée aucun lecteur supplémentaire.

L’avatar mesure 34 dp, le nom précède le pseudonyme et l’abonnement garde sa cible tactile. Le crédit audio évite de répéter le pseudonyme du créateur quand les deux auteurs sont identiques. Le bouton des commandes est plus discret au repos et le dégradé reste stable à leur ouverture. Le panneau des commentaires conserve son interface.

## Captures Android

| Planche | État comparé |
| --- | --- |
| [Horizontal avant et après](finition-feed/avant-apres-horizontal.png) | Même fichier 16:9, pause à 0:00, 360 dp. |
| [Vertical avant et après](finition-feed/avant-apres-vertical.png) | Même fichier 9:16, pause à 0:00, 360 dp. |
| [Horizontal à 320, 360 et 411 dp](finition-feed/horizontal-responsive.png) | Même fichier et même pause à 0:00 aux trois largeurs. |
| [Vertical à 320, 360 et 411 dp](finition-feed/vertical-responsive.png) | Même fichier et même pause à 0:00 aux trois largeurs. |
| [États du fil et des commentaires](finition-feed/etats-du-fil.png) | Lecture et pause, commandes ouvertes et fermées, description développée, commentaires ouverts et retour. |

## Protocole

Le TECNO CK7n sous Android 14 a exécuté deux variantes `release` ARM64, avec Hermes et un manifeste profilable, sous un identifiant distinct de l’application habituelle. Les clips H.264 et les données de démonstration passaient par USB et un serveur local. Les deux variantes utilisent les mêmes fichiers et le même scénario à 360 dp. Les captures à 320 et 411 dp ont été réalisées séparément en modifiant temporairement la densité. Le démarrage relance le processus sans vider les caches Android.

Perfetto mesure les trames des fenêtres de l’application en excluant les surfaces vidéo. Les temps CPU viennent de l’ordonnanceur pour les threads Hermes et UI. Les marqueurs de toucher, de traitement JS et de Media3 viennent de logcat, recalé sur la trace. Le lecteur fournit un événement pour la première image rendue et ses compteurs de sorties à la libération. Le PSS provient de `dumpsys meminfo`. [Méthode de profilage Android](https://developer.android.com/studio/profile/) · [Détection des saccades avec FrameTimeline](https://perfetto.dev/docs/data-sources/frametimeline) · [Traces de l’ordonnanceur](https://perfetto.dev/docs/data-sources/cpu-scheduling)

## Trames et threads

Deux passages avant et deux après. Les comptes et le p95 regroupent les trames de chaque phase. Les colonnes CPU indiquent le temps d’exécution moyen par passage. Chaque cellule va de l’ancienne à la nouvelle version.

| Phase | Trames signalées / total | p95 trame UI (ms) | CPU JS (ms) | CPU UI (ms) |
| --- | --- | --- | --- | --- |
| Démarrage | 40/114 → 13/114 | 56,1 → 54,3 | 299,6 → 340,9 | 611,5 → 602,5 |
| Lecture stable | 0/24 → 0/24 | 8,2 → 8,1 | 19,4 → 19,4 | 99,6 → 104,7 |
| Pause | 10/12 → 9/11 | 50,9 → 29,4 | 24,5 → 27,6 | 95,1 → 83,3 |
| Commandes masquées | 2/3 → 0/2 | 27,4 → 13,5 | 18,7 → 11,2 | 57,0 → 44,6 |
| Commandes affichées | 2/2 → 0/2 | 35,3 → 17,8 | 13,8 → 12,6 | 61,5 → 48,1 |
| Reprise | 2/10 → 0/6 | 31,3 → 15,8 | 18,3 → 14,3 | 63,1 → 49,1 |
| Ouverture des commentaires | 18/45 → 14/47 | 84,8 → 66,4 | 108,0 → 119,3 | 178,8 → 180,1 |
| Fermeture des commentaires | 2/45 → 2/45 | 8,2 → 8,9 | 19,2 → 18,6 | 87,6 → 88,0 |
| Balayage 9:16 vers 16:9 | 57/170 → 55/116 | 27,8 → 24,5 | 90,0 → 83,7 | 336,8 → 255,2 |
| Balayage 16:9 vers 9:16 | 59/216 → 52/236 | 20,6 → 17,6 | 118,7 → 102,4 | 431,3 → 346,8 |

Le passage vers le 16:9 demande moins de CPU UI, mais la proportion de trames signalées augmente avec un nombre total de trames plus faible. La pause et l’ouverture des commentaires restent les états les plus irréguliers dans cette trace. Au démarrage et à l’ouverture des commentaires, le thread JS utilise davantage de CPU sur ces passes. Les variations de démarrage et le faible nombre de trames des commandes limitent la portée du comparatif. Les 28 trames signalées en debug dans l’audit précédent proviennent d’un autre protocole.

## Gestes et vidéo

- **Commandes.** Le délai du changement d’état JS à la prochaine trame UI passe de 43–46 à 28–29 ms à l’ouverture. Le dégradé n’est plus recréé à chaque ouverture. La transition reste instantanée côté interface, sans animation ajoutée.
- **Pause et balayage.** La décision de pause arrive 295–298 ms après la fin de l’appui avant, puis 287–302 ms après. Cette fenêtre inclut les 280 ms qui distinguent les appuis simple, double et triple. La première trame UI suivant le relâchement du balayage vers le 16:9 arrive en 27–28 ms avant et en 27 ms après.
- **Commentaires.** Du traitement JS à la prochaine trame UI, l’ouverture passe de 81–86 à 76–109 ms. La fermeture passe de 47–48 à 49–55 ms. Ces mesures portent sur la prochaine trame disponible, avec le même composant de commentaires dans les deux builds.
- **Chargement.** Android a déclaré le démarrage de l’activité en 367–373 ms avant et 324–392 ms après. Media3 a rendu la première image du clip vertical en 1,23–1,33 s avant et 1,17–1,32 s après, à compter de la commande de lancement. Aucun gain de démarrage n’est établi.
- **Décodeurs.** Dans les deux traces avant, le lecteur 16:9 préchargé est libéré après une image et un nouveau premier rendu survient environ 0,91 s après le début du balayage. Dans les deux traces après, ce cycle de libération et de recréation disparaît. Pendant le creux du seuil de visibilité à 75 %, les lecteurs existants restent en pause. Ils sont libérés si aucune vidéo ne redevient visible sous 700 ms. Pour les libérations du premier clip vertical, Media3 rapporte 509 images rendues et une image perdue avant, puis 510 rendues et aucune perdue après. Les sorties du 16:9 conservé ne donnent pas un compte comparable sur cette fenêtre.

## Mémoire et validation

Après un démarrage du fil, quinze allers-retours ont produit trente changements de vidéo. Le PSS reste mesuré dans le même processus au sein de chaque série.

| PSS (Mio) | Avant | Après |
| --- | --- | --- |
| Départ | 307,1 | 307,2 |
| 10 changements | 395,9 | 392,6 |
| 20 changements | 474,1 | 371,8 |
| 30 changements | 458,0 | 380,6 |
| Après 15 s supplémentaires | 386,3 | 351,2 |

La valeur la plus élevée des points échantillonnés passe de 474,1 à 392,6 Mio. Une partie de la mémoire est rendue après la série dans les deux cas. Le PSS agrège les caches, les buffers et le processus. Un essai court sans instantané de tas ne permet pas de conclure à l’absence de fuite.

Les 40 tests mobiles passent sur 10 suites. TypeScript et le lint ciblé passent. Les nouveaux tests couvrent le fond statique, son repli en mode économie et la conservation temporaire des lecteurs pendant le balayage. Le paquet de profilage a été retiré du téléphone et la densité physique rétablie. Les captures et les traces couvrent le TECNO, des médias locaux et deux rapports d’image. Les formats atypiques, iOS, les sessions longues et la diffusion HLS depuis Mux restent à mesurer.
