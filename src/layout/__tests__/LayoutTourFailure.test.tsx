import { afterEach, expect, it, vi } from "vitest";
import { cleanup, screen, waitFor } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import BuyerLayout from "../BuyerLayout";
import { renderWithStore } from "../../test/renderWithStore";
import { buildSeed } from "../../seed/buildSeed";

// its own file: React keeps a failed lazy panel for the rest of the file
const failingLoad = vi.hoisted(() => vi.fn(() => Promise.reject(new Error("chunk"))));
vi.mock("../../components/tour/tourPanelLoader", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../components/tour/tourPanelLoader")>()),
  loadTourPanel: failingLoad,
}));

afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

it("a tour panel that fails to load leaves the page working", async () => {
  vi.useFakeTimers();
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  const seed = buildSeed(0);
  seed.session.tour = { status: "active", startedAt: Date.now() - 60_000 };
  renderWithStore(
    <Routes><Route element={<BuyerLayout />}><Route path="*" element={<h2>Page</h2>} /></Route></Routes>,
    { preloadedState: seed },
  );
  // the panel is tried, then once more after the 1 s wait, then gives up
  await vi.advanceTimersByTimeAsync(1000);
  await vi.advanceTimersByTimeAsync(0);
  vi.useRealTimers();
  expect(failingLoad).toHaveBeenCalledTimes(2);
  await waitFor(() => expect(screen.getByRole("heading", { name: "Page" })).toBeInTheDocument());
  expect(screen.queryByRole("complementary", { name: "Guided tour" })).toBeNull();
  expect(screen.queryByText("Something went wrong")).toBeNull();
  error.mockRestore();
});
