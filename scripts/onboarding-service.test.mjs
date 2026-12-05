import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import ts from "typescript";

async function loadService() {
  const source = await readFile(new URL("../mobile/features/onboarding/onboarding.service.ts", import.meta.url), "utf8");
  const context = vm.createContext({});
  const requests = [];
  const mod = new vm.SourceTextModule(ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText, { context });
  await mod.link(path => {
    assert.equal(path, "../../services/api");
    return new vm.SyntheticModule(["getJson", "patchJson", "postJson"], function () {
      this.setExport("getJson", async (...args) => { requests.push(["get", ...args]); return { version: 2, submissionId: "placement-run" }; });
      this.setExport("patchJson", async (...args) => { requests.push(["patch", ...args]); return {}; });
      this.setExport("postJson", async (...args) => { requests.push(["post", ...args]); return { attemptId: "saved-run", level: "A2", skillBaseline: [] }; });
    }, { context });
  });
  await mod.evaluate();
  return { service: mod.namespace, requests };
}

test("placement requests keep the selected bank version through fetch and attempt submission", async () => {
  const { service, requests } = await loadService();
  await service.getPlacementQuestions(2);
  await service.submitPlacementAttempt([{ questionId: "grammar-v2-1", optionId: "b" }], "placement-run", "session-a", 2);

  assert.deepEqual(JSON.parse(JSON.stringify(requests)), [
    ["get", "/placement/questions?version=2"],
    ["post", "/placement/attempts", {
      answers: [{ questionId: "grammar-v2-1", optionId: "b" }],
      submissionId: "placement-run",
      questionSetVersion: 2,
    }, null, "session-a"],
  ]);
});
