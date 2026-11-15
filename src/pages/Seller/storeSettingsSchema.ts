import * as yup from "yup";
import { SEED_STORES } from "../../seed/catalogue";
import { color } from "../../styles/tokens";
import { isStoreNameTaken } from "../../utils/slugify";

// The logo colours a store can pick: the seed stores' own, then red and
// green, each once (green is already Carry Co.'s)
export const LOGO_COLORS: string[] = [
  ...new Set([...SEED_STORES.map(({ logoColor }) => logoColor), color.red, color.green]),
];

// "" counts as empty, so "required" shows instead of "not a number"
const emptyToUndefined = (value: unknown, original: unknown) =>
  original === "" ? undefined : value;

// whole cents only; an empty field passes (its own rule decides)
const hasAtMostTwoDecimals = (value: number | undefined) =>
  value === undefined || Math.abs(Math.round(value * 100) - value * 100) < 1e-6;

// The store settings form. otherStores: every other store, by name and
// address, so two stores never share either. colors: LOGO_COLORS, plus the store's own
// colour if it has another one.
const storeSettingsSchema = (otherStores: { name: string; slug: string }[], colors: string[]) =>
  yup.object({
    name: yup.string().trim().required("Enter a store name")
      .min(2, "At least 2 characters")
      .max(32, "32 characters at most")
      .test("unique", "That store name is taken", (value) => !value || !isStoreNameTaken(value, otherStores)),
    tagline: yup.string().trim().max(60, "60 characters at most"),
    description: yup.string().trim().max(300, "300 characters at most"),
    logoLetter: yup.string().trim().required("Enter a letter or digit")
      .matches(/^[A-Z0-9]$/i, "One letter or digit"),
    logoColor: yup.string().required("Pick a colour").oneOf(colors, "Pick a colour"),
    banner: yup.string(),
    lowStockAt: yup.number()
      .transform(emptyToUndefined)
      .typeError("Enter a whole number")
      .required("Enter a number from 0 to 99")
      .integer("Enter a whole number")
      .min(0, "Can't be below 0")
      .max(99, "At most 99"),
    deliveryFee: yup.number()
      .transform(emptyToUndefined)
      .typeError("Enter a delivery fee (0 for free)")
      .required("Enter a delivery fee (0 for free)")
      .min(0, "Can't be below 0")
      .max(99, "At most $99")
      .test("cents", "At most 2 decimals", hasAtMostTwoDecimals),
    // "" means no threshold: it is stored as null
    freeDeliveryOver: yup.number()
      .transform(emptyToUndefined)
      .typeError("Enter an amount")
      .moreThan(0, "Must be more than $0")
      .max(9999, "At most $9,999")
      .test("cents", "At most 2 decimals", hasAtMostTwoDecimals),
    autoShip: yup.boolean(),
  });

export default storeSettingsSchema;
