# Validation du fil vidéo mobile

Les [deux compositions](compositions-fil-mobile.md) ont été documentées avant l’implémentation. La scène continue a été retenue. La navigation fixe borne la vidéo, la progression passive marque leur séparation et les onglets restent au-dessus de l’image. L’avatar, le nom, le pseudonyme et l’abonnement appartiennent au même bloc. Les trois actions principales restent accessibles d’un geste. Le menu secondaire conserve l’enregistrement et les options existantes.

La progression de repos est un repère. Le bouton des commandes ouvre une piste interactive et affiche les commandes de son et de réglages. Une pause ouvre aussi ces commandes. Pendant la lecture, elles se replient après quelques secondes ou avec le bouton de fermeture. Le geste à trois appuis reste disponible pour le son. Les commentaires conservent la composition validée.

## Captures sur le TECNO CK7n

| Planche | Protocole et résultat |
| --- | --- |
| [Avant et après à 360 dp](fil-mobile-final/avant-apres-360.png) | Même fichier vertical de 720 × 1280 px, à 0:00 en pause, commandes visibles. Les différences de placement se lisent sur la même image. |
| [Vidéo verticale aux trois largeurs](fil-mobile-final/vertical-320-360-411.png) | Même fichier 9:16, à 0:00 en pause, commandes visibles et légende repliée. Le média reste entier. |
| [Vidéo horizontale aux trois largeurs](fil-mobile-final/horizontal-320-360-411.png) | Même mire 960 × 540 px, à 0:00 en pause, commandes visibles et légende repliée. La mire conserve ses quatre bords. Le bouton de reprise est centré sur le média. |
| [Lecture, pause et commandes](fil-mobile-final/etats-de-lecture.png) | La vidéo tourne avec et sans le panneau de commandes. Les deux prises en pause montrent la même image et isolent l’effet du panneau sur la légende et le dégradé. Les prises en lecture documentent les états de l’interface. |
| [Description développée](fil-mobile-final/description-developpee.png) | La description s’ouvre sur le fil et le bouton « Voir moins » reste à portée. |

Les fenêtres mesuraient environ 320 × 711, 360 × 800 et 411 × 914 dp. Les trois largeurs ont été obtenues sur le même téléphone par réglage temporaire de la densité. Les captures proviennent de l’application Android installée, avec les composants du fil et un transport local de test. Les vidéos du backend réel et les données du compte n’ont pas été modifiées. Les captures vérifient le placement sous la barre d’état et au-dessus de la navigation système sur cet appareil.

## Interactions et fluidité

L’appui simple met en pause et reprend la lecture. Le double appui a fait apparaître le like, le triple appui a coupé le son, l’appui long a affiché 2× et le balayage a changé de vidéo. Le retour à 0:00, le panneau de lecture, les réglages et l’ajout aux favoris depuis le menu ont été vérifiés sur appareil. Les 38 tests Jest, TypeScript et le lint ciblé passent. La densité physique et la connexion habituelle à Metro ont été rétablies après les essais.

La première prise en pause a révélé une coupure dans le dégradé du bas à l’ouverture des commandes. Le dégradé a été redimensionné avec une hauteur explicite et les prises à 0:00 ont été refaites. Le contrôle de reprise a également été réaligné sur le centre de la vidéo horizontale.

Le relevé Android `gfxinfo` d’un parcours en mode debug incluant le lancement et les gestes a compté 325 images d’interface, dont 28 signalées comme saccadées, soit 8,6 %. La médiane était de 9 ms et le 95e percentile de 27 ms. Ce relevé mesure le rendu de l’interface pendant cet essai. La cadence du décodeur vidéo et les performances en version de production restent à mesurer.

## Limites

Les vidéos horizontales laissent un espace sombre autour du cadre pour préserver l’image et dégager la légende. Une longue description développée peut couvrir une partie de la vidéo verticale. L’enregistrement et la recherche temporelle demandent chacun d’ouvrir leur commande. Les essais physiques couvrent le TECNO en portrait. iOS, TalkBack et la lecture Mux sur le réseau réel restent à valider.
