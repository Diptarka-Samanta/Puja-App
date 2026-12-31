# Cloud setup and maintenance

**Supabase project:** ajbecrvuqlyhgxgpmvhk (puja-user-db)

This guide preserves the setup and upgrade instructions for the existing application. Run cloud changes only against projects you administer, preferably staging first. The project IDs below identify the original deployment; substitute your own for a separate installation.

 Firebase Authentication and the existing default Firestore pandal database remain in use. User profiles, avatars, itineraries, approved contribution receipts and XP are now stored in the separate Supabase PostgreSQL database. No second Firestore database is needed.

## Step 1 — Complete the SQL setup

1. Open https://supabase.com/dashboard/project/ajbecrvuqlyhgxgpmvhk
2. Choose SQL Editor → New query.
3. Open the file **supabase-setup.sql** in Notepad or VS Code.
4. Copy all of its contents, paste into the SQL Editor, and click Run.
5. Look for Success, and verify the profiles, plans, receipts and badges tables in Table Editor.
6. The script is compatible with the four earlier tables: it preserves data and adds any missing schema. It also creates a calculated puja_leaderboard view and restricts table access. Do not turn off RLS or create broad public policies.

## Step 2 — Deploy the account function to Supabase

This server-side Edge Function verifies each Firebase token and derives the account UID itself. It uses Supabase's built-in server-only credentials; the browser has only the publishable key. You do not need a Firebase service account for this function and you do not need to grant every user a Firebase custom role. If you enabled Supabase Third-Party Auth earlier, you may leave it enabled, but this edition does not rely on that direct-integration path.

### Dashboard method
1. In your Supabase dashboard open **Edge Functions**.
2. Select **Deploy a new function** → choose the editor option.
3. Name the function exactly **puja-accounts**.
4. Open `supabase/functions/puja-accounts/index.ts` from the repository root.
5. Replace the editor's entire sample code with the contents of that file.
6. Deploy.
7. Open the deployed function's **Details / Settings**; set its **Verify JWT** (sometimes "Verify JWT with legacy secret") gateway option OFF and save. This is intentional ONLY for this function: the function itself verifies Firebase's signed ID tokens, issuer, audience, expiry, verified email and UID. The gateway's Supabase-specific JWT check is not used. Never disable authentication checks in the function code.
8. Check function logs if there is an error. Use the CLI method if your dashboard does not show the gateway option.

### CLI alternative (PowerShell on your laptop)
Open the repository root, not the admin-tools folder, then:
```powershell
npx supabase login
npx supabase functions deploy puja-accounts --project-ref ajbecrvuqlyhgxgpmvhk --no-verify-jwt
```
If local Docker is unavailable and the CLI offers API-based deployment, add `--use-api`. The included supabase/config.toml sets verify_jwt=false. Do not run supabase db push or reset. Use the SQL Editor step above.

## Step 3 — Verify Firebase settings

1. Go to Firebase Console → original project **pujo-parikrama-d047a**.
2. Authentication → Sign-in method → enable Email/Password.
3. Authentication → Settings → Authorized domains → add localhost if needed, plus your hosting domain.
4. Firestore → select the existing **(default)** database → Rules. Back up your existing pandal records and rules first.
5. Publish the contents of **firestore.pandals.rules**. This enables public pandal reads and protected contribution submissions, with verified-admin-only public writes. If other applications share this Firebase project, review their rules needs first; the supplied rules deny other collections including the old insecure password-hash collections.
6. Do not create or deploy another accounts database. If you already created one, the current setup does not modify or delete it.

## Step 4 — Configure the frontend and run the website

For a separate deployment, replace the Firebase web configuration in the frontend, the Firebase project audience in the account Edge Function, the Supabase project URL/publishable key in `account-config.js`, and the public Mapbox token in the map frontend. Restrict public keys to their intended uses/origins where supported. Enable Google sign-in if you plan to use it. Configure authorized domains and any Firebase email-action redirect URLs for your deployment; do not use the previous deployment's credentials for a fork without permission.


