import test from "node:test";
import assert from "node:assert/strict";
import { pickerErrorMessage, screenshotData, shareExport } from "../mobile/features/profile/support-files.ts";

test("picker accepts the exact attachment limit, rejects unreadable and oversized images", () => {
  const limit = 5 * 1024 * 1024;
  assert(screenshotData(Buffer.alloc(limit).toString("base64")).startsWith("data:image/jpeg;base64,"));
  assert.throws(() => screenshotData(Buffer.alloc(limit + 1).toString("base64")), /5 MB/);
  assert.throws(() => screenshotData(null), /Could not read/);
});

test("export files are removed after sharing, a partial write, or dismissal with an error", async () => {
  for (const failure of ["none", "write", "share", "delete"]) {
    let shared = false;
    const file = {
      uri: "cache/account-a/owned.json", exists: false,
      create() { this.exists = true; },
      write(text) { assert.deepEqual(JSON.parse(text), { id: "a" }); if (failure === "write") throw Error("write"); },
      delete() { if (failure === "delete") throw Error("delete"); this.exists = false; },
    };
    const operation = shareExport(file, { id: "a" }, async uri => {
      shared = true;
      assert.equal(uri, file.uri); assert.equal(file.exists, true);
      if (failure === "share") throw Error("share");
    });
    if (failure === "none") await operation;
    else await assert.rejects(operation, failure === "delete" ? /remove the temporary export/ : new RegExp(failure));
    assert.equal(file.exists, failure === "delete");
    assert.equal(shared, failure !== "write");
  }
});

test("denied photo and camera access retain actionable alternatives; launch errors remain distinct", () => {
  assert.match(pickerErrorMessage("photos", { code: "ERR_MISSING_PERMISSION" }), /Photo access was denied/);
  assert.match(pickerErrorMessage("camera", { code: "E_UNAUTHORIZED" }), /Camera access was denied/);
  assert.match(pickerErrorMessage("photos", new Error("picker failed")), /Could not open your photos/);
});
