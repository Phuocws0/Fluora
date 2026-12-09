import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import test from "node:test";

const directory = new URL("../docs/qa/", import.meta.url);
const screenManifest = JSON.parse(await readFile(new URL("2026-12-01-figma-screen-manifest.json", directory)));
const controlInventory = JSON.parse(await readFile(new URL("2026-12-02-figma-control-inventory.json", directory)));
const lessonPlayerSource = await readFile(new URL("../mobile/features/learning/player/LessonPlayerScreen.tsx", import.meta.url), "utf8");
const gardenUiSource = await readFile(new URL("../mobile/features/profile/garden-ui.tsx", import.meta.url), "utf8");
const profileScreenSource = await readFile(new URL("../mobile/app/(tabs)/profile.tsx", import.meta.url), "utf8");
const releaseAcceptanceContract = await readFile(new URL("2026-12-01-release-acceptance-contract.md", directory), "utf8");

test("Figma acceptance inventory covers every published baseline row once", () => {
  const { primary, supporting, variants, excluded, fixtures, apiGroups } = screenManifest;
  assert.equal(primary.filter(row => row.page === "09").length, 100);
  assert.equal(primary.filter(row => row.page === "10").length, 17);
  assert.equal(supporting.length, 209);
  assert.equal(variants.length, 7);
  assert.equal(excluded.length, 3);
  const rows = [...primary, ...supporting, ...variants];
  assert.equal(new Set(rows.map(row => row.id)).size, rows.length);
  assert.equal(new Set([...rows, ...excluded].map(row => row.node)).size, rows.length + excluded.length);
  assert.deepEqual(
    new Set(controlInventory.frames.map(frame => frame.row)),
    new Set(rows.map(row => row.id)),
  );
  for (const row of rows) {
    assert.ok(row.owner && row.issue, row.id);
    if (row.fixture) assert.ok(fixtures[row.fixture], row.id);
    if (row.apiGroup) assert.ok(apiGroups[row.apiGroup], row.id);
    if (row.relatedPrimary) assert.ok(primary.some(primaryRow => primaryRow.id === row.relatedPrimary), row.id);
    if (row.acceptance === "pass") {
      assert.ok(row.figmaScreenshot && row.appScreenshot && row.overlay && row.reviewer, row.id);
    }
  }
});

test("captured Figma references are 390 by 844 and linked to their own cases", async () => {
  const captures = [...screenManifest.primary, ...screenManifest.supporting].filter(row => row.figmaScreenshot);
  assert.ok(captures.some(row => row.node === "262:4187"));
  for (const row of captures) {
    const png = await readFile(new URL(row.figmaScreenshot, directory));
    assert.equal(png.toString("ascii", 12, 16), "IHDR", row.id);
    assert.equal(png.readUInt32BE(16), screenManifest.design.targetDp.width, row.id);
    assert.equal(png.readUInt32BE(20), screenManifest.design.targetDp.height, row.id);
  }
});

test("every prototype control has a domain contract without claiming runtime acceptance", () => {
  const rows = [...screenManifest.primary, ...screenManifest.supporting, ...screenManifest.variants];
  const rowsById = new Map(rows.map(row => [row.id, row]));
  const contracts = controlInventory.frames.flatMap(frame => {
    const row = rowsById.get(frame.row);
    assert.ok(row?.route, `${frame.row} has a logical route`);
    assert.ok(row?.apiGroup, `${frame.row} has an API/local domain`);
    assert.ok(row?.fixture, `${frame.row} has a reproducible fixture`);
    assert.deepEqual(controlInventory.domainContracts[row.apiGroup].apiOperations, screenManifest.apiGroups[row.apiGroup]);
    return frame.controls.map(control => {
      assert.equal(control.contract?.domain, row.apiGroup, `${frame.row}/${control.node}`);
      assert.equal(control.contract?.testCaseId, `${frame.row}/${control.node}`);
      assert.ok(control.contract.kind && control.contract.action);
      const domainContract = controlInventory.domainContracts[row.apiGroup];
      assert.ok(domainContract.apiOperations?.length || domainContract.localOperations, `${frame.row}/${control.node} operations`);
      assert.ok(domainContract.authorization && domainContract.recordRules && domainContract.stateContract, `${frame.row}/${control.node} domain rules`);
      assert.equal(control.contract.runtimeAcceptance, undefined);
      assert.equal(controlInventory.defaultStatus, "mapped-pending-runtime-acceptance");
      return control;
    });
  });
  assert.equal(contracts.length, 2291);
  assert.equal(new Set(contracts.map(control => control.contract.testCaseId)).size, contracts.length);
  assert.match(controlInventory.referenceSnapshot.id, /^fluora-figma-capture-sha256:[a-f0-9]{64}$/);
  assert.equal(controlInventory.referenceSnapshot.nativeFigmaVersionId, null);
});