1. Clone or download the repository.
2. Double-click run.bat or open PowerShell in the repository root and run `python -m http.server 3000`.
3. Open http://localhost:3000.
4. Select Create your account, fill display name/email/password, verify the email and select I verified my email.
5. Open My profile, select an avatar, then save.
6. In Supabase Table Editor → profiles check for the Firebase UID and selected avatar.
7. Save an itinerary and check the plans table.
8. Sign out and back in to verify the data persists.

The existing project URL and publishable key are configured in account-config.js. Replace them when using your own project. Do not place a database password, service role key, secret API key or service-account JSON in the website.

## Step 5 — Administrator and contribution rewards

For your first moderator, register and verify the email normally, then use the included trusted administrator script (only on your own computer):
```powershell
cd admin-tools
npm install
$env:GOOGLE_APPLICATION_CREDENTIALS = "C:\private\firebase-admin.json"
node set-admin.cjs pujo-parikrama-d047a YOUR_VERIFIED_ADMIN_EMAIL grant
```
The credentials file must be obtained through your own Firebase/Google Cloud console with appropriate permissions and stored outside the website. Never share it or commit it to GitHub. If using application default credentials, the environment variable can be omitted. Sign out/in to refresh the Firebase token. Existing moderators already having the admin claim can skip this step.

Ordinary verified users submit a new pandal, photo, edit, crowd/queue report, rating or duplicate report. Requests remain pending in Firestore until the administrator reviews them. The public update and decision are committed together in Firestore. The Edge Function reads the moderated record directly from Firestore and calculates the reward itself. A unique submission ID in PostgreSQL prevents repeated credit. When the receipt write or acknowledgment fails, the moderation UI offers retry with no extra XP. The leaderboard is calculated from receipts, not a user-editable score. This is an eventually consistent two-database design, not one cross-database transaction.

Profiles refresh every 30 seconds while signed in; the public Firestore catalog still syncs in real time. Public leaderboard shows nickname, avatar and XP, not account email. Account UID identifies a Firebase account and is stored as TEXT in PostgreSQL.

## Validation and limitations

- To run the local syntax/regression checks, run `node tests/smoke.cjs` to repeat.
- Live SQL execution, Edge Function deployment, email delivery and Mapbox integration require your own project setup. Test in staging before publication.
- Edge Function verifies Firebase ID tokens using Google's public keys, but does not check Firebase token revocation in real time; a revoked token may be valid until expiry. The Firebase rules independently authorize Firestore moderation. Add live revocation checking and abuse/rate limiting for production.
- Free hosting has usage/inactivity limits. Keep an eye on quotas; profile refresh uses Edge Function invocations.
- Data in a previously created Firestore accounts database is not migrated automatically. Old username/password hashes are never imported.
- Pandal dataset estimates, historic images/counts and map providers remain as in the original app; they were not independently verified. Firebase and map providers require internet.
- Saved checklist updates are last-write-wins across devices; see the current illustrated avatar and photo options below.
- For deployment publish the web frontend files/assets only; keep admin tools, SQL and server function source outside static public deployment where possible.

Official docs:
https://supabase.com/docs/guides/functions/function-configuration
https://supabase.com/docs/guides/functions/secrets
https://firebase.google.com/docs/auth/admin/verify-id-tokens



## Collectible profile emblems and map artwork

The illustrated asset catalog registers 256 PNGs: 75 avatars (including restricted admin/helper selections), six frames and 175 markers. See [asset organization and compatibility](ASSETS.md). The old 144 vector emblems are retired. Existing legacy selections are mapped to the nearest eligible uploaded PNG when opening the profile; personal and Google photos are retained. New accounts start with the illustrated Diya. XP is cumulative and never spent.

