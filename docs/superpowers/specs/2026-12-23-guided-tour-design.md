# Guided tour: design

**Status:** approved 2026-12-23. Changed the same day, after the user tried it (see the next section).

Items marked **(call)** were not discussed with the user. They are the writer's choices, open to correction.

## Changed after trying it

The user tried the tour and got stuck at the price, which was filled in but saved only with Enter. What changed, with the rows below brought up to date:

- **The product page is one step.** The visitor no longer goes through it box by box.
- **Nothing needs the keyboard.** Next saves the price and searches, so the mouse alone is enough.
- **One main button.** It says **Next**, or **Fill form** while the lit form still needs filling in. After filling, the visitor stays to see it, and the same button says Next. Emptying a field brings Fill form back. What the visitor typed is kept.
- **Next is on every card** where there's something to go on with, and does what the lit part does, one part at a time. It's switched off while that can't work, such as before the parcel arrives. This replaces the rule that the tour never presses the site's buttons: it does when the visitor presses Next.
- **Previous is on every card but the first.** It only looks back: the card says "You've done this one.", nothing is undone or saved, and Next comes forward again. It opens the step's page, unless a dialog is open or something typed would be lost. If the step's part is gone, the card is in the centre.
- **Arrow keys.** Right presses the main button and Left presses Previous, unless the focus is where arrows have a job (text fields, lists, radios, stars). At a form the focus starts on the main button, not in a field, so Right alone leads through the whole tour. A field the visitor goes to keeps its arrows.
- **A draft doesn't go on by mistake.** While Draft is picked in the form, the card asks for Active and Fill form sets it. A product saved as a draft anyway is put in the shop by the card's **Make it active**, so there's no second product.
- **Leaving the form without saving** goes back to filling in the product. The card says nothing was saved and offers Take me there at once.
- **Nothing half done is left behind.** A price that was filled in but not saved goes back to the saved one when the tour goes away. Looking back stays on the checkout page once an address or card was picked there, or a card was declined.
- **The card's strip shows two things:** the part ("Part 2 of 6 · Go shopping") and, as blocks, the steps of that part.

## Why

A-Store is a demo marketplace with two sides, and a visitor who lands on it sees only a shop. Today's tour is a small panel listing five steps, which explains little and leaves a large empty space under the page. The user wants the tour to work like the ones in mobile games: the page goes grey, one real button is lit, and the visitor presses it themselves. By the end they have seen how the whole site works from both sides.

## Goals

- A visitor who finishes has used the main functions of both sides, by hand, on the real site.
- The story follows one product: the visitor adds it as a seller, buys it as a shopper, ships it, receives it, and handles its return.
- At every moment it's clear what to press, why, and how to leave.
- The tour can be left at any point and picked up later.

**Not goals:** coupons (not wanted now), a separate practice copy of the site, a tour library, platform admin, and covering every setting. The finish card links to what was left out.

**It fails if:** the visitor gets stuck with a grey page and nothing to press, the tour presses the site's buttons without being asked to, the popup nags, or the animation is showy. The user has rejected sliding, flashing and boxed effects before. Small fades and moves only.

## Approaches

| | Trade-off |
|---|---|
| **A. Our own spotlight on the real site (picked by the user)** | Fits the site's look, works across both sides, menus and dialogs. We write the positioning and focus handling ourselves |
| B. A tour library | Quicker to start, but its look and its handling of page changes and dialogs would have to be fought |
| C. A practice copy of the site | Nothing real changes, but it's a second site to build, and what the visitor learns isn't the real thing |

## What the visitor sees

### Popup

When the site is opened, on any page, a dialog offers the tour: a short line on what it is, then **Start the tour**, **Later** and **Don't show again**.

If a tour was left unfinished, the same popup says where they stopped ("Part 3 of 6: Ship it") and offers **Continue**, **Start over**, **Later** and **Don't show again**.

| Case | Popup on a visit |
|---|---|
| Never asked | Yes, the offer |
| Unfinished tour | Yes, continue or start over |
| Pressed Later, or left with Exit tour | Not for one hour, in any tab, then yes **(call)** |
| Reloaded in the middle of a tour | Yes, at once: continue or start over |
| Pressed Don't show again | Never. The saved place is kept |
| Has ever finished the tour | Never, even if they start it again and leave |

Closing the popup with Esc or its X counts as Later.

It's checked once, after the page has loaded and settled. It never opens in the middle of a visit, and not while the tour is showing in another tab **(call)**.

### Tour button

- **Computers, both sides:** an icon button in the bar, just before the theme switch, because it's one of the site's own controls. It uses the bar's outline-and-fill hover with its own colour.
- **Phones, both sides:** an entry in the side menu. The buying bar is already full at 320 px **(call)**.
- It opens the same choices as the popup, whatever was dismissed before. Closing it from here changes nothing that's saved.
- The footer's "Try the whole flow" link stays (`/?tour=1`). It opens the same dialog, and the address is cleaned up after.

