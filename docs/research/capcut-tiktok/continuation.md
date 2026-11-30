# Point de reprise — 12 novembre 2026

La recherche des références continue. Cette passe n’est pas une livraison de nouveaux effets dans TALA et ne clôt pas l’exploration complète de CapCut/TikTok.

## État laissé sur appareil

Dernière interaction : **TIKTOK-0197**, dans le montage avancé du clip réel importé, après annulation de Flash In. La durée totale affichée est revenue à **00:12**. Le fichier original est inchangé, empreinte vérifiée avant et après les essais. Aucun export TikTok, aucune Story et aucune publication ne sont effectués.

Source : [métadonnées du clip réel TikTok](metadata/tiktok-real-import-20261112.json). CapCut conserve le brouillon réel `1112-01` ; son [export témoin](exports/CAPCUT-REAL-20261112.mp4) est enregistré avec ses [paramètres et vérifications](metadata/capcut-real-export-20261112.json).

Au dernier contrôle, **321 PNG natifs** de la passe du 12 novembre sont identiques octet par octet aux captures ADB locales. Le [manifeste](metadata/native-captures-20261112.json) est la référence pour leur liste et leurs empreintes. Le journal inclut aussi des identifications de libellés sans clic individuel : son nombre d’observations n’est pas un compteur de clics.

## Contraintes à conserver

- Utiliser des vidéos réelles existantes du téléphone ; ne plus produire de médias synthétiques de test.
- Capturer les états de navigation en PNG ADB natif, sans masque, annotation, recadrage, redimensionnement ou recompression. Expliquer les réactions dans le Markdown/JSONL, sans les incruster dans les images.
- Contrôler l’application au premier plan avant chaque geste. Si l’utilisateur reprend son téléphone dans une autre application, interrompre les gestes.
- Comparer un cadrage uniquement avec le même fichier, timestamp, ratio et état de lecture. Les aperçus automatiques font avancer la vidéo.
- Ne pas publier de contenu dans les applications de référence, ne pas envoyer de message, ne pas acheter ou contourner un abonnement. Ne pas extraire leurs packs, polices, shaders ou modèles pour TALA.
- Préserver les commentaires TALA validés et les fonctionnalités déjà en place. Une observation dans CapCut/TikTok ne coche pas une fonction comme implémentée dans TALA.

## Travaux encore nécessaires

1. **Montage TikTok sur le même clip réel** : vitesse constante et ses bornes ; recadrage ; découpe et remplacement ; texte, son, effets, sous-titres et historique associé. Normal a été ouvert ; Flash In et Annuler/Rétablir ont été essayés, avec preuve de la variation de durée. Les autres commandes ne sont pas déclarées testées.
2. **Courbes de vitesse** : Personnalisé et ses points, les cinq autres préréglages, annulation/confirmation et rendu final. La liste chargée comprend huit options avec Aucun ; l’export TikTok reste non vérifié.
3. **Filtres et beauté/AR** : les 47 libellés du carrousel chargé sont identifiés ; Lumineux et son intensité 30/80 sont essayés. Les autres préréglages, leurs paramètres et leur fidélité restent à vérifier. Retouche est une bascule dans l’état caméra observé ; l’aperçu du bureau ne valide pas un tracking facial. Les tentatives de cases dans Gérer restent non confirmées.
4. **CapCut sur médias réels** : poursuivre transitions, effets vidéo/audio, stickers, animations, réglages et export des cas effectivement retenus. Français et Classique ont été parcourus jusqu’à une fin de liste chargée ; les noms au-delà des 24 premières polices restent à relire. Les propositions OCR non vérifiées ne doivent pas devenir des entrées validées.
5. **Formats et fidélité** : choisir une véritable source horizontale. Le fichier aliasé PAYSAGE porte une rotation de −90° et s’affiche en portrait ; ne pas l’utiliser comme preuve 16:9. Conserver les cas carré, vidéo avec rotation et pistes audio/vidéo de durées différentes.
6. **TALA et performance** : intégrer les lots indépendants avec aperçu et export cohérents, puis vérifier dans l’application réelle. Mesurer les phases dans une build adaptée, avec traces et scénarios identifiés. Les PSS ponctuels, les durées ADB, les tests unitaires et `gfxinfo` seuls ne prouvent pas la performance du décodeur ou la latence des gestes.

[Parcours CapCut réel](real-media-session-20261112.md) · [Parcours TikTok](tiktok-camera-session-20261112.md) · [Couverture démontrée](feature-coverage.md) · [Architecture et correspondance TALA](tala-implementation-matrix.md).
