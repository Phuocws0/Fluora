import { readFile } from "node:fs/promises";
import vm from "node:vm";
import ts from "typescript";

/** Controlled React/native boundaries exercise the real hooks' asynchronous lifetime. */
export async function audioHook(file, exportName, modules, globals = {}) {
  let cursor = 0;
  const slots = [],
    effects = [],
    focus = [],
    appListeners = new Set();
  const equal = (left, right) =>
    left &&
    right &&
    left.length === right.length &&
    left.every((item, i) => Object.is(item, right[i]));
  const react = {
    useState(initial) {
      const index = cursor++;
      if (!(index in slots))
        slots[index] = typeof initial === "function" ? initial() : initial;
      return [
        slots[index],
        (value) => {
          slots[index] =
            typeof value === "function" ? value(slots[index]) : value;
        },
      ];
    },
    useRef(initial) {
      const index = cursor++;
      return (slots[index] ??= { current: initial });
    },
    useCallback(callback, deps) {
      const index = cursor++;
      if (!equal(slots[index]?.deps, deps)) slots[index] = { callback, deps };
      return slots[index].callback;
    },
    useEffect(callback, deps) {
      const index = cursor++;
      if (!equal(slots[index]?.deps, deps)) {
        effects.push(() => {
          slots[index]?.cleanup?.();
          slots[index] = { deps, cleanup: callback() };
        });
      }
    },
  };
  const context = vm.createContext({ setTimeout, clearTimeout, ...globals });
  const source = await readFile(
    new URL(`../../${file}`, import.meta.url),
    "utf8",
  );
  const module = new vm.SourceTextModule(
    ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.ESNext,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText,
    { context },
  );
  const defaults = {
    react,
    "expo-router": {
      useFocusEffect(callback) {
        react.useEffect(() => {
          const cleanup = callback();
          focus.push(cleanup);
          return cleanup;
        }, [callback]);
      },
    },
    "react-native": {
      AppState: {
        addEventListener(_, callback) {
          appListeners.add(callback);
          return {
            remove() {
              appListeners.delete(callback);
            },
          };
        },
      },
    },
  };
  await module.link(async (name) => {
    const values = modules[name] ?? defaults[name];
    if (!values) throw Error(`Unexpected import ${name}`);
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
  return {
    render() {
      cursor = 0;
      const result = module.namespace[exportName]();
      while (effects.length) effects.shift()();
      return result;
    },
    blur() {
      for (const cleanup of focus) cleanup?.();
    },
    background() {
      for (const callback of appListeners) callback("background");
    },
    foreground() {
      for (const callback of appListeners) callback("active");
    },
    unmount() {
      for (const value of slots) value?.cleanup?.();
    },
  };
}
export const flush = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};
