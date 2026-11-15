import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import isStartPage from "../app/startPage";

// how long to wait for the next page to show: about 2 s of frames
const MAX_FRAMES = 120;

// While the next page's code loads, React keeps the page that's leaving in
// <main>, hidden with display: none. Its heading is not the one to focus.
const isLoading = (main: HTMLElement) =>
  Array.from(main.children).some(
    (child) => child instanceof HTMLElement && child.style.display === "none",
  );

// After an in-app navigation: back to the top of the page, and keyboard and
// screen-reader focus moves to the new page's heading instead of staying on
// the link that was clicked (which may not exist any more)
const useRouteFocus = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    // the page the visit starts on keeps the browser's own focus and scroll
    // (a path check, not a "first render" flag, so StrictMode can't trip it)
    if (isStartPage(pathname)) return;
    window.scrollTo(0, 0);
    // what had focus when the page changed (often the link that was clicked)
    const start = document.activeElement;
    let frame = 0;
    let frames = 0;
    const focusHeading = () => {
      frames += 1;
      const main = document.querySelector("main");
      // a lazy page is still loading: try again next frame
      if (main && isLoading(main) && frames < MAX_FRAMES) {
        frame = requestAnimationFrame(focusHeading);
        return;
      }
      // the page's own heading; the home page has no <main>
      const heading =
        main?.querySelector<HTMLElement>("h1, h2") ??
        document.querySelector<HTMLElement>("h1");
      if (!heading) return;
      // the visitor moved focus while the page loaded (a field, a menu): keep it
      const active = document.activeElement;
      if (active && active !== document.body && active !== main && active !== start) return;
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    };
    frame = requestAnimationFrame(focusHeading);
    return () => cancelAnimationFrame(frame);
  }, [pathname]);
};

export default useRouteFocus;
