import { useLayoutEffect, useState } from "react";
import { Size } from "./placement";

// The size of what's in `ref`, null until there is something. Read before the
// browser paints, so the card is never seen anywhere but in its place. `key`:
// another one means another element.
export const useSize = (ref: React.RefObject<HTMLElement>, key: string | null): Size | null => {
  const [size, setSize] = useState<Size | null>(null);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => setSize({ width: element.offsetWidth, height: element.offsetHeight });
    measure();
    // its text changes, a button comes or goes, the window turns
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, key]);
  return size;
};