- All eligible uploaded avatars appear by default, with optional tier filters; admin/helper exclusives retain their existing eligibility. Avatar unlocks: 0 / 250 / 500 / 1,000 approved contribution XP. Frame unlocks: Bronze 0, Silver 250, Gold 500, Emerald 1,000, Amethyst 2,500, Diamond 5,000. Both selections are validated on the server. Frames are optional and can be removed.
- The profile screen supports Google profile photos (while signed in with Google) and device uploads (JPG/PNG/WebP, up to 10 MB input; centered 160×160 JPEG output). Personal photos are stored only in the existing Supabase profile avatar field, not in Firestore. The leaderboard returns a default emblem for private photos.
- The add/edit and map-filter panels support the current expanded place catalog. The custom artwork picker offers 175 uploaded PNGs, with name search and group filters, including Heritage & Landmarks and Travel & Transport. The two temple/food sets share the same place categories; alternate artwork does not change a location's filter. Festival categories without dedicated marker PNGs use matching uploaded deity or symbol avatars. Old SVG/emoji markers are replaced by the category PNG; saved explicit PNG variants remain.
- Asset paths, subject names and place categories are listed in `puja-art.js`. Existing Firestore field names remain unchanged: `category`, `customEmoji` and `icon` (illustrated marker IDs look like `art:png_pharmacy`). Selecting custom artwork changes only the image, not the place category.
- **Existing database: first run `supabase/avatar-frames-migration.sql` in the Supabase SQL Editor of puja-user-db.** It adds the optional frame field and exposes it to the authenticated Edge Function's leaderboard view. It preserves accounts, photos, XP, itineraries, contribution receipts and all Firestore map data. The full `supabase-setup.sql` includes this migration for fresh installations. Keep RLS enabled.
- **Deploy the updated `puja-accounts` Edge Function before deploying the frontend.** In your existing Supabase project, copy the full updated `supabase/functions/puja-accounts/index.ts` to the Dashboard editor and redeploy the existing function, keeping the Firebase token verification code and the existing secrets/configuration. Alternatively run `supabase functions deploy puja-accounts --project-ref ajbecrvuqlyhgxgpmvhk --no-verify-jwt` if the CLI is configured. Keep gateway Verify JWT disabled only for this function because it verifies Firebase ID tokens itself.
- Verify login, profile save/reload, photo selection, XP locks, marker creation/edit/filter and moderation on a test account before promoting to production.
- Run the catalog regression test with Node.js 24+: `node --test tests/art-catalog.test.cjs`, then `node tests/smoke.cjs`. Run `node tests/asset-ui.cjs` for a mocked DOM interaction smoke test (no production credentials or browser required).

## Live location save fix

Confirmed creates and edits update the map, list and details immediately after Firestore acknowledges the transaction. Live Firestore snapshots keep other clients synchronized. Regular-user updates use field patches rather than rewriting whole documents. Existing permissions are unchanged.

For bundled locations that do not yet exist in Firestore, sign in as a verified administrator, open the Admin Manager and click **Sync missing built-in locations** once. This creates only missing, non-deleted records, never overwriting existing records. Before that sync, non-admin edits of bundled locations go to the existing contribution approval queue. Non-admin coordinate changes also require approval; ordinary details and new pins save directly. Approved changes publish immediately.

This location-save fix itself does not require new rules or migrations if the previous PNG/frame release was deployed correctly. The road mapper described below requires its own rules update. Do not reset either database.

Run `node tests/live-catalog.cjs` for transaction, patch and immediate-update regression checks.

## Community Road Mapper (GPS)

Use **Tools → Road Mapper → Start marking** on a GPS-enabled phone over HTTPS. Sign in with a verified account. Walk a publicly accessible road; the app samples high-accuracy GPS positions and draws a private dotted preview with open circles at turns/endpoints. Stop marking, enter a name, choose the **mandatory access category**, optional width, direction and color, and publish. The compact form uses named color swatches. Optional endpoint joining is OFF by default; check it to preview connections within 12 m to the nearest known community road or street geometry available in the current map view. Only confirm a real same-level public junction: a nearby road may be separated by a curb, bridge, private property, barrier or other obstacle. If no candidate is within range, the trace is unchanged. An administrator verifies public access, vehicles, direction and connections before navigation uses the road. Published roads cannot be deleted in the app, including by the administrator.

