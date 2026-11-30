# TALA — refonte des surfaces sociales web

## Périmètre et architecture constatés

Audit du 6 novembre 2026, à partir de l’état du répertoire de travail, qui contenait déjà des changements sur la capture, le feed et les métadonnées vidéo. Ces changements sont conservés. L’application native `mobile/` n’est pas modifiée par cette refonte web.

- Next.js 16.4.4, React 19.3, TypeScript, App Router ; documentation CSS du paquet Next installé consultée avant modification.
- CSS natif, polices locales Inter et Plus Jakarta Sans ; pas de Tailwind ni de bibliothèque d’icônes externe. `Icon.tsx` est la famille SVG commune.
- Palette existante : fond `#0e1012`, surfaces `#191b1e`, accent `#ffc64b`. Logo `Brand` conservé.
- Routes : `/`, `/regarder/[id]`, `/profil/[username]`, `/recherche`, `/compte` et onglets internes de compte.
- BFF `/api/community`, `/api/watch`, `/api/session` devant les services NestJS. Cookies de session, OIDC et protection CSRF conservés.
- Feed chronologique filtrable (short/long, créateur, hashtag, abonnements, favoris), IntersectionObserver, impression/watch tracker, historique et économie de données existants.
- Lecteur HLS chargé dynamiquement, MP4 natif, sous-titres, renouvellement des URL signées et nettoyage des lecteurs existants.
- API réelle pour commentaires, réponses, likes de commentaires, épingles, abonnements, messages et bibliothèques. Aucun écran de notifications identifié : aucun lien fictif ajouté.

## Références et contrat visuel

Références documentaires officielles :

