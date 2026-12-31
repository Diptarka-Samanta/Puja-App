# Changelog

## Unreleased — direct road geometry editing

- Drag the selected road preview to create a gentle local curve, move endpoints and place or remove visual turn circles.
- Per-edit undo, touch-friendly compact editor and a flowing toolbox with adjacent Road Mapper and Road Editor tiles.
- Optional admin-only `turnMarkers` field requires the updated Firestore rules. Existing roads and automatic markers are preserved.

## Unreleased — road contributions and administrator editor

- Compact road publication form with named color swatches and opt-in 12 m endpoint joining.
- Administrator road selection, geometry smoothing/join previews, metadata edits, previous-version snapshots and verification.
- Private community road complaints and administrator review; published road deletion is disabled.
- Preserves existing roads and legacy routing, with no Supabase migration. Publish updated Firestore rules separately.

## Unreleased — artwork organization and landmark markers

- Renamed all 231 existing catalog images in the consolidated artwork folders without changing their stored IDs or contents.
- Added 25 landmark and transport marker designs (175 markers total; 256 catalog PNGs).
- Added dedicated Heritage & Landmarks and Travel & Transport filtering and artwork selection.
- Corrected the Bankim Chandra Chattopadhyay marker label and filename while retaining stable category and artwork IDs.
- Stacked the crowd legend and radar badge above the Mapbox attribution, with responsive wrapping for narrow screens.
- No account database migration is required.

This file records the project's released demo and summarizes the existing web application. Future changes should be listed with their release/date.

## v1.0.0-demo — Android academic demo

- Installable Android launcher for the existing GitHub Pages website.
- Chrome Custom Tab with default HTTPS browser fallback.
- Existing authentication, map and account databases remain unchanged.
- GitHub Actions builds and lints the launcher, checks the APK signature and publishes a SHA-256 checksum.
- Initial demo is debug-signed; internet and browser permissions are required.

[GitHub release](https://github.com/Diptarka-Samanta/Puja-App/releases/tag/v1.0.0-demo) · [Android guide](docs/ANDROID.md)

## Existing web features

- Firebase identity and Firestore map catalog, with separate Supabase account storage.
- Illustrated avatar and frame collection, XP unlocks, badges, contribution moderation and leaderboard.
- Custom PNG place-marker selection and category filters.
- Live location creates/edits and real-time catalog synchronization.
- GPS community-road mapping, road access classifications and verified-road routing.
- Login-to-map flow, responsive festive interface and visit planning.

The list describes project functionality rather than a claim of exhaustive device or production testing.
