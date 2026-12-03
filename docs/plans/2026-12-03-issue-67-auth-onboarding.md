# Issue #67 — implementation and acceptance handoff

## Integrated base

Feature branch `feat/issue-67-auth-onboarding` is rebased onto `origin/main` at merged PR #86, commit `0af4a4f`. No issue #67 PR exists yet.

## Implemented

- Auth routes now expose validation, pending, retry, token-expired/used and success states without dropping recoverable form fields.
- Registration drafts exclude password/token. Onboarding drafts are scoped to the guest flow or learner ID and restore the selected step.
- Registration and onboarding synchronization can retry after partial failure. Placement attempts persist a checkpoint and use an idempotency key after restart.
- Placement feedback is determined by the backend-owned answer key; answers are not trusted from the mobile client.
- App-language changes persist through learner settings and show a confirmation state.

## Verified

- `npm run typecheck`
- `npm run test:unit` — 64/64 with isolated test `DATABASE_URL`
- `npm run test:identity` — 135 HTTP assertions against PostgreSQL; includes real migrations/restart and ownership/token/placement checks
- `npm run build`
- `npm run prisma:validate`
- `npm run check:mobile` — Android bundle export
- Expo Go / Android, live API and disposable PostgreSQL: onboarding and placement including retry/restart, account registration/verification, password recovery, sign-in, language persistence, password change and returning-account flow; additional 360 dp / 130% text checks.
- `git diff --check`

Per-node captures, commands and limitations are recorded in [QA #67](../qa/issue-67-auth-onboarding.md).

## Remaining before calling issue #67 accepted

- Generate and review paired same-size Figma/app overlays or diffs for each visual state; current captures document the states but do not claim pixel parity.
- Capture the transient signup/sign-in pending states and any distinct error state that cannot be reached from the current Android fixtures.
- Complete the standalone APK / release gate tracked in #85.
- Open a PR, complete review/required CI, then merge and verify the merged SHA before closing #67.
