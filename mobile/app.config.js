// Sharing needs no config plugin; native permissions stay in app.json.
// Local API acceptance uses adb reverse to reach the host from the emulator.
const { withAndroidManifest } = require("expo/config-plugins");

module.exports = ({ config }) => {
  require("./cloud-build-config.cjs").validateCloudBuild(process.env);
  if (process.env.FLUORA_QA_ALLOW_HTTP !== "true") return config;
  return withAndroidManifest(config, (mod) => {
    const application = mod.modResults.manifest.application?.[0];
    if (!application) throw new Error("Expected the Fluora Android application manifest entry.");
    application.$["android:usesCleartextTraffic"] = "true";
    return mod;
  });
};
