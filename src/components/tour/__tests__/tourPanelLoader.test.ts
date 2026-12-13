import { expect, it } from "vitest";
import { requestTourPanelFocus, takeTourPanelFocus } from "../tourPanelLoader";

it("a request is taken by its own tour, once", () => {
  requestTourPanelFocus(5);
  expect(takeTourPanelFocus(5)).toBe(true);
  expect(takeTourPanelFocus(5)).toBe(false);
});
it("a request left by an earlier tour is ignored", () => {
  requestTourPanelFocus(5);
  expect(takeTourPanelFocus(9)).toBe(false);
  expect(takeTourPanelFocus(5)).toBe(false);
});
it("no tour takes nothing", () => {
  requestTourPanelFocus(5);
  expect(takeTourPanelFocus(null)).toBe(false);
});
