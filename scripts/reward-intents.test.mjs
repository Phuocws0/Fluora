import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import ts from "typescript";
import { test } from "node:test";
async function load(store) {
 const source=await readFile(new URL("../mobile/features/community/reward-intents.ts",import.meta.url),"utf8");
 const context=vm.createContext({});
 const module=new vm.SourceTextModule(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText,{context});
 await module.link(async name=>{
  const values=name==="expo-crypto"?{randomUUID}:{getItemAsync:async k=>store.get(k)??null,setItemAsync:async(k,v)=>store.set(k,v),deleteItemAsync:async k=>store.delete(k)};
  return new vm.SyntheticModule(Object.keys(values),function(){for(const[k,v]of Object.entries(values))this.setExport(k,v);},{context});
 });
 await module.evaluate();return module.namespace;
}
test("ambiguous redeem reuses its key after a module/app restart and clears it after success",async()=>{
 const store=new Map();let key;
 const first=await load(store);
 await assert.rejects(first.redeemWithRetry("accountA","reward",async k=>{key=k;throw new Error("connection lost after charge");}));
 const restarted=await load(store);
 assert.equal(await restarted.redeemWithRetry("accountA","reward",async k=>{assert.equal(k,key);return "same redemption";}),"same redemption");
 let next;await restarted.redeemWithRetry("accountA","reward",async k=>{next=k;});assert.notEqual(next,key);assert.equal(store.size,0);
});
test("one account never inherits another account's uncertain redeem intent",async()=>{
 const store=new Map(),module=await load(store);let a,b;
 await assert.rejects(module.redeemWithRetry("A","reward",async k=>{a=k;throw new Error("offline");}));
 await module.redeemWithRetry("B","reward",async k=>{b=k;});assert.notEqual(a,b);
 await module.redeemWithRetry("A","reward",async k=>assert.equal(k,a));
});
test("expired authentication after a lost response retains the intent; failed storage prevents submission",async()=>{
 const store=new Map(),module=await load(store);let first;
 await assert.rejects(module.redeemWithRetry("A","reward",async k=>{first=k;throw new Error("response lost");}));
 await assert.rejects(module.redeemWithRetry("A","reward",async k=>{assert.equal(k,first);throw {status:401};}));
 await (await load(store)).redeemWithRetry("A","reward",async k=>assert.equal(k,first));
 const broken={get:()=>null,set:()=>{throw new Error("storage full");},delete(){}};
 let called=false;await assert.rejects((await load(broken)).redeemWithRetry("A","reward",async()=>{called=true;}));assert.equal(called,false);
});

test("two screens cannot submit the same pending redemption twice", async () => {
  const client = await load(new Map());
  let finish;
  const pending = new Promise(resolve => { finish = resolve; });
  const first = client.redeemWithRetry("A", "reward", () => pending);
  await assert.rejects(client.redeemWithRetry("A", "reward", () => assert.fail("duplicate charge")), /in progress/);
  assert.equal(await client.redeemWithRetry("B", "reward", async () => "other account"), "other account");
  finish("first charge");
  assert.equal(await first, "first charge");
});

test("retrying a lost final-balance response uses the original key exactly once", async () => {
  const store = new Map();
  const client = await load(store);
  const charged = new Set();
  let balance = 1;
  const submit = async key => {
    if (!charged.has(key)) {
      assert.equal(balance, 1);
      balance--;
      charged.add(key);
      throw new Error("response lost");
    }
    return "already charged";
  };
  await assert.rejects(client.redeemWithRetry("A", "last", submit));
  const restarted = await load(store);
  const key = await restarted.pendingRedemption("A", "last");
  assert.ok(key);
  assert.equal(await restarted.redeemWithRetry("A", "last", submit, key), "already charged");
  await assert.rejects(client.redeemWithRetry("A", "last", submit, key), /changed/);
  assert.equal(charged.size, 1);
  assert.equal(balance, 0);
});

test("definitive insufficient funds releases the rejected intent", async () => {
  const client = await load(new Map());
  await assert.rejects(client.redeemWithRetry("A", "reward", async () => {
    throw Object.assign(new Error("insufficient"), { code: "INSUFFICIENT_GEMS" });
  }), /insufficient/);
  assert.equal(await client.pendingRedemption("A", "reward"), null);
});
