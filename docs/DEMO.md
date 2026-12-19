# Local demo data and walkthrough

## Prepare any teammate's machine

Prerequisites and mobile/device URLs: [README](../README.md). From the repository root:

```sh
cp .env.example .env
# Set POSTGRES_PASSWORD and the matching DATABASE_URL in the ignored .env.
npm ci
npm run demo:setup
```

`demo:setup` builds/starts backend + PostgreSQL, waits for health (including migrations), then runs the checked-in seed inside the backend container. Expo runs on the host. To seed already-running containers again:

```sh
docker compose exec -T backend npm run db:seed --workspace @fluora/backend
```

When running the backend directly on the host, use `npm run db:deploy` followed by `npm run db:seed`, with a reachable `DATABASE_URL`.

Git contains the schema, migrations, curated content, and seed functions in `backend/src/db/`. Each teammate creates their own local database/Compose volume. Pulling Git alone does not copy or update that volume: run the setup/seed command after pulling seed changes. Do not commit database volumes or private account exports. Do not use `migrate reset` or `docker compose down -v` to refresh this demo.

## Sign-in accounts

The deliberately public **local test password is `FluoraDemo123!`** for the six presenter accounts and the synthetic League fixtures. These are fixtures, never real credentials. Set optional `DEMO_PASSWORD` before first seeding to use a different local password. Re-seeding preserves an existing account's password; changing the override later does not reset it. Older password-less fixtures are upgraded for email sign-in.

| Email | Starting state | Useful demonstrations |
| --- | --- | --- |
| `demo.linh@fluora.local` | Beginner, no completed lessons | Full learning journey, due review, unvoted polls, incoming friend request; member of the main group, owner of Conversation circle |
| `demo.minh@fluora.local` | Two starter lessons completed | Continue learning, claimable quests, open/closed support, owner/host of Fluora demo garden |
| `demo.an@fluora.local` | All 24 lessons complete | Completed Home/Practice action, analytics/evidence/passport, earned achievements, gem wallet and redemption history; owner of private Writing lab |
| `demo.showcase@fluora.local` | Main presentation account with 9 completed lessons, at least7 consecutive UTC learning days, all3 course enrollments, prior-season promotion, cohort30, review-derived wallet, read/unread inbox, groups/rooms/board and Tutor examples | Primary video walkthrough; new weekly email goes to configured local Mailpit |
| `demo.private@fluora.local` | Non-discoverable/private progress | Permission/private-profile comparisons |
| `demo.new@fluora.local` | Onboarding unfinished | Fresh onboarding and placement; no prefilled personal learning/community history |

Register another account for destructive account deletion or a completely empty-state walkthrough. Do not delete a fixture account when another presenter is using it.

## Included fixtures

A fresh database contains:

- Three English courses (A1, A2, B1), each with four units and eight lessons: 12 units, 24 lessons and 46 exercises across seven modes: choice, listening choice, sentence tiles, transcript gap, dictation, matching, speaking. Existing lesson IDs/slugs and completion history are retained when re-seeding. Existing presenter accounts can therefore have more completions than their fresh-seed starting state.
- Home's learning-path action opens the four-node winding map. The map uses actual course-wide completion counts, marks finished units and opens the next unfinished unit; a finished course offers review. The selected detailed syllabus remains accessible from the map and Course details.
- Four learning paths, five story/article/dialogue reads with comprehension/challenge content, four can-do goals and three passport missions.
- Four daily quests, six achievements, four shop items, two peer-review samples, three Tutor role-play scenarios; 30 curated dictionary terms.
- Ten personal decks/150 cards, due and future reviews, correct/incorrect history, bookmarks, partial/completed reading, planner entries, and learning evidence across the three established learners.
- Three study groups (two public, one private), members/owners, discussion/comments, active challenges, task lanes and whiteboard notes. Six rooms include open/closed sessions; polls include open/closed/voted/unvoted states. The main group has enough posts/messages for pagination.
- Accepted/pending friendships, read/unread notifications, support requests in open/closed states, personal export requests, normal chat history, active/completed branching role-play, and saved Tutor notes.
- An's quest/charge/refund ledger starts at 85 gems on a fresh seed, with fulfilled, pending, and cancelled redemption examples. Claims reflect seeded learning/review/reading activity. Amounts change normally when you interact.

Fixtures supply data for implemented flows; they do not add automatic speech/writing grading, translations, push delivery, or cloud services. Guided study tools remain curated/self-assessed. See [API](API.md) for actual behavior and limits.

## Suggested walkthrough

