/**
 * Typed error hierarchy for Vatly API responses.
 * Standard errors may carry structured details; validation errors add field messages.
 */

export interface VatlyErrorBody {
  message?: string;
  /** Machine-readable code, such as `service_unavailable`. More values may be added. */
  code?: string;
  // ValidationError variant: field → array of messages.
  errors?: Record<string, string[]>;
  details?: Record<string, unknown>;
  // We keep an open index so server-side additions don't break consumers, but the
  // shape above is the contract we rely on.
  [k: string]: unknown;
}

export interface VatlyErrorContext {
  status: number;
  body?: VatlyErrorBody | string;
  url?: string;
  method?: string;
}

/**
 * Root of everything this package throws, like vatly-api-php's
 * `VatlyException`: catch `VatlySdkError` to handle any SDK failure.
 */
export class VatlySdkError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "VatlySdkError";
  }
}

/** The client is misconfigured or the runtime lacks something it needs (`fetch`, Web Crypto). */
export class VatlyConfigurationError extends VatlySdkError {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "VatlyConfigurationError";
  }
}

/** A value passed to an SDK function is invalid, such as a malformed Money value. */
export class VatlyInvalidArgumentError extends VatlySdkError {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "VatlyInvalidArgumentError";
  }
}

/** An HTTP or connection failure. `status` is `0` for connection errors. */
export class VatlyError extends VatlySdkError {
  readonly status: number;
  readonly body: VatlyErrorBody | string | undefined;
  readonly url: string | undefined;
  readonly method: string | undefined;
  readonly details: Record<string, unknown> | undefined;
  /** The body's machine-readable `code`, such as `service_unavailable`. Unknown values are kept as is. */
  readonly code: string | undefined;

  constructor(message: string, ctx: VatlyErrorContext) {
    super(message);
    this.name = "VatlyError";
    this.status = ctx.status;
    this.body = ctx.body;
    this.url = ctx.url;
    this.method = ctx.method;
    this.details = typeof ctx.body === "object" && ctx.body !== null ? ctx.body.details : undefined;
    this.code =
      typeof ctx.body === "object" && ctx.body !== null && typeof ctx.body.code === "string"
        ? ctx.body.code
        : undefined;
  }
}

export class VatlyAuthError extends VatlyError {
  constructor(ctx: VatlyErrorContext) {
    super(messageFrom(ctx) ?? "Authentication failed.", ctx);
    this.name = "VatlyAuthError";
  }
}

export class VatlyForbiddenError extends VatlyError {
  constructor(ctx: VatlyErrorContext) {
    super(messageFrom(ctx) ?? "Forbidden.", ctx);
    this.name = "VatlyForbiddenError";
  }
}

export class VatlyNotFoundError extends VatlyError {
  constructor(ctx: VatlyErrorContext) {
    super(messageFrom(ctx) ?? "Resource not found.", ctx);
    this.name = "VatlyNotFoundError";
  }
}

/** Inspect details.idempotency_outcome before retrying or reconciling a mutation. */
export class VatlyConflictError extends VatlyError {
  readonly retryAfter: number | undefined;

  constructor(ctx: VatlyErrorContext & { retryAfter?: number }) {
    super(messageFrom(ctx) ?? "Conflict.", ctx);
    this.name = "VatlyConflictError";
    this.retryAfter = ctx.retryAfter;
  }
}

export class VatlyValidationError extends VatlyError {
  /** Field-keyed error messages from the server. */
  readonly errors: Record<string, string[]>;

  constructor(ctx: VatlyErrorContext) {
    super(messageFrom(ctx) ?? "Validation failed.", ctx);
    this.name = "VatlyValidationError";
    this.errors =
      typeof ctx.body === "object" && ctx.body !== null && ctx.body.errors ? ctx.body.errors : {};
  }
}

export class VatlyRateLimitError extends VatlyError {
  /** Seconds the server suggests waiting before retrying, parsed from `Retry-After`. */
  readonly retryAfter: number | undefined;

