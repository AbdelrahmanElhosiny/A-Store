import { useEffect, useMemo, useRef } from "react";
import styled from "@emotion/styled";
import { Button, ThemeProvider } from "@mui/material";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { TOUR_PARTS, TOUR_STEPS } from "../../features/tour/steps";
import {
  closeTourDialog,
  continueTour,
  muteTour,
  quietTour,
  showTour,
  startTour,
} from "../../features/tour/tourSlice";
import type { TourPlace } from "../../features/types";
import useSide from "../../hooks/useSide";
import useThemeMode from "../../hooks/useThemeMode";
import createAppTheme from "../../styles/theme";
import AppDialog from "../AppDialog";

const whereStopped = ({ step }: TourPlace): string => {
  const part = TOUR_STEPS.find(({ id }) => id === step)?.part;
  return part ? `Part ${part} of 6: ${TOUR_PARTS[part]}` : "The introduction";
};

// Offers the tour, or to go on with an unfinished one. The popup on a visit
// and the tour button's dialog are the same, but only the popup's Later is
// saved: closing what the visitor opened themselves means nothing.
const TourDialog: React.FC<{ onExited: () => void }> = ({ onExited }) => {
  const dispatch = useAppDispatch();
  const { side } = useSide();
  const { mode } = useThemeMode();
  // without the tour's changes to dialogs: on narrow windows they would move
  // this one up while it fades out
  const theme = useMemo(() => createAppTheme(side, mode), [side, mode]);
  const dialog = useAppSelector(({ tourView }) => tourView.dialog);
  const saved = useAppSelector(({ tour }) => tour.place);
  const isOpen = dialog !== null;

  // while it fades out it stays as it was: Start has made a place by then
  const last = useRef(saved);
  useEffect(() => {
    if (isOpen) last.current = saved;
  }, [isOpen, saved]);
  const place = isOpen ? saved : last.current;

  // one answer: the buttons can still be pressed while it fades
  const answer = (act: () => void) => () => {
    if (!isOpen) return;
    act();
    dispatch(closeTourDialog());
  };
  const start = answer(() => {
    dispatch(startTour({ at: Date.now() }));
    dispatch(showTour());
  });
  const goOn = answer(() => {
    dispatch(continueTour());
    dispatch(showTour());
  });
  const later = answer(() => {
    if (dialog === "visit") dispatch(quietTour({ at: Date.now() }));
  });
  const mute = answer(() => { dispatch(muteTour()); });

  return (
    <ThemeProvider theme={theme}>
      <AppDialog
        isOpen={isOpen}
        onClose={later}
        onExited={onExited}
        title={place ? "Go on with the tour?" : "Want a quick tour?"}
        subtitle={place && whereStopped(place)}
        width={560}
      >
        <Holder>
          <p className="text">
            {place
              ? "Go on from where you stopped, or start over with a new product."
              : "Open a shop, sell something to yourself, ship it and get it back. You press the real buttons on both sides of the site."}
          </p>
          <div className="buttons">
            {place ? <>
              <Button variant="contained" onClick={goOn}>Continue</Button>
              <Button variant="outlined" onClick={start}>Start over</Button>
            </> : <Button variant="contained" onClick={start}>Start the tour</Button>}
            <Button variant="outlined" onClick={later}>Later</Button>
            <button type="button" className="plain" onClick={mute}>Don't show again</button>
          </div>
        </Holder>
      </AppDialog>
    </ThemeProvider>
  );
};

const Holder = styled.div`
  .text { margin: var(--space-m) 0 var(--space-l); }
  .buttons {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-s) var(--space-m);
  }
  .plain {
    font: inherit;
    color: inherit;
    background: none;
    border: 0;
    border-bottom: 2px solid var(--primary-color);
    border-radius: 0;
    padding: 0 0 1px;
    cursor: pointer;
  }
`;

export default TourDialog;
