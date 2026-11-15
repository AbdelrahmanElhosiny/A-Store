import getItemSchema from "./productSchema";

export type QuickEditResult = { ok: true; value: number } | { ok: false; error: string };

// the product form's own checks and messages, one field at a time
const quickSchemas = {
  stockNum: getItemSchema(0).pick(["stockNum"]),
  price: getItemSchema(0).pick(["price"]),
};

// A quick edit in the table: the text typed, checked as the full form does
export const validateQuickEdit = (field: "stockNum" | "price", text: string): QuickEditResult => {
  try {
    const values = quickSchemas[field].validateSync({ [field]: text.trim() }) as Record<string, number>;
    return { ok: true, value: values[field] };
  } catch (error) {
    const errors = (error as { errors?: string[] }).errors;
    return { ok: false, error: errors?.[0] ?? "Check this value" };
  }
};
