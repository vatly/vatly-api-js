/**
 * Monetary value as returned by the Vatly API.
 *
 * IMPORTANT: `value` is intentionally a decimal string. NEVER coerce it to a
 * JavaScript `number` — IEEE-754 doubles cannot represent most decimal amounts
 * exactly, so `Number("0.1") + Number("0.2")` is the classic example of
 * precision loss. If you need to do arithmetic, use a decimal library
 * (decimal.js, big.js, dinero.js) or convert to integer minor units first.
 */
import { VatlyInvalidArgumentError } from "./errors.js";
import type { components } from "./generated/schema.js";

export type Money = components["schemas"]["Money"];

/**
 * The number of minor-unit digits of an ISO 4217 currency, from the runtime's
 * ICU data like vatly-api-php's `Money::toMinorUnits()`: 2 for EUR and USD,
 * 0 for JPY, 3 for BHD.
 */
export function currencyDecimals(currency: string): number {
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions()
      .maximumFractionDigits as number;
  } catch {
    throw new VatlyInvalidArgumentError(`Unknown currency: ${currency}`);
  }
}

/**
 * Convert a Money value to an integer count of minor units in its currency
 * (cents for EUR, yen for JPY). Returns a `bigint` to avoid precision loss on
 * large amounts. A negative value, as on a credit order, gives a negative
 * count, like vatly-api-php. Pass `decimals` only to override the currency's own.
 *
 * @example toMinorUnits({ value: "29.00", currency: "EUR" }) // -> 2900n
 * @example toMinorUnits({ value: "-39.00", currency: "EUR" }) // -> -3900n
 */
export function toMinorUnits(money: Money, decimals = currencyDecimals(money.currency)): bigint {
  if (!Number.isSafeInteger(decimals) || decimals < 0)
    throw new VatlyInvalidArgumentError("decimals must be a non-negative safe integer.");
  const parts = /^(-?)(\d+)(?:\.(\d+))?$/.exec(money.value);
  if (!parts) {
    throw new VatlyInvalidArgumentError(`Invalid Money value: ${money.value}`);
  }
  const [, sign, whole = "", frac = ""] = parts;
  // Zeros past the currency's digits change nothing ("17.350" EUR), like vatly-api-php.
  const significant = frac.length > decimals ? frac.replace(/0+$/, "") : frac;
  if (significant.length > decimals) {
    throw new VatlyInvalidArgumentError(
      `Money value "${money.value}" has more than ${decimals} fractional digits.`,
    );
  }
  const minor = BigInt(whole + significant.padEnd(decimals, "0"));
  return sign === "-" ? -minor : minor;
}

/**
 * Construct a Money value from a minor-unit integer count in `currency`. A
 * negative count gives a negative value, the inverse of {@link toMinorUnits}.
 *
 * @example fromMinorUnits(2900n, "EUR") // -> { value: "29.00", currency: "EUR" }
 */
export function fromMinorUnits<C extends Money["currency"]>(
  minor: bigint | number,
  currency: C,
  decimals = currencyDecimals(currency),
): Money & { currency: C } {
  if (!Number.isSafeInteger(decimals) || decimals < 0)
    throw new VatlyInvalidArgumentError("decimals must be a non-negative safe integer.");
  if (typeof minor === "number" && !Number.isSafeInteger(minor))
    throw new VatlyInvalidArgumentError(
      "Money minor units must be a safe integer; use bigint for large amounts.",
    );
  const big = typeof minor === "bigint" ? minor : BigInt(minor);
  const negative = big < 0n;
  const s = (negative ? -big : big).toString().padStart(decimals + 1, "0");
  const cut = s.length - decimals;
  const magnitude = decimals === 0 ? s : `${s.slice(0, cut)}.${s.slice(cut)}`;
  return { value: negative ? `-${magnitude}` : magnitude, currency };
}

/** Strict equality on `value` and `currency` (no normalization). */
export function moneyEquals(a: Money, b: Money): boolean {
  return a.value === b.value && a.currency === b.currency;
}
