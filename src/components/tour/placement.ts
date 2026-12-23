// Where the tour's grey, its light, its card and the toasts go. Pure
// geometry, in px from the top left of the window.

export interface Box { top: number; left: number; width: number; height: number }
export interface Size { width: number; height: number }

export type Arrow = "up" | "down" | "left" | "right"; // the way it points
export interface CardPlace {
  top: number;
  left: number;
  arrow: Arrow | null;
  arrowAt: number; // its middle, along the card's edge
}

const LIGHT_PAD = 5; // clear space round the lit part
export const LIGHT_LINE = 3; // the light's outline
const GAP = 24; // from the lit part to the card
const EDGE = 10; // from the card to the window's edge
const SHADOW = 4; // --shadow-2
const ARROW_LENGTH = 14;
const ARROW_INSET = 21; // half the arrow, and a little of the card's edge
const STRIP = 34; // an arrow on the side stays below the card's coloured strip

const right = (box: Box) => box.left + box.width;
const bottom = (box: Box) => box.top + box.height;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export const overlaps = (a: Box, b: Box): boolean =>
  a.left < right(b) && b.left < right(a) && a.top < bottom(b) && b.top < bottom(a);

// -----------------
// The light and the grey
// -----------------
// the box round all of them; null for none
export const unionBox = (boxes: Box[]): Box | null => {
  if (boxes.length === 0) return null;
  const top = Math.min(...boxes.map((box) => box.top));
  const left = Math.min(...boxes.map((box) => box.left));
  return {
    top,
    left,
    width: Math.max(...boxes.map(right)) - left,
    height: Math.max(...boxes.map(bottom)) - top,
  };
};

// The part of `box` inside `limits`; null when there's none
export const cutTo = (box: Box, limits: Box): Box | null => {
  const top = Math.max(box.top, limits.top);
  const left = Math.max(box.left, limits.left);
  const width = Math.min(right(box), right(limits)) - left;
  const height = Math.min(bottom(box), bottom(limits)) - top;
  return width > 0 && height > 0 ? { top, left, width, height } : null;
};

// The hole in the grey: a little bigger than the lit part, with room for its
// outline in the window. Whole pixels, so no hairline shows between panels.
// `from`: the bottom of the bar, for a lit part that scrolls under it.
export const holeAround = (lit: Box | null, view: Size, from = 0): Box | null => {
  if (!lit) return null;
  const top = Math.floor(lit.top - LIGHT_PAD);
  const left = Math.floor(lit.left - LIGHT_PAD);
  return cutTo(
    {
      top,
      left,
      width: Math.ceil(right(lit) + LIGHT_PAD) - left,
      height: Math.ceil(bottom(lit) + LIGHT_PAD) - top,
    },
    {
      top: from + LIGHT_LINE,
      left: LIGHT_LINE,
      width: view.width - 2 * LIGHT_LINE,
      height: view.height - from - 2 * LIGHT_LINE,
    },
  );
};

// Four panels round the lit box (above, below, left, right), or one over
// everything
export const greyPanels = (lit: Box | null, view: Size): Box[] => {
  const all = { top: 0, left: 0, ...view };
  const hole = lit && cutTo(lit, all);
  if (!hole) return [all];
  const beside = { top: hole.top, height: hole.height };
  return [
    { ...all, height: hole.top },
    { ...all, top: bottom(hole), height: view.height - bottom(hole) },
    { ...beside, left: 0, width: hole.left },
    { ...beside, left: right(hole), width: view.width - right(hole) },
  ];
};

// -----------------
// The card
// -----------------
interface CardArgs { lit: Box | null; card: Size; view: Size; isPhone: boolean }

