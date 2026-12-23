import { Suspense, lazy, useEffect, useId, useRef, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import styled from "@emotion/styled";
import { Alert, AlertTitle, Button, FormControlLabel, Radio, RadioGroup } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import AppDialog from "../../components/AppDialog";
import DialogLoading from "../../components/DialogLoading";
import LineName from "../../components/LineName";
import ProductThumb from "../../components/ProductThumb";
import RequireBuyer from "../../components/RequireBuyer";
import { useTourPicks } from "../../components/tour/tourForms";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { ROUTES } from "../../constant/routes";
import { AddressFields, addAddress, updateAddress } from "../../features/accountsSlice";
import { CartRow, lineKey, rowPrice } from "../../features/cart";
import { formatExpiry, isExpired, paymentLabel } from "../../features/cardUtils";
import {
  addressProblem,
  checkoutTotals,
  groupCartByStore,
  pickAddress,
  pickPayment,
} from "../../features/checkout";
import {
  CheckoutResult,
  DECLINED_TITLE,
  declinedText,
  submitOrder,
} from "../../features/checkoutActions";
import { freeDeliveryHint } from "../../features/delivery";
import { selectActiveBuyer, selectStoresById } from "../../features/selectors";
import { Address, BuyerAccount, PaymentMethod } from "../../features/types";
import { variantLabel } from "../../features/variants";
import useAuth from "../../hooks/useAuth";
import useDocumentTitle from "../../hooks/useDocumentTitle";
import useNotification from "../../hooks/useNotification";
import { media } from "../../styles/breakpoints";
import font from "../../styles/font";
import { color } from "../../styles/tokens";
import formatPrice from "../../utils/formatPrice";
import whenIdle from "../../utils/whenIdle";
import useBuy from "./useBuy";
import { retryImport } from "../../utils/retryImport";

// The forms only show in dialogs, so they load once the page is idle.
const loadAddressForm = () => import("../Account/AddressForm");
const loadCardForm = () => import("../Account/AddCardForm");
const AddressForm = lazy(() => retryImport(loadAddressForm));
const AddCardForm = lazy(() => retryImport(loadCardForm));
// The order's page comes next: with its code fetched before Place order, it
// shows without waiting for the network (useRouteFocus then focuses its h2).
const loadOrderPage = () =>
  Promise.all([import("../Account/AccountLayout"), import("../Account/OrderPage")]);

// "14 Nile Street, Cairo"
const addressLine = (a: Address) => [a.line1, a.line2, a.city].filter(Boolean).join(", ");
const priceOrFree = (amount: number) => (amount === 0 ? "Free" : formatPrice(amount));
const SKIPPED_REASON = { inactive: "No longer available", "sold-out": "Sold out" } as const;

type DialogState =
  | { kind: "add-address" }
  | { kind: "edit-address"; address: Address }
  | { kind: "add-card" };

interface StepsProps {
  buyer: BuyerAccount;
  rows: CartRow[];
  isPlacing: boolean;
  // null: ignored, a placing is already under way
  onPlace: (shipTo: Address, method: PaymentMethod) => CheckoutResult | null;
}

// The three steps for a signed-in buyer. The pick is only a wish: each
// render shows pickAddress / pickPayment, so a removed address or a card
// that has expired falls back by itself.
const CheckoutSteps: React.FC<StepsProps> = ({ buyer, rows, isPlacing, onPlace }) => {
  useDocumentTitle("Checkout");
  const dispatch = useAppDispatch();
  const storesById = useAppSelector(selectStoresById);
  const { showNotification } = useNotification();
  const [addressId, setAddressId] = useState<string | null>(null);
  const [paymentId, setPaymentId] = useState<string | null>(null);
  const [isChoosing, setIsChoosing] = useState({ address: false, payment: false });
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  // the card the bank last declined, and a count of declines so a repeat
  // one moves focus to the alert again
  const [declinedId, setDeclinedId] = useState<string | null>(null);
  const [declineCount, setDeclineCount] = useState(0);
  const declinedRef = useRef<HTMLDivElement>(null);
  const ids = { ship: useId(), pay: useId(), review: useId(), skipped: useId() };
  useEffect(() => {
    whenIdle()
      .then(() => Promise.all([loadAddressForm(), loadCardForm(), loadOrderPage()]))
      .catch(() => undefined);
  }, []);
  useEffect(() => {
    if (declineCount > 0) declinedRef.current?.focus();
  }, [declineCount]);

  const now = Date.now();
  const address = pickAddress(buyer.addresses, addressId);
  const method = pickPayment(buyer.paymentMethods, paymentId, now);
  // kept only here, so the guided tour must not leave the page to look back
  useTourPicks(
    "checkout",
    declinedId !== null ||
      address?.id !== pickAddress(buyer.addresses, null)?.id ||
      method.id !== pickPayment(buyer.paymentMethods, null, now).id,
  );
  const groups = groupCartByStore(rows, storesById);
  const totals = checkoutTotals(groups);
  const skipped = rows.filter(({ orderableNum }) => orderableNum === 0);

  const open = (next: DialogState) => {
    setDialog(next);
    setIsOpen(true);
  };
  const close = () => setIsOpen(false);
  const handlePlace = (shipTo: Address) => {
    const result = onPlace(shipTo, method);
    if (!result || result.ok || result.reason !== "declined") return;
    setDeclinedId(method.id);
    setIsChoosing((was) => ({ ...was, payment: true }));
    setDeclineCount((count) => count + 1);
  };
  const toggle = (key: "address" | "payment") =>
    setIsChoosing((was) => ({ ...was, [key]: !was[key] }));

  const handleAddAddress = (fields: AddressFields, makeDefault: boolean) => {
    const action = dispatch(addAddress(buyer.id, fields, makeDefault));
    setAddressId(action.payload.address.id);
    close();
    showNotification({ message: "Address saved" });
  };
  const handleEditAddress = (id: string) => (fields: AddressFields) => {
    dispatch(updateAddress({ buyerId: buyer.id, id, changes: fields }));
    setAddressId(id);
    close();
    showNotification({ message: "Address saved" });
  };
  const handleAddCard = (id: string) => {
    setPaymentId(id);
    close();
    showNotification({ message: "Card saved" });
  };

  const cardExpiry = (m: PaymentMethod) => formatExpiry(m.expMonth ?? 0, m.expYear ?? 0);
  const isCardExpired = (m: PaymentMethod) =>
    m.kind === "card" && isExpired(m.expMonth ?? 0, m.expYear ?? 0, now);

  return (
    <Holder>
      <h2>Checkout</h2>

      {/* The guided tour lights the parts named by data-tour: one that keeps
          the order from being placed has its own name until it's put right. */}
      {/* -------- 1. Ship to -------- */}
      <section
        className="step"
        aria-labelledby={ids.ship}
        data-tour={address ? "checkout-details" : "checkout-address"}
      >
        <div className="step-head">
          <h3 id={ids.ship}>1. Ship to</h3>
          {buyer.addresses.length > 0 && (
            <Button
              size="small"
              variant="outlined"
              aria-expanded={isChoosing.address}
              onClick={() => toggle("address")}
            >
              {isChoosing.address ? "Done" : "Change"}
            </Button>
          )}
        </div>
        <div className="current" role="status">
          {address ? (
            <>
              <strong>{address.label}</strong>
              <span>{address.name}</span>
              <span>{addressLine(address)}</span>
            </>
          ) : (
            <span className="muted">Add an address to place the order.</span>
          )}
        </div>
        {isChoosing.address && (
          <RadioGroup
            className="options"
            aria-labelledby={ids.ship}
            value={address?.id ?? ""}
            onChange={(event) => setAddressId(event.target.value)}
          >
            {buyer.addresses.map((a) => {
              const problem = addressProblem(a);
              return (
                <div className="option" key={a.id}>
                  <FormControlLabel
                    value={a.id}
                    disabled={problem !== null}
                    control={<Radio />}
                    label={
                      <span className="option-text">
                        <strong>{a.label}</strong>{" "}
                        <span>{addressLine(a)}</span>
                        {problem && (
                          <>
                            {" "}
                            <span className="warning">Incomplete: {problem}</span>
                          </>
                        )}
                      </span>
                    }
                  />
                  <Button
                    size="small"
                    aria-label={`Edit ${a.label}`}
                    onClick={() => open({ kind: "edit-address", address: a })}
                  >
                    Edit
                  </Button>
                </div>
              );
            })}
          </RadioGroup>
        )}
        <Button
          className="add"
          size="small"
          startIcon={<AddIcon />}
          onClick={() => open({ kind: "add-address" })}
        >
          Add a new address
        </Button>
      </section>

      {/* -------- 2. Pay with -------- */}
      <section
        className="step"
        aria-labelledby={ids.pay}
        data-tour={method.id === declinedId ? "checkout-payment" : "checkout-details"}
      >
        <div className="step-head">
          <h3 id={ids.pay}>2. Pay with</h3>
          <Button
            size="small"
            variant="outlined"
            aria-expanded={isChoosing.payment}
            onClick={() => toggle("payment")}
          >
            {isChoosing.payment ? "Done" : "Change"}
          </Button>
        </div>
        {method.id === declinedId && (
          <Alert
            ref={declinedRef}
            className="declined"
            severity="error"
            variant="outlined"
            tabIndex={-1}
          >
            <AlertTitle>{DECLINED_TITLE}</AlertTitle>
            {declinedText(paymentLabel(method))}
          </Alert>
        )}
        <div className="current" role="status">
          <strong>{paymentLabel(method)}</strong>
          {method.kind === "cod" ? (
            <span className="muted">Pay when it arrives</span>
          ) : (
            <span className="muted">Expires {cardExpiry(method)}</span>
          )}
        </div>
        {isChoosing.payment && (
          <RadioGroup
            className="options"
            aria-labelledby={ids.pay}
            value={method.id}
            onChange={(event) => setPaymentId(event.target.value)}
          >
            {buyer.paymentMethods.map((m) => {
              const expired = isCardExpired(m);
              return (
                <div className="option" key={m.id}>
                  <FormControlLabel
                    value={m.id}
                    disabled={expired}
                    control={<Radio />}
                    label={
                      <span className="option-text">
                        <strong>{paymentLabel(m)}</strong>
                        {m.nickname && ` (${m.nickname})`}{" "}
                        {m.kind === "cod" ? (
                          <span>Pay when it arrives</span>
                        ) : expired ? (
                          <span className="warning">Expired {cardExpiry(m)}</span>
                        ) : (
                          <span>Expires {cardExpiry(m)}</span>
                        )}
                      </span>
                    }
                  />
                </div>
              );
            })}
          </RadioGroup>
        )}
        <Button
          className="add"
          size="small"
          startIcon={<AddIcon />}
          onClick={() => open({ kind: "add-card" })}
        >
          Add a card
        </Button>
      </section>

      {/* -------- 3. Review -------- */}
      <section className="step" aria-labelledby={ids.review}>
        <h3 id={ids.review}>3. Review</h3>
        {groups.map(({ store, rows: storeRows, itemsTotal, deliveryFee }) => {
          const hint = freeDeliveryHint(store, itemsTotal);
          return (
          <div className="group" key={store.id}>
            <h4>Ships from {store.name}</h4>
            <ul className="lines">
              {storeRows.map((row) => {
                const { item, variant, variantId, orderableNum, problem } = row;
                const price = rowPrice(row);
                return (
                  <li className="line" key={lineKey({ itemId: item.id, variantId })}>
                    <ProductThumb className="thumb" name={item.name} image={item.image} />
                    <LineName
                      className="name"
                      name={item.name}
                      variantLabel={variant && variantLabel(variant.values)}
                    >
                      {problem === "short" && (
                        <span className="warning">Only {orderableNum} in stock</span>
                      )}
                    </LineName>
                    <span className="qty">
                      {orderableNum} × {formatPrice(price)}
                    </span>
                    <span className="line-total">{formatPrice(price * orderableNum)}</span>
                  </li>
                );
              })}
            </ul>
            <p className="fee">Delivery: {priceOrFree(deliveryFee)}</p>
            {hint && <p className="fee">{hint}</p>}
          </div>
          );
        })}

        {skipped.length > 0 && (
          <div className="skipped">
            <h4 id={ids.skipped}>Won't be ordered</h4>
            <ul aria-labelledby={ids.skipped}>
              {skipped.map(({ item, variant, variantId, problem }) => (
                <li key={lineKey({ itemId: item.id, variantId })}>
                  <LineName
                    name={`${item.name}: ${problem === "inactive" ? SKIPPED_REASON.inactive : SKIPPED_REASON["sold-out"]}`}
                    variantLabel={variant && variantLabel(variant.values)}
                  />
                </li>
              ))}
            </ul>
            <p className="muted">They stay in your cart.</p>
          </div>
        )}

        <dl className="summary">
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
        <Button
          variant="contained"
          size="large"
          className="place"
          data-tour="place-order"
          disabled={!address || totals.units === 0 || isPlacing}
          onClick={() => address && handlePlace(address)}
        >
          Place order
        </Button>
        <p className="note">Demo store: no payment is taken.</p>
      </section>

      <AppDialog
        isOpen={isOpen && dialog?.kind !== "add-card"}
        onClose={close}
        title={dialog?.kind === "edit-address" ? "Edit address" : "Add a new address"}
        subtitle={dialog?.kind === "edit-address" ? dialog.address.label : null}
        width={560}
      >
        <Suspense fallback={<DialogLoading />}>
          <div data-tour="checkout-form">
            {dialog?.kind === "edit-address" ? (
              <AddressForm
                key={dialog.address.id}
                initial={dialog.address}
                submitLabel="Save address"
                onSubmit={handleEditAddress(dialog.address.id)}
                onCancel={close}
              />
            ) : (
              <AddressForm
                submitLabel="Add address"
                showMakeDefault={buyer.addresses.length > 0}
                onSubmit={handleAddAddress}
                onCancel={close}
              />
            )}
          </div>
        </Suspense>
      </AppDialog>

      <AppDialog
        isOpen={isOpen && dialog?.kind === "add-card"}
        onClose={close}
        title="Add a card"
        width={520}
      >
        <Suspense fallback={<DialogLoading />}>
          <div data-tour="checkout-form">
            <AddCardForm onDone={handleAddCard} onCancel={close} />
          </div>
        </Suspense>
      </AppDialog>
    </Holder>
  );
};

// Checkout: an empty cart (or one with nothing left to order) goes back to
// the cart, for guests too, so nobody meets a login box for nothing.
// Guests log in here and keep their cart.
const Checkout = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { showNotification } = useNotification();
  const { carryText } = useAuth();
  const { cartRows } = useBuy();
  const buyer = useAppSelector(selectActiveBuyer);
  // a ref, not just state: a double click lands before the re-render
  const placing = useRef(false);
  const [isPlacing, setIsPlacing] = useState(false);

  // The payment is checked first (submitOrder): a declined card leaves the
  // cart, the stock and the next order number as they were, and the steps
  // show the error on "2. Pay with". Any failure releases the guard.
  const handlePlace = (shipTo: Address, method: PaymentMethod): CheckoutResult | null => {
    if (placing.current) return null;
    placing.current = true;
    setIsPlacing(true);
    const result = dispatch(submitOrder({ shipTo, paymentMethodId: method.id }));
    if (!result.ok) {
      placing.current = false;
      setIsPlacing(false);
      if (result.reason === "unusable-payment")
        showNotification({
          message: "That payment method can't be used. Pick another one.",
          type: "error",
        });
      if (result.reason === "nothing-to-order")
        showNotification({ message: "Nothing in your cart could be ordered.", type: "error" });
      return result;
    }
    const { order } = result;
    // replace: Back from the order goes to the cart, not to this page
    navigate(ROUTES.accountOrder(order.id), {
      replace: true,
      state: { placedNumber: order.number },
    });
    return result;
  };

  // The order empties the cart just before the page changes: no redirect then.
  if (!cartRows.some(({ orderableNum }) => orderableNum > 0))
    return isPlacing ? null : <Navigate to={ROUTES.cart} replace />;

  return (
    <RequireBuyer title="Log in to check out" text={carryText ?? undefined}>
      {buyer && (
        <CheckoutSteps
          buyer={buyer}
          rows={cartRows}
          isPlacing={isPlacing}
          onPlace={handlePlace}
        />
      )}
    </RequireBuyer>
  );
};

