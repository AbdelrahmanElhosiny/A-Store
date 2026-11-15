import { Link } from "react-router-dom";
import styled from "@emotion/styled";
import { RatingSummary, Store } from "../features/types";
import { ROUTES } from "../constant/routes";
import font from "../styles/font";
import { color } from "../styles/tokens";
import RatingLine from "./reviews/RatingLine";

interface Props {
  store: Store;
  productCount: number;
  rating: RatingSummary; // nothing shows at 0 reviews
}

// One store on the store home: its letter logo, name, rating, tagline and
// how many products it lists. The whole card links to the store's page.
const StoreCard: React.FC<Props> = ({ store, productCount, rating }) => (
  <Holder to={ROUTES.store(store.slug)}>
    <span
      className="logo"
      aria-hidden="true"
      style={{ backgroundColor: store.logoColor }}
    >
      {store.logoLetter}
    </span>
    <span className="text">
      <span className="name">{store.name}</span>
      <RatingLine short summary={rating} />
      <span className="tagline">{store.tagline}</span>
      <span className="count">
        {productCount} {productCount === 1 ? "product" : "products"}
      </span>
    </span>
  </Holder>
);

const Holder = styled(Link)`
  display: flex;
  align-items: flex-start;
  gap: var(--space-m);
  min-width: 0;
  padding: var(--space-m);
  background-color: ${color.bg1};
  border: 1px solid ${color.bg2};
  color: ${color.fg};
  text-decoration: none;
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease;

  @media (hover: hover) {
    &:hover {
      transform: translate(-2px, -2px);
      box-shadow: var(--shadow-2);
      .name {
        color: ${color.primary};
      }
    }
  }

  .logo {
    ${font.ItalicBold}
    flex: none;
    display: grid;
    place-items: center;
    width: 48px;
    height: 48px;
    font-size: 1.5rem;
    color: ${color.bg};
    box-shadow: var(--shadow-1);
  }

  .text {
    display: flex;
    flex-direction: column;
    gap: var(--space-xs);
    min-width: 0;
  }

  .name {
    font-size: 1.1rem;
    font-weight: 600;
    overflow-wrap: anywhere;
  }

  .tagline {
    color: ${color.fgMuted};
    font-size: 0.95rem;
    overflow-wrap: anywhere;
  }

  .count {
    ${font.Bold}
    font-size: 0.85rem;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

export default StoreCard;