### Spotlight

```
┌───────────────────────────────────────────────┐
│░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░│
│░░░░░░░░░░░░┌──────────────┐░░░░░░░░░░░░░░░░░░░│
│░░░░░░░░░░░░│ Mark packed  │ <- the real button │
│░░░░░░░░░░░░└──────────────┘░░░░░░░░░░░░░░░░░░░│
│░░░░░░░░░░░░░░░░░▲░░░░░░░░░░░░░░░░░░░░░░░░░░░░░│
│░░░░░░░┌─────────┴─────────────────┐░░░░░░░░░░░│
│░░░░░░░│ Part 3 of 6 · Ship it     │░░░░░░░░░░░│
│░░░░░░░│ Pack the order            │░░░░░░░░░░░│
│░░░░░░░│ Press Mark packed once    │░░░░░░░░░░░│
│░░░░░░░│ it's in the box.          │░░░░░░░░░░░│
│░░░░░░░│ Exit tour [Previous][Next]│░░░░░░░░░░░│
│░░░░░░░└───────────────────────────┘░░░░░░░░░░░│
└───────────────────────────────────────────────┘
```

- Four grey panels surround the lit part, so the real button stays clickable and everything else is blocked. The page scrolls to bring the lit part into view, clear of the sticky bar.
- A card with an arrow sits beside the lit part. On phones it docks at the top or bottom, whichever doesn't cover the lit part.
- The card always shows the part's name and number, a block for each step of the part, one short instruction, and **Exit tour**. Where they apply, it also shows **Previous**, the main button (**Next** or **Fill form**), **Take me there** or **Skip this step**.
- The spotlight fades and moves a little between steps, with no movement under reduced motion.
- Its colours follow the side the visitor is on. Gruvbox, sharp corners, hard shadow, both themes.
- The exact look of the card, the arrow and the tour button (icon and fill colour) is picked by the user from hoverable options on a private page. **That is the first task of the plan**, before any of these are built.

## Steps

There are two kinds of step:

- **Do:** ends when the real thing happens (the page opened, the product was saved, the order was placed), never merely because something was clicked.
- **Look:** a lit area with an explanation and a **Next** button. The lit area can't be clicked, so a stray click doesn't leave the page.

A do step can have a **trail**: the lit part is the furthest one along the trail that's on the screen. If a menu or dialog closes, the light falls back to the button that opens it. On phones, sidebar links begin their trail at the menu button.

A do step whose result is already true is passed over silently.

| # | Step | Kind | Trail (lit parts) | Ends when |
|---|---|---|---|---|
| | **Intro** | | | |
| 0.1 | One site, two sides: the shop has the blue bar, the seller centre the purple one | Look | none, centred card | Next |
| 0.2 | An order's path: bought, packed, shipped, arrived, and maybe returned | Look | none | Next |
| 0.3 | The plan: the six parts, and that it uses Tick & Tock (run by Mona) and a shopper, Ahmed | Look | none | Next |
| | **1. Open shop** (selling) | | | |
| 1.1 | Go to the seller side | Do | switch button | on a seller page |
| 1.2 | Pick Tick & Tock | Do | its card on "Pick your store" | signed in as Mona |
| 1.3 | What needs doing | Look | Home's "To do" tiles | Next |
| 1.4 | Open Products | Do | sidebar Products | on the products page |
| 1.5 | Add a product | Do | Add product | on the new product form |
| 1.6 | Fill in the product | Look, with the fields usable | the whole form | Next, once the name, description, price and stock are valid and the status is Active, or the form's own Save |
| 1.7 | Save it | Do | Save | the product exists and is in the shop |
| 1.8 | Change its price from the list | Do | its price cell | its price changed |
| | **2. Go shopping** (buying) | | | |
| 2.1 | Go to the shop | Do | switch button | on a shop page |
| 2.2 | Log in as Ahmed | Do | account button, Log in in its menu, then Ahmed in the dialog | signed in as Ahmed |
| 2.3 | Search for your product | Do | search box and its button | results show the product |
| 2.4 | Open it | Do | its card | on its page |
| 2.5 | Save it for later | Do | Save | it's in Saved |
| 2.6 | Add it to the cart | Do | Add to cart | it's in the cart |
| 2.7 | Open the cart | Do | cart button | on the cart page |
| 2.8 | Check out | Do | Checkout | on the checkout page |
| 2.9 | Address and payment | Look | steps 1 and 2 of checkout | Next |
| 2.10 | Place the order | Do | Place order | an order with the product exists |
| 2.11 | Where to follow it | Look | the shipment's progress line | Next |
| | **3. Ship it** (selling) | | | |
| 3.1 | Back to your store | Do | switch button | on a seller page |
| 3.2 | You have a new order | Do | bell, then the order's notification | on the order's page |
| 3.3 | Pack it | Do | Mark packed | packed |
| 3.4 | Ship it | Do | Mark shipped, then the dialog's form | shipped |
| | **4. While it travels** (selling) | | | |
| 4.1 | See the sale | Do | sidebar Home | on Home |
| 4.2 | Sales and recent orders | Look | the sales figures | Next |
| 4.3 | Open Customers | Do | sidebar Customers | on Customers |
| 4.4 | Who bought from you | Look | Ahmed's row | Next |
| 4.5 | Open Store settings | Do | sidebar Store settings | on Store settings |
| 4.6 | Fees and Auto-ship | Look | "Running the store" | Next |
| | **5. It arrives** (buying) | | | |
| 5.1 | Back to the shop | Do | switch button | on a shop page |
| 5.2 | Open your order | Do | bell, then the order's notification | on the order's page |
| 5.3 | Watch it arrive | Do | progress line | delivered |
| 5.4 | Write a review | Do | Write a review, then the dialog | the review is posted |
| 5.5 | Ask to return it | Do | Request a return, then the dialog | return requested |
| | **6. Wrap up** (selling) | | | |
| 6.1 | Back to your store | Do | switch button | on a seller page |
| 6.2 | A return request came in | Do | bell, then its notification | on the order's page |
| 6.3 | Approve it | Do | Approve return, then the confirm dialog | returned |
| 6.4 | Finished: what they did, and links to what the tour skipped (sizes and colours, drafts, replying to reviews, buy again, addresses and cards) | Look | none | Close |

