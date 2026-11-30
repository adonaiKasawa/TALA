# Validation de l'historique TALA

Résultats et limites : [rapport principal](../../tala-validation-report.md). Web : [résultat](web/validation.json). Téléphone : [scénario](device/profile-validation.json), [journal](device/actions.jsonl), [mesures UI](device/profile-ui-frames.txt).

## Refaire le parcours web

Depuis `web`, dans PowerShell, lancer une instance de travail séparée :

```powershell
$env:NEXT_DIST_DIR = '.next-studio-qa'
node .\node_modules\next\dist\bin\next dev --hostname 127.0.0.1 --port 3109
```

Puis dans un autre terminal :

```powershell
$env:TALA_QA_ORIGIN = 'http://127.0.0.1:3109'
$env:TALA_REAL_MEDIA = 'C:\chemin\vers\une-video-reelle.mp4'
node .\test\studio-history.mjs
```

Ce test intercepte l'API et ne publie rien ; le navigateur décode réellement le fichier fourni. Les images sont des captures directes. Le test ne crée pas de média synthétique.

## Compiler la variante Android locale sans Metro

Depuis `mobile\android` :

```powershell
$env:JAVA_HOME = 'C:\Program Files\Java\jdk-17'
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
& "$env:JAVA_HOME\bin\java.exe" -classpath '.\gradle\wrapper\gradle-wrapper.jar' org.gradle.wrapper.GradleWrapperMain :app:assembleLocalProfile '-PreactNativeArchitectures=arm64-v8a' --console=plain
& "$env:ANDROID_HOME\platform-tools\adb.exe" install --no-streaming -r '.\app\build\outputs\apk\localProfile\app-localProfile.apk'
& "$env:ANDROID_HOME\platform-tools\adb.exe" reverse tcp:4000 tcp:4000
& "$env:ANDROID_HOME\platform-tools\adb.exe" reverse tcp:4001 tcp:4001
& "$env:ANDROID_HOME\platform-tools\adb.exe" shell am start -n com.talamobile/.MainActivity
```

Cette variante conserve le paquet et les données de TALA, utilise les services locaux, `DEBUG=false` et Hermes. Elle est réservée au profilage local. La variante `release` conserve les exigences HTTPS et requiert les domaines de production. Ne pas distribuer l'APK localProfile. Une nouvelle connexion peut être nécessaire si la session a expiré.
