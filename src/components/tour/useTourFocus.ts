import { useEffect, useRef } from "react";
import { closeTopModal } from "./markers";
import { tabStops } from "./tabStops";

interface Args {
  sceneKey: string | null; // null while nothing is shown
  lit: HTMLElement[]; // empty when the lit part is only to look at
  cardRef: React.RefObject<HTMLElement>;
  layerRef: React.RefObject<HTMLElement>;
}

// A list opened from a lit field handles its own keys and focus
const isInList = (element: Element | null) => element?.closest("[role=listbox]") != null;

// Keeps the keyboard between the lit part and the card. MUI's own focus traps
// are off while the tour shows (see theme.ts).
export const useTourFocus = ({ sceneKey, lit, cardRef, layerRef }: Args): void => {
  const latest = useRef({ sceneKey, lit });
  useEffect(() => {
    latest.current = { sceneKey, lit };
  });

  const goToStart = useRef(() => {
    // a product's card starts with its heart, but it's the link that's meant
    const stops = tabStops(latest.current.lit);
    const first = stops.find((stop) => !stop.hasAttribute("aria-pressed")) ?? stops[0];
    const target = first ?? cardRef.current?.querySelector<HTMLElement>("h2");
    target?.focus({ preventScroll: true });
  });
  const isLit = (element: Element | null) =>
    element !== null && latest.current.lit.some((part) => part.contains(element));

  // Where the site put the focus and it was taken back, until the next key. A
  // refused save goes to its first error before the form around it is lit.
  const turnedAway = useRef<HTMLElement | null>(null);

  // Only here, so the focus never moves while the visitor types. A field that
  // has it already keeps it (the form goes to its first error itself).
  useEffect(() => {
    if (sceneKey === null) return;
    const wanted = turnedAway.current;
    turnedAway.current = null;
    if (isLit(wanted)) wanted?.focus({ preventScroll: true });
    else if (!isLit(document.activeElement)) goToStart.current();
  }, [sceneKey]);

  useEffect(() => {
    let last: HTMLElement | null = null;

    const onKeyDown = (event: KeyboardEvent) => {
      turnedAway.current = null;
      const active = document.activeElement;
      // An open dialog doesn't hear keys pressed in the card. Its own Esc is
      // then sent to it, which this listener must leave alone.
      if (event.key === "Escape" && event.target instanceof Node && layerRef.current?.contains(event.target)) {
        closeTopModal();
        return;
      }
      if (event.key !== "Tab" || isInList(active)) return;
      // before MUI's menus, which close on Tab
      event.preventDefault();
      event.stopImmediatePropagation();
      const card = cardRef.current;
      if (latest.current.sceneKey === null || !card) return;
      const stops = [...tabStops(latest.current.lit), ...tabStops([card])];
      const at = stops.findIndex((stop) => stop === active);
      const step = event.shiftKey ? -1 : 1;
      const from = at === -1 && event.shiftKey ? 0 : at;
      const next = stops[(from + step + stops.length) % stops.length];
      next?.focus();
      // as the browser's own Tab does
      if (next instanceof HTMLInputElement) next.select();
    };

    // The site moves the focus by itself after a page change, or when a menu
    // closes. Outside the lit part the visitor couldn't see where it went.
    const onFocusIn = ({ target }: FocusEvent) => {
      if (latest.current.sceneKey === null || !(target instanceof HTMLElement)) return;
      if (isLit(target) || layerRef.current?.contains(target)) {
        last = target;
        return;
      }
      if (target.closest(".MuiModal-root")) return;
      turnedAway.current = target;
      const isLastThere = last?.isConnected && (isLit(last) || cardRef.current?.contains(last));
      if (isLastThere) last?.focus({ preventScroll: true });
      else goToStart.current();
    };

    // The focus starts in a form's first field. Leaving it empty shows its
    // error, which moves a button below from under the press: it stays then.
    const onMouseDown = (event: MouseEvent) => {
      const active = document.activeElement;
      const isInEmptyField = active instanceof HTMLInputElement && active.value === "" && isLit(active);
      const button = event.target instanceof Element ? event.target.closest("button") : null;
      if (isInEmptyField && isLit(button)) event.preventDefault();
    };

    window.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("focusin", onFocusIn);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("focusin", onFocusIn);
    };
  }, [cardRef, layerRef]);
};