That is about 40 presses on a computer and a few more on phones, plus typing if they don't use the fill button.

Notes on single steps:

- **1.6:** the visitor can use their own picture, take ours, or go on without one. With options, each variant has its own price and stock, so only the name and description are asked for.
- **1.7:** if saving fails, the whole form lights up and the card says something needs fixing. The first field with an error gets the focus, clear of the card.
- **1.8:** the cell has no Save button. Next saves it, and so do Enter and leaving the cell. Going to the card doesn't.
- **2.2:** on phones the account button is only an icon, so the card describes the icon.
- **2.9:** checkout's sections stay as they are. Ahmed has a complete address and a working card.
- **5.2:** switching sides often lands straight on the order page. The step is then passed over.
- **5.3:** a parcel arrives 30 seconds after it ships, so part 4 usually covers the wait. If it's still on its way, the card says about how many seconds are left. Next goes on to the review, which then waits for the parcel with Next switched off. If it already arrived, the step is passed over.

### Fill form

The main button on 1.6, 1.8, 2.3 and the forms of 5.4 and 5.5, for as long as something needed is empty or wrong. The shipping form (3.4) opens already filled in, so it doesn't need it. It fills only what's empty or wrong, and nothing else happens until the visitor presses Next, or saves, searches or sends it themselves. It must go through the form's own values, not by faking typing in the page.

| Where | Value |
|---|---|
| Name | Nile dress watch |
| Description | A slim dress watch with a leather strap, light enough to forget you're wearing it. |
| Price, stock | 89, 12 |
| Picture | the bundled `minimal-quartz-watch` picture |
| New price | $10 less than the current price, or half of it if the price is $20 or under |
| Search | the product's real name |
| Review | 5 stars, "Light, slim and just as described." |
| Return | "Changed my mind", no note |

Category and SKU are already filled in by the form.

## Accounts

The tour always uses **Tick & Tock (Mona)** and **Ahmed (call)**: their pages have orders and customers to look at, and Ahmed can check out.

- A visitor who isn't signed in picks the account themselves (1.2, 2.2).
- A visitor signed in as someone else sees a card saying so, with one button, "Use Mona's store" or "Use Ahmed's account". The tour changes the account only when that's pressed.
- The visitor stays signed in as Mona and Ahmed afterwards. The finish card says so **(call)**.
- If the cart holds other things, they stay in it and become part of the order, as they would in real life. The cart step says so **(call)**. The tour follows only Tick & Tock's part of the order.

## Real data

- Everything the visitor does is real demo data: the product, order, review and return stay. **Reset demo data** clears them, and the finish card says so.
- Starting over begins a new product. The earlier one stays in the store.
- Auto-ship must never ship the tour's order before the visitor does. It leaves alone the Tick & Tock part of that order for as long as an unfinished tour is saved, and nothing else. Today it pauses the whole store.
- Resetting the demo data forgets an unfinished tour, because its product and order are gone. "Finished" and "Don't show again" survive a reset, so the popup doesn't come back **(call)**. Today a reset rebuilds the whole session and deletes the saved data, and other tabs reset when they see it gone. These two answers must be written back without stopping that.

