# Security policy

Pandal Hopper is an academic/demo project. Security and privacy reports are welcome; no production service-level agreement or response-time guarantee is implied.

## Reporting

If available, use the repository's private security reporting option under the Security tab. Otherwise contact the repository maintainer privately through their GitHub profile: https://github.com/Diptarka-Samanta. Do not post exploit instructions, tokens, private account records, precise private routes or credentials in a public issue.

Include the affected component/version, a concise description, reproduction steps using a test account, and the potential impact. Redact all identifying information. Please allow the maintainer time to investigate before public disclosure and do not test against other users' accounts or public production records.

## Configuration safeguards

- Keep Firebase admin JSON, Supabase server/service-role keys, database passwords and Android signing keys out of Git and static assets.
- Keep Firestore rules and Supabase RLS enabled. Preserve internal Firebase token validation in the account Edge Function.
- Restrict public client tokens/keys as appropriate and rotate any leaked privileged secret.
- Back up data and rules before migrations; validate new policies in staging.
- The Android demo is debug-signed; only install builds from the trusted repository.

See [cloud setup](docs/SETUP.md) and [architecture](docs/ARCHITECTURE.md) for the current security boundaries and known limitations.
