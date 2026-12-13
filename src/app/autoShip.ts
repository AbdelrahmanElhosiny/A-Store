import { runAutoShip } from "../features/fulfilmentActions";
import type { AppStore } from "./store";

export const AUTO_SHIP_TICK_MS = 1_000;
export const AUTO_SHIP_LOCK = "a-store-auto-ship";

// jsdom has no navigator.locks, and the DOM typings say it is always there.
const defaultLocks = (): LockManager | undefined =>
  typeof navigator !== "undefined" ? (navigator as { locks?: LockManager }).locks : undefined;

// Auto-ship (demo) for one store: runs once now (catching up whatever fell
// due while the tab was closed), then every tick. Returns stop. Only the
// app's store runs it; test stores tick by hand. A hidden tab skips its
// ticks and gives up its Web Lock. Across tabs, the one holding the lock
// runs Auto-ship, so two visible windows don't each pick their own carrier
// and tracking number; the others follow through storage sync. Without Web
// Locks, every visible tab ticks.
export const startAutoShip = (
  store: AppStore,
  tickMs: number = AUTO_SHIP_TICK_MS,
  locks: LockManager | undefined = defaultLocks(),
) => {
  const visible = () => document.visibilityState === "visible";
  const run = () => store.dispatch(runAutoShip(Date.now()));

  if (!locks) {
    const tick = () => {
      if (visible()) run();
    };
    tick();
    const timer = setInterval(tick, tickMs);
    return () => clearInterval(timer);
  }

  let holding = false;
  let release: (() => void) | undefined;
  let abort: AbortController | undefined;

  const acquire = () => {
    if (abort) return;
    const controller = new AbortController();
    abort = controller;
    locks
      .request(AUTO_SHIP_LOCK, { signal: controller.signal }, () => {
        if (controller.signal.aborted) return;
        return new Promise<void>((resolve) => {
          holding = true;
          release = resolve;
          if (visible()) run(); // catch up straight away
        }).finally(() => {
          // however the callback ends (released, or run() threw), this tab no
          // longer holds the lock and must not keep ticking
          if (abort === controller) {
            abort = undefined;
            release = undefined;
            holding = false;
          }
        });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        console.error("Auto-ship lock failed", error);
      });
  };
  const giveBack = () => {
    abort?.abort();
    release?.();
    abort = undefined;
    release = undefined;
    holding = false;
  };
  const sync = () => (visible() ? acquire() : giveBack());

  const timer = setInterval(() => {
    if (holding && visible()) run();
  }, tickMs);
  document.addEventListener("visibilitychange", sync);
  sync();

  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", sync);
    giveBack();
  };
};
