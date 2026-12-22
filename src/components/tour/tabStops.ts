// Which controls Tab stops at inside the lit part and the card.

const CONTROLS = "a[href], button, input, select, textarea, [tabindex]";

const canFocus = (element: HTMLElement): boolean => {
  if (element.matches(":disabled, input[type=hidden]")) return false;
  if (getComputedStyle(element).visibility === "hidden") return false;
  for (let at: HTMLElement | null = element; at; at = at.parentElement) {
    if (getComputedStyle(at).display === "none") return false;
  }
  return true;
};

// one stop for a group of radios: the picked one, or else the first
const isGroupsStop = (element: HTMLElement, all: HTMLElement[]): boolean => {
  if (!(element instanceof HTMLInputElement) || element.type !== "radio" || !element.name) return true;
  const group = all.filter(
    (other): other is HTMLInputElement =>
      other instanceof HTMLInputElement && other.type === "radio" && other.name === element.name,
  );
  return element === (group.find(({ checked }) => checked) ?? group[0]);
};

export const tabStops = (roots: HTMLElement[]): HTMLElement[] =>
  roots.flatMap((root) => {
    // a lit button is the stop itself, also a menu item, which Tab skips by default
    if (root.matches(CONTROLS)) return canFocus(root) ? [root] : [];
    const inside = Array.from(root.querySelectorAll<HTMLElement>(CONTROLS)).filter(
      (element) => element.tabIndex >= 0 && canFocus(element),
    );
    return inside.filter((element) => isGroupsStop(element, inside));
  });
