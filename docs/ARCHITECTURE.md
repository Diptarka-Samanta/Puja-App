# Architecture and data flow

Pandal Hopper is a static JavaScript web client backed by separate managed services. The Android companion opens that same web application, so it does not create another database or account system.

## Storage boundaries

| Service | Responsibilities |
| --- | --- |
| Firebase Authentication | Email/password and Google authentication; verified identity, Firebase UID and admin claims |
| Firestore (default database) | Public location catalog, community roads, contribution submissions/moderation and temporary road recording leases |
| Supabase PostgreSQL | Private profiles, avatar/frame preferences, visit plans, contribution receipts, calculated XP and badge data |
| Supabase Edge Function | Verify Firebase token on account requests, enforce UID-based operations, validate collectible unlocks, reconcile approved contributions |
| Mapbox | Basemap rendering and provider directions |
| GitHub Pages | Serve the website and frontend assets |
| Android launcher | Open the hosted website; use browser-managed permissions and authentication |

The same Firebase UID links an account to its Supabase profile. It is not a database password. No password is copied into PostgreSQL. Private account information is not intentionally embedded in the public map catalog. Some community-operation records, such as contribution submissions and temporary leases, require user identity for authorization; their access is governed by Firestore rules.

## Contribution lifecycle

1. A verified user submits a contribution. Changes requiring moderation remain pending in Firestore.
2. An authorized administrator reviews it. The approved catalog change and moderation decision are written in Firestore.
3. The Edge Function reads the moderated record, validates ownership/approval and records the reward in PostgreSQL.
4. Unique submission receipts prevent duplicate rewards; XP is calculated from approved contributions.
5. The public leaderboard returns limited profile information rather than email or private personal photos.

This is eventual consistency across two services, not an atomic distributed transaction. Reward failures can be retried; moderation and receipt state should be checked before reporting an issue.

## Community roads

A signed-in user records GPS fixes while walking a public route. Temporary leases limit conflicting recording in nearby grid cells. Geometry is private until publication; road category describes allowed travel modes independently of display color. Published roads appear via Firestore synchronization. Administrator verification is required before route calculation considers the geometry, and deletion of published roads is restricted to administrators.

The local routing graph combines eligible community geometry with provider candidate routes using a shortest-distance calculation. It is not a global map-network edit. Snap thresholds and GPS error can influence connectivity; verified access and route safety still require human judgment.

## Security model

- Firebase ID tokens are checked in the account Edge Function. Its Supabase gateway JWT setting is disabled specifically because the function validates Firebase tokens itself; never remove this internal verification.
- Firestore rules authorize catalog writes, contribution moderation and road operations. Supabase row-level security remains enabled.
- Browser configuration contains only client-intended values; privileged credentials belong in trusted server environments.
- Token revocation, rate limiting, GPS spoofing resistance and operational monitoring require further work for a production-scale service.
- Personal photo handling, leaderboard exposure and GPS publication should be reviewed before a public release; never record private or sensitive routes.

See [setup and maintenance](SETUP.md) and [security reporting](../SECURITY.md).
