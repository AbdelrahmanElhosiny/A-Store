import { useEffect, useRef } from "react";
import { flushSync } from "react-dom";
import { useNavigate } from "react-router-dom";
import { Button, ThemeProvider, useMediaQuery } from "@mui/material";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { logInAs } from "../../features/cartActions";
import { TOUR_ACCOUNT, TourSide } from "../../features/tour/steps";
import { setItemsStatus } from "../../features/itemSlice";
import { showNotification } from "../../features/notificationSlice";
import { savedDraft } from "../../features/tour/problems";
import { TOUR_BUYER_ID, TOUR_SELLER_ID } from "../../features/tour/tourShipment";
import type { TourPlace } from "../../features/types";
import useIsPhone from "../../hooks/useIsPhone";
import useSide from "../../hooks/useSide";
import { useSideTheme } from "../../hooks/useThemeMode";
import { barOver, closeTopModal } from "./markers";
import { Box, holeAround, placeCard, toastBottom } from "./placement";
import CardText from "./CardText";
import TourCard from "./TourCard";
import TourLayer from "./TourLayer";
import { useAnnouncement } from "./useAnnouncement";
import { useBackInSight } from "./useBackInSight";
import { usePress } from "./usePress";
import { useScene } from "./useScene";
import { ShownStep, useShownStep } from "./useShownStep";
import { useSize } from "./useSize";
import { useStepContent } from "./useStepContent";
import { mainControl } from "./tabStops";
import { putBackForms } from "./tourForms";
import { useTourFocus } from "./useTourFocus";
import { useTourKeys } from "./useTourKeys";
import { useTouringPage } from "./useTouringPage";
import { useView } from "./useView";

const FILL_LABEL = "Fill form";

