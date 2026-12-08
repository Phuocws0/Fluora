# Community acceptance follow-up for issue #75

Based on main `3335878`. The executable checks and outstanding device cases below apply to this issue. The candidate has no Android screenshot sign-off.

## Executed checks

| Surface | Result and limits |
|---|---|
| Mobile/backend TypeScript, backend build and Android bundle export | Passed. The bundle was compiled with Expo. |
| Unit and React rendering | 94 checks passed. Targeted navigation tests also cover quest and friend-request links after removal. New regressions cover a lost last-balance response, stale retry, insufficient funds, disabled/retry shop tiles, deleted target, keyed friend achievements, private profile and peer-review controls. Screen tests render the actual TSX using substitute native controls. |
| HTTP, PostgreSQL 19.0, Mailpit, backend restart | 212 HTTP checks on a disposable database, plus migration, database and SMTP assertions. The suite ran the checked-in seed twice using Node 24 and the tsx loader. Backend restart and inbox retention were exercised. Docker container restart was outside this run. |
| Two authenticated clients | Checked post/comment visibility and moderation, review authorship, poll totals by choice against stored votes, participant contributions against lesson completions, stale task/note revision, membership loss, and one debit/refund per purchase. The two HTTP clients exercised the mobile refresh loop. |
| Friend preferences | With activity on and requests off, receiving a request still adds it to the incoming list but suppresses its notice. With requests on and activity off, a new request produces its notice. Marking a received notice as read removes it from the unread filter and retains it in All. Cancelling removes the original request target in both preference cases. |
| Device/Figma | No connected Android device, emulator or KVM. All 44 Figma nodes are now mapped to checked-in 390×844 exports. The existing #66 Android capture is historical. They do not cover this candidate, the second viewport or the other rows. |

## Native case inventory

The 44 design exports contain 25 unique pixel images and 19 exact duplicate references. Both app viewport columns are pending for every row. Use the English reference and the listed seeded learner. Match membership, rank, balance, selected tab and history before comparing copy or geometry. If a reference is unavailable at 360dp, record the resize policy used by the designer; capture the actual 360dp app and flag the comparison for review. Never stretch the 390dp image to claim 360dp parity.

