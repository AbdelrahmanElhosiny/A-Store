import styled from "@emotion/styled";
import { Button } from "@mui/material";
import { Link } from "react-router-dom";
import { useAppSelector } from "../../app/hooks";
import { ROUTES } from "../../constant/routes";
import useAuth from "../../hooks/useAuth";
import useDocumentTitle from "../../hooks/useDocumentTitle";
import { color } from "../../styles/tokens";

const PickStore = () => {
  useDocumentTitle("Pick your store");
  const { logIn } = useAuth();
  const stores = useAppSelector((state) => state.stores);
  const items = useAppSelector((state) => state.items);

  return (
    <Holder>
      <h2>Pick your store</h2>
      <p>This is a demo: pick a store to run it, no password needed.</p>
      <div className="stores">
        {stores.map((store) => {
          const count = items.filter(({ storeId }) => storeId === store.id).length;
          // The button holds just the name, so its name is what it shows;
          // it stretches over the card, so the whole card is still the target.
          return (
            <div key={store.id} className="store" data-tour={`pick-store:${store.id}`}>
              <span className="logo" style={{ backgroundColor: store.logoColor }} aria-hidden="true">{store.logoLetter}</span>
              <strong>
                <button
                  type="button"
                  aria-describedby={`${store.id}-tagline ${store.id}-count`}
                  onClick={() => logIn(store.ownerId)}
                >
                  {store.name}
                </button>
              </strong>
              <span id={`${store.id}-tagline`}>{store.tagline}</span>
              <span id={`${store.id}-count`}>{count} {count === 1 ? "product" : "products"}</span>
            </div>
          );
        })}
      </div>
      <Button component={Link} to={ROUTES.sellerSignUp} variant="outlined">Create a store</Button>
    </Holder>
  );
};

const Holder = styled.div`
  .stores {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr));
    gap: var(--space-m);
    margin-block: var(--space-l);
  }
  .store {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-s);
    padding: var(--space-l);
    overflow-wrap: anywhere;
    color: ${color.fg};
    background: ${color.bg1};
    border: 1px solid ${color.bg2};
    cursor: pointer;
    &:hover, &:focus-within { border-color: ${color.sell}; }
  }
  .store button {
    padding: 0;
    font: inherit;
    text-align: left;
    color: inherit;
    background: none;
    border: 0;
    border-radius: 0;
    cursor: pointer;
    /* the whole card is the button's target */
    &::after {
      content: "";
      position: absolute;
      inset: 0;
    }
    /* the focus ring goes round the card */
    &:focus-visible {
      outline: none;
    }
    &:focus-visible::after {
      outline: 2px solid ${color.sell};
      outline-offset: 2px;
    }
  }
  .logo {
    display: grid;
    place-items: center;
    width: 48px;
    height: 48px;
    color: ${color.bg};
    font-size: 1.5rem;
    font-weight: 700;
  }
`;

export default PickStore;
