# Interactions observées — session Android de référence

## Actualisation du 12 novembre : vidéos réelles et captures natives

Les nouveaux parcours sont détaillés dans [la session CapCut sur vidéos réelles](real-media-session-20261112.md) et [la session caméra TikTok](tiktok-camera-session-20261112.md), avec le [catalogue chargé de filtres](camera-filters.md). Les preuves de cette passe sont des PNG ADB natifs sans masque ni annotation ; leur [manifeste](metadata/native-captures-20261112.json) vérifie l’égalité avec les octets capturés.

Les comportements supplémentaires confirmés comprennent le repli automatique des panneaux CapCut après certaines sélections, l’annulation du script TikTok sans conservation du texte, la composition Intro/Sortie/Boucle du texte, l’intensité Lumineux lue à 30 puis 80 et la synchronisation automatique des onglets lors du défilement du carrousel de filtres. Les gestes non confirmés et les coordonnées devenues obsolètes restent signalés dans le journal. Le [MP4 CapCut réel](metadata/capcut-real-export-20261112.json) est créé et décodé, sans déclaration de fidélité temporelle parfaite de tous les effets.

Les sections ci-dessous conservent le périmètre historique du 11 novembre et ses JPEG. Les nouvelles observations ne sont pas ajoutées rétrospectivement à cette ancienne plage.

État de lecture : 11 novembre 2026, événements **CAPCUT-0014 à CAPCUT-0039**. Application relevée dans le journal : **CapCut 19.7.0**. Sources : index structuré de la passe actuelle et captures avant/après des projets synthétiques. Les images legacy ne servent pas de preuve d’exécution de cette passe.

Les événements antérieurs à CAPCUT-0014 contiennent des écrans de sélection ou de compte qui ne sont pas reproduits ici. La preuve d’import citée commence par l’état **après** CAPCUT-0014. Les liens ci-dessous visent les JPEG publics préparés après revue ; aucune brute privée n’est liée.

## Convention de vérification

**Visible** signifie qu’un libellé ou contrôle apparaît dans l’état capturé. **Ouvert** signifie qu’une action a donné accès au panneau montré. **Sélection observée** signifie qu’un choix et sa réaction d’aperçu sont visibles après l’appui. Aucune de ces mentions ne signifie que l’export, l’annulation, tous les paramètres ou toute une famille ont été testés.

Certaines premières lignes du journal portent `verification: tested` pour une sélection simple. Ici leur portée est explicitement limitée à l’action décrite. Une famille comme Masque reste partiellement explorée tant que réglages, validation, annulation et export ne sont pas tous vérifiés.

## Import et entrée dans la timeline

| Action réelle | Réaction attestée | Preuve | Limite de la conclusion |
| --- | --- | --- | --- |
| Confirmation de l’ajout par appui calibré sur l’action d’import | L’aperçu de la mire synthétique verticale est présent ; un bandeau **Chargement…** reste affiché. | [CAPCUT-0014 après](screenshots/CAPCUT-0014-AFTER.jpg) | L’image de la galerie précédente n’est pas reproduite. Aucun temps de chargement ne peut être calculé. |
| Observation du projet après l’import | Vignettes de timeline, tête de lecture à 00:00 et temps total affiché **00:16**. Accès audio, texte, effets et superposition. | [CAPCUT-0015 après](screenshots/CAPCUT-0015-AFTER.jpg) | Le journal opérateur identifie deux sources synthétiques et une fin automatique. L’affichage n’est pas une mesure FFprobe ni une preuve de durée d’export. |
| Appui sur **Éditer** depuis la toolbar principale | Un clip est bordé de blanc, une durée **6.0s** est visible, le média a un contour de sélection et la toolbar devient contextuelle. | [Avant](screenshots/CAPCUT-0016-BEFORE.jpg) · [Après](screenshots/CAPCUT-0016-AFTER.jpg) | La sélection n’établit pas qu’un split, trim ou keyframe a été appliqué. |

Le playhead reste visuellement central dans la zone temporelle. La piste principale comporte les vignettes du clip, une poignée de sélection claire et une action plus. Des lignes séparées permettent l’ajout de contenu audio et de texte. La barre de transport reste entre aperçu et timeline, tandis que les outils contextuels sont au bas de l’écran. Ces observations décrivent la composition ; les gestes de scrubbing, zoom et réorganisation ne sont pas validés par ces trois événements.

## Toolbar contextuelle de clip

La passe a fait défiler la bande inférieure horizontalement. Les commandes ci-dessous ont été **révélées**, et non toutes ouvertes.

