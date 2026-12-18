import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { TOOL_CONTENT } from "../backend/src/features/practice/tool-content.ts";
import { translateCopy } from "../mobile/features/i18n/translations.ts";

function load(file, overrides = {}) {
  const calls = [];
  const jsx = (type, props) => ({type, props});
  const auth = {useAuth: () => ({user: {id: "owner"}, token: "owner-session"})};
  const ui = {s: {}, garden: {}, useAction: () => ({busy: false}), useResource: () => ({data: []})};
  const tokens = {font: {body: "body", bold: "bold"}, garden: new Proxy({}, {get: (_, key) => String(key)})};
  const modules = {
    "react/jsx-runtime": {jsx, jsxs: jsx}, react: {useState: value => [typeof value === "function" ? value() : value, () => {}], useEffect: () => {}, useCallback: cb => cb},
    "react-native": {StyleSheet: {create: styles => styles}, View: "View"}, "../shared/garden-tokens": tokens, "../../shared/garden-tokens": tokens, "expo-router": {router: {push: route => calls.push(route)}},
    "../../auth/AuthContext": auth, "../auth/AuthContext": auth,
    "../practice-ui": ui, "./practice-ui": ui,
    "../../i18n/i18n": {translateCopy, useAppLanguage: () => ({language: "en"})}, "../i18n/i18n": {translateCopy, useAppLanguage: () => ({language: "en"})},
    "../../learning/audio/useSpeechPrompt": {useSpeechPrompt: () => ({})},
    "./useToolSession": {useToolSession: () => ({action: {}, history: {}})},
    "./ToolAsset": {}, "./SessionActions": {}, "./practice.service": {},
    "./VocabularyScreens": {}, "./ReviewSchedulePanel": {}, "./review-schedule": {}, "./mutation-intent": {}, ...overrides,
  };
  const exports = {};
  vm.runInNewContext(ts.transpileModule(readFileSync(new URL(`../${file}`, import.meta.url), "utf8"), {compilerOptions: {module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX}}).outputText, {exports, require: key => {if (!(key in modules)) throw Error(key); return modules[key];}});
  return {exports, calls};
}
// Minimal stateful renderer: re-runs the component after each setState so conditional UI (Review options) can be opened.
function renderStateful(file) {
  const slots = [];
  let cursor = 0, component, tree;
  const render = () => { cursor = 0; tree = component(); };
  const react = {
    useState(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = typeof initial === "function" ? initial() : initial;
      return [slots[index], value => { slots[index] = typeof value === "function" ? value(slots[index]) : value; render(); }];
    },
    useEffect: () => {}, useCallback: cb => cb,
  };
  const loaded = load(file, {react});
  component = loaded.exports.ReviewScreen;
  render();
  return {calls: loaded.calls, tree: () => tree};
}
function findNode(node, predicate) {
  if (!node || typeof node !== "object") return undefined;
  if (Array.isArray(node)) { for (const child of node) { const found = findNode(child, predicate); if (found) return found; } return undefined; }
  if (node.props && predicate(node)) return node;
  return findNode(node.props?.children, predicate);
}
test("Grammar and Review CTAs send the valid misconception destination and dismissed filter", () => {
  const grammar = load("mobile/features/practice/language-tools/GrammarTool.tsx");
  const mode = grammar.exports.GrammarTool({tool: {}, content: TOOL_CONTENT.grammar, initialMode: "verbs"});
  mode.type(mode.props).props.action.onPress();
  assert.equal(grammar.calls[0].params.section, "misconceptions");
  const review = renderStateful("mobile/features/practice/ReviewScreen.tsx");
  const dismissedCta = () => findNode(review.tree(), node => node.props.label === "View / restore dismissed mistake patterns");
  assert.equal(dismissedCta(), undefined, "the dismissed-pattern CTA lives under Review options, collapsed by default");
  findNode(review.tree(), node => node.props.accessibilityRole === "button" && node.props.accessibilityState?.expanded === false).props.onPress();
  dismissedCta().props.onPress();
  assert.equal(review.calls[0].params.section, "misconceptions");
  assert.equal(review.calls[0].params.filter, "dismissed");
});
test("the session restore hook requests its tool/mode/version before server-side limiting", async () => {
  const requests = [];
  const {exports} = load("mobile/features/practice/language-tools/useToolSession.ts", {
    "../practice.service": {practiceApi: {toolSessions: async (...args) => {requests.push(args); return [];}}},
    "../practice-ui": {useAction: () => ({}), useResource: loader => {void loader(); return {data: []};}},
  });
  exports.useToolSession({id: "word-map", contentVersion: 2}, "family");
  exports.useToolSession({id: "word-map", contentVersion: 2}, "sort");
  assert.equal(requests.length, 2);
  assert.equal(requests[0][0], "owner-session");
  assert.equal(requests[0][1].mode, "family");
  assert.equal(requests[1][1].mode, "sort");
  assert.equal(requests[0][1].toolId, "word-map");
  assert.equal(requests[0][1].contentVersion, 2);
});
