import { Link } from "react-router-dom";
import styled from "@emotion/styled";
import { Button } from "@mui/material";
import ShoppingCartOutlinedIcon from "@mui/icons-material/ShoppingCartOutlined";
import CartStepper from "../../components/CartStepper";
import ProductThumb from "../../components/ProductThumb";
import EmptyState from "../../components/EmptyState";
import { ROUTES } from "../../constant/routes";
import { color } from "../../styles/tokens";
import font from "../../styles/font";
import formatPrice from "../../utils/formatPrice";
import useBuy, { CartRow } from "./useBuy";
import { AnimatePresence, m } from "motion/react";
import { listItem } from "../../styles/motion";
import useDocumentTitle from "../../hooks/useDocumentTitle";

// why a line orders less than asked, or nothing
const problemText = ({ item, orderableNum, problem }: CartRow) => {
  if (problem === "short")
    return `Only ${item.stockNum} in stock: ${orderableNum} will be ordered`;
  if (problem === "sold-out") return "Sold out: won't be ordered";
  if (problem === "inactive") return "No longer available: won't be ordered";
  return null;
};

// -----------------
// JSX
// -----------------
const Cart = () => {
  const { cartRows, setCartQuantity } = useBuy();
  useDocumentTitle("Cart");

  const units = cartRows.reduce((sum, row) => sum + row.orderableNum, 0);
  const subtotal = cartRows.reduce(
    (sum, { item, orderableNum }) => sum + item.price * orderableNum,
    0,
  );

  if (cartRows.length === 0) {
    return (
      <Holder>
        <h2>Cart</h2>
        <EmptyState
          icon={<ShoppingCartOutlinedIcon />}
          title="Your cart is empty"
          text="Find something you like in the shop."
        >
          <Button variant="contained" component={Link} to={ROUTES.home}>
            Browse the shop
          </Button>
        </EmptyState>
      </Holder>
    );
  }

  return (
    <Holder>
      <h2>Cart</h2>
      <div className="layout">
        <ul className="lines">
          {/* a removed line shrinks away and the ones below move up */}
          <AnimatePresence initial={false} mode="popLayout">
            {cartRows.map((row) => {
              const { item, quantity, orderableNum } = row;
              // no longer for sale: it can go down or out, never up
              const max =
                row.problem === "inactive" ? quantity : Math.max(item.stockNum, quantity);
              const problem = problemText(row);
              return (
                <m.li className="line" key={item.id} {...listItem()}>
                  <ProductThumb
                    className="thumb"
                    name={item.name}
                    image={item.image}
                  />
                  <div className="info">
                    {/* an item no longer for sale has no product page to open */}
                    <h3 className="name">
                      {row.problem === "inactive" ? (
                        item.name
                      ) : (
                        <Link to={ROUTES.product(item.id)}>{item.name}</Link>
                      )}
                    </h3>
                    <span className="each">{formatPrice(item.price)} each</span>
                    {problem && <span className="warning">{problem}</span>}
                  </div>
                  <CartStepper
                    className="stepper"
                    itemName={item.name}
                    value={quantity}
                    max={max}
                    onChange={(next) => setCartQuantity(item.id, next)}
                  />
                  <span className="line-total">
                    {formatPrice(item.price * orderableNum)}
                  </span>
                </m.li>
              );
            })}
          </AnimatePresence>
        </ul>

        <aside className="summary" aria-label="Order summary">
          <h3>Summary</h3>
          <dl>
            <div>
              <dt>Items</dt>
              <dd>{units}</dd>
            </div>
            <div>
              <dt>Delivery</dt>
              <dd>Free</dd>
            </div>
            <div className="subtotal">
              <dt>Subtotal</dt>
              <dd>{formatPrice(subtotal)}</dd>
            </div>
          </dl>
          <Button
            variant="contained"
            size="large"
            fullWidth
            component={Link}
            to={ROUTES.checkout}
            disabled={units === 0}
          >
            Checkout
          </Button>
          <p className="note">Demo store: no payment is taken.</p>
        </aside>
      </div>
    </Holder>
  );
};

// -----------------
// Styled component
// -----------------
const Holder = styled.div`
  .layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 300px;
    align-items: start;
    gap: var(--space-l);
  }

  /* -------- line items -------- */
  .lines {
    position: relative; /* for the leaving item (popLayout) */
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-m);
  }

  .line {
    display: grid;
    grid-template-columns: 112px minmax(0, 1fr) 200px 6em;
    grid-template-areas: "thumb info stepper total";
    align-items: center;
    gap: var(--space-m);
    padding: var(--space-m);
    background-color: ${color.bg1};
    border: 1px solid ${color.bg2};
  }

  .thumb {
    grid-area: thumb;
  }

  .info {
    grid-area: info;
    display: flex;
    flex-direction: column;
    gap: var(--space-xs);
    min-width: 0;
  }

  .name {
    margin: 0;
    font-size: 1.05rem;
    font-weight: 600;
    overflow-wrap: anywhere;

    a {
      color: inherit;
      text-decoration: none;
      &:hover {
        color: ${color.primary};
        text-decoration: underline;
      }
    }
  }

  .each {
    ${font.Regular}
    font-size: 0.9rem;
    color: ${color.fgMuted};
  }

  .warning {
    font-size: 0.85rem;
    color: ${color.orange};
  }

  .stepper {
    grid-area: stepper;
  }

  .line-total {
    ${font.Bold}
    grid-area: total;
    text-align: right;
    font-size: 1.1rem;
  }

  /* -------- summary -------- */
  .summary {
    position: sticky;
    top: calc(var(--nav-height) + var(--space-m));
    display: flex;
    flex-direction: column;
    gap: var(--space-m);
    padding: var(--space-l);
    background-color: ${color.bg1};
    border: 1px solid ${color.bg2};
    box-shadow: var(--shadow-2);

    h3 {
      margin: 0;
    }
    dl {
      margin: 0;
      display: flex;
      flex-direction: column;
      gap: var(--space-s);
    }
    dl div {
      display: flex;
      justify-content: space-between;
      gap: var(--space-m);
    }
    dt {
      color: ${color.fgMuted};
    }
    dd {
      ${font.Bold}
      margin: 0;
    }
    .subtotal {
      padding-top: var(--space-s);
      border-top: 1px solid ${color.bg2};
      dt {
        color: ${color.fg};
        font-weight: 600;
      }
      dd {
        font-size: 1.35rem;
      }
    }
  }

  .note {
    margin: 0;
    font-size: 0.85rem;
    color: ${color.fgMuted};
    text-align: center;
  }

  /* tablets: summary under the lines */
  @media (max-width: 1023px) {
    .layout {
      grid-template-columns: minmax(0, 1fr);
    }
    .summary {
      position: static;
    }
  }

  /* phones: picture and name on top, stepper and total below them */
  @media (max-width: 599px) {
    .line {
      grid-template-columns: 88px minmax(0, 1fr) auto;
      grid-template-areas:
        "thumb info info"
        "stepper stepper total";
      gap: var(--space-m);
    }
  }
`;

export default Cart;
