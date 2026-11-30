# Studio : stickers, découpe précise et effets

Vérifications locales des 17 et 18 novembre 2026. Ce lot complète le studio existant sur Android et web ; les commentaires et les règles métier de publication restent inchangés.

## Comportements livrés

### Retirer un sticker

Sur Android, toucher un sticker ouvre « Sticker sélectionné », avec réglage de taille et bouton « Supprimer le sticker ». Le nouvel ajout est directement sélectionné. La suppression vise ce calque seulement et entre dans l’historique : Annuler le restaure, Rétablir le retire.

Sur le web, sélectionner le sticker affiche son action de suppression. Suppr ou Retour arrière fonctionne également lorsque sa poignée est sélectionnée. L’action « Terminer » retire la sélection.

### Agrandir et découper

La timeline Android accepte le pincement et les boutons −/＋ jusqu’à 64×. La règle affiche les fractions de seconde au niveau de zoom adapté et ne monte que les graduations visibles. Le zoom suspend la lecture sans déplacer le curseur vers un autre clip à une jonction.

Dans Découper, le ruban de la source se fait défiler ; ses poignées déplacent le début et la fin sans saut lors de la prise en main. Les miniatures existantes sont réutilisées, sans lancer un lecteur par miniature. Le web dispose du même zoom 64× sur le ruban de découpe et de miniatures issues du vrai fichier importé.

Les deux clients proposent des temps **source** à trois décimales, avec boutons ±1 ms. La virgule est acceptée. Le serveur reçoit les temps décimaux existants, sans migration. Un extrait conserve au moins 0,25 s de source.

La vérification Android a révélé que le clavier faisait démonter toute la timeline, donc le champ en cours de saisie. Le mode compact conserve désormais les mêmes champs pendant la frappe et masque seulement les rubans et commandes secondaires. Fermer le clavier restitue la timeline. La validation au clavier suivie d’une perte de focus ne réapplique plus l’ancienne coupe.

**Limite physique :** saisir 1,234 s ne crée pas des images intermédiaires. À 30 images/s, les images disponibles sont espacées d’environ 33,3 ms. Le fichier final suit cette grille ; l’audio et la durée du conteneur peuvent avoir une précision différente.

### Choisir et évaluer les effets

Six catégories séparent les ressources : **Animés, Lumières, Ambiances, Cadres, Textures, Couleur**. Le sélecteur de catégorie reste hors de la liste verticale. Les décors sont montrés sur une miniature de la source, avec un état sélectionné, un réglage d’intensité et une commande de retrait.

Les nouveaux décors commencent à 45 % d’intensité. Les anciens projets gardent leur intensité précédente grâce au défaut compatible de 100 %.

« Comparer sans effets » retire temporairement les VFX, décors et réglages de couleur de l’aperçu ; stickers, texte et dessins sont conservés. Cette comparaison ne modifie pas la recette exportée. « Afficher les effets » restitue l’aperçu composé.

Changer de VFX ou toucher « Rejouer l’effet » repart de son début, y compris depuis un autre clip. Les valeurs initiales placent les flammes et la fumée plus bas dans l’image. L’explosion joue une seule séquence sur la durée choisie ; allonger sa durée ne répète plus artificiellement plusieurs explosions. L’aperçu Android, le web et le graphe FFmpeg appliquent ce principe.

Ce lot réorganise les trois packs animés Unity CC0, les 18 décors et les 105 stickers déjà présents. Il n’ajoute ni suivi de visage ni simulation physique, ni nouveau catalogue commercial. Les licences figurent dans les rapports précédents et `docs/licenses/`.

## Vérifications

| Contrôle | Résultat |
| --- | --- |
| Tests mobiles | 62 tests, 16 suites réussies ; dont zoom à une jonction, validation au clavier, maintien du champ à l’ouverture du clavier et grille à densité fractionnaire |
| Typage mobile | Réussi |
| Tests API ciblés | 15 tests réussis : VFX et graphe de timeline |
| Build API | Réussie |
| Lint web ciblé | Réussi |
| Build web et relance locale | Réussis ; web sur 3000, AuthServer 4000, API 4001 et worker média actif |
| Parcours web sur le serveur relancé | [Rapport automatisé](web-live/validation.json), média réel, services d’identité et publication interceptés ; aperçu de transition rendu par le vrai service FFmpeg |
| Tailles web | 320, 360 et 411 px ; grille cinq/six colonnes |

La comparaison web fige la lecture, vérifie le timestamp et compare les pixels visibles du canvas avant/après restitution. La comparaison utilise les couleurs prémultipliées par l’alpha : les valeurs RGB presque transparentes peuvent varier lors du passage GPU/CPU de Chromium. Le dernier rapport conserve l’écart mesuré.

### Appareil physique

Captures brutes, sans masquage ni montage :

- [Sticker sélectionné et suppression](../tala-transformation/device/098-fire-selected.png).
- [Après suppression](../tala-transformation/device/099-delete-fire-after.png).
- [Après Annuler](../tala-transformation/device/100-restore-fire-after.png).
- [Après Rétablir](../tala-transformation/device/101-delete-fire-again-after.png).
- [Zoom 64× et champs de découpe](../tala-transformation/device/105-zoom-6-after.png).

Le propriétaire a confirmé avoir lui-même modifié son brouillon pendant les essais. La sauvegarde antérieure n’a pas été restaurée et ses changements ont été conservés. Le seul sticker ajouté pour cet essai, Fire, a ensuite été retiré. La tentative de saisie numérique sur le téléphone n’est pas une preuve valide : l’état a changé pendant l’essai. Cette saisie est couverte par les tests de composant, le parcours web et le rendu réel ci-dessous ; une vérification indépendante sur émulateur complète ce lot.

