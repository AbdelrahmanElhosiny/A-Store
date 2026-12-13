import { afterEach, beforeEach, expect, it } from "vitest";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import BuyerLayout from "../BuyerLayout";
import SellerLayout from "../SellerLayout";
import { renderWithStore } from "../../test/renderWithStore";
import { setViewportWidth } from "../../test/viewport";
import { buildSeed } from "../../seed/buildSeed";
import { ROUTES } from "../../constant/routes";
import { CATEGORIES } from "../../constant/categories";
import { EXTERNAL_LINK } from "../../constant/linkConstant";
import { TOUR_PANEL_FOCUS_ID } from "../../features/tour";
import TourCard from "../../components/tour/TourCard";

beforeEach(() => setViewportWidth(1280));
afterEach(cleanup);
const layout = (side: "buy" | "sell") => <Routes><Route element={side === "buy" ? <BuyerLayout /> : <SellerLayout />}><Route path="*" element={<h2>Page</h2>} /></Route></Routes>;
const signedIn = () => {
  const seed = buildSeed(0);
  seed.session.sellerId = "acc-mona";
  return seed;
};
it("skip link and h1 per mode", () => {
  const buyer = renderWithStore(layout("buy"));
  expect(screen.getAllByRole("link")[0]).toHaveAccessibleName("Skip to content");
  expect(screen.getAllByRole("link")[0]).toHaveAttribute("href", "#main");
  expect(screen.getByRole("heading", { level: 1, name: "A-Store shop" })).toBeInTheDocument();
  buyer.unmount();
  renderWithStore(layout("sell"), { route: ROUTES.seller, preloadedState: signedIn() });
  expect(screen.getAllByRole("link")[0]).toHaveAccessibleName("Skip to content");
  expect(screen.getAllByRole("link")[0]).toHaveAttribute("href", "#main");
  expect(screen.getByRole("heading", { level: 1, name: "A-Store seller centre" })).toBeInTheDocument();
});
it("sidebar sits outside main", () => {
  renderWithStore(layout("sell"), { route: ROUTES.seller, preloadedState: signedIn() });
  const main = screen.getByRole("main");
  expect(main).not.toContainElement(screen.getByRole("navigation", { name: "Seller centre" }));
  expect(within(main).getAllByRole("heading")[0]).toHaveTextContent("Page");
});
it("footer columns in buyer mode", () => {
  renderWithStore(layout("buy"));
  const footer = within(screen.getByRole("contentinfo"));
  const shop = within(footer.getByRole("heading", { name: "Shop by category" }).parentElement!);
  expect(shop.getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
    ["All categories", "/search"], ...CATEGORIES.map(({ id, label }) => [label, ROUTES.category(id)]),
  ]);
  const help = within(footer.getByRole("heading", { name: "Help" }).parentElement!);
  expect(help.getByRole("link", { name: "Your orders" })).toHaveAttribute("href", "/account/orders");
  expect(help.getByRole("link", { name: "Sell on A-Store" })).toHaveAttribute("href", "/seller");
  expect(help.getByRole("link", { name: "How this demo was built" })).toHaveAttribute("href", EXTERNAL_LINK.AI_LOG);
  expect(footer.getByRole("heading", { name: "About" })).toBeInTheDocument();
  ["Source", "Classic version", "What AI changed"].forEach((name) => expect(footer.getByRole("link", { name })).toBeInTheDocument());
  expect(footer.getByRole("button", { name: "Reset demo data" })).toBeInTheDocument();
});
it("Help starts with the guided tour", () => {
  renderWithStore(layout("buy"));
  const help = within(within(screen.getByRole("contentinfo")).getByRole("heading", { name: "Help" }).parentElement!);
  expect(help.getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
    ["Try the whole flow", "/?tour=1"],
    ["Your orders", "/account/orders"],
    ["Sell on A-Store", "/seller"],
    ["How this demo was built", EXTERNAL_LINK.AI_LOG],
  ]);
  expect(within(screen.getByRole("contentinfo")).getAllByRole("link", { name: "Try the whole flow" })).toHaveLength(1);
});
it("the phone footer row has the tour in buyer mode only", () => {
  setViewportWidth(360);
  const buyer = renderWithStore(layout("buy"));
  const footer = within(screen.getByRole("contentinfo"));
  expect(footer.getByRole("link", { name: "Try the whole flow" })).toHaveAttribute("href", ROUTES.tour);
  buyer.unmount();
  renderWithStore(layout("sell"), { route: ROUTES.seller, preloadedState: signedIn() });
  expect(within(screen.getByRole("contentinfo")).queryByRole("link", { name: "Try the whole flow" })).toBeNull();
});
it("seller footer stays one row", () => {
  renderWithStore(layout("sell"), { route: ROUTES.seller, preloadedState: signedIn() });
  expect(screen.queryByRole("heading", { name: "Shop by category" })).toBeNull();
});
it("767 pixels uses the phone headers and compact footer", async () => {
  setViewportWidth(767);
  const buyer = renderWithStore(layout("buy"));
  expect(await screen.findByRole("button", { name: "Open menu" })).toBeInTheDocument();
  expect(screen.getByRole("searchbox", { name: "Search A-Store" })).toBeInTheDocument();
  expect(screen.queryByRole("combobox", { name: "Search in" })).toBeNull();
  expect(screen.queryByRole("heading", { name: "Shop by category" })).toBeNull();
  buyer.unmount();
  renderWithStore(layout("sell"), { route: ROUTES.seller, preloadedState: signedIn() });
  expect(await screen.findByRole("button", { name: "Open menu" })).toBeInTheDocument();
  expect(screen.queryByRole("navigation", { name: "Seller centre" })).toBeNull();
});
it("768 pixels uses the wide header", () => {
  setViewportWidth(768);
  renderWithStore(layout("buy"));
  expect(screen.getByRole("searchbox", { name: "Search A-Store" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Open menu" })).toBeNull();
});
it("the lazy footer reset dialog still opens and cancels", async () => {
  const user = userEvent.setup();
  renderWithStore(layout("buy"));
  const reset = within(screen.getByRole("contentinfo")).getByRole("button", { name: "Reset demo data" });
  await user.click(reset);
  const dialog = await screen.findByRole("dialog", { name: "Reset demo data" });
  await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(reset).toHaveFocus();
});

const touring = () => {
  const seed = buildSeed(0);
  seed.session.tour = { status: "active", startedAt: Date.now() - 60_000 };
  return seed;
};
it("makes room under the footer for the tour panel on wide screens only", async () => {
  const wide = renderWithStore(layout("buy"), { preloadedState: touring() });
  await screen.findByRole("complementary", { name: "Guided tour" });
  expect(document.querySelector(".buy.touring")).not.toBeNull();
  wide.unmount();
  renderWithStore(layout("buy"));
  expect(document.querySelector(".touring")).toBeNull();
});
it("leaves the phone layout alone while touring", async () => {
  setViewportWidth(360);
  renderWithStore(layout("buy"), { preloadedState: touring() });
  await screen.findByRole("complementary", { name: "Guided tour" });
  expect(document.querySelector(".touring")).toBeNull();
});
it("Start the tour moves focus to the panel once its code loads", async () => {
  const user = userEvent.setup();
  renderWithStore(<Routes><Route element={<BuyerLayout />}><Route path="*" element={<TourCard />} /></Route></Routes>);
  await user.click(screen.getByRole("button", { name: "Start the tour" }));
  await waitFor(() => expect(document.activeElement?.id).toBe(TOUR_PANEL_FOCUS_ID));
});
