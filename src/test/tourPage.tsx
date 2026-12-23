import { act, fireEvent, waitFor, within } from "@testing-library/react";
import { expect, vi } from "vitest";
import type { RootState } from "../app/store";
import TourSpotlight from "../components/tour/TourSpotlight";
import type { TourStepId } from "../features/tour/stepIds";
import { showTour } from "../features/tour/tourSlice";
import RouterIndex from "../routes/Index";
import { LocationProbe } from "./LocationProbe";
import { renderWithStore } from "./renderWithStore";
import { startVisitor } from "./tourVisitor";
import { setViewportWidth } from "./viewport";

// The guided tour over the real site, for tests that press the card's
// buttons. jsdom has no layout, so every element on the page gets a box.

export const setUpTourPage = () => {
  vi.useFakeTimers({
    shouldAdvanceTime: true,
    toFake: [
      "setTimeout", "clearTimeout", "setImmediate", "clearImmediate", "setInterval", "clearInterval",
      "Date", "requestAnimationFrame", "cancelAnimationFrame",
    ],
  });
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  vi.spyOn(window, "scrollBy").mockImplementation(() => {});
  Element.prototype.scrollIntoView = vi.fn();
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const isHidden = !this.isConnected || this.closest('[style*="display: none"]') !== null;
    return isHidden ? new DOMRect(0, 0, 0, 0) : new DOMRect(200, 150, 120, 40);
  });
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(300);
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(190);
};

// in short turns: React only renders at the end of each act
export const wait = async (ms: number) => {
  for (let left = ms; left > 0; left -= 50) {
    await act(async () => { await vi.advanceTimersByTimeAsync(Math.min(left, 50)); });
  }
};

export const layer = () => document.querySelector<HTMLElement>("[data-tour-layer]")!;
// null while it fades: its buttons do nothing then
export const queryCard = () =>
  document.querySelector<HTMLElement>('[data-tour-layer] section[aria-label="Guided tour"]:not(.leaving)');
export const card = () => {
  const found = queryCard();
  if (!found) throw new Error("the tour's card isn't there");
  return found;
};
export const title = () => within(card()).getByRole("heading").textContent;
export const cardButton = (name: string) => within(card()).getByRole<HTMLButtonElement>("button", { name });
export const queryCardButton = (name: string) => within(card()).queryByRole<HTMLButtonElement>("button", { name });
export const marked = (name: string) => document.querySelector<HTMLElement>(`[data-tour="${name}"]`)!;
export const litMarker = () => layer().dataset.lit;
export const titled = (text: string) => waitFor(() => expect(title()).toBe(text), { timeout: 6_000 });
export const location = () => document.querySelector('[data-testid="location"]')!.textContent;

// Presses it once it can be, a moment after the press before
export const press = async (name: string) => {
  await wait(450);
  await waitFor(() => expect(cardButton(name)).toBeEnabled(), { timeout: 6_000 });
  fireEvent.click(cardButton(name));
};

export const openTourAt = async (
  id: TourStepId,
  { width = 1280, route, change = (state) => state }: {
    width?: number; route?: string; change?: (state: RootState) => RootState;
  } = {},
) => {
  setViewportWidth(width);
  const visitor = startVisitor();
  visitor.walkTo(id);
  visitor.store.dispatch(showTour());
  const { store } = renderWithStore(
    <><RouterIndex /><TourSpotlight onExit={() => {}} /><LocationProbe /></>,
    { preloadedState: change(visitor.store.getState()), route: route ?? visitor.world().pathname },
  );
  await wait(600);
  return { store, visitor, step: () => store.getState().tour.place?.step };
};