const Spotlight: React.FC<{ current: ShownStep; onExit: () => void }> = ({ current, onExit }) => {
  const { step, context, goOn, goBack, travel } = current;
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { side } = useSide();
  const theme = useSideTheme(side);
  const isPhone = useIsPhone();
  const isStill = useMediaQuery("(prefers-reduced-motion: reduce)");
  const view = useView();
  const layerRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLElement>(null);

  const { content, api } = useStepContent(current);
  const { scene, isLeaving, redraw } = useScene(content, isStill);
  const sceneKey = scene && !isLeaving ? scene.key : null;

  // however it goes away: Exit, another tab, a reset or a crash
  useEffect(() => putBackForms, []);

  const isGrey = scene === null;
  useEffect(() => {
    if (isGrey) travel?.();
  }, [isGrey, travel]);

  // -----------------
  // Where the card goes
  // -----------------
  const size = useSize(cardRef, scene?.key ?? null);
  const inView = (box: Box): Box => ({ ...box, top: box.top - view.top });
  const placed = scene && size && placeCard({ lit: scene.box && inView(scene.box), card: size, view, isPhone });
  const place = placed && { ...placed, top: placed.top + view.top };

  const windowSize = { width: view.width, height: Math.max(view.height, document.documentElement.clientHeight) };
  const hole = scene && holeAround(scene.box, windowSize, barOver(scene.elements[0]));
  useBackInSight({
    sceneKey, hasLit: scene !== null && scene.elements.length > 0, lit: scene?.box ?? null, hole, redraw,
  });
  useTouringPage(
    sceneKey === null,
    place && size && toastBottom({ lit: hole, card: { ...place, ...size }, view: windowSize }),
    size && size.height + 34,
    isPhone && placed !== null && placed.top > view.height / 2,
  );
  useTourFocus({
    sceneKey, lit: scene && !scene.isLook ? scene.elements : [], cardRef, layerRef,
    isForm: scene?.isForm, isBack: content.isBack,
  });
  useTourKeys({ cardRef, lit: scene?.elements ?? [] });

  const heard = useAnnouncement(sceneKey ? scene : null, step.id);

  // -----------------
  // The card's buttons
  // -----------------
  // All but Exit, which always works
  const once = usePress(sceneKey, sceneKey === content.key);
  // A press by mouse leaves the focus in the field. Leaving it makes the form
  // check it, and make an option's variants: that has to be in place before
  // the form is told anything else, or it works from the values before it.
  const focusMain = () => flushSync(() => {
    cardRef.current?.querySelector<HTMLElement>(".main")?.focus({ preventScroll: true });
  });
  // On a step to do, Next presses what's lit: the tour goes on when the real
  // thing has happened, as when the visitor presses it
  const next = () => {
    if (content.nextIs === "go-on") goOn();
    else if (content.nextIs === "submit") {
      // so the form goes to its first error again, also when it's there still
      if (content.isFixing) focusMain();
      api?.submit?.();
    }
    else mainControl(content.elements)?.click();
  };
  // The visitor stays to see it filled in, and the button becomes Next
  const fill = () => {
    if (!content.fill) return;
    focusMain();
    api?.fill(content.fill);
  };
  // as the product list's own Set to active does
  const makeActive = () => {
    const draft = savedDraft(context);
    if (!draft) return;
    dispatch(setItemsStatus({ ids: [draft.id], status: "active" }));
    dispatch(showNotification({ message: `${draft.name} is now in the shop` }));
  };
  const skip = () => {
    closeTopModal();
    goOn();
  };
  const takeMeThere = () => {
    closeTopModal();
    if (step.page) navigate(step.page(context));
  };
  const changeAccount = (role: TourSide) => {
    closeTopModal();
    dispatch(logInAs(role, role === "seller" ? TOUR_SELLER_ID : TOUR_BUYER_ID));
  };

  return (
    <ThemeProvider theme={theme}>
      <TourLayer
        ref={layerRef}
        side={side}
        view={windowSize}
        hole={hole}
        sceneKey={sceneKey}
        isLeaving={isLeaving}
        isBlocked={scene?.isLook}
        marker={scene?.marker}
      >
        {scene && (
          <TourCard
            key={scene.key}
            ref={cardRef}
            part={scene.part}
            partName={scene.partName}
            steps={scene.steps}
            title={scene.title}
            place={place}
            isLeaving={isLeaving}
            actions={<>
              <button type="button" className="plain" onClick={onExit}>Exit tour</button>
              {scene.hasPrevious && (
                <Button variant="outlined" aria-keyshortcuts="ArrowLeft" onClick={once("previous", () => goBack?.())}>
                  Previous
                </Button>
              )}
              {scene.hasNext && (
                <Button
                  variant="contained"
                  className="main"
                  aria-keyshortcuts="ArrowRight"
                  // keeps the room for its longer name
                  data-room={scene.canFill ? FILL_LABEL : undefined}
                  disabled={!scene.fill && !scene.isNextReady}
                  onClick={scene.fill ? once("fill", fill) : once("next", next)}
                >
                  {scene.fill ? FILL_LABEL : "Next"}
                </Button>
              )}
            </>}
          >
            {scene.why && <p className="text why">{scene.why}</p>}
            <CardText text={scene.text} />
            {(scene.isLost || scene.account || scene.canMakeActive) && (
              <div className="own">
                {scene.isLost && <Button variant="contained" onClick={once("there", takeMeThere)}>Take me there</Button>}
                {/* the main button, too long for the row below */}
                {scene.canMakeActive && (
                  <Button variant="contained" className="main" aria-keyshortcuts="ArrowRight" onClick={once("next", makeActive)}>
                    Make it active
                  </Button>
                )}
                {scene.canSkip && <button type="button" className="plain" onClick={once("skip", skip)}>Skip this step</button>}
                {scene.account && (
                  <Button variant="contained" onClick={once("account", () => scene.account && changeAccount(scene.account))}>
                    {TOUR_ACCOUNT[scene.account].button}
                  </Button>
                )}
              </div>
            )}
          </TourCard>
        )}
        <p role="status" className="visually-hidden">{heard}</p>
      </TourLayer>
    </ThemeProvider>
  );
};

const AtPlace: React.FC<{ place: TourPlace; onExit: () => void }> = ({ place, onExit }) => {
  const current = useShownStep(place);
  return current && <Spotlight current={current} onExit={onExit} />;
};

// The guided tour over the page: everything greyed but the part to press, and
// a card saying what to do. Nothing without a place: another tab can reset the
// demo while this one shows the tour.
const TourSpotlight: React.FC<{ onExit: () => void }> = ({ onExit }) => {
  const place = useAppSelector((state) => state.tour.place);
  return place && <AtPlace place={place} onExit={onExit} />;
};

export default TourSpotlight;
