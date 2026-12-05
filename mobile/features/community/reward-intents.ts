import * as SecureStore from "expo-secure-store";
import { randomUUID } from "expo-crypto";

const submitting = new Set<string>();

/** Keep an ambiguous charge's intent across navigation/restart, scoped to the actual account. */
export async function redeemWithRetry<T>(userId: string, rewardId: string, submit: (key: string) => Promise<T>): Promise<T> {
  const storageKey = `fluora.reward-intent.${userId}.${rewardId}`;
  if (submitting.has(storageKey)) throw new Error("Redemption already in progress.");
  submitting.add(storageKey);
  try {
    const key = await SecureStore.getItemAsync(storageKey) ?? randomUUID();
    // Storage must succeed before sending; otherwise a restarted client could spend twice.
    await SecureStore.setItemAsync(storageKey, key);
    // Even an expired session on a later retry cannot disprove an earlier charge.
    // Keep the intent until a successful response confirms its outcome.
    const result = await submit(key);
    await SecureStore.deleteItemAsync(storageKey);
    return result;
  } finally {
    submitting.delete(storageKey);
  }
}
