# Database Model

Issue #73 adds migration `20261207010000_writing_version_assessment`: nullable JSONB `writing_versions.selfAssessment`. It holds the single companion self-assessment for a version already carrying an immutable guided review. Existing review JSON, draft text and versions are not rewritten; legacy self-assessments remain in `review`. Version-scoped advisory locking plus conditional updates serialize concurrent review submissions. The existing WritingDraft → WritingVersion cascade and export of owned versions include this field. Optional `clientDraftId` creation retries reuse the public draft UUID, so no new retry table or secret/hash field is added. Extending the tool dictionary leaves seeded decks and learner-edited cards unchanged.

This document separates the current Prisma model from the conceptual model for the selected Figma features. `backend/prisma/schema.prisma` is the implementation source of truth; the concepts below are not a required one-table-per-feature schema.

## Current implementation

The schema contains `User`; identity models (`Session`, `AuthToken`, `UserSettings`, `PlacementAttempt`); curated learning content (`Course`, `Unit`, `Lesson`, `Exercise`, `ExerciseOption`, `LearningPath`); support/export and practice models; learner activity models (`UserAnswer`, `LessonCompletion`, `PlannerEntry`, `CanDoGoal`, `LearningEvidence`, `Mission`, `MissionCompletion`, `MisconceptionState`); and community, League, and rewards models (listed under "Community, rewards, and help"); and Flo Tutor models (`TutorScenario`, `TutorConversation`, `TutorMessage`, `TutorNote`). Checked-in migrations cover these models. The source-controlled seed creates three English courses (six units, 12 lessons, 22 exercises/seven modes), five learning paths (including the three-week Work Ready syllabus), five story/article/dialogue reads, four can-do goals, three missions, four daily quests, six achievements, four rewards, two peer-review samples, three tutor scenarios, and five sign-in demo accounts, including Showcase. Dedicated fixtures cover personal practice/progress/planning, community/rooms/polls, rewards, support/export and Tutor history. See [DEMO.md](DEMO.md) for exact starting states and additive refresh behavior. Original A1 course IDs/content and its four lessons/52 XP remain stable. The December backend additions use additive migrations for enrollments, path syllabi, versioned story assessments, writing drafts/versions, and practice sessions.

Scrypt password hashes, bearer sessions, settings, placement attempts, and single-use verification/reset tokens are implemented. Exercise answers and lesson completions are persisted; progress, analytics, League tiers, quest progress, achievements, and the gem balance are derived from source records.

Prisma timestamps represent UTC. Backend pool connections explicitly set PostgreSQL `timezone=UTC`, so generated timestamp defaults agree with JavaScript Date, expiry checks and UTC activity boundaries even when the host/server uses another time zone. Existing timestamp values are not rewritten.

## Account and preferences

- **users:** Account identity and learner profile: display name, required unique lowercase username, profile-setup completion, bio, avatar URL, verification time, nullable Terms/Privacy accepted version and timestamps, an optional scrypt `passwordHash` (absent for Google-only accounts), and an optional unique `googleSubject`.
- **user_settings:** One row per user, keyed by `userId`. It holds app/course language, onboarding goals/level, daily target/time budget, learning promise, reminders, Flo companion, accessibility/text size, focus mode, privacy, low-bandwidth, wellbeing, tutor-history preferences, and onboarding completion time.
- **sessions:** Active device sign-ins with a SHA-256 token hash, device name, user agent, last use, and expiry. Learners can review and revoke them.
- **auth_tokens:** Single-use email-verification and password-reset tokens (`purpose`), stored only as SHA-256 hashes with expiry and use time.
- **placement_attempts:** Submitted placement answers, question-set version, suggested level, and skill baseline.
- **data_export_requests:** Owner, request time and status (retained until cancellation/account deletion; no automatic expiry) for user-initiated export previews/downloads. The local demo assembles JSON from current owned records on download instead of copying those records into an export table.

```text
User
 ├── UserSettings
 ├── Session
 ├── AuthToken
 └── PlacementAttempt
```

Every user-owned model uses `onDelete: Cascade` to `User`, so account deletion removes only that learner's records. Password hashes, token hashes, and `googleSubject` must never appear in API responses or data exports.

