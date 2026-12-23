# AI log

One entry per AI-assisted task: entries 1-10 on `AI-enhanced`, entries 11 and up on `marketplace`. Each gives the tool, the prompt, and what changed by hand.
Plans: the "A-Store: AI upgrade, deploy and backend plan" doc for 1-10, and the [marketplace overhaul plan](https://claude.ai/artifact/2tKmriyRm2Zm5q6PyQxemm) for 11 and up.

## 1. Fix the build (Claude Code)

**Prompt:** Fix the build: remove the unused imports and the logic bugs from "Issues found". No visual change.

**Changes**
- Removed unused imports that broke `tsc` (`noUnusedLocals`) and lint: `ThemeProvider` and `sellTheme` in `App.tsx`, `_` in `Cart.tsx`, `OrderedItemStatus` in `useBuy.ts`.
- `buyItem` in `itemSlice.ts` now ignores an unknown item id instead of crashing on index -1.
- Stock validation message now matches the rule `min(1)`: "At least 1 unit must be in stock" (Add Item and Update Item).
- New `src/hooks/useAuth.ts` holds the login state; `NavBar` uses it, so Sell pages no longer depend on Buy logic. `useBuy` reuses it.
- `useNotification` handlers are wrapped in `useCallback`, so the route-change effect lists its dependencies (clears the `react-hooks/exhaustive-deps` warning).

**Check:** `npm run lint` and `npm run build` pass. In the browser: Login/Logout in the navbar on both /sell and /buy, order an item from the cart.

**Changed by hand:** —

## 2. Tokens and type (Claude Code)

**Prompt:** Tokens and type: theme module, light/dark, fonts. Keep the Gruvbox theme and the sharp-edged design language.

**Changes**
- `src/styles/theme.ts` builds every MUI theme (Sell / Buy / neutral × light / dark) from `colorD` and `colorL`. Accents use bright Gruvbox colours on dark and faded ones on light, so text on them stays readable. `sellTheme.ts` and `buyTheme.ts` are gone.
- Sharp edges: `shape.borderRadius: 0`, square chips and badges, and hard offset shadows with no blur (`--shadow-1/2/3`).
- `GlobalStyle` exposes colours, spacing, shadows and radius as CSS variables that switch on `data-theme`; `src/styles/tokens.ts` gives components `color.*`, `space.*`, `shadow.*` and `radius` instead of hex values.
- `ThemeModeProvider` + `useThemeMode` follow the system setting by default and hold a preference for the theme toggle (task 3).
- Components that used `colorD` directly now use tokens: navbar, footer, notification bar, cards, home buttons. Cards and bars use the raised Gruvbox surface (`bg1`).
- Type: Geist (`@fontsource-variable/geist`) for body text; JetBrains Mono for nav, buttons and labels, cut from 8 files to the 3 the app uses (400, 700, 700 italic), all with `font-display: swap`.

**Check:** `npm run lint` and `npm run build` pass. Switch the OS between light and dark: the app follows it.

**Changed by hand:** —

## 3. App shell, theme switch and phone layout (Claude Code)

**Prompt:** App shell: navbar, drawer, cart badge, theme toggle, footer. Add a light/dark switch that starts from the system setting. Fix the phone layout: pages are tight, overlap and run off the screen.

**Changes**
- `ThemeSwitch`: a square Gruvbox switch with sun/moon icons. Starts from the browser's colour-scheme setting; a flip is saved in `localStorage` and applied before first paint by a small script in `index.html`. (Chrome and Firefox report their own Appearance / Website appearance setting, not macOS's, which is why they didn't follow the OS.)
- `NavBar`: logo, links and actions on wide screens; under 768 px a cart icon and a menu button open a right-side drawer with the links, the switch and login. The Cart link shows a badge with the item count.
- `Layout`: sticky navbar, flex column so the footer sits at the end instead of being absolutely positioned; one `--page-gutter` (16-48 px) replaces fixed `3em` padding.
- Footer: real links to the source, the classic version (tag `v1-classic`) and the GitHub compare view, with a "rebuilt with AI" note.
- Phone fixes: card grids use `minmax(min(220px, 100%), 1fr)` instead of fixed 15 × 20 em boxes; headings scale with the screen; the home split stacks Sell over Buy; dialogs fit the screen; forms have spacing; the notification bar sits under the navbar.

**Check:** `npm run lint` and `npm run build` pass. At 390 px: no sideways scroll, drawer opens, badge counts cart items, switch flips the theme and survives a reload.

**Changed by hand:** —

## 3b. Fixes after review (Claude Code)

**Prompt:** Chrome doesn't follow the system or browser theme. On phones make the menu and cart icons bigger, with the menu at the navbar edge. Give the update dialog an X at the top right, a styled title, and the site's font.

**Changes**
- Theme switch: flipping back to the mode the system uses clears the saved choice, so the app follows the system again. (A flip saved during testing had pinned Chrome to one mode.)
- Phone navbar: menu and cart icons are 32 px, as large as the logo; the menu button sits on the right edge (the hidden desktop column no longer reserves space).
- New `DialogHeader` (title, item name in mono accent, X button) used by the Update and Remove dialogs; dialogs set the site font explicitly, dim the page behind them, and close cleanly with Escape. Remove gets a confirm line and a red Remove button.
- Sharp edges everywhere: MUI's round ripples are off; focus shows as a square 2 px outline in the side's colour.

**Check:** lint and build pass; verified in Chrome at 390 px.

**Changed by hand:** —

## 4. Home hero and images (Claude Code)

**Prompt:** Home hero and image optimisation: split Sell/Buy hero that stacks on phones; images converted to WebP/AVIF under 200 KB each; hover and focus motion.

**Changes**
- Photos: the two 1.8-1.9 MB JPEGs are replaced by 640 px and 1200 px AVIF and WebP versions (38-198 KB each) in `src/assets/home/`, served through `<picture>` with `srcset`/`sizes` so a phone or a 1x screen loads a ~40-55 KB AVIF.
- Each half is one link (the old `<button>` inside a `<Link>` is gone), with the photo as a real `<img>`, a big italic mono label on the side colour, a one-line tagline and a call to action.
- Hover and keyboard focus share one effect: the photo regains colour and zooms slightly, the label lifts onto a bigger hard shadow, the call to action fills with the side colour. All motion is off under `prefers-reduced-motion`.
- A floating top bar with the logo and the theme switch; a gradient from the page background keeps the text readable on any photo in both modes.
- Phones: halves stack and keep their taglines. On touch screens (`hover: none`) the first tap on a half shows the hover look and the second tap opens it; tapping the other half moves the highlight. Desktop clicks and keyboard Enter open straight away. `:hover` styles only apply where a pointer can hover, so they don't stick after a tap.
- No blue tap flash on phones (`-webkit-tap-highlight-color: transparent` on `html`). Nav links, the logo and the hero halves can't be dragged or have their text selected (`draggable={false}` for Firefox, `-webkit-user-drag: none` and `user-select: none`); the hero photo ignores the pointer, so a long press acts on the link.

**Check:** lint and build pass; checked at 1280 px (light, dark, hover, Tab focus, one-click open) and with touch emulation at 360 and 390 px (tap, second tap, switching halves).

**Changed by hand:** —

## 5. Product card, seed pictures, image picker (Claude Code)

**Prompt:** Product card: picture, name, price in mono, stock chip with a low-stock warning, add-to-cart feedback, loading skeleton. Product pictures: seed images in `src/assets/products/`; Add Item gets an image picker (FileReader → data URL kept in state).

**Changes**
- `Item.image` is now a URL string instead of a `File` (a `File` can't be stored in Redux or saved later). The five placeholder items ("1 name" … "5 name") became real products with descriptions, prices, mixed stock levels and pictures.
- Seed pictures: five Unsplash photos (no brand logos) cropped to 640 × 480 WebP, 2-10 KB each, sources in `src/assets/products/CREDITS.md`.
- New `ProductCard` used by Buy and Sell: 4:3 picture, stock chip on the picture ("12 in stock", orange "Only 3 left" at 3 or fewer, red "Sold out"), name, two-line description, mono price, buttons pinned to the bottom so cards in a row line up. Hard shadow lift on hover where a pointer can hover. Skeleton shimmer while the picture loads; a missing or broken picture shows the item's first letter instead. Motion off under reduced motion.
- Buy: "Add to cart" turns into "✓ Added", which fades out into a stepper (`CartStepper`: − | quantity | + and a clear button). The quantity can be typed (Enter or leaving the field applies it, capped at the stock), + stops at the stock, and reaching 0 by −, typing 0 or the clear button brings back "Add to cart". Keyboard focus moves to + after "Added" and back to "Add to cart" at 0; adds and changes are announced to screen readers; the stepper is the button's height so the card doesn't jump. New `setCartItemNum` reducer sets an exact quantity. Empty state when nothing is in stock. (Stepper design from the user's review.)
- Sell: Update and Remove are outlined buttons with icons (Remove in red). Empty state links to Add Item.
- New `ImageField` on Add Item: choose a picture with the button, by clicking the empty frame, or by dropping a file on desktop; preview with Change and Remove; rejects non-pictures and files over 15 MB. The file is read with FileReader and scaled on a canvas to at most 960 px (WebP, JPEG where WebP can't be written), so a several-MB phone photo becomes ~25-150 KB in state.
- Prices keep their cents (`parseInt` turned 149.50 into 149) and display as `$89` / `$149.50`.
- `.visually-hidden` moved to the global styles (used by the home page and the Buy announcements).

**Check:** lint and build pass. Chrome at 1280 px light and dark, 390 and 360 px: all pictures load, no sideways scroll. Cart controls: Added → stepper after 1.2 s, + + − gives 2, typing 99 caps at 40, typing 5 sets 5, typing 0 / − at 1 / clear return to Add to cart, + disabled at the stock, keyboard focus follows, card height unchanged, at 1280 and 360 px. Add Item with a 3000 px, 700 KB photo: preview is a 25 KB WebP data URL, the new item shows on Sell with its picture and `$149.50`. Pictures held back on the network show the skeleton; failed pictures show the letters.

**Changed by hand:** —

## 6. Cart and both Track pages (Claude Code)

**Prompt:** Cart: line items with a quantity stepper, subtotal, order button, a friendly empty state. Track pages: Track Shipment lists `orderedItems` with a simulated status line (Ordered → In delivery → Delivered). Track Sold shows sold quantity per item.

**Changes**
- Orders: each order line now keeps `orderedAt` and a snapshot of the item's name, price and picture, so later edits or removals by the seller don't change past orders. Lines placed together share one `orderId`. `addItemToOrdered` became `placeOrder`, which adds the lines and takes them out of the cart in one step; the unused `isInDelivery` / `isDelivered` flags are gone (the status is worked out from the time).
- Cart: line items with picture, name, unit price, the `CartStepper` and a line total; a sticky summary (items, free delivery, subtotal, Place order, "no payment is taken" note). If the stock dropped below what's in the cart, the line says how many will be ordered and the subtotal counts only those. One Place order button orders everything; the cart then shows "Order #XXXXXX placed" with Track shipment / Keep shopping. Empty cart: a friendly message and a Browse the shop button. Desktop: lines and summary side by side; tablets and phones: summary below, and on phones the stepper and total sit under the name.
- Track Shipment: orders newest first, each with its short id, time, item count and total, a live status line ("Packing · ships in 12 s", "On its way · arrives in 28 s", "Delivered at 10:44"), a three-step bar (square markers, fills over time, green when delivered) and its items. Delivery is simulated (ships after 15 s, arrives after 45 s) and the page says so. The clock only ticks while an order is on its way; screen readers hear the step changes, not every second.
- Track Sold: total units, orders and revenue, then one row per item with units sold, revenue (at the price each order paid) and the stock left, sold items first; items the seller removed but sold still show, marked "No longer listed".
- Shared: `EmptyState`, `ProductThumb`, `useNow`, `utils/orders.ts`, and `LOW_STOCK` in `constant/stockConstant.ts`.
- The quantity field in `CartStepper` no longer draws the focus outline inside the box (user's review).

**Check:** lint and build pass. The plan's path at 360 px with no sideways scroll: Buy → add headphones, 3 mugs, 3 lamps → seller drops the lamp stock to 1 → Cart shows the warning and a $176 subtotal for 5 items → Place order → Track Shipment goes Ordered → In delivery (17 s) → Delivered (47 s) → Track Sold shows 5 units, 1 order, $176, the lamp sold out → Buy no longer lists the lamp. Same pages checked at 1280 px dark; empty states for Cart, Track Shipment and Track Sold.

**Changed by hand:** —

## 7. Sign up, login, guest-cart merge, persistence (Claude Code)

**Prompt:** Sign up and login: a real Formik/Yup sign-up that adds a user to state; login picks a demo account; the guest cart moves into the user's cart on login. Persistence: save items and users to localStorage (RTK listener middleware, throttled), plus a "Reset demo data" button.

**Changes**
- Log in opens a dialog listing the accounts (Ahmed, Omar and any created here), each a button with its initial and address; no passwords, and the dialog says so. Esc, the X or a tap on the backdrop closes it. "New here? Create an account" links to sign up.
- On login, the guest's cart moves into the account: quantities of the same item add up but stop at the stock (and never drop below what the account already had). The guest's orders move too, so Track Shipment doesn't look empty after logging in mid-way. The dialog and the sign-up page say what comes along ("Your cart (3 items) comes with you."). Logging out goes back to the guest with an empty cart. The hard-coded "always Omar" login and the `TODO: transfer data from guest to user` are gone.
- Sign up is a real page under each side (`/buy/sign-up`, `/sell/sign-up`, so it keeps that side's nav and colour): name, delivery address, optional second line, ZIP code and phone, with Yup checks (name 2-24 characters and not taken, ignoring case; ZIP format; phone with at least 7 digits). It adds the account, logs straight into it and returns to the page Sign up was clicked from. Demo accounts are offered next to the form (under it on phones). If someone is already logged in, the page says so with Log out / back buttons. `zipCode` and `phoneNum` are strings now (a number drops leading zeros and "+"); the seed accounts got realistic addresses.
- Persistence: a listener middleware saves `items` and `users` to localStorage (`a-store-data`, versioned) at most twice a second, and flushes on `pagehide`. Seed pictures are saved by name and turned back into the current build's URL on load, so a new deploy doesn't break them. Broken, old or blocked storage falls back to the seed data; if the browser refuses to save (storage full), a one-time warning says so.
- "Reset demo data" in the footer asks first, then a shared `resetDemoData` action puts both slices back to the starter data and clears the saved copy.
- Nav buttons read "Log in" / "Log out". `DialogHeader` takes a `titleId` for the dialog's label.

**Check:** lint and build pass. Chrome at 360 px: guest adds a mug → Log in as Omar (cart moves) → Omar adds a watch → Log out (empty cart) → guest adds 2 watches → Log in as Omar gives mug 1, watch 2 (capped at the stock of 2) → refresh keeps Omar and the cart. Sign up: empty submit shows four errors, " omar " and phone "123" show "taken" and "At least 7 digits", then Sara signs up, lands back on the cart with the guest's 3 lines. Sell: an added item survives a refresh. Reset brings back the five items and the guest, clears storage, and a refresh stays reset. Login dialog closes on Esc and the backdrop. 1280 px dark checked; no sideways scroll; no console errors.

**Changed by hand:** —

## 8. Sell-side dialogs and Snackbar toasts (Claude Code)

**Prompt:** Sell side: item table or grid with edit and remove in MUI dialogs; MUI Snackbar toasts with auto-hide replace the yellow bar. (Also from earlier reviews: the Price label only moved up on focus, and the Update dialog had no picture picker.)

**Changes**
- New `AppDialog` on MUI `Dialog` (focus trap, Esc, backdrop click, scrolls inside when taller than the screen, no animation under reduced motion) with the sharp Gruvbox look. It renders outside the page, so it adds the side's class itself and keeps the sell/buy colour. Update, Remove, Log in and Reset demo data all use it; the native `<dialog>` code and its global style are gone.
- Update dialog: the same fields as Add Item through a shared `ItemFields`, including the picture picker (change or remove the picture). "Save changes" stays disabled until something changes. The stock can go down to 0 to mark an item sold out; a new item still needs at least 1.
- Shared item checks (`pages/Sell/itemSchema.ts`): clear messages ("Enter a price", "At most 2 decimals", "Enter a whole number"); a price like $0.50 is now allowed (the old rule rejected anything under $1 with a message about 0); an empty field shows "required", not "not a number".
- Price field: the label sits after the "$" while empty and moves up on focus or when it has a value, including a value filled in by the Update dialog. The padding workarounds are gone. Price and stock are text inputs with decimal/numeric keyboards, so the mouse wheel and the spinner can't change them.
- Toasts: `Toaster` (MUI `Snackbar`) replaces the yellow bar: inverted colours with a coloured bar for the kind, icon, close button, bottom centre (full width on phones). It hides after 4 s, or 8 s for warnings and errors; a click elsewhere doesn't dismiss it; a repeated message restarts the timer. Toasts no longer disappear on page change, so "Welcome, Sara!" survives the redirect after sign up. Messages: item added / saved / removed, logged in / out, account created, demo data reset, storage full.
- Sell home: a header with the item and unit counts and an "Add item" button; an empty state; the buttons name their item for screen readers ("Update Desk lamp"). One state for the open dialog replaces the mixed `removedItemName` / `updatedItem` state, and the item stays set while its dialog closes.
- Fix: removing an item now also takes it out of every cart. Before, it stayed in the cart data and still counted in the cart badge.
- Add Item: "Add item" / outlined "Clear" buttons.

**Check:** lint and build pass. Chrome at 360 px: Update Desk lamp opens with the sell colour, the price label up and Save disabled; "12.345" and "-1" show "At most 2 decimals" and "Can't be below 0"; $49.50 with stock 0 saves, the card shows $49.50 and Sold out, and the toast is gone after 5 s. Removing the mug, which was in the guest's cart, hides the cart badge. Add Item: the empty price label sits inside the box, moves up on a click and stays up with a value; an empty submit shows four messages; Kettle is added and the form clears. Esc closes the dialog; the login and reset toasts show. 1280 px dark checked; no console errors.

**Changed by hand:** —

## 9. Motion, 404, error boundary, accessibility (Claude Code)

**Prompt:** Motion: page transitions and list add/remove with Motion (the motion package, formerly framer-motion); everything off under prefers-reduced-motion. Errors: styled 404 page and a top-level error boundary (react-error-boundary is already installed but unused). Accessibility: no button inside a link, visible focus rings, WCAG AA contrast in both themes, labelled inputs, keyboard-usable cards.

**Changes**
- Motion (`motion@12.43.0`, a new dependency): `MotionProvider` uses `LazyMotion` with the animation features in their own chunk (29 kB gzip, loaded after the first paint) and the small `m` components. Pages fade and rise in on route change (entrance only, so navigation is never held up). Cards on Buy and Sell and the lines in the Cart pop in and out, and the rest slide into place (`AnimatePresence` with `popLayout`, `layout="position"`). Shared presets live in `styles/motion.ts`.
- Reduced motion: every animation takes 0 s (things still appear and disappear, nothing moves or fades). It follows the system setting live through MUI's `useMediaQuery`; motion's own `useReducedMotion` reads the setting only once.
- 404: a styled page (big "404" block, the address that wasn't found, buttons to the side's home and the home page) shown inside the side's layout, so the nav is there. Unknown addresses under `/buy` and `/sell` keep their side; any other address uses the Buy layout.
- Error boundaries (react-error-boundary): one around each page inside the layout (the nav stays; going to another page clears it) and one around the whole app (full screen). `ErrorFallback` offers "Try again" and "Reset demo data", which clears saved data from an older version, the likeliest cause of a crash. Development builds also show the error message.
- Contrast (axe-core): muted text failed AA on cards in both themes (3.5 light, 4.2 dark), and so did purple/blue/red text on cards and the navbar in dark mode (4.2/4.3/3.4). Muted text now uses Gruvbox's fg3 grey; dark purple and blue are 10% lighter, dark red is mixed 40% toward the text colour (softer, more coral), and light green and orange are a little darker. All in `theme.ts`, marked as accessible variants.
- Focus: MUI buttons removed the outline on focus, so keyboard users saw no ring on any MUI button; the theme now gives them the same square ring. A "Skip to content" link appears on the first Tab. After a click on a link, the page scrolls to the top and focus moves to the new page's heading, so the keyboard and screen readers start there (the first load keeps the browser's own focus, also under StrictMode).
- Structure: each side has a visually hidden `h1` in the header ("A-Store shop" / "A-Store seller tools"), so page titles stay `h2` and the heading levels don't skip. Every page sets the browser tab title ("Cart · A-Store") with `useDocumentTitle`.
- Already fine and checked: no button inside a link (the home hero was fixed in task 4; other links use `component={Link}`), every input has a label (axe `label` rule), and card buttons and steppers are reachable and usable from the keyboard.

**Check:** lint and build pass. axe-core 4.10 (WCAG 2.1 A/AA + best practice) reports nothing on Home, Buy, Cart, Track Shipment, Sign up with errors, Sell, the Update dialog, Add Item, Track Sold, the 404 page and the Login dialog, in light and dark (before: 175 contrast problems, a missing h1, and a 404 nested inside a second layout, caused by a route edit in this task and fixed). Chrome: the first Tab shows the skip link, Enter moves to the content, the next Tab rings "Add to cart"; going to Cart focuses its heading at the top with the title "Cart · A-Store"; mid-transition opacity ~0.5 then 1; a removed card leaves while the next one slides over. With reduced motion: no fade (opacity 1 right away) and a removed card leaves at once. Broken saved orders crash only Track Shipment (the nav stays) and Reset brings it back; a broken saved cart crashes the nav, shows the full-screen fallback, and Reset brings the app back.

**Changed by hand:** —

## 9b. Review changes: dark-mode colours, stock arrows (Claude Code)

**Prompt (user's review):** Change back the colours to be higher in contrast; I want the red instead of the soft coral. On the item edit page, add an up arrow and a down arrow, good for the stock (maybe not the price).

**Changes**
- Dark mode is back to the original Gruvbox accents (bright red, purple, blue and grey). The contrast comes from a darker surface instead: cards, the navbar, the footer and dialogs use Gruvbox `bg0_s` (#32302f) instead of `bg1` (#3c3836). Purple (4.8), blue (4.9) and grey (4.7) now pass AA on them. Text on filled red buttons uses Gruvbox's darkest background (4.8). Light mode keeps the task 9 values.
- Known gap, by choice: the bright red stays below AA as small text in dark mode: the outlined Remove buttons on cards (3.8:1) and form error messages on the page (4.3:1). Everything else passes axe in both themes.
- New `StockField` for Stock on Add Item and in the Update dialog: ▲ / ▼ buttons stacked at the right of the field, full height, square. They stop at the minimum (1 for a new item, 0 when updating) and at 9,999, and an empty field counts as 0. The arrow keys do the same while typing, so the buttons stay out of the Tab order. The input is a `spinbutton` with its current value and limits for screen readers. The price keeps its plain field.

**Check:** lint and build pass. Update Desk lamp (3): ▲ gives 4 and enables Save; ▼ five times stops at 0 with ▼ disabled; ArrowUp twice gives 2 and ArrowDown gives 1; saving shows "Only 1 left". Add Item: ▼ is disabled while empty, ▲ gives 1, and ▼ is disabled at 1. Checked in light and dark at 390 px. axe: light clean; dark only the red text above.

**Changed by hand:** —

## 10. Lighthouse pass and version chip (Claude Code)

**Prompt:** Lighthouse pass (mobile 90+ in Performance, Accessibility, Best Practices and SEO; lint and build with no warnings) and the version chip: a small fixed chip, "AI-enhanced · see the classic version", linking to the classic address and to the GitHub compare view master...AI-enhanced.

**Changes**
- Code splitting: only the home page is in the first download; every other page is `React.lazy`. React, the router, Redux and Emotion share a `vendor` file that stays cached across deploys; MUI is split by page. The first load went from 225 kB to 119 kB gzip, and the "chunk larger than 500 kB" build warning is gone.
- lodash: `import _ from "lodash"` shipped the whole library (70 kB raw) for seven functions; each is imported on its own now (`lodash/findIndex`, …).
- The page a visit starts on: its code (layout plus page) is fetched in one go, not one level at a time. In the built `index.html`, a small script starts those downloads together with the main code (`modulepreload`), plus the home photos on `/` and the first product picture on `/buy` and `/sell` (vite plugin `preload-start-page`, file names read from the build).
- After the first paint: both sides' home pages are prefetched once the page has loaded and the browser is idle, and so is the animation code. Until it arrives, new items and pages simply appear; nothing can stay hidden. Tested with the file blocked: removing a card and changing pages still work. Animations moved from around the whole app into the Buy/Sell layout, so the home page doesn't download them. The page a visit starts on no longer fades in (its fade had to wait for the animation code).
- Fonts: the three JetBrains Mono files are cut down to Latin (with · → × … − and the ligatures), 92-96 kB to 35-37 kB each.
- Images: a 900 px size of both home photos (AVIF 52-76 kB, WebP 95-150 kB) between 640 and 1200, which fits a phone screen at 2x; the hero photo and the first four product pictures load with high priority instead of lazily.
- The app's CSS (under 1 kB) is put into `index.html` instead of a render-blocking `<link>`.
- SEO: a meta description, `theme-color` for light and dark, and `public/robots.txt`.
- Version chip (`VersionChip`): fixed bottom-left, inverted colours, "AI-enhanced · See the classic version · Changes" ("Classic version" on phones), opening in a new tab, with an × that hides it for good (saved in the browser). The classic link reads `VITE_CLASSIC_URL` (set it on Vercel once the classic site is live) and falls back to the `v1-classic` code on GitHub.
- `tsconfig.node.json` gets `target: ES2020`, so `vite.config.ts` type-checks on its own.

**Check:** lint and build pass with no warnings. Lighthouse 12.8 mobile on the production build, seven pages (Home, Buy, Sell, Cart, Track Shipment, Add Item, Sign up), over HTTP/2 with brotli like a CDN: Performance 94-98, Accessibility 100 (95 on Sell: the dark-mode red Remove buttons, kept by choice in 9b; Lighthouse ran in dark mode), Best Practices 100, SEO 100. Before this task Home was 73 / 100 / 100 / 83 and Buy 89 / 100 / 100 / 83. On `vite preview` (HTTP/1.1, gzip) Performance is 87-93, because the page's small files queue on 6 connections. Production build in Chrome at 360 px: Home → Buy → add a mug → Cart; a direct load of `/sell` preloads its files and the first picture; removing cards works with and without the animation code; the chip fits on one line, hides, and stays hidden after a refresh; no console errors.

**Changed by hand:** —

## 11. Marketplace data layer (Claude Code)

**Prompt:** Phase A, task 1 of the marketplace overhaul: replace `userSlice` (a `users` array with the Guest at index 0 and `isLoggedIn` flags) with five slices (accounts, session, stores, items, orders), memoised selectors, a seed builder and saved data version 2, while every page looks and behaves as today. Add a test runner and write the data layer test first.

**Changes**
- Tests: Vitest 2 with jsdom and Testing Library (`npm test`, `npm run test:watch`). On Node 25 and later, the config turns off Node's own `localStorage`, which would hide jsdom's. `renderWithStore` renders a component with its own store, the theme and a router, for the component tests in later phases.
- Types (`features/types.ts`): buyer and seller accounts (address book, payment methods that keep only brand, last 4, expiry, holder and nickname), stores, items (status, SKU, category, variants, "was" price), and orders split into one shipment per store, each with a status history and a delivery fee. Slices import their types from here, which ends the `itemSlice` ↔ `userSlice` import loop. Categories live in `constant/categories.ts`.
- Slices: `accounts`, `session` (signed-in buyer and seller, the guest's cart, the last page in each mode), `stores`, `items` and `orders`. `logInAs` checks that the account has that role, then merges the guest cart into the buyer's, capped at the stock as before. Only the cart comes along: guest orders stay with the guest. The cart thunks (`addItemToCart`, `setCartQuantity`, `removeFromCart`) work on whichever cart is active. `placeOrder` builds the order, takes the stock (never below 0) and removes the ordered lines. As today, a line asking for more than the stock orders what's left, and sold-out lines stay in the cart. Orders are numbered from `A-10001`. Removing an item also takes it out of the guest cart, every buyer's cart and every wishlist.
- Selectors (`features/selectors.ts`, memoised with `createSelector`): the active buyer, seller and store, the cart and its count, items and stores by id, shop items, a store's items, orders newest first, a store's shipments, and stock by line key. The typed hooks `useAppSelector` and `useAppDispatch` replace the `useSelector(…) as X[]` casts.
- Seed (`seed/`): `catalogue.ts` holds plain data and `buildSeed(now)` builds every time counted back from now. Four stores have their own sellers: Tick & Tock (Mona), Carry Co. (Karim), Pocket Signal (Youssef) and Hearth Lane (Laila). Today's five products are spread across them in the same order. Ahmed and Omar are buyers with one home address and cash on delivery. Gruvbox aqua and blue aren't tokens, so Carry Co. uses green and Pocket Signal uses the buy blue.
- Saved data version 2: the five slices are saved, with seed pictures stored by name as before. The save is valid only if the signed-in buyer and seller exist with those roles and every store belongs to a seller. Anything else (a version 1 save, broken JSON) is dropped, and the app shows "The demo was updated, so your saved changes were reset." once, then forgets the old save. Reset demo data rebuilds every slice from the seed.
- Pages read the selectors and look the same. The cart badge, Buy, Cart, Track Shipment, Sell, Track Sold, Add Item, the Update and Remove dialogs, Log in and Sign up are all on the new data. Orders show their number ("Order A-10001 placed"). Track Shipment keeps today's timer from the time the order was placed. New items go to Hearth Lane until seller mode arrives. Sign-up makes a buyer whose first address is the form's, and "Guest" stays a reserved name. The login carry text no longer mentions orders, and the Reset dialog says "the starter stores, products and accounts".

**Check:** `npm run lint`, `npm run build` and `npm test` pass with no warnings (55 tests: cart helpers, order building, shipment status, seed shape, slices and thunks, selectors, saved data, `renderWithStore`). A throwaway render test on the new data also passed: Buy listed 5 items, Add filled the guest cart, Log in as Ahmed carried "Your cart (1 item)" and moved it, Place order showed "Order A-10001 placed" with Ahmed's Cairo address, Track Shipment showed the order, Track Sold counted 2 units in 1 order, and Sell counted 5 items. Left to check in a browser at 360 and 1280 px: the timer going Ordered → Delivered, adding an item on Sell and seeing it on Buy, Reset, and the one-time "demo was updated" toast over a version 1 save.

**Changed by hand:** —

## 12. Seed catalogue: four stores, 30 products, past orders (Claude Code)

**Prompt:** Phase A, task 2 of the marketplace overhaul: grow the seed to 30 products across the four stores with a picture each, add Nour as a third buyer, give every buyer two addresses and saved cards, and add 13 past orders in every status, with no change to the pages.

**Changes**
- Products: 25 new items appended after today's five (Tick & Tock 8, Carry Co. 8, Pocket Signal 8, Hearth Lane 6), each with a one-sentence description, a price and a stock, and a `createdAt` spread over the last 60 days so Newest sorts in a mixed order. Four are sold out and several sit at or under the low-stock line. Ids are `item-<store letters>-<kebab name>` and SKUs count per store (`T-001`, `C-001`, `P-001`, `H-001`).
- Pictures: 25 Unsplash photos, each checked at full size to show no brand name or logo (photos with a readable mark were swapped out), cropped to 640 × 480 and saved as WebP of 2-10 KB (re-encoded to fit), in `src/assets/products/` with a row each in `CREDITS.md`. `SEED_IMAGES` has them by kebab name.
- Buyers: Nour (`acc-nour`) joins Ahmed and Omar. Each buyer has two addresses (Home default, plus Work or Parents) with ids like `addr-omar-parents`, and cards with ids like `pm-nour-4444`, next to cash on delivery. Card expiries are month offsets from now (25, 9, 28 and 6 months), so the seed never ages into expired cards. Only brand, last 4, expiry, holder and nickname are stored.
- Orders (`seed/seedOrders.ts`): 13 orders, A-10001 to A-10013, from 25 days to 2 hours back, with 18 shipments in placed, packed, shipped and delivered states, one shipment per store. Each shipment's history steps 6 hours apart from the order time. Shipped and delivered shipments carry a carrier ("Nile Express" or "Delta Post") and a fixed tracking number; shipped ones have no delivery time, so they wait. Every store has a placed or packed shipment waiting. Seed orders don't lower stock.
- Tests: new seed tests for the catalogue, pictures, buyers, dates as offsets from now, waiting work per store, and consistent orders. The slice and selector tests now start from the seed without its past orders (they count their own), and expect six Hearth Lane items and three buyers.
- Review fixes: saved pictures are translated only in `image`/`banner` fields, a test pins the seed ids later phases use, and a shipment-status comment is corrected.

**Check:** `npm run lint`, `npm run build` and `npm test` pass (the seed tests failed first: 5 items, 2 buyers, no orders). Left to check in a browser: Buy shows 26 in-stock items with pictures and hides the 4 sold-out ones; Nour sees 4 orders in Track; Track Sold shows units from the seed orders; Reset brings it all back; `fetchpriority=high` on the first 4 pictures.

**Changed by hand:** —

## 13. Route tree: store at /, seller centre at /seller (Codex)

**Prompt:** Phase B, task 1: move the buyer shop to `/` and the seller centre to `/seller`, centralise the routes, redirect old links, add layouts and future-page placeholders, and update route preloading. Follow the brief's RED/GREEN steps; leave mode switching, per-mode login, Pick your store and seller sign-up to Task 2.

**Changes**
- `constant/routes.ts` owns route builders, dynamic child patterns, the eight legacy redirects and the seller-path boundary check. `useSide` derives buy/sell, role, home and sign-up paths from the URL; seed home paths and the test render helper reuse these constants.
- Buyer and seller layouts keep the existing Gruvbox themes and sharp edges. Buyer navigation has Home, Cart with the selected count, and Orders; seller navigation has Home, Products, Add product and Orders. The seller outlet has a pass-through `RequireSeller` stub, with sign-up outside the guard.
- Every page is lazy-loaded. The buyer grid is the home page, Sold items is the seller dashboard placeholder, and `ComingSoon` supplies future buyer and seller pages. Seller sign-up remains a Task 2 placeholder. Both modes keep their own 404 and return link. Legacy links redirect with replacement history, preserve queries and accept trailing slashes.
- Removed the split home page, old layout entry points and old route constants. Repointed navigation and in-page links; saving an item now opens the seller product grid. SignUp, AppDialog and TrackSold keep their existing behaviour through the updated hook and route tree.
- Rewrote start-page and build preload mappings for the eight new entry routes, including root-path normalisation. Idle loading fetches both layouts, the buyer grid and seller dashboard. Removed hero-photo preloads; headphones preload at high priority on the buyer home only. The seller product grid keeps its code modulepreload, but no picture preload because products depend on the selected store and signed-out visits show Pick your store. A comment marks the Phase D image update.
- Added route, mode, redirect, layout, placeholder, cart badge and save-navigation tests. The required tests failed before implementation, then passed.

**Check:** `npm test` passes (103 tests, 11 files), `npm run lint` passes with max-warnings 0, and `npm run build` passes without build warnings. The route suite emits an Emotion duplicate-instance warning under Vitest; it is not suppressed. Executed the built preload script without a server: all eight routes and their trailing-slash forms preload existing layout/page assets; only the buyer home preloads headphones with `fetchpriority=high`; no hero preloads remain. `git diff --check` passes and searches find no old route imports. Browser checks not run: `/`, `/seller/products`, every old address, `/c/watches` and `/seller/zzz` at 360 px and 1280 px; fresh-load DevTools verification of headphones priority and page `modulepreload`. No long-lived server was started.

**Changed by hand:** —

## 14. Mode switch, logins per mode, Pick your store, store sign-up (Codex)

**Prompt:** Implement Phase B Task 2 from its brief: the mode switch, independent buyer and seller logins, Pick your store, seller sign-up and store-scoped seller pages. Keep routes centralised, preserve the Gruvbox themes and sharp edges, follow RED/GREEN, and verify tests, lint and build.

**Changes**
- Both layouts remember their URL including its query. The outlined mode switch sits before the account block in the wide header and in the drawer, uses the destination mode's accent, and returns to that mode's last page. Compact text is supported with full accessible labels. The header logo opens the current mode's home.
- `useAuth` derives its role from the URL, logs in by account id, lists that role's accounts, names the active seller's store, and logs out only that role. Updated every caller. Seller choices show the store's letter, colour and name, with the owner's name underneath. Buyer login keeps its cart carry text; seller login has its own title and create-store link.
- The real `RequireSeller` shows Pick your store for signed-out seller routes, including unknown URLs, and keeps seller sign-up public with or without a trailing slash. Store buttons show taglines and product counts; choosing one preserves the deep link and its query.
- Seller sign-up uses Formik and Yup, seller-name uniqueness ignoring case, slug-based store-name uniqueness, the shared categories, and the required defaults. It creates the seller and store, signs in, opens the seller home and toasts the required message. Logo/avatar colour is the first accent colour (yellow, green, blue, orange, red, purple) not used by another store, falling back to yellow. Existing sellers see their running store with Log out and Back. Added `slugify`, `addStore` and `updateStore`.
- Seller products, Update/Remove and sold totals are scoped to the active store. Add Item gets the store id and default category through `useSell`. Foreign-item mutations and stale selections are rejected. The real seller sign-up lazy loader and build preload mapping now agree.
- Tests cover the required RED cases, role isolation, store ownership, sign-up validation/defaults, real public sign-up and guarded seller 404s, remembered queries, and independent sessions/cart through a saved-data reload.
- Review fixes: mode detection ignores letter case, the seller products page no longer preloads a picture it may not show, the store-name collision test checks nothing is created, the 404 page's buttons and PickStore's login toast, labels and focus are fixed, and old-link redirects load without an extra chunk.

**Check:** `npm test` passes (129 tests, 19 files), `npm run lint` passes with max-warnings 0, and `npm run build` passes without warnings. The existing Emotion duplicate-instance warning remains visible in Vitest. Executed the built preload script without a server: seller sign-up and its trailing-slash form preload the real SellerSignUp and SellerLayout, and all 18 assets exist. `git diff --check` passes. Browser checks not run: the brief's complete 360 px and 1280 px guest-cart → seller picker → Hearth Lane products → Ahmed → seller logout flow, refresh after each step, new-tab seller-order deep link, and Paper Trail creation; visual layout, keyboard focus and actual browser preload timing remain for a human. No long-lived server was started.

**Changed by hand:** —

## 15. Store header, account menu and seller bar on wide screens (Codex + Claude Code)

**Prompt:** Phase C, task 1: on screens wider than 767 px, replace the one-row navbar with a two-row store header (logo, scoped search, mode switch, account menu, cart, then a category row with "Ship to"), a one-row seller bar, and a seller sidebar with an open-orders badge. Move the theme switch into a lazy account menu and add footer columns in buyer mode. Phones keep today's navbar until Task 2. Codex started the task and hit its usage limit. Claude Code checked the unfinished work against the brief, fixed it and finished it.

**Changes**
- `styles/breakpoints.ts` (`BREAKPOINT`, `media`, `PHONE_QUERY`) and `styles/navHeight.ts` (`NAV_ROW`, `navHeight`) give the sizes in one place. `--nav-height` is 96 px for buyers and 56 px for sellers on wide screens. Phones stay at 56 px until Task 2. `useIsPhone` wraps `useMediaQuery(PHONE_QUERY)`.
- New `components/header/` files:
  - `searchPaths`: store and seller search URLs.
  - `HeaderSearch`: a native form with a "Search in" select. It doesn't use MUI Select, so `Popover` stays out of the first load.
  - `CategoryRow`: a "Categories" nav, plus "Ship to <city>" from the new `selectDefaultAddress`.
  - `AccountAvatar`: a square letter avatar.
  - `AccountMenu`: a button with `aria-haspopup`, `aria-expanded` and `aria-controls`, and truncated long names.
  - `AccountMenuList`: a lazy MUI `Menu` prefetched when the browser is idle. Its paper has the mode class. Focus returns to the button by hand after Escape, Tab or a backdrop click.
  - `ThemeMenuItem`: a "Dark mode" `menuitemcheckbox`.
  - `BuyerHeader`, `SellerHeader` and `SellerNav`: the sidebar's "Orders, N open" badge comes from the new `selectToShipCount`, which counts placed and packed shipments.
  - `useHeaderLogin`: the shared lazy `LoginDialog`.
- `ModeSwitch` becomes a contained 36 px button in the other mode's accent. The link-bar style moved from `NavBar` to `headerStyles`.
- The phone `NavBar` keeps its look and is still a static import of the layouts. Its login dialog is now the same lazy chunk, so the dialog stays out of the first load.
- `Layout`:
  - It takes an optional `Sidebar`, rendered as a sticky `<aside>` beside `<main>`.
  - The h1 texts are "A-Store shop" and "A-Store seller centre".
  - On wide buyer screens the footer has three columns: Shop by category, Help and About. `EXTERNAL_LINK.AI_LOG` is added for the Help column.
- Test helpers: `setViewportWidth` stubs `matchMedia`, and `setup.ts` resets the stub after each test. `LocationProbe` moved out of the redirects test. The redirects test now finds the new header, account menu and sidebar.
- Fixes Claude Code made to Codex's version:
  - Codex lazy-loaded the phone `NavBar`, which left phones without a header until a chunk that isn't preloaded arrived. It is a static import again, with only its dialog lazy.
  - The search scope kept resetting on every navigation. A picked category now stays until the route leaves a category page, and `/search?category=` sets the scope as well.
  - `main` fills the column again.
  - The search field no longer shows a double focus ring.
  - Two test assertions are now exact.

**Check:** `npm test` passes (173 tests, 26 files). The only stderr is the known Emotion "already loaded" warning. `npm run lint` passes with max-warnings 0, and `npm run build` passes without warnings. The new search-scope test failed before the fix. Codex's tests were already written when Claude Code took over, so there is no RED run for them. First-load cost was measured against 4c391cc, built in a temporary worktree, using node gzip:
- The `BuyerLayout` chunk with its static imports, minus the entry and vendor chunks, went from 46.22 to 49.14 kB (+2.92 kB).
- `/`'s modulepreload list went from 54.99 to 57.92 kB (+2.93 kB).
- There is no MuiPopover, MuiModal or MuiDrawer in the files `/` preloads.
- `AccountMenuList`, `LoginDialog` and `Menu` are separate lazy chunks.

Browser checks not run, all six from the brief, at 768 px and 1280 px in light and dark:
1. `/` shows two rows, the search scope works, and "Ship to" is hidden for a guest.
2. Logging in as Ahmed shows "Hello, Ahmed" and "Ship to Cairo".
3. The cart summary sticks under the 96 px header, and `offsetHeight` equals `--nav-height`.
4. At 768 px the category row scrolls inside itself with no sideways page scroll, and the avatar shows while the name and "Ship to" are hidden.
5. `/seller` as Mona shows the top bar, the sticky sidebar with "Orders 2" and Switch to shopping.
6. The account menu works with the keyboard only.

The avatar colour and the Gruvbox look in both themes are also unchecked. No long-lived server was started.

**Changed by hand:** —

## 16. Phone header and side menu (Codex)

**Prompt:** Phase C, task 2 and final review: replace the old phone navbar with buyer and seller phone headers and a left menu. Keep the wide headers, centralised routes, Gruvbox colours and sharp edges. Write the regression tests before fixing the reported issues, then check tests, lint, build and first-load size.

**Changes**
- Buyer phones have menu, logo, Sell, account and cart buttons, then a full-width search row. Seller phones have menu, logo, Shop and account buttons, with no search or outside sidebar. Header icons are 28 px and touch targets are at least 44 px.
- The left menu loads when first opened, or when the browser is idle on a phone. It shows the greeting or login buttons, mode switch, categories or seller navigation, then account links, Log out, Dark mode and Reset demo data. Its colours follow the current mode, and sign-up links remember the current page.
- Both headers share the menu and dialog state. Links and history changes close the menu and leave focus to the destination page. Escape, Close and the backdrop return focus to Open menu. The menu button identifies the actual drawer dialog through aria-controls.
- Both layouts now use the new headers, and the old NavBar and its navigation arrays are removed. The buyer header is 112 px tall on phones and 96 px on wide screens; the seller header is 56 px. The footer reset dialog also loads separately.
- The mode switch uses the shared bold font. Account buttons and the drawer share avatar colours and letters, and hidden account names use the global visually-hidden class. Layout indentation and the viewport-test comment are corrected.
- Tests cover phone order, menu contents and navigation, dialog focus, Back and Forward between search queries, extra header actions, search text, the guest label at 900 px and clicking the theme label. Account-menu tests also check that aria-expanded becomes false and links leave focus on the new page. Layout queries now require accessible controls.
- Review fixes: focus returns to the account or menu button after the log-in, reset and log-out actions, the header bars take extra items, the drawer closes on any history step, the search box shows the current query, the category row no longer shows a scrollbar at 768 px, guests keep the "Log in" text on mid-size screens, and the "Dark mode" text toggles the switch.

**Check:** The original phone-header tests failed before implementation. The final review tests also reproduced the reported failures before the fixes. `npm test` passes (203 tests in 29 files), `npm run lint` passes with max-warnings 0, and `npm run build` passes. Vitest emits only the existing Emotion duplicate-instance warning. `git diff --check` passes.

Before the final review fixes, the production build was compared with the wide-header version using Node gzip. BuyerLayout and its imports, excluding entry and vendor files, fell from 49.14 to 38.09 KiB. The files preloaded for `/`, with the same exclusions, fell from 57.92 to 46.86 KiB. MenuDrawer, AccountMenuList and LoginDialog were separate files loaded when needed, all preload targets existed, and no initial file contained MuiDrawer, MuiModal, MuiMenu or MuiPopover. These size measurements have not been repeated for the final review fixes.

Browser checks remain for the 360, 390, 768 and 1280 px layouts in both themes: horizontal overflow, header heights, sticky cart summary, long names, menu animation, scrolling, touch targets and loading behaviour when resizing across 767 px. Automated focus and history tests pass, but real-browser keyboard and transition behaviour has not been checked. The final review results are recorded in `.superpowers/sdd/2026-11-13-phase-c-navbar/final-fix-report.md`.

**Changed by hand:** —

## 17. Store home and category pages: sort, filters, chips, query-string state (Claude Code)

**Prompt:** Phase D, task 1: replace the old product grid at `/` with a store home, and the `/c/:category` placeholder with a real category page. Build one shared listing (sort, price, store and stock filters, chips) whose state lives in the query string, with a 240 px filter column on wide screens and a "Filter and sort" sheet on phones. Preload the store home's banner instead of the first product picture.

**Changes**
- `features/listing/listingQuery.ts`: `ListingQuery`, `SORT_OPTIONS` (Best-selling, Price low to high, Price high to low, Newest), `parseListingQuery` and `serializeListingQuery`. Params are written in the order `q`, `category`, `sort`, `min`, `max`, `store`, `instock`, and defaults are left out. Junk falls back to the default, min above max is swapped, and store slugs are deduplicated and sorted. Also `clearFilters` and `activeFilterCount`.
- `features/listing/applyListing.ts`: `matchesSearch`, `applyListing` (filters, then a sort that breaks ties by name, then id) and `facetCounts`. Each facet count applies every filter except its own. Store slugs are resolved through the stores, so an unknown slug is ignored.
- New selectors: `selectUnitsSoldByItem` (skips cancelled shipments, memoised on `selectAllOrders`), `selectCategoryCounts` and `selectNewArrivals`.
- `hooks/useListingQuery.ts` reads the query string and pushes a history entry per change, so Back undoes the last choice. It navigates with the canonical string, because `setSearchParams` would encode commas and write `+` for spaces.
- `components/listing/`:
  - `ProductListing`: title, "N results", sort, chips, and today's animated card grid.
  - `FilterPanel`: price fields that commit on blur or Enter, store checkboxes with counts, "In stock only", and an optional category radio group.
  - `FilterChips`, with an × per chip and "Clear all".
  - `SortSelect`.
  - `FilterSheet`: a full-screen dialog that edits a draft and offers "Show N results".
  - An empty result shows "No products match" with "Clear all filters".
- `CartControl` takes the add / "Added" / stepper logic out of the old `Buy/Home.tsx`, adds a disabled "Sold out", and gives each card its own live region. `BuyCard` wraps `ProductCard` with a link to the product page. `ProductCard` gains `href`: the name is the link. The picture links too, but is out of the tab order and hidden from screen readers, while the stock chip on it is still read. `StoreCard` links to the store page.
- `pages/Buy/Category.tsx`: an unknown category renders the 404. `pages/Buy/Home.tsx` is now the store home: a banner `<picture>` with the AVIF and WebP sets loaded at high priority, "Shop by category" tiles with each category's best-selling in-stock picture, "Our stores" and "New arrivals".
- `routes/startKey.ts` maps a path with an id to one key (`/c/watches` → `/c/*`). `START_CODE` and `ROUTE_SOURCES` gain `/c/*`. The build's preload script takes its patterns from `startKey.ts`, so they can't drift. On `/` it preloads the banner's AVIF srcset with `fetchpriority=high`. The first-product preload and its `FIRST_PRODUCT_IMAGE` regex are gone, since nothing else used them.
- `redirects.test.tsx`:
  - The category placeholder test now checks the real page and the 404.
  - The legacy-redirect checks accept several h2s.

**Check:** `npm test` passes (239 tests, 34 files), with the known Emotion "already loaded" warning as the only stderr. `npm run lint` passes with max-warnings 0, and `npm run build` passes. The new pure tests and component tests failed before the code existed. In the built `index.html`, `/c/*` has its own modulepreload list, `/` preloads the three `buy-*.avif` files as an `imagesrcset`, and nothing preloads the headphones picture. Measured with node gzip, `/`'s preload list is 47.66 KiB and holds no Dialog, Modal, Menu or Popover code.

Browser checks not run, all from the brief, at 360 px and 1280 px:
1. All four sections of the store home.
2. Watches → "Price low to high" → tick Tick & Tock → refresh keeps the choices, and Back undoes the last one.
3. The phone "Filter and sort" sheet.
4. A fresh `/` preloads the banner AVIF with `fetchpriority=high`.

No sideways scroll at 360 px and the Gruvbox look in both themes are also unchecked.

**Changed by hand:** —

## 18. Search, product page and store page (Claude Code)

**Prompt:** Phase D, task 2: replace the `/search`, `/p/:itemId` and `/store/:slug` placeholders with real pages. Search and the store page reuse the shared listing, and the product page shows the item, its seller, the cart button and more from the same store. Drafts, archived items and unknown ids or slugs are a 404. Also lazy-load the phone filter sheet, so wide screens don't download the dialog code.

**Changes**
- New selectors:
  - `selectShopItem` returns an item only when it's active.
  - `selectStoreBySlug`.
  - `selectStoreItems` returns a store's active items, memoised per store id.
- `pages/Buy/Search.tsx`: every active product in `ProductListing` with the category filter on. The title is `Results for "<q>"`, or "All products" with no search, and the document title is "Search". The header's `?q=` and `?category=` work as they are.
- `pages/Buy/Product.tsx`, two columns on wide screens and one on phones:
  1. The picture, loaded eagerly with `fetchpriority=high`.
  2. The name (h2).
  3. The price.
  4. The stock chip ("Sold out", "Only N left", "N in stock").
  5. The description.
  6. "Sold by" with a link to the store.
  7. `CartControl`.

  `More from <store>` shows the store's other active items as four best-selling `BuyCard`s. The inner view is keyed by item id, so moving between products resets the cart button and the picture.
- `pages/Buy/StorePage.tsx`: the store's banner picture, or a band in its logo colour with the letter. Below it come the name (h2), the tagline, `Since <Month Year>` and `ProductListing` titled "Products" without the store filter.
- `utils/stockInfo.ts` holds the stock labels that `ProductCard` and the product page share.
- `ProductListing` lazy-loads `FilterSheet` behind its own `Suspense` and renders it only on phones.
- Routes: the three pages replace their `ComingSoon`. `START_CODE` and `ROUTE_SOURCES` gain `/search`, `/p/*` and `/store/*`.
- `redirects.test.tsx`: the three placeholder rows are replaced with checks that the real pages render inside the buyer layout. Two more checks show that an unknown product or store renders a 404 there.

**Check:**
- The new selector tests and page tests failed before the code existed.
- `npm test` passes (256 tests, 37 files). The only stderr is the known Emotion "already loaded" warning.
- `npm run lint` passes with max-warnings 0, and `npm run build` passes.
- In the built `index.html`, measured with node gzip:
  - `/c/*` is 38 files and 82.61 KiB (84.14 KiB before), with no `FilterSheet` or Dialog code.
  - `/search` is 37 files and 81.84 KiB.
  - `/store/*` is 38 files and 83.25 KiB.
  - `/p/*` is 26 files and 47.55 KiB, with no Dialog, Modal, Menu or Popover code.

Browser checks not run, at 360 px and 1280 px: search "watch" → Diver watch → Sold by → store page → In stock only → Back twice, with the search results unchanged. No sideways scroll at 360 px, the product page's two columns, the store band and both themes are also unchecked.

**Changed by hand:** —

## 19. Account area and your addresses (Claude Code)

**Prompt:** Phase D, task 3: build the account area behind a buyer login, with an overview, "Your addresses" (add, edit, remove, make default, always exactly one default) and a profile page to rename the buyer. Sign-up asks for a city, and its rules move to a shared file the address form uses too. Also add the shared pieces later tasks reuse: `RequireBuyer`, `AddressForm`, `addressSchema`, `ConfirmDialog` and `formatWhen`.

**Changes**
- `accountsSlice` gains `addAddress` (ids `addr-<uuid>`, the first address is always the default), `updateAddress` (form fields only, never the id or the default; an empty line 2 is removed), `removeAddress` (a removed default passes to the first remaining address), `setDefaultAddress` and `renameBuyer` (trimmed). An unknown buyer, a seller or an unknown address leaves the state as it was, same reference.
- `utils/validation.ts`: sign-up's name, line, ZIP and phone rules, unchanged, plus `cityRule` and `addressSchema`. Every seed address passes it.
- `utils/formatWhen.ts`: `formatDateTime` ("Nov 13, 14:05", 24-hour) and `formatDay` ("Nov 13, 2026"), with the signatures Phase E expects.
- `components/ConfirmDialog.tsx`: a yes/no `AppDialog` with the Phase E signature. Confirming runs `onConfirm`, then closes.
- `components/RequireBuyer.tsx`: a guest sees an `EmptyState` ("Log in to see your account" by default) with "Log in", which lazy-loads `LoginDialog`, and "Create an account", which links to sign-up with `from`. The guest view also names the browser tab after its title. Logging in shows the page at the same address and moves focus to its heading. `EmptyState` gains `level` so a guard keeps the page's h2.
- `pages/Account/`:
  - `AccountLayout`: a 220 px side nav (Overview, Orders, Your addresses, Payment methods, Profile), which becomes a wrapping row above the page on phones.
  - `Overview`: "Hello, <name>" and four tiles: the order count and latest number, the default address, payment methods and profile.
  - `Addresses`: cards with the label, name, lines, city and ZIP, phone and a "Default" chip. Every card has Edit and Remove, and the others also have Make default. "Add an address" is an outlined button above the list, the same weight as Edit. Add and Edit open `AddressForm` in a dialog. Add offers "Make this my default address" once one address exists. Remove asks first ("Remove this address?", "Keep it"). The toasts are "Address saved" and "Address removed", and the empty state is "No saved addresses". The form's code (Formik, yup, fields) loads when the page is idle, not with it.
  - `AddressForm`: label, full name, two lines, city, ZIP and phone, trimmed before `onSubmit`.
  - `Profile`: the name under the sign-up rule, unique among the other buyers ("Guest" stays reserved), with "Member since <day>". Save dispatches `renameBuyer` and shows "Profile saved".
- `SignUp`: uses the shared rules and adds "City" after the address lines. `useAuth.signUp` saves it in the first address, and `isNameTaken` takes an optional account id to skip.
- Routes: `/account` is `RequireBuyer` around `AccountLayout`. Its index is Overview, and addresses and profile are the new pages. Orders, order details, payments and saved keep their current pages. `START_CODE` and `ROUTE_SOURCES` gain `/account` and `/account/addresses`, and `/account/orders` now also preloads the guard and the layout.
- `redirects.test.tsx`: the placeholder rows for the account routes are signed in as Ahmed, the three real pages are checked inside the account nav, and a guest sees the guard.

**Check:**
- The new reducer, page and form tests failed before the code existed.
- `npm test` passes (287 tests, 44 files). The only stderr is the known Emotion "already loaded" warning.
- `npm run lint` passes with max-warnings 0, and `npm run build` passes.
- In the built `index.html`, measured with node gzip:
  - `/account` is 23 files and 41.96 KiB.
  - `/account/addresses` is 27 files and 51.33 KiB. It was 93.95 KiB before the address form was lazy-loaded.
  - `/account/orders` is 26 files and 44.25 KiB.

Browser checks not run, at 360 px and 1280 px:
- As a guest, `/account` → Log in → Ahmed shows the overview.
- Edit an address, add one as default, remove the default, then refresh: the changes are kept.
- Signing up with a city makes the header show "Ship to <city>".
- No sideways scroll at 360 px; the side nav and the phone row; both themes.

**Changed by hand:** —

## 20. Payment methods: cards (brand, last 4, expiry only) and cash on delivery (Claude Code)

**Prompt:** Phase D, task 4: build the "Payment methods" page. Buyers can add a card, rename it, make it the default or remove it. Cash on delivery is always there and can't be removed. Only the brand, last 4 digits, expiry, holder and nickname are ever stored. The full number and the CVV stay in the form, are cleared on Save, and a test has to prove they never reach Redux or localStorage. A failed submit moves focus to the first field in error.

**Changes**
- `features/cardUtils.ts` (pure):
  - Brand labels, lengths and CVV lengths, plus the Visa and Mastercard test numbers.
  - `detectBrand`: Visa 4; Mastercard 51–55 and 2221–2720; Amex 34 and 37.
  - `luhnValid` and `parseExpiry` ("MM/YY", "MM / YY" or "MMYY").
  - `isExpired`: a card is good through the last day of its month, in local time.
  - `formatCardNumber` (groups of 4, Amex 4-6-5), `formatExpiry` and `paymentLabel`.
  - `toSavedCard`: copies field by field and never spreads the form's values.
- `accountsSlice` gains:
  - `addPaymentMethod`: ids are `pm-<uuid>`. The prepare and the reducer both copy the card field by field, so a full number or a CVV passed by mistake is dropped.
  - `updatePaymentMethod`: changes the nickname only. It is trimmed and capped at 24, `""` removes it, and `cod` is ignored.
  - `removePaymentMethod`: `cod` can't be removed, and a removed default passes to `cod`.
  - `setDefaultPaymentMethod`.
- `selectDefaultPaymentMethod` returns the active buyer's default.
- `pages/Account/AddCardForm.tsx` (Formik, local state only):
  - The card number is numeric with `autoComplete="off"`, is shown in groups, and has the brand as its end adornment.
  - The other fields are the name on the card, the expiry (the slash goes in by itself) and the security code, all `autoComplete="off"`, plus an optional nickname and "Make this my default payment method".
  - The demo help text names both test numbers, with "Use test Visa" and "Use test Mastercard".
  - It checks the messages from the brief in order.
  - Save dispatches `toSavedCard`, then resets the form, then calls `onDone(id)`.
- `components/form/FocusFirstError.tsx`: after a submit that fails validation, it focuses the first field in error, in form order.
- `pages/Account/Payments.tsx`:
  - Cash on delivery comes first ("Pay when it arrives"), then the cards.
  - A card row shows the nickname in bold when set, then "Visa ending 4242, expires 12/28", the holder, and the "Default" and "Expired" chips.
  - The buttons are Rename (a one-field dialog), Remove ("Remove this card?", "Keep it") and Make default. Make default is hidden on the default and on expired cards.
  - "Add a card" opens the form in a dialog.
  - The toasts are "Card saved" and "Card removed". Focus goes to the heading after a removal.
  - Both forms (`AddCardForm` and `RenameCardForm`) load when the page is idle, not with it.
- The Overview's payment tile shows the default's label, e.g. "Visa ending 4242".
- Routes: `/account/payments` shows the page, and `START_CODE` and `ROUTE_SOURCES` gain it.
- `redirects.test.tsx`:
  - Payments moves from the placeholder table to the account pages table, which now also checks that no "Arrives in …" placeholder text shows.
  - The overview tile now expects "Visa ending 4242".
  - The long saved-data reload test gets a 15 s timeout. With this page added, the tests before it in the same file slowed it from about 2.5 s to just over 5 s in the full suite; the cause wasn't found. Entry 21 moves it to its own file and drops the timeout.
- `useAuth` is unchanged: sign-up already gives a new buyer cash on delivery as the default.

**Check:**
- The cardUtils, reducer, form and page tests failed before the code existed. The sign-up cash-on-delivery test passed from the start, because `useAuth` already did it.
- The leak test types `4242 4242 4242 4242` and `123` and saves. Neither the store nor `localStorage` (after `saveState`) holds the number, no stored method has a run of 13–19 digits or a `number`, `cvv` or `cvc` key, and the number and code fields are empty afterwards.
- `npm test` passes (353 tests, 48 files). The only stderr is the known Emotion "already loaded" warning.
- `npm run lint` passes with max-warnings 0, and `npm run build` passes.
- In the built `index.html`, measured with node gzip, `/account/payments` is 29 files and 52.70 KiB. Before the rename field was lazy-loaded it was 68.70 KiB.

Browser checks not run, at 360 px and 1280 px:
- As Nour, add `5555 5555 5555 4444` and refresh: DevTools → Local Storage holds no `5555555555554444`.
- Rename the card, make it the default, then remove it.
- No sideways scroll at 360 px; the rows wrapping their buttons; both themes; focus after a failed Save and after a removal.

**Changed by hand:** —

## 21. Checkout and buyer orders: one shipment per store, tracking cards (Claude Code)

**Prompt:** Phase D, task 5: replace the placeholder checkout and the old "Track shipment" page. Checkout has three steps (ship to, pay with, review) for a signed-in buyer, and a guest logs in there and keeps their cart. The order splits into one shipment per store. `/account/orders` lists the buyer's orders, and each order's page has a tracking card per shipment. Pin the ordering rules Phase A left open: skip items that aren't active, cap at the stock, and only signed-in buyers can order. Never trust `isDefault` on a card without checking that it hasn't expired.

**Changes**
- Ordering rules:
  - `buildOrder` skips lines whose item isn't active, and caps each line at its stock (the variant's for a variant line). A line capped to 0 is skipped.
  - `placeOrder` returns `null` for a guest, or when nothing can be ordered. Lines that ordered something leave the cart, capped ones included; lines that ordered nothing stay. `GUEST_ID` is gone.
- `features/cart.ts`: `CartRow` moves here from `useBuy` and gains `problem` (`"inactive"`, `"sold-out"`, `"short"` or `null`). `joinCart` builds the rows, and `useBuy` uses it.
- `features/checkout.ts` (pure):
  - `isAddressComplete` uses `addressSchema`, so old addresses with no city can't be shipped to.
  - `isUsablePayment`: cash on delivery, or a card that hasn't expired.
  - `pickAddress`: the pick if it's complete, then the default if complete, then the first complete one, else `null`.
  - `pickPayment`: the pick if usable, then the default if usable, else cash on delivery. An expired default is never preselected.
  - `groupCartByStore` and `checkoutTotals`. The delivery fee follows the same rule as `buildOrder`, so the review and the saved order agree.
- `features/orderView.ts` (pure): the order status labels, the four tracking steps, `trackStepIndex`, `shipmentText` (headline and carrier · tracking for each status, read through `effectiveStatus`), `hasPendingDelivery` and `orderTotals` (cancelled shipments left out).
- `pages/Buy/Checkout.tsx`:
  - An empty cart, or one with nothing left to order, goes back to `/cart`. This happens before the login guard, so a guest is never sent to a login box for nothing.
  - Guests see "Log in to check out" and "Your cart (N items) comes with you."
  - "1. Ship to" and "2. Pay with" show the current choice. "Change" opens radio buttons. An address with no city is disabled ("Incomplete: edit to add the city"), and so is an expired card ("Expired MM/YY").
  - Each address has "Edit", which saves with `updateAddress`. "Add a new address" and "Add a card" open the existing forms in dialogs and pick the new entry. The forms load once the page is idle.
  - The page shows `pickAddress` and `pickPayment` on every render, so a removed address or an expired card falls back by itself.
  - "3. Review" shows "Ships from <store>" with its lines and delivery for each store, then "Won't be ordered" (no longer available or sold out), the totals, "Place order" and "Demo store: no payment is taken."
  - Placing is guarded by a ref, so a second click is ignored. On success it replaces `/checkout` with the order's page, so Back goes to the cart. If nothing could be ordered, a toast says "Nothing in your cart could be ordered."
- `Cart`: "Place order", the guest placeholder address and "Track shipment" are gone. The summary button is now a "Checkout" link, disabled when nothing can be ordered. Each line says why it orders less: short, "Sold out: won't be ordered" or "No longer available: won't be ordered".
- `pages/Account/Orders.tsx` ("Your orders"): one link per order with its number, the day it was placed, the item count, up to 4 pictures, the total and the status. The clock ticks only while a parcel is due. When there are no orders, it shows the old empty state.
- `pages/Account/OrderPage.tsx`:
  - It shows only the active buyer's own orders. Anything else is the 404.
  - It shows "Order A-10014 placed" after checkout, the date, status, address, payment and totals.
  - Each shipment gets a card: "From <store link>", a four-step status line (the old page's CSS, hidden when cancelled), the headline and detail, a polite live copy of the headline that names the store, and the lines.
- Routes: `/checkout`, `/account/orders` and `/account/orders/:orderId` use the new pages, and `START_CODE` and `ROUTE_SOURCES` gain `/checkout` and `/account/orders/*`. `TrackBought.tsx` and `utils/orders.ts` are deleted.
- Tests:
  - `renderWithStore` gains `routerEntries`.
  - `slices.test.ts`: "guest can't place an order" replaces the guest-order test. The sold-out test orders as Ahmed, and a new test caps a preloaded smart watch ×3 at 2, keeps the Chronograph and numbers the order A-10014.
  - `redirects.test.tsx` drops the checkout and order placeholder rows, and checks `/account/orders` and an order page in the account nav. The saved-data reload test moved to `modeSessions.test.tsx` without its 15 s timeout. It takes about 1 s alone and took 2.6 s in the full suite.
- Review fixes: the full test suite is green again with no raised timeouts, the delivery clock can no longer freeze, forms focus the first invalid field, lazy dialogs show a loading line, focus lands on the new order after checkout, card names and nicknames refuse long digit runs, and smaller cart, store-page and preload fixes.

**Check:**
- The new pure tests, the checkout and cart tests, and the order list and order page tests failed before the code existed. The exception is the smart watch cap test in `slices.test.ts`, which passed from the start because Phase A's `placeOrder` already capped at the stock.
- One more check: with the ref guard removed, two clicks in one `act` made the double-click test fail on the false "Nothing in your cart could be ordered." toast.
- `npm test` passes (421 tests, 55 files). The only stderr is the known Emotion "already loaded" warning. Checkout's tests let the layout's lazy animation code load inside `act`. Without that, an act warning was printed.
- `npm run lint` passes with max-warnings 0, and `npm run build` passes.
- In the built `index.html`, measured with node gzip:
  - `/checkout` is 38 files and 73.33 KiB. It includes yup, for `isAddressComplete`, and the dialog code.
  - `/account/orders` is 27 files and 44.50 KiB.
  - `/account/orders/*` is 29 files and 46.55 KiB.

Browser checks not run, at 360 px and 1280 px:
- As a guest, add a watch and a backpack, go to Checkout, log in as Ahmed, and check that the cart carried over.
- Pick Work and add a card. The review shows two "Ships from" groups.
- Place the order. The order page shows two cards reading "Order placed, waiting for the store".
- Press Back: the cart is empty. `/account/orders` lists the order first, as "Placed".
- No sideways scroll at 360 px; both themes; focus after the dialogs; the status line labels at phone width.

**Changed by hand:** —

## 22. Seller orders: tabs, order page, shipping actions, Auto-ship (demo) (Claude Code)

**Prompt:** Phase E, task 1 (spec task 12): replace the seller's Orders and Order details placeholders. The list has a tab per status with a count, search by order number or buyer, and a "late" flag after 60 s. The order page shows only this store's shipment and the actions that fit its status: Mark packed, Mark shipped (carrier and tracking number), Mark delivered, and Cancel with the stock put back. Auto-ship (demo) moves other stores' new orders along every 20 s, catching up after the tab was closed. Every move is guarded, so a race or a stale page changes nothing. Also carry over two Phase D fixes: route focus must not steal focus moved during a lazy load, and cart lines no longer for sale name the item without a link.

**Changes**
- `ordersSlice`: `markPacked`, `markShipped` (sets the carrier, tracking number and `deliverAt` 30 s on), `markDelivered` (at the earlier of now and `deliverAt`), `cancelShipment` and `autoShipApply`. Each one applies only from its own starting status, so anything else is a no-op. Times come in the payload.
- `itemSlice`: on `cancelShipment`, each line's quantity goes back on the item's total and on its variant, the opposite of `decreaseStock`, up to 9,999. Archived items are restocked. Deleted ones are skipped.
- `features/fulfilment.ts` (pure):
  - `CARRIERS` (Nile Express, Delta Post) and `generateTrackingNo`: the prefix and 9 digits.
  - `effectiveHistory` adds the "delivered" event once `deliverAt` passes.
  - `autoShipStep` steps from the last event and backfills each step at its own time. It skips seed orders, stores with Auto-ship off, and the signed-in seller's store.
- `features/fulfilmentActions.ts`:
  - `packShipment`, `shipShipment`, `deliverShipment` and `cancelShipmentAndRestock` read the clock and check that the shipment belongs to the active store and is, as read now, where the move starts. Otherwise they return `false` and dispatch nothing.
  - This check is the only gate on a restock, so a cancel restocks once.
  - `runAutoShip` dispatches only when something moved.
- `app/autoShip.ts`: `startAutoShip` runs straight away, then every second, and returns a stop function. `store.ts` starts it for the app's store only, next to the `pagehide` flush. It loads in its own chunk, and it stays off under Vitest, because every test imports `store.ts` for `setupStore`.
- `features/sellerOrders.ts` (pure):
  - The six tabs and `SELLER_STATUS_LABEL`.
  - `shipmentTotal` and `shipmentUnits`, the one money rule here.
  - `isLate`, `toSellerOrderRows` (the buyer is the ship-to name), `parseOrdersQuery`, `filterOrderRows` and `countByTab`. The counts apply after the search and the late filter.
  - `sellerOrdersLink` leaves out what the query would assume anyway. A search lands on All, so `?q=` alone means All, and any other tab is written out.
- `features/products.ts`: the part of Task 2's module the orders search needs: `ProductFilters`, `stockLevel`, `filterProducts` (name or SKU) and `sellerProductsLink`.
- `hooks/useSellerStore.ts`: `useSellerStore` and `useStoreShipments`, which are all a seller page reads of the orders.
- `pages/Seller/components/ShipmentStatusChip.tsx`: the status in seller words, plus a red "Late" chip.
- `pages/Seller/Orders/SellerOrdersPage.tsx` (`/seller/orders`):
  - The tabs write `?tab=`. The search field writes `?q=` in place and follows the header's search.
  - A "Late only" chip with an × appears for `?late=1`.
  - A search shows "N products match “q”", linking to the products list.
  - The table has Order, Buyer, Placed, Items, Total and Status columns. Below 600 px each row becomes a labelled block.
  - The empty state says why the list is empty.
- `pages/Seller/Orders/SellerOrderPage.tsx` (`/seller/orders/:orderId`):
  - Another store's order is the seller 404.
  - It shows the status (with "Late"), the date, the buyer (a link to their customer page), the ship-to address and phone, the payment label, and this shipment's lines and total.
  - The status history comes with times, then the carrier and tracking number, and "Arrives about …" while the parcel is on its way.
  - The actions follow the status as read now. After a move, focus goes to the next step, or to the heading when nothing is left.
  - A move that returns `false` toasts "This order has moved on since you opened it."
  - The cancel `ConfirmDialog` ("Keep order") and the ship dialog are mounted outside the status checks. A dialog left open after a move therefore warns instead of acting.
- `ShipDialog.tsx` (Formik + Yup):
  - A carrier radio group, with a generated tracking number for each opening.
  - Switching the carrier swaps the prefix while the number still starts with the old one.
  - The number is trimmed and upper-cased, and must be 6 to 20 letters and digits.
- Routes: both pages are lazy and replace their `ComingSoon` routes.
- Phase D carry-overs:
  - `useRouteFocus` records the focused element when the route changes. It doesn't focus the heading if focus has moved since to anything but the body, `<main>` or that element.
  - In `Cart`, a line that's no longer for sale names the item as plain text, since its product page is a 404.
- Tests:
  - New: `ordersSlice`, `fulfilment`, `fulfilmentActions`, `sellerOrders` and a small `products` test, plus `autoShip`, the two page tests and a `useRouteFocus` test.
  - `test/sellerState.ts` provides `sellerState` and a `liveOrder` fixture.
  - `routeCoverage` drops the two order placeholder rows and checks the real pages and a 404 instead.
  - `Cart` gains the plain-name test.

**Check:**
- The new slice, pure, thunk, tick and page tests failed before their code existed. So did the new `Cart` test and the `useRouteFocus` "doesn't steal focus" test, which was run against the old hook. The products test was written after `products.ts`.
- With the page's focus step removed, the two focus checks in `SellerOrderPage.test.tsx` failed.
- `npm test` passes (503 tests, 65 files), with no raised timeouts. The only stderr is the known Emotion "already loaded" warning.
- `npm run lint` passes with max-warnings 0, and `npm run build` passes.
- The main chunk grows from 49.12 to 50.06 KiB gzip, mostly the new reducers. Auto-ship's own chunk is 0.25 KiB. Loading it eagerly would have added 2.85 KiB.

Browser checks not run, at 360 px and 1280 px:
1. Buy a watch as Ahmed. Sign in as Karim, wait 45 s, then switch to Tick & Tock: the order is Shipped, with backfilled times.
2. Buy again and switch to Tick & Tock at once: the order stays in To pack.
3. Ship it. The buyer's order page shows Delivered about 30 s later.
4. Close the tab for 2 minutes and reopen it: the other store's new order has caught up.
5. No sideways scroll at 360 px (the tabs scroll on their own, and rows stack). Both themes, and focus after each action and dialog.

**Changed by hand:** —

## 23. Products table, product form and store settings (Claude Code)

**Prompt:** Phase E, task 2 (spec task 13): replace the seller's card grid with a products table. It shows each product's picture, name, SKU, category, price, stock, status and units sold, with search by name or SKU, status and stock filters in the address, quick price and stock edits, bulk status, stock and "delete drafts", and Duplicate. The full product form gains a category, SKU and status (Active, Draft, Archived). Add store settings: name, tagline, description, logo letter and colour, banner, low-stock threshold and Auto-ship (demo). An item with orders can only be archived. Drafts and archived items leave every cart. Another store's product is a 404.

**Changes**
- `itemSlice`:
  - `setItemsStatus({ ids, status })`.
  - `adjustStock({ ids, by })` keeps stock between 0 and 9,999. It skips items with variants, whose stock is per variant (Phase F).
- `features/cart.ts`: `removeItemsFromCart(cart, itemIds)` returns the same array when none of the items is in the cart.
- Carts: `accountsSlice` (buyer carts) and `sessionSlice` (the guest's cart) drop an item on `setItemsStatus` to draft or archived, and on an `updateItem` whose status isn't active. Wishlists keep it. `removeItem` uses the same helper.
- `features/products.ts` (pure), extending Task 1's file:
  - `parseProductFilters` falls back to the defaults for anything it doesn't know.
  - `unitsSoldByItem` counts units on one store's shipments. It shares `countUnitsSold` (in `selectors.ts`) with `selectUnitsSoldByItem`, so units sold have one rule: cancelled shipments don't count.
  - `itemIdsWithOrders` covers any order in any status. `canDelete` is true when no order has the item.
  - `planBulkDelete` only takes drafts that no order has.
  - `nextSku`: the store letter, then one more than its highest number. A letter that isn't a letter or digit (a sign-up store named "(RED) Shop") falls back to P.
  - `duplicateItem`: " (copy)", a draft, a new date and new variant ids.
  - `ITEM_STATUS_LABEL`.
- `pages/Seller/Products/`:
  - `productSchema.ts` (moved from `Sell/itemSchema.ts`, same messages) adds the category, the SKU and the status. The SKU is trimmed and upper-cased, must be up to 20 letters, digits and dashes, and must be unique in the store ("That SKU is already used by …").
  - `productForm.ts`: `toFormFields` and `fromFormFields`. The form keeps the options, variants and "was" price.
  - `quickEdit.ts`: `validateQuickEdit` checks one field against the form's schema. It lives here rather than in `features/products.ts`, so the orders list doesn't load Yup.
  - `ProductFields.tsx` (moved from `Sell/components/ItemFields.tsx`) adds a category select, the SKU and a status radio group. "Archived" appears only when editing.
- `ProductsPage.tsx` (`/seller/products`):
  - "Add product" sits in the page header, and in the empty state too.
  - Search, Status and Stock write `?q=`, `?status=` and `?stock=`.
  - The table has a checkbox per row. "Select all" covers the rows shown, and bulk actions only touch selected rows that are shown.
  - Stock shows orange when low and red when sold out, by the store's threshold.
  - Each row has a menu with Edit, Duplicate, Archive, and Delete when no order has the item. Otherwise it reads "Has orders, so it can be archived, not deleted."
  - Below 1024 px each row becomes a labelled card, and the table scrolls in its own box if it's still too wide.
- `QuickEditCell.tsx`: each cell has its own small Formik form around `StockField` or `PriceField`.
  - It saves on Enter, or when focus leaves the cell. The arrows keep focus in the field.
  - Esc puts the saved value back. An invalid value shows the form's message and saves nothing.
  - The toast reads "Smart watch: stock 7" or "…: price $119".
- `BulkBar.tsx` offers Set status, Adjust stock, Delete drafts (disabled when none can go) and Clear selection.
- `BulkStockDialog.tsx` takes a whole number from -9,999 to 9,999, but not 0. "Delete drafts" asks "Delete N drafts?" and says how many selected products stay, and why. Each dialog keeps the products it acts on from when it opened, so it doesn't change while it closes.
- `ProductFormPage.tsx` (`/seller/products/new` and `/seller/products/:itemId`):
  - Another store's id is the seller 404.
  - A new product starts with the store's category, the next SKU and Active, and needs at least 1 in stock.
  - Saving goes back to the table. The toast says "saved as a draft", "is now in the shop", "saved" or "archived".
  - Duplicate opens the copy's page ("Copy saved as a draft"). The form is keyed by item, so the copy gets a fresh form.
- Focus after actions:
  - A bulk action clears the selection, so the bulk bar goes away. Focus then moves to the select-all box, or to the heading when no rows are left.
  - A deleted row, or one archived out of the current filter, passes focus to the next row's "More for …" button, else the previous row's, else the heading.
- `StoreSettings.tsx` and `storeSettingsSchema.ts` (`/seller/store`):
  - The name is 2–32 characters. Slugified, it can't match another store's slug or another store's current name: slugs never change, so after Carry Co. is renamed "Bag Barn", no one else can take "Bag Barn". Sign-up uses the same rule (`isStoreNameTaken` in `utils/slugify.ts`). The store's own slug never changes.
  - Tagline up to 60 characters, description up to 300.
  - The logo letter is one letter or digit, saved upper-case. The logo colour comes from `LOGO_COLORS` (the seed's colours, then red; green is already a seed colour), plus the store's own if it has another.
  - Also: the banner, a threshold from 0 to 99, and the Auto-ship switch with its helper text.
  - Saving dispatches `updateStore` and toasts "Store settings saved".
- Removed: `Sell/Home.tsx`, `AddItem.tsx`, `itemSchema.ts` and `components/*`. `useSell` now returns only `{ items, soldLines }` for `TrackSold`, which reads its order count from `useStoreShipments`.
- Routes and preload:
  - The products, product form and store pages replace their placeholders.
  - `START_CODE` and `ROUTE_SOURCES` gain `/seller/products/*`, `/seller/orders`, `/seller/orders/*` and `/seller/store`, and point the products and new-product keys at the new pages.
  - `START_KEY_PATTERNS` gains `/seller/orders/*`, and `/seller/products/*`, which leaves out `new`.
  - `FIRST_PRODUCT_IMAGE` and its preload branch, which the plan asked to remove, were already gone from `vite.config.ts`.
- Tests:
  - New: `itemStatus.test.ts` and the three page tests. `SellerSignUp.test.tsx` and `slugify.test.ts` gain the renamed-store case. `products.test.ts` and `cart.test.ts` are extended. `startKey.test.ts` gains the new keys.
  - `ownership.test.tsx` checks Hearth Lane's table instead of the old grid. The stale-callback test went with `useSell`'s handlers, and the pages now check ownership themselves.
  - `routeCoverage.test.tsx` drops the two placeholder rows and checks the store settings page. Its "saves a product" test became a nav check, and saving is pinned in `ProductFormPage.test.tsx`. Late in that file, the jsdom style rules piled up by earlier tests (about 1,260) made the form's `getByRole` calls about 100 ms each, so the test took 4.2 s in the full run.

**Check:**
- The feature and slice tests failed before their code existed (14 failures). The page tests failed to load first, because the routes still pointed at the deleted pages.
- Three hand mutations each made their page test fail:
  - saving an invalid quick edit;
  - offering Delete on a product with orders;
  - finding the product among all stores' items.
- Removing the focus step made the five focus checks fail. Checking slugs only made the three "Bag Barn" tests fail.
- `npm test` passes (540 tests, 69 files), with no raised timeouts. The only stderr is the known Emotion "already loaded" warning.
- `npm run lint` passes with max-warnings 0, and `npm run build` passes. The grep for the old seller files finds nothing.
- The main chunk grows from 50.06 to 50.43 KiB gzip, mostly the new reducers.
- Start-page preloads (gzip):
  - `/seller/products`: 102.3 KiB, up from 98.5 for the old grid;
  - `/seller/products/new`: 100.2 KiB, up from 89.0;
  - `/seller/store`: 93.3 KiB;
  - `/seller/orders`: 50.9 KiB, with no Yup.

Browser checks not run, as Mona at 360 px and 1280 px:
1. Filter Low stock. Edit stock with the arrows and by typing.
2. Archive Smart watch: it leaves Ahmed's cart and the shop.
3. Duplicate a product, then bulk-delete drafts.
4. Set the threshold to 5: Diver watch turns orange.
5. No sideways scroll at 360 px or between 768 and 1100 px. Check both themes, and focus after the row menu and the dialogs.

**Changed by hand:** —

## 24. Seller dashboard: to-do, figures by period, recent orders, top products (Claude Code)

**Prompt:** Phase E, task 3 (spec task 14): replace the old Sold items page at `/seller` with a dashboard. It leads with what needs doing (orders to pack, to ship and late, products low on stock or sold out), each count a link to the list it counts. Then the store's revenue, orders, units sold and average order for today, 7 days, 30 days or all time, chosen in the address. Then the latest orders and the best sellers. A store with nothing in it yet points to Add product. Revenue includes the store's delivery fee and leaves out cancelled shipments; units sold use the products table's rule.

**Changes**
- `features/storeStats.ts` (pure):
  - `DAY_MS`, `PERIODS` (Today, 7 days, 30 days, All time), `parsePeriod` (`?period=`; missing or unknown is 7 days) and `periodRange`. Today starts at the visitor's midnight, 7 and 30 days count back from now, and All time starts at 0. Every range ends now.
  - `storeFigures`: shipments placed in the range, both ends included, and not cancelled. Revenue is `shipmentTotal` (lines plus delivery fee), units go through `countUnitsSold`, and the average is 0 with no orders.
  - `topProducts`: most units, then most revenue, then name; 5 by default. The name and picture are the newest order's.
  - `storeTodo`: To pack, To ship and Late come from `toSellerOrderRows`, so they match the orders page's tabs and Late filter. Low on stock and Sold out use `stockLevel` and the store's threshold, on active products only.
- `pages/Seller/Dashboard/DashboardPage.tsx`:
  - The h2 is the store name, and the tab title is "Dashboard". The clock ticks every second, so an order turns late while the page is open.
  - To do: five link tiles ("To pack 2" and so on). The orders ones go through `sellerOrdersLink` (Late is All with `late=1`), and the stock ones through `sellerProductsLink` with Active. A zero count is muted, and Late turns red above 0.
  - Sales: a group of four pressed-state buttons writes `?period=`. 7 days, the default, leaves the address plain. Four tiles: Revenue, Orders, Units sold and Average order.
  - Recent orders: the five newest shipments, each with its number (a link to its order), total, buyer, time and status chip (with Late). "All orders" opens the All tab.
  - Top products for the chosen period, with picture, units and revenue. A product still in the store links to its page.
  - A store with no products and no orders shows "Your store is ready" with an Add product button.
  - Gruvbox tokens, square corners and the sell accent. The tiles and lists wrap down to one column, and below `media.phone` each recent order stacks.
- Removed: `pages/Sell/TrackSold.tsx`, `useSell.ts` and the `pages/Sell/` folder.
- Routes and preload: the seller index route renders the dashboard. `START_CODE`, `ROUTE_SOURCES` and the idle prefetch load it instead of `TrackSold`.
- Tests:
  - New: `storeStats.test.ts`, with the brief's seed figures, plus the delivery fee, the range's edges, the period list and `parsePeriod`. Also `DashboardPage.test.tsx`, at a fixed local time of 15:30. It covers the to-do links, the periods and the address, an unknown period, recent orders, a new order raising To pack with Late a minute later, and the empty store.
  - `ownership.test.tsx` moved to `pages/Seller/__tests__/`. Its TrackSold test now checks Hearth Lane's dashboard: All time figures, its four orders, and no other store's products.

**Check:**
- Both new test files failed first: `storeStats` couldn't be resolved, and the 6 page tests found no store-name heading.
- `npm test` passes (562 tests, 71 files), with no raised timeouts. The only stderr is the known Emotion "already loaded" warning.
- `npm run lint` passes with max-warnings 0, and `npm run build` passes. The grep for `pages/Sell/`, `TrackSold` and `useSell` finds nothing.
- The `/seller` start-page preload is 47.4 KiB gzip, up from 42.2 for the old page. The dashboard chunk is 3.4 KiB, and the status chip and the products module come with it.

Browser checks not run, as Mona at 360 px and 1280 px:
1. Each To do link lands on its filtered list.
2. A new Tick & Tock order raises To pack, and Late follows 60 s later.
3. Cancelling an order lowers Revenue.
4. No sideways scroll at 360 px. Check both themes and the period buttons' focus ring.

**Changed by hand:** —

## 25. Seller customers: list and privacy-safe profiles (Claude Code)

**Prompt:** Phase E, task 4 (spec task 15): give the seller centre a Customers list at `/seller/customers` and a profile per buyer at `/seller/customers/:buyerId`. A seller sees only what came with orders to their own store: the name, ship-to address and phone on those orders, and this store's part of each. Never the buyer's other addresses, payment methods, or orders with other stores. A buyer with no order at this store is a 404. Totals include the delivery fee and leave out cancelled shipments, the same rules as the dashboard.

**Changes**
- `features/customers.ts` (pure), fed only this store's entries (`useStoreShipments`):
  - `customersForStore`: one row per buyer, sorted by spend. The name (or "Guest") and city are the newest order's ship-to. Orders, units and total spent come from `storeFigures`, so they share the dashboard's rules (lines plus delivery fee, cancelled left out). First and last order count every order.
  - `sortCustomers` ("spent" or "recent", ties by name), `CUSTOMER_SORTS` and `parseCustomerSort` (`?sort=recent`; anything else is by spend).
  - `customerProfile`: the row, plus `contact` (the latest order's ship-to), the order history newest first (status read now with `effectiveStatus`, units, total, lines and ship-to), and the top 3 items through `topProducts`. It returns null when the buyer has no order here.
  - Privacy: the ship-to is copied field by field into `ShipToSnapshot` (name, lines, city, zip, phone), so no address id, label or default flag travels. No order, payment or account object is carried, and no other store's shipment is read.
- `pages/Seller/Customers/CustomersPage.tsx`: the h2 "Customers", a "Sort by" select (Total spent or Last order) that writes `?sort=recent` with replace (Total spent leaves the address plain), and a table of Name (a link to the profile), City, Orders, Units, Total spent and Last order. A store with no orders yet shows "No customers yet". On phones (`media.phone`) each row stacks as labelled cells.
- `pages/Seller/Customers/CustomerPage.tsx`: "All customers", the h2 name, five figure tiles (Orders, Units, Total spent, First order, Last order), the Contact box captioned "From their latest order", "Buys most" (top 3 with pictures), and the Orders table: each number links to the seller's order page, with this store's items, total and status chip. An order sent somewhere other than the latest address says where. Anyone with no order here gets the seller 404.
- Routes and preload: both routes replace their ComingSoon placeholders and load lazily. `START_CODE`, the build's `ROUTE_SOURCES` and `startKey` gain `/seller/customers` and `/seller/customers/*`. No `seller/` route uses ComingSoon now.
- Tests:
  - New: `customers.test.ts`, with the brief's seed figures, the sort, the name ties, the newest name and city whatever the input order, the delivery fee, the cancelled-only customer, a parcel read as delivered once due, and the privacy checks: no forbidden key anywhere in the profile, and none of Ahmed's or Nour's other addresses, cards, other-store items or orders in it. The test also checks those strings were in the input.
  - New: `CustomersPage.test.tsx` (columns, sort in the address and back, an unknown sort, profile links, the empty store) and `CustomerPage.test.tsx` (the 404 for Karim and for an unknown buyer, Ahmed's profile, Nour's A-10012 with only the Smart watch, the order page's buyer link opening the profile, and back to the list).
  - `routeCoverage.test.tsx`: the two placeholder rows became real-page rows, with a 404 for an unknown buyer. `startKey.test.ts` covers the new key.
- Review fixes: the buyer stock chip follows each store's low-stock threshold, the orders search finds orders in every tab, focus no longer drops after clearing a selection, removing a filter or saving settings, seller menus keep the seller colour, order history reads as events, customer orders show Late, and smaller dashboard, product-form and sign-up fixes.

**Check:**
- All three new test files failed first: `customers` couldn't be resolved, and the 11 page tests met the placeholders. Breaking the privacy copy on purpose (spreading the ship-to, or carrying the order) failed the privacy test.
- `npm test` passes (586 tests, 74 files), with no raised timeouts. The only stderr is the known Emotion "already loaded" warning.
- `npm run lint` passes with max-warnings 0, and `npm run build` passes.
- Start-page preload, gzip: `/seller/customers` is 69.1 KiB (the MUI select brings TextField and Menu, as on the products page), and `/seller/customers/*` is 48.0 KiB. `/seller` went from 47.4 to 48.0 KiB, because shared modules split into their own chunks.

Browser checks not run, as Mona at 360 px and 1280 px:
1. Sort both ways.
2. Nour's A-10012 lists only the Smart watch.
3. The order page's buyer link opens the profile.
4. Karim opening `/seller/customers/acc-nour` gets the seller 404.
5. No sideways scroll at 360 px (stacked rows and figure tiles), both themes, and the sort menu in the sell accent.

**Changed by hand:** —

## 26. Product variants: options, per-variant price and stock, picker, variant cart lines (Claude Code)

**Prompt:** Phase F, task 1 (spec task 16): let a seller give a product up to three options (Size, Colour) and set a price, stock and SKU for each combination, up to 30 variants. The buyer picks a variant on the product page, the pick stays in the address, and each variant is a cart line of its own at its own price. The item's stock is the sum of its variants and its price the lowest one, so every page from Phases A to E keeps reading `item.stockNum` and `item.price`. A cart line whose variant the seller removes leaves every cart on save. One left in an older save shows as "No longer available" with Remove. The seed gives the strap, the tote and the phone case variants without moving any pinned figure.

**Changes**
- `features/variants.ts` (pure):
  - `MAX_OPTIONS` (3) and `MAX_VARIANTS` (30).
  - `variantLabel`, `parseOptionValues` (trimmed, no empties, the first spelling of a value kept), and `combinations` and `variantCount`, with the first option outermost.
  - Ids: `variantId` (`<itemId>-v<n>`) and `nextVariantNumber`. `syncVariants` keeps a row whose values are unchanged as the same object with the same id, and numbers new rows past every id it has seen, so a number is never reused.
  - Lookups: `hasVariants`, `findVariant`, `findVariantByValues` and `defaultVariant` (the first in stock).
  - `withVariantTotals`: the stock is the sum of the variants and the price the lowest variant price. It makes a new object only when one of them changes. With no options or no variants, it drops both keys.
- `features/pricing.ts`: `priceRange` and `itemPriceProps`. A variant's own price is never "from". Without one, the price is the lowest, marked "from" when the prices differ.
- Cart, order and checkout:
  - `CartRow` gains `variant` and the line's own `variantId`.
  - `rowPrice` gives the variant's price.
  - `joinCart` keeps a line whose variant is gone, or a line with no variant on a variant item, as "inactive" with 0 to order.
  - `addToCart` ignores a variant item without a resolving variant.
  - `dropStaleVariantLines` returns the same array when nothing drops.
  - `buildOrder` skips the lines `joinCart` marks inactive and caps at the variant's stock. `groupCartByStore` totals with `rowPrice`.
- Slices:
  - `itemSlice` stores `withVariantTotals` on `addNewItem` and `updateItem`.
  - `decreaseStock` and the cancel restock change only the line's variant, then re-total. A line whose variant is gone, or that names none, changes nothing, where before it moved the item's total.
  - `cancelShipmentAndRestock` passes each line's `variantLabel` (a new optional field on `RestockLine`). The restock skips a line whose variant now has a different label, so a reused id never gets phantom stock.
  - `accountsSlice` and `sessionSlice` run `dropStaleVariantLines` on every cart when an item is updated.
- Seed:
  - `catalogue.ts` holds the strap's, tote's and case's options and variants. `buildSeed` copies them on each call and passes every item through `withVariantTotals`.
  - The A-10002, A-10004 and A-10008 lines carry their variant id and label at the Phase A price, so every pinned total holds.
- Buyer:
  - `PriceTag` shows "$29" or "from $29". `LineName` shows the name with the variant label under it, on the cart, checkout (review and "Won't be ordered"), order, seller order and customer pages.
  - `VariantPicker`: one radio group per option (a fieldset with `role="radiogroup"`). Native radios sit under square buttons with Gruvbox borders, at least 44 px tall. A value whose variant is sold out is struck through but stays selectable.
  - The product page reads `?variant=` (unknown or missing: `defaultVariant`) and writes it with replace. The price and the stock chip follow the pick, and the cart button is keyed by variant.
  - `CartControl` takes `variantId` and reads that line and that variant's stock. A variant item with no pick (a listing card) shows a "Choose options" link.
  - The cart and checkout use `rowPrice` for line totals, `lineKey` for keys, and the line's own variant id for the stepper and Remove.
- Seller:
  - The product form makes a new product's id once on mount. New variant ids number past the product's own and past every variant id on this store's order lines for it. That holds after a variant was removed and saved, or the product went plain in between.
  - `VariantsEditor` sits under the category and SKU row:
    - Options: name and comma-separated values, Remove, and Add option, up to 3 ("Up to 3 options").
    - The rows follow the options on blur and on Remove. A half-typed option, or one that makes more than 30 variants, leaves them as they are. A save from Enter first shows the new rows.
    - Each row has Price, Stock and SKU. On screen the labels are short; screen readers hear "Price, S / Red". On phones each row stacks (`media.phone`).
    - With options, the item's Price and Stock give way to "Price and stock are set per variant below.". A product saved with variants starts with both empty. Removing the last option fills an empty one with the rows' lowest price or stock sum, and keeps one the seller filled in, so adding and then removing an option on a plain product leaves its stock as it was.
  - `productSchema` checks:
    - option names: trimmed, at most 20 characters, unique in any case;
    - values: at least one, each at most 20 characters;
    - the "That makes 36 variants" cap, before any row is built;
    - each row's price and stock, with the same rules and messages as `validateQuickEdit` (shared rule builders, no import cycle);
    - SKUs unique within the item;
    - "Add stock to at least one variant" on a new product.

    The whole-product messages use their own error paths. `FocusFirstError` now finds a row's field by its path.
  - `toFormFields` and `fromFormFields` carry the options and rows. With no options, the saved item has neither key.
  - `duplicateItem` numbers variant ids from 1 and gives SKUs `<sku>-<n>`. `hasVariantsLabel` gives "40 across 3 variants".
  - The products table shows a variant item's price as a `PriceTag` and its stock as that label with an "Edit variants" link, with no quick edits. The bulk stock dialog says "Products with variants are skipped (1). Change their stock per variant on the product page."
- Tests:
  - New: `variants.test.ts` and `itemVariants.test.ts`, the latter including a `-v9` cancel and a `-v9` `decreaseStock` that leave the tote unchanged.
  - Added to: `cart`, `orderBuild`, `checkout`, `products` and `buildSeed`, and on the pages to `Product`, `StorePage`, `Cart`, `OrderPage`, `ProductFormPage` and `ProductsPage`. `ProductFormPage` also checks:
    - a dropped value's id isn't reused, in the same session or after a save, while an order holds it;
    - options added again after the product went plain number past the order's id;
    - adding and removing an option keeps a plain product's price and stock.
  - `itemVariants.test` also checks that a cancelled line whose variant id now has another label leaves the stock unchanged.
  - `PRODUCT_FIELD_NAMES` gave way to `productFieldNames(values)`, which knows the option and row fields. Nothing else used it.
  - Changed: `products.test` expects `n2-v1` and `n2-v2`, and the "More from" card check reads the name's link, since a variant card also links to its options.

**Check:**
- The new tests failed first:
  - pure tests: 20 failing (`variants.ts` missing, slices not re-totalling);
  - buyer pages: 10 failing;
  - seller pages: 13 failing, plus 1 more for the remove-option fix (Stock came back as 0 instead of 2);
  - the reused-id fixes: 2 form tests (Green got `-v3`; re-added options started at `-v1`) and 1 slice test (the relabelled variant was restocked to 5).

  The OrderPage line test passed from the start, because that page already showed `variantLabel`.
- `npm test` passes (657 tests, 76 files), with no raised timeouts. The only stderr is the known Emotion "already loaded" warning.
- `npm run lint` passes with max-warnings 0, and `npm run build` passes.

Browser checks not run, at 360 px and 1280 px:
1. Pick Large / Black on the Canvas tote and refresh: the pick stays.
2. Add it and a Standard / Natural tote: two cart lines, $35 and $29.
3. As Karim, rename "Black" to "Charcoal": the Black lines leave Ahmed's cart.
4. Add a third option and watch the rows multiply. The "36 variants" error blocks Save.
5. The products table shows "Edit variants" on the tote.
6. No sideways scroll at 360 px on the picker or the variant rows, in both themes, with the focus ring on the picker's buttons.

**Changed by hand:** —

## 27. Deals: was price, On sale filter, Deals row (Claude Code)

**Prompt:** Implement Phase F part 1, Task 2 (spec task 17): a "was" price with percent off, an On sale filter and a Deals row on the store home.

**Changes**
- `pricing.ts`: `isOnSale` (the was price is above the item's dearest price) and `percentOff`. `itemPriceProps` adds `compareAtPrice` only when `isOnSale`, so a was price that a quick price edit overtook shows nowhere at once.
- `PriceTag` shows the struck "Was $119" (with "Was " visually hidden) and a square red badge, "20% off", taken from the price on screen. The card, the product page and the products table already use it through `itemPriceProps`.
- Listing: `ListingQuery.onSale` and `sale=1` after `instock`. `applyListing` and `facetCounts` apply it last. `clearFilters` drops it and `activeFilterCount` counts it. The filter panel (wide and phone sheet) has an "On sale" checkbox, and the chips an "On sale" chip.
- `selectDeals`: active, in stock, on sale, biggest percentage first then name, 8 at most. The store home shows a "Deals" row after "Shop by category", with "See all" to `/search?sale=1`, and leaves it out when empty.
- Product form: "Was price (optional)". It needs at most 2 decimals and must beat the price, or every variant's price when there are options. An empty field deletes `compareAtPrice`.
- Seed: was prices on six items. `price` is unchanged, so the pinned numbers hold. No `VERSION` bump.
- Tests: new `pricing.test` and `PriceTag.test`. Added to `listingQuery`, `applyListing`, `selectors`, Home, Search, Category and `ProductFormPage`. The listingQuery literals gained `sale=1`, and Task 1's `itemPriceProps` test now expects the tote's `compareAtPrice`.

**Check:**
- The new tests failed first: 11 pure tests, then 10 component and page tests.
- `npm test` passes (679 tests, 78 files), with no raised timeouts. The only stderr is the known Emotion "already loaded" warning.
- `npm run lint` passes with max-warnings 0, and `npm run build` passes.

Browser checks not run, at 360 px and 1280 px:
1. The home's Deals row shows 5 cards with struck prices and badges.
2. "See all" opens 6 results, with the Chronograph shown as sold out.
3. As Mona, quick-edit Field watch's price to 125: its badge disappears from the shop, and Deals shows 4 cards.
4. In the phone sheet, the "On sale" count updates as you tick.

**Changed by hand:** —

## 28. Delivery fees per store: settings, checkout per shipment, free-delivery hint (Claude Code)

**Prompt:** Implement Phase F part 1, Task 3 (spec task 18): a delivery fee and a free-delivery amount per store, worked out per shipment at checkout.

**Changes**
- `delivery.ts`: `deliveryFeeFor` (the fee, or 0 once the orderable items total reaches the free-over amount, inclusive), `deliveryText` ("Free delivery", "Delivery $5, free over $50") and `freeDeliveryHint` ("Add $21 more for free delivery").
- `buildOrder` and `groupCartByStore` both call `deliveryFeeFor` on the store's orderable items total, so the review and the saved order agree. A line whose store is gone is now left out by `buildOrder` too, as checkout already did.
- Checkout review: each shipment shows its own "Delivery: $5" or "Free" with the hint under it. The summary adds the fees up. The order page shows "Delivery" on each shipment card. The seller order page already had its Delivery row (Phase E).
- Product and store pages show `deliveryText` with a truck icon.
- Store settings: "Delivery fee" (0 to $99, 2 decimals) and "Free delivery over (optional)" ($0.01 to $9,999, empty is stored as `null`), saved through `updateStore`.
- Seed: fees Tick & Tock 0, Carry Co. $5 free over $50, Pocket Signal $7 free over $100, Hearth Lane $6. Seed orders keep `deliveryFee` 0, so pinned totals and revenue hold. No `VERSION` bump.
- Tests: new `delivery.test`. Added to `checkout`, `storeStats`, `buildSeed`, Checkout, Product, StoreSettings and SellerOrderPage.

**Check:**
- The new pure and page tests failed first, then passed, except the two that had no RED step: storeStats › "revenue includes the delivery fee" and SellerOrderPage › "delivery row" (the Delivery row existed from Phase E).
- `npm test`, `npm run lint` (max-warnings 0) and `npm run build` pass, with no raised timeouts.

Browser checks not run, at 360 px:
1. Cart with a tote and a lamp: checkout shows "$5" with the hint for Carry Co. and "$6" for Hearth Lane.
2. Add a second tote: Carry Co. turns Free.
3. Place the order: the buyer total matches the two seller order pages added up.
4. As Laila, set the fee to 0: Hearth Lane's product page reads "Free delivery".

**Changed by hand:** —

## 29. Declined test card: Stripe's 4000 0000 0000 0002 fails at checkout (Claude Code)

**Prompt:** Implement Phase F part 1, Task 4 (spec task 19): a test card that saves like any other but is always declined at Place order, with the error on the payment step.

**Changes**
- `cardUtils.ts`: `DECLINE_TEST_NUMBER` and `isDeclineTestNumber`. `toSavedCard` adds `declines: true` only when the typed number is Stripe's decline number; on every other card the key is absent. `TEST_CARDS` gains the declining Visa.
- `PaymentMethod.declines?: true` (types). `accountsSlice` copies it only when it is exactly `true`, in prepare and again in the reducer. The full number and CVV are still never stored: the flag holds no digits. No `VERSION` bump, and older saves load as "not declining".
- New `checkoutActions.ts`: `submitOrder` checks the active buyer's method first. A missing or expired method gives "unusable-payment" and a declining card gives "declined", and neither dispatches anything, so there is no order, no stock or cart change and no used-up order number. Otherwise it calls Phase A's `placeOrder` unchanged ("nothing-to-order" when that returns null). Cash on delivery still pays for an older account whose list lacks it, as `pickPayment` already offers it.
- Checkout: Place order goes through `submitOrder`. A decline releases the double-click guard, opens the payment list and shows a focused "Card declined" alert (tokens, radius 0) at the top of "2. Pay with" while the declined card is picked. A repeat decline moves focus to it again. An unusable method shows a toast.
- Add-card form: a third button, "Use declining test card" (the three buttons are now written out by hand), and the help line "4000 0000 0000 0002 saves, but is always declined at checkout."
- Payments: an "Always declined (test card)" chip in orange.
- Seed: Omar gains `pm-omar-declines` ("Declines (test)", Visa 0002, expires 14 months from now). His default stays cash on delivery.
- Tests: new `checkoutActions.test`. Added to `cardUtils`, `payments`, `buildSeed`, Checkout, AddCardForm and Payments. `cardUtils` "the tables" test now expects three test cards.

**Check:**
- The new tests failed first: 8 pure, reducer and seed tests, plus `checkoutActions.test`, which failed because its module was missing. Then 7 page tests failed (4 new: decline flow, declining-card save, help text, Payments chip; plus 3 existing ones: "names the test numbers", "the name and nickname refuse a card number" and Payments' "adds a card from the dialog", which found several "Use test Visa" buttons).
- No RED step: the `declines: false` half of the payments test (already passed before the change). Two added tests had no RED either: `checkoutActions` › "cash on delivery works for an older account that lacks it" and "nothing in the cart can be ordered".
- Checkout › "a second decline moves focus to the alert again" was written after the code. I checked it by keying the focus effect on the declined id instead of the counter: the test then failed, and passed again once restored.
- `npm test` passes (714 tests, 80 files), with no raised timeouts. The only stderr is the known Emotion "already loaded" warning.
- `npm run lint` passes with max-warnings 0, and `npm run build` passes.

Browser checks not run, at 360 px, as Omar:
1. Check out with "Declines (test)": the error shows on the payment step and the cart badge is unchanged.
2. Switch to Mastercard and place the order: it gets the next number.
3. Add 4000 0000 0000 0002 as a new card: Local Storage holds no `4000000000000002`.

**Changed by hand:** —

## 30. Wishlist: hearts on cards and the product page, Saved page, header count (Claude Code)

**Prompt:** Implement Phase F part 1, Task 5 (spec task 20): a heart on every buyer card and on the product page, a Saved page in the account, and a Saved count in the header.

**Changes**
- `accountsSlice`: `toggleWishlist` (present leaves, absent joins at the front, not a buyer is a no-op). New `wishlistActions.toggleSaved` returns "added", "removed" or "login" (no buyer: nothing dispatched).
- Selectors: `selectWishlistIds` (raw list, one shared empty array for a guest), `selectIsSaved`, `selectSavedItems` (list order, active items only, unknown ids dropped) and `selectSavedCount`. Phase E keeps wishlist ids on archive and draft, so the page and the header count both use `selectSavedItems`: an archived item disappears and comes back when active again.
- `SaveButton`: `aria-pressed` heart with `aria-label="Save <name>"`, red when saved, 44 px target, radius 0; `labelled` adds "Save" / "Saved". A guest click opens a lazy `LoginDialog`; if a buyer signs in from it the item is saved, closing it saves nothing. Toasts "Added to Saved" and "Removed from Saved".
- `ProductCard` gains `overlay` (top-right of the picture, outside its link, `color.bg` at 85%); `BuyCard` passes the heart; the product page has a labelled button next to `CartControl`.
- New Saved page (account route `saved`, replacing the `ComingSoon` placeholder, which no route uses now) with the empty state "Nothing saved yet". `AccountLayout` lists "Saved" after "Orders". `START_CODE` and `ROUTE_SOURCES` gain `/account/saved`.
- Header: wide row 1 gets a "Saved, N items" link (heart with badge, text hides under `media.narrow` like "Cart") between the account button and the cart. The phone bar is unchanged; the drawer lists "Saved (N)" after "Orders" for signed-in buyers.
- Seed: Ahmed holds the Diver watch and the Linen throw blanket. No `VERSION` bump.
- Tests: new `wishlist`, `SaveButton` and `Saved` tests. Phase C's header tests (row 1 order, drawer order, guest greeting) are updated and "Saved count" is added. `routeCoverage` loses its placeholder test and gains `/account/saved` in the account-nav list.

**Check:**
- The new `wishlist` tests failed first (6 of 7). No RED step for "guest gets login" (the new thunk file already existed when the other changes were stashed). The `SaveButton`, `Saved` and header tests were written before the components but I did not run them against the old code, so they have no recorded RED step.
- `npm test` passes (731 tests, 83 files), with no raised timeouts. The only stderr is the known Emotion "already loaded" warning. `npm run lint` passes with max-warnings 0, and `npm run build` passes.

Browser checks not run, at 360 px and 1280 px:
1. As a guest, tap a heart and log in as Omar: it is saved.
2. As Ahmed, the wide header reads "Saved, 2 items" and the phone drawer "Saved (2)".
3. As Mona, archive the Diver watch: Ahmed's count is 1. Reactivate it: 2 again.
4. At 360 px nothing in row 1 is pushed off-screen (row 1 is unchanged there); at 1024 px the "Saved" text hides with "Cart".

**Changed by hand:** —

## 31. Recently viewed: last 8 products on the home and the product page (Claude Code)

**Prompt:** Implement Phase F part 1, Task 6 (spec task 21): a "Recently viewed" row of the last 8 products opened, on the store home and the product page.

**Changes**
- `accountsSlice`: `RECENTLY_VIEWED_MAX` (8) and `recordView` (new or repeat goes to the front, keeps 8; already first or not a buyer returns the same state, so no extra save). The `removeItem` case now strips the id from `recentlyViewed` too.
- `selectors`: `selectRecentlyViewed(state, excludeId?)` in list order, active items only, unknown ids and `excludeId` dropped, `[]` for a guest. `selectRecentlyViewedAll` is the memoized list the row reads.
- `useRecordView(itemId)`: signed-in buyers only, dispatches in an effect keyed on buyer and item. `Product` calls it inside the active-item view, so a 404 records nothing and guests aren't tracked.
- `RecentlyViewedRow`: section "Recently viewed" with `BuyCard`s in the same wrapping grid as "New arrivals"; renders nothing when empty. It is the last section on the home and follows "More from <store>" on the product page, leaving out the product on screen.
- Seed: Ahmed's list is earbuds, duffel, pour-over. No `VERSION` bump.
- Review fixes: free delivery now compares cents, so $49.999… counts as $50; buyer cancels and returns will reuse the variant-label restock check; no "0% off" badges; a removed variant's cart line hides its price; and smaller form and test fixes.

**Check:**
- The slice and selector tests failed first (9 of 9, selector and action missing). The page tests "opening a product records it", "StrictMode records once" and "Recently viewed row" failed with the pages unchanged. No RED step for "guests aren't tracked", "a 404 records nothing" and "no row for a guest or an empty list": they assert nothing happens and pass before the code.
- `npm test`, `npm run lint` (max-warnings 0) and `npm run build` pass, with no raised timeouts. The only stderr is the known Emotion "already loaded" warning.

Browser checks not run, at 360 px and 1280 px, as Omar:
1. Open four products, then go home: the row lists them newest first.
2. Open one again: it moves to the front, and the product page leaves itself out.
3. Refresh: the row is still there.
4. As a guest: no row.
5. As Mona, archive one: it leaves Omar's row.

**Changed by hand:** —

## 32. Buy again on past orders (Claude Code)

**Prompt:** Implement Phase F part 2, Task 22 (spec task 22): a "Buy again" button on delivered or cancelled orders and on finished shipments, adding the lines to the cart at today's price and stock.

**Changes**
- `buyAgain.ts` (pure): `planBuyAgain` walks the order's lines against today's items and the cart. Each line is added up to stock, counting what the cart already holds, and variant lines keep their `variantId`. A line is skipped as no longer sold, sold out, option gone, pick an option, or already in the cart, and a capped line says how many it could add. `buyAgainMessage` builds the toast: success, info when anything was capped or skipped, warning when nothing was added. `priceChanged` flags a price that moved.
- `buyerOrderActions.ts`: the `buyAgain(orderId, shipmentId?)` thunk. It returns `null` without dispatching when nobody is signed in, the order isn't theirs, or the shipment isn't in it. A missing line goes in through `addItemToCart`, then `setCartQuantity` raises it to the planned quantity; only lines the plan accepted are touched. `canBuyAgain` (order delivered or cancelled) and `canBuyAgainShipment` (not placed, packed or shipped).
- `Orders`: an outlined "Buy again" button under each eligible row, outside the row's link. `OrderPage`: the same button on each eligible shipment card, after its "Delivery" line. Both show the plan's message as a toast and stay on the page.

**Check:**
- The pure and thunk tests were written with the page tests; see the task report for the RED and GREEN runs.
- `npm test`, `npm run lint` and `npm run build` pass.

Browser checks not run, at 360 px as Ahmed:
1. On the Orders list, Buy again on A-10004: the cart holds the 6.1 inch case x2 and the wallet.
2. On A-10004's order page, "Buy again from Pocket Signal": only the case quantity grows, and it stops at stock.
3. As Mona, archive the wallet. Buy again as Ahmed: the toast names it.

**Changed by hand:** —

## 33. Buyer cancels and return requests with seller approval (Claude Code)

**Prompt:** Implement Phase F part 2, Task 23 (spec task 23): the buyer cancels a shipment before it ships, and asks to return a delivered one within 14 days. The seller approves the return (the stock goes back) or declines it with a note.

**Changes**
- Types: `StatusEvent.by` ("buyer" or "seller") and `Shipment.returnRequest` (reason, optional note, time, and the decline's time and note). Both are optional, so older saves load unchanged. No `VERSION` bump.
- `ordersSlice`: `cancelShipment` takes `by`. New guarded reducers, each a no-op from the wrong status:
  - `markReturnRequested` works from delivered, or from a shipped parcel whose `deliverAt` has passed. That case first logs the delivery.
  - `approveReturn` moves return-requested to returned.
  - `declineReturn` moves it back to delivered and keeps the request with the seller's note, so the buyer can't ask twice.
- `itemSlice`: `approveReturn` restocks through the same `restock` helper as `cancelShipment`, so part 1's variant-label check applies.
- `returns.ts` (pure):
  - `RETURN_WINDOW_MS` (14 days, real time) and `RETURN_REASONS`.
  - `firstDeliveredAt`: a decline neither moves "Delivered <time>" nor reopens the window.
  - `returnClosesAt`, `canRequestReturn` and `canBuyerCancel`.
- Thunks:
  - `buyerCancelShipment` and `requestShipmentReturn` (the buyer's own order only; the note is trimmed, an empty one is left out, and one over 200 characters is refused with nothing dispatched).
  - `approveShipmentReturn` and `declineShipmentReturn` (the active store only; the note must be 5 to 200 characters after trimming).
  - The cancel and approve lines come from `restockLinesOf`. The seller's cancel now logs `by: "seller"`.
- `countsAsSale` (false for cancelled and returned) replaces the "not cancelled" checks in `countUnitsSold` (so `selectUnitsSoldByItem` and `unitsSoldByItem`) and in `storeStats`' `sold()` (so `storeFigures`, `topProducts` and the customers' totals and top items). The buyer's `orderTotals` still drops only cancelled shipments.
- `shipmentText`: Return requested (waiting for the store), Returned (when it was approved), the decline's note under "Delivered <first delivery>", and "You cancelled these items".
- Seller centre:
  - A Returns tab (return-requested, returned) between Delivered and Cancelled. Delivered now holds only delivered.
  - `storeTodo.returns`, shown on the dashboard as "Return requests" (muted at 0).
  - `SellerOrderPage` has a Return section (reason, quoted note, time, the answer), "Approve return" (a confirm dialog) and "Decline return" (`DeclineReturnDialog`). A delivery after a request reads "Return declined" in the history.
- Buyer `OrderPage`: after each card's Delivery line, next to Buy again:
  - "Cancel these items" opens a confirm dialog.
  - "Request a return" and "Return by <day>" open `ReturnDialog` (a reason radio group and an optional note of up to 200 characters).
  - Otherwise, "Returns closed <day>" once the window is past.
  - The dialogs stay open if the shipment moves on, and the refused thunk's toast says why. There is no new clock.
- `FocusFirstError` focuses the first radio when a radio group is the first field in error.

**Check:**
- RED for the pure tests: 20 tests failed, and `returns.test.ts` failed to import. RED for the thunk and page tests: 20 failed.
- These passed before the code, because they assert what earlier phases already did:
  - the persist tests (old saves and the new fields);
  - "nothing moves a return on its own";
  - "return-requested still counts";
  - `orderTotals` keeping a returned shipment.
- The Returns-tab page tests passed once the Step 3 tab change landed, before the page work.
- `npm test` (811 tests), `npm run lint` (max-warnings 0) and `npm run build` pass. The only stderr is the known Emotion "already loaded" warning.

Browser checks not run, at 360 px and 1280 px:
1. As Ahmed, cancel A-10013. As Mona, it sits under Cancelled, with the stock back.
2. As Ahmed, ask to return A-10007. As Karim, it shows in Returns and under "Return requests 1" on the dashboard. Decline it with a note. As Ahmed, the note shows and the button is gone.
3. Buy a Carry Co. item, ship it as Karim, wait 30 s and ask to return it. Approve it as Karim: the dashboard revenue drops by its total.

**Changed by hand:** —

## 34. Reviews and ratings: stars after delivery, one locking seller reply, rating sort and filter (Claude Code)

**Prompt:** Implement Phase F part 2, Task 24 (spec task 24): one review per item per delivered shipment, stars 1 to 5 and optional text, editable until the store's one public reply locks it. Ratings show on the product page, the cards, the store page and both order pages, with a "Customer rating" sort and a rating filter on the listings.

**Changes**
- Types: `Review` and `RatingSummary`. `SeedData` gains `reviews`.
- `reviewsSlice` (the source of truth; reset rebuilds `buildSeed(now).reviews`):
  - `reviewAdded` is a no-op when the shipment already has a review of that item.
  - `reviewEdited` and `reviewReplied` are no-ops once there is a reply.
  - Times come in the payload.
- `ordersSlice` listens for `reviewAdded` and writes `reviewId` on every line of that item in the shipment (each variant). Nothing reads it to decide anything.
- `reviews.ts` (pure):
  - `REVIEW_TEXT_MAX` (500) and the reply's 2 to 500.
  - `summarizeRatings` (average to one decimal) and `NO_RATING`.
  - `ratingText` ("4.5 out of 5 (2 reviews)", "No reviews yet") and `ratingLabel` ("Rated 4.3 out of 5 from 3 reviews").
  - `canReviewShipment`: effective delivered, return-requested or returned.
  - `reviewForLine` and `isFirstLineOfItem`, which the selector and both order pages share.
- `reviewActions.ts`. Each thunk returns `null` or `false` without dispatching when a check fails.
  - `submitReview`: the active buyer's order, a line of that item in the shipment, reviewable, no review yet, whole stars 1 to 5, trimmed text of up to 500 characters. The id is `rev-` + uuid and `authorName` is the account name.
  - `editReview`: the author only, no reply yet, the same stars and text checks.
  - `replyToReview`: the active store's review, no reply yet, 2 to 500 characters after trimming.
- Selectors: `selectReviews`, `selectReviewsForItem` (newest first), `selectReviewForLine`, `selectRatingsByItem` (rated items only) and `selectRatingsByStore`.
- Seed: `seedReviews.ts` holds the eight seed reviews, two of them with replies. `createdAt` is `placedAt` + 2 days and a reply is `placedAt` + 3 days. `buildSeed` writes each line's `reviewId`. Prices, stock, totals and revenue are unchanged.
- Persist: `reviews` is saved and watched by reference. A save without it loads as `reviews: []` and keeps the visitor's data; one whose `reviews` isn't an array is dropped. The five original keys are still required, and `VERSION` stays 2.
- Listing:
  - `SortId` gains `"rating"` ("Customer rating", last). It sorts by average, then count, with unrated items last, and ties by name then id.
  - `ListingQuery.minRating` (`?rating=4|3`, anything else `null`) is written last, counted by `activeFilterCount` and dropped by `clearFilters`.
  - `ListingContext.ratings`. The filter runs last, so the facet counts apply it.
  - `FilterPanel` has a "Customer rating" radio group (Any rating, 4 stars & up, 3 stars & up) between Store and Availability. `FilterChips` labels its chip with the option's label. The phone sheet's draft carries it through `FilterPanel`, so `FilterSheet` needed no change.
- Components in `src/components/reviews/`:
  - `StarRating`: `role="img"`, the MUI Star, StarHalf and StarBorder icons in `color.yellow`, to the nearest half.
  - `StarInput`: the "Your rating" radio group, "1 star" to "5 stars".
  - `RatingLine`: the long form is stars plus `ratingText`. The short form is one star and "4.3 (3)", labelled with `ratingLabel`, and renders nothing at 0 reviews.
  - `ReviewList`: stars, the account name, the day, the text and "Reply from <store>".
  - `ReviewDialog` and `ReplyDialog`: Formik and yup in `AppDialog`, with `FocusFirstError`.
- Pages:
  - `BuyCard` (through a new `meta` slot on `ProductCard`) and `StoreCard` show the short rating under the name.
  - `Product` shows the long rating under the name. A "Customer reviews" section (h3) sits before "More from", with an empty text when there are none.
  - `StorePage` shows the long rating under the tagline.
- Buyer `OrderPage`: on the first line of each item of a reviewable shipment:
  - With no review: "Write a review".
  - With a review: "Your review", its stars and text, then "Edit review", or "<store> replied, so this review is locked." once replied.
  - The toasts are "Thanks, your review is posted." and "Review updated". The buttons are described by the line's name (`LineName` gained `nameId`). After a first post, focus moves to the new "Edit review".
- `SellerOrderPage`: each reviewed line shows the review and, while it has no reply, "Reply" (`ReplyDialog`, "Reply posted"). The focus-after-move code is now a shared `refocus`, so after a reply focus lands on the order heading.

**Check:**
- RED for the pure, slice and persist tests (`npx vitest run src/features src/app src/seed`): 10 failed, and `reviews.test.ts` and `applyListing.test.ts` failed to import.
- RED for the page tests: 17 failed. One new test already passed, because it only asserts that an unrated card has no rating.
- `npm test` (847 tests), `npm run lint` (max-warnings 0) and `npm run build` pass. The only stderr is the known Emotion "already loaded" warning.

Browser checks not run, at 360 px and 1280 px:
1. The rating sort and the 4-stars filter on `/search`.
2. As Ahmed, review the phone case. As Youssef, reply on A-10004. As Ahmed, "Edit review" is gone.
3. The product page shows the new average.
4. Reset demo data brings back the eight seed reviews.

**Changed by hand:** —

## 35. Sales chart: revenue per day on the seller dashboard (Claude Code)

**Prompt:** Implement Phase F part 2, Task 25 (spec task 25): a revenue-per-day chart on the seller dashboard that follows the period, drawn as hand-written SVG with a table fallback, and adds up to the Revenue tile.

**Changes**
- `src/features/salesChart.ts` (new, pure):
  - `dayKey` gives a calendar day in a time zone. `revenueByDay` returns one entry per day from `dayKey(from)` to `dayKey(to)`, zeros included, stepping UTC dates so DST can't skip or repeat a day.
  - Money is `shipmentTotal`, and cancelled and returned shipments are left out (`countsAsSale`), so the bars sum to the Revenue tile.
  - `salesChartRange`: 7 and 30 days use `periodRange`; All time starts at the first order (7 days with none); Today is `null`. `SALES_CHART_CAPTION` holds the captions.
- `SalesChart.tsx` (new): a `<figure>` with an `aria-hidden` SVG (`preserveAspectRatio="none"`, 160 px tall, square bars in `color.primary`, a 1-unit `bg2` stub on empty days, a `<title>` per bar), HTML axis and day labels, a `<figcaption>` and a visually hidden Day / Revenue / Orders table.
- `DashboardPage`: a "Sales by day" section after the figure tiles. On Today it shows "Sales by day show for 7 days, 30 days and All time." instead.
- Tests: `salesChart.test.ts` (days, sums, exclusions, time zones, DST, Hearth Lane) and three dashboard page tests. The page tests pin sums only, because row counts depend on the machine's time zone.

**Check:**
- RED: `npx vitest run src/features/__tests__/salesChart.test.ts src/pages/Seller/Dashboard` failed (`salesChart.test.ts` could not import the missing module, and 3 page tests failed on the missing figure).
- GREEN: the same command, 21 tests pass. `npm test` (861 tests), `npm run lint` (max-warnings 0) and `npm run build` pass.

Browser checks not run, at 360 px and 1280 px, light and dark, as Mona:
1. 7 days shows 8 bars, today's the tallest but one.
2. Hovering a bar shows its title.
3. All time starts at the first order.
4. Today shows the note.
5. Cancel A-10013: today's bar drops to $129.
6. axe on `/seller` reports nothing new.

**Changed by hand:** —

## 36. Notifications bell for buyers and sellers (Claude Code)

**Prompt:** Implement Phase F part 2, Task 26 (spec task 26): a notifications bell in both headers, derived from order history, with an unread count per account that opening the bell clears.

**Changes**
- `src/features/notifications.ts` (new, pure): `notificationsFor` reads each shipment's `effectiveHistory`, so a timer delivery shows once it lands and never before. It returns the newest 20, newest first, ties by id. `unreadCount` counts events strictly after `notificationsSeenAt`.
  - Buyers: shipped, delivered, return approved (`returned`) and return declined (a `delivered` right after `return-requested`).
  - Sellers, for their own store's shipments: "New order" (the first event), "Return requested", and a cancel with `by: "buyer"`. Seller texts name the order number only.
  - Packed, the buyer's own cancel and the buyer's own placing are not events for the buyer. A store cancel (`by` not "buyer", including older cancels with none) tells the buyer "<store> cancelled <items>" (review fix; the seed has no cancelled shipments, so its unread counts don't move).
- `accountsSlice`: `markNotificationsSeen({ accountId, at })` moves `notificationsSeenAt` forward only. An unknown id leaves the state as it was.
- `NotificationBell.tsx` (new): renders only while the mode has a signed-in account. It has a square badge ("9+" above 9) and the label "Notifications, N unread".
  - It runs `useNow` only while a buyer's parcel is on a timer.
  - Opening it dispatches `markNotificationsSeen` with `Date.now()` and keeps the old seen time, so those items stay "New" until the menu closes.
- `NotificationList.tsx` (new, lazy, prefetched with `whenIdle`): an MUI `Menu` whose paper carries the mode class, with radius 0, `--shadow-2`, 60vh and `min(360px, 92vw)`.
  - Each item links to its order and shows its time.
  - With nothing to show, it has a disabled "No notifications yet" item.
  - Focus goes back to the bell by hand (`useReturnFocus`), as in the account menu.
- `BuyerHeader` and `SellerHeader`: the bell sits just left of the mode switch at both widths.
- Seed: buyers' `notificationsSeenAt` is now − 7 days and sellers' now − 36 h. A first visit shows Ahmed 2 unread, Omar 3, Nour 1, Mona 2, Karim 1, Youssef 1 and Laila 1.
- Tests: `notifications.test.ts` (10), one added to `buildSeed.test.ts`, and `NotificationBell.test.tsx` (6).

**Check:**
- RED: `npx vitest run src/features src/seed` failed: `notifications.test.ts` and `buildSeed.test.ts` could not import the missing module. `npx vitest run src/components/header/__tests__/NotificationBell.test.tsx` failed 5 of 6. The guest test passed, as it only asserts that no bell exists.
- GREEN: both commands pass. As a check, a bell whose clock always runs fails the "count rises" test, which proves that test catches a clock that never stops.
- `npm test` (878 tests), `npm run lint` (max-warnings 0) and `npm run build` pass. The only stderr is the known Emotion "already loaded" warning.
- Chunk check on the built `index.html`: none of the 41 files `/` modulepreloads contains `MuiMenu`, `MuiPopover` or `MuiModal`, and `NotificationList` is its own chunk (2.28 kB, 1.20 kB gzip).

Browser checks not run, at 360 px and 1280 px:
1. As Ahmed: 2 unread. Open the bell, close it, refresh: still read.
2. Buy as Ahmed, then switch to Tick & Tock: Mona's bell says "New order A-10014".
3. Ship it, then switch back: Ahmed's bell gains "shipped", and about 30 s later "was delivered".
4. At 360 px, nothing scrolls sideways with the bell in the row.

**Changed by hand:** —

## 37. Guided demo tour: "Try the whole flow" (Claude Code)

**Prompt:** Implement Phase F part 2, Task 27 (spec task 27): a guided demo tour. A card on the store home invites the visitor to buy from Tick & Tock, ship it as the store and watch it arrive. A panel follows the steps in both modes, detected from the state and the page, and never acts for the visitor.

**Changes**
- `SessionState.tour?: TourState` (new type in `types.ts`): `{ status: "active", startedAt }`, `"done"` or `"hidden"`. Absent means never started. It is saved with the session, needs no `VERSION` bump, and Reset demo data drops it with the rest of the session.
- `sessionSlice`: `startTour({ at })`, `endTour({ completed })` (done, or removed), `hideTourCard()` and `showTourCard()` (removes a hidden or done tour, leaves an active one). The time comes in the payload.
- `src/features/tour.ts` (new, pure): `tourProgress(state, pathname, now)` returns `null` unless a tour is active.
  - The tour order is the newest order placed since the tour started with a Tick & Tock shipment that `countsAsSale`. Any buyer's counts.
  - Five checks: buy, switch (Mona on a seller page, and an order exists, so a visitor already on the seller side doesn't tick Buy), ship (shipped or later, read with `effectiveStatus`), back (the order's buyer in buyer mode), arrive (delivered and on that order's page).
  - A step is done when its own check or any later one passes. The ship and arrive texts name the order number, and say "the order" before there is one, with no link.
- `runAutoShip` passes Tick & Tock with `autoShip: false` to `autoShipStep` while a tour is active, so Auto-ship can't ship the tour order first.
- `ROUTES.tour = "/?tour=1"`.
- `TourCard` (new): a section after the hero on `Home`, with `bg1`, a 4 px left bar in the mode colour, radius 0 and `--shadow-1`.
  - Before a tour: the intro, the 5 steps, "Start the tour" and "Hide the tour".
  - After one: "You've seen the whole flow." with "Run it again".
  - Starting moves focus to the panel. Hiding moves it to `main`.
- `TourPanel` (new): `<aside aria-label="Guided tour">`, rendered by `Layout` after the footer only while a tour is active, with the mode's class.
  - It shows "Tour: step N of 5", the steps (a check and "(done)" for screen readers, `aria-current="step"` on the current one), the hint and link, the Auto-ship note and "End tour". When complete, it shows the finish text and "Close".
  - Wide: fixed at bottom and right 16 px, 320 px wide, radius 0, `--shadow-2`. While it shows, `Layout` adds a `touring` class (wide only) with 336 px of bottom padding, so the footer scrolls clear of it (review fix).
  - Phones: a collapsed button "Tour, step N of 5" at right 16 px and bottom 80 px, clear of the sticky "Filter and sort". It opens into a full-width panel along the bottom.
  - Once the tour is complete, the finish text stays until Close, even after the visitor leaves the order page or switches modes.
    - The latch is kept in module memory, keyed by the tour's `startedAt`, because switching modes swaps the layout and the panel with it.
    - It isn't saved, so a reload drops it. A new tour starts unfinished.
  - `useNow(true)` drives the arrive step. `tourProgress` is memoised on the session, orders, path and clock.
- `Home` reads `?tour=1`: it dispatches `showTourCard()`, removes the param with `replace`, and focuses the card's h2 in the next render. Phase D's `useRouteFocus` records its starting focus before that, so its no-steal guard keeps the card's heading.
- `Layout` footer: "Try the whole flow" is the first link in the Help column, and is also in the buyer phone row. The seller footer doesn't have it.
- Tests:
  - `tour.test.ts` (9) is new.
  - Added: `session.test.ts` (4), `fulfilmentActions.test.ts` (1), `persist.test.ts` (2) and `Layout.test.tsx` (2).
  - New: `TourCard.test.tsx` (11, three of them from another page through `RouterIndex`) and `TourPanel.test.tsx` (8).

**Check:**
- RED: `npx vitest run src/features src/app` failed.
  - `tour.test.ts` could not import the missing module.
  - The 4 new session tests failed: the action creators didn't exist.
  - The Auto-ship test returned 2 instead of 1.
  - The two persist tests passed already: the session is saved as a whole, so a tour round-trips without code.
- RED: `npx vitest run src/components/tour src/layout src/pages/Buy/__tests__/Home.test.tsx` failed 17 tests. Two tests passed already, because they only assert that nothing renders: "an active or hidden tour has no card" and "no tour, no panel".
- GREEN: both commands pass.
- As a check, focusing the card's h2 in the same effect that reads `?tour=1` fails the "from another page" tests: `useRouteFocus` moves focus to the hero's heading. This proves those tests catch the race.
- RED (review fix): "the finish text stays until Close, in either mode" failed. Off the order page, the panel went back to a step instead of the finish text. "a new tour starts unfinished" passed before the latch existed and guards its reset.
- `.gitignore` gains `*.tsbuildinfo`.
- `npm test` (915 tests), `npm run lint` (max-warnings 0) and `npm run build` pass. The only stderr is the known Emotion "already loaded" warning.

Browser checks not run, at 360 px and 1280 px, from Reset demo data:
1. Start the tour.
2. Log in as Ahmed, buy a Tick & Tock watch, and wait 60 s: it stays Placed.
3. Switch to selling, pick Tick & Tock, then pack and ship it.
4. Switch to shopping and open the order: it arrives about 30 s later, and the panel shows the finish text.
5. Close the panel and hide the card. The footer's "Try the whole flow" brings it back.
6. Nothing scrolls sideways at 360 px, with the panel open or collapsed.

**Changed by hand:** —

## 38. Two tabs stay in step (Claude Code)

**Prompt:** Implement Phase G, Task 1: two-tab safety. Each open tab saves to the same localStorage key and runs its own Auto-ship timer. Load another tab's save into this tab, and run Auto-ship only in the visible tab.

**Changes**
- `src/app/persist.ts`: `parseSaved(raw)` (new, exported) turns a saved string into the six persisted slices, or `undefined` when it's broken or from an older version. `loadState` now uses it, so the checks live in one place.
  - A malformed `session.tour` (not `{ status: "active", startedAt: number }`, `{ status: "done" }` or `{ status: "hidden" }`) is dropped, and the rest of the save is kept.
- `src/app/hydrate.ts` (new): `hydrateFromStorage(state)`, type `app/hydrateFromStorage`.
- `accountsSlice`, `sessionSlice`, `storesSlice`, `itemSlice`, `ordersSlice` and `reviewsSlice` replace their state with the payload's on `hydrateFromStorage`. `reviews` falls back to `[]`. `notification` doesn't listen, so a showing message stays.
- `src/app/crossTab.ts` (new): `startCrossTabSync(store)` listens for `storage` on `window` and returns the unsubscribe.
  - It ignores other keys and saves `parseSaved` rejects, and dispatches `hydrateFromStorage` for a valid one.
  - A `null` value (Reset demo data in another tab) was first ignored, so a stale tab kept its state and its next save put the old data back. Fixed in the final review: a cleared key (or `event.key === null`, `localStorage.clear()` elsewhere) now dispatches `resetDemoData()` here too, only if storage is still empty. The reset listener clears an already empty key, so nothing is written back and the tabs don't ping-pong. README note updated.
- `src/app/store.ts`: the app's store calls `startCrossTabSync(store)` once. The persist listener skips `hydrateFromStorage`, so two tabs never save back and forth.
- `src/app/autoShip.ts`: a tick returns early unless `document.visibilityState` is "visible". A hidden tab gets the visible tab's moves through storage, and catches up, with backfilled times, when shown again.
- Tests: `crossTab.test.ts` (6) is new. Added: `autoShip.test.ts` (1) and `persist.test.ts` (3).
  - "hydrate does not save" uses a fresh copy of the app's store (`vi.resetModules`), the only store that saves, with `saveState` watched through `vi.mock`.

**Check:**
- RED: `npx vitest run src/app/__tests__` failed. `crossTab.test.ts` could not import the missing module. "pauses while hidden" read `shipped` where it expected `placed`. The malformed-tour test kept the bad tour, and `parseSaved` was not a function.
- RED: with everything but the listener's `hydrateFromStorage` check in place, "hydrate does not save" failed with 1 call to `saveState`. This proves the test catches the save loop.
- GREEN: `npx vitest run src/app/__tests__` passes (25 tests).
- `npm test` (928 tests), `npm run lint` (max-warnings 0) and `npm run build` pass. The only stderr is the known Emotion "already loaded" warning.

Browser checks not run, with two windows side by side:
1. Open the app in two windows side by side.
2. Place an order as Ahmed in A.
3. B's Orders page shows it without a refresh.
4. In B, switch to Tick & Tock and mark it packed. A's order page shows "Being packed by Tick & Tock".
5. Leave A in front and B hidden for a minute. Only one tab moves Auto-ship orders, and nothing jumps back.

**Changed by hand:** —

## 39. Marketplace check: axe, Lighthouse, 360 px, README (Claude Code)

**Prompt:** Implement Phase G, Task 2: run axe (light and dark) on every route and overlay, Lighthouse (mobile) on four pages, the 360 px pass with long names, and the storage-full check. Fix what they find at its source, handle the carried-over review items, and rewrite the README.

**Changes**
- Accessibility, from axe 4.14 (production build, Chrome headless, 1280 and 360 px, light and dark, 25 routes and 9 overlays):
  - The visible text is now part of each control's name (WCAG 2.5.3):
    - The account button is named by its own text, which is visually hidden on phones and narrow screens. It has no aria-label.
    - The header's Cart and Saved links put the word before the badge in the code and draw it after (`row-reverse`), so the screen reads "Cart 1", as in "Cart, 1 items".
    - The seller bar's Orders link has a space between "Orders" and its badge.
    - On phones the mode switch is named "Sell, switch to selling" (and "Shop, switch to shopping").
    - On Pick your store, the button holds just the store name and stretches over the card. The tagline and product count are still its description.
  - New token `color.onRed` (`--color-on-red`) for text on the red: the darkest Gruvbox background in dark mode (4.8:1, up from 4.3:1). It's used by the "% off" badge, the Sold out tags on cards and the product page, the seller's Late chip and the error page's icon. MUI's error `contrastText` comes from the same palette entry.
  - In the phone menu, the link colour rule now skips buttons. The mode switch there was drawn in the menu's text colour on its own accent (1.7:1 light, 2:1 dark).
  - The header search and the Orders and Products page searches are named landmarks ("Search A-Store", "Search orders and products", "Search orders", "Search products").
  - The saved heart's red is on the heart (and the labelled button's border) only, not its text.
  - The red outlined buttons outside the 9b Remove set keep their red outline, with text in the page's colour. A shared `.error-outline` class in `GlobalStyle` does this; disabled buttons keep MUI's own look.
    - The buttons: "Cancel order" and "Decline return" (seller order page), "Cancel these items" (buyer order page), "Delete drafts" (product list bulk bar) and "Reset demo data" (error page).
    - Dark mode is now 9.6-10.8:1, up from 3.8-4.3:1. Light mode is 8.5-10.2:1.
  - The product list's Draft chip keeps its yellow border, with text in the page's colour. The light yellow text failed contrast; axe only found it once a draft existed, since the seed has none.
- 360 px: the store page's colour band (a store without a banner) was 391 px wide. Its padding now stays inside the width.
- Storage: the storage-full warning waits for the current step to finish. The product form's "… added" message used to replace it in the same step, so it was never seen.
- Carried over from the Phase F reviews:
  - `StarInput` sets `aria-invalid` on the radio group while it shows an error.
  - The filter panel's Category and Customer rating are named once, by the radio group. They used to be named by both a fieldset legend and the group.
  - The product page's labelled Save button always reads "Save". The filled heart and the pressed state show that it's saved, so the visible word stays in the name.
  - Product form: each "Remove option" button names its option ("Remove option Size", or "Remove option 1" while unnamed). The too-many-variants and no-stock messages are in `FocusFirstError`'s order (`data-error-for`, `tabIndex -1`), so a failed save focuses them when no field comes first.
  - On Saved, unsaving moves focus to the heart that takes the card's place, or to the heading when none are left.
  - The order page focuses "Edit review" by its id, not by `querySelector("button")`.
  - The bell keeps its "New" tags until the menu has faded out (`onExited`).
  - `TourPanel` loads only while a tour runs (`tourPanelLoader.ts`). The card leaves a focus request that the panel takes once it has mounted. `TOUR_PANEL_FOCUS_ID` moved to `features/tour.ts`.
  - The seller order page loads its three form dialogs on first use: Ship, Decline return and Reply. The `/seller/orders/*` first-load code went from 115 to 69 KiB gzipped.
  - `salesChart`'s `dayKey` keeps one `Intl.DateTimeFormat` per time zone, and the all-time range uses `reduce` instead of `Math.min(...spread)`.
  - Seller orders: a clicked tab is always written to the address (`sellerOrdersLink(…, { keepTab })`). A click on To pack followed by a search used to land on All.
- Performance: `whenIdle` waits 1 s after the load event before its idle callback. The prefetches (menus, the other mode's pages, the animation code) used to start before a lazy page's first paint and its fonts, which pushed the simulated LCP on `/seller` up to 4.1 s.
- README: the two modes and the switch, the demo accounts, the guided tour, the test cards (including the declined one), the open-tabs note from Task 1, and the commands. The links to the classic version and this log are kept.
- Tests:
  - New: `storageFull.test.ts` (2) and `whenIdle.test.ts` (1).
  - Added: OrderPage (aria-invalid), Saved (focus), NotificationBell (New during the fade-out), SellerOrdersPage (clicked tab, search landmarks), sellerOrders (keepTab), ProductFormPage (message focus ×2, Remove option names) and Search (one group name ×2).
  - Updated for the new names: SaveButton, ModeSwitch, RequireSeller and the phone header tests.
  - Checkout's `settle()` waits 1 050 ms instead of 250 ms, so the animation code still loads inside `act`.

**Check:**
- RED, before the fixes: 13 tests failed for the expected reasons.
  - The bell's "New" tags were gone during the fade-out, and Saved left focus on the body.
  - Search found the fieldsets, and the To pack tab wasn't in the address.
  - The labelled Save button read "Saved", and the star group had no `aria-invalid`.
  - The variant messages weren't focused, and the "Remove option …" names didn't exist.
- RED: `storageFull.test.ts` (2) read "Product added" where the warning should be, and `whenIdle.test.ts` resolved after 200 ms. GREEN after the fixes.
- `npm test` (934 tests), `npm run lint` (max-warnings 0) and `npm run build` pass. The only stderr is the known Emotion "already loaded" warning.
- axe: no violations except these two:
  - The known 9b red Remove buttons in dark mode: "Remove" on addresses, cards and the product picture, and the outlined red "Remove option" button in the product form's variants editor (3.8:1). The last one is left unstyled on purpose, as part of the same allowed gap.
  - `region` (best practice, not WCAG) on the open account and bell menus. MUI renders a menu popup outside the page's landmarks, and wrapping it in one would be wrong ARIA.
- 360 px: `scrollWidth` is 360 on every route and overlay, in both themes. The long names wrap or truncate and stay on screen: a buyer "Alexandria-Maryam", and a store "The Extremely Long Store Name Co" (the form's 32-character limit, which turns down the brief's 33-character "…Co.") then renamed to "The Extremely Long Store Name Co." in storage. This covers the header, the menus, the phone menu, the account pages, the store page, the dashboard, the login dialog and Pick your store.
- Lighthouse 13.8, mobile, simulated throttling, fresh profile, on `vite preview` (Performance / Accessibility / Best Practices / SEO; 3 runs each, the same every run):

  | Page | Performance | Accessibility | Best Practices | SEO |
  | --- | --- | --- | --- | --- |
  | `/` | 96 | 100 | 100 | 100 |
  | `/c/watches` | 95 | 100 | 100 | 100 |
  | `/p/item-tt-smart-watch` | 97 | 100 | 100 | 100 |
  | `/seller` | 91 | 100 | 100 | 100 |

  Before the `whenIdle` change: 94, 95, 94 and 87 (the base commit's `/seller` measured 87-91).
- Storage: a new store added products with 4000 × 3000 JPEGs (about 0.9 MB each) through the product form. Busy test pictures were used, about 300 K characters each once stored at 960 px.
  - The warning showed once, on the 18th upload, and the app kept working: later products were listed but not saved.
  - Reset demo data brought back the four stores, and the warning showed again in the same visit.
  - It didn't show before about 15 uploads, so `readImage.ts` stays at 960 px.
- Tour panel at 1024 and 1280 px with the finish text showing, scrolled to the bottom: the panel is 314 px tall and clears "Reset demo data" by 82 px. No change needed.

Not run: the two-window hand checks from entry 38.

**Changed by hand:** —

## 40. Two tabs keep each other's changes (Claude Code)

**Prompt:** Implement the Phase G follow-ups, Task 1: merge another tab's save slice by slice, so two tabs changing things in the same half second, or a tab whose saves fail (storage full), don't lose their changes. Also stop the fresh-store tests' storage listener and clear the storage-full warning's timer on Reset.

**Changes**
- `src/app/syncMerge.ts` (new): `SliceKey`, `SLICE_KEYS` (the six saved slices), `SyncBase` and `mergeIncoming(local, base, incoming)`. The rule: a slice this tab hasn't changed since `base` (same reference) takes the other tab's; a slice only this tab changed (the other tab's equals `base` as JSON) is kept and listed in `keptLocal`; a slice both changed takes the other tab's, so the later save wins as before.
- `src/app/crossTab.ts`: `startCrossTabSync(store, saveNow)` keeps `base`, the slices as this tab last saved or read them. It dispatches `hydrateFromStorage(merged)`, then sets `base` to the incoming save and calls `saveNow()` once when a slice was kept. A cross-tab Reset sets `base` to the reset state. It returns `{ stop, markSaved }` instead of a bare unsubscribe.
- `src/app/store.ts`:
  - The throttled save calls `markSaved(state)` only when `saveState` returns `true`, so with storage full this tab's changes still count as unsaved and survive another tab's save.
  - The sync's `saveNow` is the throttled save. `stopCrossTabSync` is exported. `PERSISTED_KEYS` gives way to `SLICE_KEYS`.
  - The storage-full warning's timer is kept and cleared on Reset demo data.
- `hydrateFromStorage` and the six slice reducers are unchanged: a kept slice arrives as the same reference.
- README: the open-tabs note says what happens when two tabs change things at once.
- Tests:
  - New: `syncMerge.test.ts` (3).
  - `crossTab.test.ts`: 7 new tests in "two tabs changing things at once": an unsaved change kept and saved back, a slice both tabs changed not saved back, a kept change settling in one round, a saved slice not kept again (×2: the brief's save, and a seed-items save that only `markSaved` tells apart), the save after a cross-tab Reset merged against the seed, and storage full keeping the unsaved change.
  - `crossTab.test.ts` (existing): `startCrossTabSync(store).stop`. The fresh app stores call `stopCrossTabSync` in `afterEach`, and the module-level app store that `setupStore`'s import loads is stopped once at the top, so each test hears only the tabs it starts. "A storage event replaces the persisted slices" still holds as written: that tab has no local changes.
  - `storageFull.test.ts`: "a Reset right after a failed save shows no storage warning" (new), and each fresh store's sync is stopped after its test.

**Check:**
- RED: `npx vitest run src/app/__tests__/syncMerge.test.ts` failed: `../syncMerge` did not exist.
- RED: `npx vitest run src/app/__tests__/crossTab.test.ts` failed all 17: the old return value has no `stop` or `markSaved`. The merge tests also read the local stock change as gone (12, expected 11), and the settle test's `saveNow` was never called. `storageFull.test.ts`: the new test read the storage-full warning after the Reset.
- GREEN: `npx vitest run src/app` passes (42 tests).
- Mutation checks: without the `base` update after a cross-tab Reset, the after-Reset test fails. Without `markSaved` updating `base`, the seed-items saved-slice test fails. Without the `clearTimeout`, the new storage-full test fails.
- `npm test` (949 tests), `npm run lint` (max-warnings 0) and `npm run build` pass. The only stderr is the known Emotion "already loaded" warning.

Not run: the two-window hand checks from entry 38.

**Changed by hand:** —

## 41. One tab runs Auto-ship (Claude Code)

**Prompt:** Implement the Phase G follow-ups, Task 2: with two visible windows, only one should run Auto-ship, so they don't each pick their own carrier and tracking number.

**Changes**
- `src/app/autoShip.ts`: exports `AUTO_SHIP_LOCK` and takes a third parameter `locks` (default `navigator.locks`, read safely so jsdom without it doesn't throw). A visible tab requests the lock with an `AbortSignal`; the holder runs Auto-ship at once (catch-up) and on every tick. A hidden tab releases the lock or aborts its queued request, and asks again when shown. `stop()` clears the interval, releases and removes the listener. An `AbortError` is swallowed; other errors go to `console.error`. With no `locks`, every visible tab ticks as before.
- README: the open-tabs note says only one visible window runs Auto-ship and the others follow through sync.
- Review fix: the held state (`holding`, `release`, `abort`) resets whenever the lock callback ends, even when the catch-up `run()` throws, so a tab that lost the lock never keeps ticking.
- `src/app/store.ts`: a tab that becomes hidden flushes its throttled save (next to the `pagehide` flush), so the tab taking over Auto-ship reads the latest orders.
- Tests: a fake `LockManager`; "with two tabs only the lock holder runs Auto-ship", "the other tab takes over when the running one stops" (B has not run before A stops), "a hidden tab gives the lock back and takes it again when shown", "a catch-up run that throws still gives the lock up"; `flushOnHide.test.ts` for the save on hide. The existing two tests cover the no-locks fallback.

**Check:**
- RED: `npx vitest run src/app/__tests__/autoShip.test.ts` with the old autoShip.ts: 2 failed (two-tab test: store B dispatched because locks was ignored; hidden-tab test: `AUTO_SHIP_LOCK` not exported). The takeover test passed on old code, so it was weak alone.
- GREEN: same command, 5 passed. `npm test`: 952 passed; lint and build pass.
- Review-fix wave: the throwing catch-up test failed before the fix (the first tab kept dispatching, 3 calls) and the hide test failed (1 save, expected 2); both pass after.

**Changed by hand:** —

## 42. Search landmark names, Saved focus, one hidden-text rule (Claude Code)

**Prompt:** Implement the Phase G follow-ups, Task 3: name the search landmarks apart from their searchboxes, keep the Saved page from moving focus on another tab's removal, and share the hidden-text CSS.

**Changes**
- Search landmarks: header `Site search` (buyer and seller), Products page `Product search`, Orders page `Order search`. The searchbox names are unchanged.
- `src/pages/Account/Saved.tsx`: tracks the card that holds focus (`focusedId`, set on focus, cleared when focus leaves the cards). Focus moves after a removal only when the removed card is the one that held it. `ProductCard`'s root carries `data-item-id` (BuyCard renders it).
- `src/styles/visuallyHidden.ts`: the hidden-text declarations, used by `.visually-hidden` in `GlobalStyle` and by `.cart-label` in `headerStyles`.
- Tests: landmark names (buyer and seller header, Products, Orders); "a card removed by another tab doesn't move focus"; the existing own-unsave test still covers the focus move.

**Check:**
- RED: `npx vitest run src/components/header src/pages/Seller/Products src/pages/Seller/Orders src/pages/Account` failed the 5 new or updated tests (old landmark names; Saved's focus moved to a heart).
- GREEN: same command passes. `npm test` (956 tests), `npm run lint` and `npm run build` pass.

**Changed by hand:** —

## 43. Retry lazy downloads once; tour focus belongs to its tour (Claude Code)

**Prompt:** Implement the Phase G follow-ups, Task 4: a lazy chunk that fails to download gets one retry, a failed tour panel must not break the page, and the tour panel's focus request must belong to the tour that asked.

**Changes**
- `src/utils/retryImport.ts`: `retryImport(load, waitMs = 1000)` calls `load`, waits and calls it once more on failure; a second failure rejects with the second error. Every production `lazy(...)` call (routes, dialogs, menus, forms) goes through it; idle prefetch calls of the same loaders stay unwrapped.
- `Layout.tsx`: the tour panel's `Suspense` sits in an `ErrorBoundary` with `fallback={null}`, so a panel that can't load just isn't shown instead of reaching the app error page.
- Tour focus: `requestTourPanelFocus(startedAt)` / `takeTourPanelFocus(startedAt)`. `TourCard.start` passes the tour's start time; the panel takes the request only for its own tour, and a taken or stale request is cleared.
- Tests: `retryImport.test.ts` (retry, give up, no retry on success), `tourPanelLoader.test.ts`, Layout "Start the tour moves focus to the panel once its code loads", and `LayoutTourFailure.test.tsx` (own file because React keeps a failed lazy panel for the rest of a file).

**Check:**
- RED (shown by stashing the source changes): `npx vitest run src/utils src/components/tour src/layout` failed 3 tests (a stale focus request taken by a later tour, a null tour taking one, the failing panel reaching the error page).
- GREEN: same command passes. `npm test`, `npm run lint` and `npm run build` pass. The failing-panel test uses fake timers and asserts the loader ran twice.

**Changed by hand:** —

## 44. Guided tour of the whole site, walked and finished (Claude Code)

**Prompt:** Replace the old "Try the whole flow" panel with a guided tour of both sides: grey out the page, light what to press, and explain it on a card. Then walk the whole tour in Chrome, fix what's found, and write the docs.

**Changes**
- The tour (`src/components/tour`, `src/features/tour`): steps in six parts, a spotlight with a card, **Fill form** for its forms, a finish card, and a popup that also opens from the compass, the phone's menu and `/?tour=1`. Its place has its own saved slice, and a Web Lock keeps it in one tab.
- Found by walking it: a page scrolled away from the lit part is brought back, while a card with nothing lit stays still (`useBackInSight.ts`); the card at the window's edge keeps its arrow; toasts keep off the arrow; an order number isn't cut in two at a line's end.
- `TourHost.tsx`: the focus goes back to where the visitor was after the popup, and to the page when the tour stops without them (a crash, another tab, a reset). A tour that can't be downloaded says so if the visitor asked for it.
- `tourTab.ts`: a page brought back by Back no longer takes the tour from a tab that has it, and waits 300 ms for one that's letting go.
- `useTourOffer.ts`: `/?tour=1` doesn't open the popup a second time if the visitor was quicker.
- `problems.ts`: when the lit button can't work (a search that misses the product, no address, a declined card), the card says what to fix and lights it instead.
- After the user tried it: the product page is one step, every card has Previous and a main button (Fill form, then Next), the left and right arrow keys work, nothing needs the keyboard, and the strip's blocks show the steps of the part (`useShownStep.ts`, `usePress.ts`, `useTourKeys.ts`, `lookBack.ts`). A draft, Cancel, a refused save, Exit with an unsaved price and a look back past checkout each have a way on (`problems.ts`, `TourWayOut.test.tsx`).
- README: "Guided tour" and "Your data and open tabs".

**Check:**
- RED: the tests for these fixes failed before them. The order number's line end has no test, as jsdom has no layout; it was checked in Chrome. GREEN: `npm test`, `npm run lint`, `npx tsc --noEmit` and `npm run build` pass.
- Chrome, start to finish as a guest: 1280, 390 and 320 px, dark and light; also with the keyboard only, with reduced motion, and with another store's product in the cart. Back, reload, Exit, Esc, a second tab, a reset from another tab and resizing were tried at steps in parts 1, 3 and 5.
- At 320 px the card covers part of the longest lit areas. Everything under it was reached by scrolling.
- Contrast: text on the card is at least 5.3:1, the light's outline 3.9:1 or more against the grey. Below that: the outline against the lit page in the light theme (1.49:1), and a Next that's switched off (1.83:1 light, 2.37:1 dark).

**Changed by hand:** —
