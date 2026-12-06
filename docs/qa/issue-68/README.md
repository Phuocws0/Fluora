# Issue #68 course catalog, syllabus and selection evidence

The [Figma exports](figma/) include the eight primary Page 09 frames, the Page 10 and DRAFT references, and six unavailable-language overlays. The paired Page 09 and Page 10 exports for Japanese, Korean and French are byte-identical. The manifest retains the existing shared-footer evidence for Learning Home.

The catalog uses the published course titles, levels, unit/lesson counts and availability. The Work Ready fixture uses the frame's three weekly deliverables linked to four existing lessons from Confident Communication. The comparison screen includes the approved selection controls per path. Search opens a matching lesson from the actual response. Captures should use the corresponding seeded course and note the dynamic text, count, and control differences.

## Plan review

- Issue blockers #66 and #79 are closed. The implementation uses the merged enrollment and syllabus APIs.
- The Plan omitted a three-week demo fixture. Work Ready is seeded with a stable slug and links to lessons in its own course.
- The Figma language previews say **Back to courses**. The button and Android Back close the overlay. A published language uses its catalog course cards.
- Read saved selection from Home before displaying the selected state. The compare route preserves the syllabus back stack when returning to the same path.
- Enroll the second test account after asserting the existing empty account export. Re-login to both accounts after the backend restart and check their independent selections.

## Evidence

| Coverage | Evidence |
| --- | --- |
| Figma reference exports | Primary frames and supporting references collected from the Figma connector |
| 390×844 Android captures | [Home before selection](app/home.png), [catalog](app/catalog-390-en.png), [English Foundations overview](app/course-english-390.png), [Work Ready syllabus](app/syllabus-work-ready-390-en.png), [path comparison](app/compare-390-en.png), [comparison result and choose controls](app/compare-result-390-en.png), [saved Everyday English syllabus](app/saved-syllabus.png), and [Home after selection](app/home-selected-390-en.png). Captured from BlueStacks 5 / Android 9 / Expo Go 58.0.6 at 585×1266 px, 240 dpi (390×844 dp). |
| 360dp / large-type capture | [Selected Everyday English syllabus](app/syllabus-everyday-360-large-en.png), captured at 540×1266 px, 240 dpi (360×844 dp), system font scale 1.3. This is a layout/large-type check, not a pixel comparison against a 390dp frame. Further 360dp routes remain pending because BlueStacks stopped applying touch input after the display override. |
| Matched overlays | [P09-10 catalog](overlay/P09-10-overlay.png), [P09-11 course overview](overlay/P09-11-overlay.png), [P09-91 Work Ready syllabus](overlay/P09-91-overlay.png), and [P09-93 compare/choose](overlay/P09-93-overlay.png). Each app capture was scaled from 585×1266 to the Figma frame's 390×844 for a 50% blend. Dynamic course/path titles, lesson counts, content, selected state, and device chrome are not pixel-parity claims. |
| Native CTA checks | Passed: Home `Browse courses` opened `/courses`; `Explore English` opened the published English Foundations course; syllabus `Compare learning paths` opened `/learning-paths`; selecting Everyday English returned to its syllabus with `Selected`. A fresh login and API check showed Linh's enrollment `selected=true`, `pathId=46f594cc-02bb-463c-8c6d-4e6230a47e22`, and `available=true`. After backend restart, health stayed OK, re-login succeeded, and both `/api/enrollments` and `/api/home` retained the path. The Profile → App language settings tree exposed English/Vietnamese options; choosing Vietnamese updated the settings API, then the fixture was restored to English. |
| Remaining native CTA coverage | Pending: each catalog card and both units/lessons; Japanese/Korean/French overlays and dismissal/Android Back; visual Vietnamese captures; search filter/clear/first-result; compare/syllabus Android Back; Home unavailable fallback; account B unchanged in the UI; and additional 360dp large-type routes. The screenshot surface stayed on an old Home frame while accessibility content changed; after reboot, ADB remained offline, so no Vietnamese visual evidence is claimed. API isolation/restart/delete fallbacks are covered by the isolated `test:seed` suite from Task 10. |
| Reviewer approval | Pending. Manifest acceptance remains `pending`; captures and overlays are evidence for review, not sign-off. |

The runtime used the local `fluora_demo` database on the task's PostgreSQL port; `db:deploy` had no pending migrations and the documented idempotent demo seed completed. No presenter database reset or schema/API migration occurred. Figma references were already available in the feature branch, so no Figma export blocker remains. Visual review and the pending native flows still prevent issue acceptance/closure.
