/**
 * Where the session lives.
 *
 * Native: the Keychain (iOS) / Keystore (Android) through expo-secure-store —
 * hardware-backed, excluded from backups by default. Web fallback (Expo Go
 * debugging): localStorage. If the backend itself is unavailable (tests, an
 * exotic runtime), the session degrades to memory rather than crashing the
 * app: the worst case is one extra sign-in.
 */
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { parseSession, serializeSession, type StoredSession } from "./session";

const KEY = "lovora.session.v1";

interface SessionBackend {
  get(): Promise<string | null>;
  set(value: string): Promise<void>;
  delete(): Promise<void>;
}

const memoryBackend: SessionBackend = (() => {
  let value: string | null = null;
  return {
    async get() {
      return value;
    },
    async set(next) {
      value = next;
    },
    async delete() {
      value = null;
    },
  };
})();

const webBackend: SessionBackend = {
  async get() {
    return typeof window === "undefined" ? null : window.localStorage.getItem(KEY);
  },
  async set(value) {
    window.localStorage.setItem(KEY, value);
  },
  async delete() {
    window.localStorage.removeItem(KEY);
  },
};

const nativeBackend: SessionBackend = {
  async get() {
    return SecureStore.getItemAsync(KEY);
  },
  async set(value) {
    await SecureStore.setItemAsync(KEY, value, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  },
  async delete() {
    await SecureStore.deleteItemAsync(KEY);
  },
};

function backend(): SessionBackend {
  if (Platform.OS === "web") {
    return typeof window !== "undefined" && typeof window.localStorage !== "undefined" ? webBackend : memoryBackend;
  }
  return nativeBackend;
}

export async function loadSession(): Promise<StoredSession | null> {
  try {
    return parseSession(await backend().get());
  } catch {
    return null;
  }
}

export async function saveSession(session: StoredSession): Promise<void> {
  await backend().set(serializeSession(session));
}

export async function clearSession(): Promise<void> {
  await backend().delete();
}
