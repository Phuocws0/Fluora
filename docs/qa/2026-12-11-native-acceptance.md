# December 11 Android emulator verification and issue disposition

Related: #65, #74, #75, #76, #77, #85, #111. Reviewer: Codex, acting on the repository owner's instructions.

## Owner decision and limits

After requesting review, admin-bypass merges and issue closure, the owner ended the physical-phone requirement with: **“bỏ qua đi, làm được trên máy ảo rồi thì thôi”** (skip it; working on the emulator is sufficient). Decision **D85-01** records Android emulator acceptance for this pass and stopping further device verification.

Close the remaining tracking issues after this evidence is merged, at the owner's request. This closure records merged implementation and the checks below; it does **not** certify completion of the original exhaustive Figma/native acceptance checklist. Historical unchecked criteria remain visible. No untested manifest row is changed to PASS.

## One installed candidate

| Field | Value |
| --- | --- |
| Source / backend | `1ef0c2bd6c7e9ddf0cc81590cbf4fff26bca8c31` |
| APK | `fluora-main-1ef0c2b-x86_64.apk`, 41,475,895 bytes |
| APK SHA-256 | `42b5a6058e7bb62bc05a43de303a1a0c66c522bfd82d9aab8593dd15296cc352` |
| Package / version | `com.fluora.mobile`, 1.0.0 / 1, x86_64 |
| Signature | Verified; demo/debug certificate, not a production signing claim |
| Runtime | Standalone release APK with bundled JS; no Metro |
| Device | `Fluora_QA_API35`, Android 15 / API 35, `sdk_gphone64_x86_64` |
| Main viewport | 780×1688 px at 320 dpi = 390×844 dp, font scale 1.0, English |
| Alternate sample | 720×1688 px = 360×844 dp, font scale 1.3, Vietnamese |
| API | `http://127.0.0.1:55440`, ADB reverse to the current-source backend |
| Database | Isolated PostgreSQL 18.7, `fluora_review_runtime`; checked-in public demo fixtures |
| Tutor | `TUTOR_PROVIDER=local`; real local-rule response, no external inference claim |

The configured presenter database was untouched. APK and raw runtime files are local artifacts under `artifacts/qa85-dec11/`; only selected screenshots and sanitized results are checked in. No tokens, database files, private exports or APK are committed.

The final successful build used the generated Android project and the existing demo build workflow, with one Gradle worker and an explicit VM memory limit:

```sh
cd mobile/android
EXPO_PUBLIC_API_URL=http://127.0.0.1:55440 ANDROID_HOME=/home/tvphuoc/Android/Sdk ./gradlew assembleRelease --no-daemon --max-workers=1 -PreactNativeArchitectures=x86_64 '-Dorg.gradle.jvmargs=-Xmx1536m -XX:MaxMetaspaceSize=512m' -Pkotlin.compiler.execution.strategy=in-process
adb reverse tcp:55440 tcp:55440
adb install -r ../../artifacts/qa85-dec11/fluora-main-1ef0c2b-x86_64.apk
```

Gradle succeeded in 15m36s. The packaged API URL needs that backend/reverse mapping for online actions; this is not a remotely hosted backend. [Artifact hashes](assets/issue-85-dec11/sha256.json) identify the checked-in evidence.

## Actual emulator cases

