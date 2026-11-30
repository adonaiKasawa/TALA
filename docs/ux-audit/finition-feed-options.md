# Finition du fil mobile

La [planche des trois options](finition-feed/options-horizontal.png) utilise le même plan 16:9, la même pause à 0:00 et les mêmes repères de l’interface à 360 dp. Ce sont des maquettes de comparaison. Les captures de validation sont prises séparément dans l’application.

| Option | Immersion et lisibilité | Coût et formats |
| --- | --- | --- |
| A · Fond noir | Le cadre reste net et les légendes ont un contraste stable. L’écart entre vidéo et navigation demeure visible. | Aucun bitmap de fond et aucun travail de composition supplémentaire. Fonctionne quelle que soit la miniature disponible. |
| B · Image floutée | La scène paraît plus pleine. Les formes claires de la miniature peuvent attirer le regard derrière le nom ou les boutons. | Une image statique évite le deuxième décodeur. Un flou à la taille du viewport peut alourdir le traitement et les surfaces. Le cadrage du fond suit le sujet de la miniature, même si ses proportions diffèrent. |
| C · Ambiance colorée | La couleur relie l’image, la légende et la navigation. Une miniature traitée comme un aplat texturé garde le cadre central prioritaire. | Une miniature de petite taille est agrandie et atténuée. Le fond reste indépendant du format du cadre vidéo. Les vidéos sans miniature et le mode économie utilisent le fond sombre. |

La variante C est retenue. Elle réutilise la miniature autorisée déjà fournie avec la lecture. Un seul arrière-plan est affiché pour la vidéo au premier plan, et la vidéo conserve ses propres proportions. Le bloc créateur reste en bas, avec l’abonnement compact et l’audio de la publication accessible. Le panneau de lecture conserve les commandes existantes. Le fond demeure stable pendant l’ouverture et la fermeture des commentaires.
