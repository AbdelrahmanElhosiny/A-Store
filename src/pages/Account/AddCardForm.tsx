import { useId, useRef } from "react";
import styled from "@emotion/styled";
import { Form, Formik, FormikErrors } from "formik";
import { Button, Checkbox, FormControlLabel, InputAdornment } from "@mui/material";
import FocusFirstError from "../../components/form/FocusFirstError";
import TextFiled from "../../components/form/TextField";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { addPaymentMethod } from "../../features/accountsSlice";
import {
  CARD_BRAND_LABEL,
  CARD_LENGTHS,
  CVV_LENGTH,
  CardFormValues,
  NICKNAME_MAX,
  TEST_CARDS,
  detectBrand,
  formatCardNumber,
  hasCardNumber,
  isExpired,
  luhnValid,
  parseExpiry,
  toSavedCard,
} from "../../features/cardUtils";
import { selectActiveBuyer } from "../../features/selectors";
import { media } from "../../styles/breakpoints";
import { color } from "../../styles/tokens";

interface Props {
  onDone: (methodId: string) => void;
  onCancel: () => void;
}

const EMPTY: CardFormValues = {
  number: "",
  holder: "",
  expiry: "",
  cvv: "",
  nickname: "",
  makeDefault: false,
};

// the order the fields appear in, for focus after a failed submit
const FIELD_ORDER: (keyof CardFormValues)[] = ["number", "holder", "expiry", "cvv", "nickname"];
const HOLDER_MAX = 40;
const NOT_THE_NUMBER = "Don't put the card number here";
const MAX_YEARS_AHEAD = 20;
const [VISA, MASTERCARD, DECLINING] = TEST_CARDS;

// "1239" shows as "12/39": the slash goes in by itself
const formatExpiryInput = (text: string) => {
  const digits = text.replace(/\D/g, "").slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
};

const validate = (values: CardFormValues): FormikErrors<CardFormValues> => {
  const errors: FormikErrors<CardFormValues> = {};
  const digits = values.number.replace(/\D/g, "");
  const brand = detectBrand(digits);
  if (!digits) errors.number = "Enter the card number";
  else if (!brand) errors.number = "Use a Visa, Mastercard or American Express card";
  else if (!CARD_LENGTHS[brand].includes(digits.length))
    errors.number = "Check the number of digits";
  else if (!luhnValid(digits)) errors.number = "Check the card number";

  const holder = values.holder.trim();
  if (holder.length < 2 || holder.length > HOLDER_MAX)
    errors.holder = "Enter the name on the card";
  else if (hasCardNumber(holder)) errors.holder = NOT_THE_NUMBER;

  const expiry = parseExpiry(values.expiry);
  const now = Date.now();
  if (!values.expiry.trim()) errors.expiry = "Enter the expiry date";
  else if (!expiry) errors.expiry = "Use MM/YY";
  else if (isExpired(expiry.month, expiry.year, now)) errors.expiry = "That card has expired";
  else if (expiry.year > new Date(now).getFullYear() + MAX_YEARS_AHEAD)
    errors.expiry = "Check the year";

  const isAmex = brand === "amex";
  if (!values.cvv) errors.cvv = "Enter the security code";
  else if (!new RegExp(`^\\d{${CVV_LENGTH[brand ?? "visa"]}}$`).test(values.cvv))
    errors.cvv = isAmex ? "Use the 4 digits on the front" : "Use the 3 digits on the back";

  if (values.nickname.trim().length > NICKNAME_MAX)
    errors.nickname = `Use at most ${NICKNAME_MAX} characters`;
  else if (hasCardNumber(values.nickname)) errors.nickname = NOT_THE_NUMBER;
  return errors;
};