- [TikTok — adaptation aux grands écrans](https://newsroom.tiktok.com/larger-screens?lang=en) : distinction entre surface vidéo et navigation, adaptation à la taille disponible.
- [Instagram — présentation de Reels](https://about.fb.com/news/2020/08/introducing-instagram-reels/) : découverte, interactions sociales et accès aux créations d’un profil.
- [TikTok — accessibilité](https://support.tiktok.com/en/using-tiktok/accessibility) : conserver les réglages et sous-titres accessibles.

Ces sources documentent les principes ; elles ne constituent pas une inspection connectée des versions actuelles des interfaces concurrentes. Aucun graphisme propriétaire, contenu ou branding concurrent n’est repris.

Contrat TALA : vidéo prioritaire, ratio préservé par `object-fit: contain`, lecture sur fond sombre, ambre pour les états actifs ; conversation indépendante du lecteur. Rail desktop étendu ou compact, rail automatique sur tablette, navigation inférieure du feed sur mobile. Les actions correspondent uniquement aux routes prises en charge. Les délais réseau, erreurs et contenus absents restent explicites.

## Matrice de l’audit et corrections

| Surface | Problème constaté dans le code | Gravité | Propriétaire / correction | Impact |
| --- | --- | --- | --- | --- |
| Détail vidéo | Lecteur isolé, sans actions ni conversation | P0 | `WatchVideo`, route regarder : lecteur partagé, panneau informations et commentaires | Continuité entre lien partagé et découverte |
| Détail desktop | Défilement global du contenu de lecture | P0 | `premium.css` : hauteur disponible, deux panneaux, liste indépendante | La vidéo reste en place pendant la conversation |
| Commentaires mobiles | Styles de drawer et styles globaux concurrents ; formulaire dans le scroll | P0 | `Comments`, styles dédiés chargés après les styles existants | Bottom sheet, agrandissement, geste sur poignée et composer fixe |
| Réponses | Liste à plat, indication de réponse sans regroupement | P0 | Regroupement par parent, réduction/expansion, contexte si parent hors page | Conversation lisible même avec pagination |
| Pagination | Concaténation de commentaires sans déduplication ni verrou | P1 | Déduplication par ID, état de chargement et protection des chargements concurrents | Évite les doublons et les demandes répétées |
| Commentaire | Date, identité et capacités de likes/épingles retournées mais inexploitées | P1 | Avatar initial, auteur, date et horodatage complet, état épinglé, likes réels | Hiérarchie et contexte de conversation |
| Composer | Publication autorisée à vide, saisie sans état invité explicite | P1 | Texte nettoyé, limite réelle de 1000 caractères, compteur, désactivation, connexion, erreur | Retour clair sur l’état de publication |
| Lecteur | Absence de volume et de plein écran explicites | P0 | `FeedPlayer` : contrôles réels, raccourcis K/espace et M, clic pause | Lecture accessible avec commandes cohérentes |
| Feed | Éléments hors écran encore atteignables au clavier | P1 | `FeedCard` : `inert` sur les cartes inactives | Le focus suit l’expérience active |
| Navigation | Abonnements/favoris pris en charge mais absents du rail ; boutons compacts sans nom garanti | P1 | `Feed` : liens réels, noms accessibles, titres, commande de réduction | Navigation plus directe et utilisable sans libellés visibles |
| Compte | Accès sécurité seulement depuis le profil | P1 | `Account` : entrée Compte et sécurité | Accès permanent aux réglages réels |
| Profil public | Aucun aperçu des publications sur la page profil | P1 | `CreatorVideos` : shorts, vidéos longues, épinglées et republications | Consultation des créations sans quitter le profil |
| Cartes | Image absente sans traitement, vues absentes remplacées par zéro | P1 | `Space` : repli visuel, vues uniquement si retournées, durée si présente | Aucune statistique fabriquée |
| Recherche | Hashtags affichés comme simple texte | P1 | `Space` : liens vers le filtre existant | Découverte accessible au clavier |
| Validation | ESLint analysait des dossiers `.next-*` générés | P1 | Exclusion des sorties de compilation | Lint limité aux sources du projet |

## Design system

`tokens.css` conserve la palette et les aliases historiques. Il ajoute surfaces sémantiques vidéo/overlay, tailles typographiques, dimensions de navigation et panneau, niveaux de superposition et ombre flottante. Feedback 180 ms et ouverture 220 ms ; réduction des mouvements respectée, y compris sur les pseudo-éléments.

`premium.css` possède les styles communs aux surfaces sociales et leurs adaptations. Les règles des composants existants sont préservées ; cette feuille, importée après `styles.css`, corrige explicitement leur composition. Les seuils sont documentés : 700 px (navigation inférieure), 950 px (rail compact automatique), 1000 px (conversation du détail), 1250 px (conversation du feed). Ces seuils CSS restent littéraux car les propriétés personnalisées CSS ne s’utilisent pas directement dans les media queries.

Les cibles principales visent 44 px minimum ; la poignée dispose aussi d’un bouton d’expansion. Les commentaires utilisent un dialogue natif sur mobile : focus modal, Échap, fermeture explicite et retour au bouton déclencheur. Le geste de fermeture est limité à la poignée pour éviter de concurrencer le scroll de la conversation.

## Fichiers de cette intervention

- Design : `web/src/app/tokens.css`, `premium.css`, `layout.tsx`.
- Navigation et feed : `components/feed/Feed.tsx`, `FeedCard.tsx`, `FeedPlayer.tsx`, `SocialActions.tsx`, `VideoDetails.tsx`.
- Détail : `components/WatchVideo.tsx`, `app/regarder/[id]/page.tsx`.
- Profils/recherche/compte : `components/Space.tsx`, `Account.tsx`, `feed/CreatorVideos.tsx`, `app/profil/[username]/page.tsx`.
- Composant créé : `components/feed/Comments.tsx`, partagé par le feed et le détail.
- Icônes : `components/Icon.tsx`.
- BFF : autorisation précise des routes existantes de likes de commentaires et publications publiques épinglées/republiées ; pas de changement d’authentification ni de modèle métier.
- Validation : `web/test/video-detail-flow.mjs`, parcours existants `clients.e2e.mjs` et `feed-flow.mjs`, exclusions ESLint et compilation isolée.

## Limites à conserver explicites

- Les réponses et les commentaires partagent une pagination serveur chronologique. Un parent non encore chargé n’est pas inventé ; la réponse conserve un libellé de contexte. L’interface n’annonce pas un total de réponses que l’API ne fournit pas.
- Les badges de vérification, les suggestions de mentions, GIF et fonctionnalités de traduction ne sont pas inventés. Les mentions/hashtags de la vidéo utilisent les liens réels existants.
- Le détail n’invente pas de vidéos précédente/suivante en l’absence de contexte de collection. Le feed conserve cette navigation.
- Le renouvellement HLS/MP4, les restrictions de lecture et les politiques d’autoplay restent ceux des lecteurs existants. Les essais locaux de lecture MP4 ne certifient pas les parcours Mux distants.
- L’ouverture des commentaires suspend la lecture mobile en conservant sa source et sa position ; un contrôle navigateur vérifie l’absence de nouvelle requête de lecture à la fermeture.
- La conformité WCAG 2.2 AA complète nécessite encore un audit avec lecteurs d’écran, appareils tactiles physiques et outils de contraste ; ne pas assimiler les contrôles clavier et responsive à une certification.
- L’application React Native, les parcours de notifications absents et une refonte de la capture vidéo sont hors de cette intervention web.

## Validation

Résultats de fin d’intervention :

- `npm run lint` : réussi, sans avertissement. Les sorties de compilation sont exclues, pas les sources applicatives.
- `npm run typecheck` : réussi.
- `npm run build`, avec `NEXT_DIST_DIR=.next-premium` pour préserver le serveur existant : réussi. Les ajouts automatiques de cette compilation isolée dans `tsconfig.json` ont ensuite été retirés.
- `node test/clients.e2e.mjs` (commande du script `test:e2e`, même dossier de compilation) : réussi avec PostgreSQL isolé, services NestJS, worker FFmpeg et Edge headless.
- Parcours existant : identité, profil privé, CSRF, renouvellement de session, import vidéo depuis l’éditeur existant, publication, suppression, lecture MP4 réelle, sous-titres, feed, likes/sauvegarde, historique, MFA, récupération, export et fermeture du compte.
- Nouveau parcours : réponses et réduction/expansion, likes de commentaires via BFF, pagination de plus de 30 commentaires sans doublons, clavier K, volume, neuf largeurs (320, 375, 390, 430, 768, 1024, 1280, 1440, 1920), hauteur réduite 568 px, feuille mobile, publication, reprise sans rechargement et retour du focus, grille publique et profil à 320 px.
- Captures réellement inspectées : détail desktop, vidéo mobile, commentaires mobiles et profil public mobile. Corrections consécutives : largeur native du dialogue, padding du titre, retour du focus après disparition du dialogue et conservation de la source vidéo.
- Aucun message d’erreur JavaScript ni violation CSP détecté par la suite E2E.
- Contrôle navigateur complémentaire réussi : réduction/développement manuels du rail (84/228 px), rail automatique à 768 px, cinq liens mobiles à 320 px sans débordement, transitions désactivées avec `prefers-reduced-motion`.

Les images de validation sont des captures de fixtures isolées, pas des données de démonstration introduites dans l’application. Elles se trouvent dans `web/.local/tala-detail-desktop.png`, `tala-detail-mobile.png`, `tala-comments-mobile.png` et `tala-profile-mobile.png`.

Restent à vérifier manuellement : Safari/iOS et Android physiques, geste tactile et clavier virtuel, zoom navigateur, lecteur d’écran, plein écran selon les navigateurs, partage natif, parcours Mux distant, recherche et messages multiutilisateurs de bout en bout. Les notifications n’ont pas de surface dédiée identifiée dans ce frontend.

Contrastes calculés sur les tokens conservés : texte secondaire/surface **6,95:1**, accent/fond **12,19:1**, bordure de champ/surface **3,44:1**. Ces mesures portent sur ces paires, pas sur tous les pixels d’une vidéo ni sur tous les composants historiques.

## Deuxième passage · 9 novembre 2026

L’interface utilisait des navigations distinctes selon la page. Le feed et le détail partageaient déjà le lecteur et les API sociales, mais le détail séparait les actions de la conversation. La fermeture repartait vers l’accueil, les menus ne partageaient pas les mêmes règles de focus, et la recherche perdait sa requête en quittant la page. L’éditeur web ouvrait directement la caméra. Le fichier de référence `1000278034.mp4` est resté introuvable dans le dépôt et les pièces jointes accessibles.

| Surface | Constat | Mise en œuvre |
| --- | --- | --- |
| Navigation | Rails divergents et préférence limitée au feed | `AppNavigation` et `NavigationProvider` partagés. Largeurs 228 et 84 px, adaptation automatique à 1100 px et cinq destinations mobiles à partir de 700 px. |
| Détail | Actions sociales au-dessus du lecteur, retour vers l’accueil | Route dédiée conservée pour les liens directs. Actions dans le panneau de droite sur desktop, actions au bord du lecteur sur mobile. Retour historique avec restitution du focus. |
| Contexte | Le scroll interne du feed échappait à la restauration du document | `VideoNavigation` conserve une référence de lecture par onglet. Cache mémoire limité à trois instantanés et cinq minutes, isolé par profil et filtres. |
| Menus | Gestion inégale d’Échap et du clic extérieur | `Disclosure` et `useDismissible` pour les préférences, la lecture et les options. `Dialog` natif pour les listes de relations publiques. |
| Commentaires | Rechargement de la première page après publication et regroupement quadratique des réponses | `CommentItem`, `CommentComposer` et `RelativeTime`. Regroupement par parent en une passe, actualisation des pages déjà chargées et confirmation de publication. |
| Profils | Liens de format redondants et aucun état de suivi sur le profil public | Comptages issus des listes publiques. Action de suivi disponible quand le résumé social d’une vidéo publique fournit la relation. Onglet de publications conservé dans l’URL. |
| Recherche | Requête volatile, attente et reprise peu explicites | `WebSearch`, requêtes annulables, filtres sur les résultats retournés, états initial/vide/erreur, reprise et requête partageable. |
| Publication | Caméra ouverte d’emblée et import discret | Étapes import, aperçu, préparation de la publication. Zone de dépôt, validation du type et du poids, caméra sur demande, progression et reprise existantes. |
| Petites hauteurs | Panneaux et menus risquaient de réduire la zone de conversation à zéro | Métadonnées et composer plus compacts, menu borné par la hauteur disponible et repli vers un scroll vertical de la page sur les fenêtres très basses. |

Les icônes de l’éditeur utilisent la famille SVG du produit. Les couleurs du texte des boutons, les dimensions du rail, les surfaces et les durées se réfèrent aux tokens. Les profils privés, l’upload par morceaux, les recettes de montage et les permissions sociales continuent d’utiliser les contrats du backend.

| Mouvement | Durée CSS | Comportement |
| --- | --- | --- |
| Réduction ou ouverture du rail desktop | 220 ms | Largeur du rail et marge du contenu synchronisées. Le rail automatique des petites largeurs se recalcule immédiatement. |
| Ouverture des menus | 180 ms | Opacité et déplacement vertical de 4 px. Échap et clic extérieur ferment immédiatement. |
| Feuille de commentaires mobile | 220 ms | Entrée verticale de 32 px et opacité. Les commandes de fermeture restent utilisables pendant l’entrée. |
| Dialogue des relations | 220 ms | Opacité et déplacement de 4 px. Le dialogue natif gère le focus modal. |
| Miniature en attente | 1 400 ms | Pulsation discrète uniquement tant que l’image n’est pas disponible. |

La préférence de mouvement réduit neutralise ces animations. Le compte de vues, la date de publication et l’état de suivi dépendent des données retournées. Le backend limite la recherche à 100 caractères et retourne des résultats bornés sans curseur. Les notifications, les suggestions de mentions et les fonctionnalités de recherche sans endpoint dédié restent hors du périmètre fonctionnel de cette version.

| Fichiers | Intervention |
| --- | --- |
| `web/src/app/layout.tsx`, `tokens.css`, `premium.css`, `profil/[username]/page.tsx`, `recherche/page.tsx`, `regarder/[id]/page.tsx` | Assemblage du rail et des feuilles de styles partagées, états responsive et entrées publiques. |
| `web/src/components/navigation/AppNavigation.tsx`, `VideoNavigation.tsx`, `ui/Dialog.tsx`, `Disclosure.tsx`, `RelativeTime.tsx`, `useDismissible.ts` | Composants et comportements partagés créés. |
| `web/src/components/Account.tsx`, `Space.tsx`, `WatchVideo.tsx`, `Icon.tsx`, `VideoGrid.tsx`, `search/WebSearch.tsx` | Compte, détail, icônes, grille extraite et recherche. |
| `web/src/components/feed/Feed.tsx`, `FeedPlayer.tsx`, `SocialActions.tsx`, `VideoDetails.tsx`, `Comments.tsx`, `CommentItem.tsx`, `CommentComposer.tsx`, `comment-types.ts`, `CreatorConnections.tsx`, `CreatorVideos.tsx`, `api.ts` | Lecture, restauration du feed, actions, commentaires et profils. |
| `web/src/components/creation/CreateVideo.tsx`, `creation.css` | Entrée par import, dépôt, contrôles du fichier et présentation des étapes. |
| `web/test/clients.e2e.mjs`, `video-detail-flow.mjs`, `visual-qa.mjs` | Contrôles d’import, navigation, régressions de mise en page et zoom natif. |

Le contrôle visuel utilise `TALA_QA_ORIGIN` sur une instance locale avec des vidéos publiques. La préférence de zoom est écrite dans un profil Edge isolé sous `web/.local`. [Implémentation du zoom Chromium](https://chromium.googlesource.com/chromium/src/%2B/4a8573cb240df29b0e4d9820303538fb28e31d84/chrome/browser/ui/zoom/chrome_zoom_level_prefs.cc)

Les pages publiques et le layout chargent le rail commun. La page Recherche est rendue à la demande pour que ses scripts portent le nonce de la politique CSP. L’input attend l’initialisation du client et la restauration de la requête. Les captures ont également révélé une transition de largeur pendant le passage au mode mobile, un lien ambre sur fond ambre dans la feuille de commentaires et une grille sans ses styles lors d’une ouverture directe du profil. Le changement de format répond maintenant sans transition, le lien utilise le token de texte sur accent et le layout charge la feuille de styles partagée de la grille.

Le parcours complet Edge sur base de test isolée a validé l’import d’un MP4 par dépôt, le rejet d’un fichier texte, la lecture réelle, les sous-titres, les interactions, l’historique, les commentaires, les dix largeurs et le retour au profil ou à la recherche. Il a aussi validé le profil privé, OIDC, CSRF, le renouvellement de session, MFA, la récupération, l’export et la fermeture du compte.

Le build de production final, le contrôle TypeScript, le lint, la suite E2E complète et le contrôle visuel ont réussi. La compilation isolée a utilisé `NEXT_DIST_DIR=.next-premium`. Le passage E2E a utilisé `TALA_E2E_STARTUP_TIMEOUT_MS=90000` pour le démarrage des services sur cette machine.

Le contrôle visuel sur l’API locale a confirmé le plein écran, Échap, le clic extérieur, la restitution du focus, la vidéo indisponible et la relance d’une recherche après une réponse 503 simulée. Il a aussi couvert le profil public ouvert directement à 320 px et, à 1024 × 568, un chargement retardé, une description longue et un pseudonyme de 30 caractères. Le zoom natif Edge de 200 % donne 708 px CSS dans une fenêtre de 1440 px, un ratio de pixels de 2 et un `scrollWidth` de 708 px. La transition du rail est de 0 s avec mouvement réduit. Les durées lues dans le navigateur sont de 220 ms pour le rail et la feuille, et 180 ms pour le menu. Une trace de ce scénario a enregistré une tâche de 56 ms et 0,253 de déplacements cumulés sur la séquence, qui inclut les redimensionnements. Ce relevé décrit cette exécution. Une mesure comparative de performance sur des parcours fixes reste à faire.

Les captures du premier passage ont été conservées dans `web/.local/overhaul-before/`. Les captures Edge du deuxième passage sont dans `web/.local/overhaul-after/`, complétées par `web/.local/tala-import-desktop.png` et les captures des fixtures de commentaires et de recherche. Les captures utilisent selon le cas une vidéo publique locale ou une mire FFmpeg dans une base isolée.

Les vérifications restantes portent sur Safari, les appareils tactiles physiques, la lecture Mux distante et l’audit WCAG complet au lecteur d’écran. Les données de recherche sont bornées par l’API existante. Le retour utilise les données encore disponibles dans le feed ou la grille, et revient à l’accueil pour un lien vidéo ouvert directement.

## Passage final · 9 novembre 2026, build de production

Cette passe a contrôlé le build `next start` réel sur `127.0.0.1:3000`, l’API `4001` et l’authserver `4000`, sans serveur de développement. L’origine HTTP locale exige `ALLOW_LOCAL_HTTP=true` dans `web/src/lib/config.ts`; ce verrou n’a pas été retiré du code.

- Matrice responsive : neuf largeurs (320, 375, 430, 768, 1024, 1280, 1440, 1920, 2560) sur les quatre surfaces (feed, recherche, profil, détail), soit 36 combinaisons. Aucun débordement horizontal (`scrollWidth` = `innerWidth`) et aucun texte visible rogné détecté.
- Structure mesurée : barre inférieure de 66 px jusqu’à 430 px; rail de 84 px à 768–1024 px; rail de 228 px à partir de 1280 px; carte de feed pleine largeur à 320/375/430 px et largeur fixe de 520 px au-delà; panneau de commentaires de 379×406 px dans le détail à 1280 px.
- Recherche à 390 px : le lien retour mesure 67×44 px, les quatre filtres tiennent dans 358×58 px, les résultats réels s’affichent (un créateur pour « mb ») et l’état vide des défis est explicite. La capture de production a été refaite après attente de `.search-result-count` pour ne pas photographier l’état de chargement.
- Détail vidéo à 390 px : dix commandes interactives visibles, toutes au moins 44×44 px. Le bouton Commentaires ouvre un panneau fixe de 641 px de haut avec poignée, bouton d’agrandissement, squelette de chargement, fermeture et appel à la connexion. Échap ferme le dialogue natif, le focus est déplacé dans le panneau et la politique de mouvement réduit est active.
- Profil à 1280 px : le logo dupliqué est masqué (`display: none`), la grille et les onglets restent stables.
- Erreurs attendues uniquement : requêtes anonymes en 401 et avertissement CSP pour la redirection OIDC locale; aucune erreur JavaScript produit par les surfaces.

La vidéo de référence `1000278034.mp4` reste absente du dépôt et des pièces jointes accessibles; seules `.local/reference-video/overview.jpg` et `end.jpg` existent. Aucune observation n’en a été inventée. Les contrôles Safari/iOS, lecteurs d’écran, Mux distant et audit WCAG complet restent hors de cette validation.
