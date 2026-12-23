import { useRef } from "react";

const DOUBLE_MS = 400; // the second half of a double press
const ANSWER_MS = 1_000; // how long the page may take to answer a press

// For the card's buttons. A press counts once: not again while the page is
// still answering it, not on a card that's fading, and not on the next step's
// card, which can be in the same place by the second press. Nor on another
// button at once: Fill form has become Next by then.
export const usePress = (sceneKey: string | null, isCurrent: boolean) => {
  const last = useRef({ sceneKey: "", button: "", at: 0 });
  return (button: string, act: () => void) => () => {
    if (sceneKey === null || !isCurrent) return;
    const { current: was } = last;
    const since = Date.now() - was.at;
    const isSameButton = was.sceneKey === sceneKey && was.button === button;
    const pause = isSameButton ? ANSWER_MS : DOUBLE_MS;
    if (since >= 0 && since < pause) return;
    last.current = { sceneKey, button, at: Date.now() };
    act();
  };
};
