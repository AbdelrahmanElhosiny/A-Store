import * as yup from "yup";
import type { AddressFields } from "../features/accountsSlice";

// The form rules the sign-up page and the address form share.

// a new account's name; isTaken says whether another account has it
export const nameRule = (isTaken: (name: string) => boolean) =>
  yup
    .string()
    .trim()
    .required("Enter a name")
    .min(2, "At least 2 characters")
    .max(24, "24 characters at most")
    .matches(
      /^[\p{L}\p{N} .'_-]+$/u,
      "Letters, numbers, spaces and . ' _ - only",
    )
    .test(
      "unique",
      "That name is taken, pick another",
      (value) => !value || !isTaken(value),
    );

export const line1Rule = yup
  .string()
  .trim()
  .required("Enter a delivery address")
  .min(5, "At least 5 characters");

export const line2Rule = yup.string().trim().max(60, "60 characters at most");

export const cityRule = yup
  .string()
  .trim()
  .required("Enter a city")
  .min(2, "At least 2 characters")
  .max(40, "40 characters at most");

export const zipCodeRule = yup
  .string()
  .trim()
  .required("Enter a ZIP code")
  .matches(/^[A-Za-z0-9][A-Za-z0-9 -]{1,9}$/, "Enter a valid ZIP code");

export const phoneRule = yup
  .string()
  .trim()
  .required("Enter a phone number")
  .matches(/^\+?[\d\s()-]+$/, "Digits, spaces, + ( ) - only")
  .test(
    "digits",
    "At least 7 digits",
    (value) => (value?.match(/\d/g)?.length ?? 0) >= 7,
  );

// A saved address. Not strict: a whole Address (with its id) passes too.
export const addressSchema: yup.ObjectSchema<AddressFields> = yup.object({
  label: yup
    .string()
    .trim()
    .required("Enter a label")
    .max(20, "20 characters at most"),
  name: yup
    .string()
    .trim()
    .required("Enter the full name")
    .min(2, "At least 2 characters")
    .max(40, "40 characters at most"),
  line1: line1Rule,
  line2: line2Rule,
  city: cityRule,
  zipCode: zipCodeRule,
  phoneNum: phoneRule,
});
