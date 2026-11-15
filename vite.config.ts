import { defineConfig, Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { ROUTES } from "./src/constant/routes";
import { START_KEY_PATTERNS } from "./src/routes/startKey";

import type { OutputBundle, OutputChunk } from "rollup";

// Must match HERO_SIZES in src/pages/Buy/Home.tsx: the store home's banner,
// the largest paint on /
const HERO_SIZES = "100vw";

// every account page is guarded and sits in the account layout
const ACCOUNT_SOURCES = [
  "layout/BuyerLayout.tsx",
  "components/RequireBuyer.tsx",
  "pages/Account/AccountLayout.tsx",
];

// The code each route needs, as source files (mirrors START_CODE in
// src/routes/Index.tsx), keyed by startKey. Destination pages and layouts
// are lazy-loaded.
const ROUTE_SOURCES: Record<string, string[]> = {
  [ROUTES.home]: ["layout/BuyerLayout.tsx", "pages/Buy/Home.tsx"],
  "/c/*": ["layout/BuyerLayout.tsx", "pages/Buy/Category.tsx"],
  [ROUTES.search()]: ["layout/BuyerLayout.tsx", "pages/Buy/Search.tsx"],
  "/p/*": ["layout/BuyerLayout.tsx", "pages/Buy/Product.tsx"],
  "/store/*": ["layout/BuyerLayout.tsx", "pages/Buy/StorePage.tsx"],
  [ROUTES.cart]: ["layout/BuyerLayout.tsx", "pages/Buy/Cart.tsx"],
  [ROUTES.checkout]: ["layout/BuyerLayout.tsx", "pages/Buy/Checkout.tsx"],
  [ROUTES.account]: [...ACCOUNT_SOURCES, "pages/Account/Overview.tsx"],
  [ROUTES.accountOrders]: [...ACCOUNT_SOURCES, "pages/Account/Orders.tsx"],
  "/account/orders/*": [...ACCOUNT_SOURCES, "pages/Account/OrderPage.tsx"],
  [ROUTES.accountAddresses]: [...ACCOUNT_SOURCES, "pages/Account/Addresses.tsx"],
  [ROUTES.accountPayments]: [...ACCOUNT_SOURCES, "pages/Account/Payments.tsx"],
  [ROUTES.accountProfile]: [...ACCOUNT_SOURCES, "pages/Account/Profile.tsx"],
  [ROUTES.accountSaved]: [...ACCOUNT_SOURCES, "pages/Account/Saved.tsx"],
  [ROUTES.signUp]: ["layout/BuyerLayout.tsx", "pages/SignUp.tsx"],
  [ROUTES.seller]: ["layout/SellerLayout.tsx", "pages/Seller/Dashboard/DashboardPage.tsx"],
  [ROUTES.sellerProducts]: ["layout/SellerLayout.tsx", "pages/Seller/Products/ProductsPage.tsx"],
  [ROUTES.sellerProductNew]: ["layout/SellerLayout.tsx", "pages/Seller/Products/ProductFormPage.tsx"],
  "/seller/products/*": ["layout/SellerLayout.tsx", "pages/Seller/Products/ProductFormPage.tsx"],
  [ROUTES.sellerOrders]: ["layout/SellerLayout.tsx", "pages/Seller/Orders/SellerOrdersPage.tsx"],
  "/seller/orders/*": ["layout/SellerLayout.tsx", "pages/Seller/Orders/SellerOrderPage.tsx"],
  [ROUTES.sellerCustomers]: ["layout/SellerLayout.tsx", "pages/Seller/Customers/CustomersPage.tsx"],
  "/seller/customers/*": ["layout/SellerLayout.tsx", "pages/Seller/Customers/CustomerPage.tsx"],
  [ROUTES.sellerStore]: ["layout/SellerLayout.tsx", "pages/Seller/StoreSettings.tsx"],
  [ROUTES.sellerSignUp]: ["layout/SellerLayout.tsx", "pages/Seller/SellerSignUp.tsx"],
};

// a chunk's file and every file it imports, so the page's code arrives in
// one round trip instead of one per level of imports
const withImports = (
  bundle: OutputBundle,
  fileName: string,
  seen: Set<string>,
) => {
  if (seen.has(fileName)) return;
  seen.add(fileName);
  const chunk = bundle[fileName] as OutputChunk | undefined;
  chunk?.imports.forEach((name) => withImports(bundle, name, seen));
};

// Every route shares index.html, and the browser only finds a page's code
// and pictures after the main JavaScript has run. This adds a small script
// to the built index.html that, for the page being opened, starts those
// downloads straight away: the page's code, and on / the banner's AVIF
// pictures. Build only: file names have hashes.
const preloadStartPage = (): Plugin => ({
  name: "preload-start-page",
  apply: "build",
  transformIndexHtml: {
    order: "post",
    handler(html, ctx) {
      const bundle = ctx.bundle;
      if (!bundle) return html;
      const files = Object.keys(bundle);
      const mainFiles = new Set<string>();
      Object.values(bundle).forEach((item) => {
        if (item.type === "chunk" && item.isEntry)
          withImports(bundle, item.fileName, mainFiles);
      });

      // the banner's AVIF srcset, as the <picture> on / offers it
      const heroSet = [640, 900, 1200]
        .map((width) => {
          const file = files.find((name) =>
            new RegExp(`^assets/buy-${width}-[\\w-]+\\.avif$`).test(name),
          );
          return file && `/${file} ${width}w`;
        })
        .filter(Boolean)
        .join(", ");
      // startKey's patterns, from src/routes/startKey.ts
      const keyPatterns = `[${START_KEY_PATTERNS.map(
        ([pattern, key]) => `[${pattern}, ${JSON.stringify(key)}]`,
      ).join(", ")}]`;

      const routeCode: Record<string, string[]> = {};
      Object.entries(ROUTE_SOURCES).forEach(([path, sources]) => {
        const needed = new Set<string>();
        sources.forEach((source) => {
          const chunk = Object.values(bundle).find(
            (item) =>
              item.type === "chunk" &&
              item.facadeModuleId
                ?.replace(/\\/g, "/")
                .endsWith(`/src/${source}`),
          );
          if (chunk) withImports(bundle, chunk.fileName, needed);
        });
        // the main files are loaded by index.html already
        routeCode[path] = [...needed]
          .filter((file) => !mainFiles.has(file))
          .map((file) => `/${file}`);
      });

      const script = `(function () {
  var path = location.pathname.replace(/\\/+$/, "") || ${JSON.stringify(ROUTES.home)};
  ${keyPatterns}.some(function (entry) {
    if (!entry[0].test(path)) return false;
    path = entry[1];
    return true;
  });
  function add(attrs) {
    var link = document.createElement("link");
    for (var key in attrs) link.setAttribute(key, attrs[key]);
    document.head.appendChild(link);
  }
  (${JSON.stringify(routeCode)}[path] || []).forEach(function (file) {
    add({ rel: "modulepreload", href: file, crossorigin: "" });
  });
  if (${JSON.stringify(heroSet)} && path === ${JSON.stringify(ROUTES.home)})
    add({ rel: "preload", as: "image", type: "image/avif", imagesrcset: ${JSON.stringify(heroSet)}, imagesizes: ${JSON.stringify(HERO_SIZES)}, fetchpriority: "high" });
})();`;
      // end of <head>: <meta charset> must come first; module scripts run later
      return [{ tag: "script", children: script, injectTo: "head" }];
    },
  },
});

// The app's own CSS file is under 1 kB (font faces and a reset), but as a
// <link> it blocks the first paint for a whole round trip. Small enough to
// put straight into index.html instead.
const INLINE_CSS_LIMIT = 4096;
const inlineSmallCss = (): Plugin => ({
  name: "inline-small-css",
  apply: "build",
  transformIndexHtml: {
    order: "post",
    handler(html, ctx) {
      return html.replace(
        /<link rel="stylesheet"[^>]*href="\/(assets\/[^"]+\.css)"[^>]*>/g,
        (tag, file: string) => {
          const asset = ctx.bundle?.[file];
          if (!asset || asset.type !== "asset") return tag;
          const css = String(asset.source);
          return css.length > INLINE_CSS_LIMIT ? tag : `<style>${css}</style>`;
        },
      );
    },
  },
});

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), preloadStartPage(), inlineSmallCss()],
  build: {
    rollupOptions: {
      output: {
        // React, the router, Redux and Emotion in one file: every page needs
        // them and they change less often than the app, so browsers keep it
        // cached across deploys. MUI is left to Rollup, which splits it by
        // page (one MUI file would put dialogs and forms on the home page).
        manualChunks(id) {
          const vendor =
            /[\\/]node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom|@remix-run|react-redux|@reduxjs|redux|redux-thunk|immer|reselect|use-sync-external-store|@emotion)[\\/]/;
          if (vendor.test(id)) return "vendor";
        },
      },
    },
  },
});
