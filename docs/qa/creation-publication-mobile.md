# Création et publication vidéo sur Android

Essai manuel sur un TECNO CK7n avec le client TALA et l’API de développement locale. Le journal contient 276 captures prises après les clics, les gestes et les changements d’état observés. Deux montages ont été publiés en privé et vérifiés par l’API. La création a été essayée avec la caméra et avec deux vidéos synthétiques importées. Les prises caméra ont uniquement servi à vérifier l’enregistrement et le passage au montage. [Journal chronologique des actions et captures](creation-publication-journal.md) · [Planche du parcours](creation-mobile/parcours.jpg)

## Ce qui se passe à l’écran

| Partie | Réaction observée | Captures |
| --- | --- | --- |
| Accès et autorisations | En session invitée, Créer amène à la connexion. Avec la session de test, Créer ouvre la caméra. Android demande la caméra puis le microphone. | [Invité](creation-mobile/001.jpg) · [Caméra](creation-mobile/002.jpg) · [Micro](creation-mobile/003.jpg) |
| Réglages caméra | Le bouton d’objectif change l’aperçu. La durée sélectionnée, les effets et le mode Sans son changent d’état. Le minuteur affiche 3 s ou 10 s et peut revenir à l’état désactivé. | [Effet](creation-mobile/015.jpg) · [Son coupé](creation-mobile/018.jpg) · [Minuteur](creation-mobile/021.jpg) |
| Prises et brouillon | La limite met fin à la première prise. Un arrêt manuel ajoute la suivante. Annuler la prise fait redescendre le compteur. Monter ouvre l’éditeur. Fermer puis Reprendre retrouve le brouillon de la session. | [Première prise](creation-mobile/024.jpg) · [Annulation](creation-mobile/029.jpg) · [Montage](creation-mobile/032.jpg) · [Brouillon](creation-mobile/034.jpg) |
| Import Android | Le raccourci Téléchargements a indiqué le dossier vide. Le stockage interne a affiché les fichiers du même dossier, puis l’éditeur a ouvert la mire de 12 s. | [Dossier vide](creation-mobile/044.jpg) · [Médias visibles](creation-mobile/048.jpg) · [Éditeur](creation-mobile/049.jpg) |
| Texte, stickers et dessin | Valider depuis l’en-tête ajoute le calque. Le déplacement change sa position. Le cœur apparaît sur la vidéo. Dessiner ajoute un trait, Annuler retire le dernier et Effacer les retire tous. | [Texte](creation-mobile/082.jpg) · [Sticker](creation-mobile/085.jpg) · [Dessin](creation-mobile/093.jpg) |
| Effets et cadrage | Les filtres, la correction couleur et les modèles changent l’aperçu. Les rapports 16:9, 1:1 et 9:16 se sélectionnent. Le zoom et le point de cadrage réagissent aux commandes. | [Correction](creation-mobile/100.jpg) · [Carré noir et blanc](creation-mobile/106.jpg) · [Cadrage](creation-mobile/112.jpg) |
| Découpe et lecture | Un geste trop près des bords déclenche Retour sur le TECNO. En partant à l’intérieur, la découpe change les bornes. La vitesse change la durée, le bouton Son change d’état et la couverture peut prendre l’image courante. | [Brouillon après Retour](creation-mobile/122.jpg) · [Découpe](creation-mobile/126.jpg) · [Vitesse](creation-mobile/131.jpg) · [Couverture](creation-mobile/138.jpg) |
| Séquences | La sélection multiple importe les deux fichiers. Leur ordre peut être changé puis rétabli. Supprimer un clip le retire du brouillon. Ajouter le réimporte. Un défilement supplémentaire est nécessaire pour atteindre le fondu enchaîné. | [Import multiple](creation-mobile/195.jpg) · [Ordre](creation-mobile/198.jpg) · [Suppression](creation-mobile/258.jpg) · [Fondu sélectionné](creation-mobile/266.jpg) |
| Style du texte | Le texte Publication QA est validé en jaune, en grand corps et avec un fond sombre. Il apparaît dans le fichier final sur les deux séquences. | [Choix de style](creation-mobile/213.jpg) · [Calque validé](creation-mobile/214.jpg) |
| Détails et couverture | Le titre et la légende sont conservés. Les trois choix de visibilité changent la sélection. Moi uniquement est choisi avant l’envoi. La sélection d’un JPEG fournit une couverture personnalisée. | [Visibilité privée](creation-mobile/223.jpg) · [Couverture personnalisée](creation-mobile/231.jpg) |
| Défis | Le chargement répond Aucun défi actif pour le moment. La publication reste sans défi. | [Réponse de la liste](creation-mobile/233.jpg) |
| Publication | L’envoi est suivi de la préparation, puis Mes vidéos confirme que la vidéo privée est prête. | [Préparation](creation-mobile/236.jpg) · [Vidéo prête](creation-mobile/238.jpg) |
| Gestion | Le montage publié se lit. Actualiser renouvelle la lecture. Retirer de la publication change l’action en Publier. La republication fonctionne. Annuler la confirmation de suppression conserve la vidéo. | [Lecture](creation-mobile/241.jpg) · [Retrait](creation-mobile/244.jpg) · [Republication](creation-mobile/245.jpg) · [Annulation](creation-mobile/247.jpg) |
| Suspension et reprise | Sur le deuxième envoi, Continuer plus tard suspend le suivi et laisse le brouillon sur le serveur. Reprendre la publication repart de cet envoi. Le traitement se termine et la vidéo est publiée en privé. | [Suspension](creation-mobile/274.jpg) · [Reprise](creation-mobile/275.jpg) · [Résultat](creation-mobile/276.jpg) |

