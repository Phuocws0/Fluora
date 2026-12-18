import assert from "node:assert/strict";
import test from "node:test";
import { audioHook, flush } from "./helpers/audio-hook-harness.mjs";

async function setup() {
  const state = { isRecording: false, metering: -20, durationMillis: 1200 },
    modes = [],
    deleted = [];
  let permission = async () => ({ granted: true }),
    prepare = async () => {},
    recorded = 0,
    uri = null;
  const recorder = {
    get isRecording() {
      return state.isRecording;
    },
    get uri() {
      return uri;
    },
    prepareToRecordAsync: () => prepare(),
    record() {
      recorded++;
      state.isRecording = true;
    },
    async stop() {
      state.isRecording = false;
      uri = "file:///cache/recording.m4a";
    },
  };
  const hook = await audioHook(
    "mobile/features/learning/audio/useAudioRecorderStudio.ts",
    "useAudioRecorderStudio",
    {
      "expo-audio": {
        RecordingPresets: { HIGH_QUALITY: {} },
        requestRecordingPermissionsAsync: () => permission(),
        setAudioModeAsync: async (value) => modes.push(value),
        useAudioRecorder: () => recorder,
        useAudioRecorderState: () => state,
      },
      "expo-file-system": {
        File: class {
          constructor(uri) {
            this.uri = uri;
            this.exists = true;
          }
          delete() {
            deleted.push(this.uri);
          }
        },
      },
    },
  );
  return {
    hook,
    state,
    modes,
    deleted,
    recorded: () => recorded,
    setPermission: (value) => {
      permission = value;
    },
    setPrepare: (value) => {
      prepare = value;
    },
  };
}
test("denied microphone permission can be retried and the live level comes from native dB", async () => {
  const { hook, setPermission, recorded } = await setup();
  const studio = hook.render();
  setPermission(async () => ({ granted: false }));
  await assert.rejects(studio.startRecording(), /denied/);
  assert.equal(recorded(), 0);
  setPermission(async () => ({ granted: true }));
  await studio.startRecording();
  assert.equal(recorded(), 1);
  assert.equal(hook.render().meteringLevel, 0.1);
  assert.equal(await studio.stopRecording(), "file:///cache/recording.m4a");
  assert.equal(hook.render().meteringLevel, 0);
});
test("granting permission after blur never enables recording", async () => {
  const { hook, setPermission, recorded, modes } = await setup();
  const studio = hook.render();
  let grant;
  setPermission(
    () =>
      new Promise((resolve) => {
        grant = resolve;
      }),
  );
  const pending = studio.startRecording();
  hook.blur();
  grant({ granted: true });
  await pending;
  await flush();
  assert.equal(recorded(), 0);
  assert(!modes.some((mode) => mode.allowsRecording === true));
});
test("Android permission dialog can pause and resume the activity before granting", async () => {
  const { hook, setPermission, recorded } = await setup();
  const studio = hook.render();
  let grant;
  setPermission(() => new Promise(resolve => { grant = resolve; }));
  const pending = studio.startRecording();
  hook.background();
  grant({ granted: true });
  await flush();
  hook.foreground();
  await pending;
  assert.equal(recorded(), 1);
});
test("denial after the Android permission dialog remains visible and retryable", async () => {
  const { hook, setPermission, recorded } = await setup();
  const studio = hook.render();
  let deny;
  setPermission(() => new Promise(resolve => { deny = resolve; }));
  const pending = studio.startRecording();
  hook.background();
  deny({ granted: false, canAskAgain: true });
  await assert.rejects(pending, /denied/);
  hook.foreground();
  assert.equal(recorded(), 0);
  assert.equal(hook.render().phase, "denied");
  assert.match(hook.render().error, /Try again/);
});
test("permission granted while the app stays in background never starts capture", async () => {
  const { hook, setPermission, recorded, modes } = await setup();
  const studio = hook.render();
  let grant;
  setPermission(() => new Promise(resolve => { grant = resolve; }));
  const pending = studio.startRecording();
  hook.background();
  grant({ granted: true });
  await pending;
  assert.equal(recorded(), 0);
  assert.equal(hook.render().phase, "idle");
  assert(!modes.some(mode => mode.allowsRecording === true));
});
test("a native prepare finishing after exit cannot start the microphone", async () => {
  const { hook, setPrepare, recorded, modes } = await setup();
  const studio = hook.render();
  let finish;
  setPrepare(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const pending = studio.startRecording();
  await flush();
  hook.blur();
  finish();
  await pending;
  await flush();
  assert.equal(recorded(), 0);
  assert.equal(modes.at(-1).allowsRecording, false);
});
test("backgrounding stops capture, clears the local sample and restores playback mode", async () => {
  const { hook, state, modes, deleted } = await setup();
  const studio = hook.render();
  await studio.startRecording();
  hook.background();
  await flush();
  assert.equal(state.isRecording, false);
  assert.equal(hook.render().recordingUri, null);
  assert.equal(modes.at(-1).allowsRecording, false);
  assert(deleted.includes("file:///cache/recording.m4a"));
});
