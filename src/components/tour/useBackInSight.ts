import { useEffect, useRef } from "react";
import type { Box } from "./placement";

const QUIET_MS = 600; // the scrolling has stopped
const ENOUGH = 24; // px of a long lit part, which is scrolled to see it all

interface Args {
  sceneKey: string | null; // null while nothing is shown
  hasLit: boolean; // even when nothing of it shows, and it has no box
  lit: Box | null;
  hole: Box | null; // what shows of it
  redraw: () => void;
}

// The page can be scrolled under the grey. When that leaves next to nothing of
// the lit part on the screen, there's nothing to press: the scene is drawn
// again, which scrolls back to it. Once only, if that doesn't help. A card with
// nothing to light has nothing to bring back.
export const useBackInSight = ({ sceneKey, hasLit, lit, hole, redraw }: Args): void => {
  const seenKey = useRef<string | null>(null); // the scene whose lit part was seen
  const isSeen = hole !== null && Math.min(hole.height, hole.width) >= ENOUGH;
  const where = lit && `${lit.top} ${lit.left}`;
  useEffect(() => {
    if (sceneKey === null || !hasLit) return;
    if (isSeen) seenKey.current = sceneKey;
    if (isSeen || seenKey.current !== sceneKey) return;
    const timer = setTimeout(() => {
      seenKey.current = null;
      redraw();
    }, QUIET_MS);
    return () => clearTimeout(timer);
  }, [sceneKey, hasLit, isSeen, where, redraw]);
};