| Étape | Geste journalisé | Libellés du groupe visibles dans les preuves | Preuve |
| --- | --- | --- | --- |
| Première page | Appui **Éditer** | Diviser, Volume, Animations, Effets, Supprimer ; Vitesse à l’extrémité | [CAPCUT-0016](screenshots/CAPCUT-0016-AFTER.jpg) |
| Suite 1 | Glissement vers la gauche, de 900,2255 à 240,2255 | Supprimer, Vitesse, Rythmes, Recadrer, Dupliquer ; Remplacer révélé à l’extrémité | [CAPCUT-0017](screenshots/CAPCUT-0017-AFTER.jpg) |
| Suite 2 | Glissement de 950,2260 à 260,2260 | Remplacer, Superposition, Ajuster, Filtres, Retouche | [CAPCUT-0018](screenshots/CAPCUT-0018-AFTER.jpg) |
| Suite 3 | Même direction de glissement | Retouche, Supprimer l’arrière-plan, Contact oculaire, Ajout de lumière, Opacité ; Flou de mouvement révélé | [CAPCUT-0019](screenshots/CAPCUT-0019-AFTER.jpg) |
| Suite 4 | Même direction de glissement | Flou de mouvement, Transformer, Recadrage automatique, Stabiliser ; Extraire le contenu audio révélé | [CAPCUT-0020](screenshots/CAPCUT-0020-AFTER.jpg) |
| Suite 5 | Même direction de glissement | Extraire le contenu audio, Isolation de la voix, Réduire le bruit, Effets audio ; Améliorer la voix révélé | [CAPCUT-0021](screenshots/CAPCUT-0021-AFTER.jpg) |
| Suite 6 | Même direction de glissement | Améliorer la voix, Geler, Inverser, Masque, Dissocier | [CAPCUT-0022](screenshots/CAPCUT-0022-AFTER.jpg) |
| Nouvelle tentative vers la gauche | Même direction de glissement | Même groupe final que dans l’étape précédente | [CAPCUT-0023](screenshots/CAPCUT-0023-AFTER.jpg) |

Les coordonnées sont des **pixels de l’appareil de cette passe**, pas un contrat de coordonnées pour un autre écran. Les 400/450 ms présents dans les commandes de swipe sont la durée d’injection choisie par le script, pas une mesure de durée d’animation ou de latence UI.

Les deux derniers états ont le même groupe de libellés. Ils fournissent un critère d’arrêt pour cette **bande d’outils, ce clip et cet état**. Ils ne démontrent pas la fin de tous les catalogues CapCut, ni l’absence d’options dans d’autres contextes.

## Masques : sélection et accès aux paramètres

| Action réelle | État après action | Portée vérifiée | Preuve |
| --- | --- | --- | --- |
| Appui **Masque** | Panneau de formes ; Aucun(e), Horizontal, Mettre en miroir, Cercle, Rectangle ; action Inverser et coche de confirmation | Ouverture du panneau | [CAPCUT-0024](screenshots/CAPCUT-0024-AFTER.jpg) |
| Appui **Horizontal** | Contour sur Horizontal, accès **Ajuster**, séparation horizontale jaune ; une partie de la mire est masquée par du noir | Sélection et réaction visuelle de l’aperçu uniquement | [Avant](screenshots/CAPCUT-0025-BEFORE.jpg) · [Après](screenshots/CAPCUT-0025-AFTER.jpg) |
| Appui **Cercle** | Fenêtre circulaire de mire sur fond noir, contour jaune et poignées visuelles | Sélection et réaction visuelle uniquement | [CAPCUT-0026](screenshots/CAPCUT-0026-AFTER.jpg) |
| Appui **Rectangle** | Fenêtre rectangulaire de mire sur fond noir, contour jaune et poignées | Sélection et réaction visuelle uniquement | [CAPCUT-0027](screenshots/CAPCUT-0027-AFTER.jpg) |
| Défilement horizontal des formes | **Cœur** et **Étoiles** sont révélés | Formes identifiées ; leur présence ne vaut pas application | [CAPCUT-0028](screenshots/CAPCUT-0028-AFTER.jpg) |
| Appui **Cœur** puis **Étoiles** | La forme choisie porte le contour et affiche **Ajuster** ; l’aperçu étoilé est visible dans le second état | Sélections ouvertes ; paramètres et export encore distincts | [CAPCUT-0029](screenshots/CAPCUT-0029-AFTER.jpg) · [CAPCUT-0030](screenshots/CAPCUT-0030-AFTER.jpg) |
| Appui **Ajuster** sur Étoiles | Panneau comportant **Position**, **Taille**, **Pivoter**, **Adoucir**. Position est affiché avec **Axe X = 0**, **Axe Y = 0**, deux règles graduées et **Réinitialiser** | Accès au réglage Position et lecture des valeurs initiales | [CAPCUT-0031](screenshots/CAPCUT-0031-AFTER.jpg) |

### Position et réinitialisation effectivement exécutées