| Frame | Figma node | Fixture | Figma export | 390×844 | 360dp / large text |
|---|---|---|---|---|---|
| Leaderboard | [294:6645](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-6645) | Linh | [Design PNG](issue-75-figma/294-6645.png) | Pending | Pending |
| League overview | [294:6700](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-6700) | Linh | [Design PNG](issue-75-figma/294-6700.png) | Pending | Pending |
| Daily quests | [294:6750](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-6750) | Minh | [Design PNG](issue-75-figma/294-6750.png) | Pending | Pending |
| Achievement collection | [294:6800](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-6800) | An | [Design PNG](issue-75-figma/294-6800.png) | Pending | Pending |
| Friends | [294:6851](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-6851) | Linh | [Design PNG](issue-75-figma/294-6851.png) | Pending | Pending |
| Find friends | [294:6899](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-6899) | Linh | [Design PNG](issue-75-figma/294-6899.png) | Pending | Pending |
| Friend profile | [294:6950](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-6950) | Linh | [Design PNG](issue-75-figma/294-6950.png) | Pending | Pending |
| Study groups | [294:7023](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-7023) | Minh | [Design PNG](issue-75-figma/294-7023.png) | Pending | Pending |
| Study group overview | [294:7071](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-7071) | Minh | [Design PNG](issue-75-figma/294-7071.png) | Pending | Pending |
| Group discussion | [294:7121](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-7121) | Minh | [Design PNG](issue-75-figma/294-7121.png) | Pending | Pending |
| Group challenge | [294:7172](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-7172) | Minh | [Design PNG](issue-75-figma/294-7172.png) | Pending | Pending |
| Notifications | [294:7222](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-7222) | Linh | [Design PNG](issue-75-figma/294-7222.png) | Pending | Pending |
| Reward shop | [294:7729](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-7729) | An | [Design PNG](issue-75-figma/294-7729.png) | Pending | Pending |
| Redeem reward | [294:7777](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-7777) | An | [Design PNG](issue-75-figma/294-7777.png) | Pending | Pending |
| Study room | [294:9353](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-9353) | Minh | [Design PNG](issue-75-figma/294-9353.png) | Pending | Pending |
| Live poll | [294:9402](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-9402) | Linh | [Design PNG](issue-75-figma/294-9402.png) | Pending | Pending |
| Peer review | [294:9453](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-9453) | Linh | [Design PNG](issue-75-figma/294-9453.png) | Pending | Pending |
| Group plan | [294:9493](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-9493) | Minh | [Design PNG](issue-75-figma/294-9493.png) | Pending | Pending |
| Shared whiteboard | [294:9540](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-9540) | Minh | [Design PNG](issue-75-figma/294-9540.png) | Pending | Pending |
| State / Quest reward | [294:10858](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-10858) | Minh | [Design PNG](issue-75-figma/294-10858.png) | Pending | Pending |
| State / Achievement detail | [294:10920](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-10920) | Linh | [Design PNG](issue-75-figma/294-10920.png) | Pending | Pending |
| State / Friend request sent | [294:10975](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-10975) | Minh | [Design PNG](issue-75-figma/294-10975.png) | Pending | Pending |
| Demo / 46 · Leaderboard | [262:3273](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=262-3273) | Linh | [Same pixels as 294:6645](issue-75-figma/294-6645.png) | Pending | Pending |
| Demo / 47 · League overview | [262:3322](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=262-3322) | Linh | [Same pixels as 294:6700](issue-75-figma/294-6700.png) | Pending | Pending |
| Demo / 48 · Daily quests | [262:3354](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=262-3354) | Minh | [Same pixels as 294:6750](issue-75-figma/294-6750.png) | Pending | Pending |
| Demo / 49 · Quest reward | [262:3386](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=262-3386) | Minh | [Design PNG](issue-75-figma/262-3386.png) | Pending | Pending |
| Demo / 50 · Achievement collection | [262:3416](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=262-3416) | An | [Same pixels as 294:6800](issue-75-figma/294-6800.png) | Pending | Pending |
| Demo / 51 · Achievement detail | [262:3461](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=262-3461) | Linh | [Design PNG](issue-75-figma/262-3461.png) | Pending | Pending |
| Demo / 52 · Friends | [262:3492](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=262-3492) | Linh | [Same pixels as 294:6851](issue-75-figma/294-6851.png) | Pending | Pending |
| Demo / 53 · Find friends | [262:3522](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=262-3522) | Linh | [Same pixels as 294:6899](issue-75-figma/294-6899.png) | Pending | Pending |
| Demo / 54 · Friend profile | [262:3553](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=262-3553) | Linh | [Same pixels as 294:6950](issue-75-figma/294-6950.png) | Pending | Pending |
| Demo / 55 · Friend request sent | [262:3594](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=262-3594) | Minh | [Design PNG](issue-75-figma/262-3594.png) | Pending | Pending |
| Demo / 56 · Study groups | [262:3624](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=262-3624) | Minh | [Same pixels as 294:7023](issue-75-figma/294-7023.png) | Pending | Pending |
| Demo / 57 · Study group overview | [262:3654](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=262-3654) | Minh | [Same pixels as 294:7071](issue-75-figma/294-7071.png) | Pending | Pending |
| Demo / 58 · Group discussion | [262:3686](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=262-3686) | Minh | [Same pixels as 294:7121](issue-75-figma/294-7121.png) | Pending | Pending |
| Demo / 59 · Group challenge | [262:3717](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=262-3717) | Minh | [Same pixels as 294:7172](issue-75-figma/294-7172.png) | Pending | Pending |
| Demo / 60 · Notifications | [262:3749](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=262-3749) | Linh | [Same pixels as 294:7222](issue-75-figma/294-7222.png) | Pending | Pending |
| Demo / 74 · Reward shop | [262:4217](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=262-4217) | An | [Same pixels as 294:7729](issue-75-figma/294-7729.png) | Pending | Pending |
| Demo / 75 · Redeem reward | [262:4247](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=262-4247) | An | [Same pixels as 294:7777](issue-75-figma/294-7777.png) | Pending | Pending |
| DRAFT / 136 · Study room | [264:3583](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=264-3583) | Minh | [Same pixels as 294:9353](issue-75-figma/294-9353.png) | Pending | Pending |
| DRAFT / 137 · Live poll | [264:3620](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=264-3620) | Linh | [Same pixels as 294:9402](issue-75-figma/294-9402.png) | Pending | Pending |
| DRAFT / 138 · Peer review | [264:3659](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=264-3659) | Linh | [Same pixels as 294:9453](issue-75-figma/294-9453.png) | Pending | Pending |
| DRAFT / 139 · Group plan | [264:3687](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=264-3687) | Minh | [Same pixels as 294:9493](issue-75-figma/294-9493.png) | Pending | Pending |
| DRAFT / 140 · Shared whiteboard | [264:3722](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=264-3722) | Minh | [Same pixels as 294:9540](issue-75-figma/294-9540.png) | Pending | Pending |

