import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import styled from "@emotion/styled";
import { Button } from "@mui/material";
import countBy from "lodash/countBy";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { CATEGORIES } from "../../constant/categories";
import { ROUTES } from "../../constant/routes";
import {
  selectCategoryCounts,
  selectDeals,
  selectNewArrivals,
  selectRatingsByItem,
  selectRatingsByStore,
  selectShopItems,
  selectStores,
  selectStoresById,
  selectUnitsSoldByItem,
} from "../../features/selectors";
import { applyListing } from "../../features/listing/applyListing";
import { EMPTY_QUERY } from "../../features/listing/listingQuery";
import { NO_RATING } from "../../features/reviews";
import { showTourCard } from "../../features/sessionSlice";
import BuyCard from "../../components/BuyCard";
import RecentlyViewedRow from "../../components/RecentlyViewedRow";
import StoreCard from "../../components/StoreCard";
import TourCard from "../../components/tour/TourCard";
import useDocumentTitle from "../../hooks/useDocumentTitle";
import { media } from "../../styles/breakpoints";
import font from "../../styles/font";
import { color } from "../../styles/tokens";
import buy640Avif from "../../assets/home/buy-640.avif";
import buy900Avif from "../../assets/home/buy-900.avif";
import buy1200Avif from "../../assets/home/buy-1200.avif";
import buy640Webp from "../../assets/home/buy-640.webp";
import buy900Webp from "../../assets/home/buy-900.webp";
import buy1200Webp from "../../assets/home/buy-1200.webp";

// The banner is as wide as the page. Must match HERO_SIZES in vite.config.ts,
// which preloads the AVIF set on a fresh visit to /.
const HERO_SIZES = "100vw";
const HERO_AVIF = `${buy640Avif} 640w, ${buy900Avif} 900w, ${buy1200Avif} 1200w`;
const HERO_WEBP = `${buy640Webp} 640w, ${buy900Webp} 900w, ${buy1200Webp} 1200w`;

const productsLabel = (count: number) =>
  `${count} ${count === 1 ? "product" : "products"}`;

