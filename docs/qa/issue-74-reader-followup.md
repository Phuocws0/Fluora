# Reader acceptance after PR #91

## Tested on the follow-up branch

The offline unit suite exercises text-only and media packages, progress callbacks, interrupted jobs, cancellation, retry, missing media, a missing content file, wrong owner/story, incompatible package version, and clearing a damaged index. It also exercises account-scoped access and logout of the cached session. Files and transfer callbacks are simulated. The Android export compiles the bundle. Neither check launches an installed APK.

## Native evidence still to collect

Use two disposable learners A and B, a published article and a dialogue, and a fixture with a downloadable media URL. Record the commit, APK SHA-256, API base URL, fixture IDs, device, language, font scale and network state. Use the same story and paragraph for the comparison pair. Record missing fixtures as blocked.

| Case | Actions and observations to record |
|---|---|
| Layout | At 390×844 and 360dp with large text, capture library/featured (294:6460), reader/dictionary/bookmarks (294:6508), downloads (294:6596), path (294:8840), article (264:2932), comprehension/evidence (264:3029) and dialogue (264:3448). Repeat supporting nodes 294:10795, 262:3124, 262:3154, 262:3211, 262:3242 and 264:2991. Export the matching Figma frame; align content bounds and overlay. Record clipped CTAs, text or spacing differences, fix and recapture. |
| Online reader | Open A's article; select an answer and a paragraph, then change the answer. Evidence must clear. Reflection shows no grade. Open the graded link, compare the submitted exercise ID to the story payload, and check Back returns to that story. Disconnect with an uncached story and retry after reconnecting. |
| Offline cold start | On an installed release APK with bundled JS, download text and media variants while online. Save a nonzero paragraph, force-stop, switch to airplane mode, and relaunch from the launcher without Metro. Record the restored story, paragraph, media/voice availability and disabled graded action. |
| Sync and conflict | Change the offline paragraph; restart; reconnect and tap Sync. Repeat with pending reset. Capture DB before and after. Also modify server progress from another client before syncing, and compare with the conflict semantics agreed in #80. |
| Storage | Capture queue → downloading → ready, bytes and progress. Interrupt during media transfer, restart, retry, cancel and remove. Test a removed file, incompatible package, storage write failure and unavailable speech voice; check the failure message, text fallback and retry. |
| Isolation | Log out A, sign in B and repeat the offline restart. B must never see A's files, drafts, position or bookmarks. Compare XP/answer counts before and after offline reading. |

On Windows, capture the device screen without PowerShell text redirection:

```powershell
adb shell am force-stop com.fluora.mobile
# Enable airplane mode on the device, then launch the installed Fluora app.
adb shell monkey -p com.fluora.mobile 1
adb shell screencap -p /sdcard/reader.png
adb pull /sdcard/reader.png .\reader.png
```

Use the current schema to inspect the same learner and story at each checkpoint. Bind the fixture IDs to the two query parameters.

```sql
SELECT s.id, s."updatedAt", s.content->'challenge' AS challenge,
       p.position, p.completed, p."updatedAt" AS progress_updated
FROM stories s LEFT JOIN reading_progress p
  ON p."storyId" = s.id AND p."userId" = $1
WHERE s.id = $2;
```

Record final content revision/evidence identifiers from the published #80 contract when available. Keep #74 open until the native, database and design evidence is attached and discrepancies are resolved.
