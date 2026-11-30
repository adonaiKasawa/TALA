# TALA mobile — décisions de design

Périmètre : **feed vidéo et panneau de commentaires**. Document établi après observation réelle sur appareil Android (1080 × 2400 px à 480 dpi, soit 360 × 800 dp), puis vérification aux formats 320 dp et 411 dp. Les API, la logique métier et les fonctions existantes n'ont pas été modifiées. Les seuls impacts hors périmètre sont strictement visuels et documentés (retrait du trait doré de la navigation basse, G14).

## 1. Contraintes de départ

- Ne pas inventer de données : aucun compteur de commentaires ou de partages n'est ajouté, l'API ne le fournit pas dans le rail.
- Ne pas remplacer le lecteur, le contrat des endpoints ou le flux OIDC.
- Conserver la marque : or `#ffc64b`, fond `#0e1012`, surfaces sombres, typographie actuelle.
- Tester chaque changement dans les mêmes conditions que l'observation initiale (même appareil, même contenu, mêmes états).
- La vidéo de référence `1000278034.mp4` reste absente ; seules les images extraites du MP4 réellement servi par l'API (`.local/ux-audit/reference/source.mp4`, `frame-6s.png`, `frame-24s.png`) ont servi à distinguer contenu incrusté et interface.

## 2. Système central de tokens

Les valeurs locales ont été remplacées par des tokens sémantiques dans `mobile/src/components/theme.ts`. Les anciens noms restent des alias pour ne pas casser les consommateurs existants.

| Groupe | Tokens | Valeurs | Usage |
| --- | --- | --- | --- |
| Couleurs | `palette` | fond `#0e1012`, surface `#191b1e`, raised `#242629`, texte `#ffffff`, secondaire `#a4a4a8`, accent `#ffc64b`, danger `#ff9db2` | Toute l'interface |
| Espacement | `spacing` | 4, 8, 12, 16, 20, 24, 32 | Marges et écarts |
| Rayons | `radius` | `control` 10, `panel` 20, `pill` 999 | Champs, feuilles, boutons |
| Superposition | `overlay` | primaire 0,94 ; corps 0,86 ; secondaire 0,72 ; contrôle 0,72 ; bord 0,14 ; piste 0,18 ; feuille 0,97 ; voile 0,56 | Chrome au-dessus de la vidéo |
| Icônes | `iconSize` | nav 24, rail 34, control 20, glyph 18, pause 30 | Famille TALA + SVG |
| Gabarit | `layout` | header 52, control 44, utility 44, rail 46, composer 48 | Hauteurs de référence |
| Mouvement | `motion` | press 90, micro 180, state 220, sheet 280 ms | Transitions |
| Cible tactile | `touch.minimum` | 48 | Minimum partagé |
| Typographie | `typography` | titre 28/34/800, heading 18/24/700, corps 15/22, légende superposée 15/20/700 et 13/19 | Hiérarchie explicite |

Deux règles structurent le système :

1. **Le chrome superposé utilise `overlay`, jamais `palette` opaque.** Une bande opaque coupe l'image ; un dégradé ou une surface translucide avec bord la protège.
2. **Une cible tactile n'impose pas sa hauteur visuelle.** Les actions de ligne mesurent 32 dp de haut avec `hitSlop` vertical de 6 dp, ce qui conserve 44 dp de cible sans créer 24 dp de vide.

## 3. Décisions par écart

