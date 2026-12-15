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
  const modules = {
    "react/jsx-runtime": {jsx, jsxs: jsx}, react: {useState: value => [typeof value === "function" ? value() : value, () => {}], useEffect: () => {}, useCallback: cb => cb},
    "react-native": {}, "expo-router": {router: {push: route => calls.push(route)}},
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
test("Grammar and Review CTAs send the valid misconception destination and dismissed filter", () => {
  const grammar = load("mobile/features/practice/language-tools/GrammarTool.tsx");
  const mode = grammar.exports.GrammarTool({tool: {}, content: TOOL_CONTENT.grammar, initialMode: "verbs"});
  mode.type(mode.props).props.action.onPress();
  assert.equal(grammar.calls[0].params.section, "misconceptions");
  const review = load("mobile/features/practice/ReviewScreen.tsx");
  const page = review.exports.ReviewScreen();
  page.props.children.find(child => child?.props?.label === "View / restore dismissed mistake patterns").props.onPress();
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
