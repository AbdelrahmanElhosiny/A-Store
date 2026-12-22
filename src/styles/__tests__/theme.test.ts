import { describe, expect, it } from "vitest";
import createAppTheme from "../theme";

describe("the theme while the guided tour shows", () => {
  it("lets the focus out of dialogs", () => {
    const { components } = createAppTheme("buy", "dark", true);
    expect(components?.MuiModal?.defaultProps).toEqual({ disableEnforceFocus: true });
  });

  it("changes nothing without the tour", () => {
    const { components } = createAppTheme("buy", "dark");
    ["MuiModal", "MuiSelect", "MuiDialog"].forEach((name) => expect(components).not.toHaveProperty(name));
  });
});
