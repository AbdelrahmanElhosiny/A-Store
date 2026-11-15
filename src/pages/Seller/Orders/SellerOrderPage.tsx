import { useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import styled from "@emotion/styled";
import { Button } from "@mui/material";
import ConfirmDialog from "../../../components/ConfirmDialog";
import ProductThumb from "../../../components/ProductThumb";
import { useAppDispatch } from "../../../app/hooks";
import { ROUTES } from "../../../constant/routes";
import { lineKey } from "../../../features/cart";
import { CarrierName, effectiveHistory } from "../../../features/fulfilment";
import {
  cancelShipmentAndRestock,
  deliverShipment,
  packShipment,
  shipShipment,
} from "../../../features/fulfilmentActions";
import {
  SELLER_EVENT_LABEL,
  SELLER_STATUS_LABEL,
  StoreShipment,
  isLate,
  shipmentTotal,
  shipmentUnits,
} from "../../../features/sellerOrders";
import { effectiveStatus } from "../../../features/shipmentStatus";
import useDocumentTitle from "../../../hooks/useDocumentTitle";
import useNotification from "../../../hooks/useNotification";
import useNow from "../../../hooks/useNow";
import { useStoreShipments } from "../../../hooks/useSellerStore";
import { media } from "../../../styles/breakpoints";
import font from "../../../styles/font";
import { color } from "../../../styles/tokens";
import { formatDateTime } from "../../../utils/formatWhen";
import formatPrice from "../../../utils/formatPrice";
import Error404 from "../../Error404";
import ShipmentStatusChip from "../components/ShipmentStatusChip";
import ShipDialog from "./ShipDialog";

const MOVED_ON = "This order has moved on since you opened it.";

// One order, as this store sees it: its own shipment only, who it goes to,
// how it's paid, the status history and the next step.
const OrderDetails: React.FC<{ entry: StoreShipment }> = ({ entry }) => {
  const { order, shipment } = entry;
  useDocumentTitle(`Order ${order.number}`);
  const dispatch = useAppDispatch();
  const { showNotification } = useNotification();
  // ticks: a parcel arrives, and an order turns late, while the page is open
  const now = useNow(true);
  const [dialog, setDialog] = useState<"ship" | "cancel" | null>(null);

  const status = effectiveStatus(shipment, now);
  const ref = { orderId: order.id, shipmentId: shipment.id };
  const { shipTo } = order;
  const lineTotal = shipmentTotal(shipment) - shipment.deliveryFee;

  // every move goes through a thunk that checks the shipment first; false
  // means it moved on (Auto-ship, another tab, the clock) since the page drew
  const holderRef = useRef<HTMLElement>(null);
  const report = (moved: boolean, message: string) => {
    showNotification(moved ? { type: "success", message } : { type: "warning", message: MOVED_ON });
    // The pressed button (or the dialog's) is gone: focus the next step,
    // or the heading once there's nothing left to do.
    requestAnimationFrame(() => {
      const page = holderRef.current;
      if (!page || page.contains(document.activeElement)) return;
      const next =
        page.querySelector<HTMLElement>(".actions button") ?? page.querySelector<HTMLElement>("h2");
      if (!next) return;
      if (next.tagName === "H2") next.tabIndex = -1;
      next.focus({ preventScroll: true });
    });
  };

  const pack = () =>
    report(dispatch(packShipment(ref)), `Order ${order.number} marked as packed`);
  const ship = (carrier: CarrierName, trackingNo: string) => {
    setDialog(null);
    report(dispatch(shipShipment(ref, carrier, trackingNo)), `Order ${order.number} marked as shipped`);
  };
  const deliver = () =>
    report(dispatch(deliverShipment(ref)), `Order ${order.number} marked as delivered`);
  const cancel = () =>
    report(
      dispatch(cancelShipmentAndRestock(ref)),
      `Order ${order.number} cancelled. The stock is back.`,
    );

  const canCancel = status === "placed" || status === "packed";

  return (
    <Holder ref={holderRef}>
      <header className="head">
        <h2>Order {order.number}</h2>
        <ShipmentStatusChip status={status} isLate={isLate(entry, now)} />
        <span className="when">Placed {formatDateTime(order.placedAt)}</span>
      </header>

      {(status === "placed" || status === "packed" || status === "shipped") && (
        <div className="actions">
          {status === "placed" && (
            <Button variant="contained" onClick={pack}>
              Mark packed
            </Button>
          )}
          {status === "packed" && (
            <Button variant="contained" onClick={() => setDialog("ship")}>
              Mark shipped
            </Button>
          )}
          {status === "shipped" && (
            <Button variant="contained" onClick={deliver}>
              Mark delivered
            </Button>
          )}
          {canCancel && (
            <Button variant="outlined" color="error" onClick={() => setDialog("cancel")}>
              Cancel order
            </Button>
          )}
        </div>
      )}

      <div className="facts">
        <section>
          <h3>Buyer</h3>
          <Link to={ROUTES.sellerCustomer(order.buyerId)}>{shipTo.name || "Guest"}</Link>
        </section>
        <section>
          <h3>Ship to</h3>
          <address>
            <span>{shipTo.name}</span>
            <span>{shipTo.line1}</span>
            {shipTo.line2 && <span>{shipTo.line2}</span>}
            <span>{`${shipTo.city} ${shipTo.zipCode}`.trim()}</span>
            <span>{shipTo.phoneNum}</span>
          </address>
        </section>
        <section>
          <h3>Payment</h3>
          <span>{order.payment.label}</span>
        </section>
      </div>

      <section className="box">
        <h3>Items</h3>
        <ul className="lines">
          {shipment.lines.map((line) => (
            <li className="line" key={lineKey(line)}>
              <ProductThumb className="thumb" name={line.name} image={line.image} />
              <span className="name">
                {line.name}
                {line.variantLabel && <span className="variant">{line.variantLabel}</span>}
              </span>
              <span className="qty">
                {line.quantity} × {formatPrice(line.price)}
              </span>
              <span className="line-total">{formatPrice(line.price * line.quantity)}</span>
            </li>
          ))}
        </ul>
        <dl className="totals">
          <div>
            <dt>Items ({shipmentUnits(shipment)})</dt>
            <dd>{formatPrice(lineTotal)}</dd>
          </div>
          <div>
            <dt>Delivery</dt>
            <dd>{shipment.deliveryFee === 0 ? "Free" : formatPrice(shipment.deliveryFee)}</dd>
          </div>
          <div className="total">
            <dt>Total</dt>
            <dd>{formatPrice(shipmentTotal(shipment))}</dd>
          </div>
        </dl>
      </section>

      <section className="box">
        <h3>Status</h3>
        <ol className="history" aria-label="Status history">
          {effectiveHistory(shipment, now).map(({ status: step, at }, index) => (
            <li key={`${step}-${index}`}>
              <span className="step">{SELLER_EVENT_LABEL[step]}</span>
              <time dateTime={new Date(at).toISOString()}>{formatDateTime(at)}</time>
            </li>
          ))}
        </ol>
        {shipment.carrier && shipment.trackingNo && (
          <dl className="tracking">
            <div>
              <dt>Carrier</dt>
              <dd>{shipment.carrier}</dd>
            </div>
            <div>
              <dt>Tracking number</dt>
              <dd>{shipment.trackingNo}</dd>
            </div>
          </dl>
        )}
        {status === "shipped" && shipment.deliverAt !== undefined && shipment.deliverAt > now && (
          <p className="arrives">Arrives about {formatDateTime(shipment.deliverAt)}</p>
        )}
        {/* screen readers hear the change when the status moves */}
        <span className="visually-hidden" aria-live="polite">
          {SELLER_STATUS_LABEL[status]}
        </span>
      </section>

      {/* outside the status checks: a dialog stays open if the order moves
          on, and confirming then says so */}
      <ShipDialog
        isOpen={dialog === "ship"}
        onClose={() => setDialog(null)}
        orderNumber={order.number}
        onShip={ship}
      />
      <ConfirmDialog
        isOpen={dialog === "cancel"}
        onClose={() => setDialog(null)}
        title="Cancel this order?"
        subtitle={`Order ${order.number}`}
        text="The buyer sees it as cancelled and the stock goes back. This can't be undone."
        confirmLabel="Cancel order"
        cancelLabel="Keep order"
        tone="error"
        onConfirm={cancel}
      />
    </Holder>
  );
};

// Only this store's shipments: another store's order is a 404.
const SellerOrderPage = () => {
  const { orderId } = useParams();
  const entries = useStoreShipments();
  const entry = entries.find(({ order }) => order.id === orderId);
  return entry ? <OrderDetails entry={entry} /> : <Error404 />;
};

// -----------------
// Styled component
// -----------------
const Holder = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-l);
  max-width: 800px;
  min-width: 0;

  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-s) var(--space-m);

    h2 {
      margin: 0;
    }
  }

  .when {
    flex-basis: 100%;
    color: ${color.fgMuted};
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-s);
  }

  h3 {
    ${font.Bold}
    margin: 0 0 var(--space-xs);
    font-size: 0.85rem;
    color: ${color.fgMuted};
  }

  .facts {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr));
    gap: var(--space-m);

    section {
      display: flex;
      flex-direction: column;
      gap: var(--space-xs);
      min-width: 0;
      padding: var(--space-m);
      background-color: ${color.bg1};
      border: 1px solid ${color.bg2};
      overflow-wrap: anywhere;
    }
    a {
      ${font.Bold}
      color: ${color.primary};
    }
    address {
      display: flex;
      flex-direction: column;
      font-style: normal;
    }
  }

  .box {
    display: flex;
    flex-direction: column;
    gap: var(--space-m);
    padding: var(--space-l);
    background-color: ${color.bg1};
    border: 1px solid ${color.bg2};
  }

  /* -------- lines and totals -------- */
  .lines {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-s);
  }

  .line {
    display: grid;
    grid-template-columns: 64px minmax(0, 1fr) auto auto;
    grid-template-areas: "thumb name qty total";
    align-items: center;
    gap: var(--space-m);
  }
  .thumb {
    grid-area: thumb;
  }
  .name {
    grid-area: name;
    display: flex;
    flex-direction: column;
    overflow-wrap: anywhere;
  }
  .variant {
    font-size: 0.85rem;
    color: ${color.fgMuted};
  }
  .qty {
    grid-area: qty;
    font-size: 0.9rem;
    color: ${color.fgMuted};
  }
  .line-total {
    ${font.Bold}
    grid-area: total;
    text-align: right;
  }

  dl {
    display: flex;
    flex-direction: column;
    gap: var(--space-xs);
    margin: 0;

    div {
      display: flex;
      justify-content: space-between;
      gap: var(--space-s);
    }
    dt {
      color: ${color.fgMuted};
    }
    dd {
      ${font.Bold}
      margin: 0;
      overflow-wrap: anywhere;
      text-align: right;
    }
  }
  .totals {
    padding-top: var(--space-s);
    border-top: 1px solid ${color.bg2};
  }
  .totals .total dt {
    color: ${color.fg};
  }

  /* -------- status -------- */
  .history {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-s);

    li {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 0 var(--space-m);
      padding-left: var(--space-s);
      border-left: 3px solid ${color.primary};
    }
    .step {
      ${font.Bold}
    }
    time {
      color: ${color.fgMuted};
    }
  }

  .arrives {
    margin: 0;
    color: ${color.primary};
  }

  ${media.phone} {
    .box {
      padding: var(--space-m);
    }
    .line {
      grid-template-columns: 56px minmax(0, 1fr) auto;
      grid-template-areas:
        "thumb name name"
        "thumb qty total";
      gap: var(--space-xs) var(--space-s);
    }
  }
`;

export default SellerOrderPage;
