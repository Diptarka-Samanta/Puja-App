# Final-year project demonstration

## Project details

- **Title:** Pandal Hopper — Community-Powered Festival Mapping and Navigation
- **Developer:** Diptarka Samanta
- **Programme:** B.Tech CSE (AI & ML), Institute of Engineering & Management
- **Batch:** 2023–2027
- **Delivery:** responsive web application and installable Android demo

## Demonstration sequence

| Step | Show | Expected result |
| --- | --- | --- |
| 1 | Launch the live website or Android icon | Landing page appears; internet is available |
| 2 | Sign in with a test account | Verified account enters the map; profile shows the existing UID and XP |
| 3 | Explore the catalog | Place filters, illustrated markers and location details work |
| 4 | Select two destinations | Route finder displays available path candidates |
| 5 | Add or edit a test location in a staging environment | Saved or submitted state updates without requiring a page reload |
| 6 | Walk a public road using Road Mapper in staging | GPS preview, name/category and publish steps are visible; verified road can become eligible for routing |
| 7 | Review a test contribution as administrator | Approval and one-time XP reward; verify against a test account |
| 8 | Customize profile | Avatar/frame eligibility and persistent selection |
| 9 | Present repository and APK | Show code, test results, release checksum and Actions build |

Use staging/test accounts, obtain location permission intentionally, and avoid creating demo-only records in the public map. Never show real account tokens, private users' data or credentials to an audience.

## Prepare before your viva

- Test the phone's internet, browser permissions, APK installation and sign-in in advance.
- Verify the current GitHub Pages deployment and the existing account backend.
- Keep the Android release and checksum available.
- Explain why Firestore is separate from PostgreSQL and how Firebase UID connects the identity and account records.
- Explain the difference between map-provider directions and the local verified community-road graph.
- Prepare a fallback browser session if the Android launcher or GPS is unavailable.

## Evidence and testing

Record actual outcomes and screenshots during your demo; do not label unexecuted checks as passed. The repository has automated JavaScript regressions, but live authentication, cloud integration, GPS, real-device rendering and moderation workflows need hands-on testing. The initial Android demo is debug-signed and not intended for Play Store distribution.

See [Android instructions](ANDROID.md) and [architecture](ARCHITECTURE.md).
