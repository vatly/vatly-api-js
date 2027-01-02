# Changelog

All notable changes to `@getvatly/sdk` are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## 1.0.0 - 2027-01-02

The first stable release, at parity with vatly-api-php v1.0.0. From here on,
minor and patch releases don't break code that uses the public API; see the
backward-compatibility policy in `docs/README.md`. To upgrade from an alpha,
follow [UPGRADE-1.0.md](UPGRADE-1.0.md).

### Added

- `customers.listOrders(customerId, params?)` and `listAllOrders()` for
  `GET /customers/{customerId}/orders`, newest first.
- Webhook events `order.chargeback_completed` (a `Chargeback`) and
  `customer.newsletter_consent_given` (a `Customer`), with
  `WebhookEventName.OrderChargebackCompleted` and
  `WebhookEventName.CustomerNewsletterConsentGiven`.
- `VatlySdkError`, the root of everything the SDK throws, like vatly-api-php's
  `VatlyException`. `VatlyError` (HTTP and network errors) extends it.
- `VatlyConfigurationError` and `VatlyInvalidArgumentError` for client
  configuration and invalid arguments.
- `VatlyWebhookSecretNotConfiguredError`, a `VatlyInvalidSignatureError`, for a
  missing, empty or blank webhook secret: answer `503` so Vatly retries.
- `VatlyInvalidWebhookPayloadError` for a correctly signed body that is not
  JSON or lacks `id`, `eventName` or `object`.
- `currencyDecimals(currency)`, and the `NewsletterConsent` type.
- A backward-compatibility policy in `docs/README.md` and an upgrade guide,
  `UPGRADE-1.0.md`.

### Changed

- **Breaking:** `toMinorUnits()` and `fromMinorUnits()` use the currency's own
  minor unit (0 for JPY, 3 for BHD) instead of always 2. EUR and USD are
  unchanged. Pass `decimals` to override.
- `toMinorUnits()` accepts zeros past the currency's digits (`"17.350"` EUR is
  `1735n`), like vatly-api-php; other extra digits still throw.
- An id that isn't valid Unicode, a request body that can't be serialized to
  JSON (such as a `bigint`) and an invalid header name throw
  `VatlyInvalidArgumentError` (`VatlyConfigurationError` for `defaultHeaders`)
  instead of a built-in `URIError` or `TypeError`, before anything is sent.
- **Breaking:** `toMinorUnits()` and `fromMinorUnits()` accept negative amounts
  and keep the sign (`"-39.00"` is `-3900n`), like vatly-api-php. The API
  returns negative totals on credit orders, which made `toMinorUnits()` throw
  on real orders.
- **Breaking:** `VatlyInvalidSignatureError` extends `VatlySdkError` instead of
  `Error`. A signed body that isn't JSON throws
  `VatlyInvalidWebhookPayloadError` instead of `VatlyInvalidSignatureError`,
  and one without `id`, `eventName` or `object`, accepted before, now throws it
  too. The `products[].trialDays` check in `checkouts.create()` throws
  `VatlyInvalidArgumentError` instead of `RangeError`. A missing webhook secret
  is reported before a missing signature header.
- **Breaking:** Configuration, Money, email and webhook-helper argument errors
  throw `VatlyConfigurationError` or `VatlyInvalidArgumentError` instead of
  `Error`, `TypeError` or `RangeError`.
- **Breaking:** `baseUrl` must use https; plain http is allowed only for a
  loopback host, so the API key never travels in clear text.
- **Breaking:** An `Idempotency-Key` in `defaultHeaders` is ignored. It was sent
  with every request, so mutations replayed each other. Pass `idempotencyKey`
  per request.
- A whitespace-only webhook secret counts as not configured.
- Comments no longer suggest deduplicating on the unsigned `Vatly-Event-Id`
  header; dedupe on the signed `event.id`.
- The OpenAPI snapshot and generated types match docs.vatly.com/openapi.yaml.
  New: `Customer.newsletterConsent`, `CheckoutProduct.discounts`,
  `Order.cancellationReason: subscription_canceled`, the `account_suspended`
  error code on `403`, and a `409` with
  `details.retry_with_new_idempotency_key` on simulate-payment. `Money` values
  can be negative (credit note orders), while a refund request amount cannot.
  `renewedUntil` is the end of the last paid billing period: Vatly sets it from
  a subscription's start unless it has a trial, and clears it after an
  immediate change of interval or billing date until the next paid renewal.

