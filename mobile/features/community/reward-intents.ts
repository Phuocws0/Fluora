import * as SecureStore from "expo-secure-store";
import { randomUUID } from "expo-crypto";

const submitting = new Set<string>();

function intentKey(userId: string, rewardId: string) {
  return `fluora.reward-intent.${userId}.${rewardId}`;
}

export function pendingRedemption(userId: string, rewardId: string) {
  return SecureStore.getItemAsync(intentKey(userId, rewardId));
}

/** Keep an ambiguous charge's intent across navigation/restart, scoped to the actual account. */
export async function redeemWithRetry<T>(userId: string, rewardId: string, submit: (key: string) => Promise<T>, expectedKey?: string): Promise<T> {
  const storageKey = intentKey(userId, rewardId);
  if (submitting.has(storageKey)) throw new Error("Redemption already in progress.");
  submitting.add(storageKey);
  try {
    const saved = await SecureStore.getItemAsync(storageKey);
    if (expectedKey && saved !== expectedKey) throw new Error("This redemption has changed. Refresh your wallet.");
    const key = saved ?? randomUUID();
    // Storage must succeed before sending; otherwise a restarted client could spend twice.
    await SecureStore.setItemAsync(storageKey, key);
    // Even an expired session on a later retry cannot disprove an earlier charge.
    // Keep the intent until a successful response confirms its outcome.
    let result: T;
    try {
      result = await submit(key);
    } catch (error) {
      // The API checks this key for an existing charge before checking funds.
      if (error && typeof error === "object" && "code" in error && error.code === "INSUFFICIENT_GEMS") {
        await SecureStore.deleteItemAsync(storageKey);
      }
      throw error;
    }
    await SecureStore.deleteItemAsync(storageKey);
    return result;
  } finally {
    submitting.delete(storageKey);
  }
}
