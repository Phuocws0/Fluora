# Issue #69 Figma and behavior evidence

Baseline: `e213d6f` (2026-12-07). Candidate screenshots and runtime results must identify the tested commit.

## Figma row map

The 47 issue rows are tracked in `../2026-12-01-figma-screen-manifest.json`. Join each row to `../2026-12-02-figma-control-inventory.json` by row ID. Page 09 is the primary flow. Promoted Page 10 designs and supporting frames are state/component references within their mapped route.

| Primary state | Related references |
| --- | --- |
| P09-14 greeting choice | REF-294-10366, REF-294-10372, REF-294-10611, REF-294-10650, REF-262-2452, REF-262-2482, REF-262-2506, REF-262-2539, REF-262-4861, REF-262-4866 |
| P09-15 sentence tiles | P10-117, REF-294-10434, REF-262-2572, REF-262-4918 |
| P09-16 listening | P10-106, P10-148, REF-294-10353, REF-294-10359, REF-294-10466, REF-294-10473, REF-262-2596, REF-262-4850, REF-262-4855, REF-262-4940, REF-262-4946 |
| P09-17 transcript gap | P10-108, REF-262-2620 |
| P09-18 speaking | P10-111, P10-115, REF-262-2644 |
| P09-19 matching | REF-294-10441, REF-262-2678, REF-262-4924 |
| P09-27 story challenge | REF-294-10405, REF-294-10411, REF-262-3187, REF-262-4894, REF-262-4899 |
| P09-14 completion modal | REF-294-10689, REF-262-2702 |

`REF-262-2452` has a Start CTA at node `262:2463` targeting `REF-262-2482` node `262:2482`. It is a same-route transition that must be exercised and visually compared. The lesson remains a stack route without a tab footer under the approved product decision.

Figma MCP readback on 2026-12-07 confirms `262:2452` is the lesson introduction (sprout, lesson title/metadata, description, Start lesson CTA) and `262:2482` is the first exercise state (progress toolbar, prompt, four choices, disabled Check answer CTA). The in-route intro and Start transition are implemented. Both frames show the tab footer. Its omission in the live lesson stack is an approved product exception, not a pixel-parity claim. Runtime screenshot comparison at the sizes below remains pending.

## Approved product decisions

- Speaking requires a playable local recording. Use self-ratings 65/85/100 and the existing 60 pass cutoff. A lesson requires one submitted attempt per exercise.
- Speaking responses identify `self_assessment`; send an empty transcript. Do not render unverified historical transcript values.
- Dictation uses device TTS online and offline. Hide its source from visible captions, transcript controls and accessibility output before submit. The source remains in lesson/download data.

## Evidence protocol

Compare the exact Figma node and app state at 390×844 with identical language and seeded fixture. Check 360dp at 130% text for reachability. Include app/Figma captures and an overlay/diff for each distinct state. Link aliases only after verifying equivalent controls and visuals. Record differences with node, app evidence, and disposition. Store captures here and do not modify `../assets/issue-66/`.

Exercise selected, disabled, check, correct, retry, hint, history, completion/replay, exit, offline, transcript/captions, reduced motion, Focus, and audio-only. Speaking includes permission outcomes, interruption, retry, duration, local playback and self-rating. API/DB evidence includes post-commit response loss, a stable retry ID, a deliberate new attempt, two-account ownership, XP/completion replay, and persistence after restarting the disposable test backend/database.

At implementation start, inspect current Figma MCP/export access and run `adb devices -l`. On 2026-12-07, ADB was installed and reported no connected device. Re-check before recording any blocker. BlueStacks evidence in the release baseline belongs to issue #66 and cannot substitute for issue #69 state captures.

## Status

As of 2026-12-09, all 47 rows link Figma/390dp app captures, 360dp/130% Vietnamese captures and reviews, side-by-side comparisons, and overlays in `D:\fluora-issue69-temp\issue69-comparisons\comparison-matrix.csv`. The user accepted prototype/seed course-content differences. Final APK hash: `279B0A4FDB082CDAE85D4EE544D12701EF2B2F65EA604EC267DE87AD8A184A4F`.

