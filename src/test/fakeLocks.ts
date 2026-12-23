import { vi } from "vitest";

// jsdom has no Web Locks. One set stands for the browser: every tab in it
// asks the same one.
export const stubLocks = () => {
  const held = new Map<string, (reason: unknown) => void>();
  const request = (name: string, { steal }: LockOptions, hold: () => Promise<unknown>) =>
    new Promise((resolve, reject) => {
      if (held.has(name) && !steal) return;
      held.get(name)?.(new DOMException("Stolen", "AbortError"));
      held.set(name, reject);
      hold().then((value) => {
        if (held.get(name) === reject) held.delete(name);
        resolve(value);
      }, reject);
    });
  const query = async () => ({ held: [...held.keys()].map((name) => ({ name })), pending: [] });
  const locks = { request: vi.fn(request), query: vi.fn(query) };
  vi.stubGlobal("navigator", Object.create(navigator, { locks: { value: locks } }));
  return locks;
};
