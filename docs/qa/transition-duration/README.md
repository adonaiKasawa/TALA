# Durée réglable des transitions — 17 novembre 2026

Dans **Séquences**, choisir une transition puis régler **Durée de transition**. Sur Android, **Appliquer** confirme le type et la durée ensemble. Sur le web, le curseur modifie directement le montage. Le réglage est fixé au-dessus du catalogue, avec des boutons 0,5 / 1 / 2 / 3 s. Une coupe franche reste instantanée : le curseur est visible mais désactivé, avec une explication.

## Correction de visibilité et mise à jour effective

Le retour utilisateur « toujours pas » a révélé deux problèmes : le web/backend tournaient depuis avant le changement, et la durée pouvait rester masquée avec une coupe franche ou sortir de l'écran pendant le défilement. Le contrôle est maintenant hors du catalogue défilant sur les deux clients. Une régression CSS de disposition en colonnes a aussi été corrigée avant livraison ; le test exige maintenant que **tout** le contrôle reste dans le viewport.

L'utilisateur a autorisé le redémarrage des services. Metro a été contrôlé : il sert bien le nouveau composant et les raccourcis. Les neuf tests de création Android ont été rejoués avec succès après cette correction. Sur le téléphone réel, le fondu au noir a été passé à **2 s**, appliqué puis vérifié dans le fichier de brouillon privé : [preuve de sauvegarde, sans données de compte](native-saved-duration.json). [Capture Android à 2 s](../tala-transformation/device/082-duration-2s-after.png). Aucun média publié ni original supprimé.

Le panneau a été fermé après **Appliquer**, puis rouvert sur la jonction : il affiche toujours [2,00 s et le raccourci sélectionné](../tala-transformation/device/085-duration-reopened-after.png). L'application active est la variante Android de développement `1.0`, reliée à Metro ; les informations d'APK `localProfile` plus bas concernent la première passe. Le web et l'API actifs ont été reconstruits/redémarrés avec l'autorisation reçue, et le parcours web final a réussi sur le port **3000**. Une page déjà ouverte doit être rechargée pour recevoir ses nouveaux fichiers JavaScript/CSS.

[Validation web du contrôle fixé](web-pinned-fixed/validation.json) : nouvelle présentation, raccourci 2 s, curseur 1,5 s, vrai aperçu FFmpeg et historique. [Catalogue défilé jusqu'en bas](web-pinned-fixed/duration-pinned-catalog-bottom.png). Le test final sur la build servie sur 3000 figure dans `web-visible/validation.json`.

La plage est de **0,1 à 3 secondes**, par pas de 0,05 s. Pour les transitions avec chevauchement, le maximum est la moitié de la durée du clip le plus court après coupe et changement de vitesse, plafonnée à 3 s. Cela évite de superposer trois clips lors de deux jonctions successives. Si un clip est trop court, l'interface demande de le rallonger. Raccourcir ensuite un clip peut imposer de réduire la transition avant de continuer ; l'interface et le backend refusent un export incompatible.

Le fondu au noir utilise la durée choisie en deux moitiés : fermeture du premier clip puis ouverture du suivant. Il conserve la longueur totale du montage ; son maximum est la durée du clip le plus court, plafonnée à 3 s. Les autres transitions rapprochent les clips : deux clips de 6 s avec une transition de 1,5 s donnent **10,5 s**. L'audio utilise le même chevauchement. Le calcul de timeline, le déplacement du curseur, la couverture et les contrôles de fin des textes/VFX suivent la durée résultante.

La durée est conservée dans le brouillon mobile, dans Annuler/Rétablir sur les deux clients et dans la recette serveur. Le champ optionnel `transitionDuration` ne nécessite aucune migration. Les anciens brouillons et recettes sans ce champ gardent leur comportement historique : chevauchement de 0,25 s ou fondu au noir de 0,2 s par côté maximum. Le choix reste global à toutes les jonctions.

## Vérifications

- **58 tests mobiles réussis, 14 suites**. Le parcours de création vérifie un choix de 1,5 s, son annulation/rétablissement, sa sauvegarde et son envoi dans la recette. Les calculs temporels sont vérifiés avec des clips à vitesses différentes.
- **17 tests API ciblés réussis**, couvrant les bornes, les anciennes recettes, la durée des fondus image/audio et le fondu au noir. Compilation Nest réussie.
- Compilation web de production réussie après relance de la commande, typage web et lint ciblé réussis.
- [Parcours web](web/validation.json) : média réel, contrats de session/API interceptés, vrais aperçus produits par FFmpeg. Le curseur est manipulé au clavier jusqu'à 1,5 s, l'aperçu est contrôlé, puis Undo/Redo et le retour à une coupe franche. Les parcours existants de texte, VFX et stickers restent couverts aux largeurs 320/360/411. [Capture du curseur à 1,5 s](web/transition-duration-1.5s.png).
- Compilation Android `localProfile` réussie et APK installé sans désinstallation ni effacement du brouillon. SHA-256 : `186f70ca65e43d904d2dbb34d79a667bfbd75ec2df6b471954e4a3cddc9fe587`.

Le script `scripts/research/validate-transition-duration.cjs` utilise une vidéo réelle déjà extraite du téléphone, sans DB, Mux ou publication. Les exports passent dans les vrais `MediaProcess.analyze` et `prepare`, avec contrôle de durée, décodage et comparaison SSIM. Un chevauchement trop long pour deux clips d'une seconde est rejeté côté serveur.

| Réglage | Clips | Durée attendue |
| --- | --- | --- |
| Balayage de 0,1 s | 6 + 6 s | 11,9 s |
| Balayage de 1,5 s | 6 + 6 s | 10,5 s |
| Balayage de 3 s | 6 + 6 s | 9 s |
| Fondu au noir de 2 s | 6 + 6 s | 12 s |

[Résultats d'encodage](pipeline-validation.json) et exports privés dans `exports/`. Les aperçus de carte testent séparément 0,25 / 1,5 / 3 s. La fin de l'aperçu est explicitement bornée : le premier test avait détecté des images supplémentaires en sortie. Un arrondi à la cadence de l'aperçu (15 images/s) reste normal.

## Portée

Les aperçus de carte animent deux vignettes ; l'export complet reste la référence pour les images en mouvement, le cadrage, les effets et l'audio. Aucune nouvelle publication ou modification des commentaires. Aucun gain de performance annoncé.

La première passe n'avait pas redémarré les services déjà relancés par l'utilisateur. Après le retour « toujours pas », l'utilisateur a explicitement autorisé leur actualisation. Le lanceur a donc été redémarré avec le backend compilé et une nouvelle compilation web ; Metro reste disponible. Le serveur de test isolé sur 3110 est arrêté. La vérification Android réelle a désormais été effectuée sur le brouillon existant, avec une durée de 2 s appliquée et sauvegardée, comme décrit plus haut.

Le CLI Next.js a signalé une alerte de sécurité sur la version installée et a interrompu une première compilation après génération des pages. La mise à jour des dépendances n'est pas incluse dans ce changement de durée ; l'alerte doit être examinée séparément.
