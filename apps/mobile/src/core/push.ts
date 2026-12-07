/**
 * Push, best-effort by design.
 *
 * A device registers its Expo push token with the same person-scoped flow the
 * web uses for web-push subscriptions. Everything here is allowed to fail
 * silently: push is an enhancement, and a cold launch must never block on
 * permissions or Expo's token service. Release builds need EAS `projectId`
 * (EXPO_PUBLIC_PROJECT_ID) for `getExpoPushTokenAsync` to return a token.
 */
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { client } from "./client";

export async function registerPushDevice(): Promise<void> {
  try {
    if (!Device.isDevice) return; // simulators and emulators have no push
    const settings = await Notifications.getPermissionsAsync();
    const granted = settings.granted || (await Notifications.requestPermissionsAsync()).granted;
    if (!granted) return;

    const projectId = process.env.EXPO_PUBLIC_PROJECT_ID;
    const token = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
    if (!token?.data) return;

    await client.push.registerDevice({
      expoToken: token.data,
      platform: Platform.OS === "ios" ? "ios" : "android",
      deviceName: Device.deviceName ?? null,
      appVersion: Constants.expoConfig?.version ?? null,
    });
  } catch {
    // Best-effort: no push this launch. The next sign-in retries.
  }
}

export async function unregisterPushDevice(): Promise<void> {
  try {
    if (!Device.isDevice) return;
    const projectId = process.env.EXPO_PUBLIC_PROJECT_ID;
    const token = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
    if (!token?.data) return;
    await client.push.removeDevice({ expoToken: token.data });
  } catch {
    // The device row is person-scoped and expires with dead-token sweeps.
  }
}
