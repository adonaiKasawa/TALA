# Validation des stories sur Android

Tecno CK7n, Android 14, 360 dp. La version de validation utilise les composants de profil et de stories de TALA, le sélecteur natif et une API NestJS avec PostgreSQL et FFmpeg. Le compte et la base de test sont isolés de l’environnement de développement courant.

| Parcours sur le téléphone | Résultat |
| --- | --- |
| Sélectionner un PNG, publier et ouvrir la story | L’image et sa légende sont visibles. Le serveur a enregistré un JPEG avec une expiration à 24 heures. [Capture](android-photo-360.png) |
| Sélectionner un MP4, publier et lire la story | La légende et la vidéo sont visibles. Deux captures espacées d’une seconde montrent des images différentes dans le lecteur natif. PostgreSQL a enregistré le média en `video/mp4`. [Capture](android-video-360.png) |
| Créer un album avec une story expirée et une story récente | Les deux photos s’ouvrent dans l’ordre choisi. [Capture](android-highlight-360.png) |
| Ouvrir le même profil en visiteur | Le profil affiche son état privé et l’album est inaccessible. [Capture](android-private-360.png) |
| Renommer l’album et inverser les deux stories | Le nouveau nom s’affiche sur le profil et les nouvelles positions sont enregistrées dans PostgreSQL. |
| Supprimer une story depuis l’archive | La story disparaît de PostgreSQL et de l’album. L’autre story de l’album reste disponible. |
| Supprimer l’album | L’album disparaît de PostgreSQL et les deux stories restantes sont conservées. |
