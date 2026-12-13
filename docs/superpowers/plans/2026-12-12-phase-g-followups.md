# Phase G follow-ups Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the ten minor issues left open by the Phase G reviews: two tabs stop losing each other's changes, only one tab runs Auto-ship, three small accessibility tidy-ups, and lazy surfaces survive a failed download.

**Architecture:** Cross-tab sync keeps a per-slice "base" (the slice objects as last saved or read from storage) and merges an incoming save slice by slice instead of replacing everything. Auto-ship takes a Web Lock so one visible tab drives it. A `retryImport` helper wraps every `lazy()` loader; the tour panel gets its own quiet error boundary. No saved-data shape changes.

**Tech Stack:** React 18, TypeScript, Vite 5, Redux Toolkit 1.9, MUI 5, Emotion, Vitest 2.1.9 + Testing Library (jsdom).

**Spec:** `docs/superpowers/specs/2026-11-13-marketplace-overhaul-design.md`. These fixes come from the Phase G task and final reviews (2026-12-12). Each source finding is quoted at the top of its task.

## Global Constraints

- Colours from the Gruvbox tokens in `src/styles/tokens.ts` only; border radius 0.
- `buy`/`sell` mode classes; portalled surfaces carry the class themselves.
- Paths from `ROUTES`.
- Reducers never call `Date.now()`: the time comes in the payload.
- Thunks check ownership and return `false`/`null` without dispatching.
- No `VERSION` bump: saved data stays VERSION 2. Seed numbers must not move.
- One task = one commit = one AI-LOG entry in `docs/AI-LOG.md`, continuing from 39 (this plan writes 40–43).
- Commit messages carry no Co-Authored-By or any Claude/Anthropic attribution line.
- `npm test`, `npm run lint` and `npm run build` pass before each commit.

## Review Focus

1. Both tabs change the same slice within one save window: the other tab's save wins, and the merge does not save back (no ping-pong). Test in Task 1.
2. A kept local change is saved back and reaches the other tab: that tab takes it without keeping anything of its own, so the exchange ends after one round. Test in Task 1.
3. Reset in another tab while this tab has unsaved changes: the reset wins, and the next incoming save is merged against the seed, not against the pre-reset state. Test in Task 1.
4. The tab running Auto-ship is hidden or closed: another visible tab takes over at its next tick. Without Web Locks (old browsers, jsdom) every visible tab ticks as today. Tests in Task 2.
5. A lazy chunk fails once (flaky network, files replaced by a deploy): it is retried once without a visible error. If the tour panel fails twice, it disappears and the page keeps working. Tests in Task 4.

---

### Task 1: Merge another tab's save slice by slice

Source findings:
- (final review, Minor 2) "With storage full and a second tab open, a sync silently drops this tab's unsaved in-memory changes."
- (final review, Minor 3) "If both tabs make changes within the same half-second save window, one of them is lost."
- (Task 1 review) "The fresh-store test leaks a storage listener (store.ts discards the unsubscribe)."
- (Task 2 review) "store.ts:80: the setTimeout for the warning is never cleared, so a Reset between the save and the timeout still shows it."

**Files:**
- Create: `src/app/syncMerge.ts`
- Modify: `src/app/crossTab.ts`, `src/app/store.ts`, `README.md` (cross-tab note), `docs/AI-LOG.md`
- Test: `src/app/__tests__/syncMerge.test.ts` (new), `src/app/__tests__/crossTab.test.ts`, and the existing storage-full test file (find it with `grep -rl "Browser storage is full" src --include=*.test.ts*`)

**Interfaces:**
- Produces:
  - `type SliceKey = keyof PersistedState` (the six saved slices) and `const SLICE_KEYS: SliceKey[]` in `syncMerge.ts`.
  - `type SyncBase = PersistedState`: the slice objects as last written to, or read from, storage.
  - `mergeIncoming(local: PersistedState, base: SyncBase, incoming: PersistedState): { merged: PersistedState; keptLocal: SliceKey[] }`.
  - `interface CrossTabSync { stop: () => void; markSaved: (state: PersistedState) => void }`.
  - `startCrossTabSync(store: AppStore, saveNow: () => void = () => {}): CrossTabSync`. This replaces today's return value, a bare unsubscribe.
  - `export const stopCrossTabSync: () => void` from `src/app/store.ts`.

