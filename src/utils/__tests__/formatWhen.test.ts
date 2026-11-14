import { expect, it } from "vitest";
import { formatDateTime, formatDay } from "../formatWhen";

// local time, so the result doesn't depend on the machine's time zone
const at = new Date(2026, 10, 13, 14, 5).getTime();

it("formats a time of day and a day", () => {
  expect(formatDateTime(at)).toBe("Nov 13, 14:05");
  expect(formatDay(at)).toBe("Nov 13, 2026");
});

it("uses 00 for midnight", () => {
  expect(formatDateTime(new Date(2026, 0, 2, 0, 7).getTime())).toBe("Jan 2, 00:07");
});
