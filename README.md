<div align="center">
  <img src="assets/app-logo.png" width="112" alt="Pandal Hopper logo">
  <h1>Pandal Hopper</h1>
  <p><strong>Explore · Navigate · Mark · Share</strong></p>
  <p>A community-powered festival map for West Bengal.</p>

  <a href="https://diptarka-samanta.github.io/Puja-App/"><img alt="Live website" src="https://img.shields.io/badge/Live%20Demo-Open%20Map-A51E42?style=for-the-badge"></a>
  <a href="https://diptarka-samanta.github.io/Puja-App/download/"><img alt="Share or download the app" src="https://img.shields.io/badge/Download-Share%20App-A51E42?style=for-the-badge"></a>
  <a href="https://github.com/Diptarka-Samanta/Puja-App/releases/tag/v1.0.0-demo"><img alt="Android demo release" src="https://img.shields.io/badge/Android-v1.0.0--demo-DA942B?style=for-the-badge"></a>
  <a href="LICENSE"><img alt="MIT license for original code" src="https://img.shields.io/badge/License-MIT%20(code)-2E734B?style=for-the-badge"></a>
  <a href="https://github.com/Diptarka-Samanta/Puja-App/actions/workflows/android-release.yml"><img alt="Android build workflow" src="https://github.com/Diptarka-Samanta/Puja-App/actions/workflows/android-release.yml/badge.svg"></a>

  <img src="Pandal%20Hopper_%20Durga%20Puja%20Nights.png" width="100%" alt="Pandal Hopper festive desktop landing artwork">
</div>

## About

Pandal Hopper helps visitors discover puja pandals, temples, food stalls and essential services, navigate between destinations, plan festival visits and contribute useful local map information. It combines a responsive web application with cloud authentication, real-time map synchronization and a gamified contribution system.

Developed by **Diptarka Samanta** as a B.Tech CSE (AI & ML) final-year project at the **Institute of Engineering & Management (IEM)**, batch 2023–2027.

## Try the project

