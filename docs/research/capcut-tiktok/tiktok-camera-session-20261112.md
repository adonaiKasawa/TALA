# Caméra TikTok — observations du 12 novembre 2026

TikTok **47.1.4**, version installée relue avant lancement. TECNO CK7n, Android 14, 1080 × 2400 px, densité physique 480 dpi sans surcharge, échelle de police 1,0. Les nouvelles captures sont des PNG ADB natifs sans annotation ni masque ajouté.

Cette passe ouvre la caméra et ses paramètres sans enregistrer de nouvelle vidéo, conformément à la demande de ne plus créer de vidéos de test. L’aperçu montre le bureau, sans visage cible : la présence d’un contrôle de beauté ne valide donc ni retouche faciale ni tracking.

| Action | Réaction constatée | Preuve et limite |
| --- | --- | --- |
| Plus depuis Accueil | La caméra s’ouvre en mode PHOTO dans cet état déjà conservé par l’application. | [0130](screenshots/TIKTOK-0130-AFTER.png). PHOTO n’est pas annoncé comme défaut universel. |
| Appui 15 s | Le mode 15 s devient sélectionné et le bouton principal est rouge. | [0131](screenshots/TIKTOK-0131-AFTER.png). Aucun appui sur le déclencheur. |
| Retouche | Une coche rose apparaît sur l’icône ; aucun panneau détaillé ne s’ouvre. | [0132](screenshots/TIKTOK-0132-AFTER.png). État de bascule, pas validation d’un effet sur visage. |
| Second appui Retouche | La coche disparaît, retour à l’état antérieur. | [0133](screenshots/TIKTOK-0133-AFTER.png). |
| Chevron latéral | Les libellés des outils sont déployés ; Filtres et Vitesse deviennent accessibles. | [0134](screenshots/TIKTOK-0134-AFTER.png). |
| Vitesse | Liste verticale 3×, 2×, 1×, 0,5×, 0,3× ; 1× est initialement sélectionné. | [0135](screenshots/TIKTOK-0135-AFTER.png). Ce sont les valeurs proposées, pas des rapports d’encodage mesurés. |
| Choisir 0,5× puis rouvrir Vitesse | Le menu se ferme après choix ; la réouverture permet de constater la sélection. | [0136](screenshots/TIKTOK-0136-AFTER.png), [0137](screenshots/TIKTOK-0137-AFTER.png). Aucun fichier enregistré. |
| Revenir à 1× | Restauration du réglage initial. | [0138](screenshots/TIKTOK-0138-AFTER.png). |
| Minuterie | Délais 3s et 10s, limite 15s et bouton Démarrer le compte à rebours. 10s est sélectionné à l’ouverture. | [0139](screenshots/TIKTOK-0139-AFTER.png). L’état initial de ce téléphone n’est pas un défaut produit supposé. |
| 3s, puis 10s | La sélection change puis revient au délai initial. | [0140](screenshots/TIKTOK-0140-AFTER.png), [0141](screenshots/TIKTOK-0141-AFTER.png). Le décompte n’est jamais lancé. |
| Retour depuis Minuterie | Le panneau se ferme sans enregistrement. | [0142](screenshots/TIKTOK-0142-AFTER.png). |
| Filtres | Portrait, Paysage, Gastronomie, Life et Rétro sont visibles dans la barre ; Pur est sélectionné avec intensité 80. | [0143](screenshots/TIKTOK-0143-AFTER.png). La barre n’est pas encore entièrement parcourue à cette étape. |
| Lumineux | Le contour de sélection passe sur Lumineux. | [0144](screenshots/TIKTOK-0144-AFTER.png). Aperçu du bureau, pas validation de carnation ou de tracking. |
| Intensité réduite | La capture immédiate indique **30**, valeur réellement lue et non calculée depuis le geste. | [0145 — paramètre](screenshots/TIKTOK-0145-PARAMETER.png). |
| Intensité rétablie | La capture immédiate indique **80**, marque initiale. | [0146 — paramètre](screenshots/TIKTOK-0146-PARAMETER.png). |
| Pur | Retour au filtre sélectionné à l’ouverture. | [0147](screenshots/TIKTOK-0147-AFTER.png). |

