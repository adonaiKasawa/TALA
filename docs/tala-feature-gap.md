# TALA — écarts et traçabilité

Actualisation du 16 novembre : [trois VFX Unity CC0 temporels, grille de stickers cinq/six colonnes et aperçus animés des transitions](qa/studio-vfx/README.md). Les entrées historiques « effets vidéo temporels absents » sont remplacées par cette portée limitée : un VFX global à la fois, sans tracking ni multipiste. Les transitions restent globales ; l'aperçu de carte utilise deux vignettes et ne remplace pas l'export complet.

État de travail du 13 novembre 2026. La mission passe de l'exploration à l'intégration. Les références ne sont pas rouvertes quand les preuves existantes suffisent. [Inventaire individuel](tala-reference-inventory.md).

## Capacités ajoutées le 16 novembre

Les lignes d'état initial ci-dessous constituent l'audit de départ. Les capacités courantes sont mises à jour ici avec leurs preuves, sans assimiler ces lots à l'ensemble des effets CapCut/TikTok.

| Capacité | Implémentation courante | Validation | État |
| --- | --- | --- | --- |
| Panneaux / timeline | Timeline visible au montage et en découpe, masquée dans les autres outils ; flèches de continuation | Tests d'interaction et captures natives | Validée |
| Stickers | 105 PNG Fluent Emoji / MIT, recherche, catégories, ajout au décor | Parcours mobile/web, sticker visible sur appareil | Validée |
| Effets graphiques | 18 lumières, cadres et textures, export dans le décor PNG | Parcours web et halo visible sur Android | Validée |
| Transitions | 30 choix globaux compilés vers FFmpeg | 30 graphes encodés et inspectés | Validée |
| Texte minuté animé | Cinq animations + sans, huit styles ; aperçu et ASS | Parcours UI, tests de sécurité/temps courts, 14 rendus encodés | Validée |
| Effets vidéo temporels, calques libres animés, jonctions indépendantes | Non inclus dans ces catalogues | Pas de preuve d'intégration | Non commencée |

[Dossier de validation et limites du lot](qa/studio-catalogs/README.md).

## Architecture constatée

- Mobile : React Native 0.88.1 / React 19.3, lecteur react-native-video 6.19.3, Vision Camera 5.2.4, SVG, ViewShot, Documents Picker et BlobUtil. États locaux React, brouillon JSON atomique et médias privés ; native `StudioMediaModule.kt` pour inspection et vignettes.
- Web : Next 16.4.4 / React 19.3, lecteur HTML/HLS.js, état React dans `CreateVideo`, dessin et décor canvas. Pas d'historique complet du projet.
- API : Nest 11, PostgreSQL/Prisma, tâches BullMQ ou mode local, FFprobe/FFmpeg, Mux et stockage privé. La recette stricte est fixée à la création du brouillon serveur. Aucun changement destructif de base n'est nécessaire au premier lot.
- AuthServer : service Nest distinct. Aucun remplacement de l'authentification prévu.
- Montage : une piste vidéo ordonnée, dix clips maximum ; coupe/vitesse/mute par clip ; cadrage, décor PNG, textes minutés et correction globaux. Huit transitions, chevauchement fixe. Le lecteur de travail ne compose pas visuellement deux clips ; l'aperçu encodé fait foi.
- Les commentaires et comportements sociaux déjà validés restent préservés. Les modifications locales antérieures à cette mission ne sont ni annulées ni attribuées à celle-ci.

## Correspondance de capacités

« Implémentée non testée » désigne du code existant sans revalidation complète dans cette mission. Aucun état « Validée » n'est attribué par la seule présence d'un bouton.

