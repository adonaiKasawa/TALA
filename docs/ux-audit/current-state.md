# TALA mobile — état actuel observé

Périmètre : **feed vidéo et panneau de commentaires uniquement**. Aucune autre page n'a été auditée ni modifiée pendant cette phase.

## Méthode et environnement

- Application `com.talamobile` exécutée sur un appareil Android physique (1080 × 2400 px, densité 480 → **360 × 800 dp**).
- API, serveur d'authentification et Metro fournis par l'utilisateur, non redémarrés ni arrêtés par l'audit.
- Captures réelles dans `.local/ux-audit/before/`, complétées par des dumps `uiautomator` donnant les bornes en pixels.
- Deux formats supplémentaires testés en direct via les surcharges système, puis restaurés :
  - petit : 720 × 1280 px à 360 dpi → **320 × 568 dp** ;
  - grand : 1080 × 2400 px à 420 dpi → **411 × 914 dp**.
- La vidéo de référence `1000278034.mp4` **n'est pas disponible** dans le dépôt : seules `overview.jpg` et `end.jpg` existent. Aucune comparaison image par image avec la référence n'a donc été inventée.

### États réellement observés

| État | Preuve |
| --- | --- |
| Feed, première vidéo en lecture | `before/feed-1080x2400.png`, `before/feed-stable-1080x2400.png` |
| Feed, deuxième vidéo après balayage | `before/feed-second-video.png` |
| Feed en pause (icône centrale) | `before/feed-paused2.png`, `before/feed-paused2-small.png` |
| Feed en 320 dp | `before/feed-small-320dp.png` |
| Feed en 411 dp | `before/feed-large-411dp.png` |
| Commentaires fermés / ouverts | `before/feed-*.png`, `before/comments-initial-1080x2400.png` |
| Commentaires avec clavier | `before/comments-keyboard-1080x2400.png`, `before/comments-small-keyboard-320dp.png` |
| Commentaire saisi puis publié | `before/comments-typed3.png`, `before/comments-published2.png` |
| Réponse en cours de rédaction | `before/comments-reply-compose.png` |

## Géométrie mesurée du feed (360 × 800 dp)

Bornes relevées dans `before/feed-ui.xml` (pixels physiques, ÷ 3 pour les dp) :

| Élément | Bornes px | Mesure dp |
| --- | --- | --- |
| Zone vidéo | `[0,108]–[1080,2195]` | 360 × 695,7 ; haut = 36, bas = 731,7 |
| Onglet Découvrir | `[133,120]–[351,252]` | 72,7 × 44 |
| Onglet Abonnements | `[351,120]–[643,252]` | 97,3 × 44 |
| Onglet Favoris | `[643,120]–[816,252]` | 57,7 × 44 |
| Options du fil | `[816,120]–[948,252]` | 44 × 44 |
| Bouton son | `[912,300]–[1044,432]` | 44 × 44, à 64 dp sous le haut de la zone vidéo |
| Réglages de lecture | `[912,456]–[1044,588]` | 44 × 44, écart de 8 dp avec le bouton son |
| Avatar créateur | `[894,963]–[1038,1107]` | 48 × 48 |
| Bouton J'aime | `[897,1203]–[1035,1379]` | 46 × 58,7 (icône + compteur) |
| Commentaires | `[897,1397]–[1035,1535]` | 46 × 46 |
| Partager | `[897,1553]–[1035,1691]` | 46 × 46 |
| Enregistrer | `[897,1709]–[1035,1847]` | 46 × 46 |
| Plus d'options | `[897,1865]–[1035,2003]` | 46 × 46 |
| Barre de progression | `[42,2063]–[1038,2195]` | 332 × 44, piste de 3 dp |
| Légende @créateur | texte `[48,1677]–[840,1742]` | 264 × 21,7, police 16/700 |
| Titre | texte `[48,1782]–[840,1847]` | 264 × 21,7, police 16/700 |
| Hashtag | texte `[48,1853]–[840,1913]` | 264 × 20, police 13/20 |
| Son | texte `[48,1960]–[840,2010]` | 264 × 16,7, police 12 |
| Navigation basse | `[0,2195]–[1080,2400]` | hauteur 68,3 |

Constats géométriques :

