import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

const draft = {
  appLanguage: "vi", courseLanguage: "en", motivation: "career", startingLevel: "A2",
  dailyGoalMinutes: 10, dailyTimeBudgetMinutes: 20, learningPromise: "Viết mỗi ngày",
  reminderEnabled: false, reminderTime: "07:30", reminderDays: [], timezone: "UTC",
  placementAttempt: null, placementAnswers: null, floCompanion: null,
};

async function load(name, imports) {
  const source = await readFile(new URL("../mobile/features/onboarding/" + name + ".ts", import.meta.url), "utf8");
  const context = vm.createContext({});
  const mod = new vm.SourceTextModule(ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText, { context });
  await mod.link(path => {
    const values = imports[path];
    return new vm.SyntheticModule(Object.keys(values), function () {
      for (const [key, value] of Object.entries(values)) this.setExport(key, value);
    }, { context });
  });
  await mod.evaluate();
  return mod.namespace;
}

function secureStore(records) {
  return load("onboarding.storage", {
    "react-native": { Platform: { OS: "android" } },
    "expo-secure-store": {
      getItemAsync: async key => records.get(key),
      setItemAsync: async (key, value) => records.set(key, value),
      deleteItemAsync: async key => records.delete(key),
    },
  });
}

test("restart restores each learner's last step and choices even with queued writes", async () => {
  const records = new Map([["fluora.onboarding.draft", JSON.stringify(draft)]]);
  const store = await secureStore(records);
  assert.equal(await store.loadOnboardingDraft(null), null);
  await Promise.all([
    store.saveOnboardingDraft("a", { step: 2, draft }),
    store.saveOnboardingDraft(null, { step: 8, draft, destination: "register" }),
    store.saveOnboardingDraft("b", { step: 1, draft: { ...draft, appLanguage: "en" } }),
    store.saveOnboardingDraft("a", { step: 6, draft }),
    store.clearOnboardingDraft("b"),
  ]);
  const restored = await secureStore(records);
  assert.equal((await restored.loadOnboardingDraft(null)).destination, "register");
  assert.deepEqual(JSON.parse(JSON.stringify(await restored.loadOnboardingDraft("a"))), { step: 6, draft });
  assert.equal(await restored.loadOnboardingDraft("b"), null);
  records.set("fluora.onboarding.user.b", "{");
  assert.equal(await restored.loadOnboardingDraft("b"), null);
});

test("retry after settings failure uses saved placement result even when retrying pre-sync UI state", async () => {
  const records = new Map();
  const storage = await secureStore(records);
  let fetchedBank = 0, attempts = 0, patches = 0;
  const sync = await load("onboarding.sync", {
    "./onboarding.storage": storage,
    "./onboarding.service": {
      getDeviceTimeZone: () => "UTC",
      getPlacementQuestions: async version => { assert.equal(version, 1); return { submissionId: "id-" + ++fetchedBank }; },
      submitPlacementAttempt: async (answers, id, token, version) => {
        assert.equal(token, "session-a");
        assert.equal(version, 1, "legacy finished placement stays on question bank v1");
        attempts++;
        return { level: "A2", attemptId: id, skillBaseline: [] };
      },
      updateLearnerSettings: async (values, token) => {
        assert.equal(token, "session-a");
        assert.equal(values.appLanguage, "vi");
        assert.equal(values.onboardingCompleted, true);
        assert.equal("placementCheckpoint" in values, false);
        if (++patches === 1) throw new Error("offline");
        return values;
      },
    },
  });
  const fromGuest = { ...draft, placementAttempt: { level: "A2", attemptId: null, skillBaseline: [] },
    placementAnswers: [{ questionId: "q1", optionId: "1" }] };
  await assert.rejects(sync.syncOnboardingDraft("a", "session-a", fromGuest), /offline/);
  assert.equal((await storage.loadOnboardingDraft("a")).draft.placementAttempt.attemptId, "id-1");
  await sync.syncOnboardingDraft("a", "session-a", fromGuest);
  assert.equal(fetchedBank, 1);
  assert.equal(attempts, 1);
  assert.equal(await storage.loadOnboardingDraft("a"), null);
});

test("Figma v2 guest placements retain their version while syncing after registration", async () => {
  const records = new Map();
  const storage = await secureStore(records);
  let fetchedVersion, submittedVersion;
  const sync = await load("onboarding.sync", {
    "./onboarding.storage": storage,
    "./onboarding.service": {
      getDeviceTimeZone: () => "UTC",
      getPlacementQuestions: async version => { fetchedVersion = version; return { submissionId: "v2-run" }; },
      submitPlacementAttempt: async (answers, id, token, version) => { submittedVersion = version; return { level: "A1", attemptId: id, skillBaseline: [] }; },
      updateLearnerSettings: async values => values,
    },
  });
  await sync.syncOnboardingDraft("a", "session-a", { ...draft,
    placementQuestionSetVersion: 2,
    placementAttempt: { level: "A1", attemptId: null, skillBaseline: [] },
    placementAnswers: [{ questionId: "grammar-v2-1", optionId: "b" }],
  });
  assert.equal(fetchedVersion, 2);
  assert.equal(submittedVersion, 2);
});
