import { useCallback, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  ListingQuery,
  parseListingQuery,
  serializeListingQuery,
} from "../features/listing/listingQuery";

// The listing's sort and filters, read from the query string. Each change is
// a new history entry, so Back undoes the last one.
const useListingQuery = () => {
  const { search } = useLocation();
  const navigate = useNavigate();
  const query = useMemo(() => parseListingQuery(search), [search]);

  const setQuery = useCallback(
    (next: ListingQuery) => {
      const nextSearch = serializeListingQuery(next);
      // the same path; navigate, not setSearchParams, which would rewrite
      // the canonical string ("+" for spaces, "%2C" for commas)
      navigate({ search: nextSearch ? `?${nextSearch}` : "" });
    },
    [navigate],
  );

  return { query, setQuery };
};

export default useListingQuery;
