import * as yup from "yup";
import { CATEGORIES } from "../../../constant/categories";
import { ItemStatus } from "../../../features/types";

// "" counts as empty, so "required" shows instead of "not a number"
const emptyToUndefined = (value: unknown, original: unknown) =>
  original === "" ? undefined : value;

const STATUSES: ItemStatus[] = ["active", "draft", "archived"];

// The product form's checks, and the table's quick edits (price and stock).
// A new item needs at least one unit; an existing one can go down to 0 to
// show it as sold out. skusInUse: the store's other items, upper-cased SKU
// to name, so two of them never share a SKU.
const getItemSchema = (minStock: 0 | 1, skusInUse: Record<string, string> = {}) =>
  yup.object({
    name: yup
      .string()
      .trim()
      .required("Enter a name")
      .max(60, "60 characters at most"),
    description: yup
      .string()
      .trim()
      .required("Enter a description")
      .max(300, "300 characters at most"),
    price: yup
      .number()
      .transform(emptyToUndefined)
      .typeError("Enter a number, like 12.50")
      .required("Enter a price")
      .moreThan(0, "The price must be more than $0")
      .max(99999, "At most $99,999")
      .test(
        "cents",
        "At most 2 decimals",
        (value) =>
          value === undefined || Number.isInteger(+(value * 100).toFixed(6)),
      ),
    stockNum: yup
      .number()
      .transform(emptyToUndefined)
      .typeError("Enter a whole number")
      .required("Enter how many are in stock")
      .integer("Enter a whole number")
      .min(
        minStock,
        minStock === 1 ? "At least 1 to start selling" : "Can't be below 0",
      )
      .max(9999, "At most 9,999"),
    category: yup
      .string()
      .required("Pick a category")
      .oneOf(CATEGORIES.map(({ id }) => id), "Pick a category"),
    sku: yup
      .string()
      .trim()
      .uppercase()
      .required("Enter a SKU")
      .matches(/^[A-Z0-9-]{1,20}$/, "Use up to 20 letters, digits and dashes")
      .test("unique", "", (value, context) => {
        const owner = value ? skusInUse[value] : undefined;
        return owner === undefined || context.createError({ message: `That SKU is already used by ${owner}` });
      }),
    status: yup.string().required().oneOf(STATUSES),
  });

export default getItemSchema;
