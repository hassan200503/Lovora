/**
 * @lovora/api-client — the typed client every Lovora app (web today, native
 * now) uses to talk to the Lovora API.
 *
 * - `createLovoraClient` — the client with typed concerns.
 * - `./wire` — the request/response contracts, shared with the server.
 * - Errors from `./error` distinguish network, API and contract failures.
 */
export { createLovoraClient, LovoraClient, type LovoraClientOptions } from "./client";
export { Transport, type TransportOptions, type RequestOptions } from "./transport";
export {
  LovoraClientError,
  LovoraApiError,
  LovoraUnauthorizedError,
  LovoraNetworkError,
  LovoraContractError,
  isRetriableStatus,
} from "./error";
export * from "./wire";
