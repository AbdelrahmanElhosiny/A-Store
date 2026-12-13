import { afterEach, expect, it, vi } from "vitest";
import { cleanup, screen, waitFor } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import BuyerLayout from "../BuyerLayout";
import { renderWithStore } from "../../test/renderWithStore";
import { buildSeed } from "../../seed/buildSeed";

// its own file: React keeps a failed lazy panel for the rest of the file
vi.mock("../../components/tour/tourPanelLoader", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../components/tour/tourPanelLoader")>()),
  loadTourPanel: () => Promise.reject(new Error("chunk")),
}));

afterEach(cleanup);

it("a tour panel that fails to load leaves the page working", async () => {
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  const seed = buildSeed(0);
  seed.session.tour = { status: "active", startedAt: Date.now() - 60_000 };
  renderWithStore(
    <Routes><Route element={<BuyerLayout />}><Route path="*" element={<h2>Page</h2>} /></Route></Routes>,
    { preloadedState: seed },
  );
  // after the retry (1 s), the panel's failure stays inside its own boundary
  await new Promise((resolve) => setTimeout(resolve, 1300));
  await waitFor(() => expect(screen.getByRole("heading", { name: "Page" })).toBeInTheDocument(), { timeout: 2000 });
  expect(screen.queryByRole("complementary", { name: "Guided tour" })).toBeNull();
  expect(screen.queryByText("Something went wrong")).toBeNull();
  error.mockRestore();
});