| # | Décision | Implémentation | Preuve |
| --- | --- | --- | --- |
| G1 | Bandeau remplacé par un dégradé de protection ; fond solide seulement quand un panneau est ouvert | `FeedScreen.tsx:168-184` (SVG `feed-chrome`, 0,7 → 0,3 → 0), `styles.ts:16-31` | `after/large-411-feed.png`, `after/native-360-restored.png` |
| G2 | Trois onglets de largeur égale, indicateur court 20 × 3 dp | `FeedScreen.tsx:125-159`, `styles.ts:53-80` | `after/close-resume.png` |
| G3 | Groupe utilitaire unique en capsule 44 dp, séparateur fin, icône `sliders` pour la lecture et engrenage réservé aux options du fil | `FeedPlayer.tsx:353-381`, `styles.ts:272-296`, `Icon.tsx:139` | `after/close-resume.png` |
| G4 | Hiérarchie créateur 15/700 > titre 14/500 (0,94) > description 13/19 (0,86) > son 12 (0,72), écarts de 4 dp | `FeedCard.tsx:144-180`, `styles.ts:95-133`, `styles.ts:256-271` | `after/feed-swipe-back.png` |
| G5 | Voile inférieur à 52 % avec trois arrêts 0 → 0,35 → 0,82 | `FeedCard.tsx:132-143`, `styles.ts:102-108` | `after/close-resume.png` |
| G6 | Conteneur avatar 52 dp, badge superposé, `marginBottom` 6 dp ; plus de 32 dp réservés sans badge | `SocialActions.tsx:80-132`, `styles.ts:150-196` | `after/tap-resume.png` |
| G7 | Pastille de pause 64 dp centrée dans un conteneur plein cadre | `styles.ts:227-245`, `FeedPlayer.tsx` (conteneur `gestureFeedback`) | `after/tap-pause.png` |
| G8 | Piste blanche à 18 % d'opacité, remplissage or, rayon complet | `styles.ts:322-336` | toutes les captures feed |
| G9 | Glyphes `close` et `send` ajoutés à la famille d'icônes SVG ; glyphes texte supprimés | `Icon.tsx:80-145`, `CommentSheet.tsx:405-413`, `:661` | `after/fix-send-once.png`, `after/small-320-sheet.png` |
| G10 | Composeur en pilule (rayon 24), fond `raised`, bord hairline ; bouton d'envoi circulaire 48 dp, désactivé à 0,4 | `CommentSheet.tsx:825-861` | `after/fix-typed.png`, `after/large-411-sheet-keyboard.png` |
| G11 | Séparateur hairline entre commentaires racines, retrait de 42 dp | `CommentSheet.tsx:734-738`, `Separator` | `after/close-resume.png` |
| G12 | Actions 32 dp + `hitSlop` 6 dp | `CommentSheet.tsx:793`, usages `hitSlop={{ top: 6, bottom: 6 }}` | `after/clean-comments.png` |
| G13 | `SheetPressable` : conservation de l'API de `Pressable` + activation sur `onTouchEnd` natif, tolérance 12 dp, garde anti-double 400 ms | `mobile/src/feed/SheetPressable.tsx` ; 11 boutons de la feuille | `after/fix-send-once.png`, `after/reply-sent-once.png` |
| G14 | Retrait du trait doré 16 × 2 dp de la navigation basse, sans autre modification du composant | `BottomNavigation.tsx` | `after/close-resume.png` (barre sans trait) |

### Décision détaillée — l'onglet actif

Les onglets sont construits par la fonction `tab()` de `FeedScreen.tsx` : `s.tab` (minHeight 44, padding horizontal 8), `s.primaryTab` (`flex: 1`, centrage) et un indicateur `s.tabIndicator` de 20 × 3 dp. L'icône d'options est un bouton séparé de 44 dp à droite. Le groupe entier est décalé par `paddingHorizontal: 8` ; il n'y a plus de largeur pilotée par le texte.

### Décision détaillée — la capsule utilitaire

Le son et les réglages de lecture partagent un seul conteneur `utilityBar` (44 dp, rayon 22, fond `overlay.control` à 0,72, bord hairline, élévation 6) avec deux zones de 44 dp et un séparateur vertical de 20 dp. La lecture utilise l'icône `sliders`, l'engrenage reste l'action d'options du fil. Les deux panneaux restent distincts.

### Décision détaillée — la pause

`gestureFeedback` est un conteneur plein cadre avec `alignItems`/`justifyContent: center`. La pastille mesure 64 dp, fond noir à 42 %, bord hairline. Le badge ne dépend plus d'un `top: 42%` / `left: 42%`, donc il reste centré à toutes les largeurs observées.

### Décision détaillée — le premier appui d'envoi

La correction n'est pas cosmétique. L'instrumentation a montré que, dans le `Modal` Android avec clavier visible, `onTouchStart` et `onTouchEnd` sont reçus mais `onPressIn`, `onPressOut` et `onPress` ne le sont jamais. `SheetPressable` conserve donc `Pressable` pour l'état visuel et l'accessibilité, et ajoute une activation sur le relâchement tactile natif :

- déplacement maximal 12 dp avant annulation ;
- garde partagé de 400 ms entre le chemin `onPress` et le chemin `onTouchEnd` ;
- `disabled` respecté sur les deux chemins ;
- état pressé propagé au style existant.

Le même composant est utilisé pour la fermeture, la poignée, les actions de ligne, le like, la suppression et l'envoi, car tous subissent la même règle de fenêtre.

