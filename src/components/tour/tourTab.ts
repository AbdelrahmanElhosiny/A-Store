// Only one of the browser's tabs shows the tour. The one that does holds a
// lock: another tab takes it over, and it's let go when a tab closes.
const LOCK = "a-store-tour";

// missing in jsdom and on plain http, though the DOM typings say it's always there
const tabLocks = () => (navigator as { locks?: LockManager }).locks;

const hold = (onLost: () => void): (() => void) => {
  let release = () => {};
  let isReleased = false;
  const held = new Promise<void>((resolve) => { release = resolve; });
  tabLocks()?.request(LOCK, { steal: true }, () => held).catch((error: DOMException) => {
    // any other error means locks can't be used here, not that a tab took it
    if (!isReleased && error.name === "AbortError") onLost();
  });
  return () => {
    isReleased = true;
    release();
  };
};

// Returns what gives the lock back. `onLost`: another tab took it.
export const takeTour = (onLost: () => void): (() => void) => {
  let release = hold(onLost);
  // The browser can keep a page for its Back button, lock and all. The next
  // page would then take it for another tab.
  const onHide = () => release();
  const onShow = ({ persisted }: PageTransitionEvent) => {
    if (persisted) release = hold(onLost);
  };
  window.addEventListener("pagehide", onHide);
  window.addEventListener("pageshow", onShow);
  return () => {
    window.removeEventListener("pagehide", onHide);
    window.removeEventListener("pageshow", onShow);
    release();
  };
};

export const isTourShownElsewhere = async (): Promise<boolean> => {
  try {
    const { held } = (await tabLocks()?.query()) ?? {};
    return held?.some(({ name }) => name === LOCK) ?? false;
  } catch {
    return false;
  }
};
