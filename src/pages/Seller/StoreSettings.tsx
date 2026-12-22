import { useId, useMemo, useRef } from "react";
import styled from "@emotion/styled";
import { Button, FormControlLabel, FormHelperText, Switch } from "@mui/material";
import { Form, Formik, useField } from "formik";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import FocusFirstError from "../../components/form/FocusFirstError";
import ImageField from "../../components/form/ImageField";
import TextField from "../../components/form/TextField";
import { selectStores } from "../../features/selectors";
import { updateStore } from "../../features/storesSlice";
import { Store } from "../../features/types";
import useDocumentTitle from "../../hooks/useDocumentTitle";
import useNotification from "../../hooks/useNotification";
import { useSellerStore } from "../../hooks/useSellerStore";
import { media } from "../../styles/breakpoints";
import font from "../../styles/font";
import { color } from "../../styles/tokens";
import storeSettingsSchema, { LOGO_COLORS } from "./storeSettingsSchema";

interface Fields {
  name: string;
  tagline: string;
  description: string;
  logoLetter: string;
  logoColor: string;
  banner: string; // a data URL from the picker; "" for none
  lowStockAt: string;
  deliveryFee: string;
  freeDeliveryOver: string; // "" for no threshold
  autoShip: boolean;
}
const FIELD_NAMES = ["name", "tagline", "description", "logoLetter", "logoColor", "lowStockAt", "deliveryFee", "freeDeliveryOver"];

// a name for each colour token, for its radio button
const COLOR_NAMES: Record<string, string> = {
  [color.yellow]: "Yellow",
  [color.green]: "Green",
  [color.buy]: "Blue",
  [color.orange]: "Orange",
  [color.red]: "Red",
  [color.sell]: "Purple",
};

const toFields = (store: Store): Fields => ({
  name: store.name,
  tagline: store.tagline,
  description: store.description,
  logoLetter: store.logoLetter,
  logoColor: store.logoColor,
  banner: store.banner ?? "",
  lowStockAt: String(store.lowStockAt),
  deliveryFee: String(store.deliveryFee),
  freeDeliveryOver: store.freeDeliveryOver === null ? "" : String(store.freeDeliveryOver),
  autoShip: store.autoShip,
});

