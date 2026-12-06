/**
 * The one API client.
 *
 * `EXPO_PUBLIC_API_URL` points at the Lovora web deployment — the native app
 * is a first-class client of the same backend, same routes, same semantics.
 * Dev builds fall back to the local dev server; release builds must set the
 * variable (eas.json does).
 */
import { LovoraClient } from "@lovora/api-client";
import { loadSession } from "./secure-session";

export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000").replace(/\/+$/, "");

export const client = new LovoraClient({
  baseUrl: API_URL,
  // Read fresh on every call: a refresh writes a new token and every in-flight
  // loop must pick it up without being rebuilt.
  getToken: async () => (await loadSession())?.token ?? null,
});
