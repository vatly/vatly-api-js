import { describe, expect, it } from "vitest";
import { VatlyInvalidArgumentError } from "./errors.js";
import { type Money, fromMinorUnits, moneyEquals, toMinorUnits } from "./money.js";

describe("Money", () => {
  it("rejects lossy numeric minor units and preserves large bigint values", () => {
    for (const value of [1.5, Number.MAX_SAFE_INTEGER + 1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => fromMinorUnits(value, "EUR")).toThrow(VatlyInvalidArgumentError);
    }
    expect(fromMinorUnits(9007199254740993n, "EUR").value).toBe("90071992547409.93");
    for (const decimals of [-1, 1.5, Number.NaN]) {
      expect(() => fromMinorUnits(123n, "EUR", decimals)).toThrow(VatlyInvalidArgumentError);
      expect(() => toMinorUnits({ value: "1.23", currency: "EUR" }, decimals)).toThrow(
        VatlyInvalidArgumentError,
      );
    }
  });

  it("keeps value as a string through round-trip", () => {
    const m: Money = { value: "99.99", currency: "EUR" };
    const minor = toMinorUnits(m);
    expect(typeof minor).toBe("bigint");
    expect(minor).toBe(9999n);
    const back = fromMinorUnits(minor, "EUR");
    expect(back.value).toBe("99.99");
    expect(typeof back.value).toBe("string");
  });

  it("handles whole-number values", () => {
    const m: Money = { value: "29", currency: "EUR" };
    expect(toMinorUnits(m)).toBe(2900n);
    expect(fromMinorUnits(2900n, "EUR").value).toBe("29.00");
  });

  it("rejects values with too many fractional digits", () => {
    const m: Money = { value: "1.234", currency: "EUR" };
    expect(() => toMinorUnits(m)).toThrow(/fractional digits/);
    expect(() => toMinorUnits({ value: "17.3501", currency: "EUR" })).toThrow(/fractional digits/);
  });

  it("accepts zeros past the currency's digits, like vatly-api-php", () => {
    expect(toMinorUnits({ value: "17.350", currency: "EUR" })).toBe(1735n);
    expect(toMinorUnits({ value: "-17.3500", currency: "EUR" })).toBe(-1735n);
    expect(toMinorUnits({ value: "100.00", currency: "JPY" } as unknown as Money)).toBe(100n);
    expect(() => toMinorUnits({ value: "100.50", currency: "JPY" } as unknown as Money)).toThrow(
      /fractional digits/,
    );
  });

  it("rejects malformed values", () => {
    expect(() => toMinorUnits({ value: "abc", currency: "EUR" })).toThrow(/Invalid Money/);
  });

  it("does not coerce to number anywhere in the pipeline", () => {
    // Sanity: the precision-losing constant 0.1 + 0.2 round-trips intact.
    const m: Money = { value: "0.30", currency: "EUR" };
    expect(toMinorUnits(m)).toBe(30n);
    expect(fromMinorUnits(30n, "EUR").value).toBe("0.30");
  });

  it("uses the currency's own minor unit, not always cents", () => {
    // Not yet enabled by the API, so cast past the generated currency union.
    const jpy = { value: "100", currency: "JPY" } as unknown as Money;
    const bhd = { value: "1.234", currency: "BHD" } as unknown as Money;
    expect(toMinorUnits(jpy)).toBe(100n);
    expect(toMinorUnits(bhd)).toBe(1234n);
    expect(toMinorUnits({ value: "29.5", currency: "EUR" })).toBe(2950n);
    expect(fromMinorUnits(100n, "JPY" as Money["currency"]).value).toBe("100");
    expect(fromMinorUnits(1234n, "BHD" as Money["currency"]).value).toBe("1.234");
    expect(() => toMinorUnits({ value: "1.5", currency: "JPY" } as unknown as Money)).toThrow();
  });

  it("keeps the sign of negative amounts, as on credit orders", () => {
    // The API returns e.g. total "-39.00" on a paid credit order.
    expect(toMinorUnits({ value: "-39.00", currency: "EUR" })).toBe(-3900n);
    expect(toMinorUnits({ value: "-0.05", currency: "EUR" })).toBe(-5n);
    expect(toMinorUnits({ value: "-100", currency: "JPY" } as unknown as Money)).toBe(-100n);
    expect(fromMinorUnits(-3900n, "EUR").value).toBe("-39.00");
    expect(fromMinorUnits(-5, "EUR").value).toBe("-0.05");
    expect(fromMinorUnits(-100n, "JPY" as Money["currency"]).value).toBe("-100");
    for (const value of ["--1.00", "-", "-.50", "1.00-", "+1.00"]) {
      expect(() => toMinorUnits({ value, currency: "EUR" })).toThrow(VatlyInvalidArgumentError);
    }
  });

  it("moneyEquals is strict on both fields", () => {
    expect(
      moneyEquals({ value: "1.00", currency: "EUR" }, { value: "1.00", currency: "EUR" }),
    ).toBe(true);
    expect(moneyEquals({ value: "1.00", currency: "EUR" }, { value: "1.0", currency: "EUR" })).toBe(
      false,
    );
    expect(
      moneyEquals({ value: "1.00", currency: "EUR" }, { value: "1.00", currency: "USD" }),
    ).toBe(false);
  });
});
