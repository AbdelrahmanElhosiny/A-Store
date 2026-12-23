import { useEffect, useRef } from "react";
import type { Box } from "./placement";

const QUIET_MS = 600; // the scrolling has stopped
const ENOUGH = 24; // px of a long lit part, which is scrolled to see it all

interface Args {
  sceneKey: string | null; // null while nothing is shown
  lit: Box | null;
  hole: Box | null; // what shows of it
  redraw: () => void;
}

// The page can be scrolled under the grey. When that leaves next to nothing of
// the lit part on the screen, there's nothing to press: the scene is drawn
// again, which scrolls back to it. Once only, if that doesn't help.
export const useBackInSight = ({ sceneKey, lit, hole, redraw }: Args): void => {
  const wasSeen = useRef(false);
  const isSeen = hole !== null && Math.min(hole.height, hole.width) >= ENOUGH;
  const where = lit && `${lit.top} ${lit.left}`;
  useEffect(() => {
    if (sceneKey === null) return;
    if (isSeen) wasSeen.current = true;
    if (isSeen || !wasSeen.current) return;
    const timer = setTimeout(() => {
      wasSeen.current = false;
      redraw();
    }, QUIET_MS);
    return () => clearTimeout(timer);
  }, [sceneKey, isSeen, where, redraw]);
};
