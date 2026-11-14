import { useMemo } from "react";
import { useParams } from "react-router-dom";
import { useAppSelector } from "../../app/hooks";
import { CategoryId, categoryLabel } from "../../constant/categories";
import { isCategoryId } from "../../features/listing/listingQuery";
import { selectShopItems } from "../../features/selectors";
import ProductListing from "../../components/listing/ProductListing";
import useDocumentTitle from "../../hooks/useDocumentTitle";
import Error404 from "../Error404";

// a known category's listing; its own component so the 404 keeps its title
const CategoryListing: React.FC<{ id: CategoryId }> = ({ id }) => {
  const label = categoryLabel(id);
  useDocumentTitle(label);
  const shopItems = useAppSelector(selectShopItems);
  const items = useMemo(
    () => shopItems.filter(({ category }) => category === id),
    [shopItems, id],
  );

  return <ProductListing items={items} title={label} />;
};

// /c/:category. An unknown category is a 404.
const Category = () => {
  const { category } = useParams();
  return isCategoryId(category) ? (
    <CategoryListing id={category} />
  ) : (
    <Error404 />
  );
};

export default Category;
