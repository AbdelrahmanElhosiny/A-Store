import { Box, cutTo, unionBox } from "./placement";

// Reads the tour's markers (data-tour) off the page.

// MUI keeps a closing menu or dialog in the page while it fades. From the
// moment it starts closing its fade is set to 0, or its slide to outside.
const isLeaving = (modal: Element): boolean =>
  Array.from(modal.querySelectorAll<HTMLElement>(".MuiPaper-root, .MuiDialog-container")).some(
    ({ style }) => style.opacity === "0" || style.transform.startsWith("translate"),
  );

// Not the ones kept in the page while they're closed
const modals = () => Array.from(document.querySelectorAll(".MuiModal-root:not(.MuiModal-hidden)"));

export const isAnyModalLeaving = (): boolean => modals().some(isLeaving);

// While a page's code loads, <main> is empty or keeps the last page hidden.
// Across the sides the whole last side is hidden.
export const isPageLoading = (): boolean => {
  const main = document.querySelector("main");
  return !main || main.childElementCount === 0 || main.getBoundingClientRect().width === 0 ||
    Array.from(main.children).some((child) => child instanceof HTMLElement && child.style.display === "none");
};

// a dialog, a menu or the phone's drawer
export const isAnyModalOpen = (): boolean => modals().some((modal) => !isLeaving(modal));

// Closes the open dialog or menu the way its own Esc does, so it isn't left
// over a step it has nothing to do with
export const closeTopModal = (): void => {
  const open = modals().filter((modal) => !isLeaving(modal)).pop();
  open?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
};

const isVisible = (element: HTMLElement): boolean => {
  const { width, height } = element.getBoundingClientRect();
  if (width === 0 || height === 0) return false;
  if (getComputedStyle(element).visibility === "hidden") return false;
  const modal = element.closest(".MuiModal-root");
  return modal === null || !isLeaving(modal);
};

// several elements can share a marker
export const findMarked = (name: string): HTMLElement[] =>
  Array.from(document.querySelectorAll<HTMLElement>(`[data-tour=${JSON.stringify(name)}]`)).filter(isVisible);

// A wide table on a phone scrolls inside its box: only what shows is lit.
// Which boxes cut an element off doesn't change, so it's worked out once.
const scrollers = new WeakMap<HTMLElement, HTMLElement[]>();
const scrollersOf = (element: HTMLElement): HTMLElement[] => {
  const known = scrollers.get(element);
  if (known) return known;
  const found: HTMLElement[] = [];
  for (let at = element.parentElement; at && at !== document.body; at = at.parentElement) {
    if (getComputedStyle(at).overflow.split(" ").some((value) => value !== "visible" && value !== "")) found.push(at);
  }
  scrollers.set(element, found);
  return found;
};

// The bar and what's in it stay put however far the page is scrolled, and so
// do menus and dialogs
const pinned = new WeakMap<HTMLElement, boolean>();
export const isPinned = (element: HTMLElement): boolean => {
  const known = pinned.get(element);
  if (known !== undefined) return known;
  let is = false;
  for (let at: HTMLElement | null = element; at && !is; at = at.parentElement) {
    is = ["fixed", "sticky"].includes(getComputedStyle(at).position);
  }
  pinned.set(element, is);
  return is;
};

// How far down the bar reaches over an element that scrolls under it
export const barOver = (element: HTMLElement | undefined): number => {
  if (!element || isPinned(element)) return 0;
  const side = element.closest(".buy, .sell") ?? document.documentElement;
  return parseFloat(getComputedStyle(side).getPropertyValue("--nav-height")) || 0;
};

const boxOf = (element: HTMLElement): Box => {
  const { top, left, width, height } = element.getBoundingClientRect();
  return { top, left, width, height };
};

export const visibleBox = (elements: HTMLElement[]): Box | null =>
  unionBox(
    elements.flatMap((element) => {
      const whole = boxOf(element);
      const shown = scrollersOf(element).reduce<Box | null>((box, scroller) => box && cutTo(box, boxOf(scroller)), whole);
      return shown ? [shown] : [];
    }),
  );

// the first field a form marks as wrong, or a message of the whole form's
export const firstError = (elements: HTMLElement[]): HTMLElement | null =>
  elements[0]?.querySelector<HTMLElement>("[aria-invalid=true], [data-error-for]") ?? null;

export const focusedIn = (elements: HTMLElement[]): HTMLElement | null => {
  const active = document.activeElement;
  return active instanceof HTMLElement && elements.some((element) => element !== active && element.contains(active))
    ? active : null;
};
