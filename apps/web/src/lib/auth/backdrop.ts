import "server-only";

import { randomInt } from "node:crypto";
import { AUTH_SCENES } from "@/components/marketing/scenes";

/**
 * Picks the first two frames of the sign-in cinema on the server, so the first
 * paint already shows a real photograph and the browser has no work to do
 * before the film starts. The client shuffles every later frame.
 */
export function authBackdropStart() {
  const index = randomInt(AUTH_SCENES.length);
  let next = randomInt(AUTH_SCENES.length - 1);
  if (next >= index) next += 1;
  return { index, next };
}
