# Issue #66 BlueStacks smoke record

Date: 2026-12-02. This is an emulator smoke report, not a full-screen Figma sign-off or standalone APK acceptance.

## Device and build

- BlueStacks 5.22.296.1002; Android 9 / API 28; model profile `SM_G998B` (`p3sxxx`); Android build `G998BXXU4BULF`.
- ADB serial `127.0.0.1:5555` (the attached `emulator-5554` endpoint reported the same device profile).
- Physical display 540×960 px, 240 dpi = 360×640 dp. Design-comparison override: 585×1266 px = 390×844 dp. System font scale restored to 1.0 after the 1.3 pass.
- Expo Go 58.0.6 / SDK 58.0.0. The downloaded APK's SHA-256 was verified before installation: `d15a4e02fc97ac4d86b8bfa4bde9dad377359fa26a42f40ff84a1f718bd70fb8`.
- App screens used the signed-in Minh demo fixture. A local QA backend was connected over ADB reverse for online data and recovery checks.

## Observed flows

| Check | Result | Evidence / limit |
| --- | --- | --- |
| Learn, Practice, Tutor, League, Profile roots | Pass | Each tab rendered in Expo Go. Six named screenshots are linked from the Figma manifest; normalized images are 390×844 px with raw 585×1266 px captures retained. |
| Android keyboard in Tutor | Pass | LatinIME appeared with Tutor composer and Send reachable; bottom tabs hid while the keyboard was shown and returned after Android Back dismissed it. See [keyboard capture](assets/issue-66-bluestacks/bluestacks-api28-tutor-keyboard-390x844.png). |
| Android Back during lesson | Pass | Hardware Back opened the explicit “Exit lesson?” confirmation; “Keep practicing” and “Exit” were available. See [lesson Back capture](assets/issue-66-bluestacks/bluestacks-api28-lesson-back-390x844.png). |
| Large text / wrapping | Pass for the Profile statistic card | At font scale 1.3 on the physical 360×640 dp viewport, “2 days” wraps and the “Current streak” caption remains visible after the card changed from fixed `height` to `minHeight` plus vertical padding. See [large-text capture](assets/issue-66-bluestacks/bluestacks-api28-profile-large-360x640-font1.3.png). Broader large-text review remains pending. |
| 360 dp layout | Smoke pass | The device's actual physical viewport is 360 dp wide. The screen remains scrollable; this is not a full layout/accessibility review. |
| Connection failure and Retry | Pass | With the API unavailable, Profile showed its connection state and Retry kept it available. Restoring the API and retrying returned to Learning Home. |
| Offline answer with no cached lesson | Expected transport-error state | The answer was not submitted or graded and earned no XP. Because the opened lesson was not cached, this does not verify the cached-offline lesson copy/practice flow. |
| Footer visual comparison | Partial | Six 354×70 px overlays compare only the shared footer. They are not whole-screen parity approval. |

## Implementation change

`mobile/app/(tabs)/profile.tsx` now lets statistic cards expand when accessibility text wraps a value, while preserving an 82 dp minimum. A focused regression in `scripts/figma-acceptance.test.mjs` guards against returning to a fixed 82 dp height.

## Evidence limitations and remaining acceptance

- BlueStacks' on-screen control/performance overlay and Expo Go developer launcher appear in captured app images. They do not overlap the footer crop used by the overlays; the full app screenshots are therefore retained as observed evidence but not claimed as clean visual sign-off.
- Captures are from Minh's demo account. Since the overlays compare only user-independent footer navigation, account-specific body values are outside the comparison.
- The app screenshot set covers five roots and the Profile connection error, not every manifest row or every 2,291 control. Runtime acceptance remains pending for the unvisited cases.
- The exact native Figma version UUID remains unavailable from the connected MCP. The checked-in capture SHA is content-addressed evidence, not a native Figma version ID.
- Full 360 dp and large-text visual review, all-row visual differences, remaining runtime control tests, and standalone APK checks remain open (APK is tracked under #85).

## Downloaded lesson retest

On the 360 dp BlueStacks viewport, Minh downloaded English Foundations to 100%. With the API reverse tunnel removed and Metro available, Open offline listed four lessons. Ordering at a café opened, retained the selected answer across Android Back and Keep practicing, and showed [local ungraded feedback](assets/issue-66-bluestacks/cached-lesson-answer.png) after Check answer. The API reverse tunnel was restored.
