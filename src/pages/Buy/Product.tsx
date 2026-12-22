import { useId, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import styled from "@emotion/styled";
import LocalShippingOutlinedIcon from "@mui/icons-material/LocalShippingOutlined";
import { useAppSelector } from "../../app/hooks";
import { ROUTES } from "../../constant/routes";
import {
  selectRatingsByItem,
  selectReviewsForItem,
  selectShopItem,
  selectStoreItems,
  selectStoresById,
  selectUnitsSoldByItem,
} from "../../features/selectors";
import { applyListing } from "../../features/listing/applyListing";
import { EMPTY_QUERY } from "../../features/listing/listingQuery";
import { deliveryText } from "../../features/delivery";
import { itemPriceProps } from "../../features/pricing";
import { NO_RATING } from "../../features/reviews";
import { Item, Variant } from "../../features/types";
import { defaultVariant, findVariant } from "../../features/variants";
import BuyCard from "../../components/BuyCard";
import CartControl from "../../components/CartControl";
import PriceTag from "../../components/PriceTag";
import RecentlyViewedRow from "../../components/RecentlyViewedRow";
import RatingLine from "../../components/reviews/RatingLine";
import ReviewList from "../../components/reviews/ReviewList";
import SaveButton from "../../components/SaveButton";
import VariantPicker from "../../components/VariantPicker";
import useDocumentTitle from "../../hooks/useDocumentTitle";
import useRecordView from "../../hooks/useRecordView";
import stockInfo from "../../utils/stockInfo";
import { media } from "../../styles/breakpoints";
import font from "../../styles/font";
import { color } from "../../styles/tokens";
import Error404 from "../Error404";

// how many of the store's other products show under the product
const MORE_FROM_STORE = 4;

// -----------------
// JSX
// -----------------
// an active item; its own component so the 404 keeps its title
const ProductView: React.FC<{ item: Item }> = ({ item }) => {
  const { name, description, stockNum, image } = item;
  useDocumentTitle(name);
  useRecordView(item.id);
  const storesById = useAppSelector(selectStoresById);
  const unitsSold = useAppSelector(selectUnitsSoldByItem);
  const ratings = useAppSelector(selectRatingsByItem);
  const storeItems = useAppSelector((state) =>
    selectStoreItems(state, item.storeId),
  );
  const reviews = useAppSelector((state) => selectReviewsForItem(state, item.id));
  const [hasFailed, setHasFailed] = useState(false);
  const nameId = useId();
  const moreId = useId();
  const reviewsId = useId();
  const store = storesById[item.storeId];

  // The picked variant is in the address (?variant=), so a refresh or a
  // shared link keeps it. Unknown or missing: the first in stock.
  const [params, setParams] = useSearchParams();
  const selected = findVariant(item, params.get("variant")) ?? defaultVariant(item);
  const select = (variant: Variant) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.set("variant", variant.id);
        return next;
      },
      { replace: true },
    );
  const stock = stockInfo(selected ? selected.stockNum : stockNum, store?.lowStockAt);

  // the store's other products, best-selling first
  const moreItems = useMemo(
    () =>
      applyListing(
        storeItems.filter(({ id }) => id !== item.id),
        EMPTY_QUERY,
        { storesById, unitsSold, ratings },
      ).slice(0, MORE_FROM_STORE),
    [storeItems, item.id, storesById, unitsSold, ratings],
  );

  return (
    <Holder>
      <section className="product" aria-labelledby={nameId}>
        <div className="picture">
          {image && !hasFailed ? (
            <img
              src={image}
              alt=""
              loading="eager"
              decoding="async"
              // the largest thing on the page: fetch it first (lowercase:
              // React 18 doesn't know fetchPriority yet)
              {...{ fetchpriority: "high" }}
              draggable={false}
              onError={() => setHasFailed(true)}
            />
          ) : (
            // no picture (or it failed to load): the first letter
            <span className="placeholder" aria-hidden="true">
              {name.trim().charAt(0).toUpperCase() || "?"}
            </span>
          )}
        </div>

        <div className="info">
          <h2 id={nameId}>{name}</h2>
          <RatingLine summary={ratings[item.id] ?? NO_RATING} />
          <PriceTag className="price" size="page" {...itemPriceProps(item, selected)} />
          <p>
            <span className={`stock ${stock.level}`}>{stock.label}</span>
          </p>
          <p className="description">{description}</p>
          {store && (
            <p className="seller">
              Sold by <Link to={ROUTES.store(store.slug)}>{store.name}</Link>
            </p>
          )}
          {store && (
            <p className="delivery">
              <LocalShippingOutlinedIcon fontSize="small" aria-hidden="true" />
              <span>{deliveryText(store)}</span>
            </p>
          )}
          {selected && <VariantPicker item={item} selected={selected} onSelect={select} />}
          <div className="cart">
            {/* keyed: another variant starts its button afresh */}
            <CartControl key={selected?.id} item={item} variantId={selected?.id} marker="add-to-cart" />
            <SaveButton item={item} labelled />
          </div>
        </div>
      </section>

      <section className="reviews" aria-labelledby={reviewsId}>
        <h3 id={reviewsId}>Customer reviews</h3>
        {reviews.length > 0 ? (
          <ReviewList reviews={reviews} storeName={store?.name ?? "the store"} />
        ) : (
          <p className="no-reviews">No reviews yet. Reviews come from buyers after delivery.</p>
        )}
      </section>

      {store && moreItems.length > 0 && (
        <section aria-labelledby={moreId}>
          <h2 id={moreId}>More from {store.name}</h2>
          <div className="cards">
            {moreItems.map((other) => (
              <BuyCard key={other.id} item={other} />
            ))}
          </div>
        </section>
      )}

      <RecentlyViewedRow excludeId={item.id} />
    </Holder>
  );
};

