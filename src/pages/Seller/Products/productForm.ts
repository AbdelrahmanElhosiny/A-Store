import { CategoryId } from "../../../constant/categories";
import { Item, ItemStatus } from "../../../features/types";

// What the product form edits, as text: the store keeps numbers
export interface ProductFormFields {
  name: string;
  description: string;
  price: string;
  stockNum: string;
  image: string; // a URL, or a data URL from the picker; "" when there is none
  category: CategoryId | "";
  sku: string;
  status: ItemStatus;
}

// the fields in the order they appear, for FocusFirstError
export const PRODUCT_FIELD_NAMES: (keyof ProductFormFields)[] = [
  "name", "description", "price", "stockNum", "category", "sku", "status",
];

export const toFormFields = (item: Item): ProductFormFields => ({
  name: item.name,
  description: item.description,
  price: String(item.price),
  stockNum: String(item.stockNum),
  image: item.image ?? "",
  category: item.category,
  sku: item.sku,
  status: item.status,
});

// The form's fields on top of the rest of the item (or a new item's id,
// store and date). Options, variants and the "was" price stay as they were.
export const fromFormFields = (
  base: Item | Pick<Item, "id" | "storeId" | "createdAt">,
  fields: ProductFormFields,
): Item => {
  const item: Item = {
    ...base,
    name: fields.name.trim(),
    description: fields.description.trim(),
    // Number keeps cents: parseInt turned 12.50 into 12
    price: Number(fields.price),
    stockNum: Number(fields.stockNum),
    category: fields.category as CategoryId,
    sku: fields.sku.trim().toUpperCase(),
    status: fields.status,
  };
  if (fields.image) item.image = fields.image;
  else delete item.image;
  return item;
};
