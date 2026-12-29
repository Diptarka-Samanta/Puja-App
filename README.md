# Pandal Hopper — Supabase-connected edition

**Supabase project:** ajbecrvuqlyhgxgpmvhk (puja-user-db)

This package updates the account edition of the original application. Firebase Authentication and the existing default Firestore pandal database remain in use. User profiles, avatars, itineraries, approved contribution receipts and XP are now stored in the separate Supabase PostgreSQL database. No second Firestore database is needed.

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
4. Open `supabase/functions/puja-accounts/index.ts` from this ZIP.
5. Replace the editor's entire sample code with the contents of that file.
6. Deploy.
7. Open the deployed function's **Details / Settings**; set its **Verify JWT** (sometimes "Verify JWT with legacy secret") gateway option OFF and save. This is intentional ONLY for this function: the function itself verifies Firebase's signed ID tokens, issuer, audience, expiry, verified email and UID. The gateway's Supabase-specific JWT check is not used. Never disable authentication checks in the function code.
8. Check function logs if there is an error. Use the CLI method if your dashboard does not show the gateway option.

### CLI alternative (PowerShell on your laptop)
Open the extracted application folder, not the admin-tools folder, then:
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
6. Do not create or deploy another accounts database. If you already created one, this ZIP does not modify or delete it.

## Step 4 — Run the website

1. Extract the entire ZIP.
2. Double-click run.bat or open PowerShell in the extracted folder and run `python -m http.server 3000`.
3. Open http://localhost:3000.
4. Select Create your account, fill display name/email/password, verify the email and select I verified my email.
5. Open My profile, select an avatar, then save.
6. In Supabase Table Editor → profiles check for the Firebase UID and selected avatar.
7. Save an itinerary and check the plans table.
8. Sign out and back in to verify the data persists.

The project URL and publishable key you supplied are already in account-config.js. Do not place a database password, service role key, secret API key or service-account JSON in the website.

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

- Local JavaScript syntax checks and existing tests passed. Run `node tests/smoke.cjs` to repeat.
- No live Supabase SQL execution, Edge Function deployment, email delivery or Mapbox integration test was performed; those require your project setup. Test in staging before publication.
- Edge Function verifies Firebase ID tokens using Google's public keys, but does not check Firebase token revocation in real time; a revoked token may be valid until expiry. The Firebase rules independently authorize Firestore moderation. Add live revocation checking and abuse/rate limiting for production.
- Free hosting has usage/inactivity limits. Keep an eye on quotas; profile refresh uses Edge Function invocations.
- Data in a previously created Firestore accounts database is not migrated automatically. Old username/password hashes are never imported.
- Pandal dataset estimates, historic images/counts and map providers remain as in the original app; they were not independently verified. Firebase and map providers require internet.
- Avatar choices remain preset icons; saved checklist is last-write-wins across devices.
- For deployment publish the web frontend files/assets only; keep admin tools, SQL and server function source outside static public deployment where possible.

Official docs:
https://supabase.com/docs/guides/functions/function-configuration
https://supabase.com/docs/guides/functions/secrets
https://firebase.google.com/docs/auth/admin/verify-id-tokens



## Collectible profile emblems and map artwork

The illustrated asset update registers all 181 PNGs already in the repository: 50 avatars (10 starter, 15 Copper, 15 Gold, 10 Royal), six frames and 125 markers (100 subjects and 25 alternate designs). The old 144 vector emblems are retired. Existing legacy selections are mapped to the nearest eligible uploaded PNG when opening the profile; personal and Google photos are retained. New accounts start with the illustrated Diya. XP is cumulative and never spent.

- All 50 uploaded avatars appear by default, with optional tier filters. Avatar unlocks: 0 / 250 / 500 / 1,000 approved contribution XP. Frame unlocks: Bronze 0, Silver 250, Gold 500, Emerald 1,000, Amethyst 2,500, Diamond 5,000. Both selections are validated on the server. Frames are optional and can be removed.
- The profile screen supports Google profile photos (while signed in with Google) and device uploads (JPG/PNG/WebP, up to 10 MB input; centered 160×160 JPEG output). Personal photos are stored only in the existing Supabase profile avatar field, not in Firestore. The leaderboard returns a default emblem for private photos.
- The add/edit and map-filter panels support 127 concrete place categories. The custom artwork picker offers exactly the 125 uploaded PNGs, with name search and group filters. The two temple/food sets share the same place categories; alternate artwork does not change a location's filter. Festival categories without dedicated marker PNGs use matching uploaded deity or symbol avatars. Old SVG/emoji markers are replaced by the category PNG; saved explicit PNG variants remain.
- Asset paths, subject names and place categories are listed in `puja-art.js`. Existing Firestore field names remain unchanged: `category`, `customEmoji` and `icon` (illustrated marker IDs look like `art:png_pharmacy`). Selecting custom artwork changes only the image, not the place category.
- **Existing database: first run `supabase/avatar-frames-migration.sql` in the Supabase SQL Editor of puja-user-db.** It adds the optional frame field and exposes it to the authenticated Edge Function's leaderboard view. It preserves accounts, photos, XP, itineraries, contribution receipts and all Firestore map data. The full `supabase-setup.sql` includes this migration for fresh installations. Keep RLS enabled.
- **Deploy the updated `puja-accounts` Edge Function before deploying the frontend.** In your existing Supabase project, copy the full updated `supabase/functions/puja-accounts/index.ts` to the Dashboard editor and redeploy the existing function, keeping the Firebase token verification code and the existing secrets/configuration. Alternatively run `supabase functions deploy puja-accounts --project-ref ajbecrvuqlyhgxgpmvhk --no-verify-jwt` if the CLI is configured. Keep gateway Verify JWT disabled only for this function because it verifies Firebase ID tokens itself.
- Verify login, profile save/reload, photo selection, XP locks, marker creation/edit/filter and moderation on a test account before promoting to production.
- Run the catalog regression test with Node.js 24+: `node --test tests/art-catalog.test.cjs`, then `node tests/smoke.cjs`. Run `node tests/asset-ui.cjs` for a mocked DOM interaction smoke test (no production credentials or browser required).

## Live location save fix

Confirmed creates and edits update the map, list and details immediately after Firestore acknowledges the transaction. Live Firestore snapshots keep other clients synchronized. Regular-user updates use field patches rather than rewriting whole documents. Existing permissions are unchanged.

For bundled locations that do not yet exist in Firestore, sign in as a verified administrator, open the Admin Manager and click **Sync missing built-in locations** once. This creates only missing, non-deleted records, never overwriting existing records. Before that sync, non-admin edits of bundled locations go to the existing contribution approval queue. Non-admin coordinate changes also require approval; ordinary details and new pins save directly. Approved changes publish immediately.

No rules change, Supabase migration or Edge Function redeployment is needed for this fix if the previous PNG/frame release was deployed correctly. Do not reset either database.

Run `node tests/live-catalog.cjs` for transaction, patch and immediate-update regression checks.
