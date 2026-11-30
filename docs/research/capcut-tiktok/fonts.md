# Polices — inventaire de référence et alternatives TALA

Recherche documentaire du 11 novembre 2026. Cette page distingue les polices **observées dans les applications** des familles **candidates pour TALA**. Elle n’affirme aucune équivalence visuelle parfaite entre les deux.

## Inventaire CapCut / TikTok

Aucune police de référence n’a été ouverte ou testée par la tâche de recherche web. Les noms et preuves d’une éventuelle session Android appartiennent au journal d’observations. Une police mentionnée dans un article marketing ne sera pas ajoutée comme police effectivement disponible sur le téléphone.

Le fournisseur indique que le panneau de texte CapCut peut proposer recherche, modèles et filtres de disponibilité. Le catalogue peut varier avec le réseau et la région ; cette documentation ne fournit pas le nom ni les droits de chaque fichier installé. [Aide officielle CapCut](https://www.capcut.com/help/material-of-text).

| Application | Police / catégorie observée | État de vérification de cette tâche | Preuve |
| --- | --- | --- | --- |
| CapCut Android, Français | Première grille relevée ; Montserrat sélectionnée sur une vidéo réelle | Repérage visuel et aperçu, export non vérifié | [Capture native 0065](screenshots/CAPCUT-0065-AFTER.png) · [Métadonnées](metadata/fonts-observed-20261112.json) |
| TikTok Android | Non relevée | Observation sur appareil nécessaire | Aucun nom inventé |

Pour chaque future entrée : nom exact affiché, onglet/catégorie, aperçu original de test, graisse/style visibles, gratuit/payant/inaccessible, paramètres, comportement d’annulation et comparaison avec l’export. La compatibilité linguistique devra être testée avec des glyphes précis ; le seul nom d’une police ne suffit pas.

## Observations Android du 12 novembre 2026

Le texte original « TALA regards reels » est saisi sur une vidéo réelle du téléphone. Montserrat est sélectionnée et son aperçu est visible dans [la sélection 0058](screenshots/CAPCUT-0058-AFTER.png). Les captures sont les PNG natifs non retouchés. Les 24 libellés ci-dessous sont lus dans [la première grille Français](screenshots/CAPCUT-0065-AFTER.png). Aucun de ces noms ne prouve la licence du fichier fourni par CapCut. Les graisses, styles et glyphes non essayés restent inconnus.

Les grilles **Français** et **Classique** ont ensuite été parcourues par défilements avec recouvrement, jusqu’à deux gestes supplémentaires ne modifiant plus la grille. [Fin Français 0080](screenshots/CAPCUT-0080-AFTER.png), [fin Classique 0094](screenshots/CAPCUT-0094-AFTER.png), [rapport Français](metadata/fonts-fr-scan-20261112.json), [rapport Classique](metadata/fonts-classique-scan-20261112.json). Cela établit une fin de liste chargée sur cet appareil, pas l’épuisement du catalogue distant ou de toutes les catégories. Les noms des autres pages restent à relire et chaque police reste à appliquer et exporter individuellement. Les propositions OCR sont conservées en local comme non vérifiées et ne sont pas ajoutées automatiquement à l’inventaire.

- SYSTEM
- Souvenir
- ROFUEGO
- CHONK
- Rubik
- ANTON
- Classic
- Montserrat
- WOKERZ
- BANGERS
- Potion
- Coda
- Indivisible
- Gotham
- VOGUE
- Sequel
- Callum
- ChunkFive
- BEBASNEUE
- Véritable destin
- KLOP
- Italiano
- PlayfairDisplay
- Gildan

## Candidats indépendants pour TALA

Les licences des cinq familles ci-dessous ont été lues dans les dépôts officiels. Toutes sont sous **SIL Open Font License 1.1**. Aucun fichier de police, pack CapCut ou ressource TikTok n’a été extrait ni intégré au projet pendant cette recherche.

| ID TALA proposé | Famille | Usage proposé, à éprouver visuellement | Styles / axes documentés | Sources primaires et licence |
| --- | --- | --- | --- | --- |
| TALA-FONT-001 | Inter | Interface du studio et sous-titres sobres | Droit/italique ; poids variable 100–900, taille optique 14–32 | [Métadonnées Google Fonts](https://raw.githubusercontent.com/google/fonts/main/ofl/inter/METADATA.pb) · [OFL](https://raw.githubusercontent.com/google/fonts/main/ofl/inter/OFL.txt) |
| TALA-FONT-002 | Montserrat | Titres de création et phrases courtes | Droit/italique ; poids variable 100–900 | [Métadonnées Google Fonts](https://raw.githubusercontent.com/google/fonts/main/ofl/montserrat/METADATA.pb) · [OFL](https://raw.githubusercontent.com/google/fonts/main/ofl/montserrat/OFL.txt) |
| TALA-FONT-003 | Source Sans 3 | Sous-titres et textes plus longs | Droit/italique ; poids variable 200–900 | [Métadonnées](https://raw.githubusercontent.com/google/fonts/main/ofl/sourcesans3/METADATA.pb) · [Dépôt Adobe](https://github.com/adobe-fonts/source-sans) · [OFL, nom réservé Source](https://raw.githubusercontent.com/adobe-fonts/source-sans/release/LICENSE.md) |
| TALA-FONT-004 | Source Serif 4 | Traitement éditorial contrastant pour les titres | Droit/italique ; poids 200–900, taille optique 8–60 | [Métadonnées](https://raw.githubusercontent.com/google/fonts/main/ofl/sourceserif4/METADATA.pb) · [Dépôt Adobe](https://github.com/adobe-fonts/source-serif) · [OFL, nom réservé Source](https://raw.githubusercontent.com/adobe-fonts/source-serif/release/LICENSE.md) |
| TALA-FONT-005 | Noto Sans | Candidat de base et de fallback linguistique | Droit/italique ; poids 100–900, largeur 62,5–100 | [Métadonnées Google Fonts](https://raw.githubusercontent.com/google/fonts/main/ofl/notosans/METADATA.pb) · [OFL](https://raw.githubusercontent.com/google/fonts/main/ofl/notosans/OFL.txt) |

Ces usages sont des choix de conception proposés, pas des résultats d’essai. Les métadonnées déclarent des sous-ensembles latins étendus pour ces familles, et d’autres écritures selon la famille. Elles ne prouvent pas que chaque caractère de chaque langue souhaitée est présent dans le fichier qui sera finalement livré. Noto Sans ne dispense pas de sélectionner des familles complémentaires pour les écritures absentes du fichier retenu.

## Conditions à conserver à l’intégration

L’OFL permet l’embarquement et la redistribution avec une application, sous ses conditions. Le paquet distribué doit conserver les mentions de copyright et la licence. La police ne peut pas être revendue seule. Une version modifiée doit respecter les noms réservés ; la licence du logiciel TALA et celle de la police restent distinctes. Le texte ou la vidéo produits ne sont pas placés sous OFL du seul fait d’utiliser la police. [Licence Inter lue](https://raw.githubusercontent.com/google/fonts/main/ofl/inter/OFL.txt), [licence Source lue](https://raw.githubusercontent.com/adobe-fonts/source-sans/release/LICENSE.md).

Avant intégration, fixer une version ou un commit, enregistrer la provenance et l’empreinte SHA-256 de chaque fichier réellement livré, puis embarquer sa licence correspondante. Les liens `main`/`release` ci-dessus sont des références de recherche susceptibles d’évoluer.

Ne pas supposer qu’une apparence similaire autorise à réutiliser une police propriétaire de CapCut, TikTok, du système ou d’un autre catalogue. Une capture d’aperçu documente un comportement ; elle ne fournit pas les droits d’embarquer son fichier.

## Contrat technique proposé pour TALA

Le futur modèle devra conserver une identité de police stable, une version de fichier, les paramètres effectivement pris en charge et la stratégie de remplacement. Le même fichier autorisé devra servir à l’aperçu et au rendu final lorsque la fidélité est annoncée. Une famille variable ne doit pas apparaître comme variable si le renderer n’applique que des instances statiques.

Lot de départ proposé : un nombre réduit d’instances statiques validées visuellement, avec aperçu de la phrase saisie, nom lisible, sélection explicite et message en cas de téléchargement indisponible. Le catalogue ne doit pas dépendre d’un nom système non maîtrisé pour l’export serveur.

## Validation avant statut opérationnel

- Tester `Été à Kinshasa — déjà vu ?`, majuscules accentuées, chiffres, ponctuation et mots longs ; ajouter les textes exacts des langues retenues par le produit.
- Vérifier ligatures, fallback, retours de ligne, alignement, contours, ombres, fond et limites du cadre aux ratios 9:16, 1:1 et 16:9.
- Exporter les mêmes chaînes avec les mêmes fichiers et paramètres ; comparer les positions, métriques, glyphes manquants et coupures à des timestamps identiques.
- Vérifier les états de police absente, téléchargement annulé, cache supprimé et restauration d’un brouillon.
- Mesurer l’effet du chargement et du changement de police sur l’interface et la mémoire. Aucun gain de performance n’est établi par cette recherche.

État : **licences et métadonnées documentées ; aucune police candidate intégrée, testée dans TALA ou comparée à un export par cette tâche**.