### Issue #78 additive preference migration

`20261202000000_identity_preferences` adds five `BOOLEAN NOT NULL DEFAULT false` columns to `user_settings`: `notifyFriendActivity`, `notifyPromotionalNews`, `notifyWeeklySummaryEmail`, `useChatsForPersonalization`, `includePersonalDetails`. The SQL backfills existing rows without changing existing preferences, reminders, onboarding or account/session records. No seed refresh, drop, reset, volume removal or separate privacy table is required. Apply through the normal `npm run db:deploy` after taking the usual environment-specific backup; regenerate Prisma/build before starting the updated backend. Older clients remain compatible with the additive response fields.

The first three columns are independent notification preferences for #81; the last two are opt-ins for #82. Their defaults/reset are false; persistence does not establish delivery or prompt enforcement. Existing `notifyFriendRequests`, `notifyRewards`, `notifyReminders`, `discoverable`, `progressVisibility` and `saveTutorHistory` keep their current defaults and behavior. The settings notification/privacy helpers expose the distinct fields to server consumers. See [API.md](API.md#release-identity-contract-map-78) for the Store/Share matrix and unsupported raw voice/transcript paths.

The disposable identity suite applies the historical schema and this exact migration to an existing row, checks preservation/defaults, then separately runs fresh Prisma migrations and HTTP tests with two accounts and a stopped/restarted backend. Export uses the existing owned settings relation; deletion uses the existing `User` cascade. No real demo database was migrated during this implementation.

## Curated learning content

```text
Course
  └── Unit
       └── Lesson
            └── Exercise
                 └── ExerciseOption

LearningPath
  └── Course
```

- **courses:** Curated course title, language, level, and estimated workload.
- **units:** Ordered course sections.
- **lessons:** Learning sessions in a unit.
- **learning_paths:** Curated path metadata, career goal, estimated workload, level, outcomes, ordered JSON syllabus weeks/deliverables/lesson slugs, and linked course. Multiple paths can point to the same course while presenting different goals for comparison.
- **exercises:** Ordered lesson prompts. A shared `type` and JSON content/answer key support modes such as sentence tiles, transcript gaps, speaking, and matching without a table per exercise frame.
- **exercise_options:** Ordered choices for supported choice exercises. Correctness flags and exercise answer keys are excluded from learner-facing lesson reads.
- **stories:** Curated story/article/dialogue content, comprehension structures, story challenges and `contentVersion`; private `assessment` JSON stores explicit option/evidence keys and explanations and is excluded from public reads.
- **Study-tool and dictionary content:** Keep reference material and tool configuration with curated lesson/content data where practical; a separate table is not implied by each tool screen.

The learner UI reads these definitions; content-management CRUD is outside the learner app scope.

## Learner progress and planning

- **enrollments:** Implemented course enrollments, optional matching path, and `selected` flag; unique user/course plus a partial unique selected-user index. Selection writes lock the user row. Course deletion cascades enrollment, path deletion clears its path link, and account deletion cascades only that user’s rows.
- **placement_attempts:** Placement answers and the resulting suggested starting level/skill baseline.
- **user_answers:** Submitted exercise results and feedback-relevant data.
- **user_progress:** Lesson/course completion, XP, and current progress.
- **streaks:** Derived/recorded learning activity streak.
- **planner_entries:** Learner's planned calendar sessions.
- **learning_evidence:** Samples attached to a can-do goal.
- **missions / user_mission_progress:** Curated mission definitions and completed passport stamps.
- **misconceptions:** Derivable categories from repeated answer mistakes; learner dismissal state may be stored separately.
- **weekly analytics:** Prefer deriving from answers/completions; persist snapshots only if a real use case requires it.

```text
User
 ├── Enrollment ── Course
 ├── PlacementAttempt
 ├── UserAnswer ── Exercise
 ├── UserProgress ── Lesson / Course
 ├── PlannerEntry
 ├── LearningEvidence
 └── Streak
```

## New practice persistence (#80)

