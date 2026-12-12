import { runAutoShip } from "../features/fulfilmentActions";
import type { AppStore } from "./store";

export const AUTO_SHIP_TICK_MS = 1_000;

// Auto-ship (demo) for one store: runs once now (catching up whatever fell
// due while the tab was closed), then every tick. Returns stop. Only the
// app's store runs it; test stores tick by hand. A hidden tab skips its
// ticks, so with two tabs open only the visible one moves orders (the other
// gets them through storage), and it catches up when shown again.
export const startAutoShip = (store: AppStore, tickMs: number = AUTO_SHIP_TICK_MS) => {
  const tick = () => {
    if (document.visibilityState !== "visible") return;
    store.dispatch(runAutoShip(Date.now()));
  };
  tick();
  const timer = setInterval(tick, tickMs);
  return () => clearInterval(timer);
};
