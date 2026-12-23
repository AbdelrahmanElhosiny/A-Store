import { describe, expect, it } from "vitest";
import { Box, greyPanels, holeAround, placeCard, toastBottom, unionBox } from "../placement";

const DESKTOP = { width: 1280, height: 800 };
const PHONE = { width: 390, height: 844 };
const SMALL_PHONE = { width: 320, height: 568 };
const VIEWS = [
  { view: DESKTOP, isPhone: false },
  { view: PHONE, isPhone: true },
  { view: SMALL_PHONE, isPhone: true },
];
const cardFor = (isPhone: boolean, view: { width: number }) =>
  ({ width: isPhone ? view.width - 20 : 300, height: 190 });

const area = ({ width, height }: Box) => width * height;
const overlaps = (a: Box, b: Box) =>
  a.left < b.left + b.width && b.left < a.left + a.width &&
  a.top < b.top + b.height && b.top < a.top + a.height;
const isInside = (box: Box, view: { width: number; height: number }) =>
  box.left >= 0 && box.top >= 0 &&
  box.left + box.width <= view.width && box.top + box.height <= view.height;

const corners = (view: { width: number; height: number }): Box[] => {
  const size = { width: 120, height: 40 };
  const right = view.width - size.width;
  const bottom = view.height - size.height;
  return [
    { top: 0, left: 0, ...size },
    { top: 0, left: right, ...size },
    { top: bottom, left: 0, ...size },
    { top: bottom, left: right, ...size },
  ];
};

describe("greyPanels", () => {
  it.each(VIEWS)("cover all but the lit box, without overlapping, at $view.width", ({ view }) => {
    [...corners(view), { top: 200, left: 60, width: 90, height: 50 }].forEach((lit) => {
      const panels = greyPanels(lit, view);
      expect(panels).toHaveLength(4);
      const covered = panels.reduce((sum, panel) => sum + area(panel), 0);
      expect(covered).toBe(view.width * view.height - area(lit));
      panels.forEach((panel, i) => {
        expect(overlaps(panel, lit)).toBe(false);
        expect(isInside(panel, view)).toBe(true);
        panels.slice(i + 1).forEach((other) => expect(overlaps(panel, other)).toBe(false));
      });
    });
  });

  it("covers everything when nothing is lit, or it's scrolled away", () => {
    const all = [{ top: 0, left: 0, ...DESKTOP }];
    expect(greyPanels(null, DESKTOP)).toEqual(all);
    expect(greyPanels({ top: -90, left: 10, width: 50, height: 40 }, DESKTOP)).toEqual(all);
  });

  it("cuts a lit box at the edges of the view", () => {
    const panels = greyPanels({ top: -50, left: 100, width: 200, height: 2000 }, DESKTOP);
    expect(panels.reduce((sum, panel) => sum + area(panel), 0)).toBe((1280 - 200) * 800);
    panels.forEach((panel) => expect(isInside(panel, DESKTOP)).toBe(true));
  });
});

describe("placeCard", () => {
  it.each(VIEWS)("stays in the view and off the lit box in each corner at $view.width", ({ view, isPhone }) => {
    const card = cardFor(isPhone, view);
    corners(view).forEach((lit) => {
      const at = placeCard({ lit, card, view, isPhone });
      expect(isInside({ ...at, ...card }, view)).toBe(true);
      expect(overlaps({ ...at, ...card }, lit)).toBe(false);
    });
  });

  it("sits 24px under the lit box, with the arrow at its middle", () => {
    const lit = { top: 100, left: 500, width: 100, height: 40 };
    expect(placeCard({ lit, card: { width: 300, height: 190 }, view: DESKTOP, isPhone: false }))
      .toEqual({ top: 164, left: 400, arrow: "up", arrowAt: 150 });
  });

  it("goes above when there's no room under it, and beside a tall one", () => {
    const card = { width: 300, height: 190 };
    const low = { top: 700, left: 500, width: 100, height: 40 };
    expect(placeCard({ lit: low, card, view: DESKTOP, isPhone: false }))
      .toMatchObject({ top: 486, arrow: "down" });
    const tallLeft = { top: 60, left: 100, width: 500, height: 700 };
    expect(placeCard({ lit: tallLeft, card, view: DESKTOP, isPhone: false }))
      .toMatchObject({ left: 624, arrow: "left" });
    const tallRight = { top: 60, left: 700, width: 500, height: 700 };
    expect(placeCard({ lit: tallRight, card, view: DESKTOP, isPhone: false }))
      .toMatchObject({ left: 376, arrow: "right" });
  });

  it("keeps off a tall lit box when there's only just room beside it", () => {
    const lit = { top: 60, left: 248, width: 720, height: 1400 };
    const at = placeCard({ lit, card: { width: 304, height: 250 }, view: DESKTOP, isPhone: false });
    expect(at).toMatchObject({ top: 540, left: 972, arrow: null });
  });

  it("docks to the edge away from the lit box on phones", () => {
    const card = cardFor(true, PHONE);
    const high = { top: 80, left: 20, width: 100, height: 40 };
    expect(placeCard({ lit: high, card, view: PHONE, isPhone: true }))
      .toMatchObject({ top: 844 - 190 - 10, left: 10, arrow: "up" });
    const low = { ...high, top: 700 };
    expect(placeCard({ lit: low, card, view: PHONE, isPhone: true }))
      .toMatchObject({ top: 10, left: 10, arrow: "down" });
  });

  it("docks at the bottom when neither edge has room, so a long form's top shows", () => {
    const card = cardFor(true, PHONE);
    const lit = { top: 72, left: 10, width: 370, height: 1400 };
    expect(placeCard({ lit, card, view: PHONE, isPhone: true })).toMatchObject({ top: 644, arrow: null });
  });

  it.each(VIEWS)("stays on screen beside a lit box taller than the view at $view.width", ({ view, isPhone }) => {
    const card = cardFor(isPhone, view);
    const lit = { top: -100, left: 10, width: view.width - 20, height: view.height + 300 };
    const at = placeCard({ lit, card, view, isPhone });
    expect(isInside({ ...at, ...card }, view)).toBe(true);
    // on top of the lit box there's nothing for an arrow to point across
    expect(at.arrow).toBeNull();
  });

  it.each(VIEWS)("is centred without an arrow when nothing is lit at $view.width", ({ view, isPhone }) => {
    const card = cardFor(isPhone, view);
    const at = placeCard({ lit: null, card, view, isPhone });
    expect(at.arrow).toBeNull();
    expect(at.top * 2 + card.height).toBe(view.height);
    expect(at.left * 2 + card.width).toBe(view.width);
  });
});

