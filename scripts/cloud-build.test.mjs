import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";
const { validateCloudBuild } = createRequire(import.meta.url)("../mobile/cloud-build-config.cjs");
test("cloud APK rejects device-local endpoints and incorrect API prefixes", () => {
  for (const url of [undefined, "http://api.example.com", "https://localhost", "https://127.0.0.1", "https://192.168.1.18", "https://[::1]", "https://api.example.com/api", "https://key:secret@api.example.com", "https://api.example.com?key=x"]) {
    assert.throws(() => validateCloudBuild({ FLUORA_CLOUD_BUILD: "true", EXPO_PUBLIC_API_URL: url }));
  }
  assert.throws(() => validateCloudBuild({FLUORA_CLOUD_BUILD: "true", EXPO_PUBLIC_API_URL: "https://api.example.com", FLUORA_QA_ALLOW_HTTP: "true"}));
});
test("cloud APK accepts HTTPS origin and keeps local Expo development available", () => {
  assert.doesNotThrow(() => validateCloudBuild({FLUORA_CLOUD_BUILD: "true", EXPO_PUBLIC_API_URL: "https://fluora-api.onrender.com"}));
  assert.doesNotThrow(() => validateCloudBuild({EXPO_PUBLIC_API_URL: "http://127.0.0.1:4000"}));
});
