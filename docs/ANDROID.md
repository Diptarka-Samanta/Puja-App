# Pandal Hopper — Android demo

This Android companion uses a Chrome Custom Tab (or the default HTTPS browser if
Custom Tabs are unavailable) to open the deployed GitHub Pages application.
It is an installable APK with a launcher icon, not a native rewrite of the
festival website. The web app remains the source of truth: Firebase and
Supabase configurations, user accounts, XP, map markers and contributions are
unchanged. The phone needs an internet connection. The browser controls
permissions for GPS, camera/photo selection and Google sign-in. No new user
database or API credentials are included in the Android launcher.

## Install on Redmi 12 5G

1. Open https://github.com/Diptarka-Samanta/Puja-App/releases/tag/v1.0.0-demo
   on the phone after the build succeeds.
2. Under Assets, download **Pandal-Hopper-v1.0.0-demo.apk**.
3. Tap the downloaded APK in Downloads. Android may ask for installation
   permission for the app opening the file (Chrome or File Manager). Only
   allow this for the trusted APK from your own repository.
4. Tap Install; then tap Open or use the Pandal Hopper launcher icon.
5. Sign in with the same account used on the website. Grant location access
   in the browser if needed, then verify the map and route finder.
6. Disable the temporary unknown-app installation permission again.

The initial prerelease is debug-signed and is intended for a classroom demo,
not Google Play distribution. If Android rejects a later debug APK due to a
different signature, uninstall the old demo and install the new one. The
website's online account data is not deleted by uninstalling the launcher.

## Build/release from GitHub Actions

Open the repository → Actions → Android Demo APK → Run workflow → main →
Run workflow. The workflow uses JDK 17, Gradle 8.11.1, Android SDK 35 and
Android Gradle Plugin 8.9.1. It builds and lints the app, verifies its APK
signature, creates a SHA-256 checksum and uploads the APK artifact. On the first
successful run the publish job creates the **v1.0.0-demo** GitHub prerelease
automatically. Later runs leave the immutable original release alone and
provide an APK in their Actions artifacts. If Actions are disabled, enable them
in the repository settings. If release publishing is denied, download the
verified build artifact, extract the APK, and attach it manually to a new
release with tag v1.0.0-demo.

## Build locally

Install Android Studio with Android SDK Platform 35 and Build Tools 35.0.0,
and install Gradle 8.11.1 (or use Android Studio's Gradle tooling). From the
repository root:

```sh
gradle -p android :app:assembleDebug :app:lintDebug
```

APK: `android/app/build/outputs/apk/debug/app-debug.apk`.

For genuine production upgrades, use a stable privately managed signing
keystore and increment versionCode/versionName for every release. Never commit
a signing key or password. The demo APK is not a production-signed release.

## Demonstration checklist

- Open the home-screen icon and load the mobile landing page.
- Test email login, Google sign-in, guest access and logout.
- Verify existing profile, avatar and earned XP.
- Allow GPS and show Live Map, category filtering and route planning.
- Add a test contribution only if appropriate; verify real-time sync.
- Show the source repository, Actions build logs and release APK to the teacher.

**Architecture**: Android launcher → Chrome Custom Tab → GitHub Pages HTML/CSS/JS
→ existing authentication and cloud data services. The launcher does not
intercept credentials or handle database writes itself. A browser toolbar can
appear; hiding it reliably as a Trusted Web Activity would require verified
Digital Asset Links at the hosting origin root and a stable signing certificate.
