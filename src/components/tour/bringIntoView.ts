import { PHONE_QUERY } from "../../styles/breakpoints";
import { barOver, isPinned, visibleBox } from "./markers";

const CARD_ROOM = 300; // the card and the space round it
const MARGIN = 16;

// At the end of a phone's page there can be no scroll left to clear the lit
// part of the card. Then the page gets that much longer, until the next step.
const lengthenPage = (by: number) => {
  document.body.style.paddingBottom = by > 0 ? `${Math.ceil(by)}px` : "";
};
export const resetPageLength = (): void => lengthenPage(0);

// Scrolls the lit part to where it's seen whole, clear of the bar and with
// room for the card. At once: the page is under the grey.
export const bringIntoView = (elements: HTMLElement[]): void => {
  resetPageLength();
  const [first] = elements;
  if (!first) return;
  // the scrolling boxes it's in: a menu, a dialog, a wide table
  first.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
  const box = visibleBox(elements);
  if (!box || isPinned(first)) return;
  const top = barOver(first) + MARGIN;
  const roomAbove = box.top - top;
  const roomBelow = window.innerHeight - MARGIN - box.top - box.height;
  const isWhole = roomAbove >= 0 && roomBelow >= 0;
  if (isWhole && Math.max(box.top, roomBelow) >= CARD_ROOM) return;
  window.scrollBy({ top: roomAbove, behavior: "instant" });

  const now = visibleBox(elements);
  if (!now || !window.matchMedia(PHONE_QUERY).matches || now.top >= CARD_ROOM) return;
  const end = now.top + now.height;
  lengthenPage(CARD_ROOM - (document.documentElement.scrollHeight - window.scrollY - end));
  const by = Math.min(CARD_ROOM - (window.innerHeight - end), now.top - top);
  if (by > 0) window.scrollBy({ top: by, behavior: "instant" });
};
