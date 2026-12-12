import { afterEach, expect, it } from "vitest";
import { cleanup, screen, within } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import Search from "../Search";
import { ROUTES } from "../../../constant/routes";
import { renderWithStore } from "../../../test/renderWithStore";
import { setViewportWidth } from "../../../test/viewport";
import userEvent from "@testing-library/user-event";
import { LocationProbe } from "../../../test/LocationProbe";

afterEach(cleanup);

const renderAt = (route: string) =>
  renderWithStore(
    <Routes>
      <Route path={ROUTES.search()} element={<Search />} />
    </Routes>,
    { route },
  );
const chips = () => screen.queryByRole("list", { name: "Active filters" });

it("searches names, descriptions and store names", () => {
  renderAt(ROUTES.search("hearth"));
  expect(screen.getByRole("heading", { name: 'Results for "hearth"', level: 2 })).toBeInTheDocument();
  // the store name matches
  expect(screen.getByText("6 results")).toBeInTheDocument();
  expect(document.title).toBe("Search · A-Store");
  cleanup();
  renderAt(ROUTES.search("skillet"));
  expect(screen.getByText("1 result")).toBeInTheDocument();
});

it("filters by the header's category", () => {
  renderAt(`${ROUTES.search()}?category=audio`);
  expect(screen.getByText("3 results")).toBeInTheDocument();
  expect(within(chips()!).getByText("Audio")).toBeInTheDocument();
});

it("on sale filter", async () => {
  const user = userEvent.setup();
  renderWithStore(
    <>
      <Routes>
        <Route path={ROUTES.search()} element={<Search />} />
      </Routes>
      <LocationProbe />
    </>,
    { route: `${ROUTES.search()}?sale=1` },
  );
  expect(screen.getByText("6 results")).toBeInTheDocument();
  expect(within(chips()!).getByText("On sale")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Remove On sale" }));
  expect(screen.getByTestId("location").textContent).not.toContain("sale");
});

it("no query lists every product", () => {
  renderAt(ROUTES.search());
  expect(screen.getByRole("heading", { name: "All products", level: 2 })).toBeInTheDocument();
  expect(screen.getByText("30 results")).toBeInTheDocument();
  expect(chips()).toBeNull();
});

it("no match shows the empty state", () => {
  renderAt(ROUTES.search("zzzz"));
  expect(screen.getByText("0 results")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "No products match" })).toBeInTheDocument();
});

it("wide: the category facet with counts", () => {
  setViewportWidth(1280);
  renderAt(ROUTES.search());
  const facet = screen.getByRole("radiogroup", { name: "Category" });
  // one group name, said once: no fieldset around it with the same name
  expect(screen.queryByRole("group", { name: "Category" })).toBeNull();
  expect(within(facet).getByRole("radio", { name: "Audio (3)" })).toBeInTheDocument();
  expect(within(facet).getByRole("radio", { name: "All categories" })).toBeChecked();
});

it("rating filter: 4 stars & up, 3 stars & up", async () => {
  const user = userEvent.setup();
  renderWithStore(
    <>
      <Routes>
        <Route path={ROUTES.search()} element={<Search />} />
      </Routes>
      <LocationProbe />
    </>,
    { route: `${ROUTES.search()}?rating=4` },
  );
  expect(screen.getByText("6 results")).toBeInTheDocument();
  expect(within(chips()!).getByText("4 stars & up")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Remove 4 stars & up" }));
  expect(screen.getByTestId("location").textContent).not.toContain("rating");
  expect(screen.getByText("30 results")).toBeInTheDocument();
  cleanup();
  renderAt(`${ROUTES.search()}?rating=3`);
  expect(screen.getByText("7 results")).toBeInTheDocument();
});

it("wide: the Customer rating radios", async () => {
  setViewportWidth(1280);
  const user = userEvent.setup();
  renderWithStore(
    <>
      <Routes>
        <Route path={ROUTES.search()} element={<Search />} />
      </Routes>
      <LocationProbe />
    </>,
    { route: ROUTES.search() },
  );
  const group = screen.getByRole("radiogroup", { name: "Customer rating" });
  expect(screen.queryByRole("group", { name: "Customer rating" })).toBeNull();
  expect(within(group).getAllByRole("radio").map((radio) => radio.closest("label")?.textContent)).toEqual([
    "Any rating",
    "4 stars & up",
    "3 stars & up",
  ]);
  expect(within(group).getByRole("radio", { name: "Any rating" })).toBeChecked();
  // after Store, before Availability
  const store = screen.getByRole("group", { name: "Store" });
  const availability = screen.getByRole("group", { name: "Availability" });
  expect(store.compareDocumentPosition(group) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(group.compareDocumentPosition(availability) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

  await user.click(within(group).getByRole("radio", { name: "3 stars & up" }));
  expect(screen.getByTestId("location").textContent).toBe("/search?rating=3");
  expect(screen.getByText("7 results")).toBeInTheDocument();
  await user.click(within(group).getByRole("radio", { name: "Any rating" }));
  expect(screen.getByTestId("location").textContent).toBe("/search");
});
