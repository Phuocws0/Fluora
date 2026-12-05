# PR #89 — backend completion candidate, 2026-12-05

## Source and scope

Repository: Phuocws0/Fluora. Original PR head: 00789a09e5199becf1a3581c7e4c25762f7392b9. Integrated main: e87c3f238a840f76041af8af7ba3187c39fc3882. The commit containing this report is the completion candidate; its exact head and post-commit verification are recorded on PR #89 before merge. Historical APK evidence in the 2026-12-03 report is not evidence for this candidate.

This pass covers BE/API/DB issues #79, #80, #83 and #84. It does not promote the 117 primary, 209 supporting and seven component scenarios to native/Figma PASS, or complete epic #65/release #85.

## Changes from the original PR

- Resolved nine integration conflicts while retaining current identity/legal, League/delivery and Tutor revision/provenance schemas and contracts. Kept six presenter accounts plus the synthetic League cohort; removed the duplicate Showcase definition introduced by the conflicting branches.
- Export v4 includes enrollment, writing versions/reviews and practice sessions together with username/profile setup, legal acceptance, League membership/delivery status, Tutor versions/provenance and note source versions. Credentials, sessions/auth tokens, operational send-intent hashes and device recordings are excluded. Downloads use PostgreSQL repeatable-read isolation.
- Shared story seeding advances contentVersion when title, kind, content or assessment changes; identical definitions retain the version. Grading from a stale downloaded snapshot returns 409 rather than using a changed key.
- Updated successful registration fixtures for the required consent contract. Fixed the seed harness so migration-resolve commands actually run, with historical SQL read from the pinned Git baseline and published migration immutability checked.
- Added fixed-port task-container restart support, explicit legacy/current-main upgrade modes and optional existing Practice/Demo consumer regressions. Updated fixture provenance and private/consent setup; every native row remains pending.

## Requirements and evidence

| Issue | Verified BE/API/DB behavior |
| --- | --- |
| #79 | Owner-scoped enroll/select/update/clear/delete; one selected course under concurrent switches; unavailable path/course and empty-catalog fallback; Home uses selected course; per-path syllabus links point into the correct course; UTC/leap-day calendar, no fabricated minutes, placement/answer denominators and no-data source |
| #80 | Versioned tool content and explicit audio/storage/result sources; full-sentence dictation distinct from a gap; finite tool validation; owner-isolated practice results; optimistic writing versions and immutable exact-version reviews; sample annotations apply only to the exact sample; comprehension validates answer and evidence without publishing keys; stale/missing content and reading sync/reset |
| #83 | Help filtering; owner-only ticket edits/cancel and closed-status guards; actual HTTP 5 MiB attachment boundary; export status/cancel/retry/ownership; current domain/legal/Tutor metadata; concurrent profile/settings writes never produce a mixed snapshot; no secret/foreign-owner leakage; account cascades and surviving group/room ownership |
| #84 | Fresh install and upgrades from both 7f37e27 and e87c3f2; unchanged migration history; repeated seeds preserve ordinary preferences/cards, edited writing versions and cleared selection; 333 mappings match the Figma inventory and their accounts exist; actual PostgreSQL/backend restart preserves data; native-only fixture preparation remains documented separately |

Writing self-assessment and guided samples, and pronunciation self-ratings, retain their explicit sources under the contracts in #80/#72/#73. No arbitrary text receives a fixed sample correction. This PR does not implement or claim automatic speech/free-text grading; any automatic UI claim still requires an implemented provider or an explicit product decision in its owning feature. Passing BE contracts does not waive that release condition.

## Verification

Node 24 on Windows, dedicated PostgreSQL 17 and local Mailpit containers with explicit fixed loopback ports. Only test-generated databases and synthetic accounts were changed. The configured presenter database and pre-existing containers were untouched.

| Check | Result |
| --- | --- |
| Workspace typecheck / Prisma validation / backend build | PASS |
| Unit regression suite | 84 PASS |
| Android Expo export | PASS |
| iOS Expo export | PASS; not iOS native acceptance |
| Fresh seed/API suite | 302 HTTP checks PASS |
| Upgrade from 7f37e27, seed/API suite | 302 HTTP checks PASS |
| Upgrade from main e87c3f2, seed/API suite | 302 HTTP checks PASS |
| Dedicated PostgreSQL and backend restart | PASS in each seed/upgrade run |
| Repeat-seed preservation and changed/unchanged story-version behavior | PASS |
| Practice mobile-service regression on the temporary API | 56 HTTP checks PASS |
| Demo integration on the temporary API | 83 HTTP checks PASS |
| Identity regression | 151 HTTP checks PASS |
| Community regression | 174 HTTP checks PASS; real local SMTP and backend restart |
| Tutor regression | 146 HTTP checks PASS; controlled synthetic HTTP gateway and backend restart |

The full recorded HTTP runs total 1,516 successful checks (three times 302 plus 56, 83, 151, 174 and 146). Raw logs, credentials/dev-mail tokens, environment files, DB volumes and generated exports/APKs are excluded from this report.

## Reproduction and remaining gates

Use a dedicated local PostgreSQL role, build first, then run:

- Fresh: `npm run test:seed`.
- Historical upgrade: set `FLUORA_TEST_UPGRADE=1`, then run the same command.
- Current-main upgrade: set `FLUORA_TEST_UPGRADE=main`, then run the same command.
- Container persistence: set `FLUORA_TEST_POSTGRES_CONTAINER` to a dedicated name starting with `fluora-89-`, published on a fixed loopback host port.
- Existing consumers: set `FLUORA_TEST_CONSUMERS=1` on a fresh run.
- Run Identity, Community and Tutor suites sequentially; Community also needs a dedicated real local Mailpit transport. Do not restart a DB container while another suite uses it.

See docs/TESTING.md for concrete environment semantics. All modes create/remove their own test database; no project DB reset or dump is required.

No device was attached in ADB during this pass. FE #68–#74/#77 still own screen controls, integration states and visuals; #85 still needs a bundled candidate APK, physical Samsung evidence, the complete visual/functional matrix and independent/product sign-off. No native or release PASS is inferred from this report. GitHub CI and the exact merged source are verified separately on PR #89.