- **writing_drafts / writing_versions:** Owner-scoped draft metadata and optimistic current version; each immutable text version is unique within its draft. A version can have one immutable JSON review (exact guided sample annotations or explicit self-assessment rubric). Deleting the draft cascades versions; deleting the owner cascades drafts. No raw audio or automatic free-text assessment is stored.
- **practice_sessions:** Owner, tool/story reference, content version, validated input and source-labelled result. Results are computed before insertion; they do not change lesson XP. Recordings and offline queues remain device-local. Version 4 exports include all owned drafts/versions/reviews, sessions, enrollments and consent fields in a repeatable-read snapshot.
- All additions are additive migrations after `20261202000000_identity_preferences`. No existing columns/tables are dropped. Fresh and upgrade acceptance seed twice and preserve historical user/settings rows and edited cards.

## Practice data

- **vocabulary_sets:** Learner-owned decks with full CRUD.
- **vocabulary_cards:** Front/back terms, tags, and optional examples within a deck.
- **bookmarks:** Learner bookmarks for vocabulary or stories, with optional editable note/tag.
- **reading_progress:** Current position/completion for a story, its content version and the update timestamp used for synchronization. The reader migration backfills existing rows from their published story version.
- **review_items:** Learner-created custom review items and persisted schedules for reviewed mistakes. Mistake entries reference their source exercise; recurring mistakes are derived from the learner's append-only `user_answers` and can be dismissed through `misconception_states`.
- **review_outcomes:** Append-only correct/incorrect outcomes linked to a review item. The current next-review time is stored on `review_items`.
- **offline downloads:** Device-local files, queue, and progress. Do not store downloaded binary content in PostgreSQL for the local demo.

```text
User ── VocabularySet ── VocabularyCard
  ├── Bookmark → word or story
  ├── ReadingProgress ── Story
  └── ReviewItem ── ReviewOutcome
             └── optional source Exercise ← UserAnswer
```

Learner-owned decks/cards, bookmarks, reading position, review items, and planner entries support the CRUD operations documented in `API.md`.

## Community, rewards, and help

Implemented models (table names in parentheses):

- **FriendRequest** (`friend_requests`): one row per learner pair, keyed by a unique `pairKey` (smaller UUID first). Status `pending`, `accepted`, or `declined`; an accepted request is the friendship.
- **Notification** (`notifications`): system-created items with `type`, `title`, `body`, JSON `data`, `readAt`, and a `dedupeKey` unique per user, so the same event never notifies twice.
- **StudyGroup / GroupMembership** (`study_groups`, `group_memberships`): learner-created groups with `visibility`, topic, and meetup fields; membership `role` is `owner` (exactly one) or `member`.
- **GroupPost / GroupComment** (`group_posts`, `group_comments`): discussion with author ownership and `editedAt`.
- **GroupChallenge / ChallengeParticipant** (`group_challenges`, `challenge_participants`): one challenge per group (`metric` `xp` or `lessons`, `target`, time window) and its participants. Progress is derived from `LessonCompletion`.
- **StudyRoom / RoomParticipant / RoomMessage** (`study_rooms`, `room_participants`, `room_messages`): rooms hosted by a member (`hostId`), closable once (`closedAt`); messages can reply to another message in the same room.
- **Poll / PollChoice / PollVote** (`polls`, `poll_choices`, `poll_votes`): host-managed polls; one vote per learner per poll, changeable or withdrawable while open.
- **PeerReviewSubmission / PeerReviewComment** (`peer_review_submissions`, `peer_review_comments`): curated sample writing and learner-owned review comments.
- **GroupPlanTask** (`group_plan_tasks`): shared tasks with `lane` (`todo`, `doing`, `done`) and `order`.
- **WhiteboardNote** (`whiteboard_notes`): shared sticky notes with text, `x`/`y` position, color, and author.
- **Quest / QuestClaim** (`quests`, `quest_claims`): curated daily quests; a claim is unique per `(user, quest, periodKey)`, where `periodKey` is the UTC date.
- **Achievement / UserAchievement** (`achievements`, `user_achievements`): curated definitions; a row records the first time a learner qualified (`earnedAt`).
- **Reward / RewardRedemption** (`rewards`, `reward_redemptions`): curated shop items (`instant` or `deferred` fulfillment) and redemptions (`fulfilled`, `pending`, `cancelled`) with the cost snapshot.
- **WalletTransaction** (`wallet_transactions`): append-only gem ledger (`quest_reward`, `redemption`, `refund`). The balance is `SUM(amount)`; a redemption has at most one charge and one refund (`@@unique([redemptionId, reason])`).
- **support_requests:** Learner-owned drafts/submissions, optional screenshot reference or PNG/JPEG data URL (up to 5 MB decoded), device details, and response status; edits/cancellation are limited to open requests. Screenshots stay in PostgreSQL for this local demo; there is no external storage.

