import { afterEach, expect, it, vi } from "vitest";
import whenIdle from "../whenIdle";

afterEach(() => vi.useRealTimers());

// jsdom has no requestIdleCallback, so the wait after load is the whole wait
it("waits a second after the page has loaded, so prefetches miss the first paint", async () => {
  vi.useFakeTimers();
  expect(document.readyState).toBe("complete");
  let isDone = false;
  void whenIdle().then(() => {
    isDone = true;
  });
  await vi.advanceTimersByTimeAsync(999);
  expect(isDone).toBe(false);
  await vi.advanceTimersByTimeAsync(1);
  expect(isDone).toBe(true);
});
