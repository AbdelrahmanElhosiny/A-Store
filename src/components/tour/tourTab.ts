// Only one of the browser's tabs shows the tour. The one that does holds a
// lock: another tab takes it over, and it's let go when a tab closes.
const LOCK = "a-store-tour";
const PATIENCE_MS = 300;

// missing in jsdom and on plain http, though the DOM typings say it's always there
const tabLocks = () => (navigator as { locks?: LockManager }).locks;

const hold = (onLost: () => void, how: LockOptions): (() => void) => {
  let release = () => {};
  let isReleased = false;
  const held = new Promise<void>((resolve) => { release = resolve; });
  tabLocks()?.request(LOCK, how, () => held).catch((error: DOMException) => {
    // any other error means locks can't be used here, not that a tab took it
    if (!isReleased && error.name === "AbortError") onLost();
  });
  return () => {
    isReleased = true;
    release();
  };
};

// Without taking it from a tab that has it. The page the visitor goes back
// from may be about to let it go, so this waits a little before it gives up.
const askFor = (onLost: () => void): (() => void) => {
  const patience = new AbortController();
  const timer = setTimeout(() => patience.abort(), PATIENCE_MS);
  const release = hold(onLost, { signal: patience.signal });
  return () => {
    clearTimeout(timer);
    release();
    patience.abort(); // out of the queue, if it's still in it
  };
};

// Returns what gives the lock back. `onLost`: another tab has it.
export const takeTour = (onLost: () => void): (() => void) => {
  let release = hold(onLost, { steal: true });
  // The browser can keep a page for its Back button, lock and all. The next
  // page would then take it for another tab. When it's back, a tab that has
  // started the tour since keeps it.
  const onHide = () => release();
  const onShow = ({ persisted }: PageTransitionEvent) => {
    if (persisted) release = askFor(onLost);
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
