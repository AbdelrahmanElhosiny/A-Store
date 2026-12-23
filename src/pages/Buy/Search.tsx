import { useAppSelector } from "../../app/hooks";
import { selectShopItems } from "../../features/selectors";
import ProductListing from "../../components/listing/ProductListing";
import useListingQuery from "../../hooks/useListingQuery";
import useDocumentTitle from "../../hooks/useDocumentTitle";

// /search: every product, with the header's search words and category
// (?q= and ?category=) and a category filter of its own
const Search = () => {
  useDocumentTitle("Search");
  const items = useAppSelector(selectShopItems);
  const { query } = useListingQuery();

  return (
    <ProductListing
      items={items}
      title={query.q ? `Results for "${query.q}"` : "All products"}
      showCategoryFilter
      marker="search-results"
    />
  );
};

export default Search;
