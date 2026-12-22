import { afterEach, describe, expect, it } from "vitest";
import { cleanup } from "@testing-library/react";
import { Badge } from "@mui/material";
import { palettes } from "../../../styles/theme";
import { renderWithStore } from "../../../test/renderWithStore";
import { HeaderBar } from "../headerStyles";

afterEach(cleanup);

// WCAG contrast of two hex colours
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const part = parseInt(hex.slice(at, at + 2), 16) / 255;
    return part <= 0.03928 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
};

describe("the coloured bar", () => {
  it.each(["light", "dark"] as const)("keeps its text readable on both sides (%s)", (mode) => {
    const { bg, buy, sell } = palettes[mode];
    expect(contrast(bg, buy)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(bg, sell)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(["light", "dark"] as const)("has a readable number in the badge (%s)", (mode) => {
    expect(contrast(palettes[mode].onYellow, palettes[mode].yellow)).toBeGreaterThanOrEqual(4.5);
  });

  it("shows no badge for a count of 0", () => {
    renderWithStore(<HeaderBar><Badge badgeContent={0} color="primary">icon</Badge></HeaderBar>);
    expect(document.querySelector(".MuiBadge-badge")).toHaveClass("MuiBadge-invisible");
    expect(getComputedStyle(document.querySelector(".MuiBadge-badge")!).transform).toContain("scale(0)");
  });
});
