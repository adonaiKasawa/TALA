# Validation visuelle du fil et des commentaires mobiles

Le [contrat de design](contrat-refonte-mobile.md) définit les dimensions, les états et les interactions à partir des captures de l’audit précédent.

## Comparatifs à 360 dp

| Zone | Défaut observé dans l’audit précédent | Composition retenue |
| --- | --- | --- |
| [Fil](refonte-mobile/avant-apres-fil.png) | La capsule de lecture crée une deuxième rangée de commandes en haut. La navigation et les commandes attirent le regard au détriment du cadre vidéo. | Les onglets occupent une ligne compacte. Le son et les réglages rejoignent la progression au pied de la vidéo. La colonne d’actions conserve ses zones tactiles avec des icônes plus petites. Le jaune ponctue l’onglet du fil et la création. |
| [Commentaires et clavier](refonte-mobile/avant-apres-clavier.png) | Le titre et le sous-titre occupent deux lignes. Les zéros et les liens de suppression donnent aux actions le même poids que le texte. Le bouton d’envoi attire le regard dès l’ouverture. | Le titre et le compteur disponible partagent une ligne. L’auteur, le badge et la date forment un groupe. Les réponses sont indentées et les options se trouvent sur chaque commentaire. L’accent du bouton d’envoi apparaît quand la saisie peut être envoyée. |
| [Confirmation](refonte-mobile/avant-apres-confirmation.png) | L’alerte Android impose sa couleur et sa typographie au-dessus de la feuille. | Le dialogue TALA utilise un fond sombre et nomme la conséquence de la suppression. Les deux choix restent visibles et un appui sur le fond annule l’action. |

## Essais sur le TECNO CK7n

Même appareil Android aux trois densités, avec des fenêtres d’environ 320 × 711, 360 × 800 et 411 × 914 dp. Les captures montrent les composants TALA dans l’application installée. Un transport local de test a fourni le même clip de référence et des commentaires de démonstration. Le moment de lecture, les avatars et les messages varient entre les prises.

| Parcours | Résultat observé |
| --- | --- |
| [Fil aux trois largeurs](refonte-mobile/formats-fil.png) | Les onglets, la colonne d’actions et la navigation restent visibles. La pause affiche sa commande au centre. Fermer les commentaires rend la main au lecteur. Un balayage vertical à 320 dp passe au clip suivant. |
| [Clavier aux trois largeurs](refonte-mobile/formats-clavier.png) | Le champ et le bouton d’envoi restent au-dessus du clavier. La fermeture du clavier à 320 dp conserve le brouillon et restaure la hauteur initiale de la feuille. |
| [Interactions dans la feuille](refonte-mobile/interactions.png) | Un appui a envoyé le commentaire puis, dans un essai distinct, sa réponse. Le like, le défilement et l’agrandissement de la feuille ont été vérifiés. Un appui sur le fond a annulé la confirmation de suppression. La confirmation suivante a retiré le commentaire et sa réponse. |

Le premier essai a conduit à ramener l’ouverture de la feuille à 68 % de la hauteur et à séparer l’agrandissement temporaire du clavier de la hauteur choisie par le geste. Après la validation, la densité physique et la connexion habituelle à Metro ont été rétablies.

Les 38 tests Jest passent sur 10 suites, avec une régression ciblée sur l’annulation et la confirmation de suppression. TypeScript et le lint ciblé passent.

## Limites observées

- La progression est plus courte puisqu’elle partage la ligne avec le son et les réglages. Le lecteur conserve l’image entière lorsque les proportions du média s’éloignent de celles du cadre, ce qui peut laisser des bandes sur les côtés. Les textes et logos intégrés au clip restent visibles.
- Une discussion courte laisse une zone libre lorsqu’on agrandit la feuille. Le total est affiché lorsque la liste chargée permet de le calculer. Les longues discussions paginées et l’état vide restent à vérifier sur appareil.
- Les essais physiques couvrent Android et les données locales de démonstration. Les écritures sur le backend réel, iOS et TalkBack restent à valider.
