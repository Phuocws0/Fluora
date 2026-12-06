# Community acceptance follow-up for issue #75

Based on main `3335878`. The executable checks and outstanding device cases below apply to this issue. The candidate has no Android screenshot sign-off.

## Executed checks

| Surface | Result and limits |
|---|---|
| Mobile/backend TypeScript, backend build and Android bundle export | Passed. The bundle was compiled with Expo. |
| Unit and React rendering | 92 checks passed. New regressions cover a lost last-balance response, stale retry, insufficient funds, disabled/retry shop tiles, deleted target, keyed friend achievements, private profile and peer-review controls. Screen tests render the actual TSX using substitute native controls. |
| HTTP, PostgreSQL 17.12, Mailpit, backend restart | 206 HTTP checks on a disposable database, plus migration, database and SMTP assertions. Seed used `node --import tsx` to run the checked-in seed with CLI IPC unavailable. Backend restart and inbox retention were exercised. Docker container restart was outside this run. |
| Two authenticated clients | Checked post/comment visibility and moderation, review authorship, poll totals by choice against stored votes, participant contributions against lesson completions, stale task/note revision, membership loss, and one debit/refund per purchase. The two HTTP clients exercised the mobile refresh loop. |
| Friend preferences | With activity on and requests off, receiving a request still adds it to the incoming list but suppresses its notice. With requests on and activity off, a new request produces its notice. Cancelling removes the original target in both cases. |
| Device/Figma | No connected Android device, emulator or KVM. Figma's image-export API returned 403 without a token. The existing #66 League overview reference and Android capture are historical. They do not cover this candidate, the second viewport or the other rows. |

## Native case inventory

Both viewport columns are pending for every row. Use the English reference and the listed seeded learner. Match membership, rank, balance, selected tab and history before comparing copy or geometry. If a reference is unavailable at 360dp, record the resize policy used by the designer; capture the actual 360dp app and flag the comparison for review. Never stretch the 390dp image to claim 360dp parity.

| Frame | Figma node | Fixture | 390×844 | 360dp / large text |
|---|---|---|---|---|
| Leaderboard | [294:6645](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-6645) | Linh | Pending | Pending |
| League overview | [294:6700](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-6700) | Linh | Pending | Pending |
| Daily quests | [294:6750](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-6750) | Minh | Pending | Pending |
| Achievement collection | [294:6800](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-6800) | An | Pending | Pending |
| Friends | [294:6851](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-6851) | Linh | Pending | Pending |
| Find friends | [294:6899](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-6899) | Linh | Pending | Pending |
| Friend profile | [294:6950](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-6950) | Linh | Pending | Pending |
| Study groups | [294:7023](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-7023) | Minh | Pending | Pending |
| Study group overview | [294:7071](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-7071) | Minh | Pending | Pending |
| Group discussion | [294:7121](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-7121) | Minh | Pending | Pending |
| Group challenge | [294:7172](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-7172) | Minh | Pending | Pending |
| Notifications | [294:7222](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-7222) | Linh | Pending | Pending |
| Reward shop | [294:7729](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-7729) | An | Pending | Pending |
| Redeem reward | [294:7777](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-7777) | An | Pending | Pending |
| Study room | [294:9353](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-9353) | Minh | Pending | Pending |
| Live poll | [294:9402](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-9402) | Linh | Pending | Pending |
| Peer review | [294:9453](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-9453) | Linh | Pending | Pending |
| Group plan | [294:9493](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-9493) | Minh | Pending | Pending |
| Shared whiteboard | [294:9540](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-9540) | Minh | Pending | Pending |
| State / Quest reward | [294:10858](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-10858) | Minh | Pending | Pending |
| State / Achievement detail | [294:10920](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-10920) | Linh | Pending | Pending |
| State / Friend request sent | [294:10975](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-10975) | Minh | Pending | Pending |
| Demo / 46 · Leaderboard | [262:3273](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=262-3273) | Linh | Pending | Pending |
| Demo / 47 · League overview | [262:3322](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=262-3322) | Linh | Pending | Pending |
| Demo / 48 · Daily quests | [262:3354](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=262-3354) | Minh | Pending | Pending |
| Demo / 49 · Quest reward | [262:3386](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=262-3386) | Minh | Pending | Pending |
| Demo / 50 · Achievement collection | [262:3416](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=262-3416) | An | Pending | Pending |
| Demo / 51 · Achievement detail | [262:3461](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=262-3461) | Linh | Pending | Pending |
| Demo / 52 · Friends | [262:3492](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=262-3492) | Linh | Pending | Pending |
| Demo / 53 · Find friends | [262:3522](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=262-3522) | Linh | Pending | Pending |
| Demo / 54 · Friend profile | [262:3553](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=262-3553) | Linh | Pending | Pending |
| Demo / 55 · Friend request sent | [262:3594](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=262-3594) | Minh | Pending | Pending |
| Demo / 56 · Study groups | [262:3624](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=262-3624) | Minh | Pending | Pending |
| Demo / 57 · Study group overview | [262:3654](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=262-3654) | Minh | Pending | Pending |
| Demo / 58 · Group discussion | [262:3686](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=262-3686) | Minh | Pending | Pending |
| Demo / 59 · Group challenge | [262:3717](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=262-3717) | Minh | Pending | Pending |
| Demo / 60 · Notifications | [262:3749](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=262-3749) | Linh | Pending | Pending |
| Demo / 74 · Reward shop | [262:4217](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=262-4217) | An | Pending | Pending |
| Demo / 75 · Redeem reward | [262:4247](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=262-4247) | An | Pending | Pending |
| DRAFT / 136 · Study room | [264:3583](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=264-3583) | Minh | Pending | Pending |
| DRAFT / 137 · Live poll | [264:3620](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=264-3620) | Linh | Pending | Pending |
| DRAFT / 138 · Peer review | [264:3659](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=264-3659) | Linh | Pending | Pending |
| DRAFT / 139 · Group plan | [264:3687](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=264-3687) | Minh | Pending | Pending |
| DRAFT / 140 · Shared whiteboard | [264:3722](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=264-3722) | Minh | Pending | Pending |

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
