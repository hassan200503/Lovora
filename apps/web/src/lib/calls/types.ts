/**
 * Call shapes are owned by `@lovora/api-client/wire` so the web API, the web
 * UI and the native app compile against exactly one contract. This module
 * keeps every existing `@/lib/calls/types` import working.
 */
export * from "@lovora/api-client/wire";