### Émulateur Android, 18 novembre

Medium Phone API 35, Android x86_64, écran 1080 × 2400, application debug mise à jour à partir de l’APK local du 17 novembre. Le binaire initial de l’émulateur datait du 6 novembre et ne produisait pas les miniatures actuelles. La mise à jour a conservé les données. Un compte de vérification local distinct a été créé et confirmé par le parcours normal ; ses identifiants restent dans `.local/`, hors Git. Un vrai média déjà copié depuis le téléphone a été importé par la galerie, sans enregistrement synthétique.

- [Saisie 1,234 s avec clavier et champs visibles](emulator/035-numeric-typed.png).
- [Coupe 1,234 s validée](emulator/036-time-committed.png).
- [Ajustement à 1,235 s](emulator/037-plus-ms.png).
- [Zoom 64×](emulator/zoom-6-after.png).
- [Grille corrigée à six colonnes](emulator/042-grid-rounded.png).
- [Suppression sélectionnée](emulator/044-sticker-selected.png), [sticker retiré](emulator/047-sticker-deleted.png), [retour par Annuler](emulator/049-sticker-restored.png).
- [Clavier avec aperçu conservé](emulator/055-texture-keyboard.png) et [retour au ruban après validation](emulator/056-texture-after-keyboard.png).
- [Décor actif](emulator/063-effects-with.png) et [sans effets](emulator/065-effects-without.png), sur la même image en pause.
- [Flammes appliquées à la vraie vidéo](emulator/071-flame-paused.png), et pas seulement à la carte de catalogue.
- [Brouillon rouvert avec les flammes et le décor](emulator/075-restored-studio.png). La recette enregistrée a été relue après fermeture/réouverture : coupe 1,235–11,123 s et VFX conservés. Ce screenshot illustre la reprise en lecture ; il ne constitue pas une comparaison de cadrage avec les captures en pause.
- [Écrans 320 dp](emulator/effects-320dp.png), [360 dp](emulator/effects-360dp.png) et [411 dp](emulator/effects-411dp.png) ; [contrôle des commandes](emulator/responsive-validation.json). Même émulateur, densité 420, dimensions respectives 840 × 1867, 945 × 2100 et 1080 × 2400 ; lecture en pause, décor Halo Ambre à 45 %. Les dimensions initiales ont ensuite été rétablies.
- [Recette relue dans le brouillon local de vérification](emulator/draft-validation.json) : début 1,235 s, fin 11,123 s, cinq miniatures disponibles, aucun sticker résiduel après Rétablir, décor à 45 % et flammes pendant quatre secondes. Aucune identité ni clé de session n’est incluse dans ce relevé.

Le calcul de largeur des stickers arrondissait les cellules au-dessus de la place disponible sur la densité 2,625 de l’émulateur : une grille annoncée à six colonnes n’en affichait que cinq. Arrondir les cellules vers le bas au pixel physique a corrigé ce débordement, vérifié dans la vraie interface. Ce défaut n’était pas détecté par le seul calcul mathématique initial des tests.

Le lecteur du studio utilise une TextureView constante pendant les changements de panneaux, l’ouverture du clavier et la comparaison des couleurs. Le fil de visionnage conserve sa stratégie de rendu. Ce choix ne constitue pas une amélioration de performance mesurée ; son coût de composition GPU reste à profiler sur les appareils cibles.

### Exports sur une vraie vidéo

Le pipeline MediaProcess a analysé et préparé le fichier réel déjà copié depuis le téléphone. Aucune vidéo synthétique, aucun envoi Mux, aucune publication.

- [Rendus VFX](pipeline-validation.json) : flammes, explosion avec sticker/texte et fumée sur deux clips avec transition. Trois préparations réussies ; scores de qualité de 0,993679 à 0,994534.
- [Découpe source 1,234–3,345 s](trim-validation.json) : durée demandée 2,111 s, conteneur mesuré 2,110998 s, 63 images à 30 images/s ; score de qualité 0,994012.
- [Fichier exporté de la découpe](exports/trim-1.234-3.345.mp4).

Les scores mesurent le contrôle qualité du pipeline pour ces cas précis, pas une équivalence visuelle générale avec CapCut.

## Captures web

- [Découpe 64×](web-live/precision-64x.png).
- [Effets actifs](web-live/effects-with.png) et [comparaison sans effets](web-live/effects-without.png), au même instant.
- [Catégorie Lumières](web-live/catalog-effects.png).
- [320 px](web-live/history-320.png), [360 px](web-live/history-360.png), [411 px](web-live/history-411.png).

## Limites et environnement

La build signale encore une vulnérabilité de la version Next.js installée. Après le rappel de l’outil, la relance identique aboutit ; aucune mise à jour de dépendance n’est incluse dans ce lot. L’avertissement reste à traiter séparément.

Aucune mesure de performance de production nouvelle n’a été réalisée ici. Les captures Android debug ne permettent pas de conclure sur les performances finales du décodeur ou du studio. iOS reste à valider.

Les tests web se lancent avec `web/test/studio-history.mjs`, une origine locale, `TALA_REAL_MEDIA` pointant vers une vidéo réelle et `TALA_QA_REAL_TRANSITION=1`. Les résultats sont écrits dans `TALA_QA_OUTPUT`. La validation d’export se relance avec `scripts/research/validate-studio-tools.cjs` selon ses paramètres locaux ; le contrôle Android vise explicitement `emulator-5554` dans `scripts/research/studio-emulator.cjs` et ne bascule jamais vers le téléphone.
