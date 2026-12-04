# Issue #67 — Terms, Privacy and Username

## Design

### Intent

Complete the registration legal-information state and Page 10 frame 80 without relying on an unapproved external service. Users must be able to open clear Terms and Privacy content before accepting registration. New accounts must have a stable username, and the post-registration setup screen must edit the account identity and learning goal through the existing API.

### Decisions

- Bundle English and Vietnamese demo Terms/Privacy screens in the app so they work offline and have real in-app destinations.
- Keep the copy limited to behavior verified in this repository: demo/email-only delivery, local dev-mail tokens, account/profile/settings/learning/community data, configured Tutor provider behavior, account deletion, and in-app support. Do not claim unsupported security or delivery properties.
- Require one registration acknowledgement for the current Terms and Privacy versions and store both versions and timestamps on the account. Existing accounts remain unclaimed; migration must not fabricate consent.
- Add a unique canonical lowercase username to `User`. Existing usernames are backfilled from a readable display-name/email slug plus the complete user UUID; new accounts receive the same kind of default and can edit it in frame 80.
- Treat frame 80's Learning goal as the existing `UserSettings.motivation` value. Update the profile fields and motivation atomically through the account profile endpoint.
- Add `profileSetupCompleted`, default true for existing accounts and false for newly registered accounts, so a force-closed app resumes frame 80. Completion is written atomically with the frame's profile/settings changes.
- Add username editing to the existing Profile & identity form so the new profile API field remains user-controllable after signup.

### Approaches considered

1. Link to external Terms/Privacy pages — rejected because no approved URLs exist and an external page would make local demo behavior dependent on missing infrastructure.
2. Bundle two simple in-app documents and record versioned acknowledgement — selected because it works offline, provides real destinations, and leaves a clear migration trail without introducing services.
3. Store username only on the client or in settings — rejected because usernames must be unique and shared by all sessions; the User row and existing identity API are the source of truth.

### Scope

- Add localized Terms/Privacy content and reachable routes, registration acknowledgement, account consent metadata, and tests.
- Add username schema/backfill, generated defaults for every account-creation path and seed fixture, validation and uniqueness errors, profile DTO/update support, frame 80 UI, and restart routing.
- Update API/database/docs/QA evidence and run relevant checks.

### Constraints

- Preserve all existing accounts and data; no destructive migration or database reset.
- Username is canonical lowercase, 3–50 characters, `[a-z0-9_.-]`, unique, and returned as plain text (UI adds `@`).
- Existing users are treated as having completed initial setup; new email/Google accounts start incomplete and are routed to frame 80.
- Terms/privacy version values match between mobile and backend; mismatched or missing registration consent is rejected.
- The local demo mailbox does not send email. Token values must never enter Terms/Privacy copy, screenshots, or API responses.

### Risks and exclusions

- This is product copy for the Fluora demo, not jurisdiction-specific legal advice or production legal review.
- There is no email delivery or external Google sign-in control in the mobile demo. The API's optional Google route must still record the same consent when used.
- Search by username, public sharing of usernames, account recovery policy, age restrictions, jurisdiction, and formal contact details are not added because frame 80 and current approved contracts do not define them.

## Implementation plan

### Task 1 — Versioned legal acknowledgement

**Files:** `mobile/features/auth/legal-content.ts`, `mobile/features/auth/LegalDocumentScreen.tsx`, `mobile/app/(auth)/terms.tsx`, `mobile/app/(auth)/privacy.tsx`, `mobile/app/(auth)/register.tsx`, `backend/src/features/identity/auth.controller.ts`, `backend/src/features/identity/auth.service.ts`, `backend/src/features/identity/legal.ts`, `backend/prisma/schema.prisma`, a new identity migration, `scripts/identity-api-smoke.mjs`.

- [x] Add an API test that rejects missing/wrong Terms or Privacy versions and verifies the current versions are recorded for a registered user.
- [x] Add bilingual factual demo copy and reachable document routes; connect separate Terms and Privacy links plus a required acknowledgement to signup.
- [x] Persist both version IDs and acceptance times; retain null consent metadata for pre-existing accounts.
- [x] Apply the same acknowledgement contract to Google account creation if that API is used.
- [x] Run fresh migration and identity smoke checks.

### Task 2 — Username persistence and API

**Files:** `backend/prisma/schema.prisma`, a new identity migration, `backend/src/features/identity/account.controller.ts`, `backend/src/features/identity/account.service.ts`, `backend/src/features/identity/auth.controller.ts`, `backend/src/features/identity/auth.service.ts`, both seed modules, `docs/API.md`, `docs/DATABASE.md`, `scripts/identity-api-smoke.mjs`.

- [x] Add identity API coverage for legacy backfill, email username generation, case normalization, invalid handles, duplicate conflicts and profile ownership via authenticated session.
- [x] Make `User.username` unique/non-null; backfill with a full-ID suffix before adding the unique constraint.
- [x] Generate canonical defaults for all application and seed account creation paths.
- [x] Expose/validate `username` through profile DTOs and return a field-specific `409 USERNAME_TAKEN` on collisions.
- [x] Extend profile update to atomically save display name, username, motivation and profile-setup completion.
- [x] Run migration/seed preservation and identity smoke checks on a disposable database.

### Task 3 — Frame 80 and route recovery

**Files:** `mobile/app/(auth)/account-preferences.tsx`, `mobile/app/index.tsx`, `mobile/app/(auth)/register.tsx`, `mobile/features/profile/settings-screens.tsx`, `mobile/features/profile/service.ts`, `mobile/features/auth/AuthContext.tsx`, mobile translations, focused onboarding/auth tests.

- [x] Cover username validation, server conflict response and profile setup completion in the identity API smoke.
- [x] Build the frame 80 form with Display name, Username and Learning goal, using the account-profile API.
- [x] Route newly created/incomplete accounts to frame 80 after normal app startup and registration; preserve existing completed-account login behavior.
- [x] Keep username editable later through Profile & identity.
- [ ] Check English/Vietnamese, keyboard/footer, app kill/restart, backend error and a returning account on Android.

### Task 4 — Acceptance and handoff

**Files:** `docs/STATUS.md`, `docs/API.md`, `docs/DATABASE.md`, `docs/qa/issue-67-auth-onboarding.md`, PR #92.

- [ ] Add captures for Terms, Privacy, consent validation, frame 80, and username-conflict state at the requested viewports.
- [x] Run typecheck, unit, identity smoke, build, Prisma validation, seed acceptance and Android export.
- [x] Push the changes to PR #92 and update its draft summary with remaining issue #67 acceptance results.