```text
User ├── FriendRequest (requester / addressee)
     ├── Notification
     ├── GroupMembership ── StudyGroup ── GroupPost ── GroupComment
     │                        ├── GroupChallenge ── ChallengeParticipant
     │                        ├── StudyRoom ── RoomParticipant / RoomMessage / Poll ── PollChoice / PollVote
     │                        └── GroupPlanTask / WhiteboardNote
     ├── PeerReviewComment ── PeerReviewSubmission
     ├── QuestClaim ── Quest
     ├── UserAchievement ── Achievement
     ├── RewardRedemption ── Reward
     ├── WalletTransaction → QuestClaim / RewardRedemption
     └── SupportRequest
```

Integrity rules:

- Every relation to `User` uses `onDelete: Cascade`, so deleting an account removes only that learner's rows. Before the delete, the account-deletion service hands each owned group to its earliest-joined other member (or deletes the group when it has no other members) and gives hosted rooms to the group's owner.
- Curated parents (`Quest`, `Achievement`, `Reward`) use `onDelete: Restrict`, so a seed change can't silently delete earned history.
- `WalletTransaction` links to its claim or redemption use `onDelete: NoAction`. PostgreSQL checks `NO ACTION` at the end of the statement, so an account-deletion cascade can remove the claim, redemption, and transactions together, while deleting a referenced claim or redemption on its own fails.
- No API path updates or deletes `WalletTransaction` or `QuestClaim` rows; a cancellation appends a refund.

The product owner has approved the missing learner CRUD actions for this local demo. Notification records are system-created and user-deletable; groups and posts are user/group-managed rather than admin content.

## Flo AI Tutor

Implemented models (table names in parentheses):

- **TutorScenario** (`tutor_scenarios`): curated role-play scenarios. `turns` is a JSON array of turns, each with a tutor line, a three-step hint ladder, and suggested replies (`label`, grading keywords, explanation, and the `next` turn key, or `null` to end). The seed validates the graph (start turn exists, every `next` exists, every turn is reachable). Three A1 scenarios are seeded: meeting someone new, ordering at a café, and asking for directions.
- **TutorConversation** (`tutor_conversations`): a versioned learner's chat (`kind: "chat"`) or role-play (`kind: "role_play"`). `saved` is copied from `user_settings.saveTutorHistory` when the chat is created. Role-play state is `currentTurnKey` plus `status` (`active`/`completed`). `lastActivityAt` drives the 60-minute lifetime of unsaved chats.
- **TutorMessage** (`tutor_messages`): learner and tutor messages. A learner message stores its optional `context` (a kind plus exercise, answer, or message IDs only) and the role-play `turnKey` it answered. Each message has an integer version; a tutor reply stores provenance and `feedback` (`verdict`, `correction`, `explanation`, optional source/criterion/rubricVersion/reference) and links to its learner message through a unique `replyToId`.
- **TutorNote** (`tutor_notes`): learner-saved phrase/pattern/example, optional conversation/message links and nullable sourceMessageVersion. Reply version comparison exposes sourceChanged without rewriting note text. Legacy source versions remain null.
- **TutorSendIntent** (`tutor_send_intents`): unique owned-conversation/clientMutationId hash and nullable learner-message link. Message deletion leaves a tombstone; chat/account deletion cascades it. Contains no transcript and is excluded from learner exports.

```text
User ── TutorConversation ── TutorMessage (learner) ── TutorMessage (tutor reply, replyToId)
  │            └── TutorScenario (curated)
  └── TutorNote ── optional TutorConversation / TutorMessage
```

Integrity rules:

