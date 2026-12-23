export const BREAKPOINT = { phone: 767, smallTablet: 859, narrow: 1023, shortSwitch: 1279 } as const;
export const media = {
  phone: "@media (max-width: 767px)",
  smallTablet: "@media (max-width: 859px)",
  narrow: "@media (max-width: 1023px)",
} as const;
export const PHONE_QUERY = "(max-width: 767px)";
