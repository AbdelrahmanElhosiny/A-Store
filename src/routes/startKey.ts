// The key of a path in START_CODE (src/routes/Index.tsx) and the build's
// ROUTE_SOURCES (vite.config.ts): a path with an id in it shares one key,
// e.g. /c/watches -> /c/*. The build copies these patterns into the start
// page's preload script.
export const START_KEY_PATTERNS: [pattern: RegExp, key: string][] = [
  [/^\/c\/[^/]+$/, "/c/*"],
  [/^\/p\/[^/]+$/, "/p/*"],
  [/^\/store\/[^/]+$/, "/store/*"],
  [/^\/account\/orders\/[^/]+$/, "/account/orders/*"],
  [/^\/seller\/orders\/[^/]+$/, "/seller/orders/*"],
  [/^\/seller\/customers\/[^/]+$/, "/seller/customers/*"],
  // /seller/products/new is a page of its own
  [/^\/seller\/products\/(?!new$)[^/]+$/, "/seller/products/*"],
];

export const startKey = (pathname: string): string => {
  const path = pathname.replace(/\/+$/, "") || "/";
  return START_KEY_PATTERNS.find(([pattern]) => pattern.test(path))?.[1] ?? path;
};
