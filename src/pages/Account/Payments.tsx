import { Suspense, lazy, useEffect, useRef, useState } from "react";
import styled from "@emotion/styled";
import { Button } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import AppDialog from "../../components/AppDialog";
import DialogLoading from "../../components/DialogLoading";
import ConfirmDialog from "../../components/ConfirmDialog";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import {
  removePaymentMethod,
  setDefaultPaymentMethod,
  updatePaymentMethod,
} from "../../features/accountsSlice";
import { formatExpiry, isExpired, paymentLabel } from "../../features/cardUtils";
import { selectActiveBuyer } from "../../features/selectors";
import { PaymentMethod } from "../../features/types";
import useDocumentTitle from "../../hooks/useDocumentTitle";
import useNotification from "../../hooks/useNotification";
import { color } from "../../styles/tokens";
import font from "../../styles/font";
import whenIdle from "../../utils/whenIdle";
import { retryImport } from "../../utils/retryImport";

// The forms (Formik, the checks, text fields) only show in dialogs, so they
// load once the page is idle, not with the page.
const loadForm = () => import("./AddCardForm");
const loadRename = () => import("./RenameCardForm");
const AddCardForm = lazy(() => retryImport(loadForm));
const RenameCardForm = lazy(() => retryImport(loadRename));

// which dialog is up; it keeps its card while it animates closed
type DialogState =
  | { kind: "add" }
  | { kind: "rename"; method: PaymentMethod }
  | { kind: "remove"; method: PaymentMethod };

// "Visa ending 4242, expires 12/28"
const cardLine = (method: PaymentMethod) =>
  `${paymentLabel(method)}, expires ${formatExpiry(method.expMonth ?? 0, method.expYear ?? 0)}`;

