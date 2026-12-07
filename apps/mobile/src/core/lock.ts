/**
 * The app lock — Face ID / Touch ID / the device passcode.
 *
 * Lovora is a private space; the lock makes the phone's owner prove it's
 * them before the app paints. Availability is honest: a device without
 * biometrics or an enrolled factor never offers the toggle. One call is one
 * attempt — the shield decides what a refusal means.
 */
import * as LocalAuthentication from "expo-local-authentication";

/** True only when the device can actually prompt (hardware + an enrolled factor). */
export async function lockAvailable(): Promise<boolean> {
  try {
    const [hardware, enrolled] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
    ]);
    return hardware && enrolled;
  } catch {
    return false;
  }
}

/** One authentication attempt. True only on an explicit success. */
export async function attemptUnlock(): Promise<boolean> {
  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: "Unlock Lovora",
      cancelLabel: "Not now",
      disableDeviceFallback: false,
    });
    return result.success;
  } catch {
    return false;
  }
}
