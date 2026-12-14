# Maestro Mobile E2E Suite (`com.kizuna`)

These flows test the Capacitor Android build (`frontend/android/`, package `com.kizuna`).

## Prerequisites
1. Install Maestro CLI: <https://maestro.mobile.dev/getting-started/installing-maestro>
2. Connect a physical Android device or start an Android emulator (`adb devices`).
3. Install the debug or release APK (`frontend/android/app/build/outputs/apk/...` or `kizuna-latest.apk`).

## Run All Mobile E2E Flows
```powershell
maestro test mobile-e2e/ --format junit --output mobile-e2e/artifacts/report.xml
```
