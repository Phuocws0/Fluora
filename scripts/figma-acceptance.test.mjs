import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const directory = new URL("../docs/qa/", import.meta.url);
const screenManifest = JSON.parse(await readFile(new URL("2026-12-01-figma-screen-manifest.json", directory)));
const controlInventory = JSON.parse(await readFile(new URL("2026-12-02-figma-control-inventory.json", directory)));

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
