import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import styled from "@emotion/styled";
import { keyframes } from "@emotion/react";
import { Button } from "@mui/material";
import AddShoppingCartIcon from "@mui/icons-material/AddShoppingCart";
import CheckIcon from "@mui/icons-material/Check";
import { useAppDispatch, useAppSelector } from "../app/hooks";
import { ROUTES } from "../constant/routes";
import { lineKey } from "../features/cart";
import { addItemToCart, setCartQuantity } from "../features/cartActions";
import { selectCart } from "../features/selectors";
import { Item } from "../features/types";
import { findVariant, hasVariants, variantLabel } from "../features/variants";
import CartStepper from "./CartStepper";
import { color } from "../styles/tokens";

// how long "Added" shows (it fades out at the end) before the stepper
export const ADDED_MS = 1200;

interface Props {
  item: Item;
  // the variant the product page picked; an item with variants needs one
  variantId?: string;
  marker?: string; // the guided tour's name for it
}

// -----------------
// JSX
// -----------------
// A card's cart button. Not in the cart: "Add to cart". After a click:
// "Added", which fades into − n + and a clear button. Back at 0: "Add to
// cart". Sold out with none in the cart: a disabled "Sold out". An item
// with variants and none picked (a listing card): "Choose options", a link
// to its product page.
const CartControl: React.FC<Props> = ({ item, variantId, marker }) => {
  const dispatch = useAppDispatch();
  const key = lineKey({ itemId: item.id, variantId });
  const quantity = useAppSelector(
    (state) => selectCart(state).find((line) => lineKey(line) === key)?.quantity ?? 0,
  );
  const variant = findVariant(item, variantId);
  const stockNum = variant ? variant.stockNum : item.stockNum;
  const needsOptions = hasVariants(item) && !variant;
  // what the stepper and screen readers call it: "Canvas tote, Large / Black"
  const lineName = variant ? `${item.name}, ${variantLabel(variant.values)}` : item.name;
  const [isJustAdded, setIsJustAdded] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const addRef = useRef<HTMLButtonElement>(null);
  const plusRef = useRef<HTMLButtonElement>(null);
  // where keyboard focus goes after the button and the stepper swap
  const focusNext = useRef<"plus" | "add" | null>(null);
  const showStepper = quantity > 0 && !isJustAdded;
  const isSoldOut = stockNum <= 0 && quantity === 0;

  useEffect(() => {
    if (!isJustAdded) return;
    const timer = setTimeout(() => {
      if (document.activeElement === addRef.current) focusNext.current = "plus";
      setIsJustAdded(false);
    }, ADDED_MS);
    return () => clearTimeout(timer);
  }, [isJustAdded]);

  useEffect(() => {
    if (focusNext.current === "plus") plusRef.current?.focus();
    if (focusNext.current === "add") addRef.current?.focus();
    focusNext.current = null;
  }, [showStepper]);

  const handleAdd = () => {
    if (isJustAdded) return;
    dispatch(addItemToCart(item, variant?.id));
    setIsJustAdded(true);
    // screen readers hear what the button shows
    setAnnouncement(`${lineName} added to cart`);
  };

  const handleChangeNum = (next: number) => {
    if (next <= 0) focusNext.current = "add";
    dispatch(setCartQuantity(item.id, next, variant?.id));
    setAnnouncement(
      next > 0
        ? `${next} ${lineName} in cart`
        : `${lineName} removed from cart`,
    );
  };

  if (needsOptions) {
    return (
      <Holder>
        <Button
          variant="outlined"
          className="add-button"
          component={Link}
          to={ROUTES.product(item.id)}
          aria-label={`Choose options for ${item.name}`}
        >
          Choose options
        </Button>
      </Holder>
    );
  }

  return (
    // sold out, there's nothing in it for the tour to have pressed
    <Holder data-tour={stockNum > 0 ? marker : undefined}>
      <span className="visually-hidden" aria-live="polite">
        {announcement}
      </span>
      {showStepper ? (
        <CartStepper
          ref={plusRef}
          className="stepper-in"
          itemName={lineName}
          value={quantity}
          max={stockNum}
          onChange={handleChangeNum}
        />
      ) : isSoldOut ? (
        <Button variant="contained" className="add-button" disabled>
          Sold out
        </Button>
      ) : (
        <Button
          ref={addRef}
          variant="contained"
          className={`add-button${isJustAdded ? " added" : ""}`}
          startIcon={isJustAdded ? <CheckIcon /> : <AddShoppingCartIcon />}
          onClick={handleAdd}
        >
          {isJustAdded ? (
            <span className="added-label">Added</span>
          ) : (
            "Add to cart"
          )}
        </Button>
      )}
    </Holder>
  );
};

// -----------------
// Styled component
// -----------------
// "Added" holds, then fades; the stepper fades in after it
const fadeOut = keyframes`
  0%, 70% { opacity: 1; }
  100% { opacity: 0; }
`;
const fadeIn = keyframes`
  from { opacity: 0; }
  to { opacity: 1; }
`;

const Holder = styled.div`
  flex: 1;
  display: flex;
  min-width: 0;

  .add-button {
    flex: 1;
    white-space: nowrap;

    /* "Added" is the inverse of "Add to cart": page colour fill, accent text.
       An inset outline instead of a border keeps the size the same. */
    &.added,
    &.added:hover {
      background-color: ${color.bg};
      color: ${color.primary};
      box-shadow: inset 0 0 0 2px ${color.primary};
    }
  }

  .MuiButton-startIcon:has(+ .added-label),
  .added-label {
    animation: ${fadeOut} ${ADDED_MS}ms ease forwards;
  }

  .stepper-in {
    animation: ${fadeIn} 0.25s ease;
  }

  @media (prefers-reduced-motion: reduce) {
    .MuiButton-startIcon,
    .added-label,
    .stepper-in {
      animation: none;
    }
  }
`;

export default CartControl;
