# Issue #66 LDPlayer smoke check

Date: 2026-12-02 (Asia/Saigon)

## Setup

- LDPlayer 9.5.48.0, instance 0; Android 9 / API 28 / x86_64.
- ADB serial: `127.0.0.1:5555` (LDPlayer also exposed `emulator-5554`; checks used the explicit LDPlayer serial).
- Expo Go 58.0.6 installed from the official Expo release asset after verifying the published SHA-256.
- Dev app served by Expo Go from the Issue #66 branch. The seeded QA API and isolated PostgreSQL database were used; the demo account was not changed.
- Emulator viewport was temporarily set to 390×844dp to match the mobile design reference.

## Observed

- ADB connected and Expo Go opened the Fluora bundle.
- Demo sign-in and Learning Home loaded from the API. Learn, Practice, Tutor, League, and Profile tab destinations rendered.
- Starting the first A1 lesson rendered the exercise and answer choices.
- With the API stopped, the exercise displayed the offline notice. The notice now places reconnect guidance on its own line below the message; the reconnect action has a 44dp minimum height. Screenshot: [offline lesson](assets/issue-66-ldplayer/ldplayer-api28-offline-lesson.png).
- Basic Android system Back behavior from Downloads had previously returned to the originating Profile error state, and the screen back action returned to Learn.

## Caveats and follow-up

- This is an Expo Go development-session smoke check, not a standalone APK install or release build.
- API 28 does not satisfy the project's Android 15 / API 35 acceptance target. No Figma overlay comparison was performed.
- Keyboard, increased system font scale, and the complete offline exercise completion/no-XP flow were not rechecked in this session.
- During the offline capture, a separate bottom connection-loss panel was also visible. Its appearance/placement is distinct from the fixed lesson banner and remains for follow-up review.
- Restore LDPlayer's original display settings after QA; its previous values were 1600×900 pixels and density 240.
