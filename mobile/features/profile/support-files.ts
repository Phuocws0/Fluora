export function pickerErrorMessage(source: "camera" | "photos", cause: unknown): string {
  const code = cause && typeof cause === "object" && "code" in cause ? String(cause.code) : "";
  if (/permission|unauthori[sz]ed/i.test(code)) {
    return source === "camera" ? "Camera access was denied. Choose a photo or paste a link."
      : "Photo access was denied. Allow access in device settings or paste a link.";
  }
  return source === "camera" ? "Could not open the camera. Choose a photo or paste a link."
    : "Could not open your photos. Try again or paste a link.";
}

export function screenshotData(encoded: string | null | undefined): string {
  if (!encoded) throw new Error("Could not read this image. Choose another screenshot.");
  const padding = encoded.endsWith("==") ? 2 : encoded.endsWith("=") ? 1 : 0;
  if (encoded.length * 3 / 4 - padding > 5 * 1024 * 1024) {
    throw new Error("Choose a screenshot smaller than 5 MB.");
  }
  return "data:image/jpeg;base64," + encoded;
}

type TemporaryFile = {
  readonly exists: boolean;
  readonly uri: string;
  create(): void;
  write(text: string): void | Promise<void>;
  delete(): void;
};

export async function shareExport(file: TemporaryFile, payload: unknown, share: (uri: string) => Promise<void>) {
  try {
    if (!file.exists) file.create();
    await file.write(JSON.stringify(payload, null, 2));
    await share(file.uri);
  } finally {
    try { if (file.exists) file.delete(); }
    catch { throw new Error("Could not remove the temporary export. Clear Fluora’s cache in device settings."); }
  }
}
