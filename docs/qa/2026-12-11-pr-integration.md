# December 11 PR integration and release checks

Related: #65, #85, #111. This report records implementation review and automated acceptance. Physical-device and visual release acceptance remain open.

## Candidate and environment

- Tested source: `19f7fe4a958a4cc18b01144c45f148b29d27994c` (PR #117 after integrating PRs #113–#116).
- Merged main: `b0165c3c85ee1c893f190ba1a9e9ba95d77da3cd`. Its complete tree matches the tested source (`git diff 19f7fe4 b0165c3` is empty).
- Local Linux, Node 24.20.0, isolated PostgreSQL 18.7 on loopback, and a temporary local Mailpit container. Each database acceptance script creates and removes its own database. The separate Practice/demo runtime also uses a disposable database. No configured presenter database was reset or modified.
- PR #117 [Typecheck and build](https://github.com/Phuocws0/Fluora/actions/runs/48691568407) passed for this candidate. PR merges used the owner's authorized admin bypass with an expected head SHA.

## Reviewed and merged PRs

| PR | Domain | Integration disposition |
| --- | --- | --- |
| [#113](https://github.com/Phuocws0/Fluora/pull/113) | Reader and offline recovery | Added confirmed recovery of versionless pending positions; preserved known-stale version conflicts. |
| [#114](https://github.com/Phuocws0/Fluora/pull/114) | Community and rewards | Preserved Reader changes while resolving status history; checked versioned deletion, post-mutation refresh, pagination and ownership transfer. |
| [#115](https://github.com/Phuocws0/Fluora/pull/115) | Tutor | Preserved Reader/community translations, exact exercise/answer context, history and note-source behavior. |
| [#116](https://github.com/Phuocws0/Fluora/pull/116) | Profile, settings and support | Retained Reader completion/validation, shared download usage, all notification fields and Tutor privacy controls. Fixed confirmation of the current app language. |
| [#117](https://github.com/Phuocws0/Fluora/pull/117) | Lesson player | Fixed JSONB retry comparison; retained Reader challenge targets, Tutor answer explanation, audio deferral and dictation answer hiding. |

## Confirmed findings and fixes

Severity: High (confirmed)

Location: `mobile/features/practice/StoryScreens.tsx`, `reader-progress.ts`; #111.

Problem: An older versionless pending offline position could only be discarded in the new Reader.

Impact: Upgrading stranded unsynced reading activity even when the published story was unchanged.

Recommended fix: Offer explicit confirmed recovery against the current story and server revision. Shipped in `46e83f2`. Local storage checks retain the unresolved record across serialization/reload, preserve account isolation and reject known-stale recovery; the real mobile-service HTTP suite verifies the recovered server position. Device upgrade acceptance remains open.

Severity: High (confirmed)

Location: `backend/src/features/activity/activity.service.ts`.

Problem: Answer retry equality compared JSON strings, while PostgreSQL JSONB reordered speaking-answer keys.

Impact: An unchanged speaking attempt returned `409 ANSWER_ATTEMPT_CONFLICT` after a lost response.

Recommended fix: Compare JSON values independently of object key order. Shipped in `3f121c4`, with the test loader updated in `227d4ae`. Added concurrent replay checks across every seeded exercise and checked one persisted row per attempt. The new database regression failed against the original code and passed after the fix.

Severity: Medium (confirmed)

Location: `mobile/features/profile/settings-screens.tsx`.

Problem: Confirming the current language generated an empty settings PATCH.

Impact: The enabled language confirmation action failed validation.

Recommended fix: Send the explicit language field when confirming it. Shipped in `770ef17`; existing partial-update behavior remains for other preference screens.

## Checks on the integrated candidate

| Check | Result |
| --- | --- |
| `npm run typecheck` | PASS, mobile and backend |
| `npm run prisma:validate` | PASS |
| `npm run build` | PASS |
| `npm run test:unit` with local `DATABASE_URL` | PASS, 192 tests |
| `npm run check:mobile` | PASS, Android Hermes export |
| `npm exec --workspace @fluora/mobile -- expo export --platform ios --output-dir dist-check-ios` | PASS, iOS Hermes export |
| `node scripts/demo-seed-smoke.mjs` | PASS, 588 HTTP checks; fresh migrations, repeated seed, preservation, ownership, concurrency and backend restart |
| Same seed suite with `FLUORA_TEST_UPGRADE=main` | PASS, 588 HTTP checks; historical `e87c3f2` upgrade and learner/settings preservation |
| `node scripts/community-api-smoke.mjs` with local Mailpit | PASS, 232 HTTP checks; actual SMTP, consent, permissions, concurrency, rollover and restart |
| `node scripts/identity-api-smoke.mjs` | PASS, 171 HTTP checks; historical migration, sessions/settings, support/export and restart |
| `node scripts/tutor-api-smoke.mjs` | PASS, 166 HTTP checks; controlled outbound-consent gateway, source versions, concurrency, TTL, retry, export/delete and restart |
| `node --experimental-vm-modules scripts/practice-api-smoke.mjs` | PASS, 120 HTTP checks through the mobile adapter; reading recovery, conflicts, media, comprehension and isolation |
| `node scripts/demo-api-smoke.mjs` | PASS, 83 HTTP checks; core integrated demo flow |
| `git diff --check` | PASS |

The export artifacts are JavaScript bundles, not signed APKs or evidence of native-device acceptance. SHA-256 of the exported Hermes bundles:

- Android: `bc18d5c1a413ff2219c91cc5d55e21e1c88f0c5a1651416e3eae07956c13f52a`.
- iOS: `dd44f2f0d7360efcd449e049cfb688214a6c3034388365e56711f058be201d96`.

## Remaining #85 gates

- `adb devices -l` returned no connected device. No current-candidate Samsung install, bundled-APK cold start without Metro, microphone/file picker/share, airplane-mode upgrade recovery, keyboard or TalkBack check was performed in this session. No iOS native acceptance is claimed.
- The checked-in manifest records 8/117 primary rows and 14/209 supporting rows as `pass`; 109 primary, 195 supporting and all 7 variants remain `pending`. These are inventory statuses, not independent revalidation in this session. The 27 rows containing app-screenshot references do not establish full visual acceptance.
- The historical #69 evidence references external Windows paths. It was read as prior evidence and was not recaptured or independently verified here. Integrated device and visual cases still need a single candidate/build, matched viewports/languages/fixtures, reviewer and product disposition.
- External live Tutor inference and any unapproved evaluator/visual deviations retain the existing release gates. The automated Tutor suite uses a controlled gateway.

Keep #65 and #85 open. Keep #74–#77 and #111 acceptance open where their device/visual evidence is outstanding. Merging implementation is not final release sign-off.