describe("the light", () => {
  it("goes round every element, 5px clear, in whole pixels", () => {
    const union = unionBox([
      { top: 10.25, left: 20.5, width: 100, height: 30 },
      { top: 60, left: 10.25, width: 50, height: 20.5 },
    ]);
    expect(union).toEqual({ top: 10.25, left: 10.25, width: 110.25, height: 70.25 });
    expect(holeAround(union, DESKTOP)).toEqual({ top: 5, left: 5, width: 121, height: 81 });
    expect(unionBox([])).toBeNull();
  });

  it("stops at the bar a long form scrolls under", () => {
    const lit = { top: -200, left: 100, width: 200, height: 500 };
    expect(holeAround(lit, DESKTOP, 56)).toEqual({ top: 59, left: 95, width: 210, height: 246 });
    expect(holeAround({ ...lit, height: 210 }, DESKTOP, 56)).toBeNull();
  });

  it("keeps its outline in the view at the edges", () => {
    expect(holeAround({ top: 0, left: 0, width: 1280, height: 50 }, DESKTOP))
      .toEqual({ top: 3, left: 3, width: 1274, height: 52 });
  });
});

describe("a card with little room beside a tall lit part", () => {
  const card = { width: 359, height: 223 };
  it("still points at it when its arrow fits", () => {
    const lit = { top: 223, left: 243, width: 650, height: 414 };
    expect(placeCard({ lit, card, view: DESKTOP, isPhone: false }))
      .toEqual({ top: 318.5, left: 917, arrow: "left", arrowAt: 111.5 });
  });
  it("has no arrow in a narrower gap", () => {
    const lit = { top: 223, left: 243, width: 665, height: 414 };
    expect(placeCard({ lit, card, view: DESKTOP, isPhone: false }))
      .toEqual({ top: 567, left: 917, arrow: null, arrowAt: 0 });
  });
});

describe("toastBottom", () => {
  const card = { width: 370, height: 190, left: 10 };
  it("is the usual place when that's free", () => {
    expect(toastBottom({ lit: null, card: { ...card, top: 10 }, view: PHONE })).toBe(24);
  });
  it("leaves a form's buttons free when there's no room at all", () => {
    const lit = { top: 11, left: 28, width: 264, height: 256 };
    const small = { ...card, width: 300, height: 268, top: 290 };
    expect(toastBottom({ lit, card: small, view: SMALL_PHONE })).toBe(568 - 96 - 10);
  });
  it("is above a card docked at the bottom", () => {
    expect(toastBottom({ lit: null, card: { ...card, top: 644 }, view: PHONE })).toBe(208);
  });
  it("keeps off the card's arrow", () => {
    const up = { ...card, top: 644, arrow: "up" as const };
    expect(toastBottom({ lit: null, card: up, view: PHONE })).toBe(208 + 14);
    const down = { ...card, top: 10, arrow: "down" as const };
    const lit = { top: 730, left: 20, width: 80, height: 40 };
    expect(toastBottom({ lit, card: down, view: PHONE })).toBe(844 - 200 - 96 - 8 - 14);
  });
  it("goes as low as it can when the card is everywhere", () => {
    const tall = { top: 91, left: 10, width: 300, height: 385 };
    expect(toastBottom({ lit: null, card: tall, view: SMALL_PHONE })).toBe(4);
  });
});
