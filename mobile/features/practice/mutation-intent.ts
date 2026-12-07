import * as SecureStore from "expo-secure-store";
import {
  CryptoDigestAlgorithm,
  digestStringAsync,
  randomUUID,
} from "expo-crypto";
const submitting = new Set<string>();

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
