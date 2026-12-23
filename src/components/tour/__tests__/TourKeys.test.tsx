import { act, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  card, cardButton, litMarker, marked, openTourAt, press, queryCardButton, setUpTourPage, title,
  titled, wait,
} from "../../../test/tourPage";

// The right and left arrow keys press the card's main button and Previous,
// except where arrows already have a job

vi.setConfig({ testTimeout: 20_000 });
beforeEach(setUpTourPage);
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

// true when the key was the tour's: the page got nothing of it
const key = (name: "ArrowRight" | "ArrowLeft", init: KeyboardEventInit = {}) =>
  !fireEvent.keyDown(document.activeElement ?? document.body, { key: name, ...init });
const right = async () => {
  await wait(450);
  return key("ArrowRight");
};
const left = async () => {
  await wait(450);
  return key("ArrowLeft");
};

describe("the arrow keys", () => {
  it("go on and back, on the introduction too", async () => {
    const { step } = await openTourAt("intro-sides");
    expect(await left()).toBe(true);
    await wait(300);
    expect(title()).toBe("One site, two sides");
    await right();
    await titled("The path of an order");
    await left();
    await titled("One site, two sides");
    expect(card()).toHaveTextContent("You've done this one.");
    await right();
    await titled("The path of an order");
    expect(step()).toBe("intro-order");
  });

  it("are named on the first card, on computers only", async () => {
    await openTourAt("intro-sides");
    expect(card()).toHaveTextContent("arrow keys");
    await press("Next");
    await titled("The path of an order");
    expect(card()).not.toHaveTextContent("arrow keys");
    expect(cardButton("Next")).toHaveAttribute("aria-keyshortcuts", "ArrowRight");
    expect(cardButton("Previous")).toHaveAttribute("aria-keyshortcuts", "ArrowLeft");
    cleanup();
    await openTourAt("intro-sides", { width: 390 });
    expect(card()).not.toHaveTextContent("arrow keys");
  });

  it("press what's lit, wherever the focus is", async () => {
    await openTourAt("add-product");
    await waitFor(() => expect(marked("add-product")).toHaveFocus());
    await right();
    await titled("Fill in the product");
  });

  it("go on through an open menu", async () => {
    const { step } = await openTourAt("new-order");
    await titled("You have a new order");
    await right();
    await waitFor(() => expect(litMarker()).toMatch(/^notification:/));
    await waitFor(() => expect(marked(litMarker()!)).toHaveFocus());
    await right();
    await waitFor(() => expect(step()).toBe("pack"));
  });

  it("do nothing while the main button is off", async () => {
    const { step } = await openTourAt("arrive");
    await titled("Watch it arrive");
    await right();
    await titled("Write a review");
    expect(cardButton("Next")).toBeDisabled();
    await right();
    await wait(500);
    expect(step()).toBe("review");
    expect(title()).toBe("Write a review");
  });

  it.each<[string, KeyboardEventInit]>([
    ["Ctrl", { ctrlKey: true }], ["Alt", { altKey: true }], ["Cmd", { metaKey: true }], ["Shift", { shiftKey: true }],
  ])("with %s are the browser's", async (_, init) => {
    await openTourAt("intro-order");
    await wait(450);
    expect(key("ArrowRight", init)).toBe(false);
    expect(key("ArrowLeft", init)).toBe(false);
    await wait(500);
    expect(title()).toBe("The path of an order");
  });

  it("held down count once", async () => {
    const { step } = await openTourAt("intro-sides");
    await right();
    for (let i = 0; i < 20; i += 1) {
      key("ArrowRight", { repeat: true });
      await wait(100);
    }
    expect(step()).toBe("intro-order");
  });
});

describe("arrows that have a job already", () => {
  const stays = async (element: HTMLElement) => {
    const before = title();
    act(() => element.focus());
    await wait(450);
    for (const name of ["ArrowRight", "ArrowLeft"] as const) expect(key(name)).toBe(false);
    await wait(500);
    expect(title()).toBe(before);
    expect(card()).not.toHaveTextContent("You've done this one.");
  };

  it("in text fields, a long one, a list to pick from and radios", async () => {
    await openTourAt("product-form");
    await titled("Fill in the product");
    await stays(screen.getByLabelText("Name"));
    await stays(screen.getByLabelText("Description"));
    await stays(screen.getByLabelText("Stock"));
    await stays(screen.getByRole("combobox", { name: /Category/ }));
    await stays(screen.getByRole("radio", { name: "Active" }));
    expect(queryCardButton("Fill form")).not.toBeNull();
  });

  it("in an open list", async () => {
    await openTourAt("product-form");
    await titled("Fill in the product");
    fireEvent.mouseDown(screen.getByRole("combobox", { name: /Category/ }));
    await stays((await screen.findAllByRole("option"))[1]);
  });

  it("in the search's own select", async () => {
    await openTourAt("search");
    await titled("Search for your product");
    await stays(screen.getByRole("combobox", { name: "Search in" }));
  });

  it("in the stars", async () => {
    await openTourAt("review");
    await press("Next");
    await waitFor(() => expect(litMarker()).toBe("review-form"));
    await stays(screen.getByRole("radio", { name: "1 star" }));
  });
});
