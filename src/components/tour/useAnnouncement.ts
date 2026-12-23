import { useEffect, useState } from "react";
import type { StepContent } from "./useStepContent";

// What a screen reader hears: each step once, when its card shows, and not
// again as the text counts down or the light moves on into a menu
export const useAnnouncement = (shown: StepContent | null, stepId: string): string => {
  const [heard, setHeard] = useState({ about: "", text: "" });
  const about = shown && [stepId, shown.title, shown.account, shown.isLost, shown.why].join("|");
  const part = shown && shown.part > 0 && `Part ${shown.part} of 6, ${shown.partName}.`;
  const text = shown && [part, `${shown.title}.`, shown.why, shown.text].filter(Boolean).join(" ");
  useEffect(() => {
    if (about !== null && text !== null && heard.about !== about) setHeard({ about, text });
  }, [about, text, heard.about]);
  return heard.text;
};