Le parcours systématique des catégories et des listes de filtres est enregistré séparément dans [le rapport de navigation](metadata/tiktok-filters-scan-20261112.json). Un libellé relevé dans une liste reste **identifié**, tant que son propre réglage et son résultat n’ont pas été essayés. Les catalogues distants ne sont pas déclarés exhaustifs.

## Catalogue continu et gestion des filtres

Le défilement a traversé Portrait, Paysage, Gastronomie, Life, Rétro, Limit et N&B. **47 libellés distincts** ont été relevés dans [le catalogue chargé](camera-filters.md). L’onglet actif change automatiquement avec le carrousel : une capture peut couvrir une frontière de catégories. Le rapport conserve donc la catégorie active du viewport sans attribuer arbitrairement chaque vignette à cette catégorie.

Deux gestes supplémentaires après Monochrome conservent les mêmes libellés et positions : [0161](screenshots/TIKTOK-0161-AFTER.png), [0163](screenshots/TIKTOK-0163-AFTER.png), [0164](screenshots/TIKTOK-0164-AFTER.png). Cela atteste une fin de liste chargée sur cet appareil, pas l’exhaustivité du catalogue distant.

Le premier pilote supposait des listes séparées par catégorie. Il a été interrompu après constat de la synchronisation des onglets ; l’observation interrompue `0162` et ses captures sont conservées. Les premiers intitulés automatisés « Portrait — page… » décrivaient le point de départ : ils sont corrigés dans le journal documentaire avec l’onglet réellement actif à chaque étape.

Gérer ouvre un panneau avec catégories et cases de visibilité ([0165](screenshots/TIKTOK-0165-AFTER.png)). Les tentatives sur la case Lumineux ne confirment pas sa bascule dans les captures `0166`/`0167` ; elles restent non validées. Aucun succès de masquage ou de restauration d’un filtre n’est inventé. Les retours `0168`/`0169` ferment les panneaux.

## Dispositions et téléprompteur

Disposition ouvre son panneau avec une grille 2 × 2 active dans [0170](screenshots/TIKTOK-0170-AFTER.png). Aucune et cinq pictogrammes sont visibles. Le pictogramme à deux colonnes est essayé dans [0171](screenshots/TIKTOK-0171-AFTER.png), puis Aucune rétablit la composition simple dans [0172](screenshots/TIKTOK-0172-AFTER.png). Aucun fragment de capture n’est enregistré ; l’assemblage final des cases n’est donc pas validé.

Téléprompteur montre une aide précisant que le script n’apparaîtra pas dans la vidéo ([0173](screenshots/TIKTOK-0173-AFTER.png)). Son éditeur présente Paroles et Script ([0174](screenshots/TIKTOK-0174-AFTER.png)). La phrase originale `Chaque regard compte. TALA.` est effectivement saisie et reste visible après fermeture du clavier ([0175](screenshots/TIKTOK-0175-AFTER.png), [0176](screenshots/TIKTOK-0176-AFTER.png)). La croix annule la saisie et le placeholder initial réapparaît ([0177](screenshots/TIKTOK-0177-AFTER.png)). Ni sauvegarde du script ni défilement pendant une prise ne sont déclarés testés.

La réouverture finale de Vitesse confirme **1x selected=true** et **0.5x selected=false** ([0180](screenshots/TIKTOK-0180-AFTER.png)).

## Import d’un clip réel déjà autorisé

La galerie limitée de TikTok s’ouvre dans `0182`. La tuile plus affiche la demande Android proposant un accès limité, un accès global ou aucun ajout (`0183`). Cette demande disparaît avant l’action suivante : son motif de fermeture et un éventuel changement de permission ne sont pas inférés. Aucun accès global ni ajout à la sélection autorisée n’est déclaré accordé par le pilote.

