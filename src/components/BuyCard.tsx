import { Item } from "../features/types";
import { ROUTES } from "../constant/routes";
import ProductCard from "./ProductCard";
import CartControl from "./CartControl";

interface Props {
  item: Item;
  isPriority?: boolean; // on screen right away: load the picture first
}

// A product card for buyers: it links to the product page and has the cart
// button
const BuyCard: React.FC<Props> = ({ item, isPriority = false }) => (
  <ProductCard item={item} href={ROUTES.product(item.id)} isPriority={isPriority}>
    <CartControl item={item} />
  </ProductCard>
);

export default BuyCard;
