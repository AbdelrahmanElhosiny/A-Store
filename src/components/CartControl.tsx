import { useEffect, useRef, useState } from "react";
import styled from "@emotion/styled";
import { keyframes } from "@emotion/react";
import { Button } from "@mui/material";
import AddShoppingCartIcon from "@mui/icons-material/AddShoppingCart";
import CheckIcon from "@mui/icons-material/Check";
import { useAppDispatch, useAppSelector } from "../app/hooks";
import { addItemToCart, setCartQuantity } from "../features/cartActions";
import { selectCart } from "../features/selectors";
import { Item } from "../features/types";
import CartStepper from "./CartStepper";
import { color } from "../styles/tokens";

// how long "Added" shows (it fades out at the end) before the stepper
export const ADDED_MS = 1200;

interface Props {
  item: Item;
}

// -----------------
// JSX
// -----------------
// A card's cart button. Not in the cart: "Add to cart". After a click:
// "Added", which fades into − n + and a clear button. Back at 0: "Add to
// cart". Sold out with none in the cart: a disabled "Sold out".
const CartControl: React.FC<Props> = ({ item }) => {
  const dispatch = useAppDispatch();
  const quantity = useAppSelector(
    (state) =>
      selectCart(state).find(
        ({ itemId, variantId }) => itemId === item.id && !variantId,
      )?.quantity ?? 0,
  );
  const [isJustAdded, setIsJustAdded] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const addRef = useRef<HTMLButtonElement>(null);
  const plusRef = useRef<HTMLButtonElement>(null);
  // where keyboard focus goes after the button and the stepper swap
  const focusNext = useRef<"plus" | "add" | null>(null);
  const showStepper = quantity > 0 && !isJustAdded;
  const isSoldOut = item.stockNum <= 0 && quantity === 0;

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
    dispatch(addItemToCart(item));
    setIsJustAdded(true);
    // screen readers hear what the button shows
    setAnnouncement(`${item.name} added to cart`);
  };

  const handleChangeNum = (next: number) => {
    if (next <= 0) focusNext.current = "add";
    dispatch(setCartQuantity(item.id, next));
    setAnnouncement(
      next > 0
        ? `${next} ${item.name} in cart`
        : `${item.name} removed from cart`,
    );
  };

  return (
    <Holder>
      <span className="visually-hidden" aria-live="polite">
        {announcement}
      </span>
      {showStepper ? (
        <CartStepper
          ref={plusRef}
          className="stepper-in"
          itemName={item.name}
          value={quantity}
          max={item.stockNum}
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
