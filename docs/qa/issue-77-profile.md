# #77 profile and settings review

Reviewed on 2026-12-08. The table covers the twelve primary issue references. Visual comparison at 390×844 and 360dp with large text remains pending for every row. HTTP checks exercise the backend and database. Client unit tests exercise logic with native adapters simulated where applicable.

| Figma reference | Implemented path and behavior | Evidence and open checks |
|---|---|---|
| 41 Edit profile | Edit name, username, bio and avatar URL. PATCH sends edited fields. Cancel restores the loaded values. Profile displays the saved companion from the same catalog as onboarding. | Identity suite reads the edited profile after process restart and checks account isolation. Device input, drafts and avatar rendering await review. |
| 43 Settings | Profile opens account preferences, daily goals, help, security and reset. Reset asks for confirmation. | Identity suite verifies restored defaults and retained onboarding data. Navigation guard tests cover keeping and discarding drafts. |
| 44 Notifications | Daily reminder/time/zone, friend activity, promotional news and weekly summary email map to distinct fields. Reminder delivery also respects the inbox reminder toggle. Device push is unavailable. | Identity validates settings. Community checks in-app delivery, deduplication and an actual local Mailpit SMTP submission, opt-out, failure and retry. |
| 45 Accessibility | Text size feeds lesson typography. Captions feed audio prompts. Reduced motion feeds lesson visuals and preference-aware modals. | Unit checks cover typography and related behavior. Native screen-reader and OS font-scale checks remain open. |
| 46 Privacy | Store/share rows explain progress audience, device-only voice and Tutor retention. Chat history, same-chat personalization and personal details have separate controls. | Two-account identity/community checks and Tutor outbound-consent matrix. No external voice upload or device push is offered. |
| 47 Help | EN/VI article search, category filter, expandable articles and links to the account's support requests. | Code review of localized search, expanded state and navigation. HTTP coverage of the owned list. Native EN/VI layout remains open. |
| 48 Contact support | Create, view, edit or cancel a ticket. Attach, replace or remove an image, or paste a reference. Full attachments load on detail/edit. | Identity checks owned and foreign access, persisted evidence and clearing an attachment. Unit tests cover denial messages and size limits. Native camera, gallery permissions and picker-cache cleanup require a device. |
| 52 Account security | Confirm password change and revoke other sessions. Confirm sign-out. Account deletion requires matching email and confirmation. | Identity suite checks session expiry, revocation, password changes, token lifecycle, deletion and account isolation. |
| 89 Low bandwidth | Completed offline packages supply actual stored byte counts. Data saver defaults downloads to text first. Remote lesson audio waits for a learner request, with readable prompt text. | Unit cases cover completed, partial, failed and cancelled byte counters, per-source network opt-in and local files. Network savings are unmeasured. |
| 90 Wellbeing | A monotonic clock accumulates foreground time, stops in the background and resets for a new account or interval. The reminder can scroll at large font scales. | Unit tests cover partial ticks, background/resume, disabled timer and account changes. Actual device backgrounding and modal layout remain open. |
| 146 Focus | Persisted focus mode removes player utility controls and suppresses animated feedback. | Source review of lesson player and waveform consumers and HTTP settings round-trip. Native comparison remains open. |
| 147 Large type | Preview, persisted size and real lesson text support default, large and extra-large sizes. | Unit checks cover 100%, 120% and 140%. EN/VI wrapping at both requested viewports remains open. |

## Supporting states and switches

Profile aliases 61–63 cover the profile, edit form and companion selection. Aliases 65–72 cover daily goal, settings, notification, accessibility, privacy, help, contact and sent confirmation. Aliases 86–90 cover security, password, sign-out, learner profile and learning preferences. Draft 149/150 use the low-bandwidth and timer screens. Both export-preview references use the export confirmation modal. The request-sent state and sign-out confirmation map to the support and security flows. The seven switch variants correspond to daily reminder, friend activity, promotional news, weekly summary, saved Tutor history, personalization and personal details. Each still needs its own device capture or verified visual alias.

Export request, status, download, cancellation and foreign-account denial are covered by the identity HTTP suite. The download test checks the account's domain collections and exclusion of authentication material. Client tests cover temporary-file removal on success, failed writes and failed sharing, plus cleanup-error reporting. Native share sheet behavior and file access on device remain open.

## Verification

- TypeScript for mobile and backend, backend build, Android Expo export, and 140 unit checks.
- Identity/settings/support/export: 171 HTTP checks on isolated PostgreSQL, including backend restart.
- Community/notifications: 212 HTTP checks plus local SMTP, deduplication, provider absence and retry.
- Tutor: 146 HTTP checks and a controlled gateway inspecting outbound consent. The run used Node's tsx import hook for seeding because the tsx CLI's local IPC socket was unavailable.
- No native keyboard, picker, sharing, screen-reader or visual acceptance was inferred from the Android export. Release sign-off and PR merge remain separate.
