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
 * large amounts. The result is always positive or zero; the spec's pattern
 * disallows negatives. Pass `decimals` only to override the currency's own.
 *
 * @example toMinorUnits({ value: "29.00", currency: "EUR" }) // -> 2900n
 */
export function toMinorUnits(money: Money, decimals = currencyDecimals(money.currency)): bigint {
  if (!Number.isSafeInteger(decimals) || decimals < 0)
    throw new VatlyInvalidArgumentError("decimals must be a non-negative safe integer.");
  if (!/^\d+(\.\d{1,})?$/.test(money.value)) {
    throw new VatlyInvalidArgumentError(`Invalid Money value: ${money.value}`);
  }
  const [whole, frac = ""] = money.value.split(".");
  if (frac.length > decimals) {
    throw new VatlyInvalidArgumentError(
      `Money value "${money.value}" has more than ${decimals} fractional digits.`,
    );
  }
  const padded = frac.padEnd(decimals, "0");
  return BigInt(whole + padded);
}

/**
 * Construct a Money value from a minor-unit integer count in `currency`.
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
  if (big < 0n) {
    throw new VatlyInvalidArgumentError("Money minor units cannot be negative.");
  }
  const s = big.toString().padStart(decimals + 1, "0");
  const cut = s.length - decimals;
  const value = decimals === 0 ? s : `${s.slice(0, cut)}.${s.slice(cut)}`;
  return { value, currency };
}

/** Strict equality on `value` and `currency` (no normalization). */
export function moneyEquals(a: Money, b: Money): boolean {
  return a.value === b.value && a.currency === b.currency;
}
