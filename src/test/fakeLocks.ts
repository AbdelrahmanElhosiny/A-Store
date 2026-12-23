import { vi } from "vitest";

// jsdom has no Web Locks. One set stands for the browser: every tab in it
// asks the same one.
export const stubLocks = () => {
  const held = new Map<string, (reason: unknown) => void>();
  const waiting: { name: string; grant: () => void }[] = [];
  const request = (name: string, { steal, signal }: LockOptions, hold: () => Promise<unknown>) =>
    new Promise((resolve, reject) => {
      const grant = () => {
        held.set(name, reject);
        hold().then((value) => {
          resolve(value);
          if (held.get(name) !== reject) return;
          held.delete(name);
          const next = waiting.findIndex((other) => other.name === name);
          if (next >= 0) waiting.splice(next, 1)[0].grant();
        }, reject);
      };
      if (held.has(name) && !steal) {
        const turn = { name, grant };
        waiting.push(turn);
        signal?.addEventListener("abort", () => {
          const at = waiting.indexOf(turn);
          if (at < 0) return;
          waiting.splice(at, 1);
          reject(new DOMException("Aborted", "AbortError"));
        });
        return;
      }
      held.get(name)?.(new DOMException("Stolen", "AbortError"));
      grant();
    });
  const query = async () => ({ held: [...held.keys()].map((name) => ({ name })), pending: [] });
  const locks = { request: vi.fn(request), query: vi.fn(query) };
  vi.stubGlobal("navigator", Object.create(navigator, { locks: { value: locks } }));
  return locks;
};
