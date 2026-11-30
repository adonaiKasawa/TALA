# Arbre d’exploration

Cet arbre définit le périmètre demandé. Il ne déclare pas ces fonctionnalités présentes dans les applications installées. Seul le journal établit ce qui a été identifié, ouvert, essayé ou vérifié à l’export.

| Branche | Sous-branches à rechercher et exercer | Preuve de clôture attendue |
| --- | --- | --- |
| CapCut / Projet | Création, import, albums, récents, vidéos/images/cloud, multisélection, paramètres, brouillon, sauvegarde, duplication/suppression/réouverture, projet long/multiclips | Actions avant/après sur notre projet uniquement |
| CapCut / Timeline | Défilement, scrub, zoom, playhead, snap, sélection, déplacement, réorganisation, split/trim/suppression/duplication, gel/reverse, rotation/crop/vitesse, keyframes/calques/groupes/overlays/audio/images | Gestes, annulation et résultat de chaque commande atteinte |
| CapCut / Transformations | Rotation, miroir, taille/position/échelle/opacité, fusion/masque/fond, stabilisation/flou, tracking/courbes de vitesse | Paramètres réellement visibles et plages vérifiables |
| CapCut / Transitions | Tous onglets et éléments effectivement chargés ; recherche/favoris, durée, appliquer à une jonction/toutes, annuler | Catalogue versionné, fin de défilement prouvée si elle existe ; export pour les essais annoncés opérationnels |
| CapCut / Effets | Vidéo/corporels/photo et sous-catégories réellement présentes ; intensité, durée, paramètres, export | Identité distincte par catégorie et variante ; blocages séparés |
| CapCut / Couleur | Filtres/catégories/intensité, exposition/contraste/saturation/température/teinte, hautes/basses lumières, netteté/fade/vignette/grain/HSL/courbes/LUT si présents | Ouverture et réglages réels ; pas d’inférence depuis une publicité |
| CapCut / Texte | Saisie, polices, styles, taille/couleur/alignement/contour/ombre/fond/espacement/opacité/rotation, modèles, sous-titres/ASR | Galerie, propriétés, gestes, contrôle de langues si réellement essayé |
| CapCut / Animations texte | Entrée/sortie/boucle, mots/caractères/modèles si présents | Nom exact, paramètres, enregistrement dynamique et export |
| CapCut / Stickers | Catégories, statiques/animés/emoji/formes, recherche/favoris/tendances, placement/transformation/durée/opacité | Catalogue observé et comportement, sans extraction des assets |
| CapCut / Audio | Bibliothèque/catégories/recherche/favoris, effets, import/extraction/voix off/TTS, voix/bruit/volume/fades/vitesse/pitch/rythmes, découpe/duplication | Médias originaux pour les essais ; conditions distinctes de l’observation |
| CapCut / Templates | Recherche/catégories, aperçu, remplacement, personnalisation, texte/effets/transitions/export | Un projet témoin modifié, limitations identifiées |
| CapCut / Export | Résolution/FPS/qualité/format/débit/HDR/audio/watermark, progression/erreur/annuler/sauvegarder/partager | Fichier réellement obtenu + FFprobe ; aucun partage à un tiers sans action explicite prévue |
| TikTok / Caméra | Modes/durées/timer/flash/objectifs/zoom/vitesse, segments/pause/reprise/suppression/alignement, galerie/son/aperçu | Captures contrôlées ; permissions et disponibilité documentées |
| TikTok / Beauté | Catégories et réglages réellement visibles, défaut/min/max, avant/après, objectifs, mouvement/performance | Un panneau ouvert ne valide pas un effet sur un visage |
| TikTok / AR | Tracking/segmentation/fond/masques/particules/3D/couleurs/overlays/déclencheurs/gestes si disponibles | Essai observable ; aucun modèle propriétaire extrait |
| TikTok / Création | Texte/stickers/musique/timing/transitions/couverture/description/brouillons/publication | Médias synthétiques, état avant publication conservé ; pas de publication publique de test |

## Protocole des catalogues

Chaque onglet est une branche indépendante. Le nom tronqué est conservé, jamais complété par supposition. Les captures et positions permettent de distinguer des éléments au même nom. La déduplication tient compte de l’application, de la version, de l’environnement, de la famille et de l’identité d’élément.

Une fin de catalogue doit être observée : défilement sans nouvel élément, absence de chargement en attente, confirmation par une nouvelle tentative. Un catalogue dynamique ou dont la fin n’est pas atteinte reste ouvert. Un nombre limité de pages n’est pas une preuve d’exhaustivité.

Les résultats chiffrés proviennent exclusivement de [feature-coverage.md](feature-coverage.md). Les anciens pourcentages approximatifs ne sont pas utilisés dans cette matrice.
