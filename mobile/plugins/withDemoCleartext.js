const { withAndroidManifest } = require("expo/config-plugins");

// Local demo builds can target a LAN/USB HTTP API. HTTPS builds keep Android's default policy.
module.exports = function withDemoCleartext(config) {
  const apiUrl = process.env.EXPO_PUBLIC_API_URL;
  const allowHttp = apiUrl ? new URL(apiUrl).protocol === "http:" : false;
  return withAndroidManifest(config, (result) => {
    const application = result.modResults.manifest.application?.[0];
    if (!application) throw new Error("Android application manifest is missing.");
    application.$["android:usesCleartextTraffic"] = String(allowHttp);
    return result;
  });
};