// /p/:itemId. Drafts, archived and unknown items are a 404.
const Product = () => {
  const { itemId = "" } = useParams();
  const item = useAppSelector((state) => selectShopItem(state, itemId));
  // keyed: going to another product starts its cart button and picture afresh
  return item ? <ProductView key={item.id} item={item} /> : <Error404 />;
};

// -----------------
// Styled component
// -----------------
const Holder = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-xxl);

  h2 {
    margin: 0 0 var(--space-m);
  }

  /* -------- the product: picture | text -------- */
  .product {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: var(--space-xl);
    align-items: start;

    ${media.phone} {
      grid-template-columns: minmax(0, 1fr);
      gap: var(--space-l);
    }
  }

  .picture {
    position: relative;
    aspect-ratio: 4 / 3;
    overflow: hidden;
    background-color: ${color.bg2};
    border: 1px solid ${color.bg2};

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
  }

  .picture > .placeholder {
    ${font.ItalicBold}
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    font-size: 6rem;
    color: ${color.primary};
  }

  .info {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-s);
    min-width: 0;

    h2 {
      margin: 0;
      font-size: clamp(1.5rem, 4vw, 2.25rem);
      line-height: 1.15;
      overflow-wrap: anywhere;
    }

    p {
      margin: 0;
    }
  }

  /* > : the cards further down the page have a .stock and .description too */
  .info > p > .stock {
    ${font.Bold}
    display: inline-block;
    font-size: 0.85rem;
    padding: 2px var(--space-s);
    background-color: ${color.bg1};
    color: ${color.fg};
    border: 1px solid ${color.bg2};

    &.low {
      background-color: ${color.orange};
      border-color: ${color.orange};
      color: ${color.bg};
    }
    &.out {
      background-color: ${color.red};
      border-color: ${color.red};
      color: ${color.onRed};
    }
  }

  .info > .description {
    color: ${color.fgMuted};
    line-height: 1.5;
    overflow-wrap: anywhere;
  }

  .delivery {
    display: flex;
    align-items: center;
    gap: var(--space-xs);
    margin: 0;
    color: ${color.fgMuted};
    font-size: 0.9rem;
  }

  .seller {
    overflow-wrap: anywhere;

    a {
      ${font.Bold}
      color: ${color.primary};
    }
  }

  .cart {
    display: flex;
    align-items: stretch;
    gap: var(--space-s);
    align-self: stretch;
    max-width: 360px;
    margin-top: var(--space-s);

    /* as tall as the Save button next to it */
    .stepper-in { height: auto; }
  }

  /* -------- customer reviews -------- */
  .reviews {
    display: flex;
    flex-direction: column;
    gap: var(--space-m);
    max-width: 720px;
    min-width: 0;

    h3 {
      margin: 0;
      font-size: 1.25rem;
    }
  }

  .no-reviews {
    margin: 0;
    color: ${color.fgMuted};
  }

  /* -------- more from the store -------- */
  .cards {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(220px, 100%), 1fr));
    gap: var(--space-l);
  }
`;

export default Product;