- Six access categories: pedestrians, bicycles, motorcycles, autos/e-rickshaws, cars, and wide/bus-accessible roads. The displayed color can be overridden without changing the access category.
- Temporary 3×3 grid-cell reservations (~100–300 metres, varies by latitude) are claimed transactionally as the recording progresses. Normal clients cannot claim another active session's cells. Leases expire after roughly three minutes without renewals; discard and publication release them. The tool stops for large GPS gaps, weak fixes are skipped, and recording is capped at 1,200 points / 120 cells / 30 minutes. Stopped drafts must be published within five minutes. Unfinished geometry stays in memory and is discarded on page reload, sign-out or cancellation. GPS tracking requires a foreground browser (background tabs may throttle).
- Roads are stored in `community_roads`, with a separate `road_recording_locks` collection. No Supabase schema, account or pandal data changes. Public geometry is stored only when published; no user UID is included in the public road record. Temporary locks contain an authenticated UID, random recording ID, grid-cell ID and expiry, and cannot be listed. Do not record private property or home routes.
- The route finder adds verified roads to a directed shortest-distance graph together with provider route geometries. New roads connect only at coincident endpoints or endpoint-to-segment junctions (0.3 m encoding tolerance), whereas existing legacy roads retain their previous proximity behavior. Joining is explicit, bounded to 12 m, and never modifies the target road. Arbitrary mid-road crossings are not connected. It uses a community route when shorter than provider candidates or when a connected custom-only route is available. This is a local overlay, not an edit to Mapbox's global road network. ETA is estimated, not live traffic. Provider profiles approximate motorcycle/auto travel as driving; custom access rules are enforced independently.
- GPS evidence and cell leases are checked by the app and rule-constrained, but a browser is not a trusted GPS attestation device. Malicious clients may fabricate geometry or claim cells; administrators must verify roads. For production-scale abuse resistance, move recording/lease validation to a trusted server and add rate limits. Restrict routing to verified roads as this version does.

**Administrator Road Editor — direct map controls:** Select the gold preview and choose Bend line (drag anywhere on the line for a tapered local curve), Move ends (drag either large gold end; snaps within 1.5 m of a nearby known road), or Turn circle (tap to add/remove a small visual turn indicator without changing routing geometry). Pan / details restores normal map gestures and the full form. On a phone, the panel becomes compact while editing. Undo last edit restores the previous preview; Undo preview restores the saved road. Manual circles are optional and saved in the admin-only editable `turnMarkers` field; legacy roads retain automatic turn indicators. Geometry changes still require separate verification. No existing records are rewritten automatically. Publish the latest Firestore rules before saving custom circles.

**Administrator Road Editor:** Open Tools → Road Editor, select a road from the list or tap a colored line with Select on map. Edit road name, category, color, width and direction. Smooth tiny turns previews a conservative 4 m local simplification while protecting endpoints and known community junctions; large bends remain. Join nearby roads previews ≤12 m endpoint connectors. Preview appears in gold; Undo preview discards it. Save road changes stores the previous record privately and resets verification for geometry/access changes. Verify selected road only after inspecting the actual road. Normal verified users may submit complaints via Road Mapper → Community roads → Report; review, resolve or dismiss these in the administrator tool. Reports do not modify roads. Base-map coverage depends on current rendered street tiles and zoom; neither GPS nor the underlying Mapbox street geometry is authoritative proof of access.

**Deployment:** Publish the updated `firestore.pandals.rules` in the existing Firebase project's Firestore Rules tab before enabling this UI. This update adds optional `community_roads.joinNearby`, admin-only edits and non-deletion, private complaint records (`road_reports`) and previous-version snapshots (`community_road_revisions`). It also includes the earlier `active_user_presence` rules. Existing road documents and pandal/submission rules are preserved. Firestore automatically creates collections on the first successful write. Deploy the frontend normally; no Supabase migrations or API secrets are necessary. Test on two signed-in GPS devices in the same area before public launch. Do not reset any database.

Run `node --test tests/road-core.test.cjs` and `node --test tests/road-mapper.test.cjs` for geometry, routing, GPS state and simulated transaction checks. These do not replace a Firestore emulator or real-device GPS tests.

Return to the [project README](../README.md).


For the preceding Active Users feature, follow [Active Users setup](ACTIVE-USERS.md), including TTL for `active_user_presence.expiresAt`. If the earlier avatar/frame migration and Edge Function were already deployed, there is no new Supabase migration or redeployment for the asset rename, crowd legend, or road tools.
