import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { stubLocks } from "../../../test/fakeLocks";
import { isTourShownElsewhere, takeTour } from "../tourTab";

const settle = () => new Promise((resolve) => setTimeout(resolve));

describe("one tab shows the tour", () => {
  let locks: ReturnType<typeof stubLocks>;
  const releases: (() => void)[] = [];
  const take = (onLost: () => void) => {
    const release = takeTour(onLost);
    releases.push(release);
    return release;
  };
  // each listens to the window until it's released
  afterEach(() => releases.splice(0).forEach((release) => release()));
  beforeEach(() => { locks = stubLocks(); });

  it("others see it until it's released", async () => {
    expect(await isTourShownElsewhere()).toBe(false);
    const release = take(() => {});
    expect(await isTourShownElsewhere()).toBe(true);
    release();
    await settle();
    expect(await isTourShownElsewhere()).toBe(false);
  });

  it("the second takes it from the first, which is told once", async () => {
    const onFirstLost = vi.fn();
    const onSecondLost = vi.fn();
    const releaseFirst = take(onFirstLost);
    take(onSecondLost);
    await settle();
    expect(onFirstLost).toHaveBeenCalledTimes(1);
    expect(onSecondLost).not.toHaveBeenCalled();
    releaseFirst();
    await settle();
    expect(await isTourShownElsewhere()).toBe(true);
  });

  it("one that released it isn't told", async () => {
    const onLost = vi.fn();
    take(onLost)();
    take(() => {});
    await settle();
    expect(onLost).not.toHaveBeenCalled();
  });

  it("a page the browser keeps for Back holds it only while it's on the screen", async () => {
    const onLost = vi.fn();
    const release = take(onLost);
    window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true }));
    await settle();
    expect(await isTourShownElsewhere()).toBe(false);
    window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
    expect(await isTourShownElsewhere()).toBe(true);
    release();
    await settle();
    window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
    expect(await isTourShownElsewhere()).toBe(false);
    expect(onLost).not.toHaveBeenCalled();
  });

  it("a browser that refuses the lock doesn't end the tour", async () => {
    locks.request.mockRejectedValue(new DOMException("No", "SecurityError"));
    locks.query.mockRejectedValue(new DOMException("No", "SecurityError"));
    const onLost = vi.fn();
    take(onLost);
    await settle();
    expect(onLost).not.toHaveBeenCalled();
    expect(await isTourShownElsewhere()).toBe(false);
  });
});

it("without locks every tab can show it", async () => {
  const onLost = vi.fn();
  const release = takeTour(onLost);
  takeTour(() => {});
  await settle();
  expect(onLost).not.toHaveBeenCalled();
  expect(await isTourShownElsewhere()).toBe(false);
  expect(release).not.toThrow();
});
