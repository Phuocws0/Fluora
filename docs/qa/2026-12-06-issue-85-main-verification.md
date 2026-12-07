# Issue #85 — merged-main verification, 2026-12-06

| Item | Recorded value |
| --- | --- |
| Source commit | [438ec8764d7831745fc42d97bb2923a9fe332cdc](https://github.com/Phuocws0/Fluora/commit/438ec8764d7831745fc42d97bb2923a9fe332cdc) |
| Git tree | `de009b906aaddc0c395256929b851f58816a0783`, identical to the head of [PR #95](https://github.com/Phuocws0/Fluora/pull/95) |
| GitHub Actions | [Main CI passed](https://github.com/Phuocws0/Fluora/actions/runs/47530081376) |
| Local environment | Linux, Node 24.20.0, disposable PostgreSQL 17.11 and local Mailpit 1.34.1 |
| Issues | [QA #85](https://github.com/Phuocws0/Fluora/issues/85) and [epic #65](https://github.com/Phuocws0/Fluora/issues/65) |

## Release gates

- GitHub reports ten open dependencies for #85. Learning #68–#70, Practice #71–#74, Community #75, Tutor #76 and Profile #77 still own their feature acceptance. #66, #67 and #78–#84 are closed.
- The checked-in [screen manifest](2026-12-01-figma-screen-manifest.json) records 117 primary cases, 209 supporting references and seven component variants. Each row still has `acceptance: pending`. The run below supplies evidence for the tested checks on this commit. Full rows need the design and app captures, comparison, interaction and data results, and reviewer required by [the release acceptance contract](2026-12-01-release-acceptance-contract.md).
- Final sign-off needs a release candidate with the remaining scope integrated, a full run on a physical Samsung, any required iOS device evidence, and independent review and product approval.

## Automated verification

| Check | Result |
| --- | --- |
| Workspace typecheck, Prisma schema validation and backend build | Passed |
| Unit regressions, including manifest and control inventory validation | 84 passed |
| Expo Android and iOS JavaScript exports | Passed |
| Fresh migration and reseed | 302 HTTP checks passed, including repeat-seed preservation and PostgreSQL/backend restart |
| Upgrade from `7f37e27` and from `e87c3f2` | 302 HTTP checks passed for each baseline, including historical data preservation and stale story snapshot rejection |
| Identity | 151 HTTP checks passed with PostgreSQL, including settings and bearer session after backend restart |
| Community and League | 170 HTTP checks passed, including ownership, concurrent mutations, rollover, actual local SMTP delivery and database/mailbox restart |
| Flo Tutor | 146 HTTP checks passed, including consent with a controlled HTTP provider, concurrent turns, ownership, and PostgreSQL/backend restart |
| Mobile practice service and demo HTTP smoke | 56 and 83 HTTP checks passed |

The eight runs recorded 1,512 successful HTTP checks. See [Testing and verification](../TESTING.md) for the fresh and upgrade seed modes, the dedicated database restart options and the individual suites. The PostgreSQL and Mailpit services for this run used isolated loopback ports. The seed harness created and removed its own databases. The configured presenter database was outside this run.

## Bundled Android APK

| Item | Recorded value |
| --- | --- |
| File | `fluora-demo.apk`, package `com.fluora.mobile`, version `1.0.0` (code 1) |
| APK SHA-256 | `a561d95e5c664374a769342ae213a704f876317131e6c6ceed6460f50a227ed3` |
| Embedded `assets/index.android.bundle` SHA-256 | `a17600443ce87c61f61ea760325baaaa1ac4375f9840655709dd09ae7451ba0b` |
| Architectures | `arm64-v8a` and `x86_64` verified in the package |
| Runtime | Android 15 / API 35 x86_64 emulator, local demo signing |
| Backend | `http://127.0.0.1:4400` via ADB reverse, with the same source commit and seeded PostgreSQL |

Build from the recorded source with the installed Android SDK, NDK and JDK 21:

```sh
npm ci
EXPO_PUBLIC_API_URL=http://127.0.0.1:4400 ANDROID_ABIS=x86_64,arm64-v8a NODE_ENV=production bash scripts/build-demo-apk.sh
adb reverse tcp:4400 tcp:4400
adb install -r artifacts/demo/fluora-demo.apk
```

APK checksum and signature verification passed. During runtime checks, the host had no listener on Metro's port and the emulator had only the API reverse mapping. The built APK is a local artifact.

### Emulator results on main

English, Showcase fixture, 390×844 dp at 320 dpi and 100% font scale unless specified. The evidence PNGs are normalized from the emulator's 2× captures. One Android System UI prompt appeared on the first emulator launch during the build. Tapping Wait restored the running app and the later cold starts reached Home.

| Flow | Observed result |
| --- | --- |
| Clean install → Get started → Sign in → Learn | Reached [Home](assets/issue-85-438ec87/online-home.png). PostgreSQL showed one session for Showcase, five lesson completions totaling 66 XP, and a 90-gem ledger balance. Home displayed 66 XP and 90 gems. |
| Learn → Practice → Tutor → League → Profile | All five roots rendered. The [Practice hub](assets/issue-85-438ec87/online-practice.png) showed three due words. League showed Sprout and rank 9. [Profile at 360×800 dp and 130% font scale](assets/issue-85-438ec87/online-profile-360-large.png) showed the profile name, level and wrapping statistic labels. |
| Practice → Offline downloads → Download course | English Foundations reached 100%. Its [queue row](assets/issue-85-438ec87/download-ready.png) reported 0.0 KB despite having four playable lessons. Tracked in [#97](https://github.com/Phuocws0/Fluora/issues/97). |
| Enable airplane mode → remove API reverse → force-stop → relaunch → Practice → Offline downloads → Open offline | Restored the cached Showcase session. English Foundations listed four lessons. Greetings and introductions opened and [showed ungraded local feedback](assets/issue-85-438ec87/offline-answer.png) after selecting Good morning and tapping Check answer. After reconnect, PostgreSQL still held 10 answers and five completions totaling 66 XP. |
| Return from 360 dp / 130% text to 390 dp / 100% text → Practice → Offline downloads | The standalone app exited to the launcher on two runs. The symbolicated exception points to `PracticeHubScreen.tsx:25`. Cold relaunch restored access. Tracked in [#96](https://github.com/Phuocws0/Fluora/issues/96). |

For [Figma case P09-09](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=294-5497), the [50/50 Home footer overlay](assets/issue-85-438ec87/learning-home-footer-overlay.png) uses the shared navigation region at x=24–365 and y=766–829 dp. It shows the same five elements in the same order with their vertical positions offset. The app uses Showcase and the design uses Minh, so content is outside this comparison. The manifest row stays pending.

## Corrective build

| Item | Recorded value |
| --- | --- |
| Source commit | `152be9712f60f19a3a172b9834095030974c1bae` |
| File | `fluora-demo-offline-fixes.apk`, version `1.0.0` (code 1), arm64-v8a and x86_64 |
| APK SHA-256 | `85d7e20100c5107c0e076bf14b6707fbecd72c4cb5111cae1fdcb65a5c83a9b5` |
| Embedded JS SHA-256 | `6a7e93b067141236bf0a7591fc9b28518ca8e9b071a4afde380c81ae1bd89a91` |

Practice Hub, the Downloads screen, the Practice sign-in gate, and the shared Profile/Practice navigation use the mounted Expo Router context. Offline package and manifest JSON writes complete before the app publishes queue updates or reads the package size. Loading an existing completed package reconciles its stored byte count against the files on the device.

Workspace typecheck, Prisma validation, backend build and all 84 unit tests passed. The offline regression now models Expo's asynchronous `write()` and checks the saved byte count of both a new text-only package and a pre-existing entry recorded with zero bytes. Gradle built the corrected standalone APK with the same SDK and backend URL. The APK checksum and signature verified.

### Emulator retest on the corrective build

| Check | Observed result |
| --- | --- |
| Install over the baseline APK with a completed download | The app restored the Showcase session and the existing English Foundations download. Its queue row reported [6.8 KB](assets/issue-85-152be97/fixed-legacy-size.png), up from 0.0 KB on the baseline. |
| Profile → resize to 360 dp and 130% text → restore 390 dp and 100% text → Practice → Offline downloads | The Downloads screen opened and its Back button returned to Practice. The emulator crash buffer contained no new fatal app event. |
| Confirm removal → Download course | The new English Foundations queue entry completed and reported [6.8 KB](assets/issue-85-152be97/fixed-new-size.png). |
| Airplane mode → remove API reverse → force-stop → launch → Profile → Open offline lessons → cached lesson | The connection screen opened the library. Greetings and introductions displayed the prompt and options, and Check answer produced [ungraded local feedback](assets/issue-85-152be97/fixed-offline-answer.png). |

The retest covered #96 and #97 on the x86_64 emulator. Physical Samsung testing and the remaining cases in the release matrix are still required for #85.

## Integrated QA checkpoint, 2026-12-07

The integrated source is [`33358782c1c86756dcf48da2eebea8d4ab93742b`](https://github.com/Phuocws0/Fluora/commit/33358782c1c86756dcf48da2eebea8d4ab93742b), the `main` merge of [PR #99](https://github.com/Phuocws0/Fluora/pull/99). Its [main CI run](https://github.com/Phuocws0/Fluora/actions/runs/47646494459) passed.

### Integrated checks

| Check | Result |
| --- | --- |
| Typecheck, Prisma validation and backend build | Passed with Node 24.20.0 |
| Unit regressions and Figma inventory validation | 86 passed |
| Expo Android and iOS Hermes exports | Passed |
| Fresh migrations, repeat seed and full demo acceptance | 323 HTTP checks passed on disposable PostgreSQL 18, including persisted changes across backend restart |
| Upgrades from `7f37e27` and `e87c3f2`, repeat seed and full demo acceptance | 323 HTTP checks passed per baseline, with historical learner settings preserved and the outdated story snapshot invalidated |
| Mobile Practice service and demo integration | 56 and 83 HTTP checks passed |
| Identity, Community/League and Tutor | 151, 170 and 146 HTTP checks passed. Community exercised local SMTP delivery and Mailpit restart. Tutor used a controlled HTTP provider. |

The eight suites recorded 1,575 HTTP checks. The fresh seed harness ran with `FLUORA_TEST_CONSUMERS=1`. All suites used disposable PostgreSQL databases on loopback. Community and Tutor initially failed with an `Asia/Ho_Chi_Minh` database default because their raw SQL campaign and expiry fixtures wrote local-clock timestamps into UTC columns. Both smoke scripts now set their PostgreSQL connections to UTC, matching the seed and identity smoke scripts. Both passed again with the database default still set to `Asia/Ho_Chi_Minh`.

### Standalone Android build from integrated main

| Item | Recorded value |
| --- | --- |
| Source commit | `33358782c1c86756dcf48da2eebea8d4ab93742b` |
| Local APK | `fluora-main-3335878.apk`, `com.fluora.mobile` 1.0.0 (code 1), arm64-v8a and x86_64 |
| APK SHA-256 | `fdc30b2d7122444f5fd1e5a5f0d7318d6bda4df6327b44d4b7ef227ae733d267` |
| Bundled Hermes SHA-256 | `0026a2c6bf605e0dba37575d05bf8d06d7676deacd5efd9775a408081d4396e5` |
| Runtime | Android 15/API 35 x86_64 emulator, English, Showcase fixture, signed with the local demo key |
| Backend | The same main commit backed by isolated PostgreSQL, `http://127.0.0.1:4409` via ADB reverse |

APK signature verification passed. The emulator cold-launched the build without Metro and rendered Learn, Practice, Tutor, League, and Profile at 390×844 dp. The course catalog displayed the English choices at 390×844 dp and at 360×800 dp with 130% text. Android returned the app to Learn during the display change, and the catalog opened again at the new size.

At 360×800 dp and 130% text, enable airplane mode, remove the API reverse mapping, force-stop the app, and open Downloads from a cold launch. The text-first *A day at the market* download remained complete and the offline Reader restored paragraph 2 of 3. Captures and both signed APKs are stored in the local QA artifacts. The test covers the recorded emulator flows. The physical Samsung release run and full Figma comparisons remain open.

### Acceptance matrix and release gates

| Manifest group | Scoped pass recorded | Pending in manifest |
| --- | ---: | ---: |
| Primary screen and state cases | 8 | 109 |
| Supporting references | 14 | 195 |
| Switch variants | 0 | 7 |

All 22 recorded passes link to the scoped course-catalog evidence for [#68](issue-68/README.md). See the [manifest](2026-12-01-figma-screen-manifest.json) for individual routes, Figma nodes and evidence. Full release acceptance will use a single candidate after feature integration and require a physical Samsung run, independent review, and product approval. iOS native acceptance requires its own device evidence if included in the release.

Nine open feature dependencies remain, from lesson player (#69) through Profile (#77). The Reader upgrade defect is also a direct QA blocker. QA #85 remains the final release gate for epic #65. [QA #85](https://github.com/Phuocws0/Fluora/issues/85) · [Reader defect #111](https://github.com/Phuocws0/Fluora/issues/111) · [Epic #65](https://github.com/Phuocws0/Fluora/issues/65)

### Reader upgrade review

The review exercised the Reader source on integrated `main` and on [PR #109](https://github.com/Phuocws0/Fluora/pull/109) at `1c21f183f8a00938c54e499c60939dc3903bf80d`, with the same legacy pending reading draft and published story version. On `main`, the existing Sync action saves paragraph position 1. On the PR head, the missing draft version disables Sync and reading progress actions. Use server position overwrites the pending local position with position 0, without a server write. A newly saved, versioned draft still syncs. The check used simulated native storage around the actual Reader code. [Review with reproduction and recovery requirements](https://github.com/Phuocws0/Fluora/pull/109#pullrequestreview-6224346316).

On the PR head, workspace typecheck, Prisma validation, backend build, 93 unit tests, 327 PostgreSQL acceptance HTTP checks, 59 mobile Practice API checks and 83 demo integration checks passed. The author closed the PR without merging it after the change request. The upgrade regression and the device and visual cases remain open under [#74](https://github.com/Phuocws0/Fluora/issues/74).

On Android 15/API 35, the earlier `152be97` release APK downloaded the text-first story *A day at the market* and reopened it after a force-stop in airplane mode with the API reverse mapping removed. Showcase saved paragraph 2 of 3 and the Reader displayed it as pending. PostgreSQL still held position `2` (zero-based), `completed=true`, and story version `1`. The signed #109 APK was installed over the same app data with bundled JS. It restored the pending position, displayed the version warning, and disabled Sync both offline and after reconnecting and reopening online. The warning and disabled control were visible at 360 dp and 130% text. The published version remained `1`. The local APK `fluora-reader-pr109.apk` has SHA-256 `9595bccf552bd0674ae373cb73e71041949cffba396673b1e463b68cf7f9a72b`.

After selecting Use server position on the disposable fixture, a new #109 draft saved at paragraph 2 survived a second airplane-mode force-stop. Reconnect → Reopen online → Sync saved position → Confirm returned “Reading progress synchronized.” PostgreSQL held position `1`, `completed=false`, and story version `1` for Showcase and retained that row across an isolated PostgreSQL restart. Physical Samsung and full Figma acceptance remain pending.
