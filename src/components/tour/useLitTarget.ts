import { useCallback, useReducer, useRef, useState } from "react";
import { findMarked, visibleBox } from "./markers";
import { Box } from "./placement";
import { useFrame } from "./useFrame";

export interface LitTarget {
  marker: string | null;
  elements: HTMLElement[];
  box: Box | null;
}

const NOTHING: LitTarget = { marker: null, elements: [], box: null };

const isSameBox = (a: Box | null, b: Box | null) =>
  a === b ||
  (a !== null && b !== null &&
    a.top === b.top && a.left === b.left && a.width === b.width && a.height === b.height);

const readTarget = (trail: string[]): LitTarget => {
  for (let i = trail.length - 1; i >= 0; i -= 1) {
    const elements = findMarked(trail[i]);
    if (elements.length > 0) return { marker: trail[i], elements, box: visibleBox(elements) };
  }
  return NOTHING;
};

// The furthest marker on the trail that's visible, and where it is. Read every
// frame, which covers scrolling, resizing, page fades and late pictures;
// renders only when something changed.
export const useLitTarget = (trail: string[]): LitTarget => {
  const [target, setTarget] = useState(NOTHING);
  const shown = useRef(target);
  useFrame(() => {
    const now = readTarget(trail);
    const was = shown.current;
    if (
      now.marker === was.marker &&
      isSameBox(now.box, was.box) &&
      now.elements.length === was.elements.length &&
      now.elements.every((element, i) => element === was.elements[i])
    ) return;
    shown.current = now;
    setTarget(now);
  });
  // the step before's, until the next frame
  return target.marker !== null && trail.includes(target.marker) ? target : NOTHING;
};

// For the steps' texts and rules: is this marker on the screen? Renders again
// when an answer it gave changes.
export const useHasMarker = (): ((name: string) => boolean) => {
  const answers = useRef(new Map<string, boolean>());
  const [, renderAgain] = useReducer((count: number) => count + 1, 0);
  useFrame(() => {
    const isStale = Array.from(answers.current).some(([name, was]) => findMarked(name).length > 0 !== was);
    if (!isStale) return;
    answers.current.clear();
    renderAgain();
  });
  return useCallback((name: string) => {
    const isShown = findMarked(name).length > 0;
    answers.current.set(name, isShown);
    return isShown;
  }, []);
};