Un clip réel **déjà accessible**, affiché 00:13, est sélectionné dans [0184](screenshots/TIKTOK-0184-AFTER.png) : la case passe à 1 et Suivant (1) devient disponible. Son import ouvre l’éditeur dans [0185](screenshots/TIKTOK-0185-AFTER.png), puis Modifier donne accès au montage avancé dans [0186](screenshots/TIKTOK-0186-AFTER.png).

Le fichier d’origine correspondant a été retrouvé et son SHA-256 comparé à sa copie locale inchangée. Il contient une vidéo H.264 576 × 1024 de **12,643644 s** et une piste AAC de **12,887143 s** ; le conteneur mesure **12,887143 s**. Le montage affiche 00:12 et une durée de clip arrondie à 12,6 s dans [0187](screenshots/TIKTOK-0187-AFTER.png). Ces valeurs n’établissent pas, à elles seules, une perte ou un défaut d’export. [Métadonnées et empreinte de la source](metadata/tiktok-real-import-20261112.json).

Les commandes visibles du montage comprennent Modifier, Son, Texte, Effets, Magie, Sous-titres ; sélectionner le clip expose Diviser, Remplacer, Supprimer, Vitesse et Recadrer. Le filigrane déjà présent appartient au média importé : aucune annotation ou ressource de marque n’est ajoutée aux captures.

## Vitesse du clip réel et historique

Le panneau de vitesse du montage est distinct de la vitesse de capture. Normal expose les repères **0.1x, 1x, 2x, 5x et 10x** ([0188](screenshots/TIKTOK-0188-AFTER.png)). La variation de vitesse constante n’est pas encore testée dans cette passe.

Courbe ouvre une liste de **huit options observées** : Aucun, Personnalisé, Montage, Temps forts, Défilement, Plan sur plan, Flash In et Flash Out. Le défilement dépasse le premier écran et atteint une fin stable : [0189](screenshots/TIKTOK-0189-AFTER.png), [0190](screenshots/TIKTOK-0190-AFTER.png), [0192](screenshots/TIKTOK-0192-AFTER.png), [rapport du parcours](metadata/tiktok-speed-curves-scan-20261112.json). Leur repérage ne prouve pas que chaque courbe a été appliquée.

| Commande réellement exécutée | Réaction confirmée | Preuve |
| --- | --- | --- |
| Flash In | Le préréglage devient sélectionné et son aperçu est déclenché. | [0193](screenshots/TIKTOK-0193-AFTER.png) et [capture immédiate](screenshots/TIKTOK-0193-PARAMETER.png) |
| Coche du panneau, libellée Fermer | Le clip affiche 6,8 s et la durée totale 00:06. Annuler est disponible ; Rétablir indisponible. | [0194](screenshots/TIKTOK-0194-AFTER.png) |
| Annuler | La durée totale revient à 00:12 ; Annuler devient indisponible et Rétablir disponible. | [0195](screenshots/TIKTOK-0195-AFTER.png) |
| Rétablir | Flash In revient, durée totale 00:06 ; Annuler disponible et Rétablir indisponible. | [0196](screenshots/TIKTOK-0196-AFTER.png) |
| Annuler de nouveau | Retour à 00:12, avec Rétablir disponible. | [0197](screenshots/TIKTOK-0197-AFTER.png) |

L’empreinte du fichier source sur le téléphone reste identique après ces essais. Le projet est laissé dans l’éditeur après annulation de Flash In ; aucun export TikTok, aucune Story et aucune publication ne sont effectués. La fidélité de l’encodage TikTok et les paramètres individuels des autres courbes restent à vérifier.

À la fin du clip apparaît une carte `light makeup`. Une frame décodée à 12 s dans **le fichier original** contient déjà cette carte : elle ne constitue pas une application d’effet AR pendant l’audit. Le [rapport source](metadata/tiktok-real-import-20261112.json) consigne cette distinction.

Les contrôles proposés dans les applications de référence restent distincts de l’implémentation TALA. Aucun pack, shader, LUT, modèle de visage ou autre ressource propriétaire n’est extrait pour être intégré au produit.
