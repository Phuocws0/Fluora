# Android / Figma visual alignment

Status: in progress. No APK build is part of this work.

Reference: the live E-learning platform Figma file, Page 09 as the main screen baseline,
plus the 17 promoted Page 10 concepts and every selected supporting state/variant.
The inventory has 117 primary cases, 209 supporting references and 7 variants (333 cases).
Existing passes belong to earlier candidates; none is automatically a pass for this run.

## Acceptance

Each case needs its own source reference review and rendered Android evidence for layout,
palette, typography, original icons/illustrations, radii and spacing. Dynamic learner data,
learning content and translated copy may differ. Existing functional controls, accessibility
and the approved domain behavior remain operative. Native system chrome is outside the
Figma app-content comparison. A route mapping or successful build is not visual acceptance.

Capture at 390 × 844 dp, then check 360 dp with large text. Record reference node, source SHA,
screen/state setup, screenshots, comparison and remaining discrepancies before marking pass.

## Current findings

- P09-01: replaced substitute icons with six original 20/30 dp assets. At calibrated 390 dp,
  compared the clean native capture to the reference and checked all four choices: exactly
  one mint card and three neutral cards. Card/CTA coordinates align; 360 dp/large text pending.
- Native `SvgUri` fetching packaged `file://` assets produced blank icons and a LogBox error.
  `OriginalSvg` reads the original unmodified XML through Expo FileSystem, then renders it at
  its original dimensions. Audio/tool call sites reuse the fix but await their own captures.
- Shared `feature-ui` primary actions now reuse GardenButton (Nunito Bold 16/24, hard shadow).
  Individual consumer acceptance remains pending.
- P09-02: replaced a 2-column grid with the reference staircase. A1–C2 are retained under
  the approved CEFR contract, with horizontal access to C1/C2; C2 selection was exercised.
  This is an explicit content/domain adaptation from the reference's A0–B1. Long labels and
  the narrow/large-text presentation still need review.
- P09-03: restored original 200/164 dp ring assets, 32/40 value text, 34 dp choices and the
  32×50 dp week tracks. Captured 5/10/20-minute choices; 15 minutes and narrow/large text pending.
- P09-04: restored the 170 dp mint time card, weekday row and settings hint. Tapping the card
  expands the existing functional editing controls. Exercised preset 08:30, on/off and Monday
  exclusion. Custom-time validation, persistence and narrow/large text remain pending.
- API/database fixtures are disposable local data, separate from the cloud group's database.

## Learning and account continuation

- Authentication fields, headers and sticky actions now follow the reference typography and
  geometry. Register keeps consent/legal links and the real password policy; login keeps the
  approved email-only contract (the pale-blue alternative opens account creation). Verify and
  recovery keep secure local-token behavior rather than pretending a six-digit/email service.
  Native empty/invalid input and recovery success states were exercised; other states remain
  itemized in the inventory.
- P09-09 uses the original browse icon and sprout. Header/hero/path spacing and footer positions
  were compared at 390 dp. Existing extra learning links are available under More learning tools.
  User metrics and lesson counts remain actual data, including XP instead of invented hearts.
- P09-10 uses four original landmarks and the original open-card glyph. The initial language
  cards align at y188/304/420/536. Additional published courses remain below them. All three
  unavailable-language dialogs were compared and dismissed through button/outside/Android Back.
- P09-11 restores the reference hero, two objective-summary cards and roadmap. Full descriptions,
  remaining objectives, learning paths and course selection remain under Course details.
  The bar uses real completion IDs. P09-12 uses the original path and node SVGs, with the number
  of actual API units rather than fabricated nodes; four-node/long-list fixtures remain pending.
- P09-13 follows the featured card/two-column structure. With no vocabulary field in the unit
  API, the mint-chip region shows real unit skills; no sample learning words were invented.
- Shared Page spacing and footer safe-area changes affect other consumers. Every consumer still
  needs its own final Android replay; passing a component does not mark those screens passed.

The 390 dp captures were taken from a 780×1736 px Android 36 emulator at 320 dpi. Cropping
the 48 px system gesture area yields the 780×1688 px app comparison, normalized to 390×844.
Expo Go overlays are dismissed before evidence captures. Metro reloads can briefly show the
previous route; only images whose visible screen/state was inspected are included as evidence.

## Lesson continuation (still in progress)

- Restored the original 170 dp intro sprout, 16 dp content gaps and sticky primary/footer.
  Choice, tiles, listening and matching controls now follow the reference grids, typography
  and colors. Matching and responsive acceptance remain pending.
- Correct/incorrect answers use the reference full feedback state. Android exercised an
  incorrect choice, Retry, correct choice, Continue, tile selection/removal/clear and answer
  submission. Tiles keep the actual shuffled bank rather than showing the correct sentence
  as an introductory cue. Captures predate later recorder changes; final replay is pending.
- The lesson footer now matches the five-tab reference. This supersedes the old visual
  omission in D66-07 while retaining its exit guard: Cancel preserved a selected answer;
  confirmed Exit navigated to Practice. No tab bypasses lesson completion.
- Listening uses original headphone/chevron SVGs and the reference mint player/transcript
  dialog. Native device-voice play/pause and transcript open/return were exercised. Asset-URL
  playback/error/retry, captions, low bandwidth and narrow/large-text states remain pending.
- Gap exercises restore the 176 dp blue sentence card. The API supplies free text, with no
  authored word bank, so the existing input remains. This is an unresolved control-layout
  difference, not a visual pass. Dictation still hides its answer transcript.
- Speaking ready state uses the 180 dp mint card and sticky record action. Native recording,
  stopping, playback/pause and self-rating were exercised. Ratings remain explicitly manual;
  the Page 10 automatic clarity/rhythm metrics are not fabricated. Scorecard layout still
  needs work. Native permission-dialog interruption exposed a lifecycle issue: its temporary
  activity pause discarded the permission result. A focused fix and three regressions cover
  resume/grant, denial/retry and preventing capture while backgrounded. Seven recorder tests
  pass; native replay now confirms a visible denial/Retry state and recording immediately
  after granting permission.
- Latest mobile typecheck and 44 lesson/localization/acceptance tests pass. Seven recorder
  tests also pass. No APK was built and no cloud tester data was changed.

Detailed per-case progress lives in `android-figma-parity.json`. Raw references and native
captures stay in the ignored `docs/qa/android-figma-parity/` evidence directory.

## Handoff checkpoint

The user requested continuation in Claude CLI. See `CLAUDE_ANDROID_FIGMA_HANDOFF.md` for the live runtime, outstanding test failure and next native checks. Latest Practice/Review/Flashcards changes pass mobile typecheck; targeted Practice tests are 12/13 because the navigation VM harness needs updated imports and an interaction to expand Review options. This supersedes earlier targeted-pass statements for the whole current working tree. No full visual acceptance is claimed.