// The logo: one square per colour, the letter on top as a preview
const LogoColorField: React.FC<{ colors: string[] }> = ({ colors }) => {
  const [field, meta] = useField<string>("logoColor");
  const [{ value: letter }] = useField<string>("logoLetter");
  const shown = letter.trim().charAt(0).toUpperCase() || "?";
  return (
    <fieldset className="colors">
      <legend>Logo colour</legend>
      <div className="swatches">
        {colors.map((value) => (
          <label key={value} className="swatch" style={{ backgroundColor: value }}>
            <input
              type="radio"
              name={field.name}
              value={value}
              checked={field.value === value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              aria-label={COLOR_NAMES[value] ?? value}
            />
            <span aria-hidden="true">{shown}</span>
          </label>
        ))}
      </div>
      {meta.touched && meta.error && <FormHelperText error>{meta.error}</FormHelperText>}
    </fieldset>
  );
};

const AutoShipField: React.FC = () => {
  const [field] = useField<boolean>({ name: "autoShip", type: "checkbox" });
  const helpId = useId();
  return (
    <div className="auto-ship">
      <FormControlLabel
        control={<Switch {...field} checked={field.checked ?? false} inputProps={{ "aria-describedby": helpId }} />}
        label="Auto-ship (demo)"
      />
      <FormHelperText id={helpId}>
        Moves new orders to Packed, then Shipped, every 20 seconds while you're signed out of this store. Seeded orders never move.
      </FormHelperText>
    </div>
  );
};

// The seller's store: how it looks in the shop, the low-stock threshold and
// Auto-ship. The address (slug) never changes, so old links keep working.
const StoreSettings = () => {
  useDocumentTitle("Store settings");
  const dispatch = useAppDispatch();
  const { showNotification } = useNotification();
  const store = useSellerStore();
  const stores = useAppSelector(selectStores);
  const formRef = useRef<HTMLFormElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const otherStores = useMemo(() => stores.filter(({ id }) => id !== store.id), [stores, store.id]);
  // a store made at sign-up may have a colour the list doesn't: keep it
  const colors = useMemo(
    () => (LOGO_COLORS.includes(store.logoColor) ? LOGO_COLORS : [...LOGO_COLORS, store.logoColor]),
    [store.logoColor],
  );
  const schema = useMemo(() => storeSettingsSchema(otherStores, colors), [otherStores, colors]);

  const submit = (values: Fields) => {
    const changes: Partial<Omit<Store, "id" | "ownerId" | "slug">> = {
      name: values.name.trim(),
      tagline: values.tagline.trim(),
      description: values.description.trim(),
      logoLetter: values.logoLetter.trim().toUpperCase(),
      logoColor: values.logoColor,
      banner: values.banner || undefined,
      lowStockAt: Number(values.lowStockAt),
      deliveryFee: Number(values.deliveryFee),
      freeDeliveryOver: values.freeDeliveryOver.trim() === "" ? null : Number(values.freeDeliveryOver),
      autoShip: values.autoShip,
    };
    dispatch(updateStore({ id: store.id, changes }));
    showNotification({ message: "Store settings saved" });
    // the clean form turns Save off: focus moves to the heading, not the page
    if (headingRef.current) {
      headingRef.current.tabIndex = -1;
      headingRef.current.focus({ preventScroll: true });
    }
  };

  return (
    <Holder>
      <h2 ref={headingRef}>Store settings</h2>
      <Formik
        initialValues={toFields(store)}
        // once saved, the saved store is the form's starting point again
        enableReinitialize
        validationSchema={schema}
        onSubmit={submit}
      >
        {({ dirty }) => (
          <Form noValidate ref={formRef}>
            <FocusFirstError formRef={formRef} names={FIELD_NAMES} />
            <section>
              <h3>In the shop</h3>
              <TextField name="name" label="Store name" />
              <TextField name="tagline" label="Tagline" />
              <TextField name="description" label="Description" multiline minRows={3} />
              <div className="logo">
                <TextField
                  name="logoLetter"
                  label="Logo letter"
                  inputProps={{ autoComplete: "off", spellCheck: false }}
                />
                <LogoColorField colors={colors} />
              </div>
              <ImageField name="banner" label="Banner picture (optional)" />
            </section>
            <section data-tour="store-running">
              <h3>Running the store</h3>
              <TextField
                name="lowStockAt"
                label="Low stock at"
                helperText="Products with this many or fewer left show as low stock."
                inputProps={{ inputMode: "numeric", autoComplete: "off" }}
              />
              <TextField
                name="deliveryFee"
                label="Delivery fee"
                helperText="Charged on each order from this store. 0 for free delivery."
                inputProps={{ inputMode: "decimal", autoComplete: "off" }}
              />
              <TextField
                name="freeDeliveryOver"
                label="Free delivery over (optional)"
                helperText="Leave empty to always charge the fee."
                inputProps={{ inputMode: "decimal", autoComplete: "off" }}
              />
              <AutoShipField />
            </section>
            <div className="buttons">
              <Button variant="contained" size="large" type="submit" disabled={!dirty}>
                Save
              </Button>
            </div>
          </Form>
        )}
      </Formik>
    </Holder>
  );
};

const Holder = styled.section`
  max-width: 640px;
  min-width: 0;

  h2 {
    margin-top: 0;
  }

  form {
    display: flex;
    flex-direction: column;
    gap: var(--space-l);
  }
  form > section {
    display: flex;
    flex-direction: column;
    gap: var(--space-m);

    h3 {
      margin: 0;
    }
  }

  .logo {
    display: grid;
    grid-template-columns: 9rem minmax(0, 1fr);
    gap: var(--space-m);
    align-items: start;
  }
  ${media.phone} {
    .logo {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  .colors {
    margin: 0;
    padding: 0;
    border: 0;
    min-width: 0;

    legend {
      ${font.Bold}
      padding: 0;
      margin-bottom: var(--space-xs);
      font-size: 0.9rem;
      color: ${color.fgMuted};
    }
  }
  .swatches {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-s);
  }
  .swatch {
    ${font.Bold}
    position: relative;
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    color: ${color.bg};
    font-size: 1.2rem;
    cursor: pointer;
    border: 3px solid transparent;
    box-sizing: border-box;

    input {
      position: absolute;
      inset: 0;
      margin: 0;
      opacity: 0;
      cursor: pointer;
    }
    &:has(input:checked) {
      border-color: ${color.fg};
      box-shadow: inset 0 0 0 2px ${color.bg};
    }
    &:has(input:focus-visible) {
      outline: 2px solid ${color.primary};
      outline-offset: 2px;
    }
  }

  .auto-ship .MuiFormHelperText-root {
    margin: 0;
  }

  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-s);
  }
`;

export default StoreSettings;
