import { Suspense, lazy, useEffect, useRef, useState } from "react";
import styled from "@emotion/styled";
import { Button } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import LocationOnOutlinedIcon from "@mui/icons-material/LocationOnOutlined";
import AppDialog from "../../components/AppDialog";
import DialogLoading from "../../components/DialogLoading";
import ConfirmDialog from "../../components/ConfirmDialog";
import EmptyState from "../../components/EmptyState";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import {
  AddressFields,
  addAddress,
  removeAddress,
  setDefaultAddress,
  updateAddress,
} from "../../features/accountsSlice";
import { selectActiveBuyer } from "../../features/selectors";
import { Address } from "../../features/types";
import useDocumentTitle from "../../hooks/useDocumentTitle";
import useNotification from "../../hooks/useNotification";
import { color } from "../../styles/tokens";
import font from "../../styles/font";
import whenIdle from "../../utils/whenIdle";
import { retryImport } from "../../utils/retryImport";

// The form (Formik, yup, text fields) is most of this page's code and only
// shows in a dialog, so it loads once the page is idle, not with the page.
const loadForm = () => import("./AddressForm");
const AddressForm = lazy(() => retryImport(loadForm));

// which dialog is up; it keeps its address while it animates closed
type DialogState =
  | { kind: "add" }
  | { kind: "edit"; address: Address }
  | { kind: "remove"; address: Address };

// "Your addresses", not "Address book": Baymard found shoppers don't
// recognise the term. Edit sits on every card, as easy to reach as Add, so
// old addresses get fixed instead of piling up.
const Addresses = () => {
  useDocumentTitle("Your addresses");
  const dispatch = useAppDispatch();
  const buyer = useAppSelector(selectActiveBuyer);
  const { showNotification } = useNotification();
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    whenIdle().then(loadForm).catch(() => undefined);
  }, []);

  if (!buyer) return null;
  const buyerId = buyer.id;

  const open = (next: DialogState) => {
    setDialog(next);
    setIsOpen(true);
  };
  const close = () => setIsOpen(false);

  const handleAdd = (fields: AddressFields, makeDefault: boolean) => {
    dispatch(addAddress(buyerId, fields, makeDefault));
    close();
    showNotification({ message: "Address saved" });
  };
  const handleEdit = (id: string) => (fields: AddressFields) => {
    dispatch(updateAddress({ buyerId, id, changes: fields }));
    close();
    showNotification({ message: "Address saved" });
  };
  const handleMakeDefault = (id: string) => {
    dispatch(setDefaultAddress({ buyerId, id }));
    showNotification({ message: "Default address updated" });
  };
  const handleRemove = (id: string) => () => {
    dispatch(removeAddress({ buyerId, id }));
    showNotification({ message: "Address removed" });
    // the card and its Remove button are gone: focus the page heading
    requestAnimationFrame(() => {
      if (!headingRef.current) return;
      headingRef.current.tabIndex = -1;
      headingRef.current.focus({ preventScroll: true });
    });
  };

  return (
    <Holder>
      <h2 ref={headingRef}>Your addresses</h2>
      <Button
        className="add"
        variant="outlined"
        startIcon={<AddIcon />}
        onClick={() => open({ kind: "add" })}
      >
        Add an address
      </Button>

      {buyer.addresses.length === 0 ? (
        <EmptyState
          icon={<LocationOnOutlinedIcon />}
          title="No saved addresses"
          text="Add one and checkout fills it in for you."
        />
      ) : (
        <ul className="cards" aria-label="Saved addresses">
          {buyer.addresses.map((address) => (
            <li key={address.id} className="card">
              <div className="top">
                <h3>{address.label}</h3>
                {address.isDefault && <span className="default">Default</span>}
              </div>
              <address>
                <span>{address.name}</span>
                <span>{address.line1}</span>
                {address.line2 && <span>{address.line2}</span>}
                <span>{`${address.city} ${address.zipCode}`.trim()}</span>
                <span>{address.phoneNum}</span>
              </address>
              <div className="buttons">
                <Button
                  variant="outlined"
                  size="small"
                  onClick={() => open({ kind: "edit", address })}
                >
                  Edit
                </Button>
                <Button
                  size="small"
                  color="error"
                  onClick={() => open({ kind: "remove", address })}
                >
                  Remove
                </Button>
                {!address.isDefault && (
                  <Button
                    size="small"
                    onClick={() => handleMakeDefault(address.id)}
                  >
                    Make default
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <AppDialog
        isOpen={isOpen && dialog?.kind !== "remove"}
        onClose={close}
        title={dialog?.kind === "edit" ? "Edit address" : "Add an address"}
        subtitle={dialog?.kind === "edit" ? dialog.address.label : null}
        width={560}
      >
        <Suspense fallback={<DialogLoading />}>
          {dialog?.kind === "edit" ? (
            <AddressForm
              key={dialog.address.id}
              initial={dialog.address}
              submitLabel="Save address"
              onSubmit={handleEdit(dialog.address.id)}
              onCancel={close}
            />
          ) : (
            <AddressForm
              submitLabel="Add address"
              showMakeDefault={buyer.addresses.length > 0}
              onSubmit={handleAdd}
              onCancel={close}
            />
          )}
        </Suspense>
      </AppDialog>

      {dialog?.kind === "remove" && (
        <ConfirmDialog
          isOpen={isOpen}
          onClose={close}
          title="Remove this address?"
          text={`${dialog.address.label}: ${dialog.address.line1}. Past orders keep their own copy.`}
          confirmLabel="Remove"
          cancelLabel="Keep it"
          tone="error"
          onConfirm={handleRemove(dialog.address.id)}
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

  .cards {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr));
    gap: var(--space-m);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .card {
    display: flex;
    flex-direction: column;
    gap: var(--space-s);
    min-width: 0;
    padding: var(--space-m);
    background-color: ${color.bg1};
    border: 1px solid ${color.bg2};

    &:has(.default) {
      border-color: ${color.primary};
    }
  }

  .top {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-s);

    h3 {
      margin: 0;
      font-size: 1.1rem;
      overflow-wrap: anywhere;
    }
  }

  .default {
    ${font.Bold}
    padding: 2px var(--space-s);
    font-size: 0.8rem;
    background-color: ${color.primary};
    color: ${color.bg};
  }

  address {
    display: flex;
    flex-direction: column;
    font-style: normal;
    color: ${color.fgMuted};
    overflow-wrap: anywhere;
  }

  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-s);
    margin-top: auto;
    padding-top: var(--space-s);
  }
`;

export default Addresses;
