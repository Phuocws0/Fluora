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
| App captures and overlays | Pending. BlueStacks is reachable at 390×844 and font scale 1.0. Expo Go opened the existing onboarding screen, then returned to the launcher on Back before the learning flow could be captured. |
| Live CTA matrix | Pending on Android for Learn → catalog, every course and unit, unavailable overlay dismissal, syllabus lesson/progress, compare/save/back, Home fallback, and search/filter/clear/open |
| Reviewer approval | Pending. Manifest acceptance remains pending. |

BlueStacks ADB connected during follow-up, but Expo Go did not remain in the app flow long enough to capture a learning screen. API/database runtime setup also remains pending, so no CTA is recorded as tested on-device.
