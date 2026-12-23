import { Global, css } from "@emotion/react";
import { navHeight } from "./navHeight";
import { media } from "./breakpoints";
import size from "./size";
import { Mode, Palette, barFill, palettes, fontMono, fontSans, tourColor } from "./theme";
import { color } from "./tokens";
import { visuallyHidden } from "./visuallyHidden";

type ThemeType = "sell" | "buy";

const GlobalStyle = () => {
  return <Global styles={style} />;
};

// colour variables for one mode
const modeVars = (mode: Mode, p: Palette) => css`
  color-scheme: ${mode};

  --color-bg: ${p.bg};
  --color-bg-1: ${p.bg1};
  --color-bg-2: ${p.bg2};
  --color-fg: ${p.fg};
  --color-fg-muted: ${p.fgMuted};
  --color-red: ${p.red};
  --color-on-red: ${p.onRed};
  --color-green: ${p.green};
  --color-yellow: ${p.yellow};
  --color-on-yellow: ${p.onYellow};
  --color-orange: ${p.orange};
  --color-shadow: ${p.shadow};

  --sell-color: ${p.sell};
  --buy-color: ${p.buy};
`;

const style = css`
  :root {
    ${modeVars("light", palettes.light)}

    /* the top bar's icons on hover, the same in both modes */
    --color-fill-tour: ${barFill.tour};
    --color-fill-bell: ${barFill.bell};
    --color-fill-saved: ${barFill.saved};
    --color-fill-cart: ${barFill.cart};

    /* the guided tour, the same in both modes */
    --color-tour-light: ${tourColor.light};
    --color-tour-grey: ${tourColor.grey};

    /* fonts */
    --font-sans: ${fontSans};
    --font-mono: ${fontMono};

    /* sizes */
    --size-xs: 14px;
    --size-s: 16px;
    --size-m: 20px;
    --size-l: 30px;
    --size-xl: 40px;

    /* spacing */
    --space-xs: 4px;
    --space-s: 8px;
    --space-m: 16px;
    --space-l: 24px;
    --space-xl: 32px;
    --space-xxl: 48px;

    /* layout */
    --page-gutter: clamp(16px, 4vw, 48px);
    /* The right gutter, less the scrollbar when there is one (100vw counts
       it, 100% doesn't). Content then ends at the same spot on short and long
       pages, while backgrounds still reach the edge. Only for the padding of
       full-width blocks: 100% is the parent's width. */
    --page-gutter-end: max(8px, calc(var(--page-gutter) - (100vw - 100%)));
    --nav-height: ${navHeight("sell", false)}px;

    /* sharp edges: square corners, hard shadows */
    --radius: 0;
    --shadow-1: 2px 2px 0 0 var(--color-shadow);
    --shadow-2: 4px 4px 0 0 var(--color-shadow);
    --shadow-3: 8px 8px 0 0 var(--color-shadow);
  }

  /* follow the system until the app sets data-theme */
  @media (prefers-color-scheme: dark) {
    :root:not([data-theme="light"]) {
      ${modeVars("dark", palettes.dark)}
    }
  }
  :root[data-theme="dark"] {
    ${modeVars("dark", palettes.dark)}
  }

  /* no blue flash when tapping links and buttons on phones;
     keyboard users still get the focus ring below */
  html {
    -webkit-tap-highlight-color: transparent;
  }

  body {
    background-color: ${color.bg};
    color: ${color.fg};
    font-family: var(--font-sans);
    /* clip, not hidden: hidden would break the sticky navbar */
    overflow-x: clip;
  }

  /* An open MUI menu or dialog hides the page's scrollbar (inline styles on
     body), and the page jumps wider. With a mouse the bar takes up room, so it
     stays; touch screens have no such bar and keep MUI's scroll lock. */
  @media (hover: hover) and (pointer: fine) {
    body {
      overflow-x: clip !important;
      overflow-y: visible !important;
      padding-right: 0 !important;
    }
  }

  h1 {
    font-size: clamp(28px, 7vw, ${size.xl});
  }
  h2 {
    font-size: clamp(22px, 5vw, ${size.l});
  }

  .buy {
    --nav-height: ${navHeight("buy", false)}px;
    --primary-color: ${color.buy};
  }

  ${media.phone} {
    .buy { --nav-height: ${navHeight("buy", true)}px; }
  }

  .sell {
    --nav-height: ${navHeight("sell", false)}px;
    --primary-color: ${color.sell};
  }

  /* An outlined red button whose text is in the page's colour: the bright
     red is only 3.8-4.3:1 as text in dark mode, so the outline carries the
     red. (The small red Remove buttons keep their red text: a known gap.) */
  .error-outline.MuiButton-outlinedError:not(.Mui-disabled) {
    color: ${color.fg};
    border-color: ${color.red};
  }

  /* hidden on screen, still read by screen readers */
  .visually-hidden {
    ${visuallyHidden}
  }

  /* square focus ring for keyboard users */
  :focus-visible {
    outline: 2px solid var(--primary-color, ${color.fg});
    outline-offset: 2px;
  }
  /* headings get focus after a page change (useRouteFocus): no ring there */
  h1[tabindex="-1"]:focus,
  h2[tabindex="-1"]:focus {
    outline: none;
  }
`;

export type { ThemeType };
export default GlobalStyle;
