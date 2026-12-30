import { describe, expect, it } from "vitest";
import { depositMonthsOf, fixedDepositMadOf } from "./zones";

describe("depositMonthsOf", () => {
  it("uses the confirmed Agafay and Salma deposits without changing furnishing", () => {
    expect(depositMonthsOf({ id: "agafay", reference: "DP-26-AGFAY", meuble: true })).toBe(3);
    expect(depositMonthsOf({ id: "salma", reference: "DP-26-SALMA", meuble: false })).toBe(2);
  });
  it("retains existing per-property exceptions and ordinary defaults", () => {
    expect(depositMonthsOf({ id: "5ae8e008-1dc3-4e27-8e5f-d056dfd0daca", reference: "DP-26-GATLS", meuble: false })).toBe(2);
    expect(depositMonthsOf({ id: "another", reference: null, meuble: true })).toBe(2);
    expect(depositMonthsOf({ id: "another", reference: null, meuble: false })).toBe(1);
    expect(depositMonthsOf({ id: "another", reference: null, meuble: null })).toBeNull();
  });
});

describe("Maison Chwiter deposit", () => {
  it("uses the confirmed fixed MAD figure rather than two months of rent", () => {
    const chwiter = { id: "chwiter", reference: " dp-26-chw20 ", meuble: true };
    expect(fixedDepositMadOf(chwiter)).toBe(50000);
    expect(depositMonthsOf(chwiter)).toBeNull();
    const another = { id: "another", reference: "DP-26-OTHER", meuble: true };
    expect(fixedDepositMadOf(another)).toBeNull();
    expect(depositMonthsOf(another)).toBe(2);
  });
});