## 0.3.0-alpha.8 - 2026-12-03

### Added

- `RefundLine.originalOrderLineId`, `productType` and `productId`, also in
  `refund.*` webhooks: the refunded order line's `id` (the `itemId` of a partial
  refund request) and its product, so you can tell which product a refund was
  for. Older refunds have them too.
- `VatlyServiceUnavailableError` for `503` responses, with `retryAfter`. It
  extends `VatlyApiError`, so existing `instanceof VatlyApiError` checks still
  match. A `503` is answered before processing, so the SDK's automatic retry
  with the same `Idempotency-Key` is safe.
- `VatlyError.code` and `VatlyErrorBody.code`: the error body's machine-readable
  `code`, such as `service_unavailable`. Unknown values are kept as is.
- `UpdateOneOffProductRequest.taxBehavior` and
  `UpdateSubscriptionPlanRequest.taxBehavior`: changeable until the product or
  plan is first sold, `409` after that.

### Changed

- The OpenAPI snapshot and generated types match docs.vatly.com/openapi.yaml
  (vatly-docs `0fae581`).

## 0.3.0-alpha.7 - 2026-12-01

### Changed

- The OpenAPI snapshot and generated types match docs.vatly.com/openapi.yaml.
  `operations["cancelSubscription"]` now types its `422` as the shared
  validation error (`ValidationFailed`): Vatly returns it only for an invalid
  `immediately`. A repeated cancel is a `204` no-op without a webhook.

## 0.3.0-alpha.6 - 2026-11-30

### Added

- Checkout discounts: `checkouts.create` takes `discounts`, at most one entry for
  now, each a `percentage` or a fixed EUR `amount` with an optional
  `description`. The new `CheckoutDiscount` type allows one of `percentage` and
  `amount`, not both. The `amount` follows the products' tax basis, also on a
  subscription's first payment after its trial. Validation errors are keyed
  `discounts.0.*`.
- `Order.discounts` and `OrderLine.discounts`, also in `order.*` webhooks: the
  `Discount[]` on the order and each line's share, empty when none. `amount`
  always excludes taxes. `discountType` is typed as `DiscountType`, which accepts
  any string besides `percentage` and `fixed_amount`.
- `VatlyClient.addVersionString(token)`: packages that wrap a client append
  their `vendor/package/version` token, such as `getvatly/fluent/0.1.0-alpha.4`,
  to the `User-Agent` and to a new `integrations` field of `Vatly-Client-Info`.
  `Vatly-Client-Info` is unchanged while no token is added.

### Changed

- The `User-Agent` starts with `getvatly/sdk/<version>` and the runtime, such as
  `getvatly/sdk/0.3.0-alpha.5 Node/22.11.0`, instead of `vatly-sdk-js/<version>`,
  matching the `vatly/vatly-api-php/<version>` format of the PHP SDK. A custom
  `userAgent` option still replaces the SDK's own tokens.
- `Order` and `OrderLine` require `discounts`, so code that builds these
  objects itself, such as test fixtures, needs `discounts: []`.
- Order line `subtotal`, `taxes` and `total` are net of discounts; `basePrice`
  is the unit price before discounts.
- `banktransfer` can be selected in test mode; only `paybybank` cannot.

## 0.3.0-alpha.5 - 2026-11-25

### Added

- `Refund.metadata`: the `metadata` sent when the refund was created, also in
  `refund.*` webhooks. Always present, `null` when none was sent (including for
  older refunds). `orders.createRefund` and `orders.createFullRefund` send
  `metadata` when you pass it.
- Checkout `locale` accepts `cs`, `ca`, `da`, `el`, `fi`, `hu`, `is`, `lt`, `lv`,
  `nb`, `sk`, `sl`, `sv` and `tr`.
- One-off product `productType` accepts `digital_download`, `online_course` and
  `audiobook`. Response types include them too, so exhaustive `switch`es over
  `productType` need the new cases.

### Changed

- `checkouts.create` rejects `products[].trialDays` below `1` with a `RangeError`
  before sending the request. The API now returns `422` for those values, and
  for a `trialDays` on a one-off product; omit it or pass `null` for no trial.
