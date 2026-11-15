import { afterEach, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import PriceTag from "../PriceTag";

afterEach(cleanup);

it("was price and badge", () => {
  const { container } = render(<PriceTag price={95} compareAtPrice={119} />);
  expect(screen.getByText("$95")).toBeInTheDocument();
  expect(container.querySelector("s")?.textContent).toBe("Was $119");
  expect(screen.getByText("20% off")).toBeInTheDocument();
});

it("from with a sale", () => {
  const { container } = render(<PriceTag price={29} isFrom compareAtPrice={39} />);
  expect(screen.getByText("from $29")).toBeInTheDocument();
  expect(container.querySelector("s")?.textContent).toBe("Was $39");
  expect(screen.getByText("26% off")).toBeInTheDocument();
});

it("no was price", () => {
  const { container } = render(<PriceTag price={95} />);
  expect(container.querySelector("s")).toBeNull();
  expect(screen.queryByText(/% off/)).toBeNull();
});
