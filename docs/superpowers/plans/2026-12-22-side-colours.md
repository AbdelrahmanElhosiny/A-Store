# Buying and Selling Colours Implementation Plan

> **For agentic workers:** built inline in one session (superpowers:executing-plans). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** the top bar is blue when buying and purple when selling, so the two sides can be told apart at a glance.

**Architecture:** almost everything goes in `HeaderBar` (`src/components/header/headerStyles.ts`), which both headers already use. Children of the bar inherit its text colour instead of setting `color.fg`. The badge's yellow is a new pair of tokens, because `color.yellow` darkens in the light theme.

**Tech Stack:** React 18, Emotion, MUI 5, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-22-side-colours-design.md`

## Global Constraints

- Colours only from `src/styles/tokens.ts`; radius 0; no backgrounds outside the bar change.
- Badge: `#fabd2f` box, `#282828` number, both themes. Switch button: other side's colour, 2px `color.bg` outline.
- No commit or push until the user asks.

## Review Focus

- A guest: "Log in" on the bar is readable, and there is no bell.
- A count of 0: no empty badge box appears.
- Keyboard focus on the bar and in the search box is visible.
- 390 px wide: the bell's number doesn't touch the switch button; no sideways scrolling.
- The phone menu drawer's switch button keeps today's look.

### Task 1: The coloured bar

**Files:**
- Modify: `src/styles/tokens.ts`, `src/styles/GlobalStyle.tsx` (`color.badge`, `color.onBadge`)
- Modify: `src/components/header/headerStyles.ts` (bar, badges, logo, focus, hover, spacing)
- Modify: `src/components/ModeSwitch.tsx` (class `mode-switch`), `NotificationBell.tsx` and `AccountMenu.tsx` (`color: inherit`)
- Test: `src/components/header/__tests__/headerStyles.test.tsx`

- [x] **Step 1:** failing tests: badge and accent text reach 4.5:1 in both themes; a badge of 0 stays hidden. (The switch button's outline is checked in Chrome: jsdom ignores CSS specificity.)
- [x] **Step 2:** run them, expect failures.
- [x] **Step 3:** make the changes above.
- [x] **Step 4:** full tests, lint, type check and build pass.
- [x] **Step 5:** check in Chrome: both sides, both themes, 1280 / 1000 / 390 px, signed in and guest, focus rings, drawer.
