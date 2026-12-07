# Issue 74 · Reader and offline acceptance

Branch base on 2026-12-07: main at 33358782, with reader commits c324f1c and 19d5dcd. The archived issue baseline is 7f37e273. Use Refs #74 until native and visual sign-off.

## Visual reference

These PNGs are design exports, 390 × 844. Four pairs of Figma exports produced identical PNG bytes. This maps design aliases only. App captures and overlays are pending for every row.

| State | Figma node | Reference / supporting alias |
| --- | --- | --- |
| Demo 25 · Story library | 294:6460 | [Library](figma/library.png) · Demo 41, 262:3124 identical |
| Demo 26 · Story reader | 294:6508 | [Reader](figma/reader.png) · Demo 42, 262:3154 identical |
| Demo 28 · Downloads | 294:6596 | [Downloads](figma/downloads.png) · Demo 44, 262:3211 identical |
| Demo 72 · Reading path | 294:8840 | [Path](figma/path.png) · Draft 123, 264:2991 identical |
| Draft 121 · Article reader | 264:2932 | [Article](figma/article.png) |
| Draft 124 · Comprehension tree | 264:3029 | [Tree](figma/tree.png) |
| Draft 133 · Dialogue comic | 264:3448 | [Dialogue](figma/dialogue.png) |
| State · Download complete | 294:10795 | [Completed download](figma/ready.png) |
| Demo 45 · Download complete | 262:3242 | [Separate reference](figma/demo45.png) · mascot differs |

## Verified on the branch

Node 24.22.3, PostgreSQL 19.0, synthetic accounts and disposable database. The tests create and migrate their own database and remove it afterward.

| Check | Observed |
| --- | --- |
| npm run typecheck and npm run build | Mobile/backend typecheck and backend build pass |
| npm run test:unit after backend build | 93 passed. Transfer and filesystem failures were injected in the offline runtime. |
| FLUORA_TEST_CONSUMERS=1 npm run test:seed | Full acceptance 327 HTTP checks, Practice mobile service 59 HTTP checks, demo integration 83 HTTP checks. Comprehension checked against the stored assessment and version. |
| Reading persistence | PUT position 1 with account A, restart backend, A reads 1 and B reads null. Direct SQL verifies one matching row for A only. DELETE removes that row. |
| npm run check:mobile | Android Hermes JS export succeeds. |

## Phone and visual evidence still required

Use a release APK built from the reviewed commit with scripts/build-demo-apk.sh and a backend URL reachable from the phone. Record the source SHA, APK SHA-256, OS/device, locale, viewport, font scale, account labels and story ID/version. Avoid recording credentials or tokens.

| Pending run | Observation to capture |
| --- | --- |
| Network failure opening online | Open an uncached story with its API unreachable. Verify the error, retry and downloads action. Repeat with a downloaded copy of the same ID. |
| Downloaded text only | Record the queue, real bytes, ready and local reopen. Verify through request logging that no remote media is loaded. Dictionary, bookmarks and grading require connectivity. |
| Downloaded media | Use an item with actual media. Record playback without network, interrupt a transfer, cancel/retry/remove and compare the remaining bytes. Try missing TTS voice, denied storage and insufficient space. |
| Kill + airplane cold start | Complete a download, force-stop, enable airplane mode, unplug USB and launch the bundled app. Read and save/reset offline. Record pending state, kill/reopen again, then reconnect and explicitly sync. |
| Ownership and conflict | Before and after sync, check the same story in reading_progress for A and B. Verify offline work awards no XP, B cannot open A’s local copy after logout, and stale-version sync offers server restore. |
| Visual and navigation | Match fixture and language in Figma and app. Capture every row above and overlays at 390×844, then 360dp with large font. Verify routing, target story/exercise, loading, validation and error actions against the API. Record each difference and its disposition. |

APK installation, physical-device video, request trace from that device, before/after reconnect SQL and app/Figma diffs are pending. The physical offline sync path is separate from the HTTP persistence test above.
