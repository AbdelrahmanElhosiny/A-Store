import { CardBrand, PaymentMethod } from "./types";

// Cards, without anything to steal: these helpers read what the form holds,
// but a saved card keeps only its brand, last 4 digits, expiry, holder and
// nickname (toSavedCard), plus `declines` for Stripe's decline test card.
// The full number and the CVV stay in the form.

export const CARD_BRAND_LABEL: Record<CardBrand, string> = {
  visa: "Visa",
  mastercard: "Mastercard",
  amex: "American Express",
};

// the lengths each brand issues, in digits
export const CARD_LENGTHS: Record<CardBrand, number[]> = {
  visa: [13, 16, 19],
  mastercard: [16],
  amex: [15],
};

export const CVV_LENGTH: Record<CardBrand, number> = {
  visa: 3,
  mastercard: 3,
  amex: 4,
};

// the payment networks' published test numbers: they pass every check here
// and charge nobody. Stripe's 4000 0000 0000 0002 saves too, but is always
// declined at checkout.
export const TEST_CARDS: { brand: CardBrand; number: string; declines?: true }[] = [
  { brand: "visa", number: "4242 4242 4242 4242" },
  { brand: "mastercard", number: "5555 5555 5555 4444" },
  { brand: "visa", number: "4000 0000 0000 0002", declines: true },
];

// Stripe's public always-decline test number
export const DECLINE_TEST_NUMBER = "4000000000000002";

const MAX_DIGITS = 19;

// a card's nickname, in the form, the rename box and the saved card
export const NICKNAME_MAX = 24;

// 13 digits or more in a row, single spaces or dashes allowed between them:
// the shortest card number. The name on the card and the nickname are
// saved, so a number typed there by mistake must not be.
const CARD_NUMBER_RUN = /\d(?:[ -]?\d){12,}/;
export const hasCardNumber = (text: string): boolean => CARD_NUMBER_RUN.test(text);

const digitsOf = (number: string) => number.replace(/\D/g, "");

export const isDeclineTestNumber = (number: string): boolean =>
  digitsOf(number) === DECLINE_TEST_NUMBER;

// by the leading digits: Visa 4; Mastercard 51–55 and 2221–2720; Amex 34, 37
export const detectBrand = (number: string): CardBrand | null => {
  const digits = digitsOf(number);
  if (digits.startsWith("4")) return "visa";
  if (/^3[47]/.test(digits)) return "amex";
  if (/^5[1-5]/.test(digits)) return "mastercard";
  const first4 = Number(digits.slice(0, 4));
  if (digits.length >= 4 && first4 >= 2221 && first4 <= 2720) return "mastercard";
  return null;
};

// the Luhn checksum, which catches a mistyped digit or two swapped ones
export const luhnValid = (number: string): boolean => {
  const digits = digitsOf(number);
  if (!digits) return false;
  let sum = 0;
  for (let i = 0; i < digits.length; i += 1) {
    let digit = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
  }
  return sum % 10 === 0;
};

// "MM/YY", "MM / YY" or "MMYY"; the year is 20YY
export const parseExpiry = (text: string): { month: number; year: number } | null => {
  const match = /^\s*(\d{2})\s*\/?\s*(\d{2})\s*$/.exec(text);
  if (!match) return null;
  const month = Number(match[1]);
  if (month < 1 || month > 12) return null;
  return { month, year: 2000 + Number(match[2]) };
};

// A card is good through the last day of its month, in local time
export const isExpired = (expMonth: number, expYear: number, now: number): boolean =>
  now >= new Date(expYear, expMonth, 1).getTime(); // month is 0-based: the 1st of the next month

// Groups of 4 (Amex 4-6-5), digits only, never longer than any brand issues
export const formatCardNumber = (number: string): string => {
  const isAmex = detectBrand(number) === "amex";
  const digits = digitsOf(number).slice(0, isAmex ? 15 : MAX_DIGITS);
  if (isAmex)
    return [digits.slice(0, 4), digits.slice(4, 10), digits.slice(10)]
      .filter(Boolean)
      .join(" ");
  return digits.replace(/(\d{4})(?=\d)/g, "$1 ");
};

export const formatExpiry = (expMonth: number, expYear: number): string =>
  `${String(expMonth).padStart(2, "0")}/${String(expYear % 100).padStart(2, "0")}`;

export const paymentLabel = (method: PaymentMethod): string =>
  method.kind === "cod"
    ? "Cash on delivery"
    : `${method.brand ? CARD_BRAND_LABEL[method.brand] : "Card"} ending ${method.last4 ?? ""}`;

// what the add-card form holds; only toSavedCard's result leaves it
export interface CardFormValues {
  number: string;
  holder: string;
  expiry: string;
  cvv: string;
  nickname: string;
  makeDefault: boolean;
}

// a card as it's saved: never the full number, never the CVV
export interface NewCard {
  brand: CardBrand;
  last4: string;
  expMonth: number;
  expYear: number;
  holder: string;
  nickname?: string;
  // only for the decline test number; absent on every other card
  declines?: true;
}

// Field by field, never a spread, so nothing else in the form can slip in.
// Run on values the form has already validated.
export const toSavedCard = (values: CardFormValues): NewCard => {
  const digits = digitsOf(values.number);
  const brand = detectBrand(digits);
  const expiry = parseExpiry(values.expiry);
  if (!brand || !expiry) throw new Error("toSavedCard: validate the form first");
  const card: NewCard = {
    brand,
    last4: digits.slice(-4),
    expMonth: expiry.month,
    expYear: expiry.year,
    holder: values.holder.trim(),
  };
  const nickname = values.nickname.trim().slice(0, NICKNAME_MAX);
  if (nickname) card.nickname = nickname;
  // a flag, never the number: it can't be turned back into digits
  if (isDeclineTestNumber(digits)) card.declines = true;
  return card;
};