Merge rule, for each slice key:
1. If `local[key] === base[key]` (reference), this tab hasn't changed the slice: take `incoming[key]`.
2. Otherwise, if `JSON.stringify(incoming[key]) === JSON.stringify(base[key])`, the other tab didn't touch it: keep `local[key]` and add the key to `keptLocal`.
3. Otherwise both tabs changed it: take `incoming[key]`. The last save wins, as today.

JSON is only computed for slices this tab changed, which is rare.

Base upkeep, all inside `crossTab.ts`:
- At start: `base` is the persisted slices of `store.getState()`.
- `markSaved(state)` sets `base` to the persisted slices of `state`. `store.ts` calls it only after `saveState` returns `true`, so a failed save (storage full) leaves this tab's changes counted as unsaved.
- After an incoming save is merged and dispatched as `hydrateFromStorage(merged)`, `base[key]` becomes `incoming[key]` for every key. Kept slices therefore still differ from base, and `saveNow()` is called once if `keptLocal` is not empty.
- After a cross-tab Reset (the existing `resetDemoData` path), `base` becomes the persisted slices of the post-reset state.

- [ ] **Step 1: Write the failing merge tests** in `src/app/__tests__/syncMerge.test.ts`. Use `buildSeed(0)` as base and local; build `incoming` with `JSON.parse(JSON.stringify(...))`, as a real save arrives.

```ts
it("takes the other tab's slice when this tab hasn't changed it", () => {
  const base = buildSeed(0);
  const incoming = roundTrip({ ...base, orders: packedA10013(base.orders) });
  const { merged, keptLocal } = mergeIncoming(base, base, incoming);
  expect(merged.orders).toBe(incoming.orders);
  expect(keptLocal).toEqual([]);
});

it("keeps this tab's change when the other tab didn't touch that slice", () => {
  const base = buildSeed(0);
  const local = { ...base, items: base.items.slice(1) };
  const incoming = roundTrip({ ...base, orders: packedA10013(base.orders) });
  const { merged, keptLocal } = mergeIncoming(local, base, incoming);
  expect(merged.items).toBe(local.items);
  expect(merged.orders).toBe(incoming.orders);
  expect(keptLocal).toEqual(["items"]);
});

it("the other tab wins when both changed the same slice", () => {
  const base = buildSeed(0);
  const local = { ...base, items: base.items.slice(1) };
  const incoming = roundTrip({ ...base, items: base.items.slice(2) });
  const { merged, keptLocal } = mergeIncoming(local, base, incoming);
  expect(merged.items).toEqual(incoming.items);
  expect(keptLocal).toEqual([]);
});
```

`roundTrip` and `packedA10013` are local helpers. `packedA10013` marks A-10013's shipment "packed" the way `otherTabSave` in `crossTab.test.ts` does.

- [ ] **Step 2: Run them and see them fail.** Run `npx vitest run src/app/__tests__/syncMerge.test.ts`. Expected: FAIL, because `mergeIncoming` is not defined.

- [ ] **Step 3: Implement `mergeIncoming` and `SLICE_KEYS`** in `src/app/syncMerge.ts`, following the merge rule above.

- [ ] **Step 4: Run the merge tests.** Expected: PASS.