| Area | Action and account |
| --- | --- |
| Welcome/onboarding | Sign in as New; choose English or Vietnamese for the app interface, select a CEFR level, optionally complete placement, and finish onboarding. Curated course/exercise content is currently in English. |
| Course → unit → lesson | Use Linh. Submit a wrong answer, open hints, correct/continue, complete the lesson; inspect XP, progress, calendar and quests. A2/B1 courses cover listening choice and dictation. |
| Completed learning | Use An. Home offers Practice/review; open analytics, misconceptions, goals/evidence and mission passport. Use Minh for partial progress. |
| Accessibility/wellbeing | Save large/extra-large lesson text; toggle captions and Focus mode, open a listening lesson; reduced motion disables modal transitions and moving waveforms. Set a 5-minute reminder and leave the app foregrounded; background time does not count. |
| Vocabulary/import/review | Linh: create/edit/delete a deck/card, flip a flashcard, schedule/answer review, inspect upcoming items. Import the supplied [CSV](demo/vocabulary-import.csv) or [JSON](demo/vocabulary-import.json), mapping front/back/tag/example and previewing before import. Copy the file to your device first. |
| Reading | Open article/dialogue/tree content, save/resume/reset position, bookmark and edit its note, enter a linked story challenge. |
| Downloads | Download an actual lesson/story on this device, inspect ready data, switch offline and reopen it; reconnect and sync reading. Test cancel/retry/remove separately. Downloads are account/device-local and cannot be pre-seeded in PostgreSQL. Offline practice does not award XP. |
| Audio/speaking/tools | Open listening/speaking, allow the microphone, record/stop/play locally and enter self-assessment. Try dictation, sentence tiles, grammar/writing/situation tools. Device TTS voices and real microphone quality depend on the device. |
| Friends/community | Linh: inspect pending request, accept/decline/cancel using the corresponding account; compare public/private visibility. Main-group owner Minh can manage the group/room/challenge/poll; members manage their own content. |
| Discussion/rooms | Create/edit/delete a post/comment/message, load another page, vote/change/withdraw in an open poll and compare a closed poll. Try plan lanes, whiteboard and peer-review comments. Focused foreground screens refresh every5 seconds; compare another account's updates within10 seconds on a healthy connection. |
| Rewards | Minh can claim eligible quests; An can redeem/cancel a deferred reward and inspect transactions/achievements. Linh shows locked/unearned states. |
| Profile/settings/support | Edit a profile, privacy/goals/reminders/companion; compare Minh's open/closed support, submit/edit/cancel a request, download/share/cancel an export. Use a disposable account for password/reset/session/account-deletion checks. Verification/reset tokens appear only in local backend logs. |
| Flo Tutor | Linh: inspect seeded chat/notes, continue active role-play, compare completed history, send/edit/delete a message, save/edit a note, exercise history privacy. Seeded replies are explicitly examples. New replies use the configured provider. |

Tutor defaults to local rules, with no credentials required. Real LLM replies need each machine's own reachable gateway/provider configuration in the ignored `.env`; OAuth sessions and API keys are never seed data. See [README](../README.md).

## Repeatability and verification

Re-running seed uses stable IDs/unique keys; it does not truncate tables, delete ordinary accounts, reset their preferences, or overwrite edited personal cards. Curated course/reference definitions are refreshed. Dedicated demo completions, review-outcome dates, reading activity, planner dates, and challenge windows are refreshed relative to today so time-sensitive views retain useful data. Demo learning history is synthetic and intended for presentation only. Demo quest claims/ledger accumulate by UTC day as days pass; balances need not return to their initial value.

Deleted fixture rows may be recreated on re-seed; existing edits/statuses/passwords are generally preserved. Seed is an additive refresh, not a reset to a pristine account. Use a separate local database if you need an exact pristine fixture state; never erase a teammate's data to achieve it.

`npm run test:seed` creates a uniquely named disposable database on the configured **local** PostgreSQL server, applies migrations, seeds twice, checks preservation/counts, and exercises all seven exercise modes plus ownership, community, rewards and Tutor APIs. It requires a local DB role with permission to create databases, builds the backend, uses the local Tutor, and removes only its own test DB. It never resets the configured project database. Other checks: [TESTING](TESTING.md).


## December backend fixtures and native states (#79–#85)

Showcase uses the same deliberately public local password as the other fixture accounts. It is a dedicated synthetic learner, not a copy of an ordinary account. Its selection, saved writing sample/version-bound review and dictation result use stable fixture keys and preserve edits on re-seed. Linh/Minh/An/New retain their existing roles. New remains the empty/onboarding account; use a newly registered account for destructive tests. A fresh ordinary account has no enrollments or tool/writing results.

The 117 primary / 209 reference / 7 variant fixture mapping is in [fixture mapping](qa/2026-12-03-backend-fixtures.json), derived from the pinned #66 manifest. `fixture available` is not a visual/functional PASS. Every mapping remains pending native capture/review. The mapping records DB, API-error and device-only states separately.

Native fixture setup (on a test device, repeated for account B):

