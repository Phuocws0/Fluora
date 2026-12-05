import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

type RegistrationDraft = { displayName: string; email: string; fromOnboarding: boolean };
const key = "fluora.registration.form";
let pending = Promise.resolve();
let cached: RegistrationDraft | null | undefined;

function persist(change: () => Promise<void>) {
  pending = pending.then(change).catch(() => {
    // Keep the current form available in memory if device storage is unavailable.
  });
  return pending;
}

export function saveRegistrationDraft({ displayName, email, fromOnboarding }: RegistrationDraft) {
  cached = { displayName, email, fromOnboarding };
  const serialized = JSON.stringify(cached);
  return persist(async () => {
    if (Platform.OS !== "web") await SecureStore.setItemAsync(key, serialized);
  });
}

export function clearRegistrationDraft() {
  cached = null;
  return persist(async () => {
    if (Platform.OS !== "web") await SecureStore.deleteItemAsync(key);
  });
}

export async function loadRegistrationDraft(): Promise<RegistrationDraft | null> {
  if (cached !== undefined) return cached;
  if (Platform.OS === "web") return null;
  try {
    const raw = await SecureStore.getItemAsync(key);
    if (cached !== undefined) return cached;
    const value = raw ? JSON.parse(raw) : null;
    if (typeof value?.email === "string" && typeof value.displayName === "string" && typeof value.fromOnboarding === "boolean") {
      return { email: value.email, displayName: value.displayName, fromOnboarding: value.fromOnboarding };
    }
  } catch {
    // A damaged draft must still allow a fresh registration.
  }
  return null;
}
