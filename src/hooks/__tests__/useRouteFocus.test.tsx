import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import useRouteFocus from "../useRouteFocus";

// A page whose code is still loading: React keeps the old page in <main>,
// hidden with display: none, until the new one arrives.
const Page: React.FC<{ isLoading: boolean }> = ({ isLoading }) => {
  useRouteFocus();
  return (
    <>
      <input aria-label="Search" />
      <main>
        {isLoading ? (
          <div style={{ display: "none" }}>old page</div>
        ) : (
          <h2>Orders</h2>
        )}
      </main>
    </>
  );
};

// not the start page, so the hook runs
const renderAt = (isLoading: boolean) =>
  render(
    <MemoryRouter initialEntries={["/seller/orders"]}>
      <Page isLoading={isLoading} />
    </MemoryRouter>,
  );

const rerenderPage = (rerender: (ui: React.ReactElement) => void) =>
  rerender(
    <MemoryRouter initialEntries={["/seller/orders"]}>
      <Page isLoading={false} />
    </MemoryRouter>,
  );

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame"] });
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it("focuses the new page's heading once it has loaded", () => {
  const { rerender } = renderAt(true);
  act(() => { vi.advanceTimersByTime(100); });
  rerenderPage(rerender);
  act(() => { vi.advanceTimersByTime(100); });
  expect(screen.getByRole("heading", { name: "Orders" })).toHaveFocus();
});

it("doesn't steal focus the visitor moved while the page loaded", () => {
  const { rerender } = renderAt(true);
  act(() => { vi.advanceTimersByTime(100); });
  screen.getByRole("textbox", { name: "Search" }).focus();
  rerenderPage(rerender);
  act(() => { vi.advanceTimersByTime(100); });
  expect(screen.getByRole("textbox", { name: "Search" })).toHaveFocus();
});
