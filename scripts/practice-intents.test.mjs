import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import ts from "typescript";
import test from "node:test";

async function load(store) {
  const source = await readFile(
    new URL("../mobile/features/practice/mutation-intent.ts", import.meta.url),
    "utf8",
  );
  const context = vm.createContext({});
  const module = new vm.SourceTextModule(
    ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.ESNext,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText,
    { context },
  );
  await module.link(async (name) => {
    const values =
      name === "expo-crypto"
        ? {
            randomUUID,
            CryptoDigestAlgorithm: { SHA256: "sha256" },
            digestStringAsync: async (_, input) =>
              createHash("sha256").update(input).digest("hex"),
          }
        : {
            getItemAsync: async (key) => store.get(key) ?? null,
            setItemAsync: async (key, value) => store.set(key, value),
            deleteItemAsync: async (key) => store.delete(key),
          };
    return new vm.SyntheticModule(
      Object.keys(values),
      function () {
        for (const [key, value] of Object.entries(values))
          this.setExport(key, value);
      },
      { context },
    );
  });
  await module.evaluate();
  return module.namespace;
}

test("lost import response retains the same intent across app restart without storing vocabulary", async () => {
  const store = new Map();
  let key;
  await assert.rejects(
    (await load(store)).practiceMutation(
      "A",
      "import",
      ["private vocabulary"],
      async (k) => {
        key = k;
        throw Error("response lost");
      },
    ),
  );
  assert(!JSON.stringify([...store]).includes("private vocabulary"));
  await (
    await load(store)
  ).practiceMutation("A", "import", ["private vocabulary"], async (k) =>
    assert.equal(k, key),
  );
  assert.equal(store.size, 0);
});

test("pending imports stay isolated by account and selection; storage failure prevents submission", async () => {
  const store = new Map(),
    client = await load(store);
  let key;
  await assert.rejects(
    client.practiceMutation("A", "import", [1], async (k) => {
      key = k;
      throw Error("offline");
    }),
  );
  await client.practiceMutation("B", "import", [1], async (k) =>
    assert.notEqual(k, key),
  );
  await client.practiceMutation("A", "import", [2], async (k) =>
    assert.notEqual(k, key),
  );
  const broken = await load({
    get() {
      return null;
    },
    set() {
      throw Error("storage full");
    },
  });
  await assert.rejects(
    broken.practiceMutation("A", "import", [1], () =>
      assert.fail("unsafe submission"),
    ),
    /storage full/,
  );
});

test("two screens cannot send the same practice operation concurrently", async () => {
  const client = await load(new Map());
  let finish;
  const pending = new Promise((resolve) => {
    finish = resolve;
  });
  const first = client.practiceMutation("A", "import", [1], () => pending);
  await assert.rejects(
    client.practiceMutation("A", "import", [1], () =>
      assert.fail("duplicate import"),
    ),
    /in progress/,
  );
  finish("done");
  assert.equal(await first, "done");
});

test("reopening a recall card restores its pending rating and retries the original outcome", async () => {
  const store = new Map();
  const outcomes = new Map();
  const first = await load(store);
  await assert.rejects(first.saveReviewRating("A", "card", false, async (key) => {
    outcomes.set(key, false);
    throw Error("response lost after commit");
  }), /response lost/);

  const reopened = await load(store);
  assert.equal(await reopened.pendingReviewRating("A", "card"), false);
  assert.equal(await reopened.pendingReviewRating("A", "other-card"), null);
  assert.equal(await reopened.pendingReviewRating("B", "card"), null);
  await assert.rejects(reopened.saveReviewRating("A", "card", true, () =>
    assert.fail("the pending rating cannot be changed"),
  ), /pending recall result/);
  await reopened.saveReviewRating("A", "card", false, async (key) => {
    assert.equal(outcomes.get(key), false);
  });
  assert.equal(outcomes.size, 1);
  assert.equal(await reopened.pendingReviewRating("A", "card"), null);
});