- [ ] **Step 5: Write the failing sync tests** in `src/app/__tests__/crossTab.test.ts`:
  - Add a helper `ordersOnlySave()`: like `otherTabSave()`, but only `orders` changes (A-10013 packed). The other slices are `buildSeed(0)`'s, round-tripped through `saveState`.
  - Update the existing tests for the new return value: `stops.push(startCrossTabSync(store).stop)`. The app-store tests call `stopCrossTabSync()` from the freshly imported store module in `afterEach`, which fixes the listener leak.
  - New tests:
    - `"keeps this tab's unsaved change and saves it back"`: `const saveNow = vi.fn()`, `startCrossTabSync(store, saveNow)`, then make one local change in a slice other than `orders` (e.g. dispatch an existing items action that drops or edits one seed item). Fire `ordersOnlySave()`. Expect A-10013 to be `"packed"`, the local item change still there, and `saveNow` called once.
    - `"a save that changes a slice this tab also changed does not save back"` (Review Focus 1): change `orders` locally (dispatch an existing orders action on another order), fire `ordersOnlySave()`. Expect A-10013 `"packed"` and `saveNow` not called.
    - `"a kept change settles in one round"` (Review Focus 2): store A keeps a local items change, so `saveNow` is called. Build A's merged save with `saveState(A.getState())` and fire that raw value into store B, which has no local changes. Expect B's `saveNow` not called and B's items equal to A's.
    - `"after this tab saves, its saved slices are not kept again"`: make a local items change, call `markSaved(store.getState())`, then fire a save whose items equal that saved state and whose orders are packed. Expect `saveNow` not called.
    - `"after a Reset from another tab, the next save is merged against the seed"` (Review Focus 3): make a local items change, fire `(STORAGE_KEY, null)` with storage empty, then fire `ordersOnlySave()`. Expect `saveNow` not called and items back to the seed's.
    - `"storage full: another tab's save keeps this tab's unsaved change"`: use the app store (fresh import, as the existing app-store tests do), with `saveState` mocked to return `false`. Make a local items change, advance timers past the throttle, fire `ordersOnlySave()`. Expect the items change kept and A-10013 `"packed"`.
  - In the storage-full test file: `"a Reset right after a failed save shows no storage warning"`. Mock `saveState` to return `false`, make a change, let the throttled save run (warning timer pending), dispatch `resetDemoData()`, run all timers. Expect `JSON.stringify(appStore.getState().notification)` not to contain `"Browser storage is full"`.

- [ ] **Step 6: Run them and see them fail.** Run `npx vitest run src/app/__tests__/crossTab.test.ts` plus the storage-full test file. Expected: the new tests FAIL. Today the whole state is replaced and the timer is not cleared.

- [ ] **Step 7: Implement it in `crossTab.ts` and `store.ts`.**
  - `crossTab.ts`: keep `base`, merge with `mergeIncoming`, dispatch `hydrateFromStorage(merged)`, update `base` as described above, call `saveNow()` when `keptLocal.length > 0`, and return `{ stop, markSaved }`. The reset branch keeps its current condition: reset only when this tab's storage is empty.
  - `store.ts`:
    - Call `markSaved(store.getState())` when `saveState(...)` returns `true`.
    - Pass `saveNow = () => save()` (the throttled save).
    - Export `stopCrossTabSync = sync.stop`.
    - Keep the warning's timer id and `clearTimeout` it in the `resetDemoData` listener.
  - `hydrateFromStorage` and the six slice reducers stay unchanged: a kept slice arrives as the same reference.

- [ ] **Step 8: Run the tests above and the full suite.** Run `npx vitest run src/app && npm test`. Expected: PASS.

- [ ] **Step 9: Update the README and AI-LOG.**
  - README cross-tab note: when two tabs change different things at once, both changes are kept. When they change the same thing, the later save wins. With storage full, another tab's save no longer wipes this tab's unsaved changes.
  - AI-LOG 40: "Two tabs keep each other's changes", covering what changed, the merge rule in one sentence, and the tests.

- [ ] **Step 10: Commit.**

```bash
git add src/app README.md docs/AI-LOG.md
git commit -m "Merge another tab's save slice by slice so neither tab loses its changes"
```

---

### Task 2: Only one visible tab runs Auto-ship

Source finding (final review, Minor 4): "Two visible windows can show different carrier and tracking values until the next save." Both windows tick, and each picks its own random carrier and tracking number.

**Files:**
- Modify: `src/app/autoShip.ts`, `README.md` (the Auto-ship sentence in the cross-tab note), `docs/AI-LOG.md`
- Test: `src/app/__tests__/autoShip.test.ts`

**Interfaces:**
- Consumes: `runAutoShip(now)` from `src/features/fulfilmentActions.ts` (unchanged).
- Produces:
  - `export const AUTO_SHIP_LOCK = "a-store-auto-ship"`.
  - `startAutoShip(store: AppStore, tickMs: number = AUTO_SHIP_TICK_MS, locks: LockManager | undefined = navigator.locks): () => void`.

