import { useLayoutEffect, useRef } from "react";
import { Link } from "react-router-dom";
import styled from "@emotion/styled";
import { Button } from "@mui/material";
import FavoriteBorder from "@mui/icons-material/FavoriteBorder";
import BuyCard from "../../components/BuyCard";
import EmptyState from "../../components/EmptyState";
import { useAppSelector } from "../../app/hooks";
import { ROUTES } from "../../constant/routes";
import { selectSavedItems } from "../../features/selectors";
import useDocumentTitle from "../../hooks/useDocumentTitle";

// The buyer's saved products, newest save first. Archived and draft items
// stay off the page until the seller lists them again.
const Saved = () => {
  useDocumentTitle("Saved");
  const items = useAppSelector(selectSavedItems);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const cardsRef = useRef<HTMLDivElement>(null);
  const shownIds = useRef(items.map(({ id }) => id));
  // the card the user's focus is in, so only their own unsave moves focus
  const focusedId = useRef<string | null>(null);

  // Unsaving takes the card, and the focused heart with it: focus moves to
  // the heart that took its place (or the last one), or the heading when
  // none are left, instead of dropping to the page.
  useLayoutEffect(() => {
    const before = shownIds.current;
    shownIds.current = items.map(({ id }) => id);
    const gone = before.findIndex((id) => !shownIds.current.includes(id));
    const isLost = document.activeElement === null || document.activeElement === document.body;
    if (gone === -1 || !isLost || before[gone] !== focusedId.current) return;
    focusedId.current = null;
    const hearts = cardsRef.current?.querySelectorAll<HTMLElement>("[data-save-button]") ?? [];
    (hearts[Math.min(gone, hearts.length - 1)] ?? headingRef.current)?.focus();
  }, [items]);

  return (
    <Holder>
      <h2 ref={headingRef} tabIndex={-1}>
        Saved
      </h2>
      {items.length === 0 ? (
        <EmptyState
          icon={<FavoriteBorder />}
          title="Nothing saved yet"
          text="Tap the heart on a product to keep it here."
        >
          <Button variant="contained" component={Link} to={ROUTES.home}>
            Browse the shop
          </Button>
        </EmptyState>
      ) : (
        <div
          className="cards"
          ref={cardsRef}
          onFocus={(event) => {
            focusedId.current =
              (event.target as Element).closest("[data-item-id]")?.getAttribute("data-item-id") ?? null;
          }}
          onBlur={(event) => {
            if (!cardsRef.current?.contains(event.relatedTarget as Node | null)) focusedId.current = null;
          }}
        >
          {items.map((item) => (
            <BuyCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </Holder>
  );
};

const Holder = styled.div`
  h2 {
    margin: 0 0 var(--space-m);
  }

  .cards {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(220px, 100%), 1fr));
    gap: var(--space-l);
  }
`;

export default Saved;
