import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

// Exercise the callbacks registered by the real hook; native navigation and Alert are adapters.
async function form({ dirty = false, busy = false, nested = false } = {}) {
  const source = await readFile(new URL("../mobile/features/profile/use-form-back.ts", import.meta.url), "utf8");
  let guard, hardware, buttons, blocked, removals = 0, nestedBacks = 0;
  const pop = () => blocked ? guard({ repeat: () => { removals++; } }) : removals++;
  const imports = {
    react: { useCallback: fn => fn, useState: () => [false, () => {}] },
    "react-native": { BackHandler: { addEventListener: (_, fn) => { hardware = fn; return { remove() {} }; } } },
    "expo-router": {
      router: { back: pop }, useFocusEffect: effect => effect(),
      usePreventRemove: (enabled, handler) => { blocked = enabled; guard = handler; },
    },
    "../i18n/i18n": { LocalizedAlert: { alert: (_, __, actions) => { buttons = actions; } } },
  };
  const context = vm.createContext({});
  const module = new vm.SourceTextModule(ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  }).outputText, { context });
  await module.link(name => {
    const values = imports[name];
    return new vm.SyntheticModule(Object.keys(values), function () {
      for (const [key, value] of Object.entries(values)) this.setExport(key, value);
    }, { context });
  });
  await module.evaluate();
  const back = module.namespace.useFormBack(dirty, busy, nested ? () => { nestedBacks++; } : undefined);
  return { back, pop, hardware, actions: () => buttons, removals: () => removals, nestedBacks: () => nestedBacks };
}

test("dirty form retains its route on Keep editing and replays the original removal on Discard", async () => {
  const f = await form({ dirty: true });
  f.back();
  assert.equal(f.actions()[0].style, "cancel");
  f.actions()[0].onPress?.();
  assert.equal(f.removals(), 0);
  f.pop();
  f.actions()[1].onPress();
  assert.equal(f.removals(), 1);
});

test("clean and busy forms and nested support details use the appropriate back action", async () => {
  const clean = await form();
  clean.back();
  assert.equal(clean.removals(), 1);
  const busy = await form({ busy: true });
  busy.pop();
  assert.equal(busy.hardware(), true);
  assert.equal(busy.removals(), 0);
  assert.equal(busy.actions(), undefined);
  const nested = await form({ dirty: true, nested: true });
  assert.equal(nested.hardware(), true);
  assert.equal(nested.nestedBacks(), 1);
  assert.equal(nested.removals(), 0);
});
