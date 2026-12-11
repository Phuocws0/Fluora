# API Contract

### Writing and language tools integration (#73)

- `POST /writing-drafts` additionally accepts optional UUID `clientDraftId`, used as the new public draft ID. Same-owner concurrent/same-input retries return that one draft; changed creation content or an already-revised draft returns409, and a UUID owned by another account returns404. Legacy callers without this field are unchanged. This provides safe mobile creation retry without storing private text in SecureStore or adding an operational intent table.
- Writing-version DTOs add nullable `selfAssessment`. The original `review` remains immutable. A version whose original review is `guided_sample` can receive one companion `self_assessment` in the new field through the existing review endpoint; another companion attempt returns409. Original self-assessment reviews retain their existing `review` location. Both forms carry the exact version number; revising text creates a version with neither review nor assessment. Export v4 includes the companion assessment through the owned writing versions; account/draft deletion retains the existing cascade.
- Mobile typing preserves the existing device-only boundary: a private owner-scoped working buffer (including unsent text) is restored locally. Explicit Save to account creates/revises an account draft. Review and rubric controls derive from the selected draft ID, version and exact source text. Changing any of them invalidates old feedback; personal text never receives corrections for a different guided sample. Guided previews use only the exact curated sample; personal writing exposes an explicit unsupported automatic-review state and a user-written revision/self-assessment path.
- Grammar, sorting, collocation, word-family/map reference visits, city directions, café practice orders and transit journeys use current `GET /study-tools/:id` references and owner-scoped practice sessions. Check/Save stores the validated input/result; Reset only resets current local input, and Restore uses GET /practice/sessions?toolId=...&mode=...&contentVersion=...; all three filters are required together, validated, and applied with owner isolation before the100-row limit. Unfiltered reads remain backward-compatible. This preserves access to the latest matching session even after more than100 newer sessions in other tools. Reference visits do not claim grades, XP or mission stamps. Café dialogue navigation resolves the actual published story slug; no map/location/payment integration is added.
- Dictionary lookup adds curated tool-reference words (including `lively` and its phonetic string) without modifying seeded deck fixtures. Unknown words still return404; the mobile panel displays a catalog-unavailable fallback and a route to create a personal vocabulary card, never an invented definition. Dictionary/bookmark requests and writing mutations bind the expected account token.

### Listening and pronunciation integration (#72)

- The mobile listening/speaking tools read `contentVersion` and curated reference content from `GET /study-tools/:toolId`, then save chosen inputs through the existing owner-scoped `POST /practice/sessions`. An expected mobile session token prevents an action from silently submitting after an account switch. No voice URI, binary audio, waveform, or automatic speech score is submitted. Existing wrong-owner, content-version and unexpected-field checks remain in force.
- Dictation and gap results add `comparison: [{ expected: string|null, actual: string|null, status: "match"|"replace"|"missing"|"extra" }]`. Whole-sentence correctness requires every normalized word in order; entering only `the` is incorrect for full dictation and remains valid for the separate gap exercise. Comparison normalizes NFKC/case/whitespace, ignores punctuation, and preserves internal apostrophes (including curly apostrophe normalization). Word edits are aligned so a missing/extra word does not mark the whole remaining suffix as wrong. Existing stored results remain unchanged.
- Comparison is shown only after submission; reference captions require an explicit switch. Pronunciation results remain `source: self_assessment` with `recordingStorage: device_only`, never inferred acoustic accuracy. Tool content v2 advertises bundled_pcm, bundleVersion1 and en-US references. Checked-in synthesized PCM recordings have actual native duration/current time/seek/pause/speed, measured RMS waveform bins and real paused/clarity variants. Unknown recording text or unsupported bundle/language fails visibly. Clarity replays an acoustically processed file, never a cosmetic switch. Older content snapshots need refresh before new submissions; stored results are retained. Local recorded-audio playback exposes actual duration/current time and seek. Device microphone samples are session cache, with cleanup attempted on exit/background; OS cache cleanup remains the fallback if a file cannot be removed.

### Practice collections retry and recall additions (#71)

- `POST /vocabulary/import` accepts optional UUID `clientMutationId`. It is scoped to the authenticated owner. Retry with the same destination and validated ordered rows returns the original `importedCount` and surviving original cards with `replayed: true`; it never recreates deleted cards. A changed payload using the same UUID returns409. Omitted UUID preserves the existing create-on-each-request behavior. A fresh explicit UUID intentionally imports another copy.
- `POST /practice/review-items/:id/answers` accepts optional UUID `clientMutationId`, scoped to the owned review item. Same-key/same-correct replay returns its original result and `nextReviewAt`; same-key/changed-correct returns409. Replays neither append another outcome nor alter the current schedule. Legacy callers without a key remain supported.
- Review-list entries add `recall: { attempts, lastCorrect, lastReviewedAt, rememberedStreak }` from saved outcomes, with null last values for unreviewed items and a streak capped at3. UI filters define learned as last remembered, mastered as the last three remembered; these are self-assessment labels, not scored proficiency. The timeline partitions UTC dates into overdue/today, +1, days2–3, days4–7 and later; only `nextReviewAt <= now` is due now.
- Bookmark-list entries add nullable owned `readingProgress` (`storyId`, `position`, `completed`). Word bookmarks have null progress. Card CRUD does not synchronize independent review copies. Personal export v4 keeps its existing review-outcome fields and excludes operational retry UUIDs/hashes.

This document records implemented auth/account/settings/placement, content, learning-activity, practice/vocabulary/reading, community, League, rewards, and Flo Tutor APIs, plus the planned learner-facing API for Page 09 and the 17 Page 10 concepts promoted into scope by the product owner. Endpoint status follows the current source on the branch being reviewed. The API includes a practical CRUD baseline for learner-owned and group-managed data, including controls omitted from draft frames. It does not add admin content-management APIs.