## Remembering the place

Saved with the rest of the demo data: the current step, the tour's product and order once they exist, whether it was ever finished, whether the popup is off, and when Later or Exit was last pressed.

- The saved data version stays at 2, so nobody loses their data. An old tour's saved state, or a step this version doesn't know, is dropped quietly and counts as "never asked".
- Whether the spotlight is **showing** belongs to the tab and isn't saved. Opening another tab doesn't put a spotlight there.
- Only one tab shows the tour. Starting or continuing it in a second tab closes the spotlight in the first, with the place kept **(call)**.
- The place is saved apart from the sign-in and last-page data. That data changes on every page, and when two tabs change the same kind of data the later save wins, so ordinary browsing in one tab could undo the tour's progress in another.
- The tour is mounted once, above both sides' layouts (in `RootApp`), because switching sides replaces the layout.
- As everywhere in this project, reducers take the time from the action and never read the clock.

## Never stuck

Between steps, and between visits, anything can change. The rules, in order:

1. **The result is already true:** go on to the next step.
2. **Something the step needs is gone** (product deleted, archived or sold out, order cancelled): say so in one line and go back to the step that makes it, 1.4 for the product, 2.6 if it left the cart before checkout, and 2.3 for the order.
3. **The wrong account is signed in:** show the account button (see Accounts).
4. **Nothing on the trail is on the screen:** wait up to 3 seconds for the page to load, or not at all when the product form was left. Then the card moves to the centre with **Take me there**, which opens the step's page, and **Skip this step**.
   Skip isn't offered on the steps the rest of the story needs: signing in (1.2, 2.2), filling in and saving the product (1.6, 1.7), adding it to the cart (2.6), placing the order (2.10), packing (3.3) and shipping (3.4). Those offer Take me there and Exit tour **(call)**.
5. **The step can no longer be done** (the return was declined, or the 14 days have passed): skip it and every later step that depends on it. Skipping the return request (5.5) goes straight to the finish. A tour with skipped steps still counts as finished.

Exit tour is on every card, saves the place, removes the grey at once, and puts focus back on the page. The browser's Back button, a reload or a crash of the tour itself must never leave the page grey. If the tour's code fails to load, the site works as usual without it.

## Keyboard and screen readers

- Tab moves between the lit part and the card only. Enter presses the lit button as normal.
- The right and left arrow keys press the main button and Previous (see Changed after trying it). A key held down counts once.
- Each new step is announced, and focus goes to the lit control, to the card's main button at a form, or to the card when there's nothing to press. This has to win over the site's own habit of focusing the page heading after navigation (`useRouteFocus`).
- Esc closes an open menu or dialog as usual. It never ends the tour.
- The card must be reachable while a dialog or menu is open. MUI holds focus inside its dialogs and hides everything else from screen readers, so a card placed simply on top would be visible but unreachable.
- The grey, the lit part's outline and the card's text meet the site's contrast rules in both themes.

## Replaces

The old tour goes entirely: `TourCard`, `TourPanel`, `tourPanelLoader`, the five derived steps in `features/tour.ts`, the card on the home page, the `.touring` padding that makes the empty space, and their tests. The README's "Guided tour" section is rewritten, and `docs/AI-LOG.md` gets an entry.

## Constraints

- No new dependency. Colours from `tokens.ts`, paths from `ROUTES`.
- Seed data and its numbers don't change.
- The tour's code loads only when it's needed and doesn't slow the first page down.
- The pages stay unaware of the tour's story: they carry small markers saying which part is which, and forms that can be filled offer a way to fill them. The steps, their texts and their order live in one place.

## Left to the builder

- How the lit part's position is followed, how markers are named, and how forms offer their fill.
- How the card is made reachable inside dialogs.
- Final wording of the cards: short, plain English, matching the site's labels exactly.
- Where toasts sit while the page is grey, as long as they can be read.
- File layout and the shape of the saved state.

## Checks

- **Step logic** has unit tests: what ends each step, passing over finished steps, and every "Never stuck" rule.
- **Saved state** has tests: old saves, unknown steps, reset, the one-hour quiet time, and finished or dismissed for good.
- **The popup and tour button** have tests for each row of the popup table.
- **The whole tour is walked in Chrome** from the first card to the finish, by mouse at 1280, 390 and 320 px, once in each theme, and once by keyboard only. At each step: the lit part isn't covered, the card is fully on screen, nothing scrolls sideways, and there are no page errors.
- **Interruptions are tried by hand:** Back, reload, Exit and Continue, Esc in each dialog, a second tab opened mid-tour, and a reset from another tab.
- Tests, lint, type check and build pass.
- Then the tour issue on the bug board is marked fixed.
