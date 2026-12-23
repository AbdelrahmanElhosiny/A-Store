import { useEffect } from "react";

// Tells the page's own parts about the tour through <html>: Toaster keeps off
// the card and out of sight while it moves, and dialogs on narrow windows
// leave it room (theme.ts). Gone with the tour, also when it crashes.
// `isCardBelow`: at the bottom of a phone, where the browser would scroll a
// field that gets the focus to under it.
export const useTouringPage = (
  isMoving: boolean, toastBottom: number | null, cardRoom: number | null, isCardBelow = false,
): void => {
  useEffect(() => {
    const { dataset, style } = document.documentElement;
    dataset.touring = isMoving ? "moving" : "shown";
    if (toastBottom !== null) style.setProperty("--tour-toast-bottom", `${Math.round(toastBottom)}px`);
    if (cardRoom !== null) style.setProperty("--tour-card-room", `${Math.round(cardRoom)}px`);
    style.scrollPaddingBottom = isCardBelow && !isMoving && cardRoom !== null ? `${Math.round(cardRoom)}px` : "";
  }, [isMoving, toastBottom, cardRoom, isCardBelow]);
  useEffect(() => () => {
    const { dataset, style } = document.documentElement;
    delete dataset.touring;
    style.removeProperty("--tour-toast-bottom");
    style.removeProperty("--tour-card-room");
    style.scrollPaddingBottom = "";
  }, []);
};