Behaviour:
- While the tab is visible, it requests `AUTO_SHIP_LOCK` with an `AbortSignal`. The holder ticks right away (catch-up) and then on every interval tick.
- On `visibilitychange` to hidden, the tab releases the lock (resolves the held promise) or aborts a queued request. When visible again, it requests the lock again.
- `stop()` clears the interval, releases or aborts, and removes the listener.
- When `locks` is `undefined`, behaviour stays as today: tick when visible.

- [ ] **Step 1: Write the failing tests.** Add a fake `LockManager` in the test file with these semantics:
  - Exclusive per name, granted first-in, first-out.
  - `request(name, { signal }, callback)` holds the lock until the promise returned by the callback settles.
  - Aborting a queued request rejects it with a `DOMException` named `"AbortError"`.

  Tests:
  - `"with two tabs only the lock holder runs Auto-ship"`: start two stores on one fake manager and spy on each store's `dispatch`. After `vi.advanceTimersByTime(3 * AUTO_SHIP_TICK_MS)` and a flush of microtasks, store A has dispatched and store B has not.
  - `"the other tab takes over when the running one stops"`: stop A. After one tick, B has dispatched.
  - `"a hidden tab gives the lock back and takes it again when shown"`: one store. Set `document.visibilityState` to `"hidden"` (via `Object.defineProperty`) and dispatch `visibilitychange`; the fake manager holds nothing. Set it back to `"visible"` and dispatch again; the store holds the lock and dispatches a catch-up run.
  - Keep the existing tests, which run without `locks`, unchanged; they cover the fallback.

- [ ] **Step 2: Run them and see them fail.** Run `npx vitest run src/app/__tests__/autoShip.test.ts`. Expected: the new tests FAIL, because `locks` is ignored.

- [ ] **Step 3: Implement the lock handling in `startAutoShip`**, following the behaviour above.

- [ ] **Step 4: Run the tests and the full suite.** Run `npx vitest run src/app/__tests__/autoShip.test.ts && npm test`. Expected: PASS.

- [ ] **Step 5: Update the README and AI-LOG.**
  - README: with several visible windows, only one runs Auto-ship and the others follow through sync. Remove the "two visible windows both tick" caveat.
  - AI-LOG 41: "One tab runs Auto-ship".

- [ ] **Step 6: Commit.**

```bash
git add src/app/autoShip.ts src/app/__tests__/autoShip.test.ts README.md docs/AI-LOG.md
git commit -m "Run Auto-ship in one visible tab at a time with a Web Lock"
```

---

### Task 3: Accessibility tidy-ups

Source findings:
- (Task 2 review, Minor 1) "The search landmark and the searchbox inside it share the same name… same for the Orders/Products page forms."
- (Task 2 review, Minor 2) "Saved.tsx moves focus whenever a card disappears while focus is on body, including a removal that came from another tab's sync."
- (final review, Minor 6) "The narrow-screen cart label repeats the global visually-hidden CSS instead of using the class."

**Files:**
- Create: `src/styles/visuallyHidden.ts`
- Modify: `src/components/header/HeaderSearch.tsx:43`, `src/pages/Seller/Products/ProductsPage.tsx:216`, `src/pages/Seller/Orders/SellerOrdersPage.tsx:90`, `src/pages/Account/Saved.tsx`, `src/components/BuyCard.tsx`, `src/styles/GlobalStyle.tsx:122`, `src/components/header/headerStyles.ts:81-88`, `docs/AI-LOG.md`
- Test: `src/components/header/__tests__/BuyerHeader.test.tsx`, `SellerHeader.test.tsx`, `src/pages/Seller/Products/__tests__/ProductsPage.test.tsx`, `src/pages/Seller/Orders/__tests__/SellerOrdersPage.test.tsx`, the Saved page test (`src/pages/Account/__tests__/Saved.test.tsx`; create it if absent)

**Interfaces:**
- Produces: `export const visuallyHidden: string`, the CSS declarations now in `GlobalStyle`'s `.visually-hidden` rule.

