import { useEffect, useRef } from "react";

interface Args {
  cardRef: React.RefObject<HTMLElement>;
  lit: HTMLElement[];
}

const TEXT_FIELD = "input:not([type=button], [type=submit], [type=reset], [type=checkbox], [type=radio], [type=range], [type=file]), textarea";
// where left and right move the caret, the pick or the value
const OWN_ARROWS = [
  TEXT_FIELD, "select", "input[type=radio]", "input[type=range]", "[contenteditable=true]",
  ...["radiogroup", "slider", "spinbutton", "combobox", "listbox", "tablist", "menubar", "tree", "grid"]
    .map((role) => `[role=${role}]`),
].join(", ");

// The right arrow key presses the card's main button, the left one Previous,
// wherever the focus is, unless arrows have a job there.
export const useTourKeys = ({ cardRef, lit }: Args): void => {
  const latestLit = useRef(lit);
  useEffect(() => {
    latestLit.current = lit;
  });

  useEffect(() => {
    const hasOwnArrows = (element: Element) => {
      if (element.closest(OWN_ARROWS)) return true;
      // a menu goes up and down only, but one that isn't lit isn't the tour's
      const menu = element.closest("[role=menu]");
      return menu !== null && !latestLit.current.some((part) => menu.contains(part));
    };

    const onKeyDown = (event: KeyboardEvent) => {
      const { key, target } = event;
      if (!(target instanceof Element)) return;
      // Enter held down on Fill form would press the Next it becomes
      if (key === "Enter" && event.repeat && cardRef.current?.contains(target)) event.preventDefault();
      if (key !== "ArrowRight" && key !== "ArrowLeft") return;
      if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey || hasOwnArrows(target)) return;
      // the page doesn't scroll sideways, and an open menu doesn't hear it
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.repeat) return;
      // the button's own press, so it does nothing while that's off
      cardRef.current?.querySelector<HTMLButtonElement>(`[aria-keyshortcuts="${key}"]`)?.click();
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [cardRef]);
};
