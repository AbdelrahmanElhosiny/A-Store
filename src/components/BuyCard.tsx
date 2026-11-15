import { useAppSelector } from "../app/hooks";
import { selectRatingsByItem } from "../features/selectors";
import { Item } from "../features/types";
import { ROUTES } from "../constant/routes";
import ProductCard from "./ProductCard";
import CartControl from "./CartControl";
import SaveButton from "./SaveButton";
import RatingLine from "./reviews/RatingLine";

interface Props {
  item: Item;
  isPriority?: boolean; // on screen right away: load the picture first
}

// A product card for buyers: it links to the product page and has its
// rating (once it has one), the cart button and the heart
const BuyCard: React.FC<Props> = ({ item, isPriority = false }) => {
  const rating = useAppSelector((state) => selectRatingsByItem(state)[item.id]);
  return (
    <ProductCard
      item={item}
      href={ROUTES.product(item.id)}
      isPriority={isPriority}
      overlay={<SaveButton item={item} />}
      meta={rating && <RatingLine short summary={rating} />}
    >
      <CartControl item={item} />
    </ProductCard>
  );
};

export default BuyCard;
