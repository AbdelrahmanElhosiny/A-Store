import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setViewportWidth } from "../../../test/viewport";
import { bringIntoView, resetPageLength } from "../bringIntoView";

// A form longer than the window, with one field that has to be seen. The
// boxes follow the scroll, as they do in a browser.
const FORM = 1300;
let scrolled = 0;
const build = (fieldAt: number) => {
  document.body.innerHTML = "<form><input></form>";
  const form = document.querySelector("form")!;
  const field = document.querySelector("input")!;
  form.getBoundingClientRect = () => new DOMRect(0, 80 - scrolled, 300, FORM);
  field.getBoundingClientRect = () => new DOMRect(0, fieldAt - scrolled, 300, 56);
  return { form, field };
};

beforeEach(() => {
  scrolled = 0;
  vi.stubGlobal("innerHeight", 844);
  vi.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(1500);
  vi.spyOn(window, "scrollY", "get").mockImplementation(() => scrolled);
  vi.spyOn(window, "scrollBy").mockImplementation(((options: ScrollToOptions) => {
    scrolled += options.top ?? 0;
  }) as typeof window.scrollBy);
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  resetPageLength();
  vi.restoreAllMocks();
});

describe("a field to keep in sight in a long form", () => {
  it.each([[390, 600], [390, 1250], [1280, 1250]])("at %i px, %i px down: above the card", (width, at) => {
    setViewportWidth(width);
    const { form, field } = build(at);
    bringIntoView([form], field);
    const { top, bottom } = field.getBoundingClientRect();
    expect(top).toBeGreaterThanOrEqual(0);
    expect(bottom).toBeLessThanOrEqual(width === 390 ? 844 - 300 : 844);
  });

  it("doesn't move the page when it's seen already", () => {
    setViewportWidth(390);
    const { form, field } = build(300);
    bringIntoView([form], field);
    expect(scrolled).toBe(0);
  });

  // Save is there, and the card would cover it at the very end
  it("leaves room under the form's end on a phone, also when nothing moves", () => {
    setViewportWidth(390);
    const { form, field } = build(300);
    bringIntoView([form], field);
    const pad = parseFloat(document.body.style.paddingBottom || "0");
    expect(1500 + pad - (80 + FORM)).toBeGreaterThanOrEqual(300);
  });

  it("makes the page longer when there's no scroll left for it", () => {
    setViewportWidth(390);
    const { form, field } = build(1350);
    bringIntoView([form], field);
    expect(parseFloat(document.body.style.paddingBottom)).toBeGreaterThan(0);
  });
});
