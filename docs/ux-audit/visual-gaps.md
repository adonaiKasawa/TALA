# TALA mobile — écarts visuels et causes racines

Chaque écart ci-dessous est fondé sur une observation réelle du feed ou des commentaires sur appareil. Les mesures en dp proviennent des dumps `uiautomator` et des captures listées dans `current-state.md`.

## Synthèse priorisée

| # | Écart | Gravité | Zone |
| --- | --- | --- | --- |
| G1 | Bandeau haut plat avec arête horizontale sur la vidéo | Haute | Feed |
| G2 | Onglets de largeurs inégales, soulignement pleine largeur | Haute | Feed |
| G3 | Deux contrôles flottants isolés + doublon d'icône engrenage | Haute | Feed |
| G4 | Hiérarchie de légende plate : créateur et titre en 16/700 | Haute | Feed |
| G5 | Voile de légende trop haut et trop opaque | Moyenne | Feed |
| G6 | Écart de 32 dp avatar → J'aime, contre 6 dp ailleurs | Moyenne | Feed |
| G7 | Icône de pause à 42 % / 42 %, visiblement hors centre | Haute | Feed |
| G8 | Progression peu lisible, piste et remplissage confondus | Basse | Feed |
| G9 | Glyphes texte « × » et « ↑ » hors famille d'icônes | Haute | Commentaires |
| G10 | Composeur rectangulaire + cercle, formes et alignements incohérents | Moyenne | Commentaires |
| G11 | Rangées de commentaires sans séparateur, rythme vertical irrégulier | Moyenne | Commentaires |
| G12 | Cibles d'action de 44 dp qui créent 24 dp de vide entre les lignes | Moyenne | Commentaires |
| G13 | Premier appui d'envoi perdu quand le clavier est ouvert | Critique | Commentaires |
| G14 | Barre dorée de 16 × 2 dp au-dessus de l'onglet actif de la navigation | Basse | Shell partagé |
| G15 | Titres de vidéos numériques (« 1000278036 ») | Donnée | Contenu |

**État au 09/11/2026.** G1 à G14 ont été corrigés dans le périmètre feed + commentaires (G14 par retrait du trait, sans autre modification du composant partagé). G15 reste une donnée backend, hors correction UI. Les preuves avant/après, les décisions associées et le détail des vérifications figurent dans `design-decisions.md` et `validation-report.md`.

## Détail des écarts

### G1 — Le bandeau haut est une bande opaque à arête franche

**Observation.** Le fond du bandeau est `rgba(8,9,10,0.58)` sur toute la largeur, avec une arête horizontale nette à 88 dp du haut de l'écran. Sur une vidéo claire, cette arête coupe l'image en deux et le texte des onglets perd du contraste quand la scène est lumineuse.

**Preuve.** `before/feed-large-411dp.png`, `before/feed-small-320dp.png` ; style `feedStyles.toolbar` dans `mobile/src/feed/styles.ts:9`.

**Cause racine.** Le chrome est traité comme un bloc solide au lieu d'un dégradé de protection. Aucun token de chrome superposé n'existe.

**Direction.** Dégradé vertical transparent → noir derrière les onglets, sans arête, plus un fond solide uniquement quand un panneau de préférences est ouvert.

### G2 — Les onglets n'ont pas de rythme commun

**Observation.** Les trois libellés sont posés en largeur de contenu : 72,7 / 97,3 / 57,7 dp. Le soulignement actif fait toute la largeur de l'onglet (2 dp de haut), ce qui ressemble à un onglet de navigateur. Le groupe est centré, mais l'icône d'options est collée à sa droite, créant un déséquilibre visuel à droite.

**Preuve.** Bornes `[133,120]–[351,252]`, `[351,120]–[643,252]`, `[643,120]–[816,252]` dans `before/feed-ui.xml` ; `feedStyles.tab` et `.selected` dans `mobile/src/feed/styles.ts:39`.

**Cause racine.** Pas de grille de navigation : chaque onglet se dimensionne sur son texte.

**Direction.** Trois onglets de largeur égale (`flex: 1`) dans l'espace restant après l'action d'options, libellés 13/600, indicateur court de 20 × 3 dp centré sous le libellé actif.

