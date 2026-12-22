# Guided Tour Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** replace the old five-step tour panel with a spotlight tour that walks a visitor through both sides of the real site, following one product.

**Architecture:** the story is pure data and pure functions (`src/features/tour/`): a list of steps and `settleTour`, which reads the app's state and says which step the visitor is on. Pages only carry `data-tour` markers and register fillable forms. One lazy component above both layouts finds the marked element, greys out the rest and shows the card. The place is saved in a slice of its own; whether the tour is showing is never saved.

**Tech Stack:** React 18, TypeScript, Redux Toolkit 1.9, MUI 5.14, Emotion, Formik, Vitest + Testing Library, Chrome through the existing puppeteer scripts.

**Spec:** `docs/superpowers/specs/2026-12-23-guided-tour-design.md`. Read it with this plan. Step numbers (1.9, 5.3) are the spec's.

## Global Constraints

- No new dependency. Colours from `src/styles/tokens.ts`, paths from `ROUTES`, radius 0, hard shadows, both themes.
- Small fades and moves only. No sliding, flashing or boxes around buttons. No movement under reduced motion.
- Reducers never read the clock: the time comes in the payload.
- Saved data `VERSION` stays 2. Seed stores, products, orders and their numbers don't change.
- The tour never presses the site's buttons. It acts only on its own card's buttons: fill, change account, take me there.
- Card wording is short, plain English and uses the site's labels exactly.
- Tour store `store-tick-tock` (seller `acc-mona`), tour buyer `acc-ahmed`. Quiet time `3_600_000` ms. Missing-target wait `3_000` ms.
- Fill values are the table in the spec, word for word.
- No Claude or Anthropic attribution in commits. Never push.

## Review Focus

- **The visitor types a wrong value (price "abc") and presses Save:** the whole form lights up with its error reachable, and the step doesn't advance. (Task 5)
- **Another store's items are in the cart:** the order splits, and every lit part in the order belongs to Tick & Tock's shipment. (Tasks 3, 7)
- **A product of the same name from an earlier tour:** search, notifications and prices light this tour's product, by id. (Task 3)
- **The window is resized, or the phone's keyboard opens, during a step:** the light stays on its target and the card stays on screen. (Task 5)
- **The visitor uses their own large picture:** the step still ends, and the existing storage-full warning can be read above the grey. (Task 5)

## File Structure

| File | Responsibility |
|---|---|
| `src/features/tour/tourSlice.ts` | Saved place and answers; unsaved view state |
| `src/features/tour/steps.ts` | The steps in order: texts, trails, pages, endings |
| `src/features/tour/settle.ts` | Finds the tour's product and order; the "Never stuck" rules |
| `src/features/tour/fills.ts` | Fill values |
| `src/components/tour/tourForms.ts` | Registry where forms offer their fill |
| `src/components/tour/placement.ts` | Pure geometry: panels, card, arrow |
| `src/components/tour/useLitTarget.ts` | Finds and follows the lit element |
| `src/components/tour/TourSpotlight.tsx` | Grey, light, card, focus |
| `src/components/tour/TourDialog.tsx` | Popup and the button's dialog |
| `src/components/tour/TourHost.tsx` | Mounted in `RootApp`; decides what shows |
| `src/components/tour/tourTab.ts` | Only one tab shows the tour |

Removed: `src/features/tour.ts`, `src/components/tour/{TourCard.tsx,TourPanel.tsx,tourPanelLoader.ts}`, their tests, `LayoutTourFailure.test.tsx`.

Tasks 2, 3 and 4 don't depend on the look, so they can go ahead while the user is choosing in Task 1. Tasks 5 and 6 wait for the choice.

---

### Task 1: The look, picked by the user

**Files:** none in the project. A private artifact page, like the earlier option pages.

