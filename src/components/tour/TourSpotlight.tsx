import { useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Button, ThemeProvider, useMediaQuery } from "@mui/material";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { logInAs } from "../../features/cartActions";
import { TOUR_ACCOUNT, TourSide } from "../../features/tour/steps";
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
import { useScene } from "./useScene";
import { useSize } from "./useSize";
import { useStepContent } from "./useStepContent";
import { useTourFocus } from "./useTourFocus";
import { CurrentStep, useTourStep } from "./useTourStep";
import { useTouringPage } from "./useTouringPage";
import { useView } from "./useView";

const Spotlight: React.FC<{ current: CurrentStep; onExit: () => void }> = ({ current, onExit }) => {
  const { step, context, goOn } = current;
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
  );
  useTourFocus({ sceneKey, lit: scene && !scene.isLook ? scene.elements : [], cardRef, layerRef });

  const heard = useAnnouncement(sceneKey ? scene : null, step.id);

  // -----------------
  // The card's buttons
  // -----------------
  // The card stays for a moment while it fades, and by then the tour is on the
  // next step: a second press would act on that one. Exit always works.
  const ifCurrent = (act: () => void) => () => {
    if (sceneKey === content.key) act();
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
            title={scene.title}
            place={place}
            isLeaving={isLeaving}
            actions={<>
              <button type="button" className="plain" onClick={onExit}>Exit tour</button>
              {scene.canSkip && <button type="button" className="plain" onClick={ifCurrent(skip)}>Skip this step</button>}
              {/* Off until the fields are ready. The form checks itself a few
                  ms after a change, so a wrong value can slip past; Save
                  refuses it. */}
              {scene.hasNext && <Button variant="contained" disabled={!scene.isNextReady} onClick={ifCurrent(goOn)}>Next</Button>}
            </>}
          >
            {scene.why && <p className="text why">{scene.why}</p>}
            <CardText text={scene.text} />
            {(scene.fill || scene.isLost || scene.account) && (
              <div className="own">
                {scene.fill && (
                  <Button variant="outlined" onClick={ifCurrent(() => scene.fill && api?.fill(scene.fill))}>Fill it in for me</Button>
                )}
                {scene.isLost && <Button variant="contained" onClick={ifCurrent(takeMeThere)}>Take me there</Button>}
                {scene.account && (
                  <Button variant="contained" onClick={ifCurrent(() => scene.account && changeAccount(scene.account))}>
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
  const current = useTourStep(place);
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
