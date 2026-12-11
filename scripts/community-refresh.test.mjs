import assert from "node:assert/strict";
import { test } from "node:test";
import { createRefreshLoop } from "../mobile/features/community/refresh-loop.ts";
const flush = () => new Promise(resolve => setImmediate(resolve));

test("focused refresh loops observe changes, serialize requests, back off, and pause", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let server = "old", calls = 0;
  const seen = [];
  const loop = createRefreshLoop({ load: async () => { calls++; return server; }, onValue: v => seen.push(v), onError: e => { throw e; }, onLoading() {} });
  loop.resume(); await flush();
  assert.deepEqual(seen,["old"]);
  server = "new"; t.mock.timers.tick(4999); await flush(); assert.equal(calls,1);
  t.mock.timers.tick(1); await flush(); assert.deepEqual(seen,["old","new"]);
  loop.pause(); t.mock.timers.tick(60000); await flush(); assert.equal(calls,2);
  loop.resume(); await flush(); assert.equal(calls,3);
  loop.stop(); t.mock.timers.tick(60000); await flush(); assert.equal(calls,3);
});

test("an old generation cannot populate the next room/account or clear its pending request", async () => {
  const resolves = [];
  const seen = [];
  const loop = createRefreshLoop({ load: () => new Promise(resolve => resolves.push(resolve)), onValue: v => seen.push(v), onError() {}, onLoading() {} });
  loop.resume(); await flush();
  const same = loop.refresh(); assert.equal(resolves.length,1);
  loop.pause(); loop.resume(); await flush(); assert.equal(resolves.length,2);
  resolves[0]("old account"); await same; await flush(); assert.deepEqual(seen,[]);
  resolves[1]("new account"); await flush(); assert.deepEqual(seen,["new account"]);
  loop.stop();
});

test("forbidden responses stop polling until an explicit retry and transient failures back off", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let mode = "forbidden", calls = 0;
  const errors = [], seen = [];
  const loop = createRefreshLoop({ load: async () => { calls++; if(mode === "forbidden") throw { status: 403 }; if(mode === "offline") throw new Error("offline"); return "ok"; }, onValue: v => seen.push(v), onError: (_,blocked) => errors.push(blocked), onLoading() {} });
  loop.resume(); await flush(); t.mock.timers.tick(60000); await flush(); assert.equal(calls,1); assert.deepEqual(errors,[true]);
  mode = "offline"; await loop.refresh(); assert.equal(calls,2); assert.equal(errors.at(-1),false);
  t.mock.timers.tick(19999); await flush(); assert.equal(calls,2);
  mode = "ok"; t.mock.timers.tick(1); await flush(); assert.equal(calls,3); assert.deepEqual(seen,["ok"]);
  loop.stop();
});


test("reconnect bypasses transient backoff but cannot reopen an unauthorized resource", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let state="offline", calls=0;
  const seen=[];
  const loop=createRefreshLoop({load:async()=>{calls++;if(state==="offline") throw new Error("offline");if(state==="forbidden")throw {status:403};return "connected";},onValue:v=>seen.push(v),onError(){},onLoading(){}});
  loop.resume();await flush();assert.equal(calls,1);
  state="online";loop.reconnect();await flush();assert.deepEqual(seen,["connected"]);assert.equal(calls,2);
  state="forbidden";await loop.refresh();assert.equal(calls,3);
  state="online";loop.reconnect();t.mock.timers.tick(60000);await flush();assert.equal(calls,3);
  loop.stop();
});

test("two writes during a slow poll share a fresh read and wait for its result", async () => {
  const requests = [];
  const seen = [];
  const loop = createRefreshLoop({
    intervalMs: 0, load: () => new Promise(resolve => requests.push(resolve)),
    onValue: value => seen.push(value), onError: assert.fail, onLoading() {},
  });
  loop.resume();
  await flush();
  const first = loop.refresh();
  const second = loop.refresh();
  assert.equal(first, second);
  let finished = false;
  void first.then(() => { finished = true; });
  requests[0]("before writes");
  await flush();
  assert.deepEqual(seen, []);
  assert.equal(finished, false);
  assert.equal(requests.length, 2);
  requests[1]("after writes");
  await Promise.all([first, second]);
  assert.deepEqual(seen, ["after writes"]);
  loop.stop();
});

test("a queued read cannot reopen an inaccessible group until the next explicit retry", async () => {
  let rejectFirst;
  let count = 0;
  const errors = [];
  const seen = [];
  const loop = createRefreshLoop({
    intervalMs: 0, load: () => ++count === 1 ? new Promise((_, reject) => { rejectFirst = reject; }) : "restored",
    onValue: value => seen.push(value), onError: (_, forbidden) => errors.push(forbidden), onLoading() {},
  });
  loop.resume();
  await flush();
  const waiting = loop.refresh();
  rejectFirst({ status: 403 });
  await waiting;
  loop.reconnect();
  await flush();
  assert.equal(count, 1);
  assert.deepEqual(errors, [true]);
  await loop.refresh();
  assert.deepEqual(seen, ["restored"]);
  loop.stop();
});