// Add a card: in the account area and at checkout. The full number and the
// CVV live only in this form's state: Save stores the card through
// toSavedCard (brand, last 4, expiry, holder, nickname, and the decline flag
// for Stripe's decline test number) and clears the form.
const AddCardForm: React.FC<Props> = ({ onDone, onCancel }) => {
  const dispatch = useAppDispatch();
  const buyer = useAppSelector(selectActiveBuyer);
  const formRef = useRef<HTMLFormElement>(null);
  const numberId = useId();
  const helpId = useId();
  if (!buyer) return null;
  const buyerId = buyer.id;

  return (
    <Formik
      initialValues={EMPTY}
      validate={validate}
      onSubmit={(values, { resetForm }) => {
        const action = dispatch(
          addPaymentMethod(buyerId, toSavedCard(values), values.makeDefault),
        );
        resetForm();
        onDone(action.payload.method.id);
      }}
    >
      {({ values, errors, touched, setFieldValue, handleChange }) => {
        const brand = detectBrand(values.number);
        // the field's error (MUI's helper text) first, then the demo help
        const numberHelp =
          touched.number && errors.number ? `${numberId}-helper-text ${helpId}` : helpId;
        return (
          <Holder noValidate ref={formRef}>
            <FocusFirstError formRef={formRef} names={FIELD_ORDER} />
            <TextFiled
              id={numberId}
              name="number"
              label="Card number"
              inputProps={{ inputMode: "numeric", "aria-describedby": numberHelp }}
              // so browsers don't offer the visitor's real saved cards
              autoComplete="off"
              onChange={(event) =>
                setFieldValue("number", formatCardNumber(event.target.value))
              }
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <span className="brand" aria-live="polite">
                      {brand ? CARD_BRAND_LABEL[brand] : ""}
                    </span>
                  </InputAdornment>
                ),
              }}
            />
            <div className="help">
              <p id={helpId}>
                Demo store: use a test card such as {VISA.number} (Visa) or{" "}
                {MASTERCARD.number} (Mastercard). Never a real card.{" "}
                <span>{DECLINING.number} saves, but is always declined at checkout.</span>
              </p>
              {/* by hand: two test cards are Visas */}
              <div className="fill">
                <Button size="small" onClick={() => setFieldValue("number", VISA.number)}>
                  Use test Visa
                </Button>
                <Button size="small" onClick={() => setFieldValue("number", MASTERCARD.number)}>
                  Use test Mastercard
                </Button>
                <Button size="small" onClick={() => setFieldValue("number", DECLINING.number)}>
                  Use declining test card
                </Button>
              </div>
            </div>
            <TextFiled
              name="holder"
              label="Name on card"
              autoComplete="off"
              inputProps={{ maxLength: HOLDER_MAX }}
            />
            <div className="row">
              <TextFiled
                name="expiry"
                label="Expiry (MM/YY)"
                inputProps={{ inputMode: "numeric" }}
                autoComplete="off"
                onChange={(event) =>
                  setFieldValue("expiry", formatExpiryInput(event.target.value))
                }
              />
              <TextFiled
                name="cvv"
                label="Security code"
                autoComplete="off"
                inputProps={{ inputMode: "numeric", maxLength: 4 }}
                onChange={(event) =>
                  setFieldValue("cvv", event.target.value.replace(/\D/g, "").slice(0, 4))
                }
              />
            </div>
            <TextFiled
              name="nickname"
              label="Nickname (optional)"
              autoComplete="off"
              inputProps={{ maxLength: NICKNAME_MAX }}
            />
            <FormControlLabel
              control={
                <Checkbox
                  name="makeDefault"
                  checked={values.makeDefault}
                  onChange={handleChange}
                />
              }
              label="Make this my default payment method"
            />
            <div className="buttons">
              <Button variant="outlined" onClick={onCancel}>
                Cancel
              </Button>
              <Button variant="contained" type="submit">
                Save card
              </Button>
            </div>
          </Holder>
        );
      }}
    </Formik>
  );
};

const Holder = styled(Form)`
  display: flex;
  flex-direction: column;
  gap: var(--space-m);
  margin-top: var(--space-m);

  .brand {
    color: ${color.fg};
    font-size: 0.9rem;
    white-space: nowrap;
  }

  .help {
    margin-top: calc(-1 * var(--space-s));
    color: ${color.fgMuted};
    font-size: 0.9rem;

    p {
      margin: 0;
    }
  }

  .fill {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-xs);
  }

  .row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-m);
  }

  .buttons {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: var(--space-s);
  }

  ${media.phone} {
    .row {
      grid-template-columns: 1fr;
    }
  }
`;

export default AddCardForm;