### G3 — Deux contrôles flottants isolés et un doublon sémantique

**Observation.** Le son et les réglages de lecture sont deux cercles de 44 dp empilés à 8 dp l'un de l'autre, en haut à droite. Ils ne partagent ni la même forme ni le même alignement que la colonne sociale (48 dp d'avatar, 46 dp de boutons). L'icône d'options du fil utilise aussi un engrenage : deux engrenages différents ouvrent deux panneaux différents, sans distinction visuelle.

**Preuve.** Boutons `[912,300]–[1044,432]` et `[912,456]–[1044,588]` ; options du fil `[816,120]–[948,252]` ; `styles.settingsAnchor` et `settingsToggle` dans `mobile/src/feed/styles.ts:210`.

**Cause racine.** Les contrôles du lecteur ont été ajoutés en surcouche, sans les rattacher au système de formes ni au vocabulaire d'icônes.

**Direction.** Un seul groupe utilitaire compact (capsule de 44 dp de haut, deux zones de 44 dp, séparateur fin, fond translucide et bord discret). L'engrenage reste réservé aux options du fil ; les réglages de lecture utilisent une icône de réglages fins (sliders).

### G4 — La légende n'a pas de hiérarchie

**Observation.** `@mbulaa` et `1000278036` sont tous deux en 16/700, avec 13,3 dp d'écart. Le titre, souvent une donnée peu lisible, a autant de poids que l'identité du créateur. La description est en 13/20 et le son en 12. La légende lit donc comme trois blocs de même importance, puis un bloc secondaire.

**Preuve.** Textes `[48,1677]–[840,1742]` et `[48,1782]–[840,1847]` ; `feedStyles.title` dans `mobile/src/feed/styles.ts:202` ; `FeedCard.tsx:150-153`.

**Cause racine.** Une seule variable de style (`title`) est réutilisée pour deux niveaux sémantiques distincts.

**Direction.** Trois niveaux explicites : créateur 15/700, titre 14/500 à 92 % d'opacité, description 13/19 à 86 %, son 12 à 70 %. Des écarts verticaux réguliers de 4 dp, pas d'espace mort de cible tactile.

### G5 — Le voile inférieur est trop haut et trop dense

**Observation.** Le voile de légende couvre 58 % de la hauteur de la carte (404 dp sur 696 dp) avec une opacité finale de 0,78. Il assombrit une grande partie de l'image et masque le contenu central, alors que la légende n'occupe que les 136 derniers dp.

**Preuve.** `feedStyles.captionShade` dans `mobile/src/feed/styles.ts:71` ; `FeedCard.tsx:132-142`.

**Cause racine.** Le voile est dimensionné en pourcentage arbitraire, sans lien avec la hauteur réelle de la légende.

**Direction.** Voile de 52 % avec trois arrêts (0 → 0,55 → 0,82) pour accompagner la légende sans aplatir la vidéo.

### G6 — L'écart avatar → J'aime est réservé même sans badge

**Observation.** L'avatar mesure 48 dp, son conteneur 72 dp (réservation du badge d'abonnement). Sur une vidéo dont l'utilisateur est propriétaire, aucun badge n'est rendu, mais l'espace reste : 32 dp entre l'avatar et J'aime, contre 6 dp entre les autres icônes.

**Preuve.** Avatar `[894,963]–[1038,1107]`, J'aime `[897,1203]–[1035,1379]` ; `feedStyles.creatorAvatarStack` dans `mobile/src/feed/styles.ts:108` ; `SocialActions.tsx:104-131`.

**Cause racine.** La place du badge est réservée par la hauteur du conteneur au lieu d'être superposée à l'avatar.

**Direction.** Conteneur de 52 dp, badge superposé au bord inférieur droit, `marginBottom` de 6 dp, hauteur supplémentaire uniquement quand l'état « Demandé » est affiché.

### G7 — L'icône de pause est hors centre

**Observation.** L'icône de reprise est rendue à `top: 42%` et `left: 42%`, sans tenir compte de sa propre taille. Sur 360 × 696 dp, son centre est décalé d'environ 29 dp à gauche et 56 dp en haut par rapport au centre de la vidéo. La capture en pause le montre immédiatement.

