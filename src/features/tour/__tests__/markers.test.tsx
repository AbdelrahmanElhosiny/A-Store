import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TourFormApi, useTourFormApi } from "../../../components/tour/tourForms";
import { ROUTES } from "../../../constant/routes";
import RouterIndex from "../../../routes/Index";
import { renderWithStore } from "../../../test/renderWithStore";
import { startVisitor } from "../../../test/tourVisitor";
import { setViewportWidth } from "../../../test/viewport";
import type { TourStepId } from "../stepIds";
import { TOUR_STEPS } from "../steps";

// Every marker the steps point at is on the real page, in the state the
// visitor meets it, on a computer and on a phone.

const COMPUTER = 1280;
const PHONE = 390;

beforeEach(() => {
  vi.useFakeTimers({
    shouldAdvanceTime: true,
    toFake: [
      "setTimeout", "clearTimeout", "setImmediate", "clearImmediate", "setInterval", "clearInterval",
      "Date", "requestAnimationFrame", "cancelAnimationFrame",
    ],
  });
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const marked = (name: string) =>
  Array.from(document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`));
const findMarked = (name: string) =>
  waitFor(() => {
    const found = marked(name);
    if (found.length === 0) throw new Error(`nothing is marked "${name}"`);
    return found;
  });
// what the visitor presses in a lit part: itself, or the first control in it
const controlIn = (element: HTMLElement) => {
  const controls = "a[href], button, input, [role=menuitem]";
  return element.matches(controls) ? element : element.querySelector<HTMLElement>(controls);
};

let api: TourFormApi | null = null;
const FormReader: React.FC<{ id: string | null }> = ({ id }) => {
  api = useTourFormApi(id);
  return null;
};

// the real site where the visitor stands at that step
const openAt = (id: TourStepId, width: number, route?: string) => {
  setViewportWidth(width);
  const visitor = startVisitor();
  visitor.walkTo(id);
  const step = TOUR_STEPS.find((other) => other.id === id)!;
  const context = visitor.context();
  renderWithStore(
    <><RouterIndex /><FormReader id={step.form?.id(context) ?? null} /></>,
    { preloadedState: visitor.store.getState(), route: route ?? context.pathname },
  );
  return { step, context };
};

const lightingSteps = () => {
  const visitor = startVisitor();
  return TOUR_STEPS.filter((step) => {
    visitor.walkTo(step.id);
    return step.trail(visitor.context()).length > 0;
  }).map(({ id }) => id);
};
vi.useFakeTimers();
const LIGHTING = lightingSteps();
vi.useRealTimers();

describe.each([["computer", COMPUTER], ["phone", PHONE]])("on a %s", (_, width) => {
  it.each(LIGHTING)("%s: its whole trail is marked", async (id) => {
    const { step, context } = openAt(id, width);
    // computers show the menu itself, so they have no button for it
    const trail = step.trail(context).filter((name) => width === PHONE || name !== "menu-button");
    let previous: HTMLElement | null = null;
    for (const name of trail) {
      // the parcel arrives while the bell's menu is open; the rest are
      // behind the marker before them
      if (name.endsWith(":delivered")) await act(async () => vi.advanceTimersByTime(30_000));
      else if (previous) {
        expect(marked(name)).toEqual([]);
        fireEvent.click(controlIn(previous)!);
      }
      [previous] = await findMarked(name);
      if (step.kind !== "look" && id !== "arrive") expect(controlIn(previous)).toBeEnabled();
    }
  });
});

describe.each([["computer", COMPUTER], ["phone", PHONE]])("the forms on a %s", (_, width) => {
  it.each(TOUR_STEPS.filter(({ form }) => form).map(({ id }) => id))(
    "%s: takes what Fill it in for me puts in",
    async (id) => {
      const { step, context } = openAt(id, width);
      const [first, ...rest] = step.trail(context);
      const [start] = await findMarked(first);
      if (rest.length > 0) fireEvent.click(controlIn(start)!);
      await waitFor(() => expect(api).not.toBeNull());
      const { fields, fill } = step.form!;
      const values = fill!(context);
      // the return's note is filled with nothing, as it's optional
      const filled = Object.keys(values).filter((name) => values[name] !== "");
      expect(filled).toEqual(expect.arrayContaining(fields));
      // the price cell starts from the product's price
      expect(api!.isReady(filled)).toBe(id === "change-price");
      await act(async () => api!.fill(values));
      await waitFor(() => expect(api!.isReady(filled)).toBe(true));
    },
  );
});

describe("only what the visitor can use is marked", () => {
  it("the drawer's own switch isn't", async () => {
    openAt("open-products", PHONE);
    fireEvent.click((await findMarked("menu-button"))[0]);
    const drawer = within(await screen.findByRole("dialog", { name: "Menu" }));
    expect(drawer.getByRole("link", { name: "Switch to shopping" })).not.toHaveAttribute("data-tour");
    expect(marked("mode-switch")).toHaveLength(1);
  });

  // its menu has none of the seller's links
  it("the shop's menu button isn't", async () => {
    openAt("open-products", PHONE, ROUTES.home);
    expect(await screen.findByRole("button", { name: "Open menu" })).not.toHaveAttribute("data-tour");
  });

  it("the seller centre's search and account button aren't", async () => {
    openAt("search", COMPUTER, ROUTES.seller);
    await findMarked("todo");
    expect(marked("site-search")).toEqual([]);
    expect(marked("account-button")).toEqual([]);
  });

  it("a new product's form is marked as a whole, and an existing product's isn't", async () => {
    openAt("product-text", COMPUTER);
    const [form] = await findMarked("product-form");
    ["product-text", "product-price", "product-picture", "product-save"].forEach((name) =>
      marked(name).forEach((part) => expect(form).toContainElement(part)),
    );
    cleanup();
    openAt("product-text", COMPUTER, ROUTES.sellerProduct("item-tt-smart-watch"));
    await screen.findByRole("heading", { name: "Edit product" });
    expect(document.querySelectorAll("main [data-tour]")).toHaveLength(0);
    expect(api).toBeNull();
  });

  it("only the page's own product has the marked Save and Add to cart", async () => {
    openAt("save-product", COMPUTER);
    expect(await findMarked("save-product")).toHaveLength(1);
    expect(marked("add-to-cart")).toHaveLength(1);
  });
});