Landmark names. They must differ from their searchbox names and from each other, because the seller Products and Orders pages show the header search and a page search together:

| Form | Landmark name | Searchbox name (unchanged) |
|---|---|---|
| Header, buyer and seller | `Site search` | `Search A-Store` / `Search orders and products` |
| Seller Products page | `Product search` | `Search products` |
| Seller Orders page | `Order search` | `Search orders` |

- [ ] **Step 1: Write the failing tests.**
  - Header tests: `expect(screen.getByRole("search", { name: "Site search" })).toBeInTheDocument()` for the buyer and seller headers.
  - ProductsPage: `getByRole("search", { name: "Product search" })`.
  - SellerOrdersPage: `getByRole("search", { name: "Order search" })`.
  - Saved: `"a card removed by another tab doesn't move focus"`. Render Saved with two saved items, with focus on `document.body`. Dispatch the existing unsave action for the first item. Expect `document.activeElement` to be `document.body`. The existing own-unsave focus behaviour (focus moves to the next heart, or to the heading) keeps its test; add one if none exists.

- [ ] **Step 2: Run them and see them fail.** Run `npx vitest run src/components/header src/pages/Seller/Products src/pages/Seller/Orders src/pages/Account`. Expected: the new assertions FAIL.

- [ ] **Step 3: Implement the changes.**
  - Rename the three landmark `aria-label`s as in the table.
  - `BuyCard`: add `data-item-id={item.id}` to its root.
  - `Saved.tsx`: keep a `focusedId` ref. An `onFocus` on `.cards` sets it from `(event.target as Element).closest("[data-item-id]")?.getAttribute("data-item-id")`. An `onBlur` whose `relatedTarget` is outside `.cards` clears it. The layout effect moves focus only when the removed id equals `focusedId.current` and focus is lost, and then clears `focusedId`.
  - Move the `.visually-hidden` declarations into `src/styles/visuallyHidden.ts`. Use them in `GlobalStyle` (`.visually-hidden { ${visuallyHidden} }`) and in `headerStyles` (`.cart-label { ${visuallyHidden} }` inside `media.narrow`).

- [ ] **Step 4: Run the tests and the full suite.** Run the Step 2 command, then `npm test`. Expected: PASS. The existing tests that check the AccountMenu `clip-path` rule still pass.

- [ ] **Step 5: AI-LOG 42**, "Search landmark names, Saved focus, one hidden-text rule".

- [ ] **Step 6: Commit.**

```bash
git add src/components src/pages src/styles docs/AI-LOG.md
git commit -m "Name search landmarks apart, keep Saved focus on the user's own unsave, share the hidden-text rule"
```

---

### Task 4: Retry lazy downloads; tie the tour focus request to its tour

Source findings:
- (final review, Minor 7) "The newly lazy tour panel and order-page dialogs fall to the error page if their code fails to load, like every other lazy route in the app."
- (Task 2 review, Minor 4) "tourPanelLoader's module-level focus flag has no card-to-lazy-panel hand-off test; a start that never mounts the panel leaves a stale flag."

**Files:**
- Create: `src/utils/retryImport.ts`
- Modify:
  - every production `lazy(` call site: `src/routes/Index.tsx`, `src/layout/Layout.tsx`, `src/components/listing/ProductListing.tsx`, `src/components/header/NotificationBell.tsx`, `useHeaderLogin.ts`, `AccountMenu.tsx`, `useHeaderMenu.ts`, `src/components/SaveButton.tsx`, `RequireBuyer.tsx`, `src/pages/Seller/Orders/SellerOrderPage.tsx`, `src/pages/Account/Payments.tsx`, `Addresses.tsx`, `src/pages/Buy/Checkout.tsx`. Check with `grep -rn "lazy(" src | grep -v __tests__`; none may remain unwrapped.
  - `src/components/tour/tourPanelLoader.ts`, `TourCard.tsx`, `TourPanel.tsx`
  - `docs/AI-LOG.md`
- Test: `src/utils/__tests__/retryImport.test.ts` (new), `src/components/tour/__tests__/tourPanelLoader.test.ts` (new), `src/layout/__tests__/Layout.test.tsx`