test("content-addressed design capture can be reproduced from checked-in references", async () => {
  const rows = [...screenManifest.primary, ...screenManifest.supporting, ...screenManifest.variants];
  const controls = controlInventory.frames.map(frame => ({
    row: frame.row,
    node: frame.node,
    parent: frame.parent,
    controls: frame.controls.map(({ node, name, actions }) => ({ node, name, actions: actions || [] })),
  }));
  const hash = createHash("sha256");
  hash.update(JSON.stringify({
    fileKey: screenManifest.design.fileKey,
    pages: screenManifest.design.pages,
    screens: rows.map(({ id, node, name, page }) => ({ id, node, name, page })),
    controls,
  }));
  const captures = (await readdir(new URL("assets/issue-66/", directory))).sort();
  for (const filename of captures) {
    const relativePath = `docs/qa/assets/issue-66/${filename}`;
    hash.update(relativePath);
    hash.update(await readFile(new URL(`assets/issue-66/${filename}`, directory)));
  }
  assert.equal(controlInventory.referenceSnapshot.id, `fluora-figma-capture-sha256:${hash.digest("hex")}`);
  assert.equal(screenManifest.design.immutableCaptureId, controlInventory.referenceSnapshot.id);
});

test("switch contracts distinguish supported settings from unavailable capabilities", () => {
  const variants = new Map(screenManifest.variants.map(row => [row.id, row]));
  assert.equal(variants.get("VAR-147-1775").field, "reminderEnabled + reminderTime");
  assert.equal(variants.get("VAR-147-2127").field, "saveTutorHistory");
  for (const [id, field] of Object.entries({
  "VAR-147-1807": "notifyFriendActivity",
  "VAR-147-1840": "notifyPromotionalNews",
  "VAR-147-1871": "notifyWeeklySummaryEmail",
  "VAR-147-2160": "useChatsForPersonalization",
  "VAR-147-2192": "includePersonalDetails"
})) {
    const variant = variants.get(id);
    assert.equal(variant.capabilityStatus, "stored_only", id);
    assert.equal(variant.field, field, id);
    assert.equal(variant.capabilityBinding, "PATCH /api/users/me/settings", id);
  }
});

