# Navigation Routes

The mobile app uses Expo Router. The routes below are implemented logical destinations; physical-device acceptance is tracked in [STATUS.md](STATUS.md). The broader product map remains a plan where source has no corresponding screen.

## Implemented starter routes

```text
/
└── redirects to /(tabs)/learn

/(tabs)/
├── learn
├── practice
├── tutor
├── league
└── profile

courses
course/[courseId]
course/[courseId]/units
unit/[unitId]
lesson/[lessonId]
lessons/search
learning-paths
learning-paths/[pathId]
planner
missions/passport
learning/insights

/(auth)/
├── welcome
├── login
├── register
├── terms
├── privacy
├── account-preferences
├── account-created
├── onboarding
├── verify-email
├── forgot-password
└── reset-password

settings/[section]
practice/[section]
practice/decks/[deckId]
practice/tools/[toolId]
stories/[storyId]
```

Learn, course, unit, interactive lesson player (with 7 exercise modes, hint ladder, answer history, completion modal, expo-audio speaking, and audio-only mode), weekly study planner, mission passport, learning insights hub (skill baseline, misconceptions, evidence, weekly analytics), lesson search, and path comparison screens call the existing learning API. Auth and onboarding use the identity APIs. Profile and settings call the account, progress, support, and export APIs. Practice connects vocabulary, review, study tools, reading/bookmarks and device downloads; see [PRACTICE_HANDOFF.md](PRACTICE_HANDOFF.md). League/community and Tutor have local UI implementations; see [TIEN_HANDOFF.md](TIEN_HANDOFF.md). Android acceptance remains across these flows.

`practice/[section]` supports `vocabulary`, `import`, `review`, `bookmarks`, `dictionary`, `tools`, `stories`, and `downloads`. Tool IDs select one shared screen; its exercise modes, flashcards, import preview, editing, reader comprehension tree, and dialogue bubbles are states/components/modals. They do not add routes. The player and reader accept `?offline=1` when opened from a downloaded package.

The catalog is `/courses`, comparison is `/learning-paths`, and the career syllabus is `/learning-paths/[pathId]`. Page 10 screens 16–20 and DRAFT screens 151–153 use the matching Page 09 routes. Language previews open a dismissible overlay within the catalog.

## Planned logical model

The following is the product navigation model. Some destinations below are grouped differently in the implemented routes above; it is not a list of missing files to create:

```text
/
├── (auth)/
│   ├── splash
│   ├── welcome
│   ├── login
│   ├── register
│   ├── verify-email
│   ├── forgot-password
│   └── reset-password
│
├── (onboarding)/
│   ├── course-language
│   ├── motivation
│   ├── starting-level
│   ├── placement
│   ├── placement-result
│   ├── daily-goal
│   └── study-reminder
│
├── (tabs)/
│   ├── learn
│   ├── practice
│   ├── tutor
│   ├── league
│   └── profile
│
├── course/[courseId]
├── unit/[unitId]
├── lesson/[lessonId]
├── planner
├── missions/passport
├── learning/insights
├── practice/[section]
├── practice/tools/[toolId]
├── practice/decks/[deckId]
├── stories/[storyId]
├── community/friends/[userId]
├── community/groups/[groupId]
├── community/groups/[groupId]/room
├── notifications
├── rewards
├── settings/[section]
└── tutor/chats/[chatId]
```

## Route coverage by product flow

| Logical route area | Figma destinations covered |
| --- | --- |
| Auth and onboarding | Welcome/splash, register, sign-in, email verification, password recovery, app/course language, motivation, level/placement, daily goal, reminder, and validation/result states |
| Home and learn | Learning Home, course catalog/detail, unit catalog/detail, course/learning-path comparison, syllabus, lesson search, weekly planner, skill baseline, analytics, can-do evidence, mission passport, and misconception map |
| Lesson | Lesson session and sentence tiles, transcript gaps, listening/waveform/audio-only, local recording and speaking scorecard; these remain exercise modes/states within a lesson |
| Practice | Practice hub, vocabulary set/deck CRUD/import, review/error notebook, article/story reader, comprehension tree, dialogue comic, grammar and study tools, calendar, bookmarks, and offline downloads |
| Tutor tab | Flo home, branching role-play, feedback, saved notes, chat history/privacy, prompt composition, and hints |
| League tab | Leaderboard, quests, achievements, friends/requests, group CRUD/discussion/challenges, study-room CRUD, polls, peer review, group plan, whiteboard, rewards, and notifications |
| Profile and settings | Profile/edit/delete account, analytics, account security, notification/accessibility/privacy settings, large-type preview, focus mode, low-bandwidth and wellbeing controls, help/support CRUD, and data exports |
| Rewards | Reward shop and redemption confirmation, reached within the League/Profile flow |

This table groups the selected screen inventory in [FIGMA.md](FIGMA.md); it does not create a route for every numbered frame. An independently navigable tool can use a shared tool route/screen where that fits the implementation.

## Route, screen, component, state, modal, and overlay

- **Route:** A navigable location.
- **Screen:** The main view for a route.
- **Component:** Reusable UI or behavior embedded in screens.
- **UI state:** A condition within a screen or component.
- **Modal:** A temporary focused view over the current screen.
- **Overlay:** Supporting UI over content, such as a tooltip or dialog.

Examples:

| Figma item | Likely representation |
| --- | --- |
| Learning Home, Course Detail, Unit Detail | Route / Screen |
| Lesson and study tool | Route / Screen or shared tool screen, based on navigation flow |
| Friend profile, group, tutor conversation | Route / Screen |
| Correct/incorrect answer, selected answer, loading, validation error, connection error | UI state |
| Lesson completed, quest reward, password reset success | UI state or modal |
| Sign-out / clear-history confirmation | Modal |
| Tooltip and small contextual hint | Overlay |
| Waveform, transcript gap, recording studio, speaking scorecard, sentence tiles | Components/states inside lesson or practice screens |
| Article reader, comprehension tree, dialogue comic | Content modes within the story reader route |
| Daily time budget, learning promise, focus mode, large-type preview | Onboarding/settings fields or preview states |
| Mission passport, misconception map, tutor branching/feedback | Learning insights or tutor conversation screens/states |

## Data operations are separate from navigation

Editing a profile, managing a group post, importing a vocabulary list, sending a friend request, voting in a poll, redeeming a reward, or clearing tutor history is an action within a flow; it does not require a new route for each operation. The product-approved CRUD baseline is in [API.md](API.md), and [FIGMA.md](FIGMA.md) distinguishes the 17 promoted Page 10 concepts from other drafts.


## Local League/community implementation

- `/community/friends` and `/community/users/[userId]`
- `/community/groups` and `/community/groups/[groupId]`
- `/community/groups/[groupId]/discussion` and `/community/groups/[groupId]/comments/[postId]`
- `/community/groups/[groupId]/plan` (task lanes and whiteboard together)
- `/community/rooms/[roomId]` (room details, messages and polls together)
- `/community/rewards`, `/community/notifications`, `/community/peer-review`

Tutor chat/history/notes are states within the Tutor tab; role-play turns, feedback and hints stay within the conversation. API mode and interface-preview mode are selected explicitly and never substitute for each other automatically.