Task 12 Step 4 is complete. Step 3 remains open for a consolidated final-APK pass across all seven modes/results/accessibility and microphone denial/permanent-denial/Settings transitions. Offline story CTA, Android Home recorder interruption, answer-request abort/retry, two-account isolation, and disposable backend/database restart evidence are recorded in the plan and handoff. Keep issue #69 open until those native cases are completed.

## Environment recheck — 2026-12-07

- Figma MCP access is available. Read-only screenshots of `262:2452` and `262:2482` were inspected at their original 390×844 frame size. No new screenshot files were downloaded or added to the repository. The existing local `screen10.png` is the `Ordering at a café` intro, so it does not match the `Say your first hello` Figma fixture and cannot count as a visual comparison.
- `adb devices -l` reports no device. `D:\Android\avd\Fluora_API35.avd` exists and is configured for 2 GB RAM, but `D:\Android\sdk\emulator\emulator.exe` is absent. BlueStacks service processes exist, but no BlueStacks player or ADB device is active.
- Available physical RAM was about 1.35 GB of 12 GB. The configured AVD needs 2 GB, so it was not started. No SDK package, emulator image, or new screenshot asset was created.
- The installed Android SDK has CMake 3.22.1 with Ninja 1.10.2. Existing issue-69 CMake metadata passes `CMAKE_OBJECT_PATH_MAX=1024`, and the saved failure log shows the gesture-handler codegen object path exceeding Windows' 260-character limit.
- Cross-checking the successful #67 Windows APK build found a repository-proven workaround using the generated `android/app/build.gradle`: set `android.externalNativeBuild.cmake.buildStagingDirectory` to a short directory such as `D:/f95/z`, and add `-DCMAKE_OBJECT_PATH_MAX=245` under `defaultConfig.externalNativeBuild.cmake.arguments`. Then run `:app:assembleRelease` for `x86_64` with one Gradle worker. The #67 recipe used CMake with Ninja; it did not replace Ninja with a CMake-only backend. The previous #69 attempt used only a `subst` drive and node_modules junction, and did not test this staging-directory/object-path configuration. Do not install a newer CMake package unless this proven workaround fails on the #69 candidate.
- At the first resumed check, no ADB device was visible. After the user started BlueStacks, ADB now reports `emulator-5554` online (API 28, 390×844 dp, Expo Go installed). Docker Desktop is up, but the existing `issue-69-db-1` container is exited; `docker compose ps` cannot resolve required `POSTGRES_PASSWORD` because the root `.env` is missing.
- Free physical memory is now about 609 MiB with BlueStacks and Docker Desktop running. Gradle/APK build was deferred to avoid memory pressure. No new SDK, emulator image, screenshot or APK asset was created.
- Standalone APK, listening/audio-only UI, recording/permission UI, 360dp/130% reachability, and screenshot-to-Figma comparisons remain pending. Reuse the online BlueStacks, existing Expo Go, CMake/Ninja and Gradle caches; start the stopped issue-69 database from its existing container when memory allows, then apply the proven short staging path and `CMAKE_OBJECT_PATH_MAX=245` recipe for an x86_64, one-worker build.

## Native build update — 2026-12-07

This update supersedes the prior APK-build-pending checkpoint. The release APK was built from the current, uncommitted worktree (HEAD `e213d6f`) with the issue-67 CMake staging/object-path settings, existing CMake/Ninja and Gradle cache, x86_64 and one worker. Gradle reported `BUILD SUCCESSFUL` in 27m04s (530 tasks; 502 executed, 28 up-to-date). APK: `mobile/android/app/build/outputs/apk/release/app-release.apk`; SHA-256 `0D6895CECECF01A48DF1D8C9FCB3A133A55B96B9A6BB992A51B291F2187B252F`. AAPT confirms package `com.fluora.mobile`, version 1.0.0, x86_64, INTERNET and `usesCleartextTraffic=true`. It was installed/launched on the existing BlueStacks API 28 device and opened to onboarding; the host API and database health endpoint returned `ok`, and ADB reverse port 4000 is active. This does not count as learner-flow acceptance: no in-app sign-in or lesson API interaction was recorded for this APK. All Figma rows remain pending. Audio-only, recorder/permission, seven-mode native states, 360dp/130% and matched screenshot comparisons still need evidence. The APK and source changes are not committed, so this artifact is not a merged release candidate.

