// The load event comes before a lazy page has painted its content (and
// before its web fonts arrive): wait a little longer, so prefetches start
// after the first paint instead of competing with it.
const AFTER_LOAD_MS = 1000;

// Resolves once the page has finished loading and the browser is idle:
// for downloads that shouldn't compete with the first paint.
const whenIdle = () =>
  new Promise<void>((resolve) => {
    const onIdle = () =>
      setTimeout(() => {
        // Safari has no requestIdleCallback
        if ("requestIdleCallback" in window)
          window.requestIdleCallback(() => resolve(), { timeout: 3000 });
        else resolve();
      }, AFTER_LOAD_MS);
    if (document.readyState === "complete") onIdle();
    else window.addEventListener("load", onIdle, { once: true });
  });

export default whenIdle;
