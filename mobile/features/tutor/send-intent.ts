import * as SecureStore from "expo-secure-store";
import { CryptoDigestAlgorithm, digestStringAsync, randomUUID } from "expo-crypto";

const sending = new Set<string>();

/** The chat UUID is owner-scoped by the API; store no prompt, transcript or access token. */
export async function sendWithIntent<T>(chatId: string, input: string, submit: (key: string) => Promise<T>): Promise<T> {
  if (sending.has(chatId)) throw new Error("A message is already being sent in this conversation.");
  sending.add(chatId);
  try {
    const storageKey = `fluora.tutor-intent.${chatId}`;
    const fingerprint = await digestStringAsync(CryptoDigestAlgorithm.SHA256, input);
    const saved = await SecureStore.getItemAsync(storageKey);
    const prior: unknown = saved ? JSON.parse(saved) : null;
    const record = prior && typeof prior === "object" ? prior as Record<string, unknown> : null;
    const key = record?.fingerprint === fingerprint && typeof record.key === "string" ? record.key : randomUUID();
    await SecureStore.setItemAsync(storageKey, JSON.stringify({ fingerprint, key }));
    const result = await submit(key);
    await SecureStore.deleteItemAsync(storageKey);
    return result;
  } finally {
    sending.delete(chatId);
  }
}
