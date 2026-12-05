# Issue #67 — implementation and acceptance handoff

## Integrated base

Feature branch `feat/issue-67-auth-onboarding` is rebased onto `origin/main` at merged PR #86, commit `0af4a4f`. No issue #67 PR exists yet.

## Implemented

- Auth routes now expose validation, pending, retry, token-expired/used and success states without dropping recoverable form fields.
- Registration drafts exclude password/token. Onboarding drafts are scoped to the guest flow or learner ID and restore the selected step.
- Registration and onboarding synchronization can retry after partial failure. Placement attempts persist a checkpoint and use an idempotency key after restart.
- Placement feedback is determined by the backend-owned answer key; answers are not trusted from the mobile client.
- App-language changes persist through learner settings and show a confirmation state.
- Frame 80 was revised after viewing the Android capture beside Figma node `262-4325`: it now uses the reference heading/subtitle, compact Display name and Username cards, a Learning goal selector, and the matching Save and continue action. Generated usernames use a shorter readable suffix while remaining unique.
- Added an opt-in local QA manifest setting (`FLUORA_QA_ALLOW_HTTP=true`) so a release APK can reach the host API over `adb reverse`; normal builds keep cleartext traffic disabled.

## Verified

- `npm run typecheck`
- `npm run test:unit` — 64/64 with isolated test `DATABASE_URL`
- `npm run test:identity` — 143 HTTP checks against disposable PostgreSQL; includes migrations/restart and ownership/token/placement checks
- `npm run build`
- `npm run prisma:validate`
- `npm run check:mobile` — Android bundle export
- Expo Go / Android, live API and disposable PostgreSQL: onboarding and placement including retry/restart, account registration/verification, password recovery, sign-in, language persistence, password change and returning-account flow; additional 360 dp / 130% text checks.
- `git diff --check`
- BlueStacks/API 28 capture for frame 80 reviewed beside the 390×844 Figma reference; layout corrected and recaptured in `docs/qa/issue-67/android/` (local ignored QA evidence).
- Standalone release APK built from source commit `2f641c987926093b8a56285e2d53bbd37840385c` and installed on BlueStacks API 28 with Metro stopped. Fresh registration, offline Terms/Privacy, required consent, profile save (including username), and local email verification passed. QA-only APK SHA-256 and screenshots are recorded in the local QA report.

Per-node captures, commands and limitations are recorded in [QA #67](../qa/issue-67-auth-onboarding.md).

## Remaining before calling issue #67 accepted

- Generate and review paired same-size Figma/app comparisons for the remaining visual states; the frame 80 APK comparison is complete but does not claim pixel parity.
- Capture transient signup/sign-in pending states and other states that cannot be reached with current Android fixtures.
- Complete the full device/state matrix in the separate release gate tracked by #85.
- Complete PR #92 review and required approval, merge it, then verify the merged SHA before closing #67.
