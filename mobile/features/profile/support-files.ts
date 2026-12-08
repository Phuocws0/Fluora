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
