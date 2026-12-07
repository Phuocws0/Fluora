import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { measure } from "./reference-audio-metadata.mjs";
import { audioHook, flush } from "./helpers/audio-hook-harness.mjs";

test("bundled transport metadata and waveform match every actual PCM asset", () => {
  const root = new URL("../mobile/assets/practice-audio/reference/", import.meta.url);
  const metadata = JSON.parse(readFileSync(new URL("metadata.json", root)));
  for (const clip of Object.values(metadata.clips)) {
    for (const variant of Object.values(clip.variants)) {
      const actual = measure(readFileSync(new URL(variant.filename, root)));
      assert.equal(actual.sha256, variant.sha256);
      assert.equal(actual.duration, variant.duration);
      assert.deepEqual(actual.waveform, variant.waveform);
      assert(actual.duration > 0 && actual.waveform.some(level => level > 0));
    }
    assert.notEqual(clip.variants.normal.sha256, clip.variants.normalFocus.sha256);
  }
  assert(metadata.clips.conversation.variants.pauses.duration > metadata.clips.conversation.variants.normal.duration + 1);
});

async function setup() {
  const calls = [];
  const native = {currentTime: 0, duration: 4, playing: false, isLoaded: true, didJustFinish: false, playbackState: "ready"};
  const player = {
    pause: () => { native.playing = false; calls.push(["pause"]); },
    play: () => { native.playing = true; calls.push(["play"]); },
    replace: asset => calls.push(["replace", asset]),
    seekTo: async seconds => { native.currentTime = seconds; calls.push(["seek", seconds]); },
    setPlaybackRate: rate => calls.push(["rate", rate]),
  };
  let mode = async () => {};
  const variants = Object.fromEntries(["normal", "normalFocus", "pauses", "pausesFocus"].map(key => [key, {asset: key, waveform: [0.1, 0.2]}]));
  const hook = await audioHook("mobile/features/practice/audio-tools/useReferenceAudio.ts", "useReferenceAudio", {
    "expo-audio": {useAudioPlayer: () => player, useAudioPlayerStatus: () => native, setAudioModeAsync: () => mode()},
    "./reference-assets": {referenceClips: {reference: {text: "Example.", variants}}},
    "react-native": {AppState: {currentState: "active", addEventListener: () => ({remove() {}})}},
  });
  return {hook, native, calls, setMode: value => {mode = value;}};
}

test("reference transport uses native time, seek, speed, pause and real clarity variants", async () => {
  const {hook, native, calls} = await setup();
  hook.render().speak("Example.", {rate: 0.75, pauseMs: 800});
  await flush(); hook.render();
  assert(calls.some(row => row[0] === "replace" && row[1] === "pauses"));
  native.currentTime = 1.25;
  assert.equal(hook.render().currentTime, 1.25);
  await hook.render().seek(999);
  assert.equal(native.currentTime, 4);
  hook.render().pause();
  assert.equal(native.playing, false);
  hook.render().resume();
  assert.equal(native.playing, true);
  hook.render().changeRate(1.25);
  hook.render().setClarity(true);
  await flush();
  assert(calls.some(row => row[0] === "replace" && row[1] === "pausesFocus"));
  assert(calls.some(row => row[0] === "rate" && row[1] === 1.25));
  hook.unmount();
});

test("a pending reference start cannot play after blur; unsupported content never plays a different recording", async () => {
  const {hook, calls, setMode} = await setup();
  let release;
  setMode(() => new Promise(resolve => {release = resolve;}));
  hook.render().speak("Example.");
  hook.blur(); release(); await flush();
  assert.equal(calls.filter(row => row[0] === "play").length, 0);
  hook.render().speak("Changed server transcript");
  assert.match(hook.render().error, /unavailable/);
  assert.equal(calls.filter(row => row[0] === "replace").length, 0);
  hook.unmount();
});

test("resuming after a sentence-pause switch uses the selected recording", async () => {
  const { hook, calls } = await setup();
  hook.render().speak("Example.");
  await flush();

  hook.render().setSentencePauses(true);
  hook.render().resume();
  await flush();
  assert.deepEqual(calls.filter(([action]) => action === "replace").at(-1), ["replace", "pauses"]);

  hook.render().setSentencePauses(false);
  hook.render().resume();
  await flush();
  assert.deepEqual(calls.filter(([action]) => action === "replace").at(-1), ["replace", "normal"]);
  hook.unmount();
});
