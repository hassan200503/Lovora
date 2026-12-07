/**
 * Typed errors raised by the Lovora client. Transport failures (network,
 * timeouts) and API failures (status + server message) are distinct so the
 * app can decide between "queue it" and "tell the person".
 */
export class LovoraClientError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options as undefined);
    this.name = "LovoraClientError";
  }
}

/** The server answered with an error status and (usually) an `error` message. */
export class LovoraApiError extends LovoraClientError {
  readonly status: number;
  readonly serverMessage: string;
  /** Seconds the server asked us to wait (429/503), when present. */
  readonly retryAfterSeconds: number | null;
  /** The parsed JSON body, when one existed — some errors are domain results. */
  readonly body?: unknown;
  constructor(status: number, serverMessage: string, retryAfterSeconds: number | null = null, body?: unknown) {
    super(serverMessage || `Request failed with status ${status}`);
    this.name = "LovoraApiError";
    this.status = status;
    this.serverMessage = serverMessage;
    this.retryAfterSeconds = retryAfterSeconds;
    this.body = body;
  }
}

/** 401 — the session is missing, expired or revoked. The app should re-auth. */
export class LovoraUnauthorizedError extends LovoraApiError {
  constructor(message = "Sign in first") {
    super(401, message);
    this.name = "LovoraUnauthorizedError";
  }
}

/** No usable response: DNS, offline, reset, timeout. Retrying may help. */
export class LovoraNetworkError extends LovoraClientError {
  constructor(message = "Network unavailable", options?: { cause?: unknown }) {
    super(message, options);
    this.name = "LovoraNetworkError";
  }
}

/** The server answered 200 but the body was not what the contract promised. */
export class LovoraContractError extends LovoraClientError {
  constructor(message = "The server response didn't match the contract", options?: { cause?: unknown }) {
    super(message, options);
    this.name = "LovoraContractError";
  }
}

export function isRetriableStatus(status: number): boolean {
  return status === 408 || status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}
