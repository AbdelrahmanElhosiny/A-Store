# A-Store

A demo marketplace: shop across several stores, then run one of them. Built with React 18, TypeScript, Redux Toolkit and MUI. Everything runs in the browser; there is no backend.

- [Classic version](https://github.com/AbdelrahmanElhosiny/A-Store/tree/v1-classic): the hand-written original.
- [AI log](docs/AI-LOG.md): every AI-assisted change, with its prompt and checks.

## Two modes

- **Shopping** (`/`): browse categories, search, filter, save items, check out from several stores in one order, track parcels, return items and write reviews.
- **Selling** (`/seller`): pick a store, then pack and ship its orders, manage products and stock, see customers and sales, and change the store's settings.

**Switch to selling** / **Switch to shopping** at the top moves between them. Each mode keeps its own sign-in and remembers where you were.

## Demo accounts

There are no passwords: pick an account in the log-in dialog.

- Buyers: **Ahmed**, **Omar** and **Nour**.
- Stores and their owners: **Tick & Tock** (Mona), **Carry Co.** (Karim), **Pocket Signal** (Youssef) and **Hearth Lane** (Laila).

You can also create your own buyer account or store.

## Guided tour

The first time you visit, a popup offers a tour of both sides of the site. The page goes grey except the part to look at or press, and a card beside it says what to do. You add a product to Tick & Tock, buy it as Ahmed, ship it as the store, watch it arrive, review it, ask to return it and approve the return. Everything you do is real demo data and stays after the tour, until you press **Reset demo data**.

- **Next** does what the lit part does, so you can press either. At a form it says **Fill form** first: that fills in what's still empty, and then it's Next again.
- **Previous** looks back at earlier steps without undoing anything.
- The right and left arrow keys work as Next and Previous, except in a text field or a list, where they do what they always do.
- The card's top line shows which of the six parts you're in, and a block for each step of that part.
- **Exit tour** is on every step. Your place is saved, and **Continue** goes on from there, also after a reload.
- **Later** and **Exit tour** keep the popup away for an hour. **Don't show again**, or finishing the tour, keeps it away for good.
- The compass in the bar opens the tour at any time. On a phone it's **Guided tour** in the menu. **Try the whole flow** in the shop's footer and a link that ends in `/?tour=1` open it too.
- It works with the keyboard alone, and without motion if your system asks for less.

## Test cards

Payments are simulated and nobody is charged. Add a card with one of the payment networks' public test numbers, any future expiry date and any CVV:

- `4242 4242 4242 4242` (Visa)
- `5555 5555 5555 4444` (Mastercard)
- `4000 0000 0000 0002` (Visa): saves, but is always **declined** at checkout. Omar has one saved.

## Your data and open tabs

Changes are saved in this browser's `localStorage`. **Reset demo data** in the footer brings back the starter data.

Open tabs stay in step:

- An order, a product change or a sign-in in one tab shows up in the others.
- Changes to different kinds of saved data (orders, products and stock, accounts and carts, stores, reviews, sign-in, the tour's place) are both kept. Changes to the same kind (an order and a product edit can share one) go to the later save, and two saves crossing within milliseconds settle on the next save. With storage full, another tab's save doesn't wipe this tab's unsaved changes.
- Sign-in is shared, so signing in or switching accounts in one tab changes every tab.
- The guided tour shows in one tab at a time. Its place is shared, so starting or continuing it in another tab moves it there.
- Auto-ship (the demo's stores packing and shipping on a timer) runs only in a visible tab. A hidden tab catches up when you show it. With several visible windows, only one runs it (a Web Lock picks which) and the others follow through sync. It leaves the guided tour's own order alone until you ship it.
- Reset demo data in one tab resets the other open tabs to the starter data too, so a stale tab can't save old data back. An unfinished tour is forgotten with it, but not that you finished the tour or chose **Don't show again**.

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # unit and component tests (Vitest)
npm run lint
npm run build && npm run preview
```