| Platform | Link |
| --- | --- |
| Web application | [Open Pandal Hopper](https://diptarka-samanta.github.io/Puja-App/) |
| Download & share page | [Share Pandal Hopper](https://diptarka-samanta.github.io/Puja-App/download/) |
| Android APK | [Download the demo APK](https://github.com/Diptarka-Samanta/Puja-App/releases/download/v1.0.0-demo/Pandal-Hopper-v1.0.0-demo.apk) |
| Releases and checksum | [View release assets](https://github.com/Diptarka-Samanta/Puja-App/releases/tag/v1.0.0-demo) |
| Android instructions | [Installation and build guide](docs/ANDROID.md) |

The Android demo is an installable, debug-signed launcher for the live website using a Chrome Custom Tab or browser fallback. It requires internet access; it is not a standalone native or offline app.

## Core features

| Module | Capabilities |
| --- | --- |
| Live map | Mapbox map, location search, GPS, category filters, custom illustrated markers and crowd indicators |
| Route finder | Origin/destination selection, alternative routes, travel modes and verified community-road routing |
| Community road mapper | GPS recording, compact contribution form, named color swatches, opt-in endpoint joining and administrator verification; admin-only touch/mouse curve editing, movable endpoints, custom turn circles, smoothing and road complaints |
| Location management | Pin new places, edit details, upload photos, live catalog updates and protected moderation |
| User accounts | Email/Google sign-in, guest access, unique Firebase account ID and persistent profile |
| Collectibles | 75 illustrated avatars, six avatar frames, cumulative XP unlocks and badges; personal/Google profile photos |
| Community engagement | Contribution review, leaderboard, saved visit plans and festival tools |
| Festive design | Responsive layouts, mobile landing artwork, theme controls and optional dhak audio |

The artwork catalog includes **256 supplied PNG assets**: 75 avatars, six frames and 175 map-marker designs. Some markers are alternate designs for the same place category. Heritage landmarks and transport have dedicated filters. [Artwork catalog and compatibility](docs/ASSETS.md).

## Technology stack

| Layer | Technology |
| --- | --- |
| Web interface | HTML5, CSS3, vanilla JavaScript |
| Maps and directions | Mapbox GL JS, Mapbox directions and a community-road graph |
| Identity | Firebase Authentication |
| Public map database | Firebase Cloud Firestore |
| Private account database | Supabase PostgreSQL |
| Account backend | Supabase Edge Functions (TypeScript / Deno) |
| Android companion | Java, Gradle, Android SDK, Chrome Custom Tabs |
| Deployment | GitHub Pages and GitHub Actions |
| Testing | Node.js built-in test runner and regression scripts |

## Architecture

```mermaid
flowchart TD
    W[Web browser / Android launcher] --> UI[GitHub Pages frontend]
    UI --> AUTH[Firebase Authentication]
    UI --> MAP[Mapbox maps and directions]
    UI --> FS[Firestore: places, roads, submissions]
    AUTH --> EDGE[Supabase Edge Function: verify Firebase token]
    UI --> EDGE
    EDGE --> PG[Supabase PostgreSQL: profiles, plans, XP]
    EDGE --> FS
```

Map records and user-account records are intentionally stored separately. Firebase Authentication provides the account identity; the Edge Function validates Firebase ID tokens before accessing private account records. It also reads moderated contributions to calculate XP.

See the [architecture and data-flow guide](docs/ARCHITECTURE.md) for more details.

## Run locally

**Requirements:** Python 3 for a local web server, Node.js 24+ for regression tests, internet access for cloud services.

```bash
git clone https://github.com/Diptarka-Samanta/Puja-App.git
cd Puja-App
python -m http.server 3000
```

Open <http://localhost:3000>. On Windows, you can also launch `run.bat`.

The repository's configured frontend points to the existing project services. For development with your own cloud resources, configure Firebase, Supabase, Mapbox and authorized domains before signing in or writing data. Do not run database migrations against production without authorization and backups.

- [Complete Firebase and Supabase setup](docs/SETUP.md)
- [Android installation and build](docs/ANDROID.md)
- [Final-year demo checklist and validation](docs/DEMO.md)

## Repository guide

| Path | Purpose |
| --- | --- |
| `index.html`, `app.js`, `styles.css` | Web application and core interface |
| `accounts.js`, `accounts.css`, `account-config.js` | Account and profile UI/configuration |
| `puja-art.js` | Illustrated avatar, frame and marker catalog |
| `assets/avatars/`, `assets/frames/`, `assets/markers/` | Descriptively named PNG artwork collections |
| `firebase-client.mjs`, `firestore.pandals.rules` | Firestore integration and access rules |
| `road-core.js`, `road-mapper.js` | GPS recording, bounded endpoint joining, admin road editor and custom-road routing |
| `supabase-setup.sql`, `supabase/` | Account database schema and Edge Function |
| `admin-tools/` | Trusted administrative utilities |
| `android/` | Android demo launcher |
| `tests/`, `docs/` | Regression tests and technical documentation |

## Testing and limitations

Run the local regression suite using Node.js 24+:

```bash
node --test tests/*.test.cjs
node tests/smoke.cjs
node tests/asset-ui.cjs
node tests/live-catalog.cjs
```

The web app depends on network access, map-provider availability, cloud quotas and the deployed backend configuration. GPS accuracy, road accessibility and crowd estimates vary; community road geometry is not a replacement for authoritative navigation or safety information. Automated tests do not replace real-device, authentication and live-database testing.

## Contributing, security and licensing

- [Contribution guide](CONTRIBUTING.md)
- [Security reporting](SECURITY.md)
- [Release history](CHANGELOG.md)
- [MIT license (original source code)](LICENSE) and [third-party notices and media exclusions](NOTICE.md)

Original software source code is available under MIT. Artwork, audio, branding, third-party components, map data and personal data are excluded from the MIT grant. See the license scope and notices before reusing assets.

Never commit private credentials, service-account JSON, database passwords or signing keys.

<div align="center">
  <strong>Built for exploring Bengal's festivals.</strong><br>
  <a href="https://github.com/Diptarka-Samanta">Diptarka Samanta</a>
</div>
