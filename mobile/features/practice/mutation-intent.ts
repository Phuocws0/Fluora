import * as SecureStore from "expo-secure-store";
import {
  CryptoDigestAlgorithm,
  digestStringAsync,
  randomUUID,
} from "expo-crypto";
const submitting = new Set<string>();

function reviewStorageKey(ownerId: string, itemId: string) {
  return `fluora.practice.${ownerId}.review-${itemId}.pending`;
}

async function readReviewIntent(storageKey: string) {
  const stored = await SecureStore.getItemAsync(storageKey);
  if (stored === null) return null;
  const intent: unknown = JSON.parse(stored);
  if (
    !intent ||
    typeof intent !== "object" ||
    !("key" in intent) ||
    typeof intent.key !== "string" ||
    !("correct" in intent) ||
    typeof intent.correct !== "boolean"
  ) {
    throw new Error("The pending recall result could not be restored.");
  }
  return { key: intent.key, correct: intent.correct };
}

export async function pendingReviewRating(ownerId: string, itemId: string) {
  return (await readReviewIntent(reviewStorageKey(ownerId, itemId)))?.correct ?? null;
}

export async function saveReviewRating<T>(
  ownerId: string,
  itemId: string,
  correct: boolean,
  submit: (key: string) => Promise<T>,
): Promise<T> {
  const storageKey = reviewStorageKey(ownerId, itemId);
  if (submitting.has(storageKey))
    throw new Error("This practice action is already in progress.");
  submitting.add(storageKey);
  try {
    const saved = await readReviewIntent(storageKey);
    if (saved && saved.correct !== correct)
      throw new Error("Retry the pending recall result first.");
    const intent = saved ?? { key: randomUUID(), correct };
    if (!saved) await SecureStore.setItemAsync(storageKey, JSON.stringify(intent));
    const result = await submit(intent.key);
    await SecureStore.deleteItemAsync(storageKey);
    return result;
  } finally {
    submitting.delete(storageKey);
  }
}

/** Persist only a digest and UUID, so a lost response can be safely retried after restart. */
export async function practiceMutation<T>(
  ownerId: string,
  operation: string,
  input: unknown,
  submit: (key: string) => Promise<T>,
): Promise<T> {
  const lock = `${ownerId}.${operation}`;
  if (submitting.has(lock))
    throw new Error("This practice action is already in progress.");
  submitting.add(lock);
  try {
    const fingerprint = await digestStringAsync(
      CryptoDigestAlgorithm.SHA256,
      JSON.stringify(input),
    );
    const storageKey = `fluora.practice.${ownerId}.${operation}.${fingerprint}`;
    const saved = await SecureStore.getItemAsync(storageKey);
    const key = saved ?? randomUUID();
    await SecureStore.setItemAsync(storageKey, key);
    const result = await submit(key);
    await SecureStore.deleteItemAsync(storageKey);
    return result;
  } finally {
    submitting.delete(lock);
  }
}