test("issue 66 native acceptance is pinned to BlueStacks Android API 28", () => {
  assert.equal(screenManifest.design.androidAcceptance.apiLevel, 28);
  assert.equal(screenManifest.design.androidAcceptance.device, "BlueStacks 5");
  assert.equal(screenManifest.design.androidAcceptance.emulatorBuild, "5.22.296.1002");
  assert.equal(screenManifest.design.androidAcceptance.androidVersion, "Android 9");
  assert.equal(screenManifest.design.androidAcceptance.runtime, "Expo Go 58.0.6");
  assert.deepEqual(screenManifest.design.androidAcceptance.physicalResolutionPx, { width: 540, height: 960 });
  assert.equal(screenManifest.design.androidAcceptance.densityDpi, 240);
  assert.deepEqual(screenManifest.design.androidAcceptance.defaultViewportDp, { width: 360, height: 640 });
  assert.deepEqual(screenManifest.design.androidAcceptance.testOverrideResolutionPx, { width: 585, height: 1266 });
  assert.equal(screenManifest.design.androidAcceptance.largeFontScale, 1.3);
  assert.match(releaseAcceptanceContract, /Issue #66's current emulator acceptance target is \*\*BlueStacks 5\.22\.296\.1002 on Android 9 \/ API 28/s);
  assert.match(releaseAcceptanceContract, /D66-09.*BlueStacks 5\.22\.296\.1002/);
  assert.doesNotMatch(releaseAcceptanceContract, /primary Android acceptance target is \*\*Android API 28 .*LDPlayer 9/);
});

test("API 28 app screenshots and footer overlays are recorded as partial evidence", async () => {
  const expected = [
    ["P09-09", "learning-home"],
    ["P09-20", "practice-hub"],
    ["P09-30", "league-overview"],
    ["P09-53", "tutor-home"],
    ["REF-262-3779", "profile-home"],
    ["REF-262-4187", "connection-error"],
  ];
  for (const [id, stem] of expected) {
    const row = [...screenManifest.primary, ...screenManifest.supporting, ...screenManifest.variants].find(item => item.id === id);
    assert.ok(row, `manifest row ${id}`);
    const evidence = row.previousEvidence?.find(item => item.issue === 66) ?? row;
    assert.equal(evidence.acceptance, "pending", `${id} full-row acceptance must not be inferred from a footer overlay`);
    assert.match(evidence.comparisonRegion, /^shared-footer-only;.*full-screen acceptance remains pending$/);
    assert.equal(evidence.appScreenshot, `assets/issue-66-bluestacks/bluestacks-api28-${stem}-390x844.png`);
    assert.equal(evidence.overlay, `assets/issue-66-bluestacks/overlay-${stem}-footer.png`);
    if (evidence !== row) {
      assert.equal(row.acceptance, "pass");
      assert.match(row.comparisonRegion, /^full-screen;/);
      assert.ok(row.reviewer && row.reviewEvidence && row.acceptanceNotes, `${id} needs a separate full-screen disposition`);
      assert.notEqual(row.appScreenshot, evidence.appScreenshot);
      assert.notEqual(row.overlay, evidence.overlay);
      const fullApp = await readFile(new URL(row.appScreenshot, directory));
      const fullOverlay = await readFile(new URL(row.overlay, directory));
      assert.deepEqual([fullApp.readUInt32BE(16), fullApp.readUInt32BE(20)], [585, 1266]);
      assert.deepEqual([fullOverlay.readUInt32BE(16), fullOverlay.readUInt32BE(20)], [390, 844]);
      assert.ok((await readFile(new URL(row.reviewEvidence, directory), "utf8")).length > 0);
    }
    const appScreenshot = await readFile(new URL(evidence.appScreenshot, directory));
    const overlay = await readFile(new URL(evidence.overlay, directory));
    assert.equal(appScreenshot.readUInt32BE(16), 390, `${id} app screenshot width`);
    assert.equal(appScreenshot.readUInt32BE(20), 844, `${id} app screenshot height`);
    assert.equal(overlay.readUInt32BE(16), 354, `${id} footer overlay width`);
    assert.equal(overlay.readUInt32BE(20), 70, `${id} footer overlay height`);
    const rawScreenshot = `assets/issue-66-bluestacks/raw-bluestacks-api28-${stem}-585x1266.png`;
    const raw = await readFile(new URL(rawScreenshot, directory));
    assert.equal(raw.toString("ascii", 12, 16), "IHDR", `${id} raw screenshot`);
    assert.equal(raw.readUInt32BE(16), 585, `${id} raw screenshot width`);
    assert.equal(raw.readUInt32BE(20), 1266, `${id} raw screenshot height`);
    assert.equal(row.overlay.startsWith("assets/issue-66/"), false, "runtime screenshots must stay outside the design hash inputs");
  }
});

test("every control records its owner, domain contract and exact prototype reactions", () => {
  const rows = [...screenManifest.primary, ...screenManifest.supporting, ...screenManifest.variants];
  const rowsById = new Map(rows.map(row => [row.id, row]));
  const controls = controlInventory.frames.flatMap(frame => {
    const row = rowsById.get(frame.row);
    return frame.controls.map(control => {
      assert.equal(control.contract.owner, row.owner, control.contract.testCaseId);
      assert.equal(control.contract.domainContractRef, row.apiGroup, control.contract.testCaseId);
      assert.ok(controlInventory.domainContracts[control.contract.domainContractRef], control.contract.testCaseId);
      assert.equal(control.contract.prototypeEffects.length, control.actions.length, control.contract.testCaseId);
      for (const [index, reaction] of control.actions.entries()) {
        const effect = control.contract.prototypeEffects[index];
        assert.equal(effect.trigger, reaction[0], control.contract.testCaseId);
        assert.equal(effect.action, reaction[1], control.contract.testCaseId);
        assert.equal(effect.targetNode, reaction[2], control.contract.testCaseId);
        if (reaction[1] === "NODE") {
          assert.ok(effect.destinationRow || controlInventory.targetNodeMetadata[reaction[2]], control.contract.testCaseId);
        }
        if (["SET_VARIABLE", "CONDITIONAL", "URL", "SET_VARIABLE_MODE"].includes(reaction[1])) {
          assert.equal(effect.payloadStatus, "captured", control.contract.testCaseId);
          assert.equal(effect.prototypeAction.type, reaction[1], control.contract.testCaseId);
        }
      }
      return control;
    });
  });
  assert.equal(controls.length, 2291);
  assert.equal(new Set(controls.map(control => control.contract.testCaseId)).size, controls.length);
});

test("profile statistic cards can grow when system font scale wraps a value", () => {
  const stat = profileScreenSource.match(/stat:\s*\{([^}]+)\}/)?.[1] ?? "";
  assert.match(stat, /minHeight:\s*82/);
  assert.match(stat, /paddingVertical:\s*10/);
  assert.doesNotMatch(stat, /(?:^|,)\s*height:\s*82(?:,|$)/);
});

