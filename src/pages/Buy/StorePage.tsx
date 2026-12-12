import { useState } from "react";
import { useParams } from "react-router-dom";
import styled from "@emotion/styled";
import LocalShippingOutlinedIcon from "@mui/icons-material/LocalShippingOutlined";
import { useAppSelector } from "../../app/hooks";
import { deliveryText } from "../../features/delivery";
import { NO_RATING } from "../../features/reviews";
import {
  selectRatingsByStore,
  selectStoreBySlug,
  selectStoreItems,
} from "../../features/selectors";
import { Store } from "../../features/types";
import ProductListing from "../../components/listing/ProductListing";
import RatingLine from "../../components/reviews/RatingLine";
import useDocumentTitle from "../../hooks/useDocumentTitle";
import { media } from "../../styles/breakpoints";
import font from "../../styles/font";
import { color } from "../../styles/tokens";
import Error404 from "../Error404";

const sinceLabel = (since: number) =>
  `Since ${new Date(since).toLocaleDateString("en", {
    month: "long",
    year: "numeric",
  })}`;

// -----------------
// JSX
// -----------------
// a known store; its own component so the 404 keeps its title
const StoreView: React.FC<{ store: Store }> = ({ store }) => {
  useDocumentTitle(store.name);
  const items = useAppSelector((state) => selectStoreItems(state, store.id));
  const rating = useAppSelector((state) => selectRatingsByStore(state)[store.id] ?? NO_RATING);
  // a banner that fails to load gives way to the logo band
  const [bannerFailed, setBannerFailed] = useState(false);

  return (
    <Holder>
      <header className="store-head">
        {store.banner && !bannerFailed ? (
          <img
            className="banner"
            src={store.banner}
            alt=""
            loading="eager"
            decoding="async"
            // lowercase: React 18 doesn't know fetchPriority yet
            {...{ fetchpriority: "high" }}
            draggable={false}
            onError={() => setBannerFailed(true)}
          />
        ) : (
          // no picture (or it failed): a band in the store's colour with its letter
          <div
            className="banner band"
            aria-hidden="true"
            style={{ backgroundColor: store.logoColor }}
          >
            <span className="letter">{store.logoLetter}</span>
          </div>
        )}
        <div className="intro">
          <h2>{store.name}</h2>
          <p className="tagline">{store.tagline}</p>
          <RatingLine summary={rating} />
          <p className="since">{sinceLabel(store.since)}</p>
          <p className="delivery">
            <LocalShippingOutlinedIcon fontSize="small" aria-hidden="true" />
            <span>{deliveryText(store)}</span>
          </p>
        </div>
      </header>

      <ProductListing items={items} title="Products" showStoreFilter={false} />
    </Holder>
  );
};

// /store/:slug. An unknown store is a 404.
const StorePage = () => {
  const { slug = "" } = useParams();
  const store = useAppSelector((state) => selectStoreBySlug(state, slug));
  // keyed: another store starts with its own banner
  return store ? <StoreView key={store.id} store={store} /> : <Error404 />;
};

// -----------------
// Styled component
// -----------------
const Holder = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-xl);

  .store-head {
    display: flex;
    flex-direction: column;
    border: 1px solid ${color.bg2};
    background-color: ${color.bg1};
  }

  .banner {
    display: block;
    width: 100%;
    height: clamp(120px, 18vw, 200px);
    object-fit: cover;
  }

  .band {
    /* the padding stays inside the full width, so a phone doesn't scroll sideways */
    box-sizing: border-box;
    display: flex;
    align-items: center;
    padding-inline: var(--space-l);
  }

  .letter {
    ${font.ItalicBold}
    font-size: clamp(3rem, 9vw, 5.5rem);
    line-height: 1;
    color: ${color.bg};
  }

  .intro {
    display: flex;
    flex-direction: column;
    gap: var(--space-xs);
    padding: var(--space-l);
    border-top: 4px solid ${color.primary};

    ${media.phone} {
      padding: var(--space-m);
    }

    h2 {
      margin: 0;
      overflow-wrap: anywhere;
    }

    p {
      margin: 0;
      overflow-wrap: anywhere;
    }
  }

  .tagline {
    color: ${color.fgMuted};
  }

  .delivery {
    display: flex;
    align-items: center;
    gap: var(--space-xs);
    margin: 0;
    color: ${color.fgMuted};
    font-size: 0.9rem;
  }

  .since {
    ${font.Bold}
    font-size: 0.85rem;
  }
`;

export default StorePage;