- [ ] **Step 1:** Build one page with working samples in the site's own colours, both sides and both themes: three card-and-arrow designs beside a lit button, with the real fade between two steps; three tour icons, each with three fill colours, placed in a copy of the real bar before the theme switch and using its hover (outline, fill, small move); and the popup.
- [ ] **Step 2:** Check it in Chrome: every hover, the fade frame by frame, 1280 and 390 px.
- [ ] **Step 3:** Give the user the link and wait for their pick. Write the picked values into this file under this task.

**Picked on 2026-12-23: card B (Signpost), icon 2 (compass), colour 3 (lime).**

**Tour button:** `BarIcon` with MUI `ExploreOutlined` over `Explore`. Fill `#b8bb26` in both themes (a `barFill.tour` / `color.fillTour` token beside the others). Hover or open: the icon fills and turns `rotate(40deg)`, 0.2s, none under reduced motion.

**Card B:**
- 300px wide; on phones 10px from each side. Background `color.bg`, text `color.fg`, no border, `--shadow-2`, radius 0. Body padding 14px 16px, text 15px/1.45, title 18px bold.
- Top strip in the side's colour (`color.primary`) with `color.bg` text, mono bold 13px, padding 7px 16px: "Part 3 of 6 · Ship it" on the left; on the right six small blocks, 12x6px with a 1px outline, filled up to the current part. The intro has no part number: no blocks.
- Actions: "Exit tour" as an underlined text button on the left; Next as the site's contained button on the right.
- Arrow: a 26x14px triangle. Pointing up it joins the strip, so it takes the side's colour; pointing down it joins the body, so it takes `color.bg`.
- 24px between the lit part and the card.

**Light:** a 3px outline in bright yellow `#fabd2f` in both themes, 5px clear of the lit part. Grey: `rgb(20 20 20 / 0.68)`.

**Between steps:** the hole fades to grey (0.13s), everything jumps to the new place while hidden, then the hole and the card fade back in (0.16s) with the card rising 4px. Nothing slides across the page. None of it under reduced motion.

**Popup:** the site's normal dialog. Start is the contained button, Later the outlined one, Don't show again an underlined text button.

---

### Task 2: Saved place, and the old tour out

**Files:**
- Create: `src/features/tour/tourSlice.ts`, `src/features/tour/__tests__/tourSlice.test.ts`
- Modify: `src/features/types.ts`, `src/seed/buildSeed.ts`, `src/app/{store,persist,crossTab,syncMerge}.ts`, `src/features/sessionSlice.ts`, `src/features/fulfilmentActions.ts`, `src/layout/Layout.tsx`, `src/pages/Buy/Home.tsx`
- Delete: the files listed under "Removed" above
- Test: `src/app/__tests__/{persist,crossTab,storageFull,syncMerge}.test.ts`, `src/features/__tests__/{session,fulfilmentActions}.test.ts`, `src/layout/__tests__/Layout.test.tsx`

**Interfaces — Produces:**

```ts
// types.ts (replaces the old TourState and session.tour)
export interface TourPlace {
  step: string;        // a TourStepId; checked against the list on load
  startedAt: number;
  itemId?: string;
  priceWas?: number;   // the product's price when it was first saved
  orderId?: string;
}
export interface TourState {
  place: TourPlace | null;
  isDone: boolean;
  isMuted: boolean;          // Don't show again
  quietSince: number | null; // last Later or Exit
}

// tourSlice.ts
export const NO_TOUR: TourState;  // null, false, false, null
export const QUIET_MS = 3_600_000;
export const FIRST_STEP = "intro-sides";
// saved slice "tour"
startTour({ at: number })            // new place at FIRST_STEP; clears quietSince
continueTour()                       // clears quietSince
setTourPlace(place: TourPlace)
finishTour()                         // isDone true, place null
quietTour({ at: number })            // Later and Exit; the place stays
muteTour()                           // the place stays
// unsaved slice "tourView"
type TourView = { dialog: "visit" | "button" | null; mode: "off" | "running" | "finished" };
openTourDialog("visit" | "button"); closeTourDialog(); showTour(); showTourFinish(); hideTour();
export const shouldOfferTour = (tour: TourState, now: number): boolean;

// SeedData and PersistedState gain `tour: TourState`; SLICE_KEYS gains "tour"
```

