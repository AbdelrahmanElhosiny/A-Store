import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import styled from "@emotion/styled";
import { Button, ThemeProvider } from "@mui/material";
import { ROUTES } from "../../constant/routes";
import { sellerProductsLink } from "../../features/products";
import { stepInPart } from "../../features/tour/lookBack";
import { TOUR_PARTS, TOUR_STEPS } from "../../features/tour/steps";
import useIsPhone from "../../hooks/useIsPhone";
import useSide from "../../hooks/useSide";
import { useSideTheme } from "../../hooks/useThemeMode";
import { placeCard, toastBottom } from "./placement";
import TourCard from "./TourCard";
import TourLayer from "./TourLayer";
import { useSize } from "./useSize";
import { useTourFocus } from "./useTourFocus";
import { useTouringPage } from "./useTouringPage";
import { useView } from "./useView";

const TITLE = "You've finished the tour";
// only the steps nobody can skip, so it's true for everyone
const DONE = "You put a product on sale, bought it as a shopper, then packed and shipped it.";
const ACCOUNTS =
  "You're still signed in as Mona and Ahmed, and all you did is still here. Reset demo data at the bottom of the page clears it.";

const LEFT_OUT = [
  { name: "Sizes and colours", path: ROUTES.sellerProductNew },
  { name: "Drafts", path: sellerProductsLink({ status: "draft" }) },
  { name: "Replying to reviews", path: ROUTES.sellerOrders },
  { name: "Buy again", path: ROUTES.accountOrders },
  { name: "Addresses", path: ROUTES.accountAddresses },
  { name: "Cards", path: ROUTES.accountPayments },
];

const LAST_STEP = stepInPart(TOUR_STEPS[TOUR_STEPS.length - 1]);
const NOTHING_LIT: HTMLElement[] = [];

// The tour's last card, in the middle of the grey page. The tour is saved as
// finished by the time it shows.
const TourFinish: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { side } = useSide();
  const theme = useSideTheme(side);
  const isPhone = useIsPhone();
  const view = useView();
  const layerRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLElement>(null);
  const size = useSize(cardRef, "finish");
  const place = size && placeCard({ lit: null, card: size, view, isPhone });

  useTouringPage(false, place && size && toastBottom({ lit: null, card: { ...place, ...size }, view }), null);
  useTourFocus({ sceneKey: "finish", lit: NOTHING_LIT, cardRef, layerRef });

  // a screen reader reads what changes in a live region, not what's there at first
  const [heard, setHeard] = useState("");
  useEffect(() => setHeard(`${TITLE}. ${DONE} ${ACCOUNTS}`), []);

  return (
    <ThemeProvider theme={theme}>
      <TourLayer ref={layerRef} side={side} view={view} hole={null} sceneKey="finish">
        <TourCard
          ref={cardRef}
          part={6}
          partName={TOUR_PARTS[6]}
          steps={LAST_STEP}
          title={TITLE}
          place={place}
          actions={<Button variant="contained" style={{ margin: "0 0 0 auto" }} onClick={onClose}>Close</Button>}
        >
          <p className="text">{DONE}</p>
          <More>
            <p className="text">{ACCOUNTS}</p>
            <p className="text">There's more to try:</p>
            <ul>
              {LEFT_OUT.map(({ name, path }) => (
                <li key={name}><Link to={path} onClick={onClose}>{name}</Link></li>
              ))}
            </ul>
          </More>
        </TourCard>
        <p role="status" className="visually-hidden">{heard}</p>
      </TourLayer>
    </ThemeProvider>
  );
};

const More = styled.div`
  && p.text { margin-top: 10px; }
  ul {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 14px;
    margin: 4px 0 0;
    padding: 0;
    list-style: none;
  }
  a { color: inherit; text-decoration-color: var(--primary-color); text-underline-offset: 3px; }
`;

export default TourFinish;