- `TutorConversation` and `TutorNote` cascade from `User`; messages cascade from their conversation, and a tutor reply cascades from its learner message.
- `TutorConversation.scenarioId` uses `onDelete: Restrict`, like the other curated parents.
- Conversation revision guards network-delayed mutations; no DB lock is held while a model responds. Message/pair writes and retry intent commit atomically. Consent is revalidated under the settings row lock.
- Migration `20261203030000_tutor_release` is additive; old message content/links/consents stay unchanged, versions start at1, unknown provenance/source versions stay null.
- Note links use `onDelete: SetNull`, so deleting a chat or clearing history keeps the learner's notes.
- Unsaved chats are deleted lazily, on the learner's next tutor request, once `lastActivityAt` is more than 60 minutes old. No audio or voice sample is stored; messages hold text only.

## Modeling guidance

Issue #71 adds migration `20261207000000_practice_retry_intents`: nullable `review_outcomes.clientMutationId` (UUID) and original outcome `nextReviewAt`, unique per item/mutation; plus `vocabulary_import_intents` with owner, destination set, mutation UUID, validated request digest and original card UUIDs. Import intents are unique per owner/mutation and cascade with the account/set. UUID arrays preserve retry identity after deliberate card deletion; retry never resurrects cards. PostgreSQL transaction advisory locks serialize concurrent imports for an owner and concurrent ratings for an item. Existing outcomes, cards and schedules are not rewritten; seeded/ordinary data remains intact. These operational intents are omitted from personal export.

PR #89 integration retains all identity/consent, League/delivery and Tutor revision/source models from main while adding enrollments and practice/writing records. Export v4 intentionally includes those owned records and excludes sessions/auth tokens and operational Tutor send intents. Story seed updates increment the existing content-version column only when the published definition changes, so old offline answers cannot silently use a new assessment key. Re-seeding does not reset ordinary users or existing selected paths, edited writing versions, preferences or passwords.

- Keep the model proportional to the local demo; combine small settings values where appropriate.
- Prefer deriving analytics, progress totals, achievement status, and wallet balance from their source activity/transactions when practical.
- Keep user-owned records associated with their owner and enforce ownership in service/API behavior.
- Keep submitted answers, reward transactions, and completion events append-only; derive progress, misconception maps, XP, and wallet balances instead of allowing arbitrary edits.
- Do not create separate tables for each exercise type, screen, UI state, or draft Figma frame.
- Keep study-tool and dictionary content in the existing curated-content model unless implementation demonstrates a need for separate storage.
- Reconcile this model with the real `schema.prisma` before implementation; document actual relationships rather than forcing this proposal onto the schema.


## Community release migration (#81)

`20261202010000_community_release` is additive: nullable user-scoped redemption `clientMutationId` with a unique index; task/note version default1; league_states (current tier), league_cohorts (period/tier/sequence, settledAt), league_memberships (one user/period, persisted rank/weeklyXP/promotedTo), curated promotional_campaigns (one dispatch snapshot), and weekly_summary_deliveries (one user/finished week, submission status). Existing lifetime XP is used once to adopt current learners' tiers; no XP, wallet or existing settings row is rewritten. Position/order/version checks reject invalid writes. Per-lane order is normalized by the group transaction rather than a uniqueness constraint that would prevent intermediate reorder steps.

User-owned league state/membership and summary delivery use User cascade; cohorts/campaigns are shared/curated. Export includes only the caller's membership/result and delivery metadata, never SMTP configuration or message bodies. Deleting one account keeps shared cohorts, other memberships and curated campaigns. Ledger and existing claim/refund uniqueness remain intact. SMTP submission happens outside a DB transaction; an interrupted sending record becomes unknown instead of claiming exactly-once Internet delivery. New table names and fields are defined in schema.prisma and the API contract.

### Issue #69 answer retry migration

`20261207000000_lesson_answer_attempt_id` adds nullable `clientMutationId UUID` and `responseSnapshot JSONB` to `user_answers`, with a unique index on `(userId, clientMutationId)`. Existing answer rows keep null values and remain readable. New keyed attempts save the grading response with the answer in one insert. Replays return the saved response snapshot. Calls without an ID retain the current append behavior. Apply through the normal migration flow without resetting the database or seed.
