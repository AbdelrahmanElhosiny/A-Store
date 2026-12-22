import { forwardRef, useCallback, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { keyframes } from "@emotion/react";
import styled from "@emotion/styled";
import { TOUR_LAYER_Z } from "../../styles/theme";
import { color } from "../../styles/tokens";
import { Box, LIGHT_LINE, Size, greyPanels } from "./placement";

interface Props {
  side: "buy" | "sell";
  view: Size; // the whole window
  hole: Box | null;
  sceneKey: string | null; // a new one fades in
  isLeaving?: boolean;
  isBlocked?: boolean; // the lit part is only to look at
  marker?: string | null;
  children: React.ReactNode;
}

const toStyle = ({ top, left, width, height }: Box) => ({ top, left, width, height });

// The grey over the page with a hole for the lit part, and the card in it. A
// direct child of <body>, above MUI's dialogs, which hide everything beside
// them from screen readers: the layer puts itself back.
const TourLayer = forwardRef<HTMLDivElement, Props>(
  ({ side, view, hole, sceneKey, isLeaving = false, isBlocked = false, marker, children }, ref) => {
    const own = useRef<HTMLDivElement | null>(null);
    const setRef = useCallback((element: HTMLDivElement | null) => {
      own.current = element;
      if (typeof ref === "function") ref(element);
      else if (ref) ref.current = element;
    }, [ref]);

    useEffect(() => {
      const layer = own.current;
      if (!layer) return;
      const show = () => {
        if (layer.hasAttribute("aria-hidden")) layer.removeAttribute("aria-hidden");
      };
      show();
      const observer = new MutationObserver(show);
      observer.observe(layer, { attributes: true, attributeFilter: ["aria-hidden"] });
      return () => observer.disconnect();
    }, []);

    return createPortal(
      <Holder
        ref={setRef}
        className={side}
        data-tour-layer=""
        data-lit={marker ?? undefined}
        // A press on the grey or the card leaves the focus where it was: a
        // price cell saves when it loses it, and Esc reaches an open dialog.
        onMouseDown={(event) => event.preventDefault()}
      >
        {greyPanels(hole, view).map((panel, i) => <div key={i} className="grey" style={toStyle(panel)} />)}
        {hole && (
          <div key={sceneKey} className={isLeaving ? "hole leaving" : "hole"} style={toStyle(hole)}>
            <div className="line" />
            <div className="curtain" />
          </div>
        )}
        {hole && (isBlocked || isLeaving) && <div className="pane" style={toStyle(hole)} />}
        {children}
      </Holder>,
      document.body,
    );
  },
);

const appear = keyframes`from { opacity: 0; }`;
const clear = keyframes`from { opacity: 1; }`;

const Holder = styled.div`
  position: fixed;
  inset: 0;
  z-index: ${TOUR_LAYER_Z};
  pointer-events: none;

  .grey, .hole, .pane { position: fixed; }
  .grey { background: ${color.tourGrey}; pointer-events: auto; }
  .pane { pointer-events: auto; }

  .line, .curtain { position: absolute; inset: 0; }
  .line { outline: ${LIGHT_LINE}px solid ${color.tourLight}; animation: ${appear} 0.16s; }
  /* over the lit part it's the same grey, so the hole fades open and shut */
  .curtain { background: ${color.tourGrey}; opacity: 0; animation: ${clear} 0.16s; }
  .leaving .line { opacity: 0; transition: opacity 0.13s; }
  .leaving .curtain { opacity: 1; transition: opacity 0.13s; }

  @media (prefers-reduced-motion: reduce) {
    .line, .curtain { animation: none; }
    .leaving .line, .leaving .curtain { transition: none; }
  }
`;

export default TourLayer;
