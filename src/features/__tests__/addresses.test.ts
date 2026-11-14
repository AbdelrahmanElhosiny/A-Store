import { describe, expect, it } from "vitest";
import { setupStore } from "../../app/store";
import { buildSeed } from "../../seed/buildSeed";
import {
  AddressFields,
  addAddress,
  removeAddress,
  renameBuyer,
  setDefaultAddress,
  updateAddress,
} from "../accountsSlice";
import { BuyerAccount } from "../types";
import { addressSchema } from "../../utils/validation";

const AHMED = "acc-ahmed";

const fields = (label: string): AddressFields => ({
  label,
  name: "Ahmed",
  line1: "1 Test Street",
  city: "Alexandria",
  zipCode: "21500",
  phoneNum: "+20 100 000 0009",
});

const makeStore = () => setupStore(buildSeed(0));
type TestStore = ReturnType<typeof makeStore>;

const ahmed = (store: TestStore) =>
  store.getState().accounts.find(({ id }) => id === AHMED) as BuyerAccount;
const byLabel = (store: TestStore, label: string) =>
  ahmed(store).addresses.find((address) => address.label === label)!;
const defaults = (store: TestStore) =>
  ahmed(store).addresses.filter(({ isDefault }) => isDefault);

describe("saved addresses", () => {
  it("removeAddress of the default promotes the first remaining", () => {
    const store = makeStore();
    expect(byLabel(store, "Home").isDefault).toBe(true);
    store.dispatch(removeAddress({ buyerId: AHMED, id: byLabel(store, "Home").id }));
    expect(ahmed(store).addresses).toHaveLength(1);
    expect(byLabel(store, "Work").isDefault).toBe(true);
  });

  it("addAddress with makeDefault moves the default", () => {
    const store = makeStore();
    store.dispatch(addAddress(AHMED, fields("Gym"), true));
    expect(byLabel(store, "Gym").isDefault).toBe(true);
    expect(byLabel(store, "Gym").id).toMatch(/^addr-/);
    expect(byLabel(store, "Home").isDefault).toBe(false);
    expect(defaults(store)).toHaveLength(1);
  });

  it("the first address becomes default", () => {
    const store = makeStore();
    store.dispatch(removeAddress({ buyerId: AHMED, id: byLabel(store, "Home").id }));
    store.dispatch(removeAddress({ buyerId: AHMED, id: byLabel(store, "Work").id }));
    expect(ahmed(store).addresses).toHaveLength(0);
    store.dispatch(addAddress(AHMED, fields("Gym"), false));
    expect(byLabel(store, "Gym").isDefault).toBe(true);
  });

  it("updateAddress never changes id or isDefault", () => {
    const store = makeStore();
    const home = byLabel(store, "Home");
    store.dispatch(
      updateAddress({
        buyerId: AHMED,
        id: home.id,
        changes: { city: "Giza", isDefault: false, id: "addr-other" } as Partial<AddressFields>,
      }),
    );
    expect(byLabel(store, "Home")).toMatchObject({ id: home.id, city: "Giza", isDefault: true });
  });

  it("updateAddress with an empty line 2 clears it", () => {
    const store = makeStore();
    const home = byLabel(store, "Home");
    store.dispatch(updateAddress({ buyerId: AHMED, id: home.id, changes: { line2: "Flat 4" } }));
    expect(byLabel(store, "Home").line2).toBe("Flat 4");
    store.dispatch(updateAddress({ buyerId: AHMED, id: home.id, changes: { line2: "" } }));
    expect(byLabel(store, "Home")).not.toHaveProperty("line2");
  });

  it("exactly one default after any sequence", () => {
    const store = makeStore();
    const check = () => {
      const { addresses } = ahmed(store);
      if (addresses.length > 0) expect(defaults(store)).toHaveLength(1);
    };
    store.dispatch(addAddress(AHMED, fields("Gym"))); check();
    store.dispatch(addAddress(AHMED, fields("Club"))); check();
    store.dispatch(setDefaultAddress({ buyerId: AHMED, id: byLabel(store, "Club").id })); check();
    store.dispatch(removeAddress({ buyerId: AHMED, id: defaults(store)[0].id })); check();
    store.dispatch(updateAddress({ buyerId: AHMED, id: byLabel(store, "Gym").id, changes: { city: "Tanta" } })); check();
    store.dispatch(removeAddress({ buyerId: AHMED, id: byLabel(store, "Home").id })); check();
    expect(ahmed(store).addresses.length).toBeGreaterThan(0);
  });

  it("unknown buyer or id is a no-op", () => {
    const store = makeStore();
    const before = store.getState().accounts;
    store.dispatch(addAddress("acc-mona", fields("Gym"), true));
    store.dispatch(addAddress("acc-nobody", fields("Gym"), true));
    store.dispatch(updateAddress({ buyerId: "acc-mona", id: "addr-ahmed-home", changes: { city: "Giza" } }));
    store.dispatch(updateAddress({ buyerId: AHMED, id: "addr-nope", changes: { city: "Giza" } }));
    store.dispatch(removeAddress({ buyerId: "acc-mona", id: "addr-ahmed-home" }));
    store.dispatch(removeAddress({ buyerId: AHMED, id: "addr-nope" }));
    store.dispatch(setDefaultAddress({ buyerId: "acc-mona", id: "addr-ahmed-work" }));
    store.dispatch(setDefaultAddress({ buyerId: AHMED, id: "addr-nope" }));
    store.dispatch(renameBuyer({ buyerId: "acc-mona", name: "Mona M" }));
    expect(store.getState().accounts).toBe(before);
  });

  it("renameBuyer trims", () => {
    const store = makeStore();
    store.dispatch(renameBuyer({ buyerId: AHMED, name: "  Ahmed H " }));
    expect(ahmed(store).name).toBe("Ahmed H");
  });
});

it("every seed address passes the address form's rules", () => {
  const buyers = buildSeed(0).accounts.filter((account): account is BuyerAccount => account.role === "buyer");
  buyers.flatMap(({ addresses }) => addresses).forEach((address) =>
    expect(addressSchema.isValidSync(address), address.id).toBe(true),
  );
  expect(addressSchema.isValidSync({ ...fields("Home"), city: "" })).toBe(false);
});
