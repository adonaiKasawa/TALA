# Studio — panneaux contextuels et catalogues

Livraison du 16 novembre 2026. Les observations CapCut/TikTok existantes ont servi à revoir les panneaux ; aucune nouvelle exploration des applications de référence n'a été nécessaire.

## Comportements intégrés

- La timeline générale mobile apparaît au montage et pendant la découpe. Texte, stickers, effets, vitesse, couverture, cadrage, textes minutés et transitions utilisent leur panneau sans conserver la timeline en dessous. Le bouton de fermeture ramène au montage.
- Les outils, catégories et effets horizontaux ont des flèches précédent/suivant, une barre de défilement et un indice explicite de continuation. Sur le web, le ruban d'outils se masque pendant l'édition dans un panneau.
- **105 stickers Microsoft Fluent Emoji**, intégrés localement en PNG transparent 192 px, avec recherche et cinq catégories. [Manifeste de provenance](../../licenses/studio-stickers.json), [licence MIT](../../licenses/fluent-emoji-MIT.txt). La licence complète est accessible dans le catalogue mobile et sur le web. Aucun appel réseau vers un fournisseur n'est nécessaire pendant le montage.
- **30 transitions**, dont les huit précédentes : glissés, volets, ouvertures, diagonales, flou et compressions. Les nouveaux identifiants sont acceptés côté API et reliés à FFmpeg. La transition reste globale et utilise le chevauchement existant de 0,25 s. Le lecteur de travail conserve un seul décodeur : l'aperçu encodé fait foi pour les jonctions.
- **18 effets graphiques TALA originaux** : six halos, six ambiances en dégradé, quatre cadres et deux textures. Ils s'ajoutent aux quatre apparences existantes. Ce sont des superpositions fixes sur toute la vidéo ; aucune retouche faciale, simulation de particules ou animation temporelle n'est annoncée.
- Textes minutés : **cinq animations + Sans animation** (fondu, pop, agrandissement, montée, glissé gauche), **huit styles**. Entrée et sortie bornées à 300 ms et réduites pour un texte court. Les paramètres sont appliqués à l'aperçu et au rendu ASS/FFmpeg ; les anciennes recettes sans ces champs restent acceptées. « Créer un texte animé » est accessible depuis le panneau Texte.

## Preuves

- Téléphone physique, build `localProfile` : [catalogue de stickers sans timeline](../tala-transformation/device/034-sticker-catalog-after.png), [panneau Effets sans timeline](../tala-transformation/device/039-effects-direct.png), [sticker bleu et halo appliqués](../tala-transformation/device/044-sticker-after.png). PNG natifs sans retouche. Les timestamps diffèrent : ces images documentent les états UI et ne servent pas à conclure sur le cadrage.
- Flèche de continuation réellement actionnée sur le téléphone : [outils suivants visibles](../tala-transformation/device/047-tools-continue-after.png), notamment Découper, Vitesse et Couverture ; la flèche précédente devient disponible.
- Web : [parcours structuré](../tala-transformation/web/validation.json), [effets](../tala-transformation/web/catalog-effects.png), [320 px](../tala-transformation/web/history-320.png), [360 px](../tala-transformation/web/history-360.png), [411 px](../tala-transformation/web/history-411.png). Le parcours est aussi exécuté sur le serveur habituel, port 3000, après chargement de la nouvelle build. L'API est interceptée dans ce test pour éviter une publication : ce n'est pas une validation Mux.
- **44 rendus réels** : 30 transitions, six états d'animation dont aucun, huit styles. Chaque graphe est encodé à partir de la vidéo réelle déjà utilisée ; les durées et dimensions sont ensuite inspectées par FFprobe. [Rapport et empreintes](render-validation.json). [Pop à 0,15 s](render-pop-015.png) est une image décodée du rendu, pas une capture d'écran modifiée. Les exports se trouvent dans `exports/`.
- Tests : **54 tests mobiles / 13 suites réussis**, dont le remplacement de la timeline, l'ajout de sticker, le halo et la création de texte animé. **11 tests API / 2 suites réussis**, dont compatibilité des anciennes recettes, rejet d'animation arbitraire, échappement ASS et animations courtes. Typages et lint web ciblé réussis ; builds API/web/Android réussies.

Build Android finale installée : SHA-256 `0c0b926d3c43291de7c7f1ce9ff38bef530fa4b8a8669ea6469f8f983b7b45b7`. La licence des stickers est incluse dans le bundle et accessible depuis le catalogue. Après relance du lanceur commun, les contrôles HTTP de la page web, de la découverte OIDC et du fil public API répondent tous 200. Les données locales et les bases sont conservées.

## Limites

Ces catalogues n'ont pas la profondeur complète de CapCut. Les packs ne sont pas assimilés à des millions d'effets : les nombres ci-dessus désignent les entrées effectivement intégrées. La parité pixel par pixel des polices entre Android, navigateur et ASS, les animations de calques libres, les transitions par jonction, les effets vidéo temporels avancés et le multipiste restent à développer/valider. Le texte animé utilise pour le moment le mécanisme des textes minutés et non le décor PNG statique.

Aucune amélioration de performance n'est revendiquée sur la base de cette passe. Les effets graphiques et stickers n'ajoutent pas de décodeur vidéo. Sharp est utilisé uniquement par les scripts de préparation, à partir de l'installation déjà présente dans le web ; aucune nouvelle dépendance mobile lourde n'est ajoutée.

Sources techniques : [licence Fluent Emoji](https://github.com/microsoft/fluentui-emoji/blob/main/LICENSE), [documentation FFmpeg](https://ffmpeg.org/ffmpeg-filters.html). Les ressources propriétaires de CapCut/TikTok ne sont pas incorporées.
