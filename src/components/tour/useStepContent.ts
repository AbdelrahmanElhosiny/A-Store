import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { useMediaQuery } from "@mui/material";
import { stepInPart } from "../../features/tour/lookBack";
import { REFUSED } from "../../features/tour/problems";
import { isOutOfReach, missingFill, missingProductFill, reachableTrail } from "../../features/tour/reach";
import {
  TOUR_ACCOUNT, TOUR_DONE_TEXT, TOUR_KEYS_TEXT, TOUR_LOST_TEXT, TOUR_NOTICES, TOUR_PARTS, productFields,
} from "../../features/tour/steps";
import useIsPhone from "../../hooks/useIsPhone";
import { firstError, focusedIn, isPageLoading } from "./markers";
import { useTourFormApi } from "./tourForms";
import { useLitTarget } from "./useLitTarget";
import type { ShownStep } from "./useShownStep";

const SLOW_MS = 1_000; // after this the card shows, so Exit is in reach
const LOST_MS = 3_000; // how long a page may take to show what's needed
const GONE_MS = 200; // the same for a step looked back at, once its page has loaded

// True once nothing on the trail has been on the screen for that long
const useIsMissingFor = (ms: number, isMissing: boolean, where: string): boolean => {
  const [lateAt, setLateAt] = useState<string | null>(null);
  useEffect(() => {
    setLateAt(null);
    if (!isMissing) return;
    const timer = setTimeout(() => setLateAt(where), ms);
    return () => clearTimeout(timer);
  }, [ms, isMissing, where]);
  return isMissing && lateAt === where;
};

// For a step looked back at, which needs nothing: soon after its page is there
const useIsGone = (isMissing: boolean, where: string): boolean => {
  const [goneAt, setGoneAt] = useState<string | null>(null);
  useEffect(() => {
    setGoneAt(null);
    if (!isMissing) return;
    const start = Date.now();
    let loadedAt = start;
    const timer = setInterval(() => {
      const now = Date.now();
      if (isPageLoading() && now - start < SLOW_MS) loadedAt = now;
      else if (now - loadedAt >= GONE_MS) setGoneAt(where);
    }, 50);
    return () => clearInterval(timer);
  }, [isMissing, where]);
  return isMissing && goneAt === where;
};

// What to light for the step the visitor is on, and what the card says and offers
export const useStepContent = ({ step, context, notice, account, isBack, goBack, travel }: ShownStep) => {
  const { pathname } = useLocation();
  const isPhone = useIsPhone();
  const isTouch = useMediaQuery("(pointer: coarse)");
  // a refused save lights the whole form, so the field at fault is in reach
  const isSaving = step.id === "product-save" && !isBack;
  const api = useTourFormApi(step.form?.id(context) ?? (isSaving ? "product" : null));
  const isRefused = isSaving && api !== null && api.hasFailed();
  // a step looked back at comes with what of it can be lit
  const reachable = account ? [] : isBack ? step.trail(context) : reachableTrail(step, context);
  const trail = isRefused && reachable.length > 0 ? [...reachable, "product-form"] : reachable;
  const lit = useLitTarget(trail);

  const isCentred = step.trail(context).length === 0;
  const isElsewhere = !account && !isBack && isOutOfReach(step, context);
  const isMissing = !account && !isCentred && lit.marker === null;
  const where = `${step.id} ${pathname}`;
  const isSlow = useIsMissingFor(SLOW_MS, isMissing, where);
  const isLate = useIsMissingFor(LOST_MS, isMissing, where);
  const isLost = !isBack && isMissing && (isElsewhere || step.isAway === true || isLate);
  const isGone = useIsGone(isBack && isMissing, where);

  // -----------------
  // The main button: Fill form, then Next
  // -----------------
  // not beside the button that opens the form's dialog
  const isAtForm = lit.marker !== null && lit.marker === trail[trail.length - 1];
  const isProduct = step.id === "product-form";
  const fields = isRefused ? productFields(context) : isAtForm ? step.form?.fields(context) : undefined;
  // The form checks itself a few ms after a change, so a wrong value can
  // slip past; Save refuses it
  const isFormReady = !fields || api?.isReady(fields) === true;
  const values = isAtForm ? step.form?.fill?.(context) : undefined;
  const canFill = isAtForm && api !== null && (isRefused || values !== undefined);
  const missing = () => {
    if (!api || !canFill || isFormReady) return null;
    // the picture is optional, so a refused save doesn't ask for it
    return isProduct || isRefused
      ? missingProductFill(context, api.isReady, isProduct)
      : missingFill(values ?? {}, api.isReady);
  };

  const nextIs = step.nextIs?.(context) ?? (step.kind !== "do" ? "go-on" : fields ? "submit" : "press");
  const signedIn = account && context.state.accounts.find(({ id }) =>
    id === context.state.session[account === "seller" ? "sellerId" : "buyerId"]);

  // a draft in the refused form has a text of its own
  const isFixing = isRefused && !context.hasMarker("product-draft");
  const title = isFixing ? REFUSED.title : step.title;

  const content = {
    // a problem has a title of its own
    key: [
      isBack ? "back" : "", travel ? "away" : "", step.id, title,
      account ?? (isLost ? "lost" : isGone ? "gone" : isSlow ? "slow" : lit.marker ?? ""),
    ].join("|"),
    isReady: travel === null &&
      (account !== null || isCentred || isLost || isGone || isSlow || lit.marker !== null),
    elements: lit.elements,
    // in a form longer than the window, the part of it to keep in sight
    findKeep: () => (isRefused ? firstError(lit.elements) : null) ?? focusedIn(lit.elements),
    marker: lit.marker,
    box: lit.box,
    isLook: step.kind === "look",
    isForm: isAtForm && step.form !== undefined,
    isBack,
    steps: stepInPart(step),
    part: step.part,
    partName: step.part === 0 ? "Guided tour" : TOUR_PARTS[step.part],
    title: account ? TOUR_ACCOUNT[account].title : title,
    why: account
      ? signedIn ? `You're signed in as ${signedIn.name}.` : "You're signed out."
      : isBack ? TOUR_DONE_TEXT : notice && TOUR_NOTICES[notice],
    text: account ? TOUR_ACCOUNT[account].text : isLost && !step.isAway
      ? TOUR_LOST_TEXT
      : isFixing
        ? REFUSED.text
      : step.id === "intro-sides" && !isPhone && !isTouch
        ? `${step.text(context)} ${TOUR_KEYS_TEXT}`
        : step.text(context),
    account,
    isLost,
    canFill, // now or once a field is emptied
    fill: missing(), // while there is any, the main button is Fill form
    hasPrevious: goBack !== null,
    hasNext: nextIs !== "make-active" && (isBack || (!account && !isMissing)),
    isFixing,
    canMakeActive: !account && nextIs === "make-active",
    nextIs,
    isNextReady: nextIs !== "off" && isFormReady,
    canSkip: isLost && !step.isRequired,
  };
  return { content, api };
};

export type StepContent = ReturnType<typeof useStepContent>["content"];
