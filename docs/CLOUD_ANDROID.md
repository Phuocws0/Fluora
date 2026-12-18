# Free Android group-test deployment

Stack: Render Free API + Neon Free PostgreSQL + EAS internal release APK.
This is a test environment. Email delivery and external AI inference are separate capabilities.

Current API: https://fluora-api-test.onrender.com (Render service `srv-dcghnuon74is73erb6vg`, Singapore).
Expo project: https://expo.dev/accounts/cheems2209s-team/projects/fluora.
Cloud migrations, seed and initial HTTP acceptance have passed. Physical APK acceptance is still pending.

Current APK: [Fluora 1.0.0, versionCode 2](https://expo.dev/artifacts/eas/KsREvfun1PxyVfNcaUrzS_NpjM9_Vyvj5xIoiB7sY4w.apk), approximately 107 MB.
[EAS build details](https://expo.dev/accounts/cheems2209s-team/projects/fluora/builds/b3965425-36c1-4449-bbc8-93b0593aca1a).

- APK source: `b8fcc53622d19e2f5620fe8e4a55e49419b47da1`.
- Live API source: `2077b51d89ff4801e87ab4b7aacfbe12f1fcb39f`.
- Package: `com.fluora.mobile`; Android API 24+, ARM64/ARMv7/x86/x86_64.
- APK SHA-256: `5043afef5c66bff9a4509ed58836209d04c712d52fa57fd58d4981a3c513df4f`.
- Signing certificate SHA-256: `33e5bcf2b2430f0b2a2cec25e5c6d6b68ddf174145af077b05f8d72861edd2a5`.

The downloaded APK passed signature verification, embedded-JS/cloud-origin checks, microphone permission,
cleartext-disabled/release checks, and a scan for the private database/test passwords. Those are artifact checks;
physical 4G/audio/offline and upgrade checks still need completion. Google sign-in and delivered email are not
configured in this test environment; use the provisioned email/password accounts.

## Backend

Use the repo root as Docker context and `backend/Dockerfile.cloud` as Dockerfile.
Select **Free**, Singapore, one instance, and health path `/health`.
The image runs checked-in migrations at startup before the compiled API. It never seeds on restart.
Render Free has no one-off jobs/pre-deploy hook; do not copy the paid Railway pre-deploy procedure.

Configure `DATABASE_URL` with the Neon TLS connection string using Render's secret environment UI.
Set `TUTOR_PROVIDER=local` and `NOTIFICATION_JOBS_ENABLED=false`; scheduled mail cannot be promised on a sleeping instance.
Leave `PORT` to Render. Never upload the laptop `.env`.

Production authentication POSTs have in-memory limits per normalized email (20/15 minutes) and socket peer
(300/15 minutes). Forwarded IP headers are not trusted. Render proxy peers therefore share the peer allowance;
this is a small-group safeguard, not a distributed limiter. Health and learning requests are unaffected.

Seed once from the verified image using an ignored environment file containing only the new Neon connection
and a group-specific `DEMO_PASSWORD`:

```powershell
docker build -f backend/Dockerfile.cloud -t fluora-cloud-test .
docker run --rm --env-file .env.cloud-test fluora-cloud-test node backend/dist/db/seed.js
```

Render exports quoted dotenv values. Parse and normalize that local file before passing it to Docker's
`--env-file`, which treats quote characters literally. Confirm the password is real rather than `********`.
Keep the generated private `DEMO_PASSWORD` for subsequent seed runs; do not replace it between runs.

Use only a fresh dedicated test database. Re-seeding preserves existing fixture passwords.
The public local demo password must not become the password of an Internet-accessible shared test environment.
Keep the environment file ignored. For first-pass tests, provision verified test accounts; email verification/reset
still writes tokens to restricted backend logs and is not a delivered-email flow.

## APK

From `mobile/`, link the team's Expo project with EAS and set preview environment variable
`EXPO_PUBLIC_API_URL` to the actual API HTTPS **origin**, without `/api`.
No example hostname in this document is a deployed endpoint.

```powershell
eas init
eas env:create --environment preview --name EXPO_PUBLIC_API_URL --visibility plaintext --value https://YOUR-ACTUAL-API.onrender.com
eas build --platform android --profile preview
```

The `preview` profile bundles JavaScript, creates an APK rather than an AAB, and increments versionCode.
`cloud-build-config.cjs` refuses localhost, IP-based URLs, HTTP, embedded credentials and `/api` suffixes.
Keep `mobile/.env.local` out of the EAS upload. The API URL is public; database/SMTP/LLM credentials stay server-side.
Keep the Android signing keystore stable and back it up under the team's control.

After seeding, run the HTTP acceptance suite with the private environment file in the repository root:

```powershell
$env:FLUORA_API_URL='https://fluora-api-test.onrender.com'
node scripts/cloud-api-smoke.mjs
```

It creates and removes only its own temporary writing draft and signs out its own test sessions.
Do not share the database connection file with testers; share only their app credentials and the APK link.

Verify the generated APK has ARM64 support for physical Android phones. Old emulator-only x86_64 QA artifacts
are not substitutes. Record source SHA, API deployment SHA, build ID, package/version and APK SHA256.

## Acceptance

- Install APK on Samsung; shut down laptop API/Metro, unplug USB and use 4G or another Wi-Fi.
- First cloud request may wait up to 90 seconds for health. Only `/health` is probed; account mutations are not automatically replayed.
- Verify login, incorrect password, two-account ownership, lessons/XP, real microphone record/playback and server persistence.
- Download media/story, force-stop in airplane mode, reopen, reconnect and synchronize.
- Install a newer APK with the same package/signature and increased versionCode; verify retained data.
- Monitor free quotas and export a database backup before schema changes. No automatic paid upgrade.

Deployment is incomplete until an actual API URL and signed APK pass these checks.
