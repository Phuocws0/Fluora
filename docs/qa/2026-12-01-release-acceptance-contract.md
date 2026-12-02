# Fluora Figma release baseline

Issue [#66](https://github.com/Phuocws0/Fluora/issues/66) uses the [E-learning platform](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform) file. The original app baseline is `7f37e273b7ffda1e7a336a558c038fede44971ff`. The PR commit identifies the candidate source. The project file, node IDs, prototype reactions and six reference PNGs were read on 2026-12-02. The live Figma URL can change. The captures and inventories are preserved in Git, and the immutable Figma version ID is pending.

## Inventory and evidence

- The [screen manifest](2026-12-01-figma-screen-manifest.json) tracks 100 Page 09 frames, 17 promoted Page 10 concepts, 209 supporting references, seven named switch targets and three Figma documentation frames. A row's ID is its test case ID. Use its node in the project file URL to reopen the reference. Existing route/fixture mappings identify where to begin; `baseline` records the starting audit and `acceptance` records the new verification result. `prototypeFooter` records whether the frame contains the Figma Bottom navigation layer.
- Each supporting row has its own test case. `relatedPrimary` identifies the closest named primary row for comparison. An exact alias requires evidence of the same visible state and reviewed behavior. A missing route, fixture or link needs a mapping from the owning issue.
- The [control inventory](2026-12-02-figma-control-inventory.json) records prototype reactions and named control layers for the 333 release rows. Join `row` with the screen manifest for the frontend owner and use `row/node` as the default control test case ID. Controls with `contract` document the implemented action, data operation, permission and state behavior. The remaining controls need a domain mapping, including non-linked inputs, tabs, switches, drag gestures and the product-approved CRUD controls.
- The shared footer uses local 1×, 2× and 3× raster exports of the original five 20 dp Figma glyphs. Learn and the connection error resolve to identical glyphs. The original Figma 18 dp loading indicator also ships locally. The asset slot, color, Nunito weights, 24 dp gutter, 20 dp footer corners, and 16 dp button corners come from the reference.
- The baseline references for the five tabs and the connection error are in [the capture folder](assets/issue-66/). Only design-side captures are indexed as acceptance evidence. Record the installed build SHA and version, Android API and device, viewport, language, fixture, app PNG, aligned region overlay or diff, observed result and reviewer for each handoff. Match the design content before comparing. For adaptive content, record the exception code and the affected region.

## Connection and navigation acceptance

| Case | Expected behavior |
| --- | --- |
| F66-BACK | Open Profile from another tab, trigger a transport failure, then use the visible back control and Android Back in separate runs. Both return through navigation history. Direct Profile entry falls back to Learn through its visible back button. |
| F66-RETRY | With a signed-in learner, interrupt API transport and open Profile. Retry disables the action while `GET /api/users/me` is pending. Continued transport failure keeps the state open. Restoring the API and retrying leads to Learn. Repeat with a 401 or a service HTTP failure to exercise the regular session/error handling. |
| F66-OFFLINE | Download English Foundations before interrupting transport. From the error state, open Downloads and open a cached lesson. Repeat with an empty library. Check that the download list is account-scoped and that local practice gives no XP until answers are submitted online. |
| F66-TAB-* | Check Learn → Practice → Tutor → League → Profile from both the tab roots and applicable detail screens. Check the selected tab, label/icon order and stack back. Open a keyboard in Tutor and an editor, confirm the footer hides, then dismiss the keyboard and confirm it returns. |
| F66-LAYOUT | Capture 390×844 dp with matching English fixture and compare footer, button, font and spacing regions. Repeat at 360 dp and OS large text. Confirm focus order, visible translated labels and reachable page actions. |

The primary Android target is the API 35 Android 15 emulator from the project QA baseline, with 390×844 dp for evidence and 360 dp plus large text for the secondary pass. A preview candidate is a standalone Android release-variant APK with bundled JS and a reachable QA backend. Release sign-off records the signed APK filename, version, commit and SHA-256. Android device acceptance, preview/release build evidence and subsequent native iOS acceptance are pending.

## Decision register v1

| ID | Decision | Source or review state |
| --- | --- | --- |
| D66-01 | Render real learner metrics and derived XP. Keep the native status and navigation bars out of the geometry verdict. | Approved in [#65](https://github.com/Phuocws0/Fluora/issues/65) and [#66](https://github.com/Phuocws0/Fluora/issues/66). |
| D66-02 | Keep the release sign-in paths email-only, with local verification behavior. | Approved in [#65](https://github.com/Phuocws0/Fluora/issues/65) and [#66](https://github.com/Phuocws0/Fluora/issues/66). |
| D66-03 | Keep CEFR A1–C2 and omit invented hearts. | Approved in [#66](https://github.com/Phuocws0/Fluora/issues/66). |
| D66-04 | Respect device text scaling, safe area, minimum touch targets and screen-reader state. | Approved accessibility exception in [#66](https://github.com/Phuocws0/Fluora/issues/66). |
| D66-05 | Replace the design's offline progress promise with “Reconnect to submit answers and earn XP.” Downloaded lessons support local ungraded practice. | Pending product wording review. The current behavior is documented in [API.md](../API.md) and exercised by the offline player. [Figma reference](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=262-4187). |
| D66-06 | Retry performs a profile fetch before the prototype's Learn transition. The button shows the shared loading state, and errors keep their normal recovery paths. | Pending native verification. [Prototype node](https://www.figma.com/design/ZGJJl1q76qBTQISybYYJDb/E-learning-platform?node-id=262-4197). |
| D66-07 | The native lesson player keeps its existing exit/back flow. The six Page 09 exercise frames show a footer that is currently absent in the player. | Pending product decision in [#69](https://github.com/Phuocws0/Fluora/issues/69), including the effect on an in-progress attempt. |

## Tool and build evidence

The Figma plugin catalog and dependency manifest report the plugin installed and enabled. The Codex CLI lists the Figma MCP server as enabled with OAuth. MCP authenticated successfully and returned Page 09, Page 10, individual component variants, design context, prototype reactions and 390×844 captures. The separate ChatGPT app permission lookup reported the Figma app as uninstalled. This discrepancy leaves that permission surface unverified. The working Codex MCP connection supplied the design evidence.

Backend build, workspace type checking, Prisma validation, Android JS/assets export, 56 Practice HTTP checks and 139 seeded HTTP checks passed against isolated local PostgreSQL. The Windows seed run used the Node npm CLI entry point for its child process. Both temporary test databases were isolated from ordinary app data. The regression suite checks the inventory counts, reference dimensions and source associations. All 37 Node regression tests passed. A supplemental browser smoke verified the five tab destinations, selected accessibility state and footer geometry at 390×844 and 360×844 CSS pixels. The current host has no reachable Android SDK/ADB target for native capture. App PNGs, overlay verdicts, keyboard and viewport tests on native hardware, and domain-level sign-off remain pending.
