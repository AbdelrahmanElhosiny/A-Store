import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { retryImport } from "../retryImport";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

it("retries once after a failed load", async () => {
  const load = vi.fn().mockRejectedValueOnce(new Error("chunk")).mockResolvedValue("ok");
  const result = retryImport(load);
  await vi.advanceTimersByTimeAsync(1000);
  await expect(result).resolves.toBe("ok");
  expect(load).toHaveBeenCalledTimes(2);
});
it("gives up after the second failure", async () => {
  const load = vi.fn().mockRejectedValueOnce(new Error("one")).mockRejectedValueOnce(new Error("two"));
  const result = retryImport(load);
  const settled = expect(result).rejects.toThrow("two");
  await vi.advanceTimersByTimeAsync(1000);
  await settled;
});
it("loads once when the first try works", async () => {
  const load = vi.fn().mockResolvedValue("ok");
  await expect(retryImport(load)).resolves.toBe("ok");
  expect(load).toHaveBeenCalledTimes(1);
});
