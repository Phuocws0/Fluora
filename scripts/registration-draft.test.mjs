import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

async function loadDraftStore(records) {
  const source = await readFile(new URL("../mobile/features/auth/registration-draft.ts", import.meta.url), "utf8");
  const context = vm.createContext({});
  const module = new vm.SourceTextModule(ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText, { context });
  await module.link((name) => {
    const exports = name === "react-native" ? { Platform: { OS: "android" } } : {
      getItemAsync: async (key) => records.get(key) ?? null,
      setItemAsync: async (key, value) => records.set(key, value),
      deleteItemAsync: async (key) => records.delete(key),
    };
    return new vm.SyntheticModule(Object.keys(exports), function () {
      for (const [key, value] of Object.entries(exports)) this.setExport(key, value);
    }, { context });
  });
  await module.evaluate();
  return module.namespace;
}

test("registration recovers only non-secret fields after remount and clears pending writes on sign-in", async () => {
  const records = new Map();
  const store = await loadDraftStore(records);
  const draft = { displayName: "Learner", email: "demo@example.test", fromOnboarding: true };
  await store.saveRegistrationDraft({ ...draft, password: "unpersisted", token: "private" });
  assert.deepEqual(JSON.parse([...records.values()][0]), draft);
  const resumed = await loadDraftStore(records);
  assert.deepEqual({ ...await resumed.loadRegistrationDraft() }, draft);
  await Promise.all([resumed.saveRegistrationDraft({ ...draft, displayName: "Updated" }), resumed.clearRegistrationDraft()]);
  assert.equal(await (await loadDraftStore(records)).loadRegistrationDraft(), null);
});
