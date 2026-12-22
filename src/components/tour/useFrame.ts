import { useEffect, useRef } from "react";

// One loop for everything the tour watches on the page. It runs only while
// something is watching.
const watchers = new Set<() => void>();
let frame = 0;
const run = () => {
  watchers.forEach((watch) => watch());
  frame = watchers.size > 0 ? requestAnimationFrame(run) : 0;
};

// Calls the latest `watch` every frame while mounted
export const useFrame = (watch: () => void): void => {
  const latest = useRef(watch);
  useEffect(() => {
    latest.current = watch;
  });
  useEffect(() => {
    const call = () => latest.current();
    watchers.add(call);
    if (!frame) frame = requestAnimationFrame(run);
    return () => {
      watchers.delete(call);
      if (watchers.size > 0) return;
      cancelAnimationFrame(frame);
      frame = 0;
    };
  }, []);
};