// Saved cards (brand, last 4 and expiry only) and cash on delivery, which
// every buyer has and nobody can remove. It comes first: it always works.
const Payments = () => {
  useDocumentTitle("Payment methods");
  const dispatch = useAppDispatch();
  const buyer = useAppSelector(selectActiveBuyer);
  const { showNotification } = useNotification();
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    whenIdle()
      .then(() => Promise.all([loadForm(), loadRename()]))
      .catch(() => undefined);
  }, []);

  if (!buyer) return null;
  const buyerId = buyer.id;
  const now = Date.now();
  const cod = buyer.paymentMethods.find(({ kind }) => kind === "cod");
  const cards = buyer.paymentMethods.filter(({ kind }) => kind === "card");

  const open = (next: DialogState) => {
    setDialog(next);
    setIsOpen(true);
  };
  const close = () => setIsOpen(false);

  const handleAdded = () => {
    close();
    showNotification({ message: "Card saved" });
  };
  const handleRename = (id: string) => (nickname: string) => {
    dispatch(updatePaymentMethod({ buyerId, id, changes: { nickname } }));
    close();
    showNotification({ message: "Card saved" });
  };
  const handleRemove = (id: string) => () => {
    dispatch(removePaymentMethod({ buyerId, id }));
    showNotification({ message: "Card removed" });
    // the row and its Remove button are gone: focus the page heading
    requestAnimationFrame(() => {
      if (!headingRef.current) return;
      headingRef.current.tabIndex = -1;
      headingRef.current.focus({ preventScroll: true });
    });
  };
  const makeDefault = (id: string) => dispatch(setDefaultPaymentMethod({ buyerId, id }));

  const chips = (method: PaymentMethod, expired = false) =>
    (method.isDefault || expired || method.declines) && (
      <div className="chips">
        {method.isDefault && <span className="chip default">Default</span>}
        {expired && <span className="chip expired">Expired</span>}
        {method.declines && <span className="chip declines">Always declined (test card)</span>}
      </div>
    );
  const rowClass = (method: PaymentMethod) =>
    method.isDefault ? "method is-default" : "method";

  return (
    <Holder>
      <h2 ref={headingRef}>Payment methods</h2>
      <Button
        className="add"
        variant="outlined"
        startIcon={<AddIcon />}
        onClick={() => open({ kind: "add" })}
      >
        Add a card
      </Button>

      <ul className="methods" aria-label="Saved payment methods">
        {cod && (
          <li className={rowClass(cod)}>
            <div className="info">
              <h3>{paymentLabel(cod)}</h3>
              <span className="muted">Pay when it arrives</span>
              {chips(cod)}
            </div>
            {!cod.isDefault && (
              <div className="buttons">
                <Button size="small" onClick={() => makeDefault(cod.id)}>
                  Make default
                </Button>
              </div>
            )}
          </li>
        )}
        {cards.map((method) => {
          const expired = isExpired(method.expMonth ?? 0, method.expYear ?? 0, now);
          return (
            <li key={method.id} className={rowClass(method)}>
              <div className="info">
                {method.nickname ? (
                  <>
                    <h3>{method.nickname}</h3>
                    <span>{cardLine(method)}</span>
                  </>
                ) : (
                  <h3>{cardLine(method)}</h3>
                )}
                {method.holder && <span className="muted">{method.holder}</span>}
                {chips(method, expired)}
              </div>
              <div className="buttons">
                <Button
                  variant="outlined"
                  size="small"
                  onClick={() => open({ kind: "rename", method })}
                >
                  Rename
                </Button>
                <Button
                  size="small"
                  color="error"
                  onClick={() => open({ kind: "remove", method })}
                >
                  Remove
                </Button>
                {!method.isDefault && !expired && (
                  <Button size="small" onClick={() => makeDefault(method.id)}>
                    Make default
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <AppDialog
        isOpen={isOpen && dialog?.kind === "add"}
        onClose={close}
        title="Add a card"
        width={520}
      >
        <Suspense fallback={<DialogLoading />}>
          <AddCardForm onDone={handleAdded} onCancel={close} />
        </Suspense>
      </AppDialog>

      <AppDialog
        isOpen={isOpen && dialog?.kind === "rename"}
        onClose={close}
        title="Rename card"
        subtitle={dialog?.kind === "rename" ? paymentLabel(dialog.method) : null}
        width={420}
      >
        <Suspense fallback={<DialogLoading />}>
          {dialog?.kind === "rename" && (
            <RenameCardForm
              key={dialog.method.id}
              initial={dialog.method.nickname ?? ""}
              onSave={handleRename(dialog.method.id)}
              onCancel={close}
            />
          )}
        </Suspense>
      </AppDialog>

      {dialog?.kind === "remove" && (
        <ConfirmDialog
          isOpen={isOpen}
          onClose={close}
          title="Remove this card?"
          text={`${paymentLabel(dialog.method)}${dialog.method.nickname ? ` (${dialog.method.nickname})` : ""}. ${
            dialog.method.isDefault ? "Cash on delivery becomes your default. " : ""
          }Past orders keep their own copy.`}
          confirmLabel="Remove"
          cancelLabel="Keep it"
          tone="error"
          onConfirm={handleRemove(dialog.method.id)}
        />
      )}
    </Holder>
  );
};

const Holder = styled.section`
  h2 {
    margin-top: 0;
  }

  .add {
    margin-bottom: var(--space-l);
  }

  .methods {
    display: flex;
    flex-direction: column;
    gap: var(--space-m);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .method {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-s) var(--space-m);
    min-width: 0;
    padding: var(--space-m);
    background-color: ${color.bg1};
    border: 1px solid ${color.bg2};

    &.is-default {
      border-color: ${color.primary};
    }
  }

  .info {
    display: flex;
    flex-direction: column;
    gap: var(--space-xs);
    min-width: 0;
    overflow-wrap: anywhere;

    h3 {
      margin: 0;
      font-size: 1.05rem;
    }
  }

  .muted {
    color: ${color.fgMuted};
  }

  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-s);
  }

  .chip {
    ${font.Bold}
    padding: 2px var(--space-s);
    font-size: 0.8rem;
  }

  .default {
    background-color: ${color.primary};
    color: ${color.bg};
  }

  .expired {
    border: 1px solid ${color.red};
    color: ${color.red};
  }

  .declines {
    border: 1px solid ${color.orange};
    color: ${color.orange};
  }

  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-s);
  }
`;

export default Payments;
