import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { detectCurrency, parseAmount, parseMerchant } from "../src/lib/voyager/webhook-parse";

const notification = "JB HI-FI GROUP PTY LTD: A$341.50 with Mastercard Corporate";

describe("phone expense notifications", () => {
  it("recognizes the reported A$ notification as AUD regardless of voyage currency", () => {
    assert.equal(detectCurrency(notification, "USD"), "AUD");
    assert.equal(detectCurrency(notification, "ILS"), "AUD");
  });

  it("extracts the merchant before the colon", () => {
    assert.equal(parseMerchant(notification), "JB HI-FI GROUP PTY LTD");
  });

  it("preserves the notification amount", () => {
    assert.equal(parseAmount(notification), 341.50);
  });

  for (const [symbol, currency] of [
    ["AU$", "AUD"], ["NZ$", "NZD"], ["C$", "CAD"],
    ["CA$", "CAD"], ["S$", "SGD"], ["SG$", "SGD"], ["US$", "USD"],
  ] as const) {
    it(`recognizes ${symbol} as ${currency}`, () => {
      assert.equal(detectCurrency(`${symbol}42.50`, "ILS"), currency);
    });
  }

  it("retains the voyage fallback for unqualified dollar amounts", () => {
    assert.equal(detectCurrency("$42.50", "AUD"), "AUD");
    assert.equal(detectCurrency("$42.50", "ILS"), "USD");
  });

  it("does not treat dollar suffixes inside merchant words as qualified currencies", () => {
    assert.equal(detectCurrency("IKEA$42.50", "USD"), "USD");
  });

  it("retains existing merchant and currency formats", () => {
    assert.equal(parseMerchant("₪42.50 at Super-Pharm with Mastercard"), "Super-Pharm");
    assert.equal(detectCurrency("Paid AUD 42.50", "USD"), "AUD");
    assert.equal(detectCurrency("NT$42.50", "USD"), "TWD");
    assert.equal(parseMerchant("Notification: payment approved"), null);
  });
});