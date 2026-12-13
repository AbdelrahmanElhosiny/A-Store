import { useEffect, useId, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import styled from "@emotion/styled";
import { Button } from "@mui/material";
import CheckIcon from "@mui/icons-material/Check";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { endTour } from "../../features/sessionSlice";
import { TOUR_PANEL_FOCUS_ID, tourProgress } from "../../features/tour";
import useIsPhone from "../../hooks/useIsPhone";
import useNow from "../../hooks/useNow";
import useSide from "../../hooks/useSide";
import { media } from "../../styles/breakpoints";
import font from "../../styles/font";
import { color } from "../../styles/tokens";
import { takeTourPanelFocus } from "./tourPanelLoader";

const FINISH = "That's the whole flow: one order, split by store, moved by the seller.";

// The tour (by its start time) seen through to the end. Its finish text
// stays until Close, even once the visitor leaves the order page. It lives
// out here, not in component state, because switching modes swaps the
// layout and the panel with it. It isn't saved: a reload drops it. A new
// tour has a new start time, so it starts unfinished.
let finishedTour: number | null = null;

// -----------------
// JSX
// -----------------
// The running tour, in both modes (Layout renders it while the tour is
// active). It only shows text and links: each step is read from the state,
// the page and the clock (a parcel arrives on a timer).
const TourPanel: React.FC = () => {
  const dispatch = useAppDispatch();
  const { side, pathname } = useSide();
  const session = useAppSelector((state) => state.session);
  const orders = useAppSelector((state) => state.orders);
  const now = useNow(true);
  const progress = useMemo(
    () => tourProgress({ session, orders }, pathname, now),
    [session, orders, pathname, now],
  );
  const isPhone = useIsPhone();
  const [isOpen, setIsOpen] = useState(false);
  const bodyId = useId();
  const startedAt = session.tour?.status === "active" ? session.tour.startedAt : null;
  useEffect(() => {
    if (progress?.isComplete && startedAt !== null) finishedTour = startedAt;
  }, [progress, startedAt]);
  // started from the card: the panel takes focus once it's on the page
  useEffect(() => {
    if (takeTourPanelFocus(startedAt))
      requestAnimationFrame(() => document.getElementById(TOUR_PANEL_FOCUS_ID)?.focus());
    // only on mount: the request belongs to the tour that mounted the panel
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!progress) return null;

  const isComplete = progress.isComplete || (startedAt !== null && finishedTour === startedAt);
  const steps = isComplete ? progress.steps.map((step) => ({ ...step, done: true })) : progress.steps;
  const current = isComplete ? null : progress.current;
  const index = steps.findIndex(({ id }) => id === current);
  const step = steps[index];
  const where = isComplete ? `all ${steps.length} steps done` : `step ${index + 1} of ${steps.length}`;

  // the panel goes away: focus moves on to the page instead of being lost
  const end = (completed: boolean) => {
    dispatch(endTour({ completed }));
    finishedTour = null;
    document.getElementById("main")?.focus({ preventScroll: true });
  };

  const body = (
    <div className="body" id={bodyId}>
      <ol className="steps">
        {steps.map(({ id, label, done }) => (
          <li key={id} className={done ? "done" : undefined} aria-current={id === current ? "step" : undefined}>
            <span className="mark" aria-hidden="true">
              {done && <CheckIcon fontSize="inherit" />}
            </span>
            {label}
            {done && <span className="visually-hidden"> (done)</span>}
          </li>
        ))}
      </ol>
      {step ? (
        <>
          <p className="hint">{step.hint}</p>
          {step.link && (
            <Link className="tour-link" to={step.link.to}>
              {step.link.label}
            </Link>
          )}
        </>
      ) : (
        <p className="hint">{FINISH}</p>
      )}
      <p className="note">Tick &amp; Tock's Auto-ship is paused while the tour runs.</p>
      <Button variant="outlined" size="small" onClick={() => end(isComplete)}>
        {isComplete ? "Close" : "End tour"}
      </Button>
    </div>
  );

  // Phones: a button that opens the panel along the bottom of the screen.
  // It sits above the listing's sticky "Filter and sort" button.
  if (isPhone)
    return (
      <Holder aria-label="Guided tour" className={`${side} phone${isOpen ? " open" : ""}`}>
        <h2 className="title">
          <button
            type="button"
            id={TOUR_PANEL_FOCUS_ID}
            className="toggle"
            aria-expanded={isOpen}
            aria-controls={isOpen ? bodyId : undefined}
            onClick={() => setIsOpen((open) => !open)}
          >
            Tour, {where}
          </button>
        </h2>
        {isOpen && body}
      </Holder>
    );

  return (
    <Holder aria-label="Guided tour" className={`${side} wide`}>
      <h2 className="title" id={TOUR_PANEL_FOCUS_ID} tabIndex={-1}>
        Tour: {where}
      </h2>
      {body}
    </Holder>
  );
};

// -----------------
// Styled component
// -----------------
const Holder = styled.aside`
  position: fixed;
  z-index: 95; /* over the version chip (90), under the navbar (100) and dialogs */
  box-sizing: border-box;
  background-color: ${color.bg1};
  border: 1px solid ${color.bg2};
  border-top: 4px solid ${color.primary};
  border-radius: 0;
  box-shadow: var(--shadow-2);
  color: ${color.fg};

  &.wide {
    right: 16px;
    bottom: 16px;
    width: 320px;
    max-height: calc(100dvh - var(--nav-height) - 32px);
    overflow-y: auto;
    padding: var(--space-m);
  }

  /* collapsed: just the button, clear of the sticky "Filter and sort" */
  &.phone {
    right: 16px;
    bottom: 80px;
    max-width: calc(100vw - 32px);
    border-top-width: 1px;
  }
  &.phone.open {
    left: 0;
    right: 0;
    bottom: 0;
    max-width: none;
    max-height: 70dvh;
    overflow-y: auto;
    border-width: 4px 0 0;
    padding: 0 var(--page-gutter) var(--space-m);
  }

  .title {
    ${font.Bold}
    margin: 0;
    font-size: 1rem;
  }

  .toggle {
    ${font.Bold}
    font-size: 0.9rem;
    color: ${color.fg};
    background: none;
    border: none;
    border-left: 4px solid ${color.primary};
    padding: var(--space-s) var(--space-m);
    cursor: pointer;
    text-align: left;
  }
  &.open .toggle {
    width: 100%;
    border-left: none;
    padding-inline: 0;
  }

  .body {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-s);
    margin-top: var(--space-s);
  }

  .steps {
    margin: 0;
    padding: 0;
    list-style: none;
    display: grid;
    gap: var(--space-xs);
    font-size: 0.9rem;

    li {
      display: flex;
      gap: var(--space-xs);
      color: ${color.fgMuted};
    }
    li.done {
      color: ${color.fg};
    }
    li[aria-current="step"] {
      ${font.Bold}
      color: ${color.primary};
    }
  }

  .mark {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: 1.1em;
    height: 1.4em;
    color: ${color.green};
  }

  .hint {
    margin: 0;
    overflow-wrap: anywhere;
  }

  .tour-link {
    ${font.Bold}
    color: ${color.primary};
  }

  .note {
    margin: 0;
    font-size: 0.8rem;
    color: ${color.fgMuted};
  }

  ${media.phone} {
    .steps {
      font-size: 0.85rem;
    }
  }
`;

export default TourPanel;
