import { act, cleanup, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { openTourDialog, showTour, startTour } from "../../../features/tour/tourSlice";
import { renderWithStore } from "../../../test/renderWithStore";
import TourHost from "../TourHost";

// The tour's code can't be downloaded. In a file of its own: a lazy part
// that has loaded once never loads again.
vi.mock("../../../utils/retryImport", () => ({
  retryImport: vi.fn(() => Promise.reject(new Error("Failed to fetch"))),
}));

beforeEach(() => { vi.spyOn(console, "error").mockImplementation(() => {}); });
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it.each(["the dialog", "the spotlight"])("without %s the site works as usual", async (part) => {
  const { store } = renderWithStore(<><button>Shop</button><TourHost /></>);
  act(() => {
    if (part === "the dialog") store.dispatch(openTourDialog("button"));
    else {
      store.dispatch(startTour({ at: 1 }));
      store.dispatch(showTour());
    }
  });
  await waitFor(() => expect(store.getState().tourView).toEqual({ dialog: null, mode: "off" }));
  expect(document.querySelector("[data-tour-layer]")).toBeNull();
  expect(document.documentElement.dataset.touring).toBeUndefined();
  expect(screen.getByRole("button", { name: "Shop" })).toBeVisible();
});