export const placeCard = ({ lit, card, view, isPhone }: CardArgs): CardPlace => {
  const maxTop = Math.max(0, view.height - card.height - EDGE);
  const maxLeft = Math.max(0, view.width - card.width - EDGE);
  if (!lit) {
    return {
      top: Math.max(0, (view.height - card.height) / 2),
      left: Math.max(0, (view.width - card.width) / 2),
      arrow: null,
      arrowAt: 0,
    };
  }

  const middleX = lit.left + lit.width / 2;
  const middleY = lit.top + lit.height / 2;
  const alignedLeft = clamp(middleX - card.width / 2, Math.min(EDGE, maxLeft), maxLeft);
  const alignedTop = clamp(middleY - card.height / 2, Math.min(EDGE, maxTop), maxTop);
  const across = (left: number) => clamp(middleX - left, ARROW_INSET, card.width - ARROW_INSET);
  const down = (top: number) =>
    clamp(middleY - top, STRIP + ARROW_INSET, card.height - ARROW_INSET);

  const roomBelow = view.height - bottom(lit);
  const roomAbove = lit.top;

  // Docked: at the edge with more room, wherever the lit part is. When neither
  // has enough, at the bottom: a long form is read from its top.
  if (isPhone) {
    const isBelow = roomBelow >= roomAbove || roomAbove < card.height + EDGE;
    const top = isBelow ? maxTop : Math.min(EDGE, maxTop);
    const space = isBelow ? top - bottom(lit) : lit.top - (top + card.height);
    return {
      top,
      left: alignedLeft,
      arrow: space < ARROW_LENGTH ? null : isBelow ? "up" : "down",
      arrowAt: across(alignedLeft),
    };
  }

  const tall = card.height + GAP + EDGE;
  const wide = card.width + GAP + EDGE;
  if (roomBelow >= tall) {
    return { top: Math.max(EDGE, bottom(lit) + GAP), left: alignedLeft, arrow: "up", arrowAt: across(alignedLeft) };
  }
  if (roomAbove >= tall) {
    const top = Math.min(maxTop, lit.top - GAP - card.height);
    return { top, left: alignedLeft, arrow: "down", arrowAt: across(alignedLeft) };
  }
  if (view.width - right(lit) >= wide) {
    return { top: alignedTop, left: right(lit) + GAP, arrow: "left", arrowAt: down(alignedTop) };
  }
  if (lit.left >= wide) {
    return { top: alignedTop, left: lit.left - GAP - card.width, arrow: "right", arrowAt: down(alignedTop) };
  }
  // no room for all of it: right at the window's edge if that keeps it off the
  // lit part, with its arrow when that fits; else over the lit part's corner
  const atEdge = view.width - card.width - SHADOW;
  if (atEdge - right(lit) >= ARROW_LENGTH) {
    return { top: alignedTop, left: atEdge, arrow: "left", arrowAt: down(alignedTop) };
  }
  return { top: maxTop, left: atEdge >= right(lit) ? atEdge : maxLeft, arrow: null, arrowAt: 0 };
};

// -----------------
// Toasts
// -----------------
const TOAST: Size = { width: 480, height: 96 }; // about two lines
const TOAST_BOTTOM = 24; // where they are without the tour

interface ToastArgs { lit: Box | null; card: Box & { arrow?: Arrow | null }; view: Size }

// How far from the window's bottom a toast goes, to keep off the card with
// its arrow and, if it can, off the lit part
export const toastBottom = ({ lit, card, view }: ToastArgs): number => {
  const off = (arrow: Arrow) => 8 + (card.arrow === arrow ? ARROW_LENGTH : 0);
  const width = Math.min(TOAST.width, view.width - 2 * EDGE);
  const toastAt = (fromBottom: number): Box => ({
    top: view.height - fromBottom - TOAST.height,
    left: (view.width - width) / 2,
    width,
    height: TOAST.height,
  });
  const atTop = view.height - TOAST.height - EDGE;
  const spots = [
    TOAST_BOTTOM,
    view.height - card.top + off("up"), // on top of the card
    atTop,
    view.height - bottom(card) - TOAST.height - off("down"), // under the card
  ].filter((spot) => toastAt(spot).top >= 0 && spot >= 0);
  const offCard = spots.filter((spot) => !overlaps(toastAt(spot), card));
  const free = offCard.find((spot) => !lit || !overlaps(toastAt(spot), lit));
  // No room: over the start of the lit part, as a form's buttons are at its
  // end. With the card everywhere, as low as it can be.
  return free ?? (offCard.includes(atTop) ? atTop : offCard[0] ?? SHADOW);
};