test("offline lesson guidance stacks the reconnect action below its message", () => {
  assert.match(lessonPlayerSource, /offlinePractice && <View style=\{\[styles\.errorBanner,\s*styles\.offlineErrorBanner\]\}>.*<Pressable[^>]*style=\{styles\.offlineReconnect\}/);
  const banner = lessonPlayerSource.match(/offlineErrorBanner:\s*\{([^}]+)\}/)?.[1];
  const message = lessonPlayerSource.match(/offlineErrorText:\s*\{([^}]+)\}/)?.[1];
  const reconnect = lessonPlayerSource.match(/offlineReconnect:\s*\{([^}]+)\}/)?.[1];
  assert.match(banner ?? "", /flexDirection:\s*"column"/);
  assert.match(message ?? "", /flex:\s*0/);
  assert.match(reconnect ?? "", /minHeight:\s*44/);
});

test("offline lesson feedback keeps its Continue label readable on the dark action", () => {
  assert.match(lessonPlayerSource, /feedback\.isCorrect\s*\?\s*styles\.continueButtonText\s*:\s*styles\.continueButtonTextNeutral/);
  const neutralText = lessonPlayerSource.match(/continueButtonTextNeutral:\s*\{([^}]+)\}/)?.[1];
  assert.match(neutralText ?? "", /color:\s*"#fff(?:fff)?"/i);
});

test("Android hardware Back opens the lesson exit confirmation", () => {
  assert.match(lessonPlayerSource, /BackHandler\.addEventListener\("hardwareBackPress"/);
  assert.match(lessonPlayerSource, /handleExit\(\);\s*return true;/);
  assert.match(lessonPlayerSource, /subscription\.remove\(\)/);
});

test("Android keyboard resize keeps focused Tutor inputs reachable", () => {
  assert.match(gardenUiSource, /behavior=\{Platform\.OS\s*===\s*"ios"\s*\?\s*"padding"\s*:\s*"height"\}/);
});


test("issue 69 references map to the lesson and story states they represent", async () => {
  const rows = [...screenManifest.primary, ...screenManifest.supporting, ...screenManifest.variants];
  const issueRows = rows.filter(row => row.issue === 69);
  assert.equal(issueRows.length, 47);
  const rowById = new Map(rows.map(row => [row.id, row]));
  for (const id of ["P09-14", "P09-15", "P09-16", "P09-17", "P09-18", "P09-19", "P10-106", "P10-108", "P10-111", "P10-115", "P10-117", "P10-148"]) {
    assert.equal(rowById.get(id).route, "/lesson/[lessonId]", id);
  }
  assert.equal(rowById.get("P09-27").route, "/stories/[storyId]");
  assert.equal(rowById.get("REF-262-3187").relatedPrimary, "P09-27");
  assert.equal(rowById.get("REF-262-2452").route, "/lesson/[lessonId]");
  assert.match(rowById.get("REF-262-2452").open, /Start.*greeting/i);
  assert.equal(rowById.get("REF-262-2482").relatedPrimary, "P09-14");
  const introControls = controlInventory.frames.find(frame => frame.row === "REF-262-2452").controls;
  assert(introControls.some(control => control.node === "262:2463" && control.contract.destinationRows.includes("REF-262-2482")));
  for (const row of issueRows) assert.notEqual(row.acceptance, "pass", row.id);
});
