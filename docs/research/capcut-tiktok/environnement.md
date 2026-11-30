# Environnement de référence — CapCut et TikTok sur appareil réel

Observation directe le 11 novembre 2026, sur le téléphone de l’utilisateur, applications installées et ouvertes via ADB. Aucun compte, abonnement ou contenu personnel n’est reproduit dans ce document.

## Appareil

| Élément | Valeur vérifiée |
| --- | --- |
| Fabricant / modèle | TECNO CK7n |
| Système | Android 14 |
| Résolution physique | 1080 × 2400 px, densité 480 dpi |
| Langue système | `fr-FR,en-US` |
| Thème | sombre (interface système et applications) |
| Échelle de police | 1,0 |
| Accessibilité activée | non (`accessibility_enabled=0`) |
| Luminosité | 94 / 255 au moment des relevés |
| Réseau | Wi-Fi + 4G, appels entrants observés pendant les tests |

Les captures `adb screencap` produisent des images 900 × 2000 ; les coordonnées d’interface sont exprimées en pixels appareil 1080 × 2400 (facteur 1,2). Les coordonnées citées dans les guides sont donc des repères sur cet appareil, pas une API stable.

## Applications

| Application | Paquet | Version | Activité de lancement |
| --- | --- | --- | --- |
| CapCut | `com.lemon.lvoverseas` | 19.7.0 | `com.vega.main.MainActivity` |
| TikTok | `com.zhiliaoapp.musically` | 47.1.4 | `com.ss.android.ugc.aweme.splash.SplashActivity` |

Compte : compte personnel de l’utilisateur, identité et abonnement non documentés ici. Les écrans « VIP » n’ont pas été ouverts pour éviter toute souscription ; les cadenas VIP visibles dans les catalogues sont signalés sans être testés.

## Média de test

Deux jeux de médias ont été utilisés :

1. **Vidéos réelles de l’appareil** (DCIM/Camera), utilisées dans le studio TALA : clips de 75,42 s et 16,42 s, puis un clip de 59,00 s ; import, découpe 12,11 → 28,53 s, fondu 0,25 s, publication réelle (voir `docs/qa/studio-mobile-refonte.md`).
2. **Clips neutres de référence** pour CapCut, afin de ne pas exposer de contenu personnel dans les captures :
   - trois clips 1080 × 1920, 6 s, 30 fps, H.264 + AAC, couleurs unies (#1B6B4A, #C0392B, #1F3A93), deux portant le texte « TALA TEST » ;
   - générés avec le ffmpeg embarqué du dépôt, poussés dans `/sdcard/DCIM/Camera/`, puis indexés par MediaStore.

## Protocole de confidentialité

- Les captures montrant un visage, une galerie personnelle, un appel entrant ou un écran d’ordinateur personnel restent dans `.local/reference-audit/` et ne sont pas versions dans `docs/`.
- Seules les captures neutres (projet CapCut à fond uni, hub de création TikTok avec couvertures UGC publiques) sont publiées sous `docs/research/capcut-tiktok/captures/`.
- Aucune vidéo personnelle n’a été exportée depuis CapCut ni publiée sur un service tiers.
- Aucun contournement de limite, de verrou VIP ou de DRM n’a été tenté.

## Reproductibilité

```bash
adb shell dumpsys package com.lemon.lvoverseas | grep versionName
adb shell dumpsys package com.zhiliaoapp.musically | grep versionName
adb shell wm size && adb shell wm density
adb exec-out screencap -p > capture.png
adb shell uiautomator dump /sdcard/ui.xml && adb pull /sdcard/ui.xml .
```

Les campagnes de capture ont été menées avec un dump d’interface après chaque action (`uiautomator dump`), complété par une capture d’écran lorsque la hiérarchie ne décrivait pas les composants Canvas/Compose.
