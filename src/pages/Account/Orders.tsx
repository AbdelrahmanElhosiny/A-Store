import { Link } from "react-router-dom";
import styled from "@emotion/styled";
import { Button } from "@mui/material";
import LocalShippingOutlinedIcon from "@mui/icons-material/LocalShippingOutlined";
import EmptyState from "../../components/EmptyState";
import ProductThumb from "../../components/ProductThumb";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { ROUTES } from "../../constant/routes";
import { buyAgainMessage } from "../../features/buyAgain";
import { buyAgain, canBuyAgain } from "../../features/buyerOrderActions";
import { ORDER_STATUS_LABEL, hasPendingDelivery, orderTotals } from "../../features/orderView";
import { selectActiveBuyer, selectOrdersForBuyer } from "../../features/selectors";
import { Order } from "../../features/types";
import { orderSummaryStatus } from "../../features/shipmentStatus";
import useDocumentTitle from "../../hooks/useDocumentTitle";
import useNotification from "../../hooks/useNotification";
import useNow from "../../hooks/useNow";
import { media } from "../../styles/breakpoints";
import font from "../../styles/font";
import { color } from "../../styles/tokens";
import { formatDay } from "../../utils/formatWhen";
import formatPrice from "../../utils/formatPrice";

const THUMBS = 4;

// The buyer's orders, newest first. Each row opens the order's page, where
// every store's shipment has its own tracking card.
const Orders = () => {
  useDocumentTitle("Your orders");
  const buyer = useAppSelector(selectActiveBuyer);
  const orders = useAppSelector((state) => selectOrdersForBuyer(state, buyer?.id ?? ""));
  // the clock only ticks while a parcel is due to arrive
  const now = useNow(hasPendingDelivery(orders, Date.now()));
  const dispatch = useAppDispatch();
  const { showNotification } = useNotification();

  const onBuyAgain = (order: Order) => {
    const plan = dispatch(buyAgain(order.id));
    if (plan) showNotification(buyAgainMessage(order.number, plan));
  };

  return (
    <Holder>
      <h2>Your orders</h2>
      {orders.length === 0 ? (
        <EmptyState
          icon={<LocalShippingOutlinedIcon />}
          title="No orders yet"
          text="When you place an order, you can follow it here."
        >
          <Button variant="contained" component={Link} to={ROUTES.home}>
            Browse the shop
          </Button>
        </EmptyState>
      ) : (
        <ol className="orders" aria-label="Your orders">
          {orders.map((order) => {
            const { units, total } = orderTotals(order);
            const status = orderSummaryStatus(order, now);
            const lines = order.shipments.flatMap(({ lines }) => lines);
            return (
              <li key={order.id}>
                <Link className="order" to={ROUTES.accountOrder(order.id)}>
                  <h3 className="number">Order {order.number}</h3>
                  <span className={`status ${status}`}>{ORDER_STATUS_LABEL[status]}</span>
                  <span className="meta">
                    <span>Placed {formatDay(order.placedAt)}</span>
                    <span>
                      {units} {units === 1 ? "item" : "items"}
                    </span>
                  </span>
                  <span className="total">{formatPrice(total)}</span>
                  <span className="thumbs" aria-hidden="true">
                    {lines.slice(0, THUMBS).map((line, index) => (
                      <ProductThumb
                        key={`${line.itemId}-${index}`}
                        className="thumb"
                        name={line.name}
                        image={line.image}
                      />
                    ))}
                    {lines.length > THUMBS && (
                      <span className="more">+{lines.length - THUMBS}</span>
                    )}
                  </span>
                </Link>
                {canBuyAgain(order, now) && (
                  <Button
                    className="again"
                    variant="outlined"
                    size="small"
                    aria-label={`Buy again: order ${order.number}`}
                    onClick={() => onBuyAgain(order)}
                  >
                    Buy again
                  </Button>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </Holder>
  );
};

const Holder = styled.section`
  h2 {
    margin-top: 0;
  }

  .orders {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-m);
    max-width: 800px;
  }

  .orders > li {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-s);
  }

  .orders > li > .order {
    align-self: stretch;
  }

  .order {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-areas:
      "number status"
      "meta total"
      "thumbs thumbs";
    align-items: center;
    gap: var(--space-s) var(--space-m);
    padding: var(--space-m);
    color: inherit;
    text-decoration: none;
    background-color: ${color.bg1};
    border: 1px solid ${color.bg2};
    transition: border-color 0.15s;

    &:hover {
      border-color: ${color.primary};
    }
  }

  .number {
    ${font.Bold}
    grid-area: number;
    margin: 0;
    font-size: 1.05rem;
    overflow-wrap: anywhere;
  }

  .status {
    ${font.Bold}
    grid-area: status;
    justify-self: end;
    padding: 2px var(--space-s);
    font-size: 0.8rem;
    border: 1px solid ${color.primary};
    color: ${color.primary};
  }
  .status.delivered {
    border-color: ${color.green};
    color: ${color.green};
  }
  .status.cancelled {
    border-color: ${color.red};
    color: ${color.red};
  }

  .meta {
    grid-area: meta;
    display: flex;
    flex-wrap: wrap;
    gap: 0 var(--space-m);
    font-size: 0.9rem;
    color: ${color.fgMuted};
  }

  .total {
    ${font.Bold}
    grid-area: total;
    justify-self: end;
    font-size: 1.1rem;
  }

  .thumbs {
    grid-area: thumbs;
    display: flex;
    align-items: center;
    gap: var(--space-s);
  }

  .thumb {
    width: 64px;
  }

  .more {
    ${font.Bold}
    font-size: 0.9rem;
    color: ${color.fgMuted};
  }

  ${media.phone} {
    .thumb {
      width: 52px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .order {
      transition: none;
    }
  }
`;

export default Orders;
