function validateCloudBuild(env) {
  if (env.FLUORA_CLOUD_BUILD !== "true") return;
  let url;
  try { url = new URL(env.EXPO_PUBLIC_API_URL); }
  catch { throw new Error("Set EXPO_PUBLIC_API_URL to the cloud HTTPS API origin before building the preview APK."); }
  const host = url.hostname.toLowerCase();
  if (url.protocol !== "https:" || url.username || url.password ||
      url.pathname !== "/" || url.search || url.hash ||
      host === "localhost" || host === "host.docker.internal" || host.endsWith(".local") ||
      host.includes(":") || /^\d+\.\d+\.\d+\.\d+$/.test(host) ||
      env.FLUORA_QA_ALLOW_HTTP === "true") {
    throw new Error("Cloud APK requires a public HTTPS hostname without credentials, /api path or HTTP QA overrides.");
  }
}
module.exports = { validateCloudBuild };