- Request fields the API marks nullable accept `null`, meaning the same as
  omitting them: checkout `metadata`, `products[].price` and
  `products[].trialDays`, customer and refund `metadata`, and subscription update
  `anchor`. The request types already allowed `null`.
- Request `metadata` must be an object of string values with at most 50 keys,
  keys up to 40 characters and values up to 500 characters; the API returns
  `422` otherwise.
- Refunding an order that is not a sale (a payment-method authorization or a
  billing-details verification charge) returns `422` with `details.orderType`.
- The API logs request fields its spec does not define and will reject them
  later. The SDK sends only the body you pass, and its request types allow only
  spec-defined fields, so typed calls are unaffected.
- Subscription plan creation and updates accept only monthly (`interval: "month"`,
  `intervalCount: 1`) or yearly (`interval: "year"`, `intervalCount: 1`) billing,
  in live and test mode; the API returns `422` for anything else. On update, send
  `interval` and `intervalCount` together. `CreateSubscriptionPlanRequest` and
  `UpdateSubscriptionPlanRequest` are narrowed to match. Response types still
  accept `day`, `week`, and higher counts, which existing plans may return.
- Refresh the OpenAPI snapshot from docs.vatly.com (SHA-256 `a8aff52f…`, the
  production bundle of vatlify #2984).

## 0.3.0-alpha.4 - 2026-11-13

### Added

- `OrderLine.relatedResources.subscriptionId`: the subscription a signup, renewal
  or immediate-update order line belongs to. `relatedResources` is `null` on
  historical and unrelated lines and may be absent from older payloads;
  `subscriptionId` is `null` while a signup's subscription is not yet available.
  `productType`/`productId` keep their meaning. An ID does not prove activation
  or entitlement.

### Changed

- Refresh the OpenAPI snapshot from docs.vatly.com (SHA-256 `5e648169…`, vatly-docs
  `66c8205`). The only contract change is the additive order-line field above.

## 0.3.0-alpha.3 - 2026-11-09

### Fixed

- Reject empty successful responses, unexpected 204 responses, and JSON `null`
  for operations that require a resource or page. Errors include the HTTP status,
  method, URL, and response body. Documented no-content operations still accept
  empty success responses.
- Preserve request method, URL, and cause in connection, timeout, and caller-abort
  errors, including aborts during retry backoff.

## 0.3.0-alpha.2 - 2026-11-09

### Fixed

- Serialize explicit subscription cancellation `immediately` values as `1`/`0`,
  matching the production API's boolean validation; omitted values remain omitted.

### Added

- Regression coverage for customer creation, webhook endpoints, subscriptions,
  orders, and refunds (PR #10), plus packaged cancellation-query checks.
- Explicit alpha stability notices: every alpha may include breaking changes.

### Changed

- Upgrade GitHub Actions to versions using the Node 24 action runtime while
  retaining SDK compatibility checks on Node 20, 22, and 24.

## 0.3.0-alpha.1 - 2026-11-08

### Added

- Coverage of all 50 REST operations in the production OpenAPI 3.1.0 snapshot
  from docs.vatly.com, with source commit and SHA-256 recorded in `spec/README.md`.
- Customer identity updates and short-lived customer portal sessions.
- Product/plan creation, updates, archive/unarchive, and `includeArchived` filters.
- Webhook endpoint management and the full 32-name typed delivery catalogue,
  including subscription updates/nonpayment and product/plan lifecycle events.
- Typed deterministic renewal/payment simulation helpers, guarded to test mode.
- `VatlyConflictError`, optional structured `.details`, and safe `in_progress`
  idempotency-conflict retries. Unknown outcomes require caller reconciliation.
- Offline generated-contract drift check, tests against every documented route,
  and isolated tarball tests exercising ESM/CJS over real local HTTP, independently
  signed webhooks, NodeNext/Bundler declarations, and compiled examples.
- Full operation reference, alpha migration notes and updated usage guides.
- Safe customer-portal and endpoint-provisioning examples, with every shipped
  example compiled against the installed package.

### Changed

- Package renamed to `@getvatly/sdk`; GitHub metadata targets `vatly/vatly-api-js`.
- Version is a prerelease and publication defaults to the `alpha` npm dist-tag.
- Webhook helpers return a disjoint known/unsupported event union. Check the
  SDK-owned `known` flag before narrowing `eventName`; unknown signed deliveries
  retain their envelope and an `unknown` object for durable triage.
- Remove the public production/staging `server` selector, `VatlyServer`, and
  environment-specific URL constants. Both live and test keys use the Vatly API
  URL, exported as `VATLY_BASE_URL`; explicit `baseUrl` overrides remain supported.
- Conditional ESM/CJS exports resolve matching `.d.ts` / `.d.cts` declarations.
  Packing builds the SDK and includes docs, examples, banner, and OpenAPI reference.
- Money currencies and pagination link fields now derive directly from generated
  schemas. `fromMinorUnits` preserves the literal currency for EUR-only requests.
- Generation uses the locked installed generator with no OpenAPI downgrade or
  network dependency during builds. Optional server-defaulted fields stay optional.
- Subscription cancellation returns `void` (204) and accepts `immediately` in
  options; billing-update methods return a hosted link, not a subscription.
- `fastForwardRenewal(id, body?, opts?)` returns a typed subscription. The obsolete
  transaction-based `simulatePaymentFailure` is replaced by `simulateOrderPayment`.

### Fixed

- Bind the fetch transport to its global receiver so Cloudflare workerd does not
  reject requests with `Illegal invocation`. Verified with a real read-only API call.
- Expose the production customer email filter in `CustomerListParams`.
- Timeouts remain active through body consumption; cancellation interrupts
  backoff, and an already-aborted request never reaches fetch.
- Header merging is case-insensitive and header-supplied idempotency keys are
  honored without auto-generation overwriting them.
- `Retry-After` supports HTTP-date and zero seconds without truncating long waits
  to 60 seconds. Malformed nonempty JSON success bodies raise a typed API error.
- Auto-pagination rejects broken/repeating cursors instead of truncating or looping.
- Money conversion rejects fractional/unsafe numeric minor units rather than
  silently truncating or losing precision. Large `bigint` values remain exact.
- Webhook examples deduplicate the signed event ID after verification, rather
  than trusting an unsigned event-ID header before signature verification.

### Validation limits

- Authenticated Vatly integration tests and edge-runtime deployment tests have
  not been run. Account-specific credentials/resources and npm scope access are
  needed before external release validation.

## Earlier unreleased baseline work

### Added

- Typed webhook payload→event processing: `constructWebhookEvent` /
  `constructWebhookEventFromRequest` return a discriminated `VatlyWebhookEvent`
  whose `object` narrows to the exact resource when you `switch` on `eventName`.
  Plus `WebhookEventName` constants, `WEBHOOK_EVENT_NAMES`, `isWebhookEventName()`,
  and `toWebhookEvent()`.
- `WebhookDelivery` and `Webhook` are now exported types.
- A verbatim `openapi.yaml` reference at the repo root, regenerated on every
  `pnpm gen`.
- Request-level test coverage for every resource (checkouts, customers,
  one-off-products, subscription-plans, orders, refunds, chargebacks,
  webhook-events).
- Automated npm release workflow with build provenance.

### Changed

- `constructEvent` / `constructEventFromRequest` now return `WebhookDelivery`
  (the inbound POST envelope — covers the `webhook.setup` verification call and
  makes `links` optional) instead of the persisted `WebhookEvent`. The persisted
  shape is still exported as `WebhookEvent` and returned by
  `client.webhookEvents.get()`.

## [0.2.0]

Initial development baseline — the SDK's first feature-complete surface, ahead
of the first tagged npm release.

### Added

- Typed resource clients for checkouts, customers, one-off-products,
  subscription-plans, orders (incl. nested refunds and chargebacks), refunds,
  chargebacks, subscriptions, and webhook-events.
- `subscriptions.resume()` and deprecated aliases for the renamed hosted-link
  methods.
- Cursor pagination with `list()` / `listAll()` async iteration.
- Retries with exponential backoff + jitter, `Retry-After` support, and an
  automatic `Idempotency-Key` on every mutating request (incl. DELETE).
- Multi-runtime webhook signature verification (Web Crypto; Node 20+, Workers,
  Vercel Edge, Deno, Bun) with multi-secret rotation support.
- Typed error classes per HTTP status, Punycode email helpers, and `Money`
  minor-unit helpers.
- Types generated from the Vatly OpenAPI spec.

[Unreleased]: https://github.com/vatly/vatly-api-js/commits/main