## Native and verification update — 2026-12-08

- Restarted the existing `issue-69-db-1` from its original volume and `.env`; no reset or reseed was done. The backend health endpoint was healthy and ADB reverse `tcp:4000` was active.
- Reused BlueStacks `emulator-5554` (API 28, x86_64, 390×844 dp) and the established issue-67 CMake/Ninja settings. Final incremental release build succeeded in 3m33s (530 tasks; 505 up-to-date; one Gradle worker). APK is 35,913,269 bytes; SHA-256 `8387B51630939DF53CB8F806AD0F84C252413D48C6F16F099EA120B709EB6E55`. Installed successfully and launched into the existing learner session, then opened the `Understanding directions` lesson intro. Device dimensions/font scale restored to 390×844 dp / 1.0; mic permission remains granted.
- Native flows exercised across the current candidate builds: choice, tiles, gap, listening, dictation/audio-only, matching, speaking self-rating/completion, permission denial and permanent denial recovery through Settings, recording/local playback, waveform accessibility, completion-modal accessibility, story challenge CTA to lesson intro, and lesson intro. The final duration-label source change prefers the player URI duration and keeps recorder duration as loading fallback; the final APK was installed/launched but this exact label was not revisited on it after the account advanced to Unit 02.
- A 360dp/130% pass covered Home, intro and choice. Prompt/options/CTA remained reachable; fixed Home CTA overlaps the end of scrollable content, which remains reachable by scrolling.
- Latest `node --test scripts/lesson-player.test.mjs`: 20/20 passed. Latest `npm run check:mobile`: Android export passed (1,455 modules). `git diff --check` passed. Earlier this turn, workspace unit tests 104/104, Prisma validation, backend build and typecheck passed before final mobile-only audio changes; mobile typecheck passed after those changes. Full suite/backend checks were not rerun after the final duration-label change.
- Still open: 47 Figma/app row comparisons and dispositions; complete native mode/state matrix; full offline cold start; direct Android blur/background interruption automation; two-account/restart evidence. No commit or PR has been created.

## Final APK / acceptance update — 2026-12-08

