import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { isOnOtherSide, missingProductFill, reachableTrail } from "../../features/tour/reach";
import { TOUR_ACCOUNT, TOUR_LOST_TEXT, TOUR_NOTICES, TOUR_PARTS } from "../../features/tour/steps";
import { useTourFormApi } from "./tourForms";
import { useLitTarget } from "./useLitTarget";
import type { CurrentStep } from "./useTourStep";

const LOST_MS = 3_000; // how long a page may take to show what's needed

// True once nothing on the trail has been on the screen for that long
const useIsLost = (isMissing: boolean, where: string): boolean => {
  const [lostAt, setLostAt] = useState<string | null>(null);
  useEffect(() => {
    setLostAt(null);
    if (!isMissing) return;
    const timer = setTimeout(() => setLostAt(where), LOST_MS);
    return () => clearTimeout(timer);
  }, [isMissing, where]);
  return isMissing && lostAt === where;
};

// What to light for the step the visitor is on, and what the card says and offers
export const useStepContent = ({ step, context, notice, account, hasMarker }: CurrentStep) => {
  const { pathname } = useLocation();
  // a refused save lights the whole form, so the field at fault is in reach
  const isSaving = step.id === "product-save";
  const api = useTourFormApi(step.form?.id(context) ?? (isSaving ? "product" : null));
  const isRefused = isSaving && api !== null && api.hasFailed();
  const reachable = account ? [] : reachableTrail(step, context);
  const trail = isRefused && reachable.length > 0 ? [...reachable, "product-form"] : reachable;
  const lit = useLitTarget(trail);

  const isCentred = step.trail(context).length === 0;
  const isElsewhere = !account && isOnOtherSide(step, context);
  const isMissing = !account && !isCentred && lit.marker === null;
  const isLate = useIsLost(isMissing, `${step.id} ${pathname}`);
  const isLost = isMissing && (isElsewhere || isLate);

  // not beside the button that opens the form's dialog
  const isAtForm = api !== null && lit.marker !== null && lit.marker === trail[trail.length - 1];
  const formFill = isRefused
    ? missingProductFill(context, api.isReady, hasMarker)
    : step.form?.fill?.(context) ?? null;
  const signedIn = account && context.state.accounts.find(({ id }) =>
    id === context.state.session[account === "seller" ? "sellerId" : "buyerId"]);

  const content = {
    key: `${step.id}|${account ?? (isLost ? "lost" : lit.marker ?? "")}`,
    isReady: account !== null || isCentred || isLost || lit.marker !== null,
    elements: lit.elements,
    marker: lit.marker,
    box: lit.box,
    isLook: step.kind === "look",
    part: step.part,
    partName: step.part === 0 ? "Guided tour" : TOUR_PARTS[step.part],
    title: account ? TOUR_ACCOUNT[account].title : step.title,
    why: account
      ? signedIn ? `You're signed in as ${signedIn.name}.` : "You're signed out."
      : notice && TOUR_NOTICES[notice],
    text: account ? TOUR_ACCOUNT[account].text : isLost ? TOUR_LOST_TEXT : step.text(context),
    account,
    isLost,
    fill: isAtForm ? formFill : null,
    // Next goes on; a do step's button is the site's own
    hasNext: !account && !isLost && step.kind !== "do",
    isNextReady: step.kind !== "form" || api?.isReady(step.form?.fields ?? []) === true,
    canSkip: isLost && !step.isRequired,
  };
  return { content, api };
};

export type StepContent = ReturnType<typeof useStepContent>["content"];
