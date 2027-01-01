# Upgrading to 1.0

This lists what to change when you upgrade from 0.3.0-alpha.8 or earlier. The
[CHANGELOG](CHANGELOG.md) has the details. From 1.0, minor and patch releases
don't break code that uses the public API; see
[Backward compatibility](docs/README.md#backward-compatibility).

## Requirements

- Node.js 20 or later, or an edge runtime with `fetch` and Web Crypto.
- `@getvatly/fluent` users: a release that allows `@getvatly/sdk` `^1.0`.

## Client

- Use an https `baseUrl`. Plain http is accepted only for `localhost`,
  `127.0.0.1` and `[::1]`.
- Remove `Idempotency-Key` from `defaultHeaders`; it is now ignored. Pass
  `{ idempotencyKey }` per request when you need your own key. Without one,
  POST and PATCH get a fresh key automatically.

## Errors

- Catch `VatlySdkError` to handle anything the SDK throws. `VatlyError` still
  covers HTTP and network failures, with `status`.
- Replace `instanceof Error`, `TypeError` or `RangeError` checks on SDK
  configuration and argument errors with `VatlyConfigurationError` or
  `VatlyInvalidArgumentError`.

## Money

- `toMinorUnits()` and `fromMinorUnits()` now use the currency's own minor
  unit. Nothing changes for EUR and USD. If you passed `decimals` to work
  around the old default, you can drop it.
- Negative amounts, which the API returns on credit orders, no longer throw:
  `toMinorUnits()` returns a negative count and `fromMinorUnits()` accepts one.
  Code that relied on the throw to reject negatives must check the sign itself.

## Webhooks

- A missing, empty or blank secret throws
  `VatlyWebhookSecretNotConfiguredError`. It extends
  `VatlyInvalidSignatureError`, so existing handlers keep working; answer `503`
  for it so Vatly retries once the secret is set.
- A correctly signed body that isn't JSON now throws
  `VatlyInvalidWebhookPayloadError` instead of `VatlyInvalidSignatureError`.
  A body that lacks `id`, `eventName` or `object` was accepted before and is
  now refused with the same error; real Vatly deliveries always carry all
  three, but test fixtures you sign yourself may need an `id`. Catch both
  errors and answer `400`.
- Dedupe on the signed `event.id`, never on the `Vatly-Event-Id` header.
- Handle the new events `order.chargeback_completed` and
  `customer.newsletter_consent_given`, or let your `default` branch
  acknowledge them.