// -----------------
// Styled component
// -----------------
const Holder = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-l);
  max-width: 760px;

  h2 {
    margin: 0;
  }

  .step {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-m);
    min-width: 0;
    padding: var(--space-l);
    background-color: ${color.bg1};
    border: 1px solid ${color.bg2};

    h3 {
      margin: 0;
      font-size: 1.15rem;
    }
    h4 {
      margin: 0;
      font-size: 1rem;
    }
  }

  .step-head {
    align-self: stretch;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-s);
  }

  /* the bank's no, in the theme's colours rather than MUI's tints */
  .declined {
    align-self: stretch;
    min-width: 0;
    overflow-wrap: anywhere;
    color: ${color.fg};
    background-color: ${color.bg};
    border: 1px solid ${color.red};

    .MuiAlert-icon {
      color: ${color.red};
    }
    .MuiAlertTitle-root {
      ${font.Bold}
      color: ${color.red};
    }
  }

  .current {
    display: flex;
    flex-direction: column;
    gap: var(--space-xs);
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .muted {
    color: ${color.fgMuted};
  }

  .warning {
    display: block;
    font-size: 0.85rem;
    color: ${color.orange};
  }

  /* -------- the choices -------- */
  .options {
    align-self: stretch;
    gap: var(--space-s);
  }

  .option {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-s);
    min-width: 0;
    padding: var(--space-xs) var(--space-s);
    border: 1px solid ${color.bg2};

    .MuiFormControlLabel-root {
      flex: 1;
      min-width: 0;
      margin: 0;
    }
  }

  .option-text {
    display: block;
    overflow-wrap: anywhere;
  }

  .add {
    margin-top: calc(-1 * var(--space-xs));
  }

  /* -------- review -------- */
  .group {
    align-self: stretch;
    display: flex;
    flex-direction: column;
    gap: var(--space-s);
    padding-top: var(--space-m);
    border-top: 1px solid ${color.bg2};
  }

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

  .fee {
    ${font.Regular}
    margin: 0;
    font-size: 0.9rem;
    color: ${color.fgMuted};
  }

  .skipped {
    align-self: stretch;
    padding: var(--space-m);
    border: 1px solid ${color.orange};

    ul {
      margin: var(--space-s) 0;
      padding-left: var(--space-l);
    }
    p {
      margin: 0;
    }
  }

  .summary {
    align-self: stretch;
    display: flex;
    flex-direction: column;
    gap: var(--space-s);
    margin: 0;
    padding-top: var(--space-m);
    border-top: 1px solid ${color.bg2};

    div {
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
    .total dt {
      color: ${color.fg};
      font-weight: 600;
    }
    .total dd {
      font-size: 1.35rem;
    }
  }

  .place {
    align-self: stretch;
  }

  .note {
    align-self: stretch;
    margin: 0;
    font-size: 0.85rem;
    color: ${color.fgMuted};
    text-align: center;
  }

  ${media.phone} {
    .step {
      padding: var(--space-m);
    }
    /* picture and name on top, price and total below them */
    .line {
      grid-template-columns: 56px minmax(0, 1fr) auto;
      grid-template-areas:
        "thumb name name"
        "thumb qty total";
      gap: var(--space-xs) var(--space-s);
    }
  }
`;

export default Checkout;
