// Dates in the visitor's time zone, in one short English style everywhere.
// hourCycle h23, not hour12: false: some engines print midnight as "24:05".
const dateTime = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const day = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

// "Nov 13, 14:05"
export const formatDateTime = (at: number): string => dateTime.format(at);

// "Nov 13, 2026"
export const formatDay = (at: number): string => day.format(at);
