/**
 * Native push device registration (`POST /api/push/device`).
 *
 * Native devices reach their person through Expo's push service (APNs/FCM).
 * A device row is person-scoped exactly like a web-push subscription: it is
 * registered by the signed-in person and never outlives their session's
 * person. Web push keeps its own table and flow; nothing changes there.
 */
import { z } from "zod";

export const deviceRegistrationSchema = z.object({
  expoToken: z.string().min(10).max(512),
  platform: z.enum(["ios", "android"]),
  appVersion: z.string().max(40).nullish(),
  deviceName: z.string().max(120).nullish(),
});
export type DeviceRegistration = z.infer<typeof deviceRegistrationSchema>;

export const deviceRemovalSchema = z.object({ expoToken: z.string().min(10).max(512) });
export type DeviceRemoval = z.infer<typeof deviceRemovalSchema>;
