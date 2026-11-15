import { describe, expect, it } from "vitest";
import {
  CARD_BRAND_LABEL,
  CARD_LENGTHS,
  CVV_LENGTH,
  TEST_CARDS,
  detectBrand,
  formatCardNumber,
  formatExpiry,
  isDeclineTestNumber,
  isExpired,
  luhnValid,
  parseExpiry,
  paymentLabel,
  toSavedCard,
} from "../cardUtils";

describe("cardUtils", () => {
  it.each([["4242424242424242", true], ["4242 4242 4242 4242", true], ["4242424242424241", false], ["5555555555554444", true], ["2223003122003222", true],
    ["378282246310005", true], ["4000000000000002", true], ["1234567812345678", false], ["", false], ["abcd", false]])("luhnValid(%s) is %s", (n, ok) => expect(luhnValid(n)).toBe(ok));

  it.each([["4242424242424242", "visa"], ["5105105105105100", "mastercard"], ["5555555555554444", "mastercard"], ["2221000000000000", "mastercard"],
    ["2720990000000000", "mastercard"], ["2220990000000000", null], ["2721000000000000", null], ["5000000000000000", null], ["5600000000000000", null],
    ["378282246310005", "amex"], ["341111111111111", "amex"], ["351111111111111", null], ["6011111111111117", null], ["", null]])("detectBrand(%s) is %s", (n, b) => expect(detectBrand(n)).toBe(b));

  it("isExpired: good through the end of the month", () => {
    const nov13 = new Date(2026, 10, 13).getTime();
    expect(isExpired(11, 2026, nov13)).toBe(false); expect(isExpired(10, 2026, nov13)).toBe(true);
    expect(isExpired(11, 2026, new Date(2026, 11, 1).getTime())).toBe(true); expect(isExpired(12, 2026, nov13)).toBe(false);
  });

  it("parseExpiry", () => { expect(parseExpiry("12/28")).toEqual({ month: 12, year: 2028 }); expect(parseExpiry("0128")).toEqual({ month: 1, year: 2028 });
    expect(parseExpiry("13/28")).toBeNull(); expect(parseExpiry("00/28")).toBeNull(); expect(parseExpiry("1/2")).toBeNull(); });

  it("parseExpiry takes spaces around the slash", () =>
    expect(parseExpiry(" 03 / 31 ")).toEqual({ month: 3, year: 2031 }));

  it("formatCardNumber", () => { expect(formatCardNumber("4242424242424242")).toBe("4242 4242 4242 4242");
    expect(formatCardNumber("378282246310005")).toBe("3782 822463 10005"); expect(formatCardNumber("42424")).toBe("4242 4"); });

  it("formatCardNumber drops non-digits and stops at the longest length", () => {
    expect(formatCardNumber("4242-4242 abc")).toBe("4242 4242");
    expect(formatCardNumber("4".repeat(25)).replace(/ /g, "")).toHaveLength(19);
    expect(formatCardNumber("3782822463100059999")).toBe("3782 822463 10005");
  });

  it("formatExpiry pads the month and keeps two year digits", () => {
    expect(formatExpiry(12, 2028)).toBe("12/28");
    expect(formatExpiry(3, 2031)).toBe("03/31");
  });

  it("paymentLabel", () => { expect(paymentLabel({ id: "x", kind: "card", brand: "mastercard", last4: "4444", isDefault: false })).toBe("Mastercard ending 4444");
    expect(paymentLabel({ id: "cod", kind: "cod", isDefault: true })).toBe("Cash on delivery"); });

  it("toSavedCard keeps only the allowed fields", () => expect(Object.keys(toSavedCard({ number: "4242 4242 4242 4242", holder: " Nour Adel ",
    expiry: "12/30", cvv: "123", nickname: "", makeDefault: false })).sort()).toEqual(["brand", "expMonth", "expYear", "holder", "last4"]));

  it("toSavedCard trims and keeps a nickname when given", () =>
    expect(toSavedCard({ number: "5555 5555 5555 4444", holder: " Nour Adel ", expiry: "07/29", cvv: "321", nickname: " Work ", makeDefault: true }))
      .toEqual({ brand: "mastercard", last4: "4444", expMonth: 7, expYear: 2029, holder: "Nour Adel", nickname: "Work" }));

  it.each([["4000 0000 0000 0002", true], ["4000000000000002", true], ["4242424242424242", false], ["", false]])(
    "isDeclineTestNumber(%s) is %s", (n, ok) => expect(isDeclineTestNumber(n)).toBe(ok));

  it("toSavedCard flags the declining test card", () => {
    const saved = toSavedCard({ number: "4000 0000 0000 0002", holder: "Omar Khaled", expiry: "12/39", cvv: "123", nickname: "", makeDefault: false });
    expect(Object.keys(saved).sort()).toEqual(["brand", "declines", "expMonth", "expYear", "holder", "last4"]);
    expect(saved).toMatchObject({ declines: true, last4: "0002" });
  });

  it("the tables cover every brand, and the test cards pass", () => {
    expect(CARD_BRAND_LABEL).toEqual({ visa: "Visa", mastercard: "Mastercard", amex: "American Express" });
    expect(CARD_LENGTHS).toEqual({ visa: [13, 16, 19], mastercard: [16], amex: [15] });
    expect(CVV_LENGTH).toEqual({ visa: 3, mastercard: 3, amex: 4 });
    expect(TEST_CARDS.map(({ number }) => number)).toEqual(["4242 4242 4242 4242", "5555 5555 5555 4444", "4000 0000 0000 0002"]);
    TEST_CARDS.forEach(({ brand, number }) => {
      expect(detectBrand(number)).toBe(brand);
      expect(luhnValid(number)).toBe(true);
    });
  });
});