1. Install a bundled demo APK and configure a reachable backend. For the USB build use `adb reverse tcp:4000 tcp:4000`; Metro/8081 is unnecessary. A LAN/hotspot build must embed that backend address before building.
2. Sign in, download a lesson/story with available media and wait for ready. Capture ready/cancel/retry/remove/interrupted-transfer states, then cold-start in airplane mode. Also test an empty library; do not create fake PostgreSQL download/recording rows.
3. Pick the checked-in CSV/JSON, exclude invalid/unselected rows, then verify imported rows in the owned deck. Test microphone allow/deny/permanently-denied, record/play locally, and delete the recording.
4. Save reading progress offline; reconnect and explicitly sync/reset. Sign out/switch accounts and verify downloads/drafts/recordings do not cross account boundaries.
5. Revoke the current token from another session for expiry recovery. Invalid input/404/409 use the API smoke suite; 5xx/timeouts need a controlled local proxy/service interruption. They are request/device states, not seeded persistent errors.
6. Exercise notification consent combinations and private-group/other-account/deleted-target cases using disposable learners, restoring fixture preferences afterward. Provider-dependent speech/writing/Tutor claims remain blocked until that capability is implemented and tested.

Automatic speaking/writing evaluation and final FE integrations (#68–#74) remain open; no fixture or self-assessment label approves those deviations.

## Community/League demo expansion (#81)

A fresh seed now has six presenter accounts plus29 **period-scoped synthetic learners**, giving Showcase a30-member cohort. League names are demo labels, XP derives from their completed lessons with source answer records, and Showcase sits near the Top10 cutoff on a fresh fixture. Previous-season results are generated through the actual settlement path. Cohort membership/rank are not frontend samples. Existing presenter preferences/passwords/edits stay intact; each new UTC week gets period-namespaced peers so replaying seed twice in one week does not duplicate users or move already-promoted learners into the wrong tier. Old cohorts/results remain historical. On an already-used database, fixture joins share the League lock and fill only the available places; existing memberships stay in place and no cohort exceeds30. A fixture's dedicated activity dates refresh; this does not fabricate activity for ordinary accounts.

Showcase gets14 previous days of actual review outcomes keyed by UTC date (past source outcomes stay intact on later-day seeds) and corresponding daily-review claim/ledger records, with fulfilled/pending/refunded redemptions; today's quests remain available for live claiming. It joins the public demo groups/rooms and has tasks/notes in all lanes. Main Showcase preferences opt in to friend activity, promo and weekly email **only when first created**; re-seeding never re-enables a setting a presenter turned off. Private/empty/completed scenarios are separate accounts. Upgraded fixture state or user interactions can change the initial rank/balance; never reset a database to force a number.

The richer Showcase seed also adds24 review items covering new, learned, mastered and missed recall, seven upcoming planner entries, seven deterministic study-tool results, eligible mission completions and the remaining reading bookmarks/progress. Existing names, passwords, settings, text edits, selected enrollment and review schedules remain intact. Two lesson completions stay in the previous season; seven others refresh to consecutive UTC days ending today. Synthetic League peers derive their XP from real fixture answer/completion rows and adapt to the rolling week so a fresh Showcase cohort still demonstrates the Top10 cutoff. These are presentation fixtures, not evidence of the owner's real learning or automatic speech/LLM grading. Device downloads and recordings must still be created through the app; the seed does not invent device files.

Optional Mailpit inbox (local SMTP preview, not Internet mail): set `MAILPIT_HOST=mailpit` in the ignored environment, then `docker compose --profile demo-mail up --build -d --wait` followed by the normal seed command. View the inbox at `http://127.0.0.1:8025` (or configured MAILPIT_UI_PORT). The SMTP port is internal to Compose; its inbox data uses a local volume. With SMTP unconfigured/unreachable the delivery API reports off/failed/unknown rather than sent. Capture the actual summary in the local inbox; turning weekly email off prevents new submissions. Existing auth/reset dev-mail behavior is unchanged.

For collaboration video, sign in as Showcase on one client and Minh on the other, open the same public room/board, send a message/vote/move a task and observe the foreground update. Repeat after leaving a group and on private content. Database seed cannot populate native Downloads or microphone files: prepare those through the real device UI. LLM inference/privacy belongs to #82 and is not proven by seeded chat history. Full cross-domain/native/Figma acceptance remains #75/#77/#84/#85.


### Tutor privacy and source labels (#82)

New/ reset accounts do not send earlier chat messages or add profile details to LLM requests. Enable Use chats for personalization to include at most10 previous messages from the current chat; Include personal details independently permits only name/CEFR/course language. Save history controls saved vs temporary storage, not either permission or upstream retention. Explicitly saved notes remain after clearing chat history; source links clear when the source is deleted.

New Tutor fixture replies carry seed_example provenance, not live-inference evidence. Existing fixture edits/settings/passwords and legacy source metadata are preserved. Regenerate a real reply and save a note to demonstrate version/source-change behavior; source examples are never substituted for a failed live request. Numeric score/transcription capabilities have not been added.

For issue #68, the catalog includes English Foundations, Everyday Conversations, and Confident Communication. Open Confident Communication → Work Ready to find the three-week first-client-meeting syllabus. Each week links to existing lessons in that course. The stable `work-ready` slug lets reseeding refresh the fixture while preserving enrollments and learner progress.
