import * as yup from "yup";
import { CATEGORIES } from "../../../constant/categories";
import { ItemStatus } from "../../../features/types";
import { MAX_VARIANTS, parseOptionValues, variantCount } from "../../../features/variants";
import { OptionFormRow, VariantFormRow, toOptions } from "./productForm";

// "" counts as empty, so "required" shows instead of "not a number"
const emptyToUndefined = (value: unknown, original: unknown) =>
  original === "" ? undefined : value;

const STATUSES: ItemStatus[] = ["active", "draft", "archived"];

// an option's name and each of its values
const OPTION_TEXT_MAX = 20;

// Where the form's whole-product messages go: not on `options` or
// `variants`, where each row's own errors live.
export const VARIANT_COUNT_ERROR = "variantCount";
export const VARIANT_STOCK_ERROR = "variantStock";

// the cap's message: the editor shows it as soon as the options pass it
export const tooManyVariantsText = (count: number): string | null =>
  count > MAX_VARIANTS ? `That makes ${count} variants. Keep it to ${MAX_VARIANTS} or fewer.` : null;

// One rule each for a price, a stock and a SKU: the item's own fields, each
// variant row's, and the table's quick edits (validateQuickEdit picks the
// item's) all check the same way, with the same messages.
const priceRule = () =>
  yup
    .number()
    .transform(emptyToUndefined)
    .typeError("Enter a number, like 12.50")
    .required("Enter a price")
    .moreThan(0, "The price must be more than $0")
    .max(99999, "At most $99,999")
    .test(
      "cents",
      "At most 2 decimals",
      (value) => value === undefined || Number.isInteger(+(value * 100).toFixed(6)),
    );

const stockRule = (minStock: 0 | 1) =>
  yup
    .number()
    .transform(emptyToUndefined)
    .typeError("Enter a whole number")
    .required("Enter how many are in stock")
    .integer("Enter a whole number")
    .min(minStock, minStock === 1 ? "At least 1 to start selling" : "Can't be below 0")
    .max(9999, "At most 9,999");

const skuRule = () =>
  yup
    .string()
    .trim()
    .uppercase()
    .required("Enter a SKU")
    .matches(/^[A-Z0-9-]{1,20}$/, "Use up to 20 letters, digits and dashes");

// The form's values, as a row's test sees them (the outermost parent).
// Formik hands yup "" as undefined, so any text may be missing.
type Loose<T> = { [K in keyof T]?: T[K] };
type FormValues = { options?: Loose<OptionFormRow>[]; variants?: Loose<VariantFormRow>[] };
const formValues = (context: yup.TestContext): FormValues =>
  (context.from?.[context.from.length - 1]?.value ?? {}) as FormValues;
// the row's place in its list: 2 in "variants[2].sku"
const rowIndex = (path: string) => Number(/\[(\d+)\]/.exec(path)?.[1] ?? -1);
// does an earlier row have this text (any case, trimmed)?
const isTakenAbove = (texts: (string | undefined)[], index: number, value: string | undefined) => {
  const key = (value ?? "").trim().toUpperCase();
  return (
    key !== "" &&
    texts.slice(0, Math.max(index, 0)).some((text) => (text ?? "").trim().toUpperCase() === key)
  );
};

const hasOptions = (options: unknown) => Array.isArray(options) && options.length > 0;

const optionRow = yup.object({
  name: yup
    .string()
    .trim()
    .required("Name the option")
    .max(OPTION_TEXT_MAX, `${OPTION_TEXT_MAX} characters at most`)
    .test("unique", "Each option needs its own name", function (value) {
      const names = (formValues(this).options ?? []).map(({ name }) => name);
      return !isTakenAbove(names, rowIndex(this.path), value);
    }),
  values: yup.string().test("values", "", function (value) {
    const values = parseOptionValues(value ?? "");
    if (values.length === 0) return this.createError({ message: "Add at least one value" });
    if (values.some((text) => text.length > OPTION_TEXT_MAX))
      return this.createError({ message: `Values can be ${OPTION_TEXT_MAX} characters at most` });
    return true;
  }),
});

const variantRow = yup.object({
  price: priceRule(),
  stockNum: stockRule(0),
  sku: skuRule().test("unique", "Each variant needs its own SKU", function (value) {
    const skus = (formValues(this).variants ?? []).map(({ sku }) => sku);
    return !isTakenAbove(skus, rowIndex(this.path), value);
  }),
});

// The product form's checks, and the table's quick edits (price and stock).
// A new item needs at least one unit; an existing one can go down to 0 to
// show it as sold out. skusInUse: the store's other items, upper-cased SKU
// to name, so two of them never share a SKU. With options, each variant row
// has its own price and stock, and the item's aren't checked: they're
// worked out from the rows.
const getItemSchema = (minStock: 0 | 1, skusInUse: Record<string, string> = {}) =>
  yup
    .object({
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
      price: priceRule().when("options", {
        is: hasOptions,
        then: () => yup.mixed().strip(),
      }),
      stockNum: stockRule(minStock).when("options", {
        is: hasOptions,
        then: () => yup.mixed().strip(),
      }),
      // the was price: above the price, or above every variant's price
      compareAtPrice: yup
        .number()
        .transform(emptyToUndefined)
        .typeError("Enter a number, like 12.50")
        .notRequired()
        .test(
          "cents",
          "At most 2 decimals",
          (value) => value == null || Number.isInteger(+(value * 100).toFixed(6)),
        )
        .test("above-price", "", function (value) {
          if (value == null) return true;
          const { options, variants, price } = this.parent as FormValues & { price?: unknown };
          if (hasOptions(options)) {
            const top = Math.max(0, ...(variants ?? []).map((row) => Number(row.price) || 0));
            return (
              value > top ||
              this.createError({ message: "The was price must be more than every variant's price" })
            );
          }
          return (
            value > (Number(price) || 0) ||
            this.createError({ message: "The was price must be more than the price" })
          );
        }),
      category: yup
        .string()
        .required("Pick a category")
        .oneOf(CATEGORIES.map(({ id }) => id), "Pick a category"),
      sku: skuRule().test("unique", "", (value, context) => {
        const owner = value ? skusInUse[value] : undefined;
        return owner === undefined || context.createError({ message: `That SKU is already used by ${owner}` });
      }),
      status: yup.string().required().oneOf(STATUSES),
      options: yup.array().of(optionRow),
      variants: yup.array().of(variantRow),
    })
    // the cap counts the combinations before any row is built
    .test("variant-count", "", function (values) {
      const rows = (values?.options ?? []).map(({ name, values: text }) => ({
        name: name ?? "",
        values: text ?? "",
      }));
      const message = tooManyVariantsText(variantCount(toOptions(rows)));
      return message === null || this.createError({ path: VARIANT_COUNT_ERROR, message });
    })
    // a new product starts with something to sell, as without options
    .test("variant-stock", "", function (values) {
      if (minStock === 0 || !hasOptions(values?.options)) return true;
      const total = (values?.variants ?? []).reduce((sum, { stockNum }) => {
        const stock = Number(stockNum);
        return Number.isInteger(stock) && stock > 0 ? sum + stock : sum;
      }, 0);
      return total >= 1 || this.createError({ path: VARIANT_STOCK_ERROR, message: "Add stock to at least one variant" });
    });

export default getItemSchema;
