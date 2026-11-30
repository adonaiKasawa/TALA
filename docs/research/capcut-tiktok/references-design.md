# Références de design — ce qui est réutilisable sans copier

## Structure commune

| Motif | CapCut | TikTok | Adaptation TALA |
| --- | --- | --- | --- |
| Feuille basse contextuelle | Transition, effets, texte, audio | Caméra, hub | Conserver : un seul panneau ouvert, l’aperçu reste visible |
| Carrousel horizontal d’outils | Effets, transitions, styles | Modèles, filtres | Bande horizontale avec vignette + libellé, sélection au contour |
| Vignette d’aperçu réelle | Chaque transition/effet montre le clip | Chaque modèle montre une couverture | Utiliser la première vignette du clip actif |
| Validation explicite | Coche en haut à droite | « Suivant » / coche | Garder une action unique et annulable |
| Badge d’état | `New`, cadenas VIP, téléchargement | Nombre de clips, nombre de vidéos | Badge sobre, jamais la seule information |
| Repère de jonction | bouton ⋈ entre clips | — | Conserver le ⋈ TALA et son alternative accessible |
| Durée visible | règle + 00:02 / 00:06 | compteur d’enregistrement | Chiffres tabulaires, temps global du projet |
| Estimation d’export | 9 Mo, résolution, fps, débit | — | Afficher une estimation avant publication |
| Hub de création | — | tuile Nouvelle vidéo + Brouillons + Modèles | Tuile « Créer », brouillon, puis outils |

## Tokens TALA à conserver

- Fond `#08090b`, surfaces `#17191d` / `#24262b`, texte `#f4f1ea`, secondaire `#aaa7a2`.
- Sélection/action `#ffc64b`, jamais seule : contour 2 dp + coche + libellé.
- Cibles ≥ 44 dp, libellés 11–14 sp, titres 16 sp, espacement 4/8/12/16/24 dp.
- Panneaux qui ne masquent pas l’aperçu ; timeline toujours visible.

## Détails observés à reprendre

1. **Le libellé sous la vignette** décrit l’effet en un mot ou deux, tronqué avec « … » ; TALA doit préférer un libellé court non tronqué.
2. **La durée de transition** est un réglage séparé, avec aperçu immédiat. TALA peut exposer 0,2 / 0,3 / 0,5 s sans curseur pour rester simple.
3. **« Appliquer à tout »** évite de répéter la même transition jonction par jonction. TALA applique déjà globalement : le rendre explicite dans le libellé.
4. **Les cartes de modèles** annoncent le nombre de clips requis : c’est une promesse de résultat, pas une simple vignette.
5. **Les catégories** (Tendance, NOUVEAU, Succès) servent de navigation ; TALA n’a pas besoin de cette taxonomie commerciale, mais d’un tri court (Récents, Classiques, Mouvement).
6. **La recherche** est présente dans les catalogues CapCut ; TALA peut l’ajouter quand le catalogue dépasse 12 éléments.
7. **La musique** montre une forme d’onde et un point d’entrée : c’est le minimum crédible pour une piste audio.
8. **L’export** affiche une estimation de taille avant rendu : réduit l’anxiété et les reprises.

## À ne pas copier

- Les visuels, polices, sons et effets propriétaires CapCut.
- Les badges VIP et les mécaniques d’abonnement.
- La densité d’options au premier niveau : TALA doit garder 5–7 outils maximum visibles.
- Les aperçus multi-lecteurs impossibles à maintenir : TALA assume un aperçu de travail mono-lecteur et vérifie l’export réel.