| Étape | Action / résultat précis | Preuve |
| --- | --- | --- |
| Réglage Position | Glissement de la règle Axe X ; la valeur affichée passe de **0 à 15**, tandis qu’Axe Y reste **0**. L’aperçu se déplace. Aucune unité ni borne maximale n’est déduite. | [CAPCUT-0032](screenshots/CAPCUT-0032-AFTER.jpg) |
| Demande de remise à zéro | Appui **Réinitialiser** → boîte **Réinitialiser tous les ajustements sur le masque ?**, avec **Confirmer** et **Annuler**. | [CAPCUT-0033](screenshots/CAPCUT-0033-AFTER.jpg) |
| Annulation de la remise à zéro | Appui **Annuler** → retour au réglage avec **Axe X = 15**, **Axe Y = 0**. Le réglage personnalisé est conservé. | [CAPCUT-0034](screenshots/CAPCUT-0034-AFTER.jpg) |
| Réouverture de la demande | Appui Réinitialiser → même confirmation | [CAPCUT-0035](screenshots/CAPCUT-0035-AFTER.jpg) |
| Confirmation | Appui **Confirmer** → **Axe X = 0**, **Axe Y = 0** dans le panneau | [CAPCUT-0036](screenshots/CAPCUT-0036-AFTER.jpg) |
| Accès Taille | Appui **Taille** → **Axe X = 50**, **Axe Y = 28** visibles ; aucune variation exécutée à cette étape | [CAPCUT-0037](screenshots/CAPCUT-0037-AFTER.jpg) |
| Accès Pivoter | Appui **Pivoter** → valeur **0°** et règle ; aucune rotation appliquée à cette étape | [CAPCUT-0038](screenshots/CAPCUT-0038-AFTER.jpg) |
| Accès Adoucir | Appui **Adoucir** → valeur **0** et règle ; aucune intensité appliquée à cette étape | [CAPCUT-0039](screenshots/CAPCUT-0039-AFTER.jpg) |

La remise à zéro est donc un parcours à deux issues : demander n’est pas encore réinitialiser ; Annuler conserve la valeur, Confirmer revient à zéro dans le scénario exécuté. Ce test porte sur les axes de Position observés, pas sur toutes les propriétés de toutes les formes.

L’[enregistrement CAPCUT-MASK-POSITION-001](screen-recordings/CAPCUT-MASK-POSITION-001.mp4) montre le panneau Position initial, son changement d’Axe X et l’ouverture de la confirmation de réinitialisation. Il ne contient pas les étapes ultérieures Annuler/Confirmer de CAPCUT-0034 à 0036. Il n’affiche pas les points de contact tactiles ; aucune latence toucher → rendu n’en est déduite. Les caractéristiques réelles du fichier sont consignées dans le benchmark.

Les poignées de l’aperçu existent visuellement, mais leurs fonctions ne sont pas inférées de leurs seules icônes. À cette coupure de journal, leur manipulation, les plages complètes des règles, Inverser, la coche finale du masque, Retour Android et la fidélité à l’export ne sont pas déclarés validés. Les onglets Taille, Pivoter et Adoucir ont été ouverts, sans que leur simple ouverture valide leurs paramètres ou leur rendu exporté.

## Règles d’automatisation tirées des preuves actuelles

- Les libellés de toolbar partagent souvent un même ID générique. Le sélecteur doit combiner texte, contexte et visibilité effective ; un nœud situé sous un panneau ou hors largeur n’est pas une cible valide.
- Une légende à l’extrémité d’une toolbar doit être ramenée à l’intérieur de l’écran avant l’appui. Le scroll qui la révèle est documenté séparément de son ouverture.
- **Inverser** existe dans le menu de clip et dans le panneau Masque. Le contexte et l’ID du contrôle courant doivent les distinguer.
- Après un clic de sélection, confirmer à la fois le contour de la tuile et la réaction d’aperçu. Un résultat `error: null` du script ne suffit pas à prouver l’action fonctionnelle attendue.
- Dédupliquer les pages identiques par groupes de contrôles et contexte. Des changements de barre système ne constituent pas de nouvelles pages de catalogue.

## Exigences TALA proposées à partir de cette passe

Ces points sont des exigences de conception, pas une déclaration d’implémentation terminée.

| Référence observée | Exigence indépendante pour TALA | Test nécessaire |
| --- | --- | --- |
| Sélection de clip donnant une toolbar dédiée | Conserver la sélection, les outils pertinents et une indication de durée locale distincte du total du projet | Changer de clip puis revenir, sans perdre ses coupes ou les réglages globaux |
| Défilement des outils sans disparition du média et de la timeline | Réserver la zone basse aux réglages contextuels ; préserver le repère temporel pendant la navigation | Longue toolbar, petit écran, retour, interruption et clavier |
| Sélection de forme produisant un contour et un aperçu | Représenter explicitement la forme active et les réglages réellement pris en charge | Comparer sélectionner, réinitialiser, valider, annuler et export |
| Règles de position avec valeurs numériques visibles | Fournir une manipulation visuelle et une valeur accessible, en conservant une convention de coordonnées explicite | Bornes, zéro, remise à zéro et cohérence après changement de ratio |

Aucune durée d’ouverture, easing, latence tactile, fluidité ou performance de décodeur n’est spécifiée à partir de captures fixes. Ces propriétés exigent des preuves temporelles dans [performance-benchmark.md](performance-benchmark.md).

La caméra TikTok et ses interactions ne figurent pas encore dans la plage d’événements étudiée ici. Les captures legacy du hub Créer ne servent pas à combler ce manque.
