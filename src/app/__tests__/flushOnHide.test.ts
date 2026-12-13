import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { markNotificationsSeen } from "../../features/accountsSlice";
import { saveState } from "../persist";

vi.mock("../persist", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../persist")>();
  return { ...actual, saveState: vi.fn(() => true) };
});

let stopSync = () => {};
beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  stopSync();
  vi.useRealTimers();
  delete (document as { visibilityState?: unknown }).visibilityState;
});

it("hiding the tab saves the latest change at once, for the tab that takes over Auto-ship", async () => {
  vi.resetModules();
  const module = await import("../store");
  stopSync = module.stopCrossTabSync;
  const store = module.default;
  const at = Date.now();
  vi.mocked(saveState).mockClear();

  // the first change saves straight away, the second waits for the throttle
  store.dispatch(markNotificationsSeen({ accountId: "acc-ahmed", at: at + 60_000 }));
  store.dispatch(markNotificationsSeen({ accountId: "acc-ahmed", at: at + 120_000 }));
  expect(saveState).toHaveBeenCalledTimes(1);

  Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
  document.dispatchEvent(new Event("visibilitychange"));
  expect(saveState).toHaveBeenCalledTimes(2);
  expect(vi.mocked(saveState).mock.calls[1][0].accounts).toBe(store.getState().accounts);
});
