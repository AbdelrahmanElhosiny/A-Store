import { Ref, useId } from "react";
import styled from "@emotion/styled";
import { Button } from "@mui/material";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { hideTourCard, startTour } from "../../features/sessionSlice";
import { TOUR_STEP_LABELS } from "../../features/tour";
import { media } from "../../styles/breakpoints";
import { color } from "../../styles/tokens";
import { TOUR_PANEL_FOCUS_ID } from "./TourPanel";

interface TourCardProps {
  // the store home focuses it when the footer's "Try the whole flow" opens it
  headingRef?: Ref<HTMLHeadingElement>;
}

// -----------------
// JSX
// -----------------
// The guided tour's invitation on the store home: before a tour starts, or
// after one finished. A running tour shows TourPanel instead; hidden, none.
const TourCard: React.FC<TourCardProps> = ({ headingRef }) => {
  const dispatch = useAppDispatch();
  const tour = useAppSelector((state) => state.session.tour);
  const headingId = useId();
  if (tour && tour.status !== "done") return null;
  const isDone = tour?.status === "done";

  // The button goes away with the card, so focus moves to the panel
  // (Layout renders it once the tour is active).
  const start = () => {
    dispatch(startTour({ at: Date.now() }));
    requestAnimationFrame(() => document.getElementById(TOUR_PANEL_FOCUS_ID)?.focus());
  };
  // the card goes away: focus moves on to the page instead of being lost
  const hide = () => {
    dispatch(hideTourCard());
    document.getElementById("main")?.focus({ preventScroll: true });
  };

  return (
    <Holder aria-labelledby={headingId}>
      <h2 id={headingId} ref={headingRef} tabIndex={-1}>
        Try the whole flow
      </h2>
      {isDone ? (
        <p>You've seen the whole flow.</p>
      ) : (
        <>
          <p>Buy as a shopper, ship it as the store, then watch it arrive. It takes about a minute.</p>
          <ol>
            {TOUR_STEP_LABELS.map(({ id, label }) => (
              <li key={id}>{label}</li>
            ))}
          </ol>
        </>
      )}
      <div className="actions">
        <Button variant="contained" onClick={start}>
          {isDone ? "Run it again" : "Start the tour"}
        </Button>
        <Button variant="outlined" onClick={hide}>
          Hide the tour
        </Button>
      </div>
    </Holder>
  );
};

// -----------------
// Styled component
// -----------------
const Holder = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-s);
  padding: var(--space-l);
  background-color: ${color.bg1};
  border: 1px solid ${color.bg2};
  border-left: 4px solid ${color.primary};
  border-radius: 0;
  box-shadow: var(--shadow-1);

  /* over Home's own h2 margin */
  && h2 {
    margin: 0;
  }

  p {
    margin: 0;
    color: ${color.fgMuted};
  }

  ol {
    margin: 0;
    padding-left: 1.5em;
    list-style: decimal;
    display: grid;
    gap: var(--space-xs);
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-s);
    margin-top: var(--space-s);
  }

  ${media.phone} {
    padding: var(--space-m);
  }
`;

export default TourCard;