- [ ] **Step 1: Failing slice tests:** each action gives the state in its comment; `startTour` after `finishTour` keeps `isDone: true`; `shouldOfferTour` is true for `NO_TOUR`, false when done, false when muted, false at `quietSince + 3_599_999`, true at `quietSince + 3_600_000`; `resetDemoData` drops `place` and `quietSince` and keeps `isDone` and `isMuted`; `hydrateFromStorage` takes the payload's tour.
- [ ] **Step 2: Failing persistence tests:** a tour round-trips; a save without `tour` loads as `NO_TOUR` with everything else kept; an old `session.tour` in any of its shapes loads as `NO_TOUR` and is gone from the session; a malformed tour loads as `NO_TOUR`; `VERSION` is still 2. An unknown `step` is dropped in Task 3, which owns the list.
- [ ] **Step 3: Failing reset tests:** with `isDone` or `isMuted`, a reset leaves a save holding the seed and those flags; with neither, storage is empty as today; a second tab receiving the clear event and then the save event ends on the seed with the flags.
- [ ] **Step 4: Failing merge test:** tab A navigates (session changed) while tab B saves a new tour place: after the merge both changes are kept.
- [ ] **Step 5: Failing Auto-ship tests:** with a saved place whose `itemId` is in a waiting Tick & Tock shipment, that shipment never moves; another order's Tick & Tock shipment moves, and so does another store's shipment in the tour's order; with no place, nothing is held back.
- [ ] **Step 6:** Run `npx vitest run src/features src/app src/layout`. Expected: the new tests fail.
- [ ] **Step 7: Implement.** In the store's reset effect, after `clearState()`, call `saveState` and `sync.markSaved` when either flag is set, synchronously, so another tab never sees the key empty. In `runAutoShip`, filter the changes from `autoShipStep` rather than changing the stores. Match the shipment by the place's `itemId`, a `placedAt` at or after `startedAt`, and the tour store.
- [ ] **Step 8: Remove the old tour:** its files, the home card and its `?tour=1` effect, the `TourPanel` mount, the `.touring` class and padding, and the tests of those. Keep the footer links and their tests.
- [ ] **Step 9:** `npm test && npm run lint && npm run build`. Expected: all pass, and `grep -rn "touring\|TourPanel\|TourCard" src` finds nothing.
- [ ] **Step 10:** Commit: `Save the tour's place in its own slice and remove the old tour`.

---

### Task 3: The steps and the rules