- Tested release APK SHA-256 `8387B51630939DF53CB8F806AD0F84C252413D48C6F16F099EA120B709EB6E55` on existing BlueStacks `emulator-5554` (API 28, x86_64, 390×844 dp). The final speaking take displayed `Recording 0:02` and `0:00 / 0:02`; after self-rating 85/100, the app displayed the expected self-assessment feedback. Earlier final-APK duration case also displayed the same local recording/player duration (0:13 / 0:13). No fake transcript or automatic pronunciation score was shown.
- Native states additionally captured on the final APK: listening correct/retry and inline captions, matching default/hint/retry, audio-only and background/resume, sentence tiles, lesson completion/history, story reader-to-lesson transition, and signed-in Linh identity after cold restart.
- Offline cold-start passed: downloaded the 6.8 KB text-only English Foundations package, force-stopped the app, removed ADB reverse, enabled airplane mode, relaunched, opened a cached lesson, and confirmed the offline ungraded explanation. Removed the offline package afterward. Restored airplane mode off, Wi-Fi on, API reverse, and Accessibility reduced motion/captions to off; text size remains 100%.
- `npm run test:seed` passed after explicitly supplying the existing parent workspace `.env` connection string (the first attempt lacked it and failed SCRAM auth before creating the disposable DB). Final run passed 309 real HTTP checks, seeded/reseeded a disposable DB while preserving sentinel edits, two-account ownership, idempotent retry, completion replay, API restart, account/cascade checks. Disposable DB was removed; configured project DB was not reset. Existing Docker DB volume/backend remains healthy.
- Captured and paired all 47 issue rows using current Figma exports (390×844) and final-APK captures normalized to 390×844. 47 side-by-side comparisons, a contact sheet, and a CSV matrix are in `D:\fluora-issue69-temp\issue69-comparisons\`; source captures are in `D:\fluora-issue69-temp\issue69-figma\` and `D:\fluora-issue69-temp\issue69-app\`. The pairings are visually reviewed; repeated reference nodes reuse their mapped primary state. Matrix records fixture/content mismatches and keeps every acceptance pending.
- Remaining acceptance at this earlier checkpoint: the user had not yet accepted the content difference. The full 47-row 360dp/130% and Vietnamese captures, direct offline story challenge native check, complete native matrix (including Focus/transcript toggle and matching-correct state), and Android blur/request interruption automation were open. This checkpoint is superseded by the continuation below. No commit, PR, or issue closure was performed.

## Continuation — accepted content exception and targeted device checks — 2026-12-08

- The user accepted the prototype/seed content differences for issue acceptance. Treat course titles, prompts, options, target phrases and story prose as course content; compare layout, controls, states and reachability. This is an approved content exception, not a completed 47-row layout review.
- The 1.1 KB text-first `A better way to work` story was queued on BlueStacks. Opened it in airplane mode and confirmed the saved story text and reader controls load. Removed the package afterward; device storage returned to 0.00 MB. Airplane mode was turned off and ADB reverse restored. A direct tap of the graded-challenge disabled state is still outstanding.
- Exercised speaking-recording blur on the release candidate installed before the localization-only rebuild: start recording, press Android Home, relaunch Fluora. The partial take was discarded, the UI showed “Recording was interrupted. Record again to continue.” and rating remained unavailable. The recorder lifecycle code was unchanged in the final localization builds.
- Final release APK after Vietnamese-copy fixes: `mobile/android/app/build/outputs/apk/release/app-release.apk`, SHA-256 `B04B63EC114D17288EC14E594926159159455C88AFA14091E3CCA963A94AD1DB`, 35,915,077 bytes. Built with existing CMake/Ninja, `D:/f95/z`, x86_64 and one Gradle worker; 530 tasks (25 executed/505 up-to-date), 1m43s. Installed on `emulator-5554`.
- Direct 360dp/130% Vietnamese checks on this APK showed the lesson instruction as “Hãy thong thả và dùng gợi ý nếu cần.”, dictation instruction “Bạn có thể phát lại âm thanh. Dấu câu ở cuối câu là tùy chọn.”, audio prompt CTA as “Nghe hướng dẫn bài tập”, intro metadata “BÀI HỌC 01 · CHỦ ĐỀ 01”, localized Start/check CTAs, and course prompt/options still in English. Captures include Home, intro, choice/default/correct and dictation. Focused test: 22/22; `git diff --check` passed. Screenshots are in `D:\fluora-issue69-temp\issue69-app\`.
- Device returned to 390×844 dp, font scale 1.0, English interface, airplane mode off and ADB reverse enabled. No new emulator, SDK tool, image or repository screenshot asset was created.
- Task 12 Steps 3 and 4 remain unchecked. The 47 rows still lack row-complete 360dp/130% and Vietnamese captures; the offline graded-challenge tap remains open. The matrix should retain pending acceptance until those captures and visual dispositions are recorded. No commit, PR or issue change was made.

## Latest continuation — final Vietnamese speaking result — 2026-12-08

- Fixed the speaking result explanation rendering: `feedback.explanation` had `translate={false}`, which bypassed an existing Vietnamese system-copy mapping. The result now renders that explanation through `LearningText` translation. Added a regression assertion for both the dynamic 85/100 self-rating and feedback explanation.
- Focused lesson-player tests pass 22/22; `git diff --check` passes. Rebuilt and reinstalled the release APK using the same issue-67 CMake/Ninja recipe, `D:/f95/z`, x86_64, one worker and existing Gradle/CMake caches. Build: 1m17s, 530 tasks (25 executed, 505 up-to-date). APK size 35,916,245 bytes; SHA-256 `100AEF62BCD83E1104CB24E264D4C84888BAB5DFC7AD45227B68B43378BB9DA0`.
- Direct check on that APK, BlueStacks `emulator-5554`, 360dp/130%, Vietnamese: recorded a 0:01 take, saw `Recording 0:00 / 0:01`, selected 85%, and confirmed `Tự chấm điểm: 85/100`, `Làm tốt lắm!`, and the translated self-assessment explanation. Screenshot: `D:\fluora-issue69-temp\issue69-app\latest-speaking-feedback-vi-final.png`.
- This closes the latest speaking-copy defect only. The 47-row 360dp/130% Vietnamese layout evidence and per-row visual dispositions remain incomplete. Task 12 Steps 3–4 stay unchecked; do not close issue #69 based on this partial pass. The story offline reader was previously verified, but its disabled challenge CTA and the remaining native matrix still need direct evidence.

- Follow-up `npm run typecheck` found and prompted removal of a duplicate translation key (`Play back my recording`). Typecheck passed after removal, then the final APK was rebuilt/reinstalled: 1m19s, 530 tasks (25 executed/505 up-to-date), 35,916,237 bytes, SHA-256 `D0A6093747AF85E039D8A3AC1F555920338FC38F0B009AF7135293AE50AC0078`. Repeated the speaking result check and refreshed the screenshot above on this exact APK.
- Also completed the offline story challenge check on this APK: airplane mode on, opened the existing 1.1 KB cached `A better way to work` story, switched to `Check meaning`, verified `Connect to open the graded challenge` is disabled, tapped it, and confirmed the reader stayed on the story. Screenshot: `D:\fluora-issue69-temp\issue69-app\latest-story-offline-challenge-390-844-en.png`. Removed the local package; storage display returned to 0.00 MB. The CSV matrix links this evidence on P09-27 and 360dp/130% Vietnamese captures on 13 rows; visual dispositions remain pending.
- Restored airplane mode off, ADB reverse `tcp:4000`, API/database health, English app UI, 390×844 dp, 100% font scale. The offline story reader/challenge gap is now closed; remaining Task 12 Step 3 items and 31 rows lacking 360dp/130% Vietnamese evidence remain open. All 47 rows still need visual dispositions.

## Final audio-only localization continuation — 2026-12-08

- On the 360dp/130% Vietnamese screen, found audio-only playback status and its “Answer in standard mode” CTA still English. Added Vietnamese UI mappings and a focused test for the play prompt label, paused/playing state, and return-to-answer action.
- `npm run typecheck` passes; lesson-player tests pass 23/23; `git diff --check` passes. Rebuilt/reinstalled using the same CMake/Ninja and `D:/f95/z` staging/cache setup, x86_64 and one Gradle worker. Build: 1m45s (530 tasks, 25 executed/505 up-to-date; Metro bundle cache rebuilt). APK size 35,916,461 bytes; SHA-256 `2E9D834055651391573F72383367D500494F660324579B7D8E550B8319062307`.
- Direct check on that APK at 360dp/130% Vietnamese confirms audio-only screen shows `Đã tạm dừng · Chạm để nghe câu hỏi` and `Trả lời ở chế độ thường`; accessibility label is `Phát hướng dẫn âm thanh`. Evidence: `D:\fluora-issue69-temp\issue69-app\latest-atstation-audio-only-360-130-vi-final.png`. Listening prompt evidence: `latest-atstation-listening-360-130-vi-final.png`; CSV links these to P09-16, P10-106 and P10-148.
- Matrix now links 360dp/130% Vietnamese captures on 16/47 rows; 31 rows lack a capture, and visual disposition remains pending across all 47. Offline story disabled-CTA check is complete, but the other native matrix cases and issue acceptance remain open. Restore BlueStacks to 390×844 dp, 100% font scale and English after remaining checks.

The mobile TypeScript check found and prompted removal of a duplicate translation key (`Play back my recording`). After removing it, `npm run typecheck` passed. The final APK was rebuilt and reinstalled: 1m19s, 530 tasks (25 executed/505 up-to-date), 35,916,237 bytes, SHA-256 `D0A6093747AF85E039D8A3AC1F555920338FC38F0B009AF7135293AE50AC0078`. Repeated the speaking result check and refreshed the screenshot above on this exact APK.

## 2026-12-08 continuation: completed row evidence

- Final APK checked: SHA-256 2E9D834055651391573F72383367D500494F660324579B7D8E550B8319062307 (35,916,461 bytes). Existing BlueStacks, app install, DB volume, CMake/Ninja and build caches were reused; no new build or DB reset.
- The external comparison matrix now links 360dp/130% Vietnamese captures, the 390×844 app and Figma captures, a side-by-side comparison, and an alpha overlay for all 47 rows. All referenced files exist (47/47 each). The contact sheet was regenerated after correcting tile, waveform/audio-only, recorder, and story correct/retry mappings.
- Per-row notes record the UI/state comparison. Remaining differences are Figma transcript modal vs app inline captions (four aliases), and waveform/audio-only presentation (two rows). The user-approved course-content mismatch is excluded. These visual differences still need product disposition.
- Story challenge, story correct/retry, listening correct/retry, and choice retry were directly captured at 360dp/130% Vietnamese on the installed final APK. The offline graded-challenge CTA and recorder interruption on Android Home were already directly checked. In-flight answer-request interruption and the complete native mode/result matrix remain open.
- The evidence remains under D:\fluora-issue69-temp\issue69-comparisons\ and D:\fluora-issue69-temp\issue69-app\ to reuse the existing QA workspace without duplicating screenshots into the worktree. Task 12 Step 4 evidence preparation is complete; Step 3 remains unchecked. Issue #69 is not ready to close.
- Device restored to English, 390×844 dp, font scale 1.0, airplane mode off. ADB reverse and API/database health are restored. No commit, PR, or issue status change.


## Current acceptance — 2026-12-09

All 47 rows have verified source/app pairs, 360dp/130% Vietnamese captures and review notes, side-by-side comparisons and overlays in the external matrix/contact sheet. The user-approved prototype/seed content differences are not blockers. Final APK `279B0A4FDB082CDAE85D4EE544D12701EF2B2F65EA604EC267DE87AD8A184A4F` was installed and checked at 390dp/100% EN and 360dp/130% VI for the updated transcript modal/audio-only surface. Tests: typecheck PASS, player tests 26/26, diff check PASS. Offline story CTA and recorder/background/answer-request interruption checks are recorded in the plan and handoff.

Task 12 Step 4 is complete. Keep Step 3 and issue acceptance open until a consolidated final-APK pass covers all seven modes/results/accessibility and microphone permission denial/permanent-denial/Settings transitions. The audio-only source is device TTS without an audio file, so no real duration/seek progress exists to compare.

## Final native acceptance — 2026-12-09

- On the exact final APK `279B0A4FDB082CDAE85D4EE544D12701EF2B2F65EA604EC267DE87AD8A184A4F`, BlueStacks API 28 at 390×844dp, directly exercised all seven modes: multiple choice, listening choice, sentence tiles, transcript gap, dictation, matching and speaking. Correct/retry results, completion replay, answer history/accessibility, TTS/audio-only, local recording/playback duration and 85/100 self-assessment were checked.
- The first retryable permission-prompt denial was exercised on the preceding candidate build; the permission code did not change in the final audio-only visual update. The exact final APK directly verified permanent denial, the Settings recovery action and recording after microphone access was enabled in Settings.
- Screenshots captured in this session are under `D:\fluora-issue69-temp\issue69-app\`: `final-choice-retry-390-en.png`, `final-transcript-gap-retry-390-en.png`, `final-speaking-duration-390-en.png`, `final-speaking-result-390-en.png`, `final-tiles-correct-390-en.png`, and `final-matching-correct-390-en.png`. Prior final-APK evidence covers listening/dictation captions, offline story, Android Home interruption, request abort/retry, and accessibility variants.
- Fresh verification: `npm run typecheck`, `npm run prisma:validate`, `npm run build`, `npm run check:mobile`, and `git diff --check` passed; `npm run test:unit` passed 111/111 with the parent `.env`'s `DATABASE_URL`; focused lesson-player tests passed 26/26; API/PostgreSQL health returned `ok`. The 47-row matrix is complete with captures, 360dp/130% Vietnamese evidence, comparisons, overlays and review notes. User-approved course-content differences are excluded.
- Emulator restored to Android user 0, 390×844dp, 100% font scale, English app UI, online and microphone granted; ADB reverse is active. The temporary secondary Android user used for permission isolation was removed. Local QA account Linh gained 14 XP and one streak during lesson replay; no database reset occurred.
- Task 12 Steps 3 and 4 are complete from the combined final-candidate and final-APK evidence. The audio-only TTS prompt has no source duration, so it correctly exposes no elapsed/total seek values.
