import type { UserEvent } from "@testing-library/user-event";

// Puts the whole text into a field in one paste, not one key at a time:
// each key re-renders and re-validates a Formik form. Pasting took the
// product-save route test from about 1.6 s to 0.8 s.
export const fill = async (user: UserEvent, field: HTMLElement, text: string) => {
  await user.click(field);
  await user.paste(text);
};