**Preuve.** `before/feed-paused2.png` ; `feedStyles.gestureFeedback` dans `mobile/src/feed/styles.ts:186` ; `FeedPlayer.tsx:310-314`.

**Cause racine.** Position en pourcentage du coin supérieur gauche, au lieu d'un centrage par conteneur.

**Direction.** Conteneur plein cadre avec `alignItems: center` et `justifyContent: center`, pastille circulaire de 64 dp à 40 % de noir pour garantir le contraste.

### G8 — La progression est peu lisible

**Observation.** La piste fait 3 dp, avec un gris `#657080` assez proche du blanc sur certaines vidéos ; le remplissage or est correct mais la piste ne se distingue pas toujours du contenu. La zone tactile de 44 dp est correcte.

**Preuve.** Barre `[42,2063]–[1038,2195]` ; `feedStyles.progressTrack` dans `mobile/src/feed/styles.ts:252`.

**Direction.** Piste blanche à 18 % d'opacité, remplissage or, rayon complet, même hauteur de 3 dp.

### G9 — Les glyphes de fermeture et d'envoi ne viennent pas de la famille TALA

**Observation.** Le bouton de fermeture affiche le caractère « × » (28 px, glyphe de 15 × 32 dp) et l'envoi affiche « ↑ » (26 px, glyphe de 13 × 35,7 dp). Les deux sont fins, optiquement bas ou hauts, et ne correspondent ni au trait des icônes PNG, ni à leur poids.

**Preuve.** `[943,775]–[988,871]` et `[952,2250]–[991,2357]` dans `before/comments-ui.xml` ; `CommentSheet.tsx:414`, `:615`, `:659`.

**Cause racine.** `Icon` ne fournit ni `close` ni `send`; le texte a servi de substitut.

**Direction.** Ajouter deux glyphes SVG à la famille d'icônes (`close` avec trait de 2 dp à bouts ronds, `send` plein), les utiliser dans un bouton de 44 dp et dans le cercle d'envoi.

### G10 — Le composeur mélange deux grammaires de forme

**Observation.** Le champ mesure 48 dp de haut avec un rayon de 10 dp, le bouton d'envoi est un cercle de 48 dp. Les deux sont alignés en bas, mais le champ ressemble à une zone de formulaire et le bouton à une action flottante. La bordure du composeur est une ligne pleine largeur.

**Preuve.** Champ `[36,2232]–[876,2376]`, bouton `[900,2232]–[1044,2376]` ; `CommentSheet.tsx:802-823`.

**Direction.** Champ en pilule (rayon 24 dp) sur `palette.raised`, padding horizontal 16 dp, bouton d'envoi circulaire avec icône de 20 dp, opacité désactivée à 0,4.

### G11 — Les rangées de commentaires n'ont pas de séparateur

**Observation.** Deux commentaires consécutifs sont séparés par 24 dp de vide et rien d'autre. L'œil ne sait pas où finit une ligne et où commence la suivante, surtout quand les commentaires ont des hauteurs différentes.

**Preuve.** `before/comments-published2.png` ; `CommentSheet.tsx:716-720`.

**Direction.** Séparateur hairline `palette.border` entre les éléments racines, padding vertical de 12 dp, avatar maintenu à 34 dp.

### G12 — Les cibles d'action créent du vide

**Observation.** `textAction` a une hauteur minimale de 44 dp et commence à la fin exacte du texte. La rangée date/actions fait donc 44 dp alors que son contenu visible en fait 22. Résultat : 24 dp de vide avant la ligne suivante et seulement deux commentaires visibles dans une feuille de 74 %.

**Preuve.** Cibles « Répondre » `[286,698]–[442,830]`, date `[174,742]–[262,786]`, avatar suivant à `y = 902` ; `CommentSheet.tsx:759`.

**Direction.** Hauteur visuelle de 32 dp + `hitSlop` vertical de 6 dp, ce qui conserve une cible de 44 dp sans imposer 44 dp de mise en page.

### G13 — Le premier appui d'envoi est perdu avec le clavier

**Observation initiale.** Reproduction deux fois, sur un commentaire racine et sur une réponse : clavier ouvert, texte saisi, premier appui sur le bouton d'envoi → le clavier se ferme, le texte reste ; second appui → publication.

