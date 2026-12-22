import { useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import styled from "@emotion/styled";
import CheckIcon from "@mui/icons-material/Check";
import ConfirmDialog from "../../components/ConfirmDialog";
import LineName from "../../components/LineName";
import ProductThumb from "../../components/ProductThumb";
import ReviewDialog from "../../components/reviews/ReviewDialog";
import StarRating from "../../components/reviews/StarRating";
import { Button } from "@mui/material";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { ROUTES } from "../../constant/routes";
import { buyAgainMessage } from "../../features/buyAgain";
import {
  buyAgain,
  buyerCancelShipment,
  canBuyAgainShipment,
  requestShipmentReturn,
} from "../../features/buyerOrderActions";
import { lineKey } from "../../features/cart";
import {
  ORDER_STATUS_LABEL,
  TRACK_STEPS,
  hasPendingDelivery,
  orderTotals,
  shipmentText,
  trackStepIndex,
} from "../../features/orderView";
import { canBuyerCancel, canRequestReturn, returnClosesAt } from "../../features/returns";
import { editReview, submitReview } from "../../features/reviewActions";
import { canReviewShipment, isFirstLineOfItem, reviewForLine } from "../../features/reviews";
import {
  selectActiveBuyer,
  selectOrdersForBuyer,
  selectReviews,
  selectStoresById,
} from "../../features/selectors";
import { effectiveStatus, orderSummaryStatus } from "../../features/shipmentStatus";
import { Order, ReturnReasonId } from "../../features/types";
import useDocumentTitle from "../../hooks/useDocumentTitle";
import useNotification from "../../hooks/useNotification";
import useNow from "../../hooks/useNow";
import { media } from "../../styles/breakpoints";
import font from "../../styles/font";
import { color } from "../../styles/tokens";
import { formatDateTime, formatDay } from "../../utils/formatWhen";
import formatPrice from "../../utils/formatPrice";
import Error404 from "../Error404";
import ReturnDialog from "./components/ReturnDialog";

const priceOrFree = (amount: number) => (amount === 0 ? "Free" : formatPrice(amount));

// a line's review button ("Write a review", then "Edit review")
const reviewButtonId = (shipmentId: string, itemId: string) => `${shipmentId}-${itemId}-review`;

// One order: who it goes to and how it's paid, then a card per store's
// shipment with its own status line, since each store ships on its own.
const OrderDetails: React.FC<{ order: Order }> = ({ order }) => {
  useDocumentTitle(`Order ${order.number}`);
  const { state } = useLocation();
  const storesById = useAppSelector(selectStoresById);
  const reviews = useAppSelector(selectReviews);
  // the clock only ticks while a parcel is due to arrive
  const now = useNow(hasPendingDelivery([order], Date.now()));
  const dispatch = useAppDispatch();
  const { showNotification } = useNotification();
  const totals = orderTotals(order);
  const status = orderSummaryStatus(order, now);
  const { shipTo } = order;
  const onBuyAgain = (shipmentId: string) => {
    const plan = dispatch(buyAgain(order.id, shipmentId));
    if (plan) showNotification(buyAgainMessage(order.number, plan));
  };

  // One dialog at a time, for one shipment. It stays open if the shipment
  // moves on meanwhile; the thunk then refuses and the toast says why. A
  // closed dialog keeps its shipment, so its text holds while it fades out.
  const [dialog, setDialog] = useState<{
    kind: "cancel" | "return";
    shipmentId: string;
    isOpen: boolean;
  } | null>(null);
  const openDialog = (kind: "cancel" | "return", shipmentId: string) =>
    setDialog({ kind, shipmentId, isOpen: true });
  const closeDialog = () => setDialog((current) => current && { ...current, isOpen: false });
  const dialogStoreName =
    storesById[order.shipments.find(({ id }) => id === dialog?.shipmentId)?.storeId ?? ""]?.name ??
    "The store";
  const onCancel = () => {
    if (!dialog) return;
    const cancelled = dispatch(buyerCancelShipment({ orderId: order.id, shipmentId: dialog.shipmentId }));
    showNotification(
      cancelled
        ? { type: "success", message: `Items from ${dialogStoreName} cancelled.` }
        : { type: "warning", message: `${dialogStoreName} has already shipped these items.` },
    );
  };
  const onReturn = (request: { reason: ReturnReasonId; note: string }) => {
    if (!dialog) return;
    const sent = dispatch(requestShipmentReturn({ orderId: order.id, shipmentId: dialog.shipmentId }, request));
    closeDialog();
    showNotification(
      sent
        ? { type: "success", message: `Return requested. ${dialogStoreName} will answer on this page.` }
        : { type: "warning", message: "This order can no longer be returned." },
    );
  };
  // The review dialog, for one item of one shipment: a new review, or the
  // buyer's own one to edit. Kept on close, so its text holds as it fades.
  const [reviewDialog, setReviewDialog] = useState<{
    shipmentId: string;
    itemId: string;
    itemName: string;
    review?: { id: string; stars: number; text: string };
    isOpen: boolean;
  } | null>(null);
  const closeReviewDialog = () => setReviewDialog((current) => current && { ...current, isOpen: false });
  const onReview = ({ stars, text }: { stars: number; text: string }) => {
    if (!reviewDialog) return;
    const { shipmentId, itemId, review } = reviewDialog;
    closeReviewDialog();
    if (review) {
      const saved = dispatch(editReview({ reviewId: review.id, stars, text }));
      showNotification(
        saved
          ? { type: "success", message: "Review updated" }
          : { type: "warning", message: "This review is locked now, so it can't be changed." },
      );
      return;
    }
    const posted = dispatch(submitReview({ orderId: order.id, shipmentId, itemId, stars, text }));
    showNotification(
      posted
        ? { type: "success", message: "Thanks, your review is posted." }
        : { type: "warning", message: "This item can't be reviewed now." },
    );
    // "Write a review" has become "Edit review": focus it
    if (posted)
      requestAnimationFrame(() =>
        document.getElementById(reviewButtonId(shipmentId, itemId))?.focus(),
      );
  };

  // set by checkout, for the order it just placed
  const placedNumber = (state as { placedNumber?: string } | null)?.placedNumber;

  return (
    <Holder>
      <header className="head">
        <h2>Order {order.number}</h2>
        <span className={`status ${status}`}>{ORDER_STATUS_LABEL[status]}</span>
        <span className="when">Placed {formatDateTime(order.placedAt)}</span>
      </header>

      {placedNumber === order.number && (
        <div className="placed-banner" role="status">
          <span className="placed-icon" aria-hidden="true">
            <CheckIcon />
          </span>
          <div>
            <strong>Order {order.number} placed</strong>
            <p>Each store ships its part on its own. Follow them below.</p>
          </div>
        </div>
      )}

      <div className="facts">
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
        <section>
          <h3>Total</h3>
          <dl>
            <div>
              <dt>Items ({totals.units})</dt>
              <dd>{formatPrice(totals.itemsTotal)}</dd>
            </div>
            <div>
              <dt>Delivery</dt>
              <dd>{priceOrFree(totals.delivery)}</dd>
            </div>
            <div className="total">
              <dt>Order total</dt>
              <dd>{formatPrice(totals.total)}</dd>
            </div>
          </dl>
        </section>
      </div>

      <ol className="shipments" aria-label="Shipments">
        {order.shipments.map((shipment) => {
          const store = storesById[shipment.storeId];
          const storeName = store?.name ?? "A store";
          const current = effectiveStatus(shipment, now);
          const step = trackStepIndex(current);
          const { headline, detail } = shipmentText(shipment, storeName, now);
          const closesAt = returnClosesAt(shipment, now);
          const headingId = `${shipment.id}-from`;
          return (
            <li key={shipment.id}>
              <article className={`shipment ${current}`}>
                <h3 id={headingId}>
                  From{" "}
                  {store ? <Link to={ROUTES.store(store.slug)}>{store.name}</Link> : storeName}
                </h3>

                {/* four evenly spaced steps; the bar fills up to the current one */}
                {step >= 0 && (
                  <div
                    className="progress"
                    data-tour={`tracker:${shipment.id}`}
                    style={{ "--progress": step / (TRACK_STEPS.length - 1) } as React.CSSProperties}
                  >
                    <div className="track" aria-hidden="true">
                      <div className="fill" />
                    </div>
                    <ol className="steps" aria-label="Delivery status">
                      {TRACK_STEPS.map(({ status: stepStatus, label }, index) => (
                        <li
                          key={stepStatus}
                          className={index <= step ? "done" : ""}
                          style={{ "--at": index / (TRACK_STEPS.length - 1) } as React.CSSProperties}
                          aria-current={index === step ? "step" : undefined}
                        >
                          <span className="marker" aria-hidden="true" />
                          <span className="step-label">{label}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}

                <div className="text">
                  <p className="headline">{headline}</p>
                  {detail && <p className="detail">{detail}</p>}
                  {/* screen readers hear the change when a parcel arrives */}
                  <span className="visually-hidden" aria-live="polite">
                    {`${storeName}: ${headline}`}
                  </span>
                </div>

                <ul className="lines">
                  {shipment.lines.map((line, index) => {
                    const nameId = `${shipment.id}-${lineKey(line)}-name`;
                    // one review per item: its controls sit on the item's first line
                    const hasReviewControls =
                      canReviewShipment(shipment, now) && isFirstLineOfItem(shipment.lines, index);
                    const review = hasReviewControls ? reviewForLine(reviews, shipment.id, line.itemId) : null;
                    const openReview = () =>
                      setReviewDialog({
                        shipmentId: shipment.id,
                        itemId: line.itemId,
                        itemName: line.name,
                        review: review ? { id: review.id, stars: review.stars, text: review.text } : undefined,
                        isOpen: true,
                      });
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
                        {hasReviewControls && (
                          <div className="line-review">
                            {review ? (
                              <>
                                <p className="your-review">
                                  <span>Your review</span>
                                  <StarRating value={review.stars} />
                                </p>
                                {review.text && <p className="review-text">{review.text}</p>}
                                {review.reply ? (
                                  <p className="locked">{storeName} replied, so this review is locked.</p>
                                ) : (
                                  <Button
                                    id={reviewButtonId(shipment.id, line.itemId)}
                                    variant="text"
                                    size="small"
                                    aria-describedby={nameId}
                                    onClick={openReview}
                                  >
                                    Edit review
                                  </Button>
                                )}
                              </>
                            ) : (
                              <Button
                                id={reviewButtonId(shipment.id, line.itemId)}
                                data-tour={`write-review:${shipment.id}:${line.itemId}`}
                                variant="outlined"
                                size="small"
                                aria-describedby={nameId}
                                onClick={openReview}
                              >
                                Write a review
                              </Button>
                            )}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
                <p className="fee">Delivery: {priceOrFree(shipment.deliveryFee)}</p>
                <div className="card-actions">
                  {canBuyAgainShipment(shipment, now) && (
                    <Button
                      variant="outlined"
                      size="small"
                      aria-label={`Buy again from ${storeName}`}
                      onClick={() => onBuyAgain(shipment.id)}
                    >
                      Buy again
                    </Button>
                  )}
                  {canBuyerCancel(shipment, now) && (
                    <Button
                      variant="outlined"
                      color="error"
                      className="error-outline"
                      size="small"
                      aria-describedby={headingId}
                      onClick={() => openDialog("cancel", shipment.id)}
                    >
                      Cancel these items
                    </Button>
                  )}
                  {canRequestReturn(shipment, now) && closesAt !== null && (
                    <>
                      <Button
                        variant="outlined"
                        size="small"
                        aria-describedby={headingId}
                        data-tour={`request-return:${shipment.id}`}
                        onClick={() => openDialog("return", shipment.id)}
                      >
                        Request a return
                      </Button>
                      <span className="window">Return by {formatDay(closesAt)}</span>
                    </>
                  )}
                  {!canRequestReturn(shipment, now) &&
                    current === "delivered" &&
                    !shipment.returnRequest &&
                    closesAt !== null && (
                      <span className="window">Returns closed {formatDay(closesAt)}</span>
                    )}
                </div>
              </article>
            </li>
          );
        })}
      </ol>

      {/* outside the cards' checks: a dialog stays open if the shipment
          moves on, and confirming then says so */}
      <ConfirmDialog
        isOpen={dialog?.kind === "cancel" && dialog.isOpen}
        onClose={closeDialog}
        title="Cancel these items?"
        subtitle={`Order ${order.number}`}
        text={`${dialogStoreName} hasn't shipped them yet, so they're cancelled right away.`}
        confirmLabel="Cancel items"
        cancelLabel="Keep them"
        tone="error"
        onConfirm={onCancel}
      />
      <ReturnDialog
        isOpen={dialog?.kind === "return" && dialog.isOpen}
        onClose={closeDialog}
        storeName={dialogStoreName}
        onSend={onReturn}
      />
      <ReviewDialog
        isOpen={Boolean(reviewDialog?.isOpen)}
        onClose={closeReviewDialog}
        itemName={reviewDialog?.itemName ?? ""}
        initial={reviewDialog?.review && { stars: reviewDialog.review.stars, text: reviewDialog.review.text }}
        onSubmit={onReview}
      />
    </Holder>
  );
};

// Only the signed-in buyer's own orders; anything else is a 404.
const OrderPage = () => {
  const { orderId } = useParams();
  const buyer = useAppSelector(selectActiveBuyer);
  const orders = useAppSelector((state) => selectOrdersForBuyer(state, buyer?.id ?? ""));
  const order = orders.find(({ id }) => id === orderId);
  return order ? <OrderDetails order={order} /> : <Error404 />;
};

// -----------------
// Styled component
// -----------------
const Holder = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-l);
  max-width: 800px;

  /* -------- just placed -------- */
  /* not .placed: that is also a shipment's status class */
  .placed-banner {
    display: flex;
    align-items: flex-start;
    gap: var(--space-m);
    padding: var(--space-m);
    background-color: ${color.bg1};
    border: 1px solid ${color.green};

    strong {
      font-size: 1.1rem;
    }
    p {
      margin: var(--space-xs) 0 0;
      color: ${color.fgMuted};
    }
  }

  .placed-icon {
    display: grid;
    place-items: center;
    flex-shrink: 0;
    width: 36px;
    height: 36px;
    background-color: ${color.green};
    color: ${color.bg};
  }

  /* -------- the order -------- */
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

  .status {
    ${font.Bold}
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
    h3 {
      ${font.Bold}
      margin: 0 0 var(--space-xs);
      font-size: 0.85rem;
      color: ${color.fgMuted};
    }
    address {
      display: flex;
      flex-direction: column;
      font-style: normal;
    }
    dl {
      display: flex;
      flex-direction: column;
      gap: var(--space-xs);
      margin: 0;
    }
    dl div {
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
    }
    .total dt {
      color: ${color.fg};
    }
  }

  /* -------- shipments -------- */
  .shipments {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-l);
  }

  .shipment {
    display: flex;
    flex-direction: column;
    gap: var(--space-l);
    padding: var(--space-l);
    background-color: ${color.bg1};
    border: 1px solid ${color.bg2};

    h3 {
      margin: 0;
      font-size: 1.1rem;
      overflow-wrap: anywhere;
    }
    h3 a {
      color: ${color.primary};
    }
  }

  .text p {
    margin: 0;
  }

  .headline {
    ${font.Bold}
    color: ${color.primary};
  }
  .shipment.delivered .headline {
    color: ${color.green};
  }
  .shipment.cancelled .headline {
    color: ${color.red};
  }
  .shipment.return-requested .headline,
  .shipment.returned .headline {
    color: ${color.orange};
  }

  .detail {
    margin-top: var(--space-xs);
    font-size: 0.9rem;
    color: ${color.fgMuted};
    overflow-wrap: anywhere;
  }

  /* -------- status line -------- */
  .progress {
    position: relative;
    padding-top: 6px;
  }

  .track {
    height: 4px;
    background-color: ${color.bg2};

    .fill {
      height: 100%;
      width: calc(var(--progress) * 100%);
      background-color: ${color.primary};
      transition: width 1s linear;
    }
  }
  .shipment.delivered .fill {
    background-color: ${color.green};
  }

  .steps {
    list-style: none;
    margin: 0;
    padding: 0;
    position: relative;
    height: 2.4em;

    li {
      position: absolute;
      top: 0;
      left: calc(var(--at) * 100%);
      transform: translateX(-50%);
      display: flex;
      flex-direction: column;
      align-items: center;
    }
    /* the first and last labels stay inside the box */
    li:first-of-type {
      transform: none;
      align-items: flex-start;
    }
    li:last-of-type {
      transform: translateX(-100%);
      align-items: flex-end;
    }
  }

  .marker {
    width: 14px;
    height: 14px;
    /* centred on the 4px bar above */
    margin-top: -9px;
    background-color: ${color.bg1};
    border: 2px solid ${color.bg2};
  }
  li.done .marker {
    background-color: ${color.primary};
    border-color: ${color.primary};
  }
  .shipment.delivered li.done .marker {
    background-color: ${color.green};
    border-color: ${color.green};
  }

  .step-label {
    ${font.Bold}
    margin-top: var(--space-xs);
    font-size: 0.8rem;
    white-space: nowrap;
    color: ${color.fgMuted};
  }
  li[aria-current="step"] .step-label {
    color: ${color.fg};
  }

  .fee {
    ${font.Regular}
    margin: 0;
    font-size: 0.9rem;
    color: ${color.fgMuted};
  }

  .card-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-s) var(--space-m);

    &:empty {
      display: none;
    }
  }

  .window {
    font-size: 0.9rem;
    color: ${color.fgMuted};
  }

  /* -------- items in the shipment -------- */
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
    ${font.Regular}
    grid-area: qty;
    font-size: 0.9rem;
    color: ${color.fgMuted};
  }

  .line-total {
    ${font.Bold}
    grid-area: total;
    text-align: right;
  }

  /* under the name, on a row of its own only when there is one */
  .line-review {
    grid-column: 2 / -1;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-xs) var(--space-m);
    min-width: 0;

    p {
      margin: 0;
    }
  }

  .your-review {
    ${font.Bold}
    display: inline-flex;
    align-items: center;
    gap: var(--space-s);
    font-size: 0.9rem;
  }

  .review-text {
    flex-basis: 100%;
    font-size: 0.9rem;
    overflow-wrap: anywhere;
    white-space: pre-line;
  }

  .locked {
    flex-basis: 100%;
    font-size: 0.85rem;
    color: ${color.fgMuted};
  }

  ${media.phone} {
    .shipment {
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

  @media (prefers-reduced-motion: reduce) {
    .track .fill {
      transition: none;
    }
  }
`;

export default OrderPage;
