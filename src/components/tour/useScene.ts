import { useCallback, useEffect, useRef, useState } from "react";
import { bringIntoView, resetPageLength } from "./bringIntoView";
import { isAnyModalLeaving, visibleBox } from "./markers";

// What the layer shows for one step and one lit part. A new key means the
// light moves: the old scene fades to grey, everything changes place unseen,
// and the new one fades in.

const FADE_OUT_MS = 130;
const STEADY_FRAMES = 3;
const STEADY_MS = 600; // long enough to wait for a page that keeps moving
const AWAY = "away"; // no scene's key: fades this one out, to draw it again

export interface Scene {
  key: string;
  isReady: boolean; // false: nothing to show yet, all grey
  elements: HTMLElement[]; // what to bring into view first
  findKeep?: () => HTMLElement | null; // the part of it that must be seen
}

// `scene` is the one to draw: the current one, or the last one as it was
// while it fades out. Null while all is grey.
export const useScene = <T extends Scene>(
  current: T,
  isStill: boolean, // reduced motion
): { scene: T | null; isLeaving: boolean; redraw: () => void } => {
  const [drawnKey, setDrawnKey] = useState<string | null>(null);
  const last = useRef<T | null>(null);
  const latest = useRef(current);
  const { key, isReady } = current;
  const isDrawn = drawnKey === key;

  useEffect(() => {
    latest.current = current;
    if (isDrawn) last.current = current;
  });

  useEffect(() => {
    if (drawnKey === null || drawnKey === key) return;
    const timer = setTimeout(() => setDrawnKey(null), isStill ? 0 : FADE_OUT_MS);
    return () => clearTimeout(timer);
  }, [drawnKey, key, isStill]);

  // While all is grey: scroll to the lit part, then wait for it to stop
  // moving (the page's own entrance, a dialog closing), so it's drawn once.
  useEffect(() => {
    if (drawnKey !== null || !isReady) return;
    if (latest.current.elements.length === 0) {
      setDrawnKey(key);
      return;
    }
    bringIntoView(latest.current.elements, latest.current.findKeep?.() ?? null);
    const start = Date.now();
    let was = "";
    let steady = 0;
    let frame = requestAnimationFrame(function check() {
      const now = JSON.stringify(visibleBox(latest.current.elements));
      steady = now === was && !isAnyModalLeaving() ? steady + 1 : 0;
      was = now;
      if (steady >= STEADY_FRAMES || Date.now() - start > STEADY_MS) setDrawnKey(key);
      else frame = requestAnimationFrame(check);
    });
    return () => cancelAnimationFrame(frame);
  }, [drawnKey, key, isReady]);

  useEffect(() => resetPageLength, []);

  const redraw = useCallback(() => setDrawnKey(AWAY), []);

  if (drawnKey === null) return { scene: null, isLeaving: false, redraw };
  return isDrawn
    ? { scene: current, isLeaving: false, redraw }
    : { scene: last.current, isLeaving: true, redraw };
};