### Décision détaillée — la composition du panneau

- Hauteur repliée : 74 % de l'écran, plafonnée par `height - insets.top - 8`.
- Hauteur agrandie : 94 %, même plafond.
- Clavier ouvert : `min(hauteur disponible au-dessus du clavier, 120 dp minimum)`, plus un `paddingBottom` égal à la partie couverte. Une seule source de vérité : `keyboardTop`, pas de `KeyboardAvoidingView`.
- La `sheetFrame` (hauteur animée en JS) est un nœud distinct de la feuille (transform animée en natif), pour éviter de mélanger les pilotes d'animation.

## 4. Comportement adaptatif

| Format | Constat après correction |
| --- | --- |
| 320 × 800 dp (`wm density 540`) | Onglets égaux, capsule utilitaire complète, rail à droite, composeur au-dessus du clavier, feuille presque pleine hauteur avec clavier. |
| 360 × 800 dp (natif) | Référence de toutes les mesures ; aucun chevauchement du composeur par le clavier. |
| 411 × 914 dp (`wm density 420`) | Même structure, textes non tronqués, feuille 74/94 %, composer aligné. |

La densité système a été restaurée (`wm density reset`) après les captures ; les services de l'utilisateur n'ont pas été redémarrés.

## 5. Mouvement et retour tactile

- Entrée de feuille : 280 ms, translation native + fondu du voile.
- Changement de hauteur (74 ↔ 94, clavier) : 220 ms, pilote JS car la hauteur n'est pas animable en natif.
- Retour de drag : 180 ms, easing cubic out ; annulation propre sur `onPanResponderTerminate`.
- Pression : échelle 0,94 et opacité 0,65 sur 90 ms pour les actions immédiates.
- Suivi du doigt sur la poignée : sans tween, la feuille suit le geste ; le relâchement décide agrandir / replier / fermer.
- Mode mouvement réduit : toutes les durées passent à 0 via `useReducedMotion`.

## 6. Accessibilité

- `accessibilityRole="button"` sur tous les contrôles, `accessibilityLabel` explicite (fermer, agrandir/réduire, répondre, supprimer, aimer, publier).
- `accessibilityState` conserve `selected`, `disabled`, `busy`, `expanded`.
- `accessibilityViewIsModal` et `onAccessibilityEscape` sur la feuille.
- Cibles de 44–48 dp ; les actions textuelles utilisent 32 dp visuels + `hitSlop` 6 dp.
- Limite honnête : aucun test TalkBack n'a été exécuté sur appareil ; seules les propriétés du code et la navigation tactile ont été vérifiées.

## 7. Alternatives écartées

| Alternative | Raison du rejet |
| --- | --- |
| Remplacer le `Modal` par une `View` absolue | Change la gestion de la fenêtre, du clavier et du bouton retour ; risque de régression sur tout le parcours. |
| Retirer `keyboardShouldPersistTaps` ou le passer à `handled` | Testé : sans effet sur le premier appui perdu. |
| Ajouter un délai ou un second `onPress` | Masque le symptôme et publie parfois deux fois. |
| Conserver `KeyboardAvoidingView` + hauteur calculée | Deux sources de redimensionnement ; le premier appui restait perdu. |
| Agrandir les cibles de ligne à 44 dp de mise en page | Crée du vide et réduit le nombre de commentaires visibles ; `hitSlop` résout le même besoin. |
| Afficher un compteur de commentaires dans le rail | L'API ne le fournit pas dans la charge du feed ; l'inventer serait une fausse donnée. |
| Modifier le titre « 1000278036 » | Donnée backend réelle (G15), hors correction UI. |

## 8. Ce qui n'a pas changé

- Les contrats `/videos/:id/comments`, like, suppression, pagination et réponses.
- Le flux d'authentification, la navigation, le lecteur et la gestion des positions.
- Les autres écrans ; seule la ligne décorative de la navigation basse a été retirée.
- Les couleurs de marque et la famille d'icônes TALA existante.

## 9. Limites assumées

- Android physique uniquement ; aucun rendu iOS n'a été observé.
- Un seul appareil ; les formats 320 et 411 dp ont été simulés par densité, pas sur d'autres téléphones.
- Aucune capture image par image des animations ; les durées sont les constantes du code et l'observation visuelle.
- La comparaison avec la vidéo de référence reste partielle : la vidéo nommée dans le brief est absente, seules les images extraites du média servi sont disponibles.
