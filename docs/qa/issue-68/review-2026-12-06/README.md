# PR #99 / issue #68 review follow-up — 2026-12-06

Reviewer: Codex, acting on the owner's request to fix, verify, merge PR #99 and close #68. This is scoped acceptance of #68, not a release sign-off for #85 or a claim of identical static sample data.

## Changes reviewed

- Catalog language previews reuse `PreferenceModal`, so `reducedMotion` disables their transition. The full Figma explanation is present; outside tap, Android Back and the return button dismiss the preview. Interface copy includes Vietnamese.
- Syllabus opens with the target and three compact weekly deliverables. Each week is an accessible expandable button exposing its actual lesson links and progress. Additional workload, outcomes and enrollment controls follow the weekly overview rather than displacing it.
- Comparison retains two columns, highlights the chosen path, shows its target, and uses one fixed selection CTA. Each column opens its syllabus; `Change compared paths` exposes the comparison picker again. Selection, busy, error and retry states still use the existing enrollment API.
- Vietnamese search chips, learning toolbars and the unit-opening CTA are localized. Course and lesson content retains its stored language.

## Runtime and provenance

The follow-up used a dedicated PostgreSQL 18 container/database on loopback port 25499, backend on 4099, and Metro on 8199. It did not reset or modify the presenter database. Expo Go 58.0.6 ran on the dedicated Android 15/API 35 emulator. Physical capture sizes were 585×1266 at 240 dpi (390×844 dp) and 540×1266 at 240 dpi (360×844 dp), with OS font scale 1.0 and 1.3 respectively. The earlier author pass on BlueStacks/API 28 remains linked in the parent report; API 35 evidence supplements it. There is no standalone APK or iOS acceptance claim here.

`provenance.json` records the base commit and hashes of the four corrected source files. Captures include the native system bars and Expo developer control; those are excluded from the geometry verdict under D66-01/D66-04. Final primary captures were checked for their expected native screen markers before saving. Loading/transitional captures were replaced, not used as acceptance evidence.

## Visual disposition

The live Figma MCP supplied frames 294:9771, 294:9877 and 294:10319. The committed exports cover the other primary frames and exact aliases. The eight primary views were visually inspected against their exports; overlays are diagnostic blends, not a numerical pixel-parity assertion.

| Primary | Follow-up capture | Disposition |
| --- | --- | --- |
| P09-09 Home | [390 EN](home-selected-390-en.png), [360 VI/130%](home-360-vi-130.png) | Real learner/selected-course values replace sample metrics under D66-01. The path link and catalog/search actions expose the required live flows. |
| P09-10 catalog | [390 EN](catalog-390-en.png), [360 VI/130%](catalog-360-vi-130.png) | All three published English courses use real levels/counts. Japanese/Korean/French remain unavailable previews, not fabricated courses or lesson counts. The longer live catalog scrolls. |
| P09-11 course | [390 EN](course-a1-390-en.png), [360 VI/130%](course-a1-360-vi-130.png) | Outcomes and roadmap come from the chosen course's published paths/lessons. Additional real outcomes and enrollment/path controls scroll; no fixed sample A1–C2 roadmap or invented lesson count is used. |
| P09-12 unit catalog | [390 EN](units-390-en.png), [360 VI/130%](units-360-vi-130.png) | The two actual units determine the curved roadmap; sample units are not fabricated. Each node and the primary action open a real unit. |
| P09-13 unit | [390 EN](unit-390-en.png), [360 VI/130%](unit-360-vi-130.png) | The two actual lessons determine the cards and duration. The third sample card is omitted when no third lesson exists. |
| P09-91 syllabus | [390 EN](syllabus-saved-390-en.png), [360 VI/130%](syllabus-360-vi-130.png), [expanded week](syllabus-expanded-360-vi-130.png) | Target + three weekly rows and the fixed Compare CTA restore the frame's composition. Real lessons/progress expand within a week; required selection/course controls follow the overview. The API title is Work Ready rather than a hardcoded sample heading. |
| P09-92 search | [390 EN](search-390-en.png), [empty](search-empty-360-vi-130.png), [cafe result](search-cafe-360-vi-130.png) | Facets/counts/results reflect published content. Clear/retry/open-first controls remain explicit. Large-type chips scroll horizontally; results scroll vertically. |
| P09-93 comparison | [390 EN](compare-390-en.png), [360 VI/130%](compare-360-vi-130.png), [scrolled controls](compare-controls-360-vi-130.png) | The chosen column is mint and the primary CTA is fixed. Actual total minutes/weeks/outcomes replace sample daily estimates; this avoids inventing a daily workload. Required syllabus/picker controls remain reachable. `Selected` is expected for Linh's persisted Work Ready selection. |