// -----------------
// JSX
// -----------------
// The store home: a banner, the guided tour's card, the categories, deals,
// the stores and what's new
const Home = () => {
  useDocumentTitle("Shop");
  const items = useAppSelector(selectShopItems);
  const stores = useAppSelector(selectStores);
  const storesById = useAppSelector(selectStoresById);
  const unitsSold = useAppSelector(selectUnitsSoldByItem);
  const ratings = useAppSelector(selectRatingsByItem);
  const storeRatings = useAppSelector(selectRatingsByStore);
  const categoryCounts = useAppSelector(selectCategoryCounts);
  const newArrivals = useAppSelector(selectNewArrivals);
  const deals = useAppSelector(selectDeals);
  const dealsId = useId();
  const categoriesId = useId();
  const storesId = useId();
  const newId = useId();

  // The footer's "Try the whole flow" (?tour=1): the tour card comes back
  // (unless a tour is running), the param goes, and focus moves to the
  // card's heading. The focus waits for the next render, the one that shows
  // the card; Phase D's useRouteFocus then leaves it there.
  const dispatch = useAppDispatch();
  const [searchParams, setSearchParams] = useSearchParams();
  const askedForTour = searchParams.get("tour") === "1";
  const tourHeading = useRef<HTMLHeadingElement>(null);
  const [focusTour, setFocusTour] = useState(false);
  useEffect(() => {
    if (!askedForTour) return;
    dispatch(showTourCard());
    setFocusTour(true);
    setSearchParams(
      (params) => {
        params.delete("tour");
        return params;
      },
      { replace: true },
    );
  }, [askedForTour, dispatch, setSearchParams]);
  useEffect(() => {
    if (!focusTour) return;
    setFocusTour(false);
    tourHeading.current?.focus();
  }, [focusTour]);

  // each category's picture: its best-selling item in stock
  const tiles = useMemo(
    () =>
      CATEGORIES.map(({ id, label }) => ({
        id,
        label,
        image: applyListing(
          items,
          { ...EMPTY_QUERY, category: id, inStock: true },
          { storesById, unitsSold, ratings },
        )[0]?.image,
      })),
    [items, storesById, unitsSold, ratings],
  );
  const productsPerStore = useMemo(() => countBy(items, "storeId"), [items]);

  return (
    <Holder>
      <section className="hero">
        <picture>
          <source type="image/avif" srcSet={HERO_AVIF} sizes={HERO_SIZES} />
          <source type="image/webp" srcSet={HERO_WEBP} sizes={HERO_SIZES} />
          <img
            src={buy640Webp}
            alt=""
            loading="eager"
            decoding="async"
            // the largest thing on the page: fetch it first (lowercase:
            // React 18 doesn't know fetchPriority yet)
            {...{ fetchpriority: "high" }}
            draggable={false}
          />
        </picture>
        <div className="hero-text">
          <h2>Four small stores, one cart</h2>
          <p>
            Watches, bags, phones and home goods from independent sellers. A
            demo: no payment is taken.
          </p>
          <Button variant="contained" component={Link} to={ROUTES.search()}>
            Shop all products
          </Button>
        </div>
      </section>

      <TourCard headingRef={tourHeading} />

      <section aria-labelledby={categoriesId}>
        <h2 id={categoriesId}>Shop by category</h2>
        <ul className="tiles">
          {tiles.map(({ id, label, image }) => (
            <li key={id}>
              <Link className="tile" to={ROUTES.category(id)}>
                <span className="tile-frame">
                  {image && (
                    <img src={image} alt="" loading="lazy" decoding="async" />
                  )}
                </span>
                <span className="tile-label">{label}</span>
                <span className="tile-count">
                  {productsLabel(categoryCounts[id])}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {deals.length > 0 && (
        <section aria-labelledby={dealsId}>
          <div className="section-head">
            <h2 id={dealsId}>Deals</h2>
            <Link className="see-all" to={`${ROUTES.search()}?sale=1`}>
              See all
            </Link>
          </div>
          <div className="cards">
            {deals.map((item) => (
              <BuyCard key={item.id} item={item} />
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby={storesId}>
        <h2 id={storesId}>Our stores</h2>
        <ul className="stores">
          {stores.map((store) => (
            <li key={store.id}>
              <StoreCard
                store={store}
                productCount={productsPerStore[store.id] ?? 0}
                rating={storeRatings[store.id] ?? NO_RATING}
              />
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby={newId}>
        <div className="section-head">
          <h2 id={newId}>New arrivals</h2>
          <Link className="see-all" to={`${ROUTES.search()}?sort=newest`}>
            See all
          </Link>
        </div>
        <div className="cards">
          {newArrivals.map((item) => (
            <BuyCard key={item.id} item={item} />
          ))}
        </div>
      </section>

      <RecentlyViewedRow />
    </Holder>
  );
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

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  /* -------- banner -------- */
  .hero {
    position: relative;
    display: flex;
    align-items: flex-end;
    min-height: clamp(280px, 38vw, 440px);
    padding: var(--space-l);
    overflow: hidden;
    border: 1px solid ${color.bg2};
    background-color: ${color.bg2};

    picture,
    img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
    }
    img {
      object-fit: cover;
      display: block;
    }

    ${media.phone} {
      /* the text goes under the picture */
      flex-direction: column;
      align-items: stretch;
      min-height: 0;
      padding: 0;

      picture {
        position: relative;
        display: block;
        height: 200px;
      }
    }
  }

  .hero-text {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-s);
    max-width: 520px;
    padding: var(--space-l);
    background-color: ${color.bg1};
    border: 1px solid ${color.bg2};
    box-shadow: var(--shadow-3);

    h2 {
      margin: 0;
      font-size: clamp(1.5rem, 4vw, 2.25rem);
      line-height: 1.15;
    }

    p {
      margin: 0 0 var(--space-s);
      color: ${color.fgMuted};
    }

    ${media.phone} {
      max-width: none;
      padding: var(--space-m);
      border: none;
      border-top: 4px solid ${color.primary};
      box-shadow: none;
    }
  }

  /* -------- categories -------- */
  .tiles {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
    gap: var(--space-m);
  }

  .tile {
    display: flex;
    flex-direction: column;
    height: 100%;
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
        .tile-label {
          color: ${color.primary};
        }
      }
    }
  }

  .tile-frame {
    display: block;
    aspect-ratio: 4 / 3;
    background-color: ${color.bg2};
    border-bottom: 1px solid ${color.bg2};

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
  }

  .tile-label {
    padding: var(--space-s) var(--space-m) 0;
    font-weight: 600;
    overflow-wrap: anywhere;
  }

  .tile-count {
    ${font.Bold}
    padding: 0 var(--space-m) var(--space-s);
    font-size: 0.8rem;
    color: ${color.fgMuted};
  }

  /* -------- stores -------- */
  .stores {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(260px, 100%), 1fr));
    gap: var(--space-m);

    li {
      display: grid;
    }
  }

  /* -------- deals and new arrivals -------- */
  .section-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-m);
  }

  .see-all {
    ${font.Bold}
    color: ${color.primary};
  }

  .cards {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(220px, 100%), 1fr));
    gap: var(--space-l);
  }

  @media (prefers-reduced-motion: reduce) {
    .tile {
      transition: none;
    }
  }
`;

export default Home;
