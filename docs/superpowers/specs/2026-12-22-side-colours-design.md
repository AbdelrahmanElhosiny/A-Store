# Buying and selling colours: short design

**Status:** approved 2026-12-22.

**Why:** the two sides are hard to tell apart. They share every background and differ only in small accents. The guided tour (next, its own design) switches sides often, so the difference must be clear at a glance.

**Goal:** you can tell which side you're on from any page, at any scroll position, in both themes and on phones.

**Not changing:** page, card and sidebar backgrounds, the category row, the phone search row, the layout, and the sharp-edged Gruvbox look. No colours from outside Gruvbox.

## Approaches

| | Trade-off |
|---|---|
| **A. Coloured top bar (picked by the user)** | Always on screen because the bar is sticky; keeps Gruvbox; the page below looks the same on both sides |
| B. Tinted pages | Needs non-Gruvbox backgrounds and leaves the bar quiet |
| C. Both | The strongest difference, with the same non-Gruvbox cost; quite pink in the light theme |

## Design

- **Bar:** filled with the side's accent, `color.primary` (blue for buying, purple for selling). Its text, icons and logo use `color.bg`.
- **Number badges** (notifications, cart, Saved): all three match, in the cart badge's plain box with no outline. Bright yellow box (Gruvbox `#fabd2f`) with dark text (`#282828`) in both themes, picked by the user over cream, green, orange, red and dark. `color.yellow` is a darker shade in the light theme, so the badge needs its own tokens. The number is 8.7:1 on its box.
- **Switch button** (picked by the user): the colour of the side it leads to, pink or purple while shopping and blue while selling, with `color.bg` text and a 2px `color.bg` outline so it doesn't blend into the bar.
- **Search box and account square:** unchanged.
- **Keyboard focus ring on the bar:** `color.bg`. Today's ring is the accent, which can't be seen on an accent bar. The search box's ring needs the same change.

## Builder's calls

- The cart's number covers the "C" of "Cart" today. Add enough space for the badge there and on Saved.
- On phones the bell's number touches the switch button. Leave a gap.
- The logo's red is fixed in its SVG; make it follow the text colour in the bar only.
- The switch button is also used in the phone menu drawer, which keeps today's look.
- Hover states on the bar must stay readable.

## Checks

- Text on the bar at 4.5:1 or better in both themes (the mock-up measured 5.4 to 5.9), badge numbers at 4.5:1 or better, and focus rings clearly visible.
- Both sides, both themes, at 1280, 1000 and 390 px wide; signed in and as a guest; no sideways scrolling.
- Tests, lint, type check and build pass.
