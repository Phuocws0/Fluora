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
- Android hardware Back from an active lesson opens the explicit “Exit lesson?” confirmation after the new `BackHandler` guard. The screen back action remains available.
- The neutral answer-feedback CTA now uses white text on its dark surface; this fixes the previously unreadable Continue label.
- Tapping Tutor's focused composer reached a React Native text input, but LDPlayer did not render the selected keyboard surface. Android reported `Failed to create surface control for Window{... InputMethod}`. Keyboard resize/hide behavior therefore remains unverified on this emulator; the attempted capture is not treated as pass evidence.
- Acceptance is pinned to Android 9 / API 28 at 390×844 dp. API 35 is not required by Issue #66; the separate standalone APK requirement remains in #85.

## Caveats and follow-up

- This is an Expo Go development-session smoke check, not a standalone APK install or release build.
- LDPlayer's software keyboard surface failed to appear, so keyboard/footer resize evidence is pending a functioning IME surface. Large system text at 360 dp and the complete offline exercise completion/no-XP path still need runtime evidence.
- No app-to-Figma overlay has been recorded yet. Design-side Figma PNGs remain separate from emulator captures so the content-addressed design snapshot stays reproducible.
- The native Figma version UUID remains unavailable from the connected MCP; the contract retains the content-addressed SHA-256 evidence snapshot and explicitly does not label it a native version ID.
- Captured prototype reaction payload values are unavailable for 739 `SET_VARIABLE`, 47 `CONDITIONAL`, 12 `SET_VARIABLE_MODE`, and 11 `URL` action instances. Each affected control is tied to its owning issue and recorded as unresolved; no product field or endpoint is inferred.
- The offline bottom connection-loss panel is distinct from the fixed lesson banner; its visual treatment remains for follow-up review.
- LDPlayer was set to 390×844 dp / 160 dpi for this contract. Its original physical display values were 1600×900 pixels and density 240.
