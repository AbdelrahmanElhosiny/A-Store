import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { useStore } from "react-redux";
import styled from "@emotion/styled";
import Favorite from "@mui/icons-material/Favorite";
import FavoriteBorder from "@mui/icons-material/FavoriteBorder";
import { useAppDispatch, useAppSelector } from "../app/hooks";
import type { RootState } from "../app/store";
import { selectActiveBuyer, selectIsSaved } from "../features/selectors";
import { Item } from "../features/types";
import { toggleSaved } from "../features/wishlistActions";
import useNotification from "../hooks/useNotification";
import font from "../styles/font";
import { color } from "../styles/tokens";
import { retryImport } from "../utils/retryImport";

const LoginDialog = lazy(() => retryImport(() => import("./LoginDialog")));

interface Props {
  item: Pick<Item, "id" | "name">;
  // show "Save" next to the heart; it stays "Save" when saved, so the
  // visible word is always in the name (the heart and pressed state change)
  labelled?: boolean;
}

// -----------------
// JSX
// -----------------
// The heart: saves the item to the buyer's Saved list. A guest gets the log
// in dialog; if a buyer signs in from it, the item is saved straight away.
// Closing the dialog saves nothing.
const SaveButton: React.FC<Props> = ({ item, labelled = false }) => {
  const dispatch = useAppDispatch();
  const store = useStore<RootState>();
  const { showNotification } = useNotification();
  const buyer = useAppSelector(selectActiveBuyer);
  const isSaved = useAppSelector((state) => selectIsSaved(state, item.id));
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [hasOpened, setHasOpened] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const announce = (result: "added" | "removed") =>
    showNotification({ message: result === "added" ? "Added to Saved" : "Removed from Saved" });

  // a buyer signed in while the dialog was open for this heart
  useEffect(() => {
    if (!isPending || !buyer) return;
    setIsPending(false);
    if (!isSaved) announce(dispatch(toggleSaved(item.id)) as "added");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPending, buyer]);

  const handleClick = () => {
    const result = dispatch(toggleSaved(item.id));
    if (result === "login") {
      setHasOpened(true);
      setIsLoginOpen(true);
      setIsPending(true);
    } else {
      announce(result);
    }
  };

  const handleClose = () => {
    setIsLoginOpen(false);
    // a sign-in closes the dialog too: only a close without one forgets
    if (!selectActiveBuyer(store.getState())) setIsPending(false);
  };

  return (
    <>
      <Holder
        ref={buttonRef}
        type="button"
        className={`${labelled ? "labelled" : "icon"}${isSaved ? " saved" : ""}`}
        aria-pressed={isSaved}
        aria-label={`Save ${item.name}`}
        data-save-button=""
        // the product page's own button, not the cards' hearts
        data-tour={labelled ? "save-product" : undefined}
        onClick={handleClick}
      >
        {isSaved ? <Favorite aria-hidden="true" /> : <FavoriteBorder aria-hidden="true" />}
        {labelled && <span>Save</span>}
      </Holder>
      {hasOpened && (
        <Suspense fallback={null}>
          <LoginDialog
            isOpen={isLoginOpen}
            onClose={handleClose}
            onExited={() => buttonRef.current?.focus()}
          />
        </Suspense>
      )}
    </>
  );
};

// -----------------
// Styled component
// -----------------
const Holder = styled.button`
  ${font.Bold}
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-xs);
  min-width: 44px;
  min-height: 44px;
  padding: 0 var(--space-s);
  background: transparent;
  color: ${color.fg};
  border: 0;
  border-radius: 0;
  cursor: pointer;

  &.labelled {
    padding: 0 var(--space-m);
    border: 1px solid ${color.bg2};
  }
  &:hover {
    color: ${color.buy};
  }
  /* only the heart (and the labelled button's border) turns red: the
     bright red is below AA as small text in dark mode */
  &.saved svg {
    color: ${color.red};
  }
  &.labelled.saved {
    border-color: ${color.red};
  }
  &:focus-visible {
    outline: 2px solid ${color.buy};
    outline-offset: 2px;
  }
`;

export default SaveButton;