The above content/length changes implement #68's explicit data-driven requirement and the already approved learner controls, rather than introducing new product decisions. Safe-area, minimum-touch-target and large-type adaptations follow D66-04. Shared footer assets/components are reused. Japanese/Korean/French have separate [390 EN](japanese-390-en.png) / [Korean](korean-390-en.png) / [French](french-390-en.png) and [360 VI](japanese-360-vi-130.png) / [Korean](korean-360-vi-130.png) / [French](french-360-vi-130.png) evidence.

The earlier blanket claim of pixel-identical aliases was checked and corrected. Decoded PNG pixels match for Page 10 catalog/unit overview and DRAFT 151–153. Page 10 Home changes the prototype-directory caption, course overview changes outcome-card spacing, and unit catalog changes number placement within the nodes. Those three supporting variants have their own Figma/app overlays and disposition in the manifest; they reuse the verified logical route, not a claim of identical Figma pixels. Page 09 wins these layout alternatives under `docs/FIGMA.md`. The prototype's directory/gallery helper is represented by the app's actual catalog/search/navigation controls rather than a new production gallery route. Overlay pairs are also compared against their own exports.

## Behavior and checks

- Workspace typecheck, backend build, 86 unit tests and Android bundle export passed. The manifest checks are included in the unit suite.
- The old Home footer-only/API 28 evidence remains in `previousEvidence` as partial/pending. The regression still verifies those original files and requires separate full-screen captures, overlay, reviewer and disposition for the superseding Home acceptance. The other five legacy footer-only rows remain pending; #68 does not promote their acceptance.
- The fresh disposable seed suite passed **323 real HTTP checks**, including repeated seeding/preservation, enrollment/path validation, two-account isolation, deletion/unpublish/empty-catalog fallback and backend restart. Its disposable database was removed by the suite.
- Native: catalog → course → units → unit; Work Ready week expansion → the actual Explaining a problem lesson; guarded Android Back; compare → choose Work Ready → saved syllabus → Home; direct course selection → English Foundations; syllabus path selection → Work Ready again; view-syllabus/back; selection changes update the fixed comparison CTA; search B1 + 8 minutes → empty → clear → cafe → the actual coffee lesson. The earlier author evidence additionally covers A2 and the unavailable-selection Home state.
- Linh's native selection and settings were read back using fresh API logins; Minh retained zero selected enrollments. [Before restart](account-selection.json), [after backend process restart](account-selection-after-restart.json), and [direct course selection](course-selection.json) record the assertions without bearer tokens. The final fixture is restored to Work Ready and English.
- Reduced motion was enabled/saved through Settings and confirmed by the API. All three previews opened at 360dp/130% with that preference enabled. Japanese outside tap, Korean Android Back, and French's return button restored the catalog. English/Vietnamese were saved through the UI; the last repeated capture setup used the settings API to switch the dedicated QA fixture's locale, then the emulator reloaded the account settings.
- The dedicated backend was stopped while opening the unit catalog. [Unavailable](api-unavailable-360-vi-130.png) showed a translated connection error and Retry. After restarting the backend, Retry [recovered the units](units-recovered-360-vi-130.png); fresh-login assertions confirmed the selection survived. The final app-process ReactNativeJS/AndroidRuntime error query was empty (Expo Go PID 3878).
- Two diagnostic UIAutomator processes (PIDs 8223/8253) failed with `UiAutomationService already registered` when dumps overlapped. These were automation-process failures, not Fluora crashes. Capture work was serialized/retried and the final expected-screen captures succeeded. The device-wide crash buffer therefore contains those diagnostic errors; it is not claimed to be empty.

Scope review is complete. Merge and successful CI on the resulting `main` commit remain the final closure gate; #85's standalone build/full-application release acceptance remains separate.
