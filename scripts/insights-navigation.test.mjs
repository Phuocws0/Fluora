import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import ts from "typescript";

test("Insights deep links open the requested section/filter and remount on a changed destination", () => {
  let params = {section: "baseline"};
  const jsx = (type, props, key) => ({type, props, key});
  const modules = {
    "react/jsx-runtime": {jsx, jsxs: jsx},
    react: {useState: initial => [initial, () => {}]},
    "react-native": {View: "View"},
    "expo-router": {useLocalSearchParams: () => params, useRouter: () => ({})},
    "../../auth/AuthContext": {useAuth: () => ({user: {id: "owner"}})},
    "../../profile/garden-ui": {}, "../../shared/feature-ui": {},
    "./SkillBaselineSection": {}, "./MisconceptionMapSection": {},
    "./CanDoEvidenceSection": {}, "./WeeklyAnalyticsSection": {},
  };
  const exports = {};
  const source = readFileSync(new URL("../mobile/features/learning/insights/LearningInsightsScreen.tsx", import.meta.url), "utf8");
  vm.runInNewContext(ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX}}).outputText, {exports, require: key => modules[key]});
  const render = () => exports.LearningInsightsScreen().props.children();
  const baseline = render();
  params = {section: "misconceptions", filter: "dismissed"};
  const dismissed = render();
  assert.notEqual(dismissed.key, baseline.key);
  assert.equal(dismissed.props.initial, "misconceptions");
  assert.equal(dismissed.props.dismissed, true);
  const children = dismissed.type(dismissed.props).props.children;
  assert.equal(children.find(child => child?.props?.initialFilter)?.props.initialFilter, "dismissed");
  params = {section: "misconceptions"};
  assert.equal(render().props.dismissed, false);
  assert.notEqual(render().key, dismissed.key);
});