A primary screen and its alias can share an app capture only when fixture, language, layout, state and actions are identical. Record the matching node and a separate decision for every alias. Reference visuals in the earlier [League overview design](assets/issue-66/figma-league-overview.png) and [BlueStacks capture](assets/issue-66-bluestacks/bluestacks-api28-league-overview-390x844.png).

## Device procedure

Use the same APK SHA, API environment and seed on both clients. Record device/API, language, font scale, dp, density, app commit, source Figma node/version, and timestamp. Client A is Minh for group owner/host flows and An for redemption. Client B is Linh for member/guest flows. Use a fresh disposable learner for non-member cases and the private fixture for protected profile access. The fixture for visual acceptance is listed separately in the table.

| Flow | Actions and evidence |
|---|---|
| League, quest, achievements | Compare the current learner's rank and the promotion rule against `/leagues/current` and `/leaderboard` in both scopes. Capture top tier, no friends, private progress and previous season. Claim a claimable quest; repeat on a second client signed in as the same learner. Compare the quest ID and wallet ledger before/after; capture claimed state, detail toggle and Android logcat for key warnings. |
| Find friends, profile, notices | Search by partial display name, exact email, partial email and a private learner. Send a request on A, open it from B's notice, then cancel on A and reopen the original notice. Capture both preference combinations and persist them through navigation and restart. |
| Groups, discussion, challenge | As owner/member/outsider, exercise join/leave, private group visibility, author edit vs owner moderation, comment creation and removal. Check both devices after one polling interval, note elapsed time, and compare challenge contributions to the same participants' completed lessons inside the challenge window. |
| Rooms and polls | Join, send, change a vote, close a poll while B is voting, then leave the room and group. Compare each choice count, total, rounding and removed permissions. Record participant membership and any unsupported presence display. |
| Plan and board | Move a task between all lanes, reorder, and edit from a stale second client. Add a 280-character note, move by tap and by numeric x/y near 0 and 4000. Check scroll reachability, unchanged server position after a rejected stale version, author vs owner edit/delete buttons, and loss of access while an editor is open. |
| Peer review | Compare prompt, response and input with the same sample. Submit, reopen, edit and remove the author's feedback. On B verify visible comment, absent edit/delete controls, remaining count and end-of-queue state. Check keyboard, long text, bottom CTA and Android Back at both sizes. |
| Rewards | On a disposable account with exactly the reward cost, cancel at confirmation, then redeem. Interrupt the response after server acceptance and reopen the shop. Retry the same transaction, compare redemption ID, ledger and balance. Inspect pending/fulfilled history, insufficient funds, cancel/refund and repeated cancel. Capture removed target and empty history separately. |
| Failure and recovery | On each affected screen, record loading, empty/populated states, network error, retry, and confirmation accept/cancel where present. Recheck private/removed/closed states with foreground polling and after app background/foreground. Confirm no private payload remains after access is revoked. |

