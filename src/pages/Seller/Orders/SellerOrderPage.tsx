import { Suspense, lazy, useId, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import styled from "@emotion/styled";
import { Button } from "@mui/material";
import ConfirmDialog from "../../../components/ConfirmDialog";
import LineName from "../../../components/LineName";
import ProductThumb from "../../../components/ProductThumb";
import ReviewList from "../../../components/reviews/ReviewList";
import { useAppDispatch, useAppSelector } from "../../../app/hooks";
import { ROUTES } from "../../../constant/routes";
import { lineKey } from "../../../features/cart";
import { CarrierName, effectiveHistory } from "../../../features/fulfilment";
import {
  approveShipmentReturn,
  cancelShipmentAndRestock,
  declineShipmentReturn,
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
import { returnReasonLabel } from "../../../features/returns";
import { isFirstLineOfItem, reviewForLine } from "../../../features/reviews";
import { replyToReview } from "../../../features/reviewActions";
import { selectReviews } from "../../../features/selectors";
import { effectiveStatus } from "../../../features/shipmentStatus";
import { StatusEvent } from "../../../features/types";
import useDocumentTitle from "../../../hooks/useDocumentTitle";
import useNotification from "../../../hooks/useNotification";
import useNow from "../../../hooks/useNow";
import { useSellerStore, useStoreShipments } from "../../../hooks/useSellerStore";
import { media } from "../../../styles/breakpoints";
import font from "../../../styles/font";
import { color } from "../../../styles/tokens";
import { formatDateTime } from "../../../utils/formatWhen";
import formatPrice from "../../../utils/formatPrice";
import Error404 from "../../Error404";
import ShipmentStatusChip from "../components/ShipmentStatusChip";
import { retryImport } from "../../../utils/retryImport";

// The three form dialogs (Formik, yup, text fields) load on first use, so
// the page's own code stays small.
const ShipDialog = lazy(() => retryImport(() => import("./ShipDialog")));
const DeclineReturnDialog = lazy(() => retryImport(() => import("./DeclineReturnDialog")));
const ReplyDialog = lazy(() => retryImport(() => import("../../../components/reviews/ReplyDialog")));

const MOVED_ON = "This order has moved on since you opened it.";

// A delivery right after a return request is the seller's decline
const eventLabel = (events: StatusEvent[], index: number) =>
  events[index].status === "delivered" && events[index - 1]?.status === "return-requested"
    ? "Return declined"
    : SELLER_EVENT_LABEL[events[index].status];

// One order, as this store sees it: its own shipment only, who it goes to,
// how it's paid, the status history and the next step.
const OrderDetails: React.FC<{ entry: StoreShipment }> = ({ entry }) => {
  const { order, shipment } = entry;
  useDocumentTitle(`Order ${order.number}`);
  const dispatch = useAppDispatch();
  const { showNotification } = useNotification();
  // ticks: a parcel arrives, and an order turns late, while the page is open
  const now = useNow(true);
  const [dialog, setDialog] = useState<"ship" | "cancel" | "approve" | "decline" | null>(null);
  // a form dialog stays mounted once opened, so it can fade out
  const [usedForms, setUsedForms] = useState<("ship" | "decline")[]>([]);
  const openForm = (form: "ship" | "decline") => {
    setUsedForms((used) => (used.includes(form) ? used : [...used, form]));
    setDialog(form);
  };
  const returnHeadingId = useId();
  const store = useSellerStore();
  const reviews = useAppSelector(selectReviews);
  // the review being answered; kept on close, so the title holds as it fades
  const [replyTo, setReplyTo] = useState<{ reviewId: string; authorName: string; isOpen: boolean } | null>(
    null,
  );

  const status = effectiveStatus(shipment, now);
  const ref = { orderId: order.id, shipmentId: shipment.id };
  const { shipTo } = order;
  const lineTotal = shipmentTotal(shipment) - shipment.deliveryFee;

  // every move goes through a thunk that checks the shipment first; false
  // means it moved on (Auto-ship, another tab, the clock) since the page drew
  const holderRef = useRef<HTMLElement>(null);
  // The pressed button (or the dialog's) is gone: focus the next step, or
  // the heading once there's nothing left to do.
  const refocus = () =>
    requestAnimationFrame(() => {
      const page = holderRef.current;
      if (!page || page.contains(document.activeElement)) return;
      const next =
        page.querySelector<HTMLElement>(".actions button") ?? page.querySelector<HTMLElement>("h2");
      if (!next) return;
      if (next.tagName === "H2") next.tabIndex = -1;
      next.focus({ preventScroll: true });
    });
  const report = (moved: boolean, message: string) => {
    showNotification(moved ? { type: "success", message } : { type: "warning", message: MOVED_ON });
    refocus();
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

  const approve = () =>
    report(
      dispatch(approveShipmentReturn(ref)),
      `Return for ${order.number} approved. The stock is back.`,
    );
  const decline = (note: string) => {
    setDialog(null);
    report(dispatch(declineShipmentReturn(ref, note)), `Return for ${order.number} declined.`);
  };

  // the reply is public and final: false means another tab answered first
  const reply = (text: string) => {
    if (!replyTo) return;
    setReplyTo({ ...replyTo, isOpen: false });
    const posted = dispatch(replyToReview({ reviewId: replyTo.reviewId, text }));
    showNotification(
      posted
        ? { type: "success", message: "Reply posted" }
        : { type: "warning", message: "This review already has a reply." },
    );
    refocus();
  };

  const canCancel = status === "placed" || status === "packed";
  const history = effectiveHistory(shipment, now);
  const { returnRequest } = shipment;

  return (
    <Holder ref={holderRef}>
      <header className="head">
        <h2>Order {order.number}</h2>
        <ShipmentStatusChip status={status} isLate={isLate(entry, now)} />
        <span className="when">Placed {formatDateTime(order.placedAt)}</span>
      </header>

      {(status === "placed" ||
        status === "packed" ||
        status === "shipped" ||
        status === "return-requested") && (
        <div className="actions">
          {status === "placed" && (
            <Button variant="contained" data-tour="mark-packed" onClick={pack}>
              Mark packed
            </Button>
          )}
          {status === "packed" && (
            <Button variant="contained" data-tour="mark-shipped" onClick={() => openForm("ship")}>
              Mark shipped
            </Button>
          )}
          {status === "shipped" && (
            <Button variant="contained" onClick={deliver}>
              Mark delivered
            </Button>
          )}
          {canCancel && (
            <Button variant="outlined" color="error" className="error-outline" onClick={() => setDialog("cancel")}>
              Cancel order
            </Button>
          )}
          {status === "return-requested" && (
            <>
              <Button variant="contained" data-tour="approve-return" onClick={() => setDialog("approve")}>
                Approve return
              </Button>
              <Button variant="outlined" color="error" className="error-outline" onClick={() => openForm("decline")}>
                Decline return
              </Button>
            </>
          )}
        </div>
      )}

      {returnRequest && (
        <section className="box return" aria-labelledby={returnHeadingId}>
          <h3 id={returnHeadingId}>Return</h3>
          <p className="return-state">
            {status === "returned"
              ? "Return approved"
              : returnRequest.declinedAt !== undefined
                ? "Return declined"
                : "Return requested"}
          </p>
          <dl>
            <div>
              <dt>Asked</dt>
              <dd>
                <time dateTime={new Date(returnRequest.at).toISOString()}>
                  {formatDateTime(returnRequest.at)}
                </time>
              </dd>
            </div>
            <div>
              <dt>Reason</dt>
              <dd>{returnReasonLabel(returnRequest.reason)}</dd>
            </div>
            {returnRequest.note && (
              <div>
                <dt>Buyer's note</dt>
                <dd>“{returnRequest.note}”</dd>
              </div>
            )}
            {returnRequest.declinedAt !== undefined && (
              <div>
                <dt>Your answer</dt>
                <dd>“{returnRequest.declineNote}”</dd>
              </div>
            )}
          </dl>
        </section>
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
          {shipment.lines.map((line, index) => {
            // one review per item: it shows on the item's first line
            const review = isFirstLineOfItem(shipment.lines, index)
              ? reviewForLine(reviews, shipment.id, line.itemId)
              : null;
            const nameId = `${shipment.id}-${lineKey(line)}-name`;
            return (
              <li className="line" key={lineKey(line)}>
                <ProductThumb className="thumb" name={line.name} image={line.image} />
                <LineName
                  className="name"
                  name={line.name}
                  variantLabel={line.variantLabel}
                  nameId={nameId}
                />
                <span className="qty">
                  {line.quantity} × {formatPrice(line.price)}
                </span>
                <span className="line-total">{formatPrice(line.price * line.quantity)}</span>
                {review && (
                  <div className="line-review">
                    <ReviewList reviews={[review]} storeName={store.name} />
                    {!review.reply && (
                      <Button
                        variant="outlined"
                        size="small"
                        aria-describedby={nameId}
                        onClick={() =>
                          setReplyTo({ reviewId: review.id, authorName: review.authorName, isOpen: true })
                        }
                      >
                        Reply
                      </Button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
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
          {history.map(({ status: step, at }, index) => (
            <li key={`${step}-${index}`}>
              <span className="step">{eventLabel(history, index)}</span>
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
      {usedForms.includes("ship") && (
        <Suspense fallback={null}>
          <ShipDialog
            isOpen={dialog === "ship"}
            onClose={() => setDialog(null)}
            orderNumber={order.number}
            onShip={ship}
          />
        </Suspense>
      )}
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
      <ConfirmDialog
        isOpen={dialog === "approve"}
        onClose={() => setDialog(null)}
        title="Approve this return?"
        subtitle={`Order ${order.number}`}
        text="The order is marked Returned and the stock goes back."
        confirmLabel="Approve return"
        confirmMarker="approve-confirm"
        onConfirm={approve}
      />
      {usedForms.includes("decline") && (
        <Suspense fallback={null}>
          <DeclineReturnDialog
            isOpen={dialog === "decline"}
            onClose={() => setDialog(null)}
            orderNumber={order.number}
            onDecline={decline}
          />
        </Suspense>
      )}
      {replyTo && (
        <Suspense fallback={null}>
          <ReplyDialog
            isOpen={replyTo.isOpen}
            onClose={() => setReplyTo((current) => current && { ...current, isOpen: false })}
            authorName={replyTo.authorName}
            onSubmit={reply}
          />
        </Suspense>
      )}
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
  /* the buyer's review, under the line on a row of its own */
  .line-review {
    grid-column: 2 / -1;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-s);
    min-width: 0;
    padding: var(--space-s) 0 var(--space-s) var(--space-m);
    border-left: 3px solid ${color.yellow};

    .review-list {
      align-self: stretch;
    }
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

  /* -------- return -------- */
  .return {
    border-color: ${color.orange};
  }
  .return-state {
    ${font.Bold}
    margin: 0;
    color: ${color.orange};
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
