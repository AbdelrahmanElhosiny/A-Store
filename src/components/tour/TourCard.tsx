import { forwardRef } from "react";
import { keyframes } from "@emotion/react";
import styled from "@emotion/styled";
import font from "../../styles/font";
import { color } from "../../styles/tokens";
import { CardPlace } from "./placement";
import { plainButton } from "./plainButton";

interface Props {
  part: number; // 0: the introduction
  partName: string;
  steps: { at: number; of: number }; // of this part, for the blocks
  title: string;
  children: React.ReactNode; // the text, and buttons of its own
  actions: React.ReactNode; // the last row
  place: CardPlace | null; // null until it's measured: unseen
  isLeaving?: boolean;
}

const TourCard = forwardRef<HTMLElement, Props>(
  ({ part, partName, steps, title, children, actions, place, isLeaving = false }, ref) => {
    const isSideways = place?.arrow === "left" || place?.arrow === "right";
    return (
      <Holder
        ref={ref}
        aria-label="Guided tour"
        className={isLeaving ? "leaving" : undefined}
        style={place ? { top: place.top, left: place.left } : { top: 0, left: 0, opacity: 0, animation: "none" }}
      >
        <p className="strip">
          <span>{part > 0 && `Part ${part} of 6 · `}{partName}</span>
          <span className="visually-hidden">Step {steps.at} of {steps.of}</span>
          <span className={steps.of > 6 ? "blocks many" : "blocks"} aria-hidden="true">
            {Array.from({ length: steps.of }, (_, i) => <i key={i} className={i < steps.at ? "filled" : undefined} />)}
          </span>
        </p>
        <div className="body">
          {/* gets the focus when there's nothing to press */}
          <h2 tabIndex={-1}>{title}</h2>
          {children}
          <div className="actions">{actions}</div>
        </div>
        {place?.arrow && (
          <span
            className={`arrow ${place.arrow}`}
            style={isSideways ? { top: place.arrowAt } : { left: place.arrowAt }}
          />
        )}
      </Holder>
    );
  },
);

const rise = keyframes`
  from { opacity: 0; transform: translateY(4px); }
`;

const Holder = styled.section`
  position: fixed;
  box-sizing: border-box;
  /* as wide as the strip needs for one line; the body wraps to that */
  width: max-content;
  min-width: 300px;
  max-width: 360px;
  background: ${color.bg};
  color: ${color.fg};
  font-family: var(--font-sans);
  font-size: 15px;
  line-height: 1.45;
  box-shadow: var(--shadow-2);
  border-radius: var(--radius);
  pointer-events: auto;
  animation: ${rise} 0.16s ease-out;
  &.leaving {
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.13s;
  }

  .strip {
    ${font.Bold}
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 6px;
    margin: 0;
    padding: 7px 16px;
    font-size: 13px;
    background: ${color.primary};
    color: ${color.bg};
  }
  .strip span { white-space: nowrap; }
  /* they give way to the name, so both stay on one line */
  .blocks { display: flex; gap: 3px; min-width: 0; }
  .blocks i { box-sizing: border-box; width: 12px; min-width: 3px; height: 6px; border: 1px solid currentColor; }
  .blocks.many i { width: 8px; }
  .blocks .filled { background: currentColor; }

  .body { box-sizing: border-box; width: 0; min-width: 100%; padding: 14px 16px; }
  h2 { margin: 0; font-size: 18px; font-weight: 700; line-height: 1.25; }
  h2:focus { outline: none; }
  p.text { margin: 4px 0 0; text-wrap: pretty; font-variant-numeric: tabular-nums; } /* no word alone on the last line */
  .whole { display: inline-block; }
  p.text.why { font-weight: 600; }
  .own { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-s) 14px; margin-top: 12px; }
  .actions { display: flex; align-items: center; gap: 10px; margin-top: 12px; min-height: 36px; }
  .actions > * { flex-shrink: 0; white-space: nowrap; }
  .actions .MuiButton-root { padding-inline: 10px; } /* the row fits a card this wide */
  .actions > :first-of-type { margin-right: auto; }
  /* as wide as its longer name, so it stays as it is when the name changes */
  .main[data-room] { display: inline-grid; justify-items: center; }
  .main[data-room]::after { content: attr(data-room); height: 0; overflow: hidden; visibility: hidden; }

  .plain { ${plainButton} }

  /* under the card's edge by 1px, so no line shows between them */
  .arrow {
    position: absolute;
    width: 26px;
    height: 14px;
    clip-path: polygon(50% 0, 100% 100%, 0 100%);
    background: ${color.bg};
  }
  /* on top it joins the strip */
  .arrow.up { top: -13px; margin-left: -13px; background: ${color.primary}; }
  .arrow.down { bottom: -13px; margin-left: -13px; transform: scaleY(-1); }
  .arrow.left { left: -19px; margin-top: -7px; transform: rotate(-90deg); }
  .arrow.right { right: -19px; margin-top: -7px; transform: rotate(90deg); }

  @media (max-width: 389px) { .blocks { gap: 2px; } }
  @media (max-width: 340px) { .strip, .body { padding-inline: 12px; } }
  @media (max-width: 767px) { width: calc(100vw - 20px); min-width: 0; max-width: none; }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
    &.leaving { transition: none; }
  }
`;

export default TourCard;
