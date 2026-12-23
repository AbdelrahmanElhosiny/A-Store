import { Components, createTheme, Theme } from "@mui/material";
import { Shadows } from "@mui/material/styles";
import colorD from "./colorD";
import colorL from "./colorL";
import { shadow } from "./tokens";

type Mode = "light" | "dark";
type Side = "sell" | "buy" | "neutral";

// -----------------
// Gruvbox roles per mode
// -----------------
// Accents use the variant that keeps text readable on them:
// bright colours on the dark background, faded colours on the light one.
// Text on an accent is always the page background colour.
//
// A few values are chosen so text passes WCAG AA (4.5:1) on the cards (bg1)
// as well as the page. The accents themselves stay Gruvbox's.
const accessible = {
  // light: Gruvbox fg3, the muted grey one step closer to the text colour
  mutedL: "#665c54",
  // light: greenB / orangeB darkened a little (were 3.6 and 4.5 on bg1)
  greenL: "#66611a",
  orangeL: "#aa3a05",
  // light: small text on the gold, a step darker than Gruvbox's darkest (4.4)
  onYellowL: "#161819",
  // dark: cards, nav and dialogs use Gruvbox bg0_s instead of bg1, so the
  // bright accents read better on them (purple 4.8, blue 4.9, grey 4.7;
  // red 3.8, up from 3.4)
  cardD: "#32302f",
};

const palettes = {
  dark: {
    bg: colorD.bg,
    bg1: accessible.cardD,
    bg2: colorD.bg2,
    fg: colorD.fg,
    fgMuted: colorD.grayB,
    sell: colorD.purpleB,
    buy: colorD.blueB,
    red: colorD.redB,
    // text on the red: the bright red needs the darkest Gruvbox background
    // (4.8:1; the page background is 4.3:1)
    onRed: colorD.bgH,
    green: colorD.greenB,
    yellow: colorD.yellowB,
    onYellow: colorD.bg,
    orange: colorD.orangeB,
    shadow: colorD.bgH,
  },
  light: {
    bg: colorL.bg,
    bg1: colorL.bg1,
    bg2: colorL.bg2,
    fg: colorL.fg,
    fgMuted: accessible.mutedL,
    sell: colorL.purpleB,
    buy: colorL.blueB,
    red: colorL.redB,
    onRed: colorL.bg,
    green: accessible.greenL,
    yellow: colorL.yellowB,
    onYellow: accessible.onYellowL,
    orange: accessible.orangeL,
    shadow: colorL.bg3,
  },
};
type Palette = (typeof palettes)[Mode];

// What the bar's icons fill with on hover, each to suit its subject. Two
// aren't Gruvbox's: the heart's pink, as Gruvbox's own is the selling side's
// colour, and the cart's parcel brown.
const barFill = { tour: colorD.greenB, bell: colorD.redB, saved: "#f28fa9", cart: "#c98d5b" };

// The guided tour greys the whole window in either mode, so its light stays
// the bright yellow in both.
const tourColor = { light: colorD.yellowB, grey: "rgb(20 20 20 / 0.68)" };

const fontSans =
  '"Geist Variable", system-ui, -apple-system, "Segoe UI", sans-serif';
const fontMono =
  '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';

// Sharp-edged design: hard offset shadows, no blur.
// MUI elevations 1-4 / 5-12 / 13-24 map to the three shadow levels.
const hardShadows = [
  "none",
  ...Array.from({ length: 24 }, (_, i) =>
    i < 4 ? shadow.s1 : i < 12 ? shadow.s2 : shadow.s3,
  ),
] as Shadows;

// -----------------
// While the guided tour shows
// -----------------
// Above MUI's dialogs (1300) and toasts (1400)
const TOUR_LAYER_Z = 1500;

const tourComponents: Components = {
  // the tour's card must be reachable with a dialog open; the tour keeps
  // Tab between the lit part and the card itself
  MuiModal: { defaultProps: { disableEnforceFocus: true } },
  // a list opened from a lit field reaches past the lit part
  MuiSelect: { defaultProps: { MenuProps: { style: { zIndex: TOUR_LAYER_Z + 1 } } } },
  // with no room for the card beside them, dialogs move up and leave it some
  MuiDialog: {
    styleOverrides: {
      container: {
        "@media (max-width: 1159px)": {
          alignItems: "flex-start",
          height: "calc(100% - var(--tour-card-room, 0px))",
        },
      },
    },
  },
};

// -----------------
// MUI theme for one side in one mode
// -----------------
const createAppTheme = (side: Side, mode: Mode, isTourShown = false): Theme => {
  const p = palettes[mode];
  const main = side === "sell" ? p.sell : side === "buy" ? p.buy : p.fg;

  return createTheme({
    palette: {
      mode,
      primary: { main, contrastText: p.bg },
      error: { main: p.red, contrastText: p.onRed },
      warning: { main: p.yellow, contrastText: p.bg },
      success: { main: p.green, contrastText: p.bg },
      background: { default: p.bg, paper: p.bg1 },
      text: { primary: p.fg, secondary: p.fgMuted },
      divider: p.bg2,
    },
    shape: { borderRadius: 0 },
    shadows: hardShadows,
    typography: {
      fontFamily: fontSans,
      button: { fontFamily: fontMono, fontWeight: 700 },
    },
    components: {
      // no round ripples: focus shows as a square outline (GlobalStyle)
      // MUI removes the outline on its buttons, so they get the same square
      // ring as the rest of the app when focused from the keyboard
      MuiButtonBase: {
        defaultProps: { disableRipple: true },
        styleOverrides: {
          root: {
            "&.Mui-focusVisible": {
              outline: `2px solid var(--primary-color, ${p.fg})`,
              outlineOffset: "2px",
            },
          },
        },
      },
      MuiButton: { defaultProps: { disableElevation: true } },
      // MUI lightens dark-mode surfaces with a gradient; keep them flat
      MuiPaper: { styleOverrides: { root: { backgroundImage: "none" } } },
      MuiChip: { styleOverrides: { root: { borderRadius: 0 } } },
      MuiBadge: { styleOverrides: { badge: { borderRadius: 0 } } },
      // hover and focus highlights on icon buttons are square too
      MuiIconButton: { styleOverrides: { root: { borderRadius: 0 } } },
      ...(isTourShown && tourComponents),
    },
  });
};

export type { Mode, Side, Palette };
export { palettes, barFill, tourColor, fontSans, fontMono, TOUR_LAYER_Z };
export default createAppTheme;
