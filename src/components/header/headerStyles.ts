import { css, SerializedStyles } from "@emotion/react";
import styled from "@emotion/styled";
import font from "../../styles/font";
import { color } from "../../styles/tokens";
import { media } from "../../styles/breakpoints";
import { NAV_ROW } from "../../styles/navHeight";

// The original navbar's filling link bar, shared by category navigation.
export const linkStyle = css`
  .link {
    --color: ${color.fg};
    user-select: none;
    -webkit-user-drag: none;
    position: relative;
    text-decoration: none;
    color: var(--color);
    transition: color 0.3s;
    z-index: 0;
    padding: 0.15em 0.6em;
    white-space: nowrap;
    &::after {
      content: "";
      position: absolute;
      background-color: var(--color);
      width: 0.3em;
      inset: 0;
      z-index: -1;
      transition: width 0.4s;
    }
    &:hover, &:focus-visible {
      color: ${color.bg};
      &::after { width: 100%; }
    }
    &.active { --color: ${color.primary}; }
  }
`;

// The header's menus: a short fade in place, in ms
export const MENU_FADE = { enter: 140, exit: 110 };

// MUI draws a menu in the page's corner for a frame, then moves it to its
// button (sets "top"). With so short a fade that can show, so it's unseen
// until then. Opacity, as a hidden item can't take focus.
export const hideUntilPlaced = css`
  .MuiPopover-paper:not([style*="top:"]) { opacity: 0 !important; }
`;

export const truncate = css`
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

// Hovered with a mouse, or its menu is open.
const lit = (styles: SerializedStyles) => css`
  &[aria-expanded="true"] { ${styles} }
  @media (hover: hover) { &:hover { ${styles} } }
`;

// The bar is filled with the side's colour, so you can always tell buying
// from selling. What's in it takes the bar's text colour; the search box
// keeps its own.
export const HeaderBar = styled.div`
  box-sizing: border-box;
  height: ${NAV_ROW.bar}px;
  background: ${color.primary};
  color: ${color.bg};
  display: flex;
  flex-wrap: nowrap;
  > * { flex-shrink: 0; }
  /* enough to type in: a long store name gives way first */
  > form { flex-shrink: 1; min-width: 140px; margin-right: auto; }
  .spacer { flex: 1; min-width: 0; }
  align-items: center;
  gap: var(--space-m);
  padding-inline: var(--page-gutter) var(--page-gutter-end);
  min-width: 0;
  .logo {
    ${font.Bold}
    display: flex;
    align-items: center;
    gap: var(--space-s);
    /* a bigger target, without moving the logo */
    padding: var(--space-xs) var(--space-s);
    margin-inline: calc(-1 * var(--space-s));
    color: inherit;
    text-decoration: none;
    white-space: nowrap;
    /* it tips on its rear wheel */
    svg { width: 2.6em; flex-shrink: 0; overflow: visible; transform-origin: 38% 90%; transition: transform 0.2s; }
    /* the logo's own red is lost on the coloured bar */
    svg * { fill: currentColor; }
    svg .basket { fill: ${color.yellow}; opacity: 0; transition: opacity 0.2s; }
    /* hover: the basket fills and the cart tips back */
    @media (hover: hover) {
      &:hover svg { transform: rotate(-12deg); }
      &:hover .basket { opacity: 1; }
    }
    @media (prefers-reduced-motion: reduce) {
      &:hover svg { transform: none; }
    }
  }
  /* out at the corner, so the icon can be seen filling */
  .MuiBadge-badge {
    top: -2px;
    right: -4px;
    background: ${color.yellow};
    color: ${color.onYellow};
    box-shadow: 0 0 0 2px ${color.primary};
  }
  /* the other side's colour, outlined so it doesn't blend into the bar */
  > .MuiButton-root.mode-switch {
    box-shadow: 0 0 0 2px ${color.bg};
    &:hover { color: ${color.bg}; }
  }
  /* hover: the switch button and the phone's menu button change shade. Mice
     only, as a tap would leave it on. */
  > .mode-switch, > .menu-button {
    transition: background-color 0.2s;
    @media (hover: hover) {
      &:hover { background-color: color-mix(in srgb, ${color.primary} 75%, ${color.fg}); }
    }
  }
  /* The other buttons light up like the logo: the icon fills with its own
     colour and makes a small move. They stay lit while their menu is open. */
  > .tour, > .bell, > .saved, > .cart, > .account {
    color: inherit;
    border-radius: 0;
    &, &:hover { background-color: transparent; }
    .bar-icon { display: grid; isolation: isolate; transition: transform 0.2s; > * { grid-area: 1 / 1; } }
    /* While the fill fades, its opacity would lift it over the outline, and
       the icon would flash as one solid colour. */
    .bar-fill + * { z-index: 1; }
    .bar-fill { color: var(--fill); opacity: 0; transition: opacity 0.2s; }
    /* the letter switches partway: fading both would hide it for a moment */
    .avatar { transition: background-color 0.2s, color 0s 0.07s; }
    .arrow { transition: transform 0.2s; }
    ${lit(css`
      .bar-fill { opacity: 1; }
      .bar-icon, .arrow { transform: var(--move); }
      /* the account's own colour is set on the element */
      .avatar { background-color: ${color.bg} !important; color: ${color.primary}; }
    `)}
    @media (prefers-reduced-motion: reduce) {
      && { .bar-icon, .arrow { transform: none; } }
    }
  }
  > .tour { --fill: ${color.fillTour}; --move: rotate(40deg); }
  > .bell { --fill: ${color.fillBell}; --move: rotate(14deg); }
  > .saved { --fill: ${color.fillSaved}; --move: scale(1.18); }
  > .cart { --fill: ${color.fillCart}; --move: rotate(-12deg); }
  > .account { --fill: ${color.yellow}; --move: translateY(3px); }
  /* the usual ring is the bar's own colour */
  > a, > button { &:focus-visible, &.Mui-focusVisible { outline-color: ${color.bg}; } }
  .divider { width: 2px; height: 28px; background: currentColor; opacity: 0.35; }
  > .theme-switch { --track: ${color.bg}; --on: ${color.fg}; }
  > .mode-switch:focus-visible, > .mode-switch.Mui-focusVisible { outline-offset: 4px; }
  ${media.narrow} { gap: var(--space-s); }
  &.phone {
    gap: var(--space-xs);
    .spacer { min-width: 0; }
    .logo { min-width: 44px; min-height: 44px; justify-content: center; }
    .MuiButton-root, .MuiIconButton-root { min-width: 44px; min-height: 44px; border-radius: 0; }
    /* :where, so the hover colour still wins */
    > :where(.MuiIconButton-root) { color: inherit; }
    .MuiSvgIcon-root { font-size: 28px; }
    /* clear of the logo */
    .mode-switch { margin-left: var(--space-xs); }
  }
`;

export const PhoneSearchRow = styled.div`
  box-sizing: border-box;
  height: ${NAV_ROW.search}px;
  display: flex;
  align-items: center;
  padding-inline: var(--page-gutter) var(--page-gutter-end);
  background: ${color.bg1};
  border-bottom: 1px solid ${color.bg2};
  form { max-width: none; height: 46px; }
  .MuiIconButton-root { min-width: 44px; min-height: 44px; padding: 4px; }
  .MuiSvgIcon-root { font-size: 28px; }
`;
