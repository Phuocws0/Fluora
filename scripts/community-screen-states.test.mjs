// Checks React screen output with native controls replaced by simple host elements.
// Device layout, hit targets, scrolling and accessibility still require Android.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import vm from "node:vm";
import React from "react";
import * as jsx from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

const block = ({ children }) => React.createElement("div", null, children);
const button = ({ children, label, disabled }) => React.createElement("button", { disabled }, label ?? children);
async function renderScreen(file, component, data, params = {}) {
  const source = await readFile(new URL(`../mobile/features/community/${file}.tsx`, import.meta.url), "utf8");
  const code = ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022,
  }}).outputText;
  const resource = () => ({ data, loading: false, error: null });
  const ui = { Card: block, Page: block, Copy: block, Heading: block, Button: button,
    ActionState: () => null, ResourceState: () => null, Editor: () => null,
    Empty: ({ text }) => React.createElement("div", null, text), ui: { row: {} },
    useResource: resource, useAction: () => ({ busy: false }) };
  const modules = {
    react: React, "react/jsx-runtime": jsx, "expo-router": { useLocalSearchParams: () => params },
    "react-native": { View: block, StyleSheet: { create: x => x }, useWindowDimensions: () => ({ width: 360, fontScale: 1.3 }) },
    "@expo/vector-icons": { Ionicons: () => null }, "./useLiveResource": { useLiveResource: resource },
    "../shared/feature-ui": ui, "../profile/garden-ui": { Page: block, GardenSubtitle: block, font: {}, garden: {} },
    "../i18n/i18n": { LocalizedText: block, LocalizedPressable: button, LocalizedTextInput: () => null, useAppLanguage: () => ({language:"en"}) },
    "./community.service": { postFeed: () => ({}) }, "./reward-intents": {}, "../../services/session": {},
  };
  const exports = {};
  vm.runInNewContext(code, { exports, require(name) {
    assert(Object.hasOwn(modules, name), "Unconfigured screen dependency: " + name);
    return modules[name];
  } });
  return renderToStaticMarkup(React.createElement(exports[component], { userId: "learner" }));
}

test("reward tiles at zero balance allow only the unresolved purchase to retry", async () => {
  const reward = { costGems: 20, affordable: false, fulfillment: "instant" };
  const html = await renderScreen("RewardsScreen", "default", {
    balance: 0, rewards: [{...reward,id:"a",name:"First"}, {...reward,id:"b",name:"Second"}],
    pendingKeys:new Map([["a","original"]]), redemptions:[], wallet:{transactions:[]},
  });
  assert.match(html, /<button><div>First<\/div>.*?Retry redemption.*?<\/button>/);
  assert.match(html, /<button disabled=""><div>Second<\/div>.*?More gems needed.*?<\/button>/);
});

test("removed notification redemption shows its unavailable state", async () => {
  const html = await renderScreen("RewardsScreen", "default", {
    rewards:[], redemptions:[{id:"another",reward:{name:"Unrelated purchase"}}], wallet:{transactions:[]},
  }, {redemptionId:"removed"});
  assert.match(html, /This redemption is no longer available/);
  assert.doesNotMatch(html, /Unrelated purchase/);
});

test("friend profile renders multiple keyed achievements and hides private data", async t => {
  const warnings = [];
  t.mock.method(console, "error", (...args) => warnings.push(args.join(" ")));
  const user = {relationship:"friends",displayName:"Learner",progress:null};
  const achievements = [{id:"one",title:"First lesson"}, {id:"two",title:"First week"}];
  const publicView = await renderScreen("FriendsScreen", "FriendProfileScreen", {user:{...user,achievements}});
  assert.match(publicView, /First lesson/);
  assert.match(publicView, /First week/);
  assert.doesNotMatch(warnings.join("\n"), /unique.*key/i);
  const privateView = await renderScreen("FriendsScreen", "FriendProfileScreen", {user:{...user,achievements:null}});
  assert.match(privateView, /Achievements are private/);
  assert.doesNotMatch(privateView, /First lesson/);
});

test("peer review separates the prompt, learner response and another author's feedback", async () => {
  const html = await renderScreen("PeerReviewScreen", "default", {
    remaining:0, submission:{id:"sample",title:"Meeting a friend",authorLabel:"Sample learner",
      prompt:"Describe the meeting",body:"We met at noon.",comments:[
        {id:"comment",author:{displayName:"Minh"},body:"Clear opening.",canEdit:false,canDelete:false},
      ]},
  });
  assert.match(html, /Writing prompt.*Describe the meeting.*Learner response.*We met at noon.*Your feedback.*Clear opening/s);
  assert.match(html, /<button disabled="">Next suggested sample<\/button>/);
  assert.doesNotMatch(html, /<button>(Edit|Delete)<\/button>/);
});
