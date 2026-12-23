import { Suspense, lazy, useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import styled from "@emotion/styled";
import { Button } from "@mui/material";
import SearchOffIcon from "@mui/icons-material/SearchOff";
import TuneIcon from "@mui/icons-material/Tune";
import { AnimatePresence, m } from "motion/react";
import { useAppSelector } from "../../app/hooks";
import {
  selectRatingsByItem,
  selectStoresById,
  selectUnitsSoldByItem,
} from "../../features/selectors";
import { Item } from "../../features/types";
import {
  ListingContext,
  applyListing,
  facetCounts,
} from "../../features/listing/applyListing";
import {
  ListingQuery,
  activeFilterCount,
  clearFilters,
} from "../../features/listing/listingQuery";
import useListingQuery from "../../hooks/useListingQuery";
import useIsPhone from "../../hooks/useIsPhone";
import BuyCard from "../BuyCard";
import EmptyState from "../EmptyState";
import FilterChips from "./FilterChips";
import FilterPanel from "./FilterPanel";
import SortSelect from "./SortSelect";
import { listItem } from "../../styles/motion";
import { media } from "../../styles/breakpoints";
import { color } from "../../styles/tokens";
import { retryImport } from "../../utils/retryImport";

interface Props {
  items: Item[];
  title: string;
  showStoreFilter?: boolean;
  showCategoryFilter?: boolean;
  marker?: string; // the guided tour's name for the results
}

// the first row on a wide screen: their pictures load before the rest
const PRIORITY_CARDS = 4;

// phones only: wide screens never download the dialog code
const FilterSheet = lazy(() => retryImport(() => import("./FilterSheet")));

const resultsLabel = (count: number) =>
  `${count} ${count === 1 ? "result" : "results"}`;

// -----------------
// JSX
// -----------------
// The listing the category, search and store pages share: title, count,
// sort, filters and chips, all kept in the query string.
const ProductListing: React.FC<Props> = ({
  items,
  title,
  showStoreFilter = true,
  showCategoryFilter = false,
  marker,
}) => {
  const { query: urlQuery, setQuery } = useListingQuery();
  const storesById = useAppSelector(selectStoresById);
  const unitsSold = useAppSelector(selectUnitsSoldByItem);
  const ratings = useAppSelector(selectRatingsByItem);
  const isPhone = useIsPhone();
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [draft, setDraft] = useState<ListingQuery>(urlQuery);
  // Back (or any other move) with the sheet open closes it, so its draft
  // never outlives the address it started from
  const { key: locationKey } = useLocation();
  useEffect(() => setIsSheetOpen(false), [locationKey]);

  const ctx: ListingContext = useMemo(
    () => ({ storesById, unitsSold, ratings }),
    [storesById, unitsSold, ratings],
  );

  // What this page filters by: only known stores, and the category or
  // store only where the page offers that filter
  const query: ListingQuery = useMemo(() => {
    const slugs = new Set(Object.values(storesById).map(({ slug }) => slug));
    return {
      ...urlQuery,
      category: showCategoryFilter ? urlQuery.category : null,
      stores: showStoreFilter
        ? urlQuery.stores.filter((slug) => slugs.has(slug))
        : [],
    };
  }, [urlQuery, storesById, showCategoryFilter, showStoreFilter]);

  const results = useMemo(
    () => applyListing(items, query, ctx),
    [items, query, ctx],
  );
  const facets = useMemo(
    () => facetCounts(items, query, ctx),
    [items, query, ctx],
  );
  const draftFacets = useMemo(
    () => facetCounts(items, draft, ctx),
    [items, draft, ctx],
  );
  const draftCount = useMemo(
    () => applyListing(items, draft, ctx).length,
    [items, draft, ctx],
  );
  const filterCount = activeFilterCount(query);

  const openSheet = () => {
    setDraft(query);
    setIsSheetOpen(true);
  };

  const applyDraft = () => {
    setQuery(draft);
    setIsSheetOpen(false);
  };

  return (
    <Holder>
      <div className="head">
        <h2>{title}</h2>
        <p className="count" aria-live="polite">
          {resultsLabel(results.length)}
        </p>
        {!isPhone && (
          <SortSelect
            value={query.sort}
            onChange={(sort) => setQuery({ ...query, sort })}
          />
        )}
      </div>

      <FilterChips query={query} storesById={storesById} onChange={setQuery} />

      <div className="body">
        {!isPhone && (
          <aside className="filters" aria-label="Filters">
            <FilterPanel
              query={query}
              onChange={setQuery}
              facets={facets}
              showStoreFilter={showStoreFilter}
              showCategoryFilter={showCategoryFilter}
            />
          </aside>
        )}

        <div className="results" data-tour={marker}>
          {results.length === 0 ? (
            <EmptyState
              icon={<SearchOffIcon />}
              title="No products match"
              text="Try a wider price range or fewer filters."
            >
              <Button
                variant="contained"
                onClick={() => setQuery(clearFilters(query))}
              >
                Clear all filters
              </Button>
            </EmptyState>
          ) : (
            <div className="grid">
              {/* cards that are filtered out leave, new ones pop in */}
              <AnimatePresence initial={false} mode="popLayout">
                {results.map((item, index) => (
                  <m.div className="cell" key={item.id} {...listItem()}>
                    <BuyCard item={item} isPriority={index < PRIORITY_CARDS} />
                  </m.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>

      {isPhone && (
        <>
          <div className="sheet-bar">
            <Button
              variant="contained"
              fullWidth
              startIcon={<TuneIcon />}
              onClick={openSheet}
            >
              Filter and sort{filterCount > 0 ? ` (${filterCount})` : ""}
            </Button>
          </div>
          {/* its own boundary: the page stays while the sheet's code loads */}
          <Suspense fallback={null}>
            <FilterSheet
              isOpen={isSheetOpen}
              onClose={() => setIsSheetOpen(false)}
              draft={draft}
              onDraftChange={setDraft}
              onApply={applyDraft}
              resultCount={draftCount}
              facets={draftFacets}
              showStoreFilter={showStoreFilter}
              showCategoryFilter={showCategoryFilter}
            />
          </Suspense>
        </>
      )}
    </Holder>
  );
};

// -----------------
// Styled component
// -----------------
const Holder = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-m);

  /* child selectors: a product card has its own .body, and a plain .body here
     would restyle it whenever this page's styles load after the card's */
  > .head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-s) var(--space-m);

    h2 {
      margin: 0;
      overflow-wrap: anywhere;
    }
  }

  > .head > .count {
    margin: 0;
    color: ${color.fgMuted};
  }

  /* the sort sits at the end of the row */
  > .head > .MuiFormControl-root {
    margin-left: auto;
  }

  > .body {
    display: grid;
    grid-template-columns: 240px minmax(0, 1fr);
    gap: var(--space-l);
    align-items: start;

    ${media.phone} {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  > .body > .results > .grid {
    position: relative; /* for the leaving card (popLayout) */
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(220px, 100%), 1fr));
    gap: var(--space-l);
  }
  /* the card fills its cell, so cards in a row stay the same height */
  > .body > .results > .grid > .cell {
    display: grid;
  }

  /* phones: the button stays at the bottom of the screen */
  > .sheet-bar {
    position: sticky;
    bottom: 0;
    z-index: 1;
    padding-block: var(--space-s);
    background-color: ${color.bg};
  }
`;

export default ProductListing;
