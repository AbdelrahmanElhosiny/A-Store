import { useEffect, useState } from "react";

// The current time, updated every second while `isRunning` is true
// (e.g. while an order is still on its way).
const useNow = (isRunning: boolean) => {
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    setNow(Date.now());
    // Stopping still takes the time: a render that wasn't a tick can stop
    // the clock after a parcel's deliverAt, and the last tick's time would
    // keep it "On its way".
    if (!isRunning) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [isRunning]);

  return now;
};

export default useNow;