| Case | Observed result / evidence |
| --- | --- |
| Five tab roots | Learn, Practice, Tutor, League and Profile rendered their expected signed-in headings on this APK. [Results](assets/issue-85-dec11/tab-smoke.json). |
| #111 legacy process restart | On the old standalone `3335878` APK, downloaded the market story as text-only, disconnected transport, saved paragraph 2/3, force-stopped and reopened offline. The versionless dirty record survived. |
| #111 install upgrade | `adb install -r` of the current APK retained that exact pending record and paragraph 2/3 during a cold start with airplane mode and all reverse tunnels removed. Recovery was disabled offline. [Capture](assets/issue-85-dec11/upgraded-pending-offline.png). |
| #111 explicit recovery | Online recovery displayed a confirmation dialog. Cancel preserved the exact legacy record. Confirm persisted position 1 (zero-based), completed=false, contentVersion=1 in PostgreSQL and made the device record clean. [Dialog](assets/issue-85-dec11/recovery-confirmation.png), [result](assets/issue-85-dec11/recovery-complete.png). |
| #111 matching version | Saved paragraph 3 offline with version 1; force-stop retained it. Reconnecting automatically synchronized it, producing a clean position 2/version 1 record. |
| #111 known stale protection | Injected a dirty local version 2 record against current story version 1. No legacy recovery action was offered, progress controls were disabled and the server stayed unchanged. Explicit Use current server position + Confirm restored the clean version 1 device record. [Capture](assets/issue-85-dec11/known-stale-protected.png). |
| Current language regression | Confirming already-selected English reached “You're all set!” rather than an invalid-empty-PATCH error. [Capture](assets/issue-85-dec11/confirm-current-language.png). |
| Tutor native input/send | Created an account-backed chat, typed a question using the Android keyboard and received an honestly labelled rule-based reply. The footer hid with the keyboard and returned after dismissal. [Keyboard](assets/issue-85-dec11/tutor-keyboard.png), [reply](assets/issue-85-dec11/tutor-reply.png). |
| Community two clients | Showcase sent a message through the native room composer. Linh's authenticated HTTP client saw exactly one copy and posted a reply; the native client displayed it through polling. This is one native client plus one HTTP client, not two physical phones. [Capture](assets/issue-85-dec11/community-peer-visible.png), [peer evidence](assets/issue-85-dec11/community-peer.json). |
| Narrow / large text / VI | Selected Vietnamese through native settings at 360 dp / font scale 1.3. Captured the confirmation and Profile. The confirmation and profile labels wrap, with the fixed action visible; this is a sample, not all-screen visual sign-off. [Confirmation](assets/issue-85-dec11/language-vi-360-large.png), [Profile](assets/issue-85-dec11/profile-vi-360-large.png). |

The [structured Reader results](assets/issue-85-dec11/results.json) retain all five #111 cases, APK identity and exact before-state. The final server position was `2 / false / 1`; the stale recovery produced the same clean device state. The app-process-filtered AndroidRuntime/ReactNativeJS error check was empty at its recorded checkpoint. The first 360 dp / large-text follow-up was interrupted when the emulator command session ended with SIGTERM (143). After restarting the emulator, the selected Vietnamese samples above were completed on the same installed APK. English, 390 dp and font scale 1.0 were restored afterwards. Several automation attempts needed scrolling or corrected control targeting; only the completed, observed actions above are counted as passes.

## Existing integrated checks

Application code is unchanged from the [merged integration report](2026-12-11-pr-integration.md): mobile/backend TypeScript, Prisma validation, backend build, 192 unit tests, Android/iOS exports, fresh and historical-upgrade seed suites (588 HTTP checks each), community (232, actual local SMTP), identity (171), Tutor (166, controlled gateway), Practice (120, mobile adapter) and demo integration (83) passed. This follow-up adds a Gradle standalone APK build, install/upgrade and direct emulator checks. CI validates the documentation/evidence PR separately.

## Unperformed acceptance retained explicitly

- No physical Samsung or native iOS run. The owner's decision ends the physical Android gate for this pass; iOS export remains only a bundle check.
- No full 117-primary + 209-supporting + 7-variant visual/control review. The manifest remains at its existing 8 primary and 14 supporting passes; 109 primary, 195 supporting and 7 variants are pending. This pass does not relabel those rows.
- Microphone/audio fidelity, file-provider/share, TalkBack, every permission/error variant, two native devices and every CTA were not exhaustively retested on this APK. Existing API/unit evidence does not stand in for those native cases.
- External live Tutor inference and comprehensive matched Figma overlays are unverified here. Demo signing and loopback-through-ADB API configuration are appropriate only for this local emulator artifact.

Issue closure follows the owner's instruction to stop at the emulator result, with these limits retained, rather than a claim that the original exhaustive release contract has been fulfilled.
