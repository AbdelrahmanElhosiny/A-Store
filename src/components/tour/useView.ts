import { useEffect, useState } from "react";
import { Box } from "./placement";

// The part of the window that can be seen. A phone's keyboard covers the
// bottom of the window without resizing it. Zoomed in, the whole window
// counts, or the card would chase the visitor's fingers.
const readView = (): Box => {
  const { clientWidth, clientHeight } = document.documentElement;
  const visual = window.visualViewport;
  const whole = { top: 0, left: 0, width: clientWidth || window.innerWidth, height: clientHeight || window.innerHeight };
  if (!visual || Math.abs(visual.scale - 1) > 0.01) return whole;
  return { ...whole, top: visual.offsetTop, height: Math.min(visual.height, whole.height) };
};

export const useView = (): Box => {
  const [view, setView] = useState(readView);
  useEffect(() => {
    const update = () => setView(readView());
    const visual = window.visualViewport;
    window.addEventListener("resize", update);
    visual?.addEventListener("resize", update);
    visual?.addEventListener("scroll", update);
    return () => {
      window.removeEventListener("resize", update);
      visual?.removeEventListener("resize", update);
      visual?.removeEventListener("scroll", update);
    };
  }, []);
  return view;
};