- Les trois onglets ont des largeurs inégales (72,7 / 97,3 / 57,7 dp) et un soulignement de 2 dp sur toute la largeur de l'onglet actif.
- Le groupe d'onglets est centré avec 44 dp de marge, l'icône d'options restant collée à droite du groupe.
- La légende réserve 80 dp à droite, mais ne réserve que 48 dp en bas ; la barre de progression occupe les 44 derniers dp.
- L'avatar et les boutons sociaux forment une colonne à droite, avec des largeurs de cible différentes (48, puis 46 dp).
- Sur une vidéo dont l'utilisateur est propriétaire, l'écart entre l'avatar et le bouton J'aime est de **32 dp** (avatar bas à 369 dp, J'aime haut à 401 dp), alors que les autres icônes sont séparées de 6 dp. Cet espace est réservé au badge d'abonnement, absent quand `own` est vrai.
- Seul le bouton J'aime affiche un compteur. Les boutons commentaire, partage et enregistrement n'ont ni compteur ni état chiffré.
- L'icône de pause est positionnée à `top: 42%` et `left: 42%`, donc décalée d'environ 29 dp vers la gauche et 56 dp vers le haut sur un écran de 360 × 696 dp.

## Géométrie mesurée des commentaires (360 × 800 dp)

Bornes relevées dans `before/comments-ui.xml` et `before/comments-published2.xml` :

| Élément | Bornes px | Mesure dp |
| --- | --- | --- |
| Feuille repliée, haut | `y = 624` | 208 dp du haut, soit 74 % de hauteur |
| Poignée | `[0,624]–[1080,756]` | cible de 44 dp |
| Titre Commentaires | `[48,756]–[900,829]` | 18/800, hauteur de ligne 24,3 |
| Sous-titre | `[48,841]–[900,890]` | 12, à 4 dp du titre |
| Bouton fermer | `[900,757]–[1032,889]` | 44 × 44 |
| Glyphe « × » | `[943,775]–[988,871]` | 15 × 32, texte de 28 |
| Ligne de commentaire | de `y = 507` à `y = 830` | 107,7 dp pour un commentaire de 2 lignes |
| Avatar | 34 dp (texte `A` à `[85,531]`) | 34 × 34 |
| Nom d'utilisateur | `[174,507]–[339,560]` | 13/700 |
| Badge Créateur | `[351,513]–[468,554]` | 13,7 dp de haut, or |
| Texte du commentaire | `[174,572]–[876,698]` | 14/21 |
| Date + actions | `[174,742]–[631,788]` | 11 dp pour la date, cibles d'action de 44 dp |
| Bouton J'aime | `[900,507]–[1032,651]` | 44 × 48 |
| Composeur (champ) | `[36,2232]–[876,2376]` | 280 × 48, rayon 10 |
| Bouton publier | `[900,2232]–[1044,2376]` | 48 × 48, cercle |
| Glyphe « ↑ » | `[952,2250]–[991,2357]` | 13 × 35,7, texte de 26 |
| Feuille agrandie, haut | `y = 144` | 48 dp du haut, soit 94 % de hauteur |

Constats géométriques :

- Les cibles tactiles des actions de ligne mesurent 44 dp de haut et commencent exactement à la fin du texte (`y = 698`), ce qui crée 24 dp d'espace mort avant la ligne suivante.
- Aucun séparateur entre les commentaires ; la seule respiration est l'espace mort des cibles.
- Le champ est un rectangle arrondi (rayon 10) de 48 dp, associé à un cercle de 48 dp ; les deux formes ne partagent pas la même logique.
- Le glyphe de fermeture et le glyphe d'envoi sont des caractères texte, pas des icônes de la famille TALA.
- À l'ouverture du clavier, la feuille passe de 74 % à la hauteur disponible au-dessus du clavier et le composeur reste visible. C'est un point positif.
- Sur le petit format, avec clavier, la feuille occupe presque tout l'écran (haut à 30 dp) et une seule ligne de commentaire reste visible.

## Interactions réellement testées

1. **Lecture / pause** : un appui simple met en pause après un délai de 280 ms (gestion du double appui). L'icône de reprise apparaît, mais décalée.
2. **Double appui** : déclenche le like (via `onDoubleTap` → `social.like()`), sans animation de cœur propre à TALA.
3. **Triple appui** : coupe/rétablit le son.
4. **Appui long** : passe en lecture 2×, avec le texte « ▶▶ 2× » en haut.
5. **Balayage vertical** : passe à la vidéo suivante ; la lecture de la précédente s'arrête et la position est conservée.
6. **Ouverture des commentaires** : la vidéo se met en pause, la feuille monte en 280 ms, le fond s'assombrit.
7. **Fermeture** : bouton « × », appui sur le fond ou geste vers le bas ; la vidéo reprend ensuite à la position conservée.
8. **Réponse** : le contexte « Réponse à @… » apparaît, le champ est focalisé et la feuille s'agrandit.
9. **Publication** : le commentaire « QA mobile feed » a bien été publié et persisté. **Défaut reproduit deux fois** : lorsque le clavier est ouvert, le premier appui sur le bouton d'envoi ne publie pas ; il ferme le clavier et laisse le texte. Le second appui publie.
10. **Clavier** : ne masque pas le composeur. La cause du premier appui perdu a été isolée par instrumentation : dans un `Modal` Android avec IME visible, les touches brutes arrivent mais la négociation de responder est ignorée, donc `Pressability` ne déclenche jamais `onPress`. Voir G13 dans `visual-gaps.md`.
11. **Scroll de la liste** : la feuille est un `Modal`, donc le balayage de la vidéo ne peut pas entrer en conflit avec le scroll des commentaires.

## Ce qui fonctionne déjà

- Le lecteur est immersif, en plein cadre, avec maintien de la position entre les vidéos.
- La navigation verticale est nettement paginée et sans chevauchement visible.
- Les cibles principales respectent globalement 44–48 dp.
- Les états de chargement, d'erreur, de replay et de vitesse existent.
- Le panneau de commentaires conserve le composeur au-dessus du clavier et restaure la lecture à la fermeture.
- Les liens @ et # dans la description sont interactifs.
- Les états liked/saved/following sont reflétés par les icônes.

## Artefacts de contenu, pas des défauts d'interface

- Le cœur jaune géant visible autour de 24 s est **incrusté dans la vidéo source** ; il a été vérifié en extrayant une image du MP4 réellement servi par l'API (`before/heart-crop.png`, `.local/ux-audit/reference/frame-24s.png`).
- Le logo TikTok et le texte « Mon histoire / Bonjour chez vous » sont également incrustés dans les vidéos.
- Le titre affiché « 1000278036 » est la valeur réelle fournie par le backend ; ce n'est pas un défaut de mise en page, mais un problème de qualité de données à traiter côté publication.

## Limites de cet audit

- Appareil physique Android uniquement ; aucun rendu iOS n'a été observé.
- La vidéo de référence est absente ; aucune mesure de transition image par image avec elle n'est possible.
- Aucun test avec lecteur d'écran (TalkBack) n'a été réalisé ; seules les propriétés d'accessibilité du code ont été inspectées.
- Les mesures temporelles sont les constantes configurées (`motion.sheet = 280 ms`, etc.) et l'observation visuelle, pas une capture à haute fréquence image par image.