For each viewport, capture both device screens with `adb -s SERIAL shell screencap -p /sdcard/community.png` followed by `adb -s SERIAL pull /sdcard/community.png OUTPUT.png`. Use separate filenames containing the node, fixture, viewport and client. Keep original PNGs; normalize density to the same dp canvas and align content bounds before creating a 50% overlay and an absolute difference image. Mark every mismatch with its location, observed effect, and a follow-up commit or named reviewer decision. Missing visual inputs and unexecuted native cases stay pending.

## December 8 implementation review

Reviewed against main `8325f10` and the 19 primary designs listed above. The table records the implementation and the checks available for each requirement. The app capture columns above still require two native clients, the seeded fixtures, both viewport settings and review of overlay differences.

| Requirement in #75 | Code and behavior checked | Evidence on this branch |
|---|---|---|
| Leaderboard and League overview | LeagueScreen reads server time, ranks, tier, promotion cutoff and previous season. Both leaderboard scopes remain accessible. League overview opens independently and links to daily quests. | HTTP standings, privacy, top tier, tie ordering, and weekly rollover. |
| Daily quests and achievement collection/detail | Quest controls use the API claimable state, reward and returned balance. Badge details use the selected achievement, timestamp and progress. | Concurrent claim and ledger assertions, render test for removed quest. |
| Friends, search, profile and sent state | Search advertises name or exact email. Profile exposes API visibility and keyed achievements. The confirmation identifies the returned outgoing request. | Search and preference combinations, rendering private/public profiles, key warnings, cancelled request and sent-state regressions. |
| Group discovery, overview, discussion and challenge | Search uses group name. Public discovery and member-only controls use server roles. Discussion opens the selected group's challenge and then notifications. The owner editor closes if the role changes. Challenge totals use dated participant completions. | Two authenticated HTTP clients, moderation, ownership transfer, conflicting membership changes and independent SQL contribution counts. |
| Actionable notifications and settings | Friend activity and friend requests are separate preferences and producers. The inbox links to the request, profile, quest, redemption or transferred group. Ownership transfer and its generic notice to the new owner commit together. Group reads check current visibility. | Two-account inbox assertions, private and deleted group return 404, target mapping, read/unread filters and SMTP opt-out. |
| Reward shop, preview, receipt and calendar | A selected reward shows its cost, current balance and projected balance. An unresolved purchase offers a retry without a second projected debit. Confirmation submits the original intent; the returned redemption opens its receipt and calendar action. | Preview render regressions for affordable, unresolved and removed rewards, pending-key tests, concurrent debit/cancel/refund and persistence after backend restart. |
| Study room, messages and poll | Member and host actions follow the API. Real participants, replies and vote counts are displayed. The poll opens peer review with the room's group ID. Room closure dismisses an open message editor. | Two-client bounded refresh, vote/change/close races, stored per-choice totals, post-revocation denial. |
| Peer review | Separate prompt, response, input and feedback. Another author's feedback has no edit/delete controls. The room entry continues to the same group's plan. | Render regressions for authorship, empty queue and scoped plan action; two-account HTTP visibility. |
| Group plan and shared whiteboard | All three task lanes fit at the reference width and scroll with enlarged text. Selecting a task exposes move/order and permitted editing actions. Tap-to-place reaches the board's full 0–4000 range. Versioned writes reject stale edits. | HTTP concurrency, bounds and permissions, restart persistence. Layout, tap coordinates and scrolling require device checks. |
| Live refresh, permissions, errors and confirmations | Focused resources refresh every five seconds. Permission failures clear inaccessible results. Transient failures back off. The app displays recorded participants and authored content without inventing live presence. | Unit tests for the refresh loop and stale generations, HTTP moderation and version conflicts. |
| Supporting references and design acceptance | The existing inventory maps 19 primary and 25 supporting references to fixtures and Figma PNGs. | No Android device or emulator was attached for this revision. Native screenshots, overlay review, touch/Back, screen reader, large text and full native two-client acceptance remain open. |

The backend build, both workspace TypeScript checks, 134 unit/render checks, Android JS bundle export and 222 real HTTP checks passed. The HTTP suite used a fresh PostgreSQL 19 database and local Mailpit, including real SMTP and backend restart. Container restart was outside this run.