**Interfaces:**
- Produces:
  - `retryImport<T>(load: () => Promise<T>, waitMs: number = 1000): Promise<T>`. It calls `load`; on failure it waits `waitMs` and calls it once more; a second failure rejects with the second error.
  - `requestTourPanelFocus(startedAt: number): void` and `takeTourPanelFocus(startedAt: number | null): boolean`. The second returns `true` only for the tour that asked, and always clears the request.

- [ ] **Step 1: Write the failing tests.**

```ts
// retryImport.test.ts (fake timers)
it("retries once after a failed load", async () => {
  const load = vi.fn().mockRejectedValueOnce(new Error("chunk")).mockResolvedValue("ok");
  const result = retryImport(load);
  await vi.advanceTimersByTimeAsync(1000);
  await expect(result).resolves.toBe("ok");
  expect(load).toHaveBeenCalledTimes(2);
});
it("gives up after the second failure", async () => {
  const load = vi.fn().mockRejectedValueOnce(new Error("one")).mockRejectedValueOnce(new Error("two"));
  const result = retryImport(load);
  const settled = expect(result).rejects.toThrow("two");
  await vi.advanceTimersByTimeAsync(1000);
  await settled;
});

// tourPanelLoader.test.ts
it("a request is taken by its own tour, once", () => {
  requestTourPanelFocus(5);
  expect(takeTourPanelFocus(5)).toBe(true);
  expect(takeTourPanelFocus(5)).toBe(false);
});
it("a request left by an earlier tour is ignored", () => {
  requestTourPanelFocus(5);
  expect(takeTourPanelFocus(9)).toBe(false);
});
```

  Layout tests:
  - `"Start the tour moves focus to the panel once its code loads"`: click "Start the tour", then `await waitFor(() => expect(document.activeElement?.id).toBe(TOUR_PANEL_FOCUS_ID))`.
  - `"a tour panel that fails to load leaves the page working"`: mock `loadTourPanel` (`vi.mock` on `tourPanelLoader`, keeping its other exports) to reject every time. Render the layout with an active tour. After the retry (`waitFor` with a 2000 ms timeout), the page content is still on screen and no error fallback is shown.

- [ ] **Step 2: Run them and see them fail.** Run `npx vitest run src/utils src/components/tour src/layout`. Expected: FAIL, because `retryImport` doesn't exist, the focus functions take no argument, and a panel failure reaches the app-level boundary.

- [ ] **Step 3: Implement the changes.**
  - Write `retryImport`.
  - Wrap every production `lazy(...)` loader: `lazy(() => retryImport(loadX))` or `lazy(() => retryImport(() => import("./X")))`. Prefetch calls of the same loaders stay unwrapped.
  - In `Layout.tsx`, wrap the tour panel's `<Suspense>` in an `ErrorBoundary` with `fallback={null}`. The tour is optional, so a broken panel just isn't shown.
  - `TourCard.start`: `const at = Date.now(); requestTourPanelFocus(at); dispatch(startTour({ at }));`.
  - `TourPanel`'s mount effect calls `takeTourPanelFocus(startedAt)`.

- [ ] **Step 4: Run the tests and the full suite.** Run the Step 2 command, then `npm test`. Expected: PASS.

- [ ] **Step 5: AI-LOG 43**, "Retry lazy downloads once; tour focus belongs to its tour".

- [ ] **Step 6: Commit.**

```bash
git add src docs/AI-LOG.md
git commit -m "Retry lazy downloads once and tie the tour panel focus request to its tour"
```

---

## Not in this plan (needs you)

- **Prefetch delay on a real host** (Task 2 review, Minor 3). `AFTER_LOAD_MS = 1000` in `src/utils/whenIdle.ts` lifted `/seller` to 91, one point over the target, measured on `vite preview` (HTTP/1.1). The app has no deployed host yet. Once it does, re-run Lighthouse mobile on `/seller` and tune that one constant.
- **Hand checks never run:** two real browser windows for cross-tab sync and Auto-ship, and the browser checks by hand for phases D–F.
- **axe `region` on the open account and bell menus:** kept by ruling (best practice, not WCAG).