**Preuve initiale.** Séquence `before/comments-typed3.png` → `before/comments-published2.png` ; comportement observé en direct.

**Cause racine réelle (mesurée).** Le panneau est rendu dans un `Modal` React Native. Tant que l'IME est visible, la fenêtre de dialogue Android ignore la négociation de responder : les événements tactiles bruts (`onTouchStart`, `onTouchEnd`) arrivent bien, mais `onPressIn`, `onPressOut` et `onPress` de `Pressability` ne sont jamais appelés. L'instrumentation temporaire l'a confirmé : `touchstart`/`touchend` sont reçus, `onPressIn` et `pressOut` restent silencieux. La perte n'était donc pas causée par `keyboardShouldPersistTaps` (testé en `always`, sans effet) ni par une temporisation de test (un maintien de 150 ms échoue de la même façon). Un écran de contrôle hors `Modal` (Messages) publie au premier appui avec le clavier ouvert, ce qui isole le `Modal` comme différenciateur.

**Correction appliquée.** Composant `mobile/src/feed/SheetPressable.tsx` : conserve l'API de `Pressable` et active l'action sur `onTouchEnd` natif lorsque le geste n'a pas dépassé 12 dp, avec un garde de 400 ms partagé avec `onPress` pour empêcher un double déclenchement. Les onze boutons de la feuille (fermer, poignée d'expansion, réessayer, voir plus, répondre, supprimer, replier les réponses, aimer, fermer la réponse, envoyer, fond) l'utilisent.

**Preuve de correction.** `after/fix-typed.png` (clavier ouvert, texte « QA8envoi ») → `after/fix-send-once.png` (un seul appui : commentaire publié, champ vidé, clavier fermé). Même vérification sur une réponse : `after/reply-typed.png` → `after/reply-sent-once.png`. Test de non-régression : `mobile/__tests__/sheet-pressable.test.tsx` (3 tests).

### G14 — Trait doré isolé au-dessus de l'onglet actif de la navigation

**Observation.** L'onglet actif de la barre basse affiche un trait or de 16 × 2 dp centré au-dessus de l'icône, en plus de la couleur or du libellé et de l'icône. Ce trait ressemble à un artefact et entre en concurrence avec le soulignement des onglets du feed.

**Preuve.** `before/feed-1080x2400.png` ; `BottomNavigation.tsx:71`, `:113`.

**Portée.** Composant partagé par tout l'application. Il est documenté ici comme défaut visible dans l'expérience feed, mais sa correction touche le shell global ; elle ne sera faite que si elle reste strictement visuelle et sans effet sur les autres écrans.

### G15 — Titres numériques

**Observation.** Le titre affiché est `1000278036`, valeur réelle du backend. Cela dégrade la crédibilité visuelle, mais ce n'est pas un défaut de composition : la mise en page ne peut pas inventer un meilleur titre.

**Direction.** À traiter côté publication/données, hors périmètre de cette passe visuelle. La légende doit néanmoins réduire le poids visuel de ce champ (G4) pour que l'identité du créateur reste dominante.

## Principes de conception retenus

1. **Un seul chrome superposé.** Les éléments au-dessus de la vidéo utilisent un dégradé ou une surface translucide avec bord, jamais une bande opaque à arête.
2. **Une grille de navigation explicite.** Trois onglets égaux, un indicateur court, une action d'options séparée.
3. **Une hiérarchie typographique à trois niveaux.** Créateur > titre > description > son, avec des écarts de 4 dp.
4. **Des formes cohérentes.** Capsule pour les groupes de contrôles, cercle pour les actions uniques, pilule pour les champs.
5. **Des cibles de 44–48 dp sans espace mort.** Utiliser `hitSlop` plutôt que des hauteurs de mise en page gonflées.
6. **Une seule source de redimensionnement clavier.**
7. **Des tokens partagés.** Couleurs superposées, tailles d'icônes, échelles typographiques et durées de mouvement dans `theme.ts`, pas de valeurs magiques locales.
8. **Aucune invention de données.** Pas de compteur de commentaires ou de partages si l'API ne les fournit pas.