Use REST/JSON under `/api`. Authenticated calls use `Authorization: Bearer <token>`; register, login, Google sign-in, email verification, and password recovery are public. Keep errors consistent:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Request could not be processed." } }
```

Common statuses: `400` invalid input, `401` missing/invalid session, `403` action not allowed by privacy/ownership, `404` missing resource, `409` conflict, `500` unexpected failure. Endpoint-specific errors are listed below.

## Local runtime

| Method / path | Status | Purpose; response | Errors |
| --- | --- | --- | --- |
| `GET /health` | Implemented | Check the Express process and PostgreSQL connection → `200 {status:"ok",database:"ok"}` | `503 {status:"error",database:"unavailable"}` |

## Auth and account

| Method / path | Status | Purpose; request → response | Errors |
| --- | --- | --- | --- |
| `POST /api/auth/register` | Implemented | Create account after accepting current demo Terms/Privacy; `{email,password,displayName,deviceName?,termsVersion,privacyVersion}` → `201 {token,user}`. Stores accepted versions and timestamps; new users start with `profileSetupCompleted:false` and a generated unique username. | `400 LEGAL_ACCEPTANCE_REQUIRED`, `409 EMAIL_TAKEN` |
| `POST /api/auth/login` | Implemented | Start session; `{email,password,deviceName?}` → `{token,user}` | `400`, `401 INVALID_CREDENTIALS` |
| `POST /api/auth/google` | Implemented | Continue with Google; `{idToken,deviceName?,termsVersion?,privacyVersion?}` → `{token,user}`; consent versions are required only when creating a new account. `201` for a new account, `200` otherwise. The token is verified with Google `tokeninfo` against `GOOGLE_CLIENT_IDS`. | `400`, `401 INVALID_GOOGLE_TOKEN`, `409 EMAIL_TAKEN` (email registered but not verified by Google), `503 GOOGLE_SIGN_IN_UNAVAILABLE` (no client IDs configured or Google unreachable) |
| `POST /api/auth/verify-email` | Implemented | Verify email; `{token}` → `{verified:true}` | `400 INVALID_TOKEN`, `410 TOKEN_EXPIRED` (expired or already used) |
| `POST /api/auth/verify-email/resend` | Implemented | Issue a new verification token and invalidate older ones (Bearer); `{}` → `{sent:true}` | `401`, `409 ALREADY_VERIFIED` |
| `POST /api/auth/password/forgot` | Implemented | Request a reset token; `{email}` → always `{accepted:true}`, so the response doesn't reveal whether the account exists | `400` |
| `POST /api/auth/password/reset` | Implemented | Set a new password and sign out every session; `{token,newPassword}` → `{updated:true}` | `400`, `410` |
| `POST /api/auth/logout` | Implemented | End current session; `{}` → `{ok:true}` | `401` |
| `GET /api/users/me` | Implemented | Read current profile → `{user}` | `401` |
| `PATCH /api/users/me` | Implemented | Update `displayName` (1–50), `username` (unique lowercase handle, 3–50 `[a-z0-9_.-]`), `bio` (≤160 or `null`), `avatarUrl` (http/https ≤500 or `null`), `motivation` (`people|career|explore|curiosity`), and/or `profileSetupCompleted:true`. Returns `{user}` plus `{settings}` when motivation is updated. | `400`, `401`, `409 USERNAME_TAKEN` |
| `PATCH /api/users/me/password` | Implemented | Change password; `{currentPassword,newPassword}` → `{updated:true}`. Signs out every other session and keeps the current one. `currentPassword` is required when the account has a password. | `400`, `401 INVALID_CREDENTIALS` |
| `GET /api/users/me/sessions` | Implemented | List unexpired signed-in devices, most recent first → `{sessions:[{id,deviceName,userAgent,createdAt,lastUsedAt,current}]}` | `401` |
| `DELETE /api/users/me/sessions/:sessionId` | Implemented | Revoke one of the learner's sessions → `{revoked:true}` | `400`, `401`, `404` (missing or another learner's session) |
| `GET /api/users/me/settings` | Implemented | Read preferences and privacy/accessibility choices → `{settings,capabilities}` (a missing row is recreated with defaults). `capabilities` is the availability contract described below. | `401` |
| `PATCH /api/users/me/settings` | Implemented | Update any subset of the `settings` fields below, plus `onboardingCompleted:true`; omitted fields keep their values → `{settings}` | `400`, `401` |
| `DELETE /api/users/me/settings` | Implemented | Reset preferences to defaults; keeps `courseLanguage`, `startingLevel`, and onboarding completion → `{settings}` | `401` |
| `DELETE /api/users/me` | Implemented | Delete the account and its owned data after confirmation; `{confirmEmail}` (case-insensitive) → `{deleted:true}`. Owned study groups and hosted rooms are handed to another member first. | `400 CONFIRMATION_MISMATCH`, `401` |
| `POST /api/users/me/data-exports` | Implemented | Create a ready local export job → `{exportId,status:"ready"}` | `401`, `500` |
| `GET /api/users/me/data-exports` | Implemented | List the learner's export jobs → `{exports:[...]}` | `401` |
| `GET /api/users/me/data-exports/:exportId` | Implemented | Read export status/details → `{export}` | `400`, `401`, `404` |
| `GET /api/users/me/data-exports/:exportId/download` | Implemented | Download JSON attachment → `{version:4,generatedAt,semantics,user}`; includes account, learning, practice, community, group, room, achievement, quest, reward, wallet, and tutor records owned by the learner | `400`, `401`, `404`, `409` if not ready |
| `DELETE /api/users/me/data-exports/:exportId` | Implemented | Cancel/delete an export job → `{deleted:true}` | `400`, `401`, `404` |

Account deletion requires explicit confirmation and removes the user's personal records across every domain (sessions, settings, placement, support, exports, practice, activity, community, wallet, and tutor rows). It does not delete curated content or other learners' records. Before deleting, the backend promotes the earliest-joined other member of each group the learner owns (or deletes the group when nobody else is left) and gives the learner's hosted rooms to that group's owner.

Data exports exclude password hashes, Google subject IDs, sessions, and authentication-token hashes. Friend-request, notification, group, room, peer-review, achievement, quest, redemption, wallet, tutor chat/message, and tutor note records are included for the requesting learner; shared content includes only the context needed to understand the learner's own record.

Export v4 also includes username/profile-setup state, nullable Terms/Privacy versions and acceptance times, enrollments, writing versions/reviews, practice results, League state/membership and weekly-summary delivery status. Tutor chat/message versions, reply provenance and note source versions are retained; operational send-intent hashes/tombstones and gateway credentials are excluded. Each download uses one PostgreSQL repeatable-read snapshot at download time. Jobs are ready immediately in this local implementation, remain until cancelled/account deletion, and cancellation deletes the job (`404` on repeated cancel/download). Retry creates a new job; no background worker, retention timer or hidden stored archive is implied.

### Implemented session and account behavior

- **Session token:** `register` and `login` return an opaque random `token`. Send it as `Authorization: Bearer <token>`. The database stores only its SHA-256 hash. A session lasts 30 days and its expiry slides forward while it is used. Expired sessions are deleted when they are presented.
- **Identity on every `/api` request:** the `authenticate` middleware resolves a valid bearer token into `res.locals.userId` and `res.locals.sessionId`. It never rejects a request, so public routes work even with a stale token. Private routes use `requireUser` and return `401 UNAUTHORIZED` without a valid session. Support/export, practice, learning-activity, community, groups, rooms, League, and tutor routes use this identity.
- **`user` shape:** `{id,email,displayName,username,profileSetupCompleted,bio,avatarUrl,emailVerified,hasPassword,createdAt}`. Password hashes, token hashes, and Google subject IDs are never returned. `hasPassword` is `false` for future Google-only accounts.
- **Input rules:** strings are trimmed; passwords are not. Emails are stored lowercase (≤254 chars). Passwords are 8–128 characters for register and change. `deviceName` is optional (≤80 chars) and appears in the session list together with the request's `User-Agent`. Unknown body fields return `400`.
- **Legal acceptance and profile setup:** email registration requires `termsVersion:"fluora-terms-demo-v1"` and `privacyVersion:"fluora-privacy-demo-v1"`; both versions and acceptance timestamps are stored. Existing accounts keep null consent fields. New accounts receive a generated unique username and `profileSetupCompleted:false`; complete setup with `PATCH /users/me` by sending username, motivation and `profileSetupCompleted:true`. Username matching is case-insensitive and persisted lowercase; collisions return `409 USERNAME_TAKEN`.
- **Login failures:** an unknown email, a wrong password, and an account without a password all return the same `401 INVALID_CREDENTIALS` message.
- **Unverified email:** sign-in and app use are allowed while `emailVerified` is `false`. Mobile can show a verification prompt and offer `verify-email/resend`.
- **Verification and reset tokens:** register issues an email-verification token (24 h); `password/forgot` issues a password-reset token (30 min). Issuing a token invalidates the learner's older unused tokens of the same kind. Tokens are single-use, including under concurrent requests, and stored only as SHA-256 hashes. This local demo sends no email; the backend writes one line per token to its log: `[dev-mail] <purpose> for <email>: <token>` (read with `docker compose logs -f backend`). A password reset also marks the email as verified and signs out every session.
- **Google sign-in:** the account is matched by Google subject first, then linked to an existing account with the same email when Google reports the email as verified, otherwise a password-less account (`hasPassword:false`) with default settings is created.
- **API-wide errors:** malformed JSON returns `400 VALIDATION_ERROR`, an oversized body returns `413 PAYLOAD_TOO_LARGE`, and an unknown `/api` path returns `404 NOT_FOUND`, all in the standard error shape.
- There is no rate limiting for this local demo.

Exports are marked ready immediately and assembled in a PostgreSQL repeatable-read transaction at download time; they are consistent current-data snapshots, not snapshots at request time. Version 4 adds enrollments, writing drafts/versions/reviews, practice/comprehension sessions, export job metadata, and all identity consent fields. Jobs persist until cancellation/account deletion; there is no automatic expiry or background storage. Retry means creating a new job. DELETE removes the job immediately; repeated cancel or later download returns `404`. Device files/recordings are excluded and require FE cleanup. No background job or external storage is used. A non-ready job returns `409 CONFLICT`.

### Learner settings

`settings` shape (all fields are writable through `PATCH` except `onboardingCompleted`, which can only be set to `true`, and `updatedAt`):

| Field | Type and rule | Default |
| --- | --- | --- |
| `appLanguage` | `"en"` or `"vi"` (`"es"`, `"fr"`, and other codes are unsupported and return `400`) | `"en"` |
| `courseLanguage` | language code or `null` | `null` |
| `motivation`, `floCompanion` | slug `^[a-z0-9_-]{1,40}$` or `null`; option lists are owned by mobile | `null` |
| `startingLevel` | `A1`–`C2` or `null` | `null` |
| `dailyGoalMinutes`, `dailyTimeBudgetMinutes` | whole number 1–240 or `null` | `null` |
| `learningPromise` | ≤200 characters or `null` | `null` |
| `reminderEnabled` | boolean; `true` requires a `reminderTime` (stored or in the same request) | `false` |
| `reminderTime` | `HH:mm` (24 h) or `null` | `null` |
| `reminderDays` | unique days `0` (Sunday) to `6`; empty means every day | `[]` |
| `timezone` | IANA time zone (for example `Asia/Ho_Chi_Minh`) or `null` (UTC) | `null` |
| `notifyFriendRequests`, `notifyRewards`, `notifyReminders` | boolean | `true` |
| `notifyFriendActivity`, `notifyPromotionalNews`, `notifyWeeklySummaryEmail`, `useChatsForPersonalization`, `includePersonalDetails` | boolean | `false` |
| `progressVisibility` | `public`, `friends`, or `private` | `"friends"` |
| `discoverable`, `saveTutorHistory` | boolean | `true` |
| `textSize` | `default`, `large`, or `extra_large` | `"default"` |
| `reducedMotion`, `captions`, `focusMode`, `lowBandwidth` | boolean | `false` |
| `wellbeingTimerMinutes` | whole number 5–180 or `null` | `null` |
| `onboardingCompleted` | boolean; set once with `onboardingCompleted:true` and never cleared | `false` |

An unknown field, a wrong type, or an empty body returns `400` and nothing is written. Onboarding answers collected before registration can be sent in one `PATCH` right after register or login. `discoverable` and `progressVisibility` control search, profiles, friends' progress, and the leaderboard; the legacy notification and reminder fields control existing in-app notifications (see League and community). Notification consumers from #81 are implemented as described below; Tutor consent consumers are implemented in #82 as described below.

### Release identity contract map (#78)

| FE control / consumer | Contract and effect | Availability |
| --- | --- | --- |
| #67 auth/security | Existing register/login/logout, local verification/reset, password and owner-scoped device routes above; unverified sign-in is allowed | Implemented; no external email or newly enabled Google provider |
| #77 notification options (Figma 44) | `notifyReminders`, `notifyFriendActivity`, `notifyPromotionalNews`, `notifyWeeklySummaryEmail`; PATCH each independently | Reminders use lazy in-app generation; friend activity and promo are implemented in-app; weekly email uses the configured local SMTP preview |
| Existing friend requests/rewards | `notifyFriendRequests`, `notifyRewards` retain their original defaults and event gates | Implemented; friend activity is never an alias for friend requests |
| Privacy / progress Store | Progress records are essential learning history; no `storeProgress` toggle exists | Implemented storage, removable by account deletion |
| Privacy / progress Share | `progressVisibility: public/friends/private` gates XP/streak/tier/achievements on profile, friends and leaderboard reads | Implemented; default remains `friends`, no new sharing permission is introduced |
| Privacy / profile discovery | `discoverable` gates search and unaffiliated profile access; existing relationship/shared-group access remains | Implemented; does not make private progress public |
| Privacy / AI-chat Store | `saveTutorHistory` selects saved vs temporary new chats; temporary chats expire lazily after 60 min; switching off does not delete saved chats | Implemented; owner-only history, explicit clear/delete available |
| Privacy / AI-chat personalization | `useChatsForPersonalization` and `includePersonalDetails`, independent opt-ins, default/reset `false` | Implemented: independently gate same-chat history and whitelisted details at the inference boundary; neither enables public transcript sharing nor controls provider retention |
| Privacy / raw voice Store or Share, raw transcript Share | Device recordings stay local; no backend raw-audio upload or public transcript-sharing API exists | Unsupported; unknown settings fields are rejected, never saved as working toggles |
| Profile/avatar / #76 | `avatarUrl`: http/https reference, ≤500 chars, no control characters (including leading/trailing); `null`/empty clears it | URL storage only; no upload, photo hosting, network fetch or image-content verification endpoint |
| Flo companion | `floCompanion`: nullable slug; FE owns curated choices and local presentation | Saved setting; does not change Tutor model/prompt |
| #83 export/delete | Export includes current settings, including all five new flags; owner-only download; no credential/session/token fields. Account deletion cascades settings | Existing behavior retained and regression-tested; final cross-domain export review stays in #83 |

`GET /users/me/settings` adds `capabilities` beside the unchanged `settings` object. Old clients can continue reading `settings`; PATCH/reset still return `{settings}`. The mobile adapter offers `settingsWithCapabilities()` for #77. Never render the internal `notes` verbatim as product copy.

`capabilities.settings` contains keys `notifyFriendRequests`, `notifyRewards`, `notifyReminders`, `notifyFriendActivity`, `notifyPromotionalNews`, `notifyWeeklySummaryEmail`, `useChatsForPersonalization`, `includePersonalDetails`, `progressVisibility`, `discoverable`, `saveTutorHistory`. Values are `implemented` for existing gates, friend activity and promo; weekly summary is `implemented` only when local SMTP is configured, otherwise `stored_only`. The two Tutor consent flags are `implemented` by #82; this indicates enforced input selection, not a successful external inference. `capabilities.features` marks `progressStorage`, `progressSharing`, `aiChatStorage` as `implemented`, and `rawVoiceUpload`, `rawChatTranscriptSharing` as `unsupported`. `implemented` describes the existing scoped behavior above, not email/push delivery, external inference success or screen completion. #81/#82 must update metadata and behavior together when those consumers ship. These authenticated flags authorize only the caller's own account; clients cannot choose a user ID for settings.

Example PATCH: `{"notifyFriendActivity":true,"notifyFriendRequests":false,"useChatsForPersonalization":false}`. Defaults and reset set all five new flags to `false` on new and upgraded accounts; existing defaults remain unchanged. Invalid types (including null/string/number for booleans), unknown fields, unsupported sharing toggles, invalid enums or contradictory reminders fail the entire update before writing. Onboarding completion is monotonic; reset preserves course language, starting level and completion.

Mobile preference behavior: the interface supports English and Vietnamese, selected during onboarding or in Settings and stored in `appLanguage`; guests keep their choice on the device. Course, exercise, story, and user-authored content remains in its stored/learning language. `textSize` scales lesson/learning and reader text by 100%/120%/140%, retaining OS scaling. `captions` shows the listening transcript. Focus mode hides lesson navigation distractions; reduced motion disables preference-aware modal transitions and moving waveforms. The wellbeing reminder counts foreground time in the current app session, pauses in background, and offers a break/continue action; it is not a persisted countdown or push reminder.

## Learning content and progress

The recurring-mistake DTO additionally includes `lesson.id`, `latestAnswerId` (the caller's latest incorrect answer for that exercise), and `lastSeenAt`. These references support exact lesson/Tutor navigation; they do not grant access to another learner's answers. Calendar dates and lesson streaks retain the existing UTC contract.

Course, unit, lesson, story, study-tool, help, and reward definitions are curated/read-only in the learner app. Learner answers and progress are separate user-owned records.

| Method / path | Status | Purpose; request → response | Errors |
| --- | --- | --- | --- |
| `GET /api/home` | Implemented | Home cards and continue-learning summary → `{course,progress,streak,wallet}` | `401` |
| `GET /api/courses` | Implemented | Published course catalog → `{courses:[{id,slug,title,description,language,level,estimatedMinutes,unitCount,lessonCount,learningPaths}]}` | `500` |
| `GET /api/courses/:courseId` | Implemented | Course overview and ordered syllabus units/lessons → `{course:{...,units:[...],learningPaths:[...]}}` | `400`, `404`, `500` |
| `GET /api/courses/:courseId/units` | Implemented | Ordered unit catalog with lesson counts → `{units:[{id,slug,title,description,order,lessonCount}]}` | `400`, `404`, `500` |
| `GET /api/units/:unitId` | Implemented | Unit overview, course summary, and ordered lessons → `{unit:{...,course,lessons:[...]}}` | `400`, `404`, `500` |
| `GET /api/lessons/:lessonId` | Implemented | Lesson, ordered exercises, public exercise content/options, and course/unit summaries (including unit order for the lesson introduction) → `{lesson:{...,unit:{...,order},exercises:[...]}}` | `400`, `404`, `500` |
| `GET /api/lessons/search?query=&level=&skill=&minutes=` | Implemented | Accent-insensitive title/description search and filters by level, skill, or maximum duration in minutes → `{lessons:[...]}` | `400`, `500` |
| `GET /api/learning-paths` | Implemented | Published path metadata, outcomes, versioned-in-Git `syllabus:[{week,title,deliverable,lessonSlugs}]`, and linked course → `{paths:[...]}` | `500` |
| `GET /api/learning-paths/compare?ids=<id1>,<id2>` | Implemented | Compare at least two distinct path IDs, returned in request order → `{paths:[...]}` | `400`, `404`, `500` |
| `GET /api/enrollments` | Implemented | Read owned enrollments, each with course/path, `selected` and `available` → `{enrollments:[...]}` | `401` |
| `POST /api/enrollments` | Implemented | Enroll and select a published course, optional matching path; `{courseId,pathId?}` → `201 {enrollment}`; deselects previous selection atomically | `400`, `401`, `404`, `409 ALREADY_ENROLLED` |
| `PATCH /api/enrollments/:enrollmentId` | Implemented | Update `{selected?:boolean,pathId?:UUID|null}`; `false` clears selection and `null` clears the path while retaining enrollment → `{enrollment}` | `400`, `401`, `404` |
| `DELETE /api/enrollments/:enrollmentId` | Implemented | Unenroll from a course → `{deleted:true}` | `401`, `404` |
| `GET /api/placement/questions?version=1\|2` | Implemented | Public question bank → `{version,submissionId,questions:[{id,skill,prompt,options:[{id,label}]}]}`. Omitted version remains v1 for existing clients; new Figma placement requests v2 explicitly. A fresh UUID identifies each test. A resumed test keeps its saved UUID and question-set version. | `400` unsupported version |
| `POST /api/placement/check` | Implemented | Check one `{questionId,optionId}` from either supported set → `{correct:false}` or `{correct:true,explanation}`. The explanation is English learning material. This public check writes no attempt. The app retains the first checked answer for each question when a learner retries. | `400` |
| `GET /api/placement/attempts` | Implemented | Read the learner's placement history, newest first → `{attempts:[{id,level,skillBaseline,questionSetVersion,createdAt}]}` | `401` |
| `POST /api/placement/attempts` | Implemented | Submit `{answers:[{questionId,optionId}],submissionId?,questionSetVersion?}` (v1: 1–10; v2: 1–5; no repeats). Omitted version means v1. → `{attemptId,level,skillBaseline:[{skill,score,correct,total}]}`. Guest scoring returns `200` and `attemptId:null`. Signed-in submissions return `201`. Replaying the same UUID, version, and answers for one account returns its stored result. Omitting the UUID creates a new attempt. The level is a suggestion. | `400`, `409 PLACEMENT_CONFLICT` when answers/version differ on replay |
| `GET /api/progress` | Implemented | Read completion, XP, streak, and gems → `{completedLessons,currentStreak,xp,gems}` | `401` |
| `POST /api/lessons/:lessonId/complete` | Implemented | Record lesson completion → `{lessonId,completedAt,xpEarned}` | `401`, `404`, `409` |
| `GET /api/learning/skill-baseline` | Implemented | Read level and confidence by skill → `{level,skills:[{skill,confidence,attempts}],source:"answers"|"placement"|"none"}`. Derived from recorded answers; a learner with no answers gets the latest placement attempt (level from `settings.startingLevel` when set). | `401` |
| `GET /api/analytics/weekly` | Implemented | Weekly XP/activity chart → `{days:[...],summary}` | `401` |
| `GET /api/learning/evidence` | Implemented | Read can-do goals and attached samples → `{goals:[{id,slug,title,skill,description,evidence:[...]}]}`. Goals have no `code` or `level` field. | `401` |
| `POST /api/learning/evidence` | Implemented | Attach a completed learning sample; `{goalId,kind,summary,reference?}` → `{evidence}` | `400`, `401`, `404` |
| `PATCH /api/learning/evidence/:evidenceId` | Implemented | Edit a learner-owned evidence sample; changed fields → `{evidence}` | `400`, `401`, `404` |
| `DELETE /api/learning/evidence/:evidenceId` | Implemented | Remove a learner-attached sample → `{deleted:true}` | `401`, `404` |
| `GET /api/missions/passport` | Implemented | Read mission passport and earned stamps → `{missions:[{id,slug,title,description,requiredLessonId,completedAt}]}` | `401` |
| `GET /api/missions/:missionId` | Implemented | Read one curated mission → `{mission:{id,slug,title,description,requiredLessonId}}`; the description contains its instructions. | `404` |
| `POST /api/missions/:missionId/complete` | Implemented | Record completed mission evidence; progress is derived → `{completion}` | `400`, `401`, `404`, `409` |
| `GET /api/learning/misconceptions` | Implemented | Read recurring error patterns derived from answers → `{items:[...]}` | `401` |
| `PATCH /api/learning/misconceptions/:itemId` | Implemented | Dismiss/restore a learner's misconception card; `{dismissed}` → `{item}` | `400`, `401`, `404` |

Issue #27 implements core learning activity persistence. Private routes use the verified bearer session from issue #3 and return `401` without one. `GET /api/home` selects the first published course with an unfinished lesson (ordered by course order/title); if all are complete it returns the first course for review. A selected available enrollment takes precedence, including when its course is complete. Home adds `selection:{enrollmentId,pathId,available}|null`. If its course/path is unpublished, it retains the enrollment for management, returns `available:false`, and uses the ordered catalog fallback. Deleting a course cascades its enrollments; deleting a path clears `pathId`. No progress is removed when unenrolling. Selection writes are serialized per account and a partial unique index prevents two selected rows. It returns XP/streak from completions, and the real gem balance from the wallet ledger. The mobile completed-course state offers Practice/review rather than claiming another new lesson exists. Its `progress` includes `lastCompletedLesson` and `completedLessonIds:string[]`, so mobile can select the first unfinished lesson even when lessons were completed out of order. `GET /api/progress` returns the same derived gem balance.

The implemented course, unit, lesson, and learning-path reads are public curated content and do not require authentication. The course detail response is the course syllabus. Lesson responses omit exercise answer keys, correctness flags, and feedback explanations; those remain server-side until an answer is submitted.

### Calendar and baseline source fields (#79)

`GET /api/learning/calendar?end=YYYY-MM-DD&days=91` returns `{timezone:"UTC",startsAt,endsAt,days:[{date,completedLessons,xp,answers,reviews,storiesCompleted,studyMinutes:null}],source:"persisted_activity",durationSource:null}`. Backend database connections pin UTC, including timestamp defaults. Range defaults to 91 days ending today; 1–366 days, inclusive UTC dates, exclusive `endsAt`. Invalid dates/ranges or repeated query values return `400`. Empty days are zero-filled. XP/completion dates match streak/quests/weekly analytics UTC definitions. Story counts use completed reading rows last updated that day (a mutable current record, as with story quests); they are not immutable read events. Planned durations and lesson estimates are never reported as measured study minutes.

Skill baseline adds `correct`/`total` denominators to existing skill rows and `axes:[{skill,confidence:number|null,correct,total,available}]` for vocabulary, grammar, reading, listening, speaking and writing. Unobserved axes have null confidence; no answers/placement returns `200 {level:null,skills:[],axes,source:"none"}`. Placement uses the latest attempt; answer confidence uses all submitted answer attempts, including repetitions and explicitly self-assessed speaking results. Neither is a standardized proficiency certificate. Existing mobile empty-state handling supports `none`.

## Planner and practice

| Method / path | Status | Purpose; request → response | Errors |
| --- | --- | --- | --- |
| `GET /api/practice` | Implemented | Read review due count and local story/review suggestions from the learner's answer and review data → `{reviewDueCount,suggestions:[{kind,id,title}]}` | `401` |
| `GET /api/planner/entries` | Implemented | Read calendar/weekly plan → `{entries:[...]}` | `401` |
| `POST /api/planner/entries` | Implemented | Create a planned study session; `{date,time,durationMinutes,label?}` → `{entry}` | `400`, `401` |
| `GET /api/planner/entries/:entryId` | Implemented | Read one learner-owned session → `{entry}` | `401`, `404` |
| `PATCH /api/planner/entries/:entryId` | Implemented | Move or edit a learner-owned session; changed fields → `{entry}` | `400`, `401`, `404` |
| `DELETE /api/planner/entries/:entryId` | Implemented | Remove a learner-owned session → `{deleted:true}` | `401`, `404` |
| `GET /api/lessons/:lessonId/answers` | Implemented | Read the learner's immutable answer history for a lesson → `{answers:[...]}` | `401`, `404` |
| `POST /api/exercises/:exerciseId/answers` | Implemented | Submit choice, sentence tiles, transcript gap, dictation, or speaking result; `{answer:{kind,...},clientMutationId?}` → `{isCorrect,feedback,explanation?,score?,correctOptionId?,speakingScorecard?}` | `400`, `401`, `404`, `409` |
| `GET /api/exercises/:exerciseId/hints?step=` | Implemented | Return the next hint in the hint ladder → `{step,text}` | `400`, `404` |
| `GET /api/practice/review-items?kind=&includeScheduled=` | Implemented | Read due custom items and recurring mistakes; optional `kind` is `custom` or `mistake`. `includeScheduled=true` also returns future-due items for management; omitted/`false` keeps due-only behavior → `{items:[...]}` | `400`, `401` |
| `GET /api/practice/review-items/:itemId` | Implemented | Read one owned custom item or active mistake-derived item → `{item}` | `401`, `404` |
| `POST /api/practice/review-items` | Implemented | Create a learner-owned custom review item; `{front,back,kind?}` (`kind` must be `custom`) → `{item}` | `400`, `401` |
| `PATCH /api/practice/review-items/:itemId` | Implemented | Edit custom `front`/`back`, or dismiss/restore a derived mistake with `{dismissed:boolean}` → `{item}` | `400`, `401`, `404` |
| `DELETE /api/practice/review-items/:itemId` | Implemented | Delete a custom item or dismiss a derived mistake without changing answer history → `{deleted:true}` | `401`, `404` |
| `POST /api/practice/review-items/:itemId/answers` | Implemented | Append a review outcome; `{correct:boolean}` → `{result,nextReviewAt}` | `400`, `401`, `404` |
| `GET /api/study-tools` | Implemented | List the local demo's curated tool metadata → `{tools:[{id,title,kind}]}` | `401` |
| `GET /api/study-tools/:toolId` | Implemented | Read one tool → `{tool:{id,title,kind,contentVersion,content,storage}}`; version 1 content includes mode-specific prompts, device-TTS audio metadata, transcripts, grammar/word relations, situations and guided writing sample | `401`, `404` |
| `GET /api/dictionary?query=` | Implemented | Look up one word in the local demo dictionary → `{entry:{word,definition,example}}` | `400`, `401`, `404` |

Answer payloads use `{answer:{kind,...}}`: `choice` needs `optionId`; `sentence_tiles` needs `tokens`; `transcript_gap`/`dictation` need `text`; `matching` needs `pairs`; `speaking` needs a client-produced `transcript` and integer `score` from 0 to 100. Unknown fields, including raw audio, are rejected. Lesson completion requires at least one answer for every exercise. Its first response includes earned XP and `alreadyCompleted:false`; repeats return `xpEarned:0` and `alreadyCompleted:true`. Planner dates use `YYYY-MM-DD`, times use `HH:mm`, and durations are 1–480 minutes. Misconception cards appear after two incorrect answers for an exercise; dismiss/restore changes only the view state.

Recording Studio captures audio locally on the device. The demo answer may include a client-produced transcript/score for the speaking scorecard; do not upload or persist raw voice samples on the backend. Tutor feedback and branching role-play use the existing chat/message contract.

For lesson answer retries, clients may include `clientMutationId` as a UUID alongside `answer`. The ID is scoped to the authenticated user. Replaying the same ID, exercise and parsed answer returns the stored graded response without another answer row. Reusing the ID for another exercise or answer returns `409 ANSWER_ATTEMPT_CONFLICT`. Requests without an ID retain append behavior. Choice answers expose `correctOptionId` only after submission. Speaking results set `speakingScorecard.source` to `self_assessment`; speaking history sets `assessmentSource` to the same value. New clients send an empty transcript when no transcription exists.

## Vocabulary, bookmarks, stories, and offline use

| Method / path | Status | Purpose; request → response | Errors |
| --- | --- | --- | --- |
| `GET /api/vocabulary/sets` | Implemented | List the learner's decks → `{sets:[...]}` | `401` |
| `POST /api/vocabulary/sets` | Implemented | Create a learner-owned deck; `{name}` → `{set}` | `400`, `401` |
| `GET /api/vocabulary/sets/:setId` | Implemented | Read an owned deck and its cards → `{set,cards:[...]}` | `401`, `404` |
| `PATCH /api/vocabulary/sets/:setId` | Implemented | Rename an owned deck; `{name}` → `{set}` | `400`, `401`, `404` |
| `DELETE /api/vocabulary/sets/:setId` | Implemented | Delete an owned deck and its cards → `{deleted:true}` | `401`, `404` |
| `GET /api/vocabulary/sets/:setId/cards` | Implemented | List cards in an owned deck → `{cards:[...]}` | `401`, `404` |
| `POST /api/vocabulary/sets/:setId/cards` | Implemented | Add a card to an owned deck; `{front,back,tag?,example?}` → `{card}` | `400`, `401`, `404` |
| `GET /api/vocabulary/cards/:cardId` | Implemented | Read an owned card → `{card}` | `401`, `404` |
| `PATCH /api/vocabulary/cards/:cardId` | Implemented | Edit an owned card; changed fields → `{card}` | `400`, `401`, `404` |
| `DELETE /api/vocabulary/cards/:cardId` | Implemented | Remove an owned card → `{deleted:true}` | `401`, `404` |
| `POST /api/vocabulary/import/preview` | Implemented | Validate up to 500 rows and a distinct front/back plus optional tag/example column mapping; `{filename,rows,mapping}` → `{validRows,errors}` | `400`, `401` |
| `POST /api/vocabulary/import` | Implemented | Revalidate and import only valid mapped rows into an owned deck; `{destinationSetId,rows,mapping}` → `{importedCount,cards}` | `400`, `401`, `404` |
| `GET /api/bookmarks` | Implemented | List the learner's saved dictionary words and stories → `{bookmarks:[...]}` | `401` |
| `POST /api/bookmarks` | Implemented | Save a dictionary word or published story; `{targetType,targetId}` where `targetType` is `word` or `story` → `{bookmark}` | `400`, `401`, `404`, `409` |
| `PATCH /api/bookmarks/:bookmarkId` | Implemented | Edit an owned bookmark's `note`/`tag` → `{bookmark}` | `400`, `401`, `404` |
| `DELETE /api/bookmarks/:bookmarkId` | Implemented | Remove an owned bookmark → `{deleted:true}` | `401`, `404` |
| `GET /api/stories` | Implemented | Story library → `{stories:[...]}` | `500` |
| `GET /api/stories/:storyId` | Implemented | Read a story/article/dialogue and comprehension tree → `{story}` | `404` |
| `GET /api/stories/:storyId/progress` | Implemented | Read this learner's position for a published story → `{progress}` | `401`, `404` |
| `PUT /api/stories/:storyId/progress` | Implemented | Create/update position or completion with optional version preconditions → `{progress}` | `400`, `401`, `404`, `409` |
| `DELETE /api/stories/:storyId/progress` | Implemented | Reset this learner's reading position with optional version preconditions → `{deleted:true}` | `400`, `401`, `404`, `409` |

Story details include `contentVersion` and zero-based `gradedQuestions` indices. Answer keys stay on the server. Progress PUT accepts `{position,completed?}`. Version-aware clients include `contentVersion` and `expectedUpdatedAt` together in PUT or DELETE bodies. Use the timestamp from the last GET or null for a new record. A stale version or conflicting position returns 409. Replaying a write that already produced the requested state is safe.


Practice, review, vocabulary, bookmark, and reading mutations are scoped to the authenticated learner. Due counts combine due custom review items with recurring mistakes derived from that learner's immutable answer history. Review outcomes append to `review_outcomes`; successful recall schedules the next review in 24 hours and an incorrect recall in 10 minutes. Mistakes can be dismissed/restored without editing their source answers. The current demo dictionary and study-tool responses are intentionally small curated datasets. Story content may include a `challenge` with a seeded `exerciseId`; clients submit its answer through `POST /api/exercises/:exerciseId/answers`, reusing the core learning API instead of adding a story-specific answer route.

The offline queue, audio recordings, transfer progress, storage limit, and downloaded files are device-local. The mobile app manages create/read/update/remove states locally; no server-side CRUD for device media/downloads is proposed. Account-scoped snapshots include existing course/unit/lesson/story responses and optionally their available media; text-only snapshots omit remote media references. Offline exercise answers are ungraded and are not queued or awarded XP. Reading progress saved offline has an explicit sync action using the existing reading-progress PUT/DELETE endpoints; it does not add an offline API. See [PRACTICE_HANDOFF.md](PRACTICE_HANDOFF.md).

Study-tool detail returns versioned curated content and storage/capability metadata; results use the session contracts below. Existing mobile tools still use local samples; FE #71–#74 must consume the new contracts before tool UI acceptance. The dictionary supports 30 curated terms from `backend/src/features/practice/reference-vocabulary.ts`, also used for demo decks; an unknown word returns `404`. Automatic pronunciation/writing assessment is not implemented.

### Tool sessions, writing versions and reading evidence (#80)

All routes below require a bearer session and enforce owner scope (`401`/`404`); invalid input returns `400`, unsupported current content/version returns `409`. Lists return the newest 100 records; exports include all owned records. They never award lesson XP or accept raw audio.

| Method / path | Request → response |
| --- | --- |
| `POST /api/practice/sessions` | `{toolId,contentVersion:1,input:{mode,...}}` → `201 {session}`; validates mode/fields and computes result before writing |
| `GET /api/practice/sessions` | `{sessions:[...]}` with persisted input, result, source, content version and timestamp |
| `GET /api/practice/sessions/:sessionId` | `{session}` |
| `DELETE /api/practice/sessions/:sessionId` | `{deleted:true}` |
| `POST /api/writing-drafts` | `{title (1–120),text (0–5000)}` → `201 {draft}` including immutable text version 1 |
| `GET /api/writing-drafts` | `{drafts:[...]}` metadata, current version |
| `GET /api/writing-drafts/:draftId` | `{draft}` including ordered text versions and their reviews |
| `POST /api/writing-drafts/:draftId/versions` | `{expectedVersion,text,title?}` → `201 {version}`; atomically increments current version, `409 VERSION_CONFLICT` on stale/concurrent save |
| `POST /api/writing-drafts/:draftId/reviews` | `{version,source:"guided_sample"}` or `{version,source:"self_assessment",rubric:{meaning,grammar,vocabulary,flow}}` → `{review}`; rubric integers 0–4 |
| `DELETE /api/writing-drafts/:draftId` | `{deleted:true}` cascades versions/reviews |
| `POST /api/stories/:storyId/comprehension` | `{contentVersion,questionIndex,optionIndex,paragraphIndex}` → `201 {session}` with separate answer/evidence correctness and curated explanation; indexes start at 0 |

`dictation` compares the **whole** sentence, ignoring case, surrounding/repeated whitespace and terminal punctuation; `gap` compares only the missing word. `pairs` takes `word` and `answer` from the published pair. Grammar `verbs` takes `tense`, `subject`, `answer`; word-map `sort` takes all four `groups`, `collocation` takes `answer`; café `order` takes distinct menu `items`; transit `journey` takes ordered `start`/`end`; city `directions` takes a known `destination`. Reference/playback modes have no score. Pronunciation takes `text` and `score:0–100`, always marked `source:"self_assessment"`. Arbitrary input fields/results and stale content versions are rejected without partial writes.

Writing reviews are immutable and bound to exact text/version. Guided annotations apply only to the exact published sample; other text returns `409 SAMPLE_MISMATCH`. Free writing can be stored/revised and explicitly self-assessed. An automatic free-text writing evaluator and automatic pronunciation assessment remain capability blockers for designs claiming those features; guided samples do not waive that requirement. Existing device drafts are not silently uploaded or migrated. Server drafts require explicit FE integration (#73).

Capability/storage matrix for the current contracts (FE integration and visual acceptance remain pending):

| Tool / modes | Content and audio source | Result and storage | Capability still blocking automatic claims |
| --- | --- | --- | --- |
| Listening pairs / dictation / gap / conversation | Version 1 transcript, phoneme pair and speaker text; installed device TTS, replay/rate/captions on device | Server curated comparison or ungraded playback; account sessions | Real recorded soundscape/forced alignment is not supplied |
| Pronunciation sounds / rhythm / studio | Curated mouth guidance, phrase and stress pattern; device TTS and local microphone | Explicit self-assessment; text/score may be stored, raw voice remains device-only | Automatic phoneme/transcription/pronunciation measurement |
| Writing canvas / annotated / comparison / rubric | Version 1 prompt, exact sample offsets/rewrite and rubric | Server-owned drafts, immutable text versions/review, guided or self-assessed source; legacy device drafts remain local | Automatic free-text writing evaluator |
| Grammar reference / verbs | Curated tense matrix and subject/verb forms | Reference reads or validated answer session | No external grading provider required for these finite checks |
| Word map / sorting / collocation / family | Curated relations, categories and combinations | Reference or finite comparison session | Broader dictionary/word graph content beyond the published set |
| City / café / transit | Curated diagram, menu/currency and one outbound timetable | Derived directions/order total/journey stored in account sessions | Live map/location/transit data is outside these curated exercises |
| Reader tree / article / dialogue | Seeded paragraphs/questions plus private assessment keys and published content version | Validated answer/evidence session; explicit reading PUT/DELETE sync | FE must submit actual selection/evidence; paragraph-link selection alone is not a correctness check |

Public story snapshots include `contentVersion`/`updatedAt` and comprehension questions, excluding private assessment keys. Curated assessments validate the selected evidence paragraph as well as answer choice. `409 CONTENT_UNAVAILABLE` means the content owner has not published an assessment. Offline content remains readable, but session grading requires online requests and practice sessions do not award XP; pending reading position still uses explicit existing PUT/DELETE sync (last successfully applied write wins). The checked-in seed increments `contentVersion` when title, kind, content or assessment changes, and retains the version on an identical re-seed. Other content-editing workflows must preserve that same versioning rule. Grading an old snapshot returns `409 CONTENT_VERSION_MISMATCH`.

## League, rewards, community, and notifications

### Rewards and achievements

| Method / path | Status | Purpose; request → response | Errors |
| --- | --- | --- | --- |
| `GET /api/leaderboard?scope=league\|friends` | Implemented | Rank by this week's XP (Monday 00:00 UTC). `league` (default): the caller's fixed weekly cohort (up to30); `friends`: the caller and accepted friends. Learners whose progress the caller may not see are left out. Top 50, plus the caller's own row when outside. → `{period:{startsAt,endsAt},scope,entries:[{rank,user,weeklyXp,isCurrentUser}]}` | `400`, `401` |
| `GET /api/leagues/current` | Implemented | Read weekly membership/promotion → `{league:{tier,nextTier,totalXp,xpToNextTier:null,weeklyXp,rank,cohortSize,period,serverNow,rules,inPromotionZone,previousSeason}}` | `401` |
| `GET /api/quests` | Implemented | Read today's (UTC) quests and progress → `{period:{key,endsAt},quests:[{id,slug,title,metric,target,progress,rewardGems,status:"in_progress"\|"claimable"\|"claimed"}]}` | `401` |
| `POST /api/quests/:questId/claim` | Implemented | Claim a completed quest once per UTC day → `{reward:{gems,balance}}` | `400`, `401`, `404`, `409 QUEST_NOT_COMPLETE`, `409 ALREADY_CLAIMED` |
| `GET /api/achievements` | Implemented | Read achievement collection → `{achievements:[{id,slug,title,description,target,progress,earned,earnedAt}]}` | `401` |
| `GET /api/achievements/:achievementId` | Implemented | Read achievement detail (adds `metric`) → `{achievement}` | `400`, `401`, `404` |
| `GET /api/wallet` | Implemented | Read the derived gem balance and the newest 50 immutable transactions → `{balance,transactions:[{id,amount,reason,createdAt,quest,reward}]}` | `401` |
| `GET /api/rewards` | Implemented | Read active reward shop items → `{balance,rewards:[{id,slug,name,description,costGems,kind,fulfillment,affordable}]}` | `401` |
| `POST /api/rewards/:rewardId/redeem` | Implemented | Spend gems; optional `{clientMutationId:UUID}` retries the same user intent safely. `instant` rewards are `fulfilled`, `deferred` rewards stay `pending` → `201 {redemption,balance}` | `400`, `401`, `404`, `409 INSUFFICIENT_GEMS` |
| `GET /api/redemptions` | Implemented | Read own redemptions → `{redemptions:[{id,reward,costGems,status,createdAt,cancelledAt,cancellable}]}` | `401` |
| `DELETE /api/redemptions/:redemptionId` | Implemented | Cancel a `pending` redemption once and refund its gems → `{cancelled:true,balance}` | `400`, `401`, `404`, `409 NOT_CANCELLABLE` |

Quest, achievement, and reward definitions are curated seed data; wallet transactions are append-only (`quest_reward`, `redemption`, `refund`) and the balance is their sum. Learners cannot edit balances, claims, or awards. Spends and refunds take a per-learner lock, so parallel redemptions cannot overspend.

- **Weekly League v1:** persistent Seedling/Sprout/Bloom/Grove/Forest membership, cohorts of at most30, UTC Monday boundary. Positive-weekly-XP learners ranked1–10 advance one tier; highest tier stays, no demotion. Ordering is weeklyXP descending, time of last earned XP ascending, then immutable userId ascending. Canonical ranks include hidden members; response rows are privacy filtered without renumbering, so visibility cannot change promotion. Cohorts settle once on first League access after cutoff, including missed seasons; no background promotion or fake timer is claimed. `previousSeason` is the persisted result. Newly registered accounts start at Seedling. Initial adoption of legacy accounts only uses the former lifetime thresholds0/15/30/45/52; lifetime XP remains for analytics and achievements. `minXp` on tier objects is this legacy adoption metadata, not the ongoing promotion rule.
- **Quest metrics** are derived for the current UTC day: lessons completed, XP earned, review answers, and stories marked completed (a story counts when its reading progress is completed and was last saved today).
- **Achievements** are derived from lifetime totals (lessons, XP, streak, friends, groups joined, quests claimed). The first time a learner qualifies, `earnedAt` is recorded and stays stable.

### Community release contracts (#81)

- `rules`/`serverNow` are supplied with League responses: `version:weekly-top10-v1`, `promotionMode:weekly_top10`, `cutoff:10`, `cohortCapacity:30`, `timezone:UTC`, `demotion:false`, deterministic `tieBreak`. `xpToNextTier` remains present as null for old clients; use rank/positive weekly XP, not an XP threshold bar.
- Profile `achievements` is a distinct earned summary `{id,slug,title,earnedAt}[] | null`, not the full collection DTO. Private progress/achievements stay null. Visible profile progress additionally includes `startingLevel:A1|A2|B1|B2|C1|C2|null` from the saved learner setting. It follows the same progress privacy gate; private progress stays null and the settings object is never exposed. League tier is separate from CEFR startingLevel. Search remains display-name substring or exact email, 2–50 characters.
- Redeem body accepts optional `clientMutationId` (UUID), unique per user. Same key/reward returns the same redemption (including its current cancelled state) and **current** ledger balance, with `replayed:true`; another reward/key mismatch returns409 `IDEMPOTENCY_CONFLICT`. New mobile intents persist an account/reward-scoped key in device SecureStore and reuse it after timeout, navigation or app restart; `/wallet` adds own `ownerId` for that isolation; legacy requests without keys remain separate intents. Charge and in-app notification commit together. Cancelling a pending redemption still refunds once; repeat cancel returns409. No transaction holds a network/email call.
- Tasks/whiteboard return integer `version`. PATCH accepts optional `expectedVersion`; mismatch returns409 `STALE_VERSION` and the editor must close/reopen or reload before resubmitting. Metadata alone is not an update. Members can move/reorder tasks, creator/owner can rename/delete; note author edits/moves, author/owner deletes. Ordering mutations normalize the affected lanes to canonical contiguous positions and shift other items atomically; legacy gaps remain readable until the first normalization, preserving existing logical order. Group membership/transfer/leave/delete and dependent writes serialize on the group row. Room/poll closed checks and choice/vote writes use that same transaction.
- Discussion/comments/messages/notifications add `?cursor=<opaque>` + `nextCursor`. Ordering is `(createdAt DESC,id DESC)`; the cursor includes both values and still works if its boundary row was deleted. Legacy `before=<ISO>`/`nextBefore` remain date-only for older clients; do not use that legacy cursor when equal-timestamp completeness matters. New mobile adapters prefer nextCursor and refresh all loaded pages without collapsing pagination.
- Focused community resources poll every5s, pause on blur/background, refetch on foreground/focus, serialize each active generation and ignore stale responses. Transient failures back off up to60s; 401/403/404 clear inaccessible data and stop polling until explicit retry/refocus. UI shows update time and errors; there is no fabricated typing/presence. Healthy two-client propagation target is10s, not a guarantee for offline or failed transport.

### Friends

| Method / path | Status | Purpose; request → response | Errors |
| --- | --- | --- | --- |
| `GET /api/friends` | Implemented | Read accepted connections → `{friends:[{id,displayName,avatarUrl,friendsSince,progress\|null}]}` (`progress` is hidden when the friend's visibility is `private`) | `401` |
| `GET /api/users/search?q=` | Implemented | Find discoverable learners by display name, or by exact email; max 20; never lists the caller → `{users:[{id,displayName,avatarUrl,relationship}]}` | `400` (`q` 2–50 chars), `401` |
| `GET /api/users/:userId` | Implemented | Read a profile → `{user:{id,displayName,avatarUrl,bio,relationship,progress\|null,achievements\|null}}`. Visible to the learner, anyone with a friend-request relationship or shared group, or anyone when the target is `discoverable`. `progress` (`{totalXp,weeklyXp,currentStreak,tier,startingLevel}`) and earned achievements follow `progressVisibility`. | `400`, `401`, `403 PROFILE_PRIVATE`, `404` |
| `GET /api/friend-requests` | Implemented | Read pending requests in both directions plus the caller's own declined requests → `{requests:[{id,direction,status,user,createdAt,respondedAt}]}` | `401` |
| `POST /api/friend-requests` | Implemented | Send a request; `{userId}` → `201 {request}` and a notification for the addressee | `400 CANNOT_FRIEND_SELF`, `401`, `404`, `409 ALREADY_FRIENDS`, `409 REQUEST_PENDING`, `409 INCOMING_REQUEST_PENDING`, `409 REQUEST_DECLINED` |
| `PATCH /api/friend-requests/:requestId` | Implemented | Addressee accepts or declines; `{action:"accept"\|"decline"}` → `{request}`; acceptance notifies the requester | `400`, `401`, `404`, `409 REQUEST_NOT_PENDING` |
| `DELETE /api/friend-requests/:requestId` | Implemented | Requester cancels a pending request or clears a declined one → `{deleted:true}` | `400`, `401`, `404`, `409 USE_FRIEND_REMOVAL` |
| `DELETE /api/friends/:userId` | Implemented | Remove an accepted connection (either side) → `{removed:true}` | `400`, `401`, `404` |

`relationship` is one of `self`, `friends`, `outgoing`, `incoming`, `declined`, or `none`. Each pair of learners has at most one friend-request row; if the caller previously declined the other learner's request, sending a request reuses that row in the new direction.

### Study groups, posts, and challenges

| Method / path | Status | Purpose; request → response | Errors |
| --- | --- | --- | --- |
| `GET /api/study-groups?query=&topic=&mine=` | Implemented | Browse public groups and the caller's groups (`mine=true`: only the caller's) → `{groups:[{id,name,goal,topic,visibility,meetupAt,meetupNote,createdAt,memberCount,myRole}]}` | `400`, `401` |
| `POST /api/study-groups` | Implemented | Create a group owned by the caller; `{name (3–60),goal (≤200),topic (slug),visibility?:"public"\|"private"}` → `201 {group}` | `400`, `401` |
| `GET /api/study-groups/:groupId` | Implemented | Group overview with `memberCount`, `myRole`, meetup, challenge summary, and rooms (members only); non-members can preview public groups → `{group}` | `400`, `401`, `404` (missing, or private and not a member) |
| `PATCH /api/study-groups/:groupId` | Implemented | Owner edits `name`, `goal`, `topic`, `visibility`, `meetupAt\|null`, `meetupNote\|null`, or transfers ownership with `ownerId` (an existing member) → `{group}` | `400`, `400 NOT_A_MEMBER`, `401`, `403`, `404` |
| `DELETE /api/study-groups/:groupId` | Implemented | Owner deletes the group with its posts, challenge, rooms, tasks, and notes → `{deleted:true}` | `400`, `401`, `403`, `404` |
| `GET /api/study-groups/:groupId/members` | Implemented | Members read members/roles, owner first → `{members:[{id,displayName,avatarUrl,role,joinedAt}]}` | `401`, `403`, `404` |
| `POST /api/study-groups/:groupId/membership` | Implemented | Join a public group → `201 {membership}` | `401`, `403 GROUP_PRIVATE`, `404`, `409 ALREADY_MEMBER` |
| `DELETE /api/study-groups/:groupId/membership` | Implemented | Leave group. Removes the learner's challenge and room participation and open-poll votes; hosted rooms go to the owner; authored content stays. An owner who is the only member deletes the group. → `{left:true}` | `401`, `404`, `409 OWNER_MUST_TRANSFER` |
| `GET /api/study-groups/:groupId/discussion?before=&limit=` | Implemented | Members read the feed, newest first → `{posts:[{id,body,author,commentCount,editedAt,createdAt,canEdit,canDelete}],nextBefore}` | `400`, `401`, `403`, `404` |
| `POST /api/study-groups/:groupId/discussion` | Implemented | Create own post; `{body}` (1–2000) → `201 {post}` | `400`, `401`, `403`, `404` |
| `PATCH /api/study-groups/:groupId/discussion/:postId` | Implemented | Edit own post; `{body}` → `{post}` | `400`, `401`, `403 AUTHOR_ONLY`, `404` |
| `DELETE /api/study-groups/:groupId/discussion/:postId` | Implemented | Author or group owner deletes a post and its comments → `{deleted:true}` | `400`, `401`, `403`, `404` |
| `GET /api/study-groups/:groupId/discussion/:postId/comments?before=&limit=` | Implemented | Read post comments, newest first → `{comments:[...],nextBefore}` | `400`, `401`, `403`, `404` |
| `POST /api/study-groups/:groupId/discussion/:postId/comments` | Implemented | Add own comment; `{body}` (1–1000) → `201 {comment}` | `400`, `401`, `403`, `404` |
| `PATCH /api/study-groups/:groupId/discussion/:postId/comments/:commentId` | Implemented | Edit own comment; `{body}` → `{comment}` | `400`, `401`, `403 AUTHOR_ONLY`, `404` |
| `DELETE /api/study-groups/:groupId/discussion/:postId/comments/:commentId` | Implemented | Author or group owner deletes a comment → `{deleted:true}` | `400`, `401`, `403`, `404` |
| `GET /api/study-groups/:groupId/challenge` | Implemented | Members read the challenge with derived progress → `{challenge:{id,title,metric,target,startsAt,endsAt,status,groupProgress,myProgress,joined,participants:[{...user,joinedAt,progress}]}}` | `401`, `403`, `404` |
| `POST /api/study-groups/:groupId/challenge` | Implemented | Owner creates the group's single challenge; `{title (3–80),metric:"xp"\|"lessons",target (1–100000),startsAt,endsAt}` (at most 31 days) → `201 {challenge}` | `400`, `401`, `403`, `404`, `409 CHALLENGE_EXISTS` |
| `PATCH /api/study-groups/:groupId/challenge` | Implemented | Owner edits challenge fields; `metric` is fixed once learners have joined → `{challenge}` | `400`, `401`, `403`, `404`, `409 CHALLENGE_STARTED` |
| `DELETE /api/study-groups/:groupId/challenge` | Implemented | Owner deletes the challenge → `{deleted:true}` | `401`, `403`, `404` |
| `POST /api/study-groups/:groupId/challenge/join` | Implemented | Member joins → `201 {participant}` | `401`, `403`, `404`, `409 ALREADY_JOINED`, `409 CHALLENGE_ENDED` |
| `DELETE /api/study-groups/:groupId/challenge/join` | Implemented | Leave a group challenge → `{left:true}` | `401`, `403`, `404` |

Challenge progress is derived from lesson XP or completed lessons inside the challenge window; it cannot be edited. Joining a challenge shares challenge progress with the group.

### Study rooms and shared activities

| Method / path | Status | Purpose; request → response | Errors |
| --- | --- | --- | --- |
| `POST /api/study-groups/:groupId/rooms` | Implemented | Group owner creates a room and becomes host and first participant; `{name?,focus?,startsAt?}` → `201 {room}` | `400`, `401`, `403 OWNER_ONLY`, `404` |
| `GET /api/study-rooms/:roomId` | Implemented | Group members read the room → `{room:{id,groupId,name,focus,startsAt,closedAt,createdAt,host,isHost,joined,participants}}` | `400`, `401`, `403`, `404` |
| `PATCH /api/study-rooms/:roomId` | Implemented | Host edits `name`, `focus`, `startsAt`, or closes the room with `closed:true` (cannot be reopened) → `{room}` | `400`, `401`, `403 HOST_ONLY`, `404` |
| `DELETE /api/study-rooms/:roomId` | Implemented | Host deletes the room with its messages and polls → `{deleted:true}` | `400`, `401`, `403`, `404` |
| `POST /api/study-rooms/:roomId/participants` | Implemented | Group member joins an open room → `201 {participant}` | `401`, `403`, `404`, `409 ALREADY_JOINED`, `409 ROOM_CLOSED` |
| `DELETE /api/study-rooms/:roomId/participants/me` | Implemented | Leave a study room → `{left:true}` | `401`, `403`, `404`, `409 HOST_CANNOT_LEAVE` |
| `GET /api/study-rooms/:roomId/messages?before=&limit=` | Implemented | Group members read messages, newest first → `{messages:[{id,body,author,replyTo:{id,author,excerpt}\|null,editedAt,createdAt,canEdit,canDelete}],nextBefore}` | `400`, `401`, `403`, `404` |
| `POST /api/study-rooms/:roomId/messages` | Implemented | Participants send or reply in an open room; `{body (1–1000),replyToId?}` → `201 {message}` | `400`, `401`, `403 NOT_PARTICIPANT`, `404`, `409 ROOM_CLOSED` |
| `PATCH /api/study-rooms/:roomId/messages/:messageId` | Implemented | Edit own message while the room is open → `{message}` | `400`, `401`, `403 AUTHOR_ONLY`, `404`, `409` |
| `DELETE /api/study-rooms/:roomId/messages/:messageId` | Implemented | Author or host deletes a message; replies keep their text → `{deleted:true}` | `400`, `401`, `403`, `404` |
| `GET /api/study-rooms/:roomId/polls` | Implemented | Read polls with counts and own vote → `{polls:[{id,question,closed,closedAt,createdAt,choices:[{id,label,voteCount}],totalVotes,myChoiceId}]}` | `400`, `401`, `403`, `404` |
| `POST /api/study-rooms/:roomId/polls` | Implemented | Host creates a poll in an open room; `{question (3–200),choices:[2–6 unique labels]}` → `201 {poll}` | `400`, `401`, `403 HOST_ONLY`, `404`, `409` |
| `PATCH /api/study-rooms/:roomId/polls/:pollId` | Implemented | Host edits `question`, replaces `choices` (only before any vote), or closes with `closed:true` → `{poll}` | `400`, `401`, `403`, `404`, `409 POLL_HAS_VOTES` |
| `DELETE /api/study-rooms/:roomId/polls/:pollId` | Implemented | Host deletes a poll → `{deleted:true}` | `400`, `401`, `403`, `404` |
| `POST /api/study-rooms/:roomId/polls/:pollId/votes` | Implemented | Group member votes; `{choiceId}` → `201 {voteCount,selectedChoice}` (`voteCount` is the poll total) | `400`, `401`, `403`, `404`, `409 ALREADY_VOTED`, `409 POLL_CLOSED` |
| `PATCH /api/study-rooms/:roomId/polls/:pollId/votes/me` | Implemented | Change own vote while open; `{choiceId}` → `{voteCount,selectedChoice}` | `400`, `401`, `403`, `404`, `409 POLL_CLOSED` |
| `DELETE /api/study-rooms/:roomId/polls/:pollId/votes/me` | Implemented | Withdraw own vote while the poll is open → `{deleted:true}` | `401`, `403`, `404`, `409 POLL_CLOSED` |
| `GET /api/peer-reviews?submissionId=` | Implemented | Read a curated sample for review; without `submissionId`, the first one the caller hasn't commented on → `{submission:{id,title,prompt,body,authorLabel,comments}, remaining}` | `400`, `401`, `404` |
| `POST /api/peer-reviews/:submissionId/comments` | Implemented | Submit own review comment; `{body}` (1–1000) → `201 {comment}` | `400`, `401`, `404` |
| `PATCH /api/peer-reviews/:submissionId/comments/:commentId` | Implemented | Edit own review comment → `{comment}` | `400`, `401`, `403 AUTHOR_ONLY`, `404` |
| `DELETE /api/peer-reviews/:submissionId/comments/:commentId` | Implemented | Delete own review comment → `{deleted:true}` | `400`, `401`, `403`, `404` |
| `GET /api/study-groups/:groupId/plan/tasks` | Implemented | Members read tasks by lane (`todo`, `doing`, `done`) and order → `{tasks:[{id,title,lane,order,createdBy,createdAt,updatedAt,canEdit,canDelete}]}` | `401`, `403`, `404` |
| `POST /api/study-groups/:groupId/plan/tasks` | Implemented | Add a task; `{title (1–120),lane?}` → `201 {task}` | `400`, `401`, `403`, `404` |
| `PATCH /api/study-groups/:groupId/plan/tasks/:taskId` | Implemented | Any member moves a task (`lane`, `order`); renaming needs its creator or the owner → `{task}` | `400`, `401`, `403 AUTHOR_ONLY`, `404` |
| `DELETE /api/study-groups/:groupId/plan/tasks/:taskId` | Implemented | Creator or owner removes a task; optional JSON body `{expectedVersion}` → `{deleted:true}` | `400`, `401`, `403`, `404`, `409 STALE_VERSION` |
| `GET /api/study-groups/:groupId/whiteboard/notes` | Implemented | Members read shared notes → `{notes:[{id,text,x,y,color,author,createdAt,updatedAt,canEdit,canDelete}]}` | `401`, `403`, `404` |
| `POST /api/study-groups/:groupId/whiteboard/notes` | Implemented | Add a note; `{text (1–280),x?,y? (0–4000),color?:"yellow"\|"green"\|"blue"\|"pink"}` → `201 {note}` | `400`, `401`, `403`, `404` |
| `PATCH /api/study-groups/:groupId/whiteboard/notes/:noteId` | Implemented | Edit/move own note (`text`, `x`, `y`, `color`) → `{note}` | `400`, `401`, `403 AUTHOR_ONLY`, `404` |
| `DELETE /api/study-groups/:groupId/whiteboard/notes/:noteId` | Implemented | Author or owner removes a note; optional JSON body `{expectedVersion}` → `{deleted:true}` | `400`, `401`, `403`, `404`, `409 STALE_VERSION` |

Group, room, challenge, and poll administration requires the relevant owner/host role. Members may change only their own records; `canEdit`/`canDelete`/`myRole`/`isHost` in responses tell mobile which controls to show. Private groups return `404` to non-members; public groups return `403 NOT_A_MEMBER` for member-only actions. There is no real-time delivery: mobile refreshes room messages and polls by request.

### Notifications

| Method / path | Status | Purpose; request → response | Errors |
| --- | --- | --- | --- |
| `GET /api/notifications?unread=&before=&limit=` | Implemented | Read notifications, newest first, and the unread count → `{notifications:[{id,type,title,body,data,read,createdAt}],unreadCount,nextBefore}` | `400`, `401` |
| `PATCH /api/notifications/read-all` | Implemented | Mark all notifications read → `{updatedCount}` | `401` |
| `PATCH /api/notifications/:notificationId` | Implemented | Mark one notification read/unread; `{read}` → `{notification}` | `400`, `401`, `404` |
| `DELETE /api/notifications/:notificationId` | Implemented | Delete one own notification → `{deleted:true}` | `400`, `401`, `404` |
| `DELETE /api/notifications` | Implemented | Clear own notification list → `{deletedCount}` | `401` |

A successful ownership transfer sends an in-app `group_ownership_transferred` notice to the new owner in the same transaction. Its data contains only `groupId`; opening the notice checks current group visibility. A rejected transfer creates no notice.

Notifications are system-created; clients can read, update read state, and delete them. Types: `group_ownership_transferred`, `friend_activity`, `promotional_news`, `friend_request_received`, `friend_request_accepted`, `reward_earned` (quest claim), `reward_redeemed`, and `study_reminder`. They respect separate `notifyFriendActivity`, `notifyPromotionalNews`, `notifyFriendRequests`, `notifyRewards`, and `notifyReminders` gates. A first lesson completion/achievement creates friend activity only for accepted friends who opted in and may see progress. Reads recheck current friendship/visibility, so old activity is hidden after privacy revocation. Curated campaign publication snapshots consenting recipients once; later opt-in does not replay a dispatched campaign. Study reminders need no scheduler: when the learner reads notifications after `reminderTime` on a reminder day (in their `timezone`) without a lesson completed that day, one reminder is created for that date. Cancelling a pending friend request removes the addressee's unread request notification.

`GET /api/notifications/delivery` (Bearer) returns `{configured,channel,enabled,deliveries}` for the caller only. Channel is `local_smtp_preview` or `off`; records contain only own id/periodStart/status/attemptedAt/acceptedAt/errorCode. Weekly summary is generated from the previous finished UTC week's LessonCompletion records for verified, opted-in users. A small in-process job checks on startup and every60s, with per-user/period DB dedupe. Status is `sending`, `accepted_by_smtp`, `failed`, `unknown` or `cancelled`; SMTP acceptance is not external delivery. A definite connection failure may retry after60s; interrupted/ambiguous submission becomes unknown and is not blindly resent. Transport and message contents are never logged. No email is sent without the opt-in and a configured local transport. Demo setup uses Mailpit; external SMTP relay is outside this contract.



## Help and support

| Method / path | Status | Purpose; request → response | Errors |
| --- | --- | --- | --- |
| `GET /api/help/articles?category=&query=` | Implemented | Read FAQ/help topics → `{articles:[...]}` | `400`, `500` |
| `GET /api/support/requests` | Implemented | Read the learner's own support requests. Optional `?view=summary` selects only id, message, status, createdAt and updatedAt → `{requests:[...]}` | `401` |
| `GET /api/support/requests/:requestId` | Implemented | Read one owned ticket with its device details and screenshot → `{request}` | `400`, `401`, `404` |
| `POST /api/support/requests` | Implemented | Create a request; `{message,screenshot?,deviceDetails}` → `{request}` | `400`, `401`, `413` |
| `PATCH /api/support/requests/:requestId` | Implemented | Edit an open request → `{request}` | `400`, `401`, `403`, `404`, `409` |
| `DELETE /api/support/requests/:requestId` | Implemented | Cancel/delete an open request → `{deleted:true}` | `401`, `403`, `404`, `409` |

Help articles remain curated/read-only. Support requests can be changed only while open; this local demo stores a request record and does not require an external ticketing service. The optional `screenshot` accepts either a short reference (up to 500 characters) or a PNG/JPEG base64 data URL containing at most 5 MB of decoded image data. Support-request JSON bodies have a 7 MB limit to allow one screenshot. An open request's screenshot can be replaced or cleared with `PATCH` (`null` clears it).

The support/export routes use the bearer-session identity from issue #3 (`res.locals.userId`) and return `401` without a valid session. The local export is generated as JSON when downloaded and includes the learner's current profile, settings, placement attempts, support requests, practice and reading data, answers, progress, planner entries, evidence, mission completions, and misconception view states, plus the community, League, wallet, and tutor records listed above. Credential hashes, bearer sessions, and one-time auth-token hashes are excluded.

## Flo AI Tutor

All tutor routes require a session (`401` without one). Chats, messages, and notes are owner-scoped: another learner's IDs return `404`.

| Method / path | Status | Purpose; request → response | Errors |
| --- | --- | --- | --- |
| `GET /api/tutor/status` | Implemented | Read provider configuration → `{available,provider}` (`provider`: `local`, `openai`, or `off`). `openai` is available when its URL/key/model configuration is valid; this is not a live upstream quota/reachability probe. | `401` |
| `GET /api/tutor/role-plays` | Implemented | Read curated branching role-play scenarios → `{scenarios:[{id,slug,title,description,level,turnCount}]}` | `401` |
| `GET /api/tutor/chats?before=&limit=` | Implemented | Read the learner's chats, newest first: saved chats and still-active temporary ones → `{chats:[...],nextBefore}` | `400`, `401` |
| `POST /api/tutor/chats` | Implemented | Start a chat or role-play; `{scenarioId?,title?}` → `201 {chat}`. A role-play stores Flo's opening line and returns `currentTurn`. Works while the tutor is unavailable. | `400`, `401`, `404` |
| `PATCH /api/tutor/chats/:chatId` | Implemented | Rename a chat or change its save choice; `{title?,saved?,expectedVersion?}` → `{chat}` | `400`, `401`, `404`, `409 HISTORY_SAVING_OFF` (`saved:true` while `saveTutorHistory` is off) |
| `GET /api/tutor/chats/:chatId?before=&limit=` | Implemented | Read the chat and a newest-first page of messages with saved-note links → `{chat,messages:[...],nextBefore}` | `400`, `401`, `404` |
| `POST /api/tutor/chats/:chatId/messages` | Implemented | Send a question, exercise/mistake context, an explanation request, or a role-play reply; `{message,context?,clientMutationId?,expectedVersion?}` → `201 {userMessage,tutorMessage,feedback,nextTurn,chat}` | `400`, `401`, `404`, `409 ROLE_PLAY_COMPLETED`, `409 TURN_CHANGED`, `503 TUTOR_UNAVAILABLE` |
| `PATCH /api/tutor/chats/:chatId/messages/:messageId` | Implemented | Edit your own message and regenerate Flo's linked reply in place; `{message,expectedVersion?}` → `{userMessage,tutorMessage,feedback,nextTurn,chat}` | `400`, `401`, `403 LEARNER_MESSAGES_ONLY`, `404`, `409 NOT_LATEST_TURN`, `409 TURN_CHANGED`, `503` |
| `DELETE /api/tutor/chats/:chatId/messages/:messageId` | Implemented | Delete your own message and its linked reply; optional `{expectedVersion}` → `{deleted:true}` | `400`, `401`, `403 LEARNER_MESSAGES_ONLY`, `404`, `409 NOT_LATEST_TURN` |
| `GET /api/tutor/chats/:chatId/hints?step=` | Implemented | Hint ladder (steps 1–3) for the current role-play turn → `{step,text,lastStep}` | `400`, `401`, `404`, `409 NOT_ROLE_PLAY`, `409 ROLE_PLAY_COMPLETED` |
| `DELETE /api/tutor/chats/:chatId` | Implemented | Delete one chat after confirmation in the app → `{deleted:true}` | `400`, `401`, `404` |
| `DELETE /api/tutor/chats` | Implemented | Clear all history; `{confirm:true}` → `{deletedCount}` | `400 CONFIRMATION_REQUIRED`, `401` |
| `GET /api/tutor/notes?before=&limit=` | Implemented | Read saved tutor notes, newest first → `{notes:[...],nextBefore}` | `400`, `401` |
| `POST /api/tutor/notes` | Implemented | Save a phrase/pattern; `{chatId?,messageId?,sourceMessageVersion?,phrase,pattern,personalExample?}` → `201 {note}`. `messageId` requires `chatId` and must be in that chat. | `400`, `401`, `404` |
| `GET /api/tutor/notes/:noteId` | Implemented | Read one saved note → `{note}` | `400`, `401`, `404` |
| `GET /api/tutor/notes/:noteId/source` | Implemented | Resolve the current original reply for an owned note → `{source:{id,content,version},sourceChanged}`. The saved note retains its original text. | `400`, `401`, `404` for missing, detached or unowned sources |
| `PATCH /api/tutor/notes/:noteId` | Implemented | Edit `phrase`, `pattern`, or `personalExample` → `{note}` | `400`, `401`, `404` |
| `DELETE /api/tutor/notes/:noteId` | Implemented | Delete one saved note → `{deleted:true}` | `400`, `401`, `404` |

### Shapes

- **chat:** `{id,version,kind,title,saved,expiresAt,status,scenario:{id,slug,title,level}|null,currentTurn:{key,tutorLine,choices:[{key,label}]}|null,messageCount,lastActivityAt,createdAt,updatedAt}`. `kind` is `chat` or `role_play`; `status` is `active` or `completed`. `expiresAt` is set only for unsaved chats.
- **message:** `{id,version,role,body,context,feedback,provenance,turnKey,replyToId,noteIds,editedAt,createdAt}`. `role` is `learner` or `tutor`. A tutor reply's `replyToId` is its learner message. GET chat pages additionally return canEdit/canDelete computed against the actual latest learner turn, including older pages.
- **feedback:** `{verdict,correction,explanation}`, where `verdict` is `correct`, `almost`, or `try_again`, and `correction` is the curated correction or `null`. New feedback adds `source:curated_roleplay|submitted_answer`, `criterion`, `rubricVersion`, and reference metadata. Legacy feedback may omit these; no numeric score is inferred.
- **note:** `{id,phrase,pattern,personalExample,chatId,messageId,sourceMessageVersion,sourceChanged,createdAt,updatedAt}`. `sourceChanged` is null when unlinked/legacy provenance is unknown.
- **Limits:** `message` 1–1000 characters, `title` 1–60, `phrase` 1–120, `pattern` 1–200, `personalExample` ≤300 or `null`. Tutor lists accept `?cursor=<opaque>&limit=` (default20,max50), order by createdAt then id, and return nextCursor. Legacy before/nextBefore remain supported.

### Tutor release contract (#82)

- `version` on chat/message starts at1. Message mutations compare the conversation version in a short commit transaction; optional expectedVersion lets clients reject a stale view before inference. Concurrent writes to the same revision return409 TURN_CHANGED, including role-play replies that do not advance. Provider calls hold no DB lock. Delete/clear/expiry during inference cannot resurrect history.
- Send accepts optional UUID clientMutationId, scoped to an owned chat. Same key and same normalized message/context returns the current linked pair with replayed:true without another provider call. Reuse with another input returns409 IDEMPOTENCY_CONFLICT. If the pair was edited/deleted,409 TUTOR_INTENT_CHANGED prevents replaying/recreating old content. Retry tombstones contain only hash/IDs and cascade with the chat; they are excluded from exports. New clients persist only fingerprint/key in SecureStore before submission. Exactly-once upstream model execution is not guaranteed for simultaneous requests; exactly one pair commits.
- Consent is read for each inference, checked immediately before outbound and under the settings row lock before commit. A changed setting returns409 TUTOR_CONSENT_CHANGED and stores no pair. Already transmitted input cannot be recalled. Settings changes do not silently delete saved chats or notes; provider retention is outside Fluora's storage preference.
- Reply provenance is `{source,contextKind,rubricVersion}`; source distinguishes llm, local_rules, curated_exercise_hint, curated opening lines and seed_example fixtures. Role-play grade/branch uses roleplay-v1 exact-choice/keyword/no-match criteria; submitted-answer feedback uses the immutable answer result. The model cannot assign XP, numeric grades or branch transitions. Old unknown provenance remains null.
- Editing keeps the linked reply ID and increments both message versions. Notes capture the source version on creation; optional sourceMessageVersion rejects a stale save with409 TUTOR_SOURCE_CHANGED. A later regenerate marks the note sourceChanged without rewriting its phrase/pattern. Delete/clear/temporary expiry keeps notes with null source links. A note is an explicit save independently of chat retention.
- Hints add turnKey/chatVersion/source/rubricVersion; discard a hint if its returned chat version no longer matches the displayed turn.
- Privacy/validation/ownership errors retain `{error:{code,message}}`. Upstream failures remain503 TUTOR_UNAVAILABLE with no partial pair. Storage failure rolls back pair/revision and returns503 TUTOR_STORAGE_UNAVAILABLE; private Prisma query payloads are not logged. Ordinary programmer failures remain500 with sanitized diagnostics. Provider configuration status is not a live reachability probe. No implicit preview fallback or audio transcription is added.

### Message context

`context` is optional: `{kind, exerciseId?, answerId?, messageId?}`. Only IDs are stored; unknown fields return `400`.

| `kind` | Needs | Allowed in | Flo replies with |
| --- | --- | --- | --- |
| `question` (default), `grammar` | — | chat | A short explanation and example |
| `exercise` | `exerciseId` of a published exercise | chat | Guidance and the first hint, never the answer |
| `mistake` | `answerId` of your own submitted answer | chat | Your answer, the expected answer, and the explanation, with `feedback` |
| `explain` | `messageId` of a Flo reply with feedback in the same chat | chat, role-play | A longer explanation of that feedback |

In a role-play, a message without `context` is a reply to the current turn. Flo grades it against the turn's suggested replies: `correct` or `almost` moves to the chosen branch (`nextTurn`), `try_again` stays on the turn. The last turn sets `status:"completed"` and `nextTurn:null`. Parallel replies to the same turn are serialized: one is graded, the other gets `409 TURN_CHANGED`.

### Flo Tutor behavior

- **Provider:** `TUTOR_PROVIDER` selects the tutor. `local` (default) is an offline, rule-based demo tutor; `openai` calls an OpenAI-compatible chat API using backend-only `LLM_BASE_URL`, `LLM_API_KEY`, and `LLM_MODEL` (including a locally configured 9Router gateway). `off`, an unknown value, or incomplete LLM configuration makes Flo unavailable. The request/response contract remains the same.
- **LLM boundaries:** free chat, authorized mistake context, and explanations use the model. Unsubmitted exercise help returns the curated first hint without an upstream call. Role-play verdicts, corrections, choice keys, and next-turn lines remain curated/deterministic; the LLM adds short feedback before the next line. A provider cannot award XP or change stored learning scores.
- **Timeouts and errors:** the LLM call has a 60-second timeout and a 64 KiB response limit. Empty, malformed, truncated, and oversized completions are rejected. Mobile permits 75 seconds for tutor send/edit requests; other API calls keep their existing timeout. Upstream credential, quota, transport, and response errors become `503 TUTOR_UNAVAILABLE`; there is no automatic substitution with sample answers.
- **Unavailable tutor:** sending or editing a message returns `503 TUTOR_UNAVAILABLE` and stores nothing, so mobile can keep the draft. Status, scenarios, chat history, creating chats, notes, lessons, and exercise hints keep working.
- **Saved history:** a new chat's `saved` follows `saveTutorHistory`. Unsaved chats are temporary and are deleted, with their messages, 60 minutes after their last activity (checked on the learner's next tutor request; there is no scheduler). Turning the setting off does not delete existing saved chats; clear history for that. `PATCH {saved:false}` makes a chat temporary from that moment.
- **Linked replies:** each learner message has at most one Flo reply. Editing the learner message regenerates that reply in place (same ID); deleting it deletes the reply. Flo's messages can't be edited or deleted directly. In a role-play only your latest message can be edited or deleted; deleting a role-play reply rewinds the chat to that turn.
- **Clear history:** `DELETE /api/tutor/chats {confirm:true}` deletes every chat and message of the learner, saved or temporary. Saved notes are kept; their `chatId`/`messageId` become `null`, as when one chat is deleted.
- **Privacy:** the Tutor accepts text only; it does not transcribe or grade recordings. The LLM receives the current message and explicitly selected authorized context. `useChatsForPersonalization:false` (default) excludes earlier messages; true includes at most10 previous messages from only that same owned chat. No cross-chat memory is added. Unsubmitted exercise context is handled locally. `includePersonalDetails:false` (default) adds no profile/settings; true permits only displayName, validated CEFR startingLevel and courseLanguage. Email, bio, credentials, sessions and raw settings are never added. Both opt-ins are independent of saveTutorHistory. Text the learner types may itself contain personal information. `saveTutorHistory:false` controls Fluora storage, not the upstream provider's retention. Fluora does not log prompts, replies, or credentials; gateway/provider logging is configured separately in that service.
- Tutor activity does not earn XP, gems, or quest progress.

## CRUD coverage and deliberate boundaries

| Data | Planned learner operations |
| --- | --- |
| Account/profile/settings/exports | Create/read account; update profile/settings; delete account with confirmation; reset settings; revoke sessions; create/read/download/cancel export jobs. |
| Course/unit/lesson/exercise definitions | Read only. No learner/admin create/update/delete endpoints. |
| Enrollments/evidence/planner | Enrollment, evidence, and planner entries support create/read/update/delete under the learner's ownership. |
| Placement/answers/progress/missions | Placement attempts and answers are create/read. Submitted answers and completion events are immutable; progress, mission passport, XP, streaks, and analytics are derived. Misconception cards can be dismissed/restored, not edited as source answers. |
| Practice data | Learner decks/cards, bookmarks, reading progress, and custom review items support create/read/update/delete. Import creates cards after preview. Offline media/queue is device-local CRUD. |
| Friends | Requests support create/read/update (accept/decline)/delete (cancel); friendships support read/delete. |
| Groups/discussion/challenges | Group owners support group/challenge create/read/update/delete; membership supports join/read/leave; posts/comments support create/read/update/delete by their authors or authorized group owners. |
| Study rooms | Hosts manage room/poll create/read/update/delete; members join/leave, manage their own messages, votes, review comments, plan tasks, and whiteboard notes. |
| Rewards/achievements | Definitions and earned summaries are read-only; claims/redemptions are actions. Wallet transactions remain append-only; only unfulfilled redemptions may be canceled. |
| Notifications | System-created; learners read, mark read/unread, delete one, or clear their own list. |
| Support | Learner requests support create/read/update/delete while the request is open. |
| Tutor chats/messages/notes | Create/read/update/delete owned chats/messages/notes; clear all history after confirmation. |
| Offline downloads and unsent drafts | Device-local create/read/update/remove behavior; no backend CRUD. |

Learner routes remain **Planned** or **Partial** until source code implements their documented behavior. Validate ownership and group roles on every mutation; confirm destructive account/group/history actions. Do not expose mutation endpoints for curated definitions or derived/append-only records. See [DATABASE.md](DATABASE.md) for conceptual data relationships and [TESTING.md](TESTING.md) for CRUD verification.