  constructor(ctx: VatlyErrorContext & { retryAfter?: number }) {
    super(messageFrom(ctx) ?? "Rate limited.", ctx);
    this.name = "VatlyRateLimitError";
    this.retryAfter = ctx.retryAfter;
  }
}

/** Catch-all for 4xx/5xx outside the specific classes above. */
export class VatlyApiError extends VatlyError {
  constructor(ctx: VatlyErrorContext, message?: string) {
    super(message ?? messageFrom(ctx) ?? `Vatly API error (${ctx.status}).`, ctx);
    this.name = "VatlyApiError";
  }
}

/**
 * `503`: Vatly is temporarily unavailable (`code: "service_unavailable"`), or
 * checkout creation is paused. Answered before the request is processed, so
 * nothing was done and retrying the same request with the same
 * `Idempotency-Key` after `retryAfter` seconds is safe.
 */
export class VatlyServiceUnavailableError extends VatlyApiError {
  /** Seconds the server suggests waiting before retrying, parsed from `Retry-After`. */
  readonly retryAfter: number | undefined;

  constructor(ctx: VatlyErrorContext & { retryAfter?: number }) {
    super(ctx, messageFrom(ctx) ?? "Vatly is temporarily unavailable.");
    this.name = "VatlyServiceUnavailableError";
    this.retryAfter = ctx.retryAfter;
  }
}

/** Network-level failures (DNS, TLS, abort, etc.) — not an API response. */
export class VatlyConnectionError extends VatlyError {
  override readonly cause: unknown;
  constructor(
    message: string,
    cause: unknown,
    ctx: Pick<VatlyErrorContext, "url" | "method"> = {},
  ) {
    super(message, { ...ctx, status: 0 });
    this.name = "VatlyConnectionError";
    this.cause = cause;
  }
}

export class VatlyTimeoutError extends VatlyConnectionError {
  constructor(
    timeoutMs: number,
    cause: unknown,
    ctx: Pick<VatlyErrorContext, "url" | "method"> = {},
  ) {
    super(`Vatly request timed out after ${timeoutMs}ms`, cause, ctx);
    this.name = "VatlyTimeoutError";
  }
}

/** Thrown when a webhook signature fails verification. Answer `400`. */
export class VatlyInvalidSignatureError extends VatlySdkError {
  constructor(message = "Invalid webhook signature.") {
    super(message);
    this.name = "VatlyInvalidSignatureError";
  }
}

/**
 * No webhook secret is configured: the secret is missing, empty or blank.
 * The delivery may be genuine, so answer `503` and Vatly retries once the
 * secret is set, instead of the `400` for a bad signature.
 */
export class VatlyWebhookSecretNotConfiguredError extends VatlyInvalidSignatureError {
  constructor(message = "No webhook secret is configured.") {
    super(message);
    this.name = "VatlyWebhookSecretNotConfiguredError";
  }
}

/** A correctly signed webhook body is not a valid delivery (not JSON, or no `id`, `eventName` or `object`). */
export class VatlyInvalidWebhookPayloadError extends VatlySdkError {
  constructor(message: string) {
    super(message);
    this.name = "VatlyInvalidWebhookPayloadError";
  }
}

function messageFrom(ctx: VatlyErrorContext): string | undefined {
  if (typeof ctx.body === "object" && ctx.body !== null && typeof ctx.body.message === "string") {
    return ctx.body.message;
  }
  return undefined;
}

export function errorFromResponse(ctx: VatlyErrorContext & { retryAfter?: number }): VatlyError {
  switch (ctx.status) {
    case 401:
      return new VatlyAuthError(ctx);
    case 403:
      return new VatlyForbiddenError(ctx);
    case 404:
      return new VatlyNotFoundError(ctx);
    case 409:
      return new VatlyConflictError(ctx);
    case 422:
      return new VatlyValidationError(ctx);
    case 429:
      return new VatlyRateLimitError(ctx);
    case 503:
      return new VatlyServiceUnavailableError(ctx);
    default:
      return new VatlyApiError(ctx);
  }
}
