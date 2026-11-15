export const slugify = (name: string): string =>
  name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "store";

// A store name is taken when it makes another store's address (its slug,
// which never changes) or another store's current name, once slugified:
// after Carry Co. becomes "Bag Barn", no one else can be "Bag Barn" either.
export const isStoreNameTaken = (
  name: string,
  otherStores: { name: string; slug: string }[],
): boolean => {
  const key = slugify(name);
  return otherStores.some((store) => store.slug === key || slugify(store.name) === key);
};