**Files:**
- Create: `src/features/tour/{steps,settle,fills}.ts`, `src/features/tour/__tests__/{steps,settle}.test.ts`
- Modify: `src/app/persist.ts` (drop a place whose step isn't in the list), its test

**Interfaces — Consumes:** `TourPlace` (Task 2). **Produces:**

```ts
// steps.ts
export type TourStepId = /* the ids in the table below */;
export type TourSide = "seller" | "buyer";
export interface TourWorld {
  state: RootState;
  pathname: string;
  now: number;
  hasMarker: (name: string) => boolean; // on the screen now
}
export interface TourContext extends TourWorld {
  place: TourPlace; item: Item | null; order: Order | null; shipment: Shipment | null;
}
export interface TourStep {
  id: TourStepId;
  part: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  kind: "look" | "do" | "form";        // form: usable fields and Next
  title: string;
  text: (c: TourContext) => string;
  trail: (c: TourContext) => string[]; // markers, first to furthest; [] = centred card
  page?: (c: TourContext) => string;   // for Take me there
  account?: TourSide;                  // must be signed in as Mona / Ahmed
  needs?: "item" | "cart" | "order";
  isDone?: (c: TourContext) => boolean;
  isImpossible?: (c: TourContext) => boolean;
  isRequired?: true;                   // no Skip
  form?: { id: (c: TourContext) => string; fields: string[]; fill?: (c: TourContext) => Record<string, unknown> };
}
export const TOUR_PARTS: Record<1 | 2 | 3 | 4 | 5 | 6, string>;
export const TOUR_STEPS: TourStep[];
export const isTourStepId = (id: string): id is TourStepId;

// settle.ts
export const findTourItem = (state: RootState, place: TourPlace): Item | null;
export const findTourOrder = (state: RootState, place: TourPlace): { order: Order; shipment: Shipment } | null;
export interface Settled {
  place: TourPlace | null;                     // null: finished
  notice: "product-gone" | "cart-gone" | "order-gone" | null;
  account: TourSide | null;                    // the wrong one is signed in
}
export const settleTour = (place: TourPlace, world: TourWorld): Settled;
export const nextPlace = (place: TourPlace, world: TourWorld): Settled; // Next and Skip

// fills.ts
export const PRODUCT_FILL; // name, description, price "89", stockNum "12", image
export const tourSalePrice = (price: number): number;
```

Finding things:
- **Item:** `place.itemId` if set; otherwise the newest Tick & Tock item with `createdAt >= startedAt`. It must be active and in stock until there's an order. When first found, `settleTour` writes `itemId` and `priceWas`.
- **Order:** the newest by `acc-ahmed` with `placedAt >= startedAt` whose Tick & Tock shipment holds the item and isn't cancelled. Its id is written to the place.

Steps (`→` is the trail; phone sidebar trails start at `menu-button`):

| Spec | Id | Kind | Trail | Page | Needs / account | Done, or impossible (✕) |
|---|---|---|---|---|---|---|
| 0.1–0.3 | `intro-sides`, `intro-order`, `intro-plan` | look | none | | | |
| 1.1 | `to-seller` | do | `mode-switch` | seller | | on a seller page |
| 1.2 | `pick-store` | do | `pick-store:store-tick-tock` | seller | required | signed in as Mona |
| 1.3 | `todo` | look | `todo` | seller | seller | |
| 1.4 | `open-products` | do | `menu-button` → `nav:products` | sellerProducts | seller | on products or the new form |
| 1.5 | `add-product` | do | `add-product` | sellerProducts | seller | on the new form |
| 1.6 | `product-text` | form | `product-text` | sellerProductNew | seller | item exists |
| 1.7 | `product-price` | form | `product-price` | sellerProductNew | seller | item exists |
| 1.8 | `product-picture` | form | `product-picture` | sellerProductNew | seller | item exists |
| 1.9 | `product-save` | do | `product-save` | sellerProductNew | seller, required | item exists |
| 1.10 | `change-price` | do | `price:<item>` | sellerProducts | seller, item | price ≠ `priceWas` |
| 2.1 | `to-shop` | do | `mode-switch` | home | item | on a shop page |
| 2.2 | `log-in` | do | `account-button` → `menu-login` → `account:acc-ahmed` | home | item, required | signed in as Ahmed |
| 2.3 | `search` | do | `site-search` | home | buyer, item | on search with `product-card:<item>` on screen, or on its page |
| 2.4 | `open-product` | do | `product-card:<item>` | search(name) | buyer, item | on its page |
| 2.5 | `save-product` | do | `save-product` | product | buyer, item | in the wishlist |
| 2.6 | `add-to-cart` | do | `add-to-cart` | product | buyer, item, required | in the cart |
| 2.7 | `open-cart` | do | `cart-button` | cart | buyer, cart | on cart or checkout |
| 2.8 | `check-out` | do | `checkout-button` | cart | buyer, cart | on checkout |
| 2.9 | `address-payment` | look | `checkout-details` | checkout | buyer, cart | order exists |
| 2.10 | `place-order` | do | `place-order` | checkout | buyer, cart, required | order exists |
| 2.11 | `follow-order` | look | `tracker:<shipment>` | accountOrder | buyer, order | |
| 3.1 | `ship-to-seller` | do | `mode-switch` | seller | order | on a seller page |
| 3.2 | `new-order` | do | `bell` → `notification:<shipment>:new-order` | sellerOrder | seller, order | on its order page |
| 3.3 | `pack` | do | `mark-packed` | sellerOrder | seller, order, required | status past placed |
| 3.4 | `ship` | do | `mark-shipped` → `ship-form` | sellerOrder | seller, order, required | shipped or later |
| 4.1 | `see-sale` | do | `menu-button` → `nav:home` | seller | seller, order | on `/seller` |
| 4.2 | `sales` | look | `sales` | seller | seller, order | |
| 4.3 | `open-customers` | do | `menu-button` → `nav:customers` | sellerCustomers | seller, order | on Customers |
| 4.4 | `customer` | look | `customer:acc-ahmed` | sellerCustomers | seller, order | |
| 4.5 | `open-settings` | do | `menu-button` → `nav:store` | sellerStore | seller, order | on Store settings |
| 4.6 | `settings` | look | `store-running` | sellerStore | seller, order | |
| 5.1 | `arrive-to-shop` | do | `mode-switch` | home | order | on a shop page |
| 5.2 | `open-order` | do | `bell` → `notification:<shipment>:shipped` → `…:delivered` | accountOrder | buyer, order | on its order page |
| 5.3 | `arrive` | do | `tracker:<shipment>` | accountOrder | buyer, order | delivered or later |
| 5.4 | `review` | do | `write-review:<shipment>:<item>` → `review-form` | accountOrder | buyer, order | review exists |
| 5.5 | `ask-return` | do | `request-return:<shipment>` → `return-form` | accountOrder | buyer, order | return requested; ✕ `!canRequestReturn` |
| 6.1 | `return-to-seller` | do | `mode-switch` | seller | order | on a seller page; ✕ status isn't `return-requested` |
| 6.2 | `return-came` | do | `bell` → `notification:<shipment>:return-requested` | sellerOrder | seller, order | on its order page; ✕ as 6.1 |
| 6.3 | `approve-return` | do | `approve-return` → `approve-confirm` | sellerOrder | seller, order | returned; ✕ as 6.1 |

6.4 isn't in the list: the end of the list is "finished", shown as `mode: "finished"`.

`settleTour` repeats, at most `TOUR_STEPS.length * 2` times, in the spec's order: done → next step; impossible → next step; a missing need → go back (`item` to `open-products` clearing `itemId`, `priceWas` and `orderId`; `cart` to `add-to-cart`; `order` to `search` clearing `orderId`) with a notice; then account. For `pick-store` and `log-in`, `account` is returned only when someone *else* is signed in. Every other step with an account returns it when nobody is, too. `form` steps pass over themselves only when the item exists, never because their fields are full.

- [ ] **Step 1: Failing list tests:** ids are unique; the parts are in order; only 1.2, 1.9, 2.2, 2.6, 2.10, 3.3 and 3.4 are required; every `do` and `form` step has `isDone` and `page`; `tourSalePrice(89) === 79`, `(20) === 10`, `(15) === 7.5`.
  Texts that depend on the state: 2.8 says the cart's other items are ordered too, only when there are some; 5.3 gives the seconds left until `deliverAt`; 2.2 doesn't tell phone visitors to press a "Log in" label they can't see.
- [ ] **Step 2: Failing story test:** using the real store and thunks, act out the visitor from 0.1 to 6.3 (add the item, change its price, log in, save, cart, `submitOrder`, pack, ship, move `now` past `deliverAt`, `submitReview`, request and approve the return). `settleTour` lands on the expected id after every act and ends with `place: null`.
- [ ] **Step 3: Failing rule tests,** one each: item archived at 2.4 → `open-products` with `product-gone`; item sold out before the order → same; item archived after the order → no change; line removed at 2.8 → `add-to-cart` with `cart-gone`; order cancelled at 3.3 → `search` with `order-gone`; Karim signed in at 1.2 → `account: "seller"`; nobody signed in at 1.2 → `account: null`; Omar signed in at 2.5 → `account: "buyer"`; return declined at 6.2 → finished; skipping 5.5 → finished; an order that already shipped at 3.3 → `see-sale`.
- [ ] **Step 4: Failing identity tests:** an older item of the same name isn't picked; in an order from two stores the shipment is Tick & Tock's; an order placed before `startedAt` is ignored.
- [ ] **Step 5:** Run `npx vitest run src/features/tour`. Expected: fail. Implement, run again, expected: pass.
- [ ] **Step 6:** In `persist.ts`, a place with an unknown step is dropped and the answers are kept. Import only the id check: `persist.ts` is in the first download, so the ids live where importing them doesn't bring in the texts. Test it.
- [ ] **Step 7:** `npm test && npm run lint && npx tsc --noEmit`. Commit: `Add the tour's steps and the rules that keep it from getting stuck`.

---

### Task 4: Markers and fillable forms

**Files:**
- Create: `src/components/tour/tourForms.ts`, `src/components/tour/__tests__/tourForms.test.tsx`, `src/features/tour/__tests__/markers.test.tsx`
- Modify, for markers: `ModeSwitch`, `LoginDialog`/`AccountPicker`, `SaveButton`, `ProductCard`, `ConfirmDialog` (new optional prop `confirmMarker`), `header/{BuyerHeader,SellerHeader,SellerNav,HeaderSearch,AccountMenu,AccountMenuList,NotificationBell,NotificationList}`, `pages/Buy/{Product,Cart,Checkout}`, `pages/Account/OrderPage`, `pages/Account/components/ReturnDialog`, `reviews/ReviewDialog`, `pages/Seller/{PickStore,StoreSettings}`, `pages/Seller/Dashboard/DashboardPage`, `pages/Seller/Customers/CustomersPage`, `pages/Seller/Orders/{SellerOrderPage,ShipDialog}`, `pages/Seller/Products/{ProductsPage,ProductFormPage,ProductFields,QuickEditCell}`

**Interfaces — Produces:**

```ts
// a marker is an attribute: data-tour="mark-packed". One marker may be on
// several elements; the light covers them all.
export interface TourFormApi {
  fill: (values: Record<string, unknown>) => void; // through the form's own state
  isReady: (fields: string[]) => boolean;          // filled in and without errors
  hasFailed: () => boolean;                        // Save was pressed and refused
}
export const useTourForm = (id: string, api: TourFormApi): void; // registers while mounted
export const useTourFormApi = (id: string | null): TourFormApi | null; // re-renders on changes
export const FormikTourForm: React.FC<{ id: string }>; // inside a <Formik>
```

Form ids: `product`, `price:<item>`, `search`, `review`, `return`. The product page's markers also include `product-form` on the whole form.

- [ ] **Step 1: Failing form tests:** `fill` sets a Formik field and its error clears; `isReady(["name","description"])` is false when empty, false with an error, true when valid; `hasFailed` is true after a refused submit; an unmounted form is gone from the registry; `fill` on `search` puts the text in the box without searching; `fill` on a price cell shows the value, leaves focus in the cell and saves nothing until Enter.
- [ ] **Step 2: Failing marker test:** render each page in the state its step needs and check that every marker in Task 3's table is found, by walking `TOUR_STEPS` so that a new step without a marker fails. The drawer's own copies of `mode-switch` must not carry the marker.
- [ ] **Step 3:** Run both, expected: fail. Add the attributes and registrations. A wrapper added to group two fields must not change the page's spacing. Notification markers are `notification:<shipment>:<kind>`: the notification's id without its time.
- [ ] **Step 4:** `npm test && npm run lint && npx tsc --noEmit`, expected: pass, with no existing test changed.
- [ ] **Step 5:** Compare the product form, checkout and order pages in Chrome with how they were before: no visible change at 1280 and 390 px.
- [ ] **Step 6:** Commit: `Mark the parts of the site the tour points at`.

---

### Task 5: The spotlight

**Files:**
- Create: `src/components/tour/{placement.ts,useLitTarget.ts,TourSpotlight.tsx}`, tests `placement.test.ts`, `TourSpotlight.test.tsx`
- Modify: `src/styles/theme.ts`, `src/hooks/useThemeMode.ts`, `src/styles/ThemeModeProvider.tsx`, `src/components/header/MenuDrawer.tsx`, `src/components/Toaster.tsx`

**Interfaces — Consumes:** Tasks 2–4 and the look picked in Task 1. **Produces:**

```ts
// placement.ts
export interface Box { top: number; left: number; width: number; height: number }
export const greyPanels = (lit: Box | null, view: { width: number; height: number }): Box[]; // 4, or 1
export const placeCard = (args: {
  lit: Box | null; card: { width: number; height: number };
  view: { width: number; height: number }; isPhone: boolean;
}): { top: number; left: number; arrow: "up" | "down" | "left" | "right" | null; arrowAt: number };

// useLitTarget.ts: the furthest marker on the trail that's visible
export const useLitTarget = (trail: string[]): { marker: string | null; elements: HTMLElement[]; box: Box | null };

export const TourSpotlight: React.FC<{ onExit: () => void }>;
export const TOUR_LAYER_Z = 1500; // above MUI's dialogs (1300) and toasts (1400)
```

How it works:
- **Following:** while the tour shows, one `requestAnimationFrame` loop reads the boxes and sets state only when one changes. That covers scrolling, resizing, page fades and late pictures. When the lit marker changes, its element is scrolled into view, clear of `--nav-height`.
- **Blocking:** four fixed panels take the clicks. On look steps a clear pane covers the hole as well.
- **Dialogs:** `createAppTheme` takes a third argument that sets `MuiModal.defaultProps.disableEnforceFocus` while the tour shows. The layer is a direct child of `body`, and a `MutationObserver` removes the `aria-hidden` that MUI puts on it when a dialog opens. `MenuDrawer` drops its own `aria-modal` while the tour shows.
- **Tab** is handled by the tour, in the capture phase: it moves through the focusable elements in the lit part and then the card, both ways, and stops MUI's Menu from closing on Tab. Every other key is left alone.
- **Focus** moves only when the step or the lit marker changes, never while the visitor types: to the first focusable lit element, else to the card's heading. It runs after `useRouteFocus` has settled.
- **Save refused:** at 1.9, once `hasFailed()` is true, the trail ends in `product-form` and the card offers the fill for empty fields.
- **Nothing found:** at once if the visitor is on the other side of the site from the step's page, otherwise after 3 s, the card centres with Take me there and, unless the step is required, Skip.

- [ ] **Step 1: Failing geometry tests:** the four panels cover the whole view except the lit box, with no overlap; the card never leaves the view for a target in each corner at 1280×800, 390×844 and 320×568; it never overlaps the lit box when there's room; on phones it docks to the edge away from the target; a lit box taller than the view still leaves the card on screen; no target gives a centred card without an arrow.
- [ ] **Step 2: Failing component tests** (with stubbed element boxes): Next moves a look step on; a do step moves on when the store changes, not on click; a closed dialog puts the light back on its opener; fill is offered exactly on 1.6–1.8, 1.10, 2.3, 5.4 and 5.5, plus 1.9 after a refused save; Next on 1.6 is disabled until the fields are ready; the account card changes the account only when pressed; after 3 s without a target Take me there and Skip appear, and Skip doesn't on 1.9; Exit is on every card and calls `onExit`; the new step is in a live region.
- [ ] **Step 3: Failing keyboard tests:** Tab and Shift+Tab stay between the lit part and the card, on a page and with a dialog open; Esc in a dialog closes the dialog and not the tour; typing in a lit field never loses focus.
- [ ] **Step 4:** Run `npx vitest run src/components/tour`. Expected: fail. Implement with the picked look. Expected: pass.
- [ ] **Step 5:** Toasts sit above the grey and don't cover the card on a phone.
- [ ] **Step 6:** `npm test && npm run lint && npx tsc --noEmit`. Commit: `Add the tour's spotlight and card`.

---

### Task 6: Popup, buttons and tabs

**Files:**
- Create: `src/components/tour/{TourDialog,TourHost}.tsx`, `src/components/tour/tourTab.ts`, tests `TourHost.test.tsx`, `tourTab.test.ts`
- Modify: `src/layout/RootApp.tsx`, `src/components/header/{BuyerHeader,SellerHeader,MenuDrawer,headerStyles}`, their tests

**Interfaces — Produces:**

```ts
// tourTab.ts: a Web Lock, "a-store-tour", taken with { steal: true }
export const takeTour = (onLost: () => void): (() => void); // returns release
export const isTourShownElsewhere = (): Promise<boolean>;   // locks.query()
// without navigator.locks: takeTour does nothing, isTourShownElsewhere is false
```

- [ ] **Step 1: Failing popup tests,** one for each row of the spec's popup table, plus: checked once per load and never again in the visit; not shown while another tab shows the tour; Esc and the X count as Later on the visit popup and save nothing from the button's dialog; an unfinished tour names its part ("Part 3 of 6: Ship it").
- [ ] **Step 2: Failing flow tests:** Start begins at 0.1; Continue settles first, so finished steps are passed over; Start over makes a new place; Exit saves the place, sets `quietSince`, removes the grey and focuses `#main`; the finish card marks the tour done as soon as it shows, says the visitor is signed in as Mona and Ahmed, mentions Reset demo data and links to what was left out; `/?tour=1` opens the dialog even when muted or done, and the address becomes `/`; switching sides keeps the tour showing.
- [ ] **Step 3: Failing safety tests:** a tour that throws, or whose code fails to load, leaves the page usable with no grey; losing the lock hides the tour and keeps the place.
- [ ] **Step 4: Failing header tests:** the tour button sits between the search and the theme switch on both sides, is named "Guided tour", and isn't in the phone bars; the phone side menu has a "Guided tour" entry on both sides, signed in and as a guest.
- [ ] **Step 5:** Run `npx vitest run src/components/tour src/components/header`. Expected: fail. Implement: `TourHost` goes in `RootApp`; the dialog and spotlight are lazy through `retryImport`, inside an `ErrorBoundary` with a `null` fallback whose `onError` hides the tour; the visit check runs after `whenIdle()`.
- [ ] **Step 6:** `npm test && npm run lint && npm run build`. The tour is in chunks of its own; compare the first page's download with the build before Task 2 and report the difference.
- [ ] **Step 7:** Commit: `Offer the tour in a popup, the bar and the phone menu`.

---

### Task 7: Walk it, and finish up

**Files:**
- Modify: `README.md` ("Guided tour", "Your data and open tabs"), `docs/AI-LOG.md` (one entry)
- A walking script in the scratch folder, not in the project

- [ ] **Step 1:** Write a script that does the whole tour in Chrome by pressing only what's lit, and records at every step: the lit part is on screen and not covered, the card is fully in view, no sideways scroll, no page error. It takes a screenshot of each step.
- [ ] **Step 2:** Run it at 1280, 390 and 320 px, each in dark and light, as a guest with an empty browser. Then once by keyboard only, and once with another store's product already in the cart.
- [ ] **Step 3:** Look at every screenshot. A step that passes the script but reads badly or points oddly is a bug.
- [ ] **Step 4:** Record the fade between steps frame by frame, on a page change and on a dialog opening: no flash, no jump through the corner.
- [ ] **Step 5:** Interruptions, by script or by hand, each in the middle of parts 1, 3 and 5: Back, reload then Continue, Exit then Continue from the bar, Esc in every dialog, a second tab, a reset from a second tab, resizing across 767 px.
- [ ] **Step 6:** Check contrast of the card's text and the light's outline in both themes and on both sides.
- [ ] **Step 7:** Fix what these find, each with a test where a test can catch it, and run the walk again.
- [ ] **Step 8:** Write the README and AI-LOG parts. `npm test && npm run lint && npm run build`. Commit: `Finish the guided tour: docs and fixes from walking it`.
- [ ] **Step 9:** Tell the user it's ready to try. Once they're happy, mark the tour issue on the bug board fixed.
