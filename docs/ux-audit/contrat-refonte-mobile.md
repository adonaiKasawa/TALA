# TALA mobile · Contrat de refonte visuelle

## Ce que montrent les captures

- **01 → 06 et 17.** Le bandeau opaque a disparu, mais les trois onglets occupent toujours chacun un tiers de la largeur utile. La capsule de lecture flotte sur une deuxième ligne. En bas, le créateur, le titre, le hashtag et le son s’empilent avec des zones tactiles qui agrandissent la légende. La navigation répète deux signaux jaunes forts pour Accueil et Créer.
- **07, 09, 10 et 12.** La poignée haute, le sous-titre répétitif et les marges du titre consomment le haut de la feuille. Les lignes courtes prennent presque la même place qu’un long commentaire. Les « 0 » attirent autant l’œil que les likes réels. Chaque lien rose « Supprimer » concurrence la conversation. Le bouton d’envoi jaune est l’élément dominant même quand le champ est vide.
- **11.** La confirmation système introduit son propre gris, ses boutons turquoise et un libellé générique. Le lien entre la ligne choisie et l’action de suppression est faible.
- **13 et 15.** Sur 320 dp, la colonne d’actions et la légende se disputent la largeur. Sur 411 dp, les éléments s’écartent sans gagner de hiérarchie. Le texte, les logos et le cœur déjà présents dans la vidéo appartiennent au média et se retrouvent dans les comparaisons à image équivalente.

## Fil vidéo

| Zone | Contrat |
| --- | --- |
| Hiérarchie | Image en premier, créateur et texte en second, commandes de lecture au pied de l’image. Trois destinations de fil sur une ligne à gauche, options du fil à droite. |
| En-tête | Une ligne de 48 dp, gouttières de 12 à 16 dp. Typographie 13 dp, libellés à largeur naturelle, indicateur jaune court de 16 × 2 dp. Dégradé sous l’en-tête, sans panneau derrière chaque onglet. |
| Pied de lecture | Une ligne de 44 dp. Progression extensible à gauche, son et réglages à droite. Piste de 2 dp, repère clair, cibles de 44 dp. Les réglages avancés s’ouvrent au-dessus de cette ligne. |
| Légende | Alignée à 16 dp du bord. Nom 15/20, titre 14/19, description 13/18 avec contraste stable. Son d’origine en ligne courte. Deux lignes de description à l’état replié, détails et liens accessibles à la demande. |
| Actions | Rail de 44 dp à droite, portrait de 36 dp, icônes de 21 à 23 dp. Compteur uniquement si une valeur positive existe. Le jaune signale une action active ou un abonnement disponible. |
| Navigation basse | Variante réservée au fil. Cinq cibles d’au moins 48 dp de haut, icônes de 21 dp et libellés de 10 dp. Créer garde son repère de marque, Accueil actif devient blanc. Les zones sûres restent prises en compte. |
| Vidéo | Surface continue derrière les contrôles. Remplissage du cadre uniquement si le ratio du short est assez proche du viewport pour limiter la coupe à 8 % environ. Formats larges et sources plus éloignées affichés intégralement. |

## Commentaires et confirmations

| Zone | Contrat |
| --- | --- |
| Feuille | Position basse à 68 % de la hauteur pour garder le contexte vidéo, avec un état agrandi plafonné à 94 %. Le clavier utilise l’espace disponible et la fermeture du clavier rétablit la hauteur choisie. Poignée de 30 × 3 dp dans une bande de 20 dp. Titre 16/21 sur une ligne de 44 dp, fermeture de 44 dp. Compteur discret lorsque toute la liste est chargée et qu’elle contient au moins un commentaire. |
| Rangées | Marges de 16 dp. Avatar de 30 dp, réponse à 24 dp. Auteur 13/18, date 11/16, corps 14/20. Le créateur est identifié par un libellé sobre. Les séparateurs commencent dans la colonne de texte. |
| Actions et réponses | Cœur de 16 dp dans une cible de 44 dp, contour au repos et compteur positif. Répondre et plier le fil partagent la ligne secondaire. Les réponses gardent un retrait et un guide vertical. Une action « Plus » ouvre le menu de la ligne autorisée à la suppression. |
| Composer | Champ à fond surélevé et bord léger, hauteur minimale de 42 dp. Flèche de 18 dp dans une cible de 44 dp. Un brouillon saisissable reste lisible lorsque le bouton est désactivé. Le jaune n’apparaît à l’envoi que si le texte est prêt. Conserver SheetPressable et le calcul de l’inset clavier. |
| États | Chargement calme, état vide avec une invitation et une action de saisie, erreur et nouvelle tentative. La mise en page garde la liste défilante au-dessus du composer aux trois largeurs. |
| Confirmation | Même fenêtre native que la feuille. Carte centrée, largeur `viewport - 48 dp`, plafonnée à 340 dp. Surface sombre, titre 18/24, texte secondaire 14/20. « Annuler » et « Supprimer » sur cibles de 44 dp. Backdrop et retour Android annulent. Le contenu en dessous est isolé des appuis et de l’accessibilité. |

## Validation attendue

Comparer à 320, 360 et 411 dp sur l’appareil connecté. Vérifier le fil, la feuille repliée et agrandie, le clavier, le premier appui d’envoi, une réponse, un like, l’annulation et la confirmation de suppression, puis la reprise de lecture. Les données de test restent isolées de celles du compte.
