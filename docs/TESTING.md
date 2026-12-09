# Testing and Verification

Keep verification proportional to a local demo and use tools already present. The project has typecheck/build checks plus focused Node tests for transport/Tutor preview, home progress, support attachments, import/reading, account-scoped offline storage and queues. See [TIEN_HANDOFF.md](TIEN_HANDOFF.md) and [PRACTICE_HANDOFF.md](PRACTICE_HANDOFF.md); no separate testing framework is required.

The home-summary regression checks run with `node --experimental-vm-modules --test scripts/learning-home.test.mjs`. They verify completed lesson IDs for new learners and out-of-order completions without requiring PostgreSQL.

The support screenshot validator has a focused check: `npm run build && node --test scripts/support-screenshot.test.mjs`. It covers short references, PNG/JPEG data URLs, the 5 MB boundary, and unsupported data types.

## Current checks and CI

GitHub Actions runs on pull requests and pushes to `main`:

```text
npm ci
npm run typecheck
npm run prisma:validate
npm run build
npm run test:unit
npm run check:mobile
```

The CI job does not start PostgreSQL or deploy anything. For a local backend/database smoke check, run `docker compose up --build -d` and request `GET http://localhost:4000/health`; it should return `200` with both service and database status `ok`.

For the integrated demo (#24), migrate/seed the local runtime, then run `node scripts/demo-api-smoke.mjs`. It creates two disposable learners, checks account/onboarding, all five seeded exercise modes, idempotent completion, progress, practice/profile/community/tutor/export behavior and ownership/errors, then deletes its accounts. `FLUORA_API_URL` overrides the default `http://localhost:4000`. To additionally prove database/session persistence, run `node scripts/demo-api-smoke.mjs --restart-services`: this deliberately restarts the existing local Compose `db` and `backend` services, keeps their volume, and rechecks saved data. Restart mode accepts only localhost URLs; run it when a brief interruption to the local demo is acceptable. It is not part of CI and does not replace Android UI verification.

For issue #11, after migrations and `npm run db:seed`, run `node --experimental-vm-modules scripts/practice-api-smoke.mjs` against the default `http://localhost:4000` (override with `FLUORA_API_URL`). It drives the actual mobile practice service, creates two disposable accounts, checks 56 API success/validation/ownership/history paths, and deletes the accounts in cleanup. Use a local demonstration database. Unit queue tests use a native-filesystem substitute and cannot establish physical-device correctness.

The emulator corrective pass verified native CSV picking/import, recording controls, and cached cold start with the backend unavailable. Physical-device Practice acceptance must still include CSV/JSON file picking; deck/card/review/bookmark CRUD; invalid import rows excluded from submission; microphone permission/recording/playback and TTS; article/dialogue/tree modes and resume/reset; course/unit/lesson/story download, cancellation, removal, retry and process interruption; airplane-mode cold start and cached playback; text-only downloads with no network media request; pending reading sync after reconnect; and logout/second-account cache isolation. Rebuild the development client after native package changes. `expo-audio` and `expo-speech` must match Expo SDK 58. Follow the detailed checklist in [PRACTICE_HANDOFF.md](PRACTICE_HANDOFF.md).

## Full-seed acceptance

Run `npm run test:seed` with the local PostgreSQL server running and a role allowed to create databases. It builds the backend and creates a uniquely named disposable database, deploys all migrations, seeds twice, checks fixture counts and preservation of ordinary user settings/edited cards, then runs the HTTP assertions. It covers all 22 exercises/seven modes, idempotent XP, Home course advancement, all five sign-ins, CEFR persistence, English/Vietnamese settings persistence and rejection of unsupported language codes, private-group/owner access, community pagination/CRUD, open/closed polls and rooms, wallet/quests, support/export, and Tutor fixtures. The test uses the local Tutor and deletes only its own temporary database. It does not reset the configured project DB or run in the existing DB-free CI job.

`npm run test:unit` includes regressions for exact CEFR labels/values, completed Home, course advancement, text-size factors, foreground-only break timing and seed mode/ID consistency. The learning-preference Android checks and remaining hardware limits are recorded in the [functional/UX report](qa/2026-11-04-functional-ux-audit.md). Demo accounts and reproducible walkthrough: [DEMO.md](DEMO.md).

## Static verification

After an Expo SDK change, run `npx expo install --check` and `npx expo-doctor` from `mobile/`, check for duplicate React/native modules, and export both Android and iOS bundles. Open the app in a matching Expo Go or rebuilt native client and exercise file picking, offline downloads/cancellation and microphone capture/playback. A successful iOS bundle export does not replace a real iPhone check.

Where available, verify:

- TypeScript typecheck passes and imports resolve.
- Existing linting has no clear errors, unjustified `any`, or dead imports.
- Mobile/backend types and API request/response shapes agree with [API.md](API.md).
- Prisma usage agrees with `schema.prisma` and [DATABASE.md](DATABASE.md).

## Backend verification

For each implemented endpoint, verify a valid request, input validation, expected success shape, relevant error response, and the database operation. The current health endpoint should return `503` when its database connection is unavailable.

For the learning-content API, seed the local database and check the course catalog, course syllabus, ordered units/lessons/exercises, lesson search filters (including `cafe` matching `café`), and comparison of at least two learning paths. Confirm lesson responses do not expose answer keys, option correctness flags, or feedback explanations before an answer is submitted.

For learning activity, check each seeded exercise answer mode, reject raw audio payloads, require lesson answers before completion, and confirm a repeated completion earns zero additional XP. Verify answer history ownership, UTC streak/weekly totals, planner/evidence ownership, mission eligibility, and misconception dismiss/restore without changing answer history.

For practice, vocabulary, and reading, check owner-scoped deck/card CRUD, import preview mapping/row errors, and rejection of invalid imports. Verify custom and mistake review queues, append-only outcomes and due-time updates, dismissal without answer-history edits, word/story bookmark ownership, and reading progress save/resume/reset. Confirm story challenge choices use the linked exercise endpoint and never expose correctness flags in story content.

For identity, check settings partial update/validation/reset (nothing is written when any field is invalid), onboarding completion staying stable, placement scoring with and without a session, single-use verification and reset tokens read from the `[dev-mail]` backend log lines (including parallel use of one token), that a password reset signs out every session, the Google `503` path without `GOOGLE_CLIENT_IDS`, and account deletion with a wrong and a correct confirmation email.

For community, League, and rewards, use at least three registered learners plus the seeded demo learners. Change privacy and reminder preferences through `PATCH /api/users/me/settings`. Check search and profile privacy, every friend-request transition, owner/member/host/author permissions in groups and rooms, owner leave and ownership transfer, poll open/closed and vote-change rules, quest claims once per UTC day, parallel redemptions against a small balance (exactly one may succeed), that the wallet balance equals the ledger sum, and that deleting an account hands owned groups and hosted rooms to another member.

For the Flo Tutor, use at least two registered learners. Check question, exercise, mistake, and explain contexts (exercise help never shows the answer; another learner's answer or chat returns `404`); every role-play branch, `almost`/`try_again` grading, completion, and the hint ladder; that editing a learner message regenerates the same reply and deleting it removes the reply, with only the latest role-play message changeable; parallel replies to one turn (only one is graded); that `saveTutorHistory:false` makes chats temporary and an expired one (set `lastActivityAt` back with `psql`) is purged; that clear-history needs `{confirm:true}` and keeps notes; note CRUD and link checks; that audio fields are rejected; and, with `TUTOR_PROVIDER=off`, that send/edit return `503` and store nothing while history, notes, and lessons keep working.

For `TUTOR_PROVIDER=openai`, run the existing `npm run build` and `npm run test:unit`. The focused provider tests use a local HTTP substitute and cover the outbound contract/history, exercise hint isolation, deterministic role-play branches, malformed/truncated/oversized replies, credential-error sanitization, timeout, and incomplete configuration without consuming LLM quota. With a configured gateway, additionally verify a real free-form chat, persisted history, reply regeneration, and role-play feedback through the backend API. Check the authorized gateway account/model separately; a configured `available:true` is not proof of a successful inference. Keep gateway keys, OAuth tokens, and private chat text out of test output and fixtures.

For mutable user-owned resources, verify:

- create/read/update/delete behavior for learner-owned resources and group-managed content in the approved CRUD baseline;
- owner checks, duplicate/conflict handling, and invalid IDs;
- group-role checks for group/room/poll management and ownership checks for personal edits/deletes;
- confirmation and authorization for account deletion, export cancellation, and other destructive actions;
- personal-data export includes current learner-owned records while excluding password hashes, sessions, and one-time token hashes; verify owner isolation and the non-ready conflict response;
- profile/privacy choices affect returned friend/community/tutor data;
- reward/quest/progress totals change through recorded actions rather than arbitrary updates;
- tutor history clearing and export behavior match settings/privacy choices.

Check that device-local offline queues and drafts do not accidentally depend on a server-side CRUD endpoint. Confirm each response/error against [API.md](API.md).

## Mobile verification

For implemented screens/flows, verify layout, navigation, major controls, loading/error states, and Android behavior. Use the full feature coverage in [PRODUCT.md](PRODUCT.md) and selected frame inventory in [FIGMA.md](FIGMA.md). At minimum check:

- account registration, sign-in, verification/recovery, onboarding, placement, and sign-out;
- learning home, course/unit/lesson navigation, search/filter, planner, and progress;
- lesson exercise variants, correct/incorrect/hint/completion states, review, and pronunciation feedback;
- vocabulary deck editing/import preview, stories/bookmarks, offline download/connection fallback;
- league/rewards, friends/groups, notifications, profile/settings/privacy/export, support;
- tutor chat/role-play, saved note, privacy controls, and clear-history confirmation.

Do not treat each Figma frame as a route. Test route navigation and the contained UI states together.

iOS verification is desirable but not mandatory for each local task unless the change involves iOS behavior.

For interface-language changes, check English and Vietnamese from the welcome/onboarding selector and saved account setting. Visit authentication, Home, course/unit/lesson, Practice, Tutor, League, Profile, and Settings screens; verify buttons, placeholders, dialogs, accessibility labels, and long Vietnamese labels. Confirm that English learning prompts and learner-entered text remain unchanged, the saved preference survives app restart/login, and fixed actions or tab labels do not clip or overlap on a narrow Android screen.

## CRUD and design-gap checks

For every mutation added to the API, confirm it is in the owner-approved baseline in [API.md](API.md), then implement a clear control/state consistent with the selected design. Test create/read/update/delete for decks/cards, planner entries, friend requests/connections, groups/posts/comments, group challenges/rooms/polls, plan tasks/whiteboard notes, support requests, tutor chats/messages/notes, and data-export jobs. Keep curated learning content and derived progress/reward ledgers read-only or append-only as documented.

## Demo smoke flow

Once these features exist, use this as the minimum end-to-end sanity check:

```text
Launch app
↓
Choose app/course language and onboarding preferences
↓
Register or login and complete placement if offered
↓
Learning Home
↓
Open Course → Unit → Lesson
↓
Complete an exercise → show feedback/result
↓
Update progress, XP, and streak
↓
Open Practice → review/save a vocabulary item
↓
Open Profile or Tutor and verify the selected secondary flow
```

Add a focused check for each changed domain; the smoke flow is not a replacement for the CRUD/error-path checks above.


## Identity/settings release acceptance (#78)

With local PostgreSQL reachable and a role permitted to create/drop databases, set `DATABASE_URL` in your shell and run `npm run test:identity` with Node 24. Do not paste a credential-bearing URL into an issue or test report. The suite refuses non-local hosts, creates a uniquely named disposable database, deploys migrations, starts the real built HTTP server, registers two accounts and removes only its generated database in `finally`. The configured database is used only as the admin connection; its application tables are untouched. No seed, external email, Google account or LLM is required; Tutor uses the local provider.

Coverage includes migration backfill against historical SQL, strict preferences/default/reset and atomic rejection, actual backend restart with existing settings/bearer, two-account visibility/session/chat/export ownership, avatar validation, verification resend/purpose/reuse/expiry, concurrent reset consumption, password changes, logout/revoke/expiry, sanitized DTO/errors/export and account cascades. Temporary local `[dev-mail]` tokens are parsed from a generated test log that is removed on exit; never publish that log. The focused URL regressions also run under `npm run test:unit` after a backend build. This suite is opt-in because the existing CI has no PostgreSQL service; it does not replace device/Figma acceptance in #67/#76/#77/#85.


## Assigned backend acceptance (#79, #80, #83, #84)

Build first, then run `npm run test:seed` with Node 24 and a local PostgreSQL role allowed to create/drop a temporary database. The suite checks path selection/ownership/concurrency and unavailable catalog fallback; syllabus/course links; UTC calendar and skill denominators; versioned tool/comprehension results; immutable writing reviews and stale versions; real HTTP attachment limits; export v4 domain/consent/Tutor provenance coverage and concurrent snapshot consistency; delete/transfer integrity; fixture mapping; and repeated seed preservation. It uses only its generated database and synthetic accounts.

Run `FLUORA_TEST_UPGRADE=1 npm run test:seed` for historical baseline 7f37e27, or `FLUORA_TEST_UPGRADE=main npm run test:seed` for the pre-PR89 main e87c3f2. Historical SQL comes from the exact Git commit and must match the unchanged migration files before Prisma records it as applied. A pre-upgrade learner/settings/story is inserted; pending migrations and seeds must preserve the learner and advance the changed story version. Both upgrade modes use a disposable DB; neither migrates the configured presenter database.

Set `FLUORA_TEST_POSTGRES_CONTAINER` only to a dedicated container whose name starts with `fluora-89-` to test actual PostgreSQL/backend restart. Publish an explicit fixed loopback host port: Docker may change automatically allocated ports on restart. Do not run other DB suites concurrently while that container restarts. The older Linux-only `FLUORA_TEST_PGDATA` mode remains restricted to its dedicated PostgreSQL 18 test cluster; never point either mode at a project database.

The 333-row fixture mapping (117 primary, 209 supporting, 7 variants) is verified against the current Figma inventory and actual seeded fixture accounts. Mapping availability is BE provisioning evidence, not native/visual PASS. Device downloads, recordings, permission/corrupt/offline states must still be prepared through the owning frontend/device flow. #85 retains its same-candidate APK, physical-device, visual and independent-review gates.

Set `FLUORA_TEST_CONSUMERS=1` to additionally run the existing Practice mobile-service and seeded Demo HTTP smoke suites against that same temporary runtime. They create/remove only their own accounts; no presenter API is used. This verifies existing consumers and does not claim the remaining #68–#74 screen integrations are complete.

## Community release acceptance (#81)

Build first, then run `npm run test:community` using Node24, DATABASE_URL pointing to a local test-capable PostgreSQL role, and a real local Mailpit transport (`MAILPIT_HOST`, `MAILPIT_SMTP_PORT`, `FLUORA_TEST_MAILPIT_URL`). It creates/removes only a uniquely named test DB; source tests use fixture accounts only. Optional `FLUORA_TEST_POSTGRES_CONTAINER` must name a task-owned `fluora-81-*` container; the suite restarts it to verify actual DB/backend persistence, so do not run another suite on that container concurrently. If you also pass `FLUORA_TEST_MAILPIT_CONTAINER` to prove inbox survival across a restart, start that Mailpit with a persistent store (`-e MP_DATABASE=/data/mailpit.db -v <task-volume>:/data`, as `docker-compose.yml` does); a default in-memory Mailpit loses its messages on restart and the "inbox must survive" assertion fails for setup reasons, not product behavior.

Coverage includes historical schema upgrade with existing users/board/ledger, seed2 preservation (including a pre-existing ordinary cohort member and the30-member capacity), cohort30/source rank/promotion, private social data, equal-timestamp cursor traversal, role/left/closed controls, poll edit/close/vote races, board order/stale versions, two authenticated clients using the mobile polling engine, duplicate claim/redeem/refund/overspend and DB-notification-failure rollback, real SMTP inbox/dedupe/opt-out/failure/retry, restart persistence, own export and cascade deletion. `community-refresh.test.mjs` separately controls timers/network outcomes to verify pause/resume, stale generations, no overlap and permission loss/backoff/reconnect. `reward-intents.test.mjs` verifies account-scoped retry identity across an app/module restart, lost responses and expired authentication; failed SecureStore persistence prevents submission. Run identity acceptance as a regression; its friend activity capability expectation changes only because #81 now implements that consumer.

Seed acceptance was updated for the expanded presenter/cohort inventory and uses the active Node executable for Prisma/tsx on Windows instead of shell-spawning npm. No new CI/database service was added. Device lifecycle and whole-screen Figma comparisons are still separate acceptance; HTTP timing and JS export do not certify native UI parity.


## Tutor release acceptance (#82)

Run `npm run test:tutor` with DATABASE_URL pointing at a local PostgreSQL role allowed to create a database. It creates a uniquely named test DB, migrates/seeds twice, upgrades a populated historical schema and removes only its test DB. A local HTTP substitute records synthetic outbound payloads in memory, never in reports. Set FLUORA_TEST_POSTGRES_CONTAINER only to a task-owned name starting fluora-82- to additionally restart that test PostgreSQL; run other suites sequentially on that container.

Coverage: all8 combinations of storage/history/details opt-ins, default/reset, no profile/foreign-owner/credential leakage, typed contexts and unsubmitted exercise isolation, deterministic role-play/provenance/hints, concurrent gateway barriers (including same-turn try_again), idempotent replay and deletion tombstones, edit/source-version note saves, TTL/cursors, provider failure and forced second-insert rollback, in-flight consent/clear/account deletion, owner-only export/cascades and restart. Tutor-specific errors preserve sanitized HTTP shapes and query payloads do not enter logs.

`tutor-client.test.mjs` tests real adapter context/version/cursor/provenance mapping and SecureStore fingerprint/key retry across a module restart; failed storage prevents submission and503 does not select preview. Existing provider tests cover malformed/empty/oversized/truncated/unauthorized and timed-out upstream responses.

Live inference is opt-in: after backend build, run `node scripts/tutor-live-smoke.mjs` with local disposable DATABASE_URL and an already-authorized LLM_BASE_URL/LLM_API_KEY/LLM_MODEL. It makes exactly one synthetic live inference through the backend, checks PostgreSQL persistence and backend restart, then deletes its DB. It does not configure or switch the gateway account/model. Local status.available or fixture text is not live proof. Do not publish private logs/env/QA artifacts. Full native/Figma acceptance remains separate from HTTP/export results.

### Course catalog and path selection

Run `node --test scripts/learning-catalog.test.mjs` for syllabus lesson resolution and filter facets, and `node --test scripts/figma-acceptance.test.mjs` for the design evidence manifest. `npm run test:seed` checks the published catalog/counts, three-week Work Ready fixture, search filters, two-account selection, login after restart, and content deletion fallbacks against a disposable PostgreSQL database.
