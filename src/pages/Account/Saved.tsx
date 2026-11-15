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

  return (
    <Holder>
      <h2>Saved</h2>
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
        <div className="cards">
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
