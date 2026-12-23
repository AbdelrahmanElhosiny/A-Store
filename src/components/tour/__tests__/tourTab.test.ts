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

  // The other tab shares this window here, so it only asks for the lock
  const otherTab = () => {
    const onLost = vi.fn();
    let letGo = () => {};
    const held = new Promise<void>((resolve) => { letGo = resolve; });
    locks.request("a-store-tour", { steal: true }, () => held).catch(onLost);
    return { onLost, letGo };
  };
  const comeBack = () => {
    const onLost = vi.fn();
    take(onLost);
    window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true }));
    const show = () => { window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })); };
    return { onLost, show };
  };
  const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  it("a page kept for Back doesn't take it from a tab that has it by then", async () => {
    const kept = comeBack();
    await settle();
    const other = otherTab();
    kept.show();
    await wait(400);
    expect(kept.onLost).toHaveBeenCalledTimes(1);
    expect(other.onLost).not.toHaveBeenCalled();
    expect(await isTourShownElsewhere()).toBe(true);
  });

  // the page being left can still hold it for a moment
  it("but it waits for one that's just letting go", async () => {
    const kept = comeBack();
    await settle();
    const other = otherTab();
    kept.show();
    await wait(50);
    other.letGo();
    await wait(400);
    expect(kept.onLost).not.toHaveBeenCalled();
    expect(await isTourShownElsewhere()).toBe(true);
  });

  it("a page that ends the tour while it waits leaves nothing waiting", async () => {
    const release = take(() => {});
    window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true }));
    await settle();
    otherTab();
    vi.useFakeTimers();
    try {
      window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
      expect(vi.getTimerCount()).toBe(1);
      release();
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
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
