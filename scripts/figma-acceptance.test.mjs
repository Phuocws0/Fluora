import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import test from "node:test";

const directory = new URL("../docs/qa/", import.meta.url);
const screenManifest = JSON.parse(await readFile(new URL("2026-12-01-figma-screen-manifest.json", directory)));
const controlInventory = JSON.parse(await readFile(new URL("2026-12-02-figma-control-inventory.json", directory)));
const lessonPlayerSource = await readFile(new URL("../mobile/features/learning/player/LessonPlayerScreen.tsx", import.meta.url), "utf8");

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
  for (const id of ["VAR-147-1807", "VAR-147-1840", "VAR-147-1871", "VAR-147-2160", "VAR-147-2192"]) {
    const variant = variants.get(id);
    assert.equal(variant.capabilityStatus, "blocked", id);
    assert.equal(variant.field, null, id);
    assert.equal(variant.capabilityBinding, null, id);
  }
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