## Résultat contrôlé sur le backend

Le premier montage associe les clips de 12 et 8 secondes avec une coupe franche. Le backend confirme 1 358 786 octets reçus sur 1 358 786 attendus, un état publié, une visibilité privée et une sortie H.264/AAC de 360 × 640 pixels à 30 images/s. Le fichier dure 20 secondes. Le texte, son fond sombre et le sticker sont présents sur les deux clips. La couverture personnalisée est disponible.

Le propriétaire obtient une réponse 200 pour les informations de lecture et le fichier. Le même accès sans session répond 404. L’API a successivement indiqué envoi, file d’attente, analyse, optimisation, prêt et publié.

Le deuxième export utilise effectivement `dissolve`. La durée du montage est de 19,75 secondes avec le chevauchement de 0,25 seconde entre les deux clips. FFprobe mesure 19,766667 secondes pour le conteneur encodé H.264/AAC. Il est également publié en privé, lisible par le propriétaire et inaccessible sans session. La suspension et la reprise ont utilisé ce même brouillon, sans créer une deuxième entrée pour l’envoi.

## Points qui restent à distinguer

Le formulaire Derniers détails affiche 8 secondes pour le clip courant alors que le montage publié en dure 20. Cette indication peut faire sous-estimer la durée de la séquence complète.

Le premier clic sur Fondu enchaîné visait une commande encore sous le panneau visible. Il n’a pas changé la sélection et l’export a gardé la coupe franche. Lors de l’essai suivant, un défilement supplémentaire a rendu le bouton accessible et son état sélectionné a été vérifié.

Les gestes de découpe démarrés trop près des côtés entrent en concurrence avec Retour sur ce TECNO. Les mêmes gestes réalisés depuis l’intérieur de la piste changent les bornes.

Les essais couvrent Android avec des vidéos courtes et le traitement local. Les enregistrements de 60 s et 3 min n’ont pas été réalisés intégralement, les limites correspondantes ont été sélectionnées. Les vidéos longues, la diffusion Mux, les échecs réseau prolongés, la suppression unitaire des calques et des textes minutés, les limites de taille et l’association à un défi actif restent à tester. Les captures caméra et les écrans du sélecteur contenant des médias personnels sont masqués.

## Interruption pendant l’essai

Le premier paquet de test s’est arrêté pendant le renouvellement natif de la session avec l’AuthServer local en HTTP. Le journal Android a indiqué que cette configuration de renouvellement exigeait HTTPS. Android a remis l’application habituelle au premier plan et une partie des gestes d’édition l’a atteinte avant l’arrêt de l’essai. Aucun envoi n’a été lancé durant cet intervalle. Le parcours a repris dans le paquet isolé avec une vérification de l’application au premier plan et des jetons de test renouvelés côté serveur local. Les captures du journal signalent cet intervalle.

Les deux vidéos, leurs fichiers, le profil et le compte QA ont été retirés après vérification. Le paquet Android de test et son tunnel USB temporaire ont également été retirés. Les services locaux utilisés par l’application habituelle sont conservés.
