# TALA — travaux restants

La transformation complète n'est pas déclarée terminée. Les statuts détaillés figurent dans [la matrice](tala-feature-gap.md).

1. Étendre la validation de l'historique aux décors complexes et au nouvel export encodé. Les commandes de clips, vitesses et transitions sont couvertes ; retrait/restauration et lecture sont vérifiés sur le téléphone physique. La persistance de l'historique lui-même entre lancements n'est pas implémentée.
2. Introduire les identités de clips avant split/duplication ; préserver les sources et la compatibilité d'export. Couvrir limites de durée et transition.
3. Étendre le modèle de projet aux pistes/calques, jonctions indépendantes, animation et audio ; compiler vers un rendu déterministe et conserver les brouillons V1.
4. Intégrer textes animés, styles et fontes de provenance vérifiable, sous-titres, audio indépendant et réglages d'export réellement supportés.

Mise à jour : une première série d'animations et huit styles sont intégrés aux textes minutés ; 105 stickers et 18 superpositions graphiques sont disponibles, avec 30 transitions globales. Trois VFX temporels Unity CC0 sont désormais intégrés, un à la fois par montage ; les cartes de transition utilisent les images des clips et un aperçu animé sélectionné. Il reste les calques libres animés, plusieurs VFX simultanés et le choix indépendant des jonctions. Voir [dernières preuves et limites](qa/studio-vfx/README.md).
5. Revalider caméra, filtres, capture multi-segments, permissions et interruptions. Beauté/AR : moteur, licence et coût matériel à établir ; ne pas présenter une teinte comme un tracking facial.
6. Porter les comportements pertinents au web, vérifier sa persistance et son historique, puis les autres parcours sociaux sans refaire les commentaires validés.
7. Produire les validations visuelles à 320/360/411 dp et les exports réels. Profiler une build adaptée : lancement, lecture, gestes, commentaires, mémoire, threads JS/UI et chargement ; distinguer décodage, rendu UI et automatisation.

La variante `localProfile` est désormais disponible. Le premier relevé UI du 16 novembre indique 93 frames janky sur 267 ; ce résultat nécessite des traces et des phases isolées avant toute conclusion de cause ou de gain. Les trois largeurs web sont capturées ; les trois densités Android restent à revalider sur cette livraison.

## Limites des références

47 noms de filtres ne spécifient pas leur algorithme. Les polices listées ne donnent aucun droit d'utilisation. La courbe Flash In a été testée dans l'éditeur mais pas exportée ; son équation exacte n'est pas documentée. Le fichier historique nommé PAYSAGE s'affiche en portrait à cause de sa rotation. Ces points ne justifient ni une reproduction inventée ni une nouvelle exploration exhaustive des applications de référence.
