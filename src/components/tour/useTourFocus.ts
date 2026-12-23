import { useEffect, useRef } from "react";
import { closeTopModal } from "./markers";
import { mainControl, tabStops } from "./tabStops";

interface Args {
  sceneKey: string | null; // null while nothing is shown
  lit: HTMLElement[]; // empty when the lit part is only to look at
  cardRef: React.RefObject<HTMLElement>;
  layerRef: React.RefObject<HTMLElement>;
  isForm?: boolean; // the lit part is a form the tour helps with
  isBack?: boolean; // looking back: an open dialog waits as it is
}

// A list opened from a lit field handles its own keys and focus
const isInList = (element: Element | null) => element?.closest("[role=listbox]") != null;

// Keeps the keyboard between the lit part and the card. MUI's own focus traps
// are off while the tour shows (see theme.ts).
export const useTourFocus = ({ sceneKey, lit, cardRef, layerRef, isForm = false, isBack = false }: Args): void => {
  const latest = useRef({ sceneKey, lit, isForm, isBack });
  useEffect(() => {
    latest.current = { sceneKey, lit, isForm, isBack };
  });

  // At a form that's the card's main button: the arrow keys lead on from
  // there, and a phone's keyboard stays away until a field is pressed
  const goToStart = useRef(() => {
    const main = latest.current.isForm && cardRef.current?.querySelector<HTMLElement>(".main:not(:disabled)");
    const target = main || mainControl(latest.current.lit) || cardRef.current?.querySelector<HTMLElement>("h2");
    target?.focus({ preventScroll: true });
  });
  const isLit = (element: Element | null) =>
    element !== null && latest.current.lit.some((part) => part.contains(element));

  // Where the site put the focus and it was taken back, until the next key. A
  // refused save goes to its first error before the form around it is lit.
  const turnedAway = useRef<HTMLElement | null>(null);
  // where the visitor was last, in the lit part or the card
  const last = useRef<HTMLElement | null>(null);

  // Only here, so the focus never moves while the visitor types. A field that
  // has it already keeps it (the form goes to its first error itself).
  useEffect(() => {
    if (sceneKey === null) return;
    const wanted = turnedAway.current;
    turnedAway.current = null;
    if (latest.current.isForm) {
      // out of a field only if the visitor didn't go to it or type in it
      const active = document.activeElement;
      if (!isLit(active) || last.current !== active) goToStart.current();
    } else if (isLit(wanted)) wanted?.focus({ preventScroll: true });
    else if (!isLit(document.activeElement)) goToStart.current();
  }, [sceneKey]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      turnedAway.current = null;
      const active = document.activeElement;
      // An open dialog doesn't hear keys pressed in the card. Its own Esc is
      // then sent to it, which this listener must leave alone.
      if (event.key === "Escape" && event.target instanceof Node && layerRef.current?.contains(event.target)) {
        if (!latest.current.isBack) closeTopModal();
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
        last.current = target;
        return;
      }
      if (target.closest(".MuiModal-root")) return;
      turnedAway.current = target;
      const was = last.current;
      const isLastThere = was?.isConnected && (isLit(was) || cardRef.current?.contains(was));
      if (isLastThere) was?.focus({ preventScroll: true });
      else goToStart.current();
    };

    // typing can begin before the card is there
    const onInput = ({ target }: Event) => {
      if (target instanceof HTMLElement) last.current = target;
    };

    // The focus can be in a form's first field. Leaving it empty shows its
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
    document.addEventListener("input", onInput, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("input", onInput, true);
    };
  }, [cardRef, layerRef]);
};