| Fonction observée | Preuve | Comportement cible | État initial TALA / écart | Implémentation / lot | Test et validation attendus | État |
| --- | --- | --- | --- | --- | --- | --- |
| Annuler / rétablir | TIKTOK-0194 à 0197, durée 6/12 s | Restaurer le projet exact, invalider redo après nouvelle commande ; sélection hors historique | Mobile : historique du seul clip courant ; web absent | Lot 1, `project-history.ts`, Wizard et Composer | Tests intégrés mobile et web ; retrait/restauration et lecture en localProfile sur appareil ; décors et export complexe à étendre | Validée |
| Retrait d'un clip | Timeline / contrôles identifiés, geste précis insuffisamment documenté | Retrait réversible, dernier clip conservé, pas d'effacement d'un média référencé par Undo | Suppression immédiate du fichier privé | Lot 1, rétention du média jusqu'à fin/remplacement du projet | Retrait/restauration et lecture vérifiés sur appareil ; nouvel export à vérifier | Validée |
| Import multiple et brouillon | CAPCUT-0041 à 0046, TIKTOK-0182 à 0185 | Respect des permissions, clips réels, restauration | Mobile codé ; cache vignettes régénéré ; web fichiers en mémoire | Conserver contrats, améliorer persistance par lots | Réouverture, permission limitée, erreur média, isolation utilisateur | Implémentée non testée |
| Trim / scrubbing / timeline | CAPCUT timeline historique, TIKTOK-0186/0187 | Horloge source/projet précise, sélection indépendante de la lecture | Fonctions pures déjà testées ; pas de split/duplication | Lot 2 : commandes de clips et identités stables avant multipiste | Durée, vitesse, bords, export réel et parcours appareil | Non commencée |
| Vitesse / courbes | TIKTOK-0188 à 0194 | Constante cohérente preview/export ; courbe originale avec modèle documenté | 0,5/1/1,5/2 présent ; courbes absentes ; Flash In seulement observé, équation inconnue | Ne pas inventer les paramètres de Flash In ; modéliser un contrat original | Cadence, audio, durée, undo et export | Non commencée |
| Transitions | Relevé CapCut partiel ; huit transitions TALA indépendantes déjà présentes | Jonctions et durées explicites ; aperçu fidèle | Transition globale, rendu de travail incomplet | Lot rendu : schéma versionné, transitions par jonction | Comparaisons même vidéo/timestamp, FFprobe et export | Non commencée |
| Texte et police | CAPCUT-0052 à 0058, 0065 ; catalogue de noms | Texte éditable, métriques et licence cohérentes | Décor PNG global ; pas de catalogue de fontes licenciées | Modèle de calques temporels et provenance des fontes | Position/rotation/échelle, preview/export | Non commencée |
| Intro / sortie / boucle du texte | CAPCUT-0115 à 0124 et export 0127 | Trois états cumulables, paramètres distincts, résultat exporté | Absents ; ne pas limiter au bouton d'animation | Lot calques, interpolation originale et export | Instants identiques, début/fin et boucles | Non commencée |
| Contour / ombre / courbe | CAPCUT-0095 à 0114 | Paramètres opérationnels, réinitialisation fiable | Fond et couleur présents ; pas de courbure | Intégrer après représentation des calques | Valeur zéro, reset, historique, lisibilité | Non commencée |
| Filtre et intensité | TIKTOK-0143 à 0147, valeurs 30/80 | Retour immédiat, intensité et reset | Quatre apparences et contraste/saturation ; 47 noms ne donnent pas les algorithmes | Effets originaux, paramètres communs client/serveur | Mêmes images et espace couleur, mémoire | Non commencée |
| Caméra : minuteur / vitesse | TIKTOK-0134 à 0142, 0180 | Valeur choisie lisible, annulation, vitesse effectivement rendue | Caméra, torche, minuteur, prises multiples codés ; vitesse de capture absente | Revalidation matériel puis retiming explicite | Permissions, interruption, son, export | Implémentée non testée |
| Retouche / AR | TIKTOK-0132/0133 | Contrôles explicites et vrais effets faciaux | Observation d'une bascule sans visage suivi ; moteur absent | Pas de faux filtre beauté ; évaluer moteur/licence/CPU/GPU | Visage réel autorisé, tracking, consommation et export | Bloquée |
| Disposition / téléprompteur | TIKTOK-0170 à 0178 | Disposition non destructive et script lisible | Pas de correspondance complète | Lot caméra, sans importer des assets propriétaires | Enregistrement et fidélité, annuler/restaurer | Non commencée |
| Audio source | CAPCUT-0051 | Mute/restauration immédiate et export cohérent | Codé par clip | Couvrir dans historique | Clip muet/non muet, durée et synchronisation | Implémentée non testée |
| Pistes audio, voix, musique | Relevés audio incomplets | Assets autonomes, droits, trim/volume/fades, plusieurs pistes | Aucun modèle de pistes indépendantes | Contrat assets + mixage, pas de banque copiée | Audio exporté, sync, droits et cas sans audio | Non commencée |
| Keyframes, masques, overlays | CAPCUT historique masques ; paramètres partiels | Calques et animation déterministes | Décor statique seulement ; pas de moteur général | Lot compositeur après format de projet | Alpha, ordre, durée et preview/export | Non commencée |
| Export / réglages | CAPCUT-0125 à 0129, MP4 vérifié | Réglages supportés, progression, reprise, erreurs explicites | Backend présent ; réglages résolution/fps non exposés | Profil explicite et capacités serveur | Export réel, décodage, dimensions, son, reprise | Implémentée non testée |
| Feed, profil, découverte, navigation | Hors périmètre des nouvelles preuves du studio | Préserver comportements validés, corriger écarts démontrés | Écrans existants, nombreuses modifications préexistantes | Revalidation ciblée ; commentaires préservés | Parcours invités/authentifiés, 320/360/411 dp | Implémentée non testée |

Les capacités non décrites dans le journal (équations d'effets, ressources, licence des packs, paramètres invisibles) restent explicitement inconnues. La réalisation utilisera des primitives originales et les contrats TALA ; aucune extraction de ressources des références.
