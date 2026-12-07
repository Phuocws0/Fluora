import assert from "node:assert/strict";
import test from "node:test";
import { audioHook, flush } from "./helpers/audio-hook-harness.mjs";

async function setup() {
  const calls = [],
    timers = new Map();
  let id = 0,
    stop = () => Promise.resolve();
  const hook = await audioHook(
    "mobile/features/learning/audio/useSpeechPrompt.ts",
    "useSpeechPrompt",
    {
      "expo-speech": {
        speak: (text, options) => calls.push({ text, options }),
        stop: () => stop(),
      },
    },
    {
      setTimeout: (callback) => {
        timers.set(++id, callback);
        return id;
      },
      clearTimeout: (id) => timers.delete(id),
    },
  );
  return {
    hook,
    calls,
    timers,
    setStop: (value) => {
      stop = value;
    },
  };
}

test("a cancelled pending TTS start cannot begin speaking after leaving the screen", async () => {
  const { hook, calls, setStop } = await setup();
  const voice = hook.render();
  let release;
  setStop(
    () =>
      new Promise((resolve) => {
        release = resolve;
      }),
  );
  voice.speak("Do not start after exit");
  const pending = release;
  voice.stop();
  pending();
  await flush();
  assert.equal(calls.length, 0);
  assert.equal(hook.render().status, "stopped");
});
test("native callbacks describe actual playback and stale callbacks cannot overwrite a new utterance", async () => {
  const { hook, calls } = await setup();
  let voice = hook.render();
  voice.speak("First phrase");
  await flush();
  const first = calls[0].options;
  first.onStart();
  first.onBoundary({ charIndex: 6, charLength: 6 });
  voice = hook.render();
  assert.equal(voice.status, "speaking");
  assert.deepEqual(JSON.parse(JSON.stringify(voice.wordRange)), {
    start: 6,
    end: 12,
  });
  voice.speak("New phrase");
  await flush();
  first.onDone();
  first.onError();
  voice = hook.render();
  assert.equal(voice.status, "preparing");
  assert.equal(voice.error, null);
  calls[1].options.onDone();
  assert.equal(hook.render().status, "completed");
});
test("sentence pauses are cancelled on blur/background and word offsets refer to the full transcript", async () => {
  const { hook, calls, timers } = await setup();
  let voice = hook.render();
  voice.speak("Hello. How are you?", { pauseMs: 800 });
  await flush();
  calls[0].options.onDone();
  assert.equal(timers.size, 1);
  assert.equal(hook.render().status, "waiting");
  const timer = [...timers.values()][0];
  timers.clear();
  timer();
  calls[1].options.onBoundary({ charIndex: 0, charLength: 3 });
  assert.equal(hook.render().wordRange.start, 7);
  hook.background();
  assert.equal(hook.render().isSpeaking, false);
  calls[1].options.onDone();
  assert.equal(hook.render().status, "stopped");
  voice = hook.render();
  voice.speak("One. Two.", { pauseMs: 800 });
  await flush();
  calls[2].options.onDone();
  hook.blur();
  assert.equal(timers.size, 0);
  assert.equal(hook.render().isSpeaking, false);
});
test("engine failure is visible and replay clears the prior failure", async () => {
  const { hook, calls } = await setup();
  const voice = hook.render();
  voice.speak("Try this");
  await flush();
  calls[0].options.onError();
  assert.match(hook.render().error, /device voice/);
  assert.equal(hook.render().isSpeaking, false);
  voice.speak("Retry this");
  await flush();
  assert.equal(hook.render().error, null);
  hook.unmount();
  calls[1].options.onDone();
});
