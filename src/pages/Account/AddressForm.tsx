import { useRef, useState } from "react";
import styled from "@emotion/styled";
import { Form, Formik } from "formik";
import { Button, Checkbox, FormControlLabel } from "@mui/material";
import FocusFirstError from "../../components/form/FocusFirstError";
import TextFiled from "../../components/form/TextField";
import type { AddressFields } from "../../features/accountsSlice";
import { media } from "../../styles/breakpoints";
import { addressSchema } from "../../utils/validation";

interface Props {
  initial?: AddressFields;
  submitLabel: string;
  showMakeDefault?: boolean; // adding: "Make this my default address"
  onSubmit: (values: AddressFields, makeDefault: boolean) => void;
  onCancel: () => void;
}

// the order the fields appear in, for focus after a failed submit
const FIELD_ORDER: (keyof AddressFields)[] = [
  "label", "name", "line1", "line2", "city", "zipCode", "phoneNum",
];

const EMPTY: AddressFields = {
  label: "",
  name: "",
  line1: "",
  line2: "",
  city: "",
  zipCode: "",
  phoneNum: "",
};

// Formik hands over what was typed; the saved address gets it trimmed.
// line2 is always a string here: "" clears it (see updateAddress).
const trimmed = (values: AddressFields): AddressFields => ({
  label: values.label.trim(),
  name: values.name.trim(),
  line1: values.line1.trim(),
  line2: (values.line2 ?? "").trim(),
  city: values.city.trim(),
  zipCode: values.zipCode.trim(),
  phoneNum: values.phoneNum.trim(),
});

// Add or edit one address: in the account area and at checkout
const AddressForm: React.FC<Props> = ({
  initial,
  submitLabel,
  showMakeDefault = false,
  onSubmit,
  onCancel,
}) => {
  const [makeDefault, setMakeDefault] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  // seed addresses have no line2: keep every input controlled
  const initialValues = { ...EMPTY, ...initial, line2: initial?.line2 ?? "" };

  return (
    <Formik
      initialValues={initialValues}
      validationSchema={addressSchema}
      onSubmit={(values) => onSubmit(trimmed(values), makeDefault)}
    >
      <Holder noValidate ref={formRef}>
        <FocusFirstError formRef={formRef} names={FIELD_ORDER} />
        <TextFiled name="label" label="Label (Home, Work)" />
        <TextFiled name="name" label="Full name" autoComplete="name" />
        <TextFiled name="line1" label="Address line 1" autoComplete="address-line1" />
        <TextFiled
          name="line2"
          label="Address line 2 (optional)"
          autoComplete="address-line2"
        />
        <div className="row">
          <TextFiled name="city" label="City" autoComplete="address-level2" />
          <TextFiled name="zipCode" label="ZIP code" autoComplete="postal-code" />
        </div>
        <TextFiled name="phoneNum" label="Phone" type="tel" autoComplete="tel" />
        {showMakeDefault && (
          <FormControlLabel
            control={
              <Checkbox
                checked={makeDefault}
                onChange={(event) => setMakeDefault(event.target.checked)}
              />
            }
            label="Make this my default address"
          />
        )}
        <div className="buttons">
          <Button variant="outlined" onClick={onCancel}>
            Cancel
          </Button>
          <Button variant="contained" type="submit">
            {submitLabel}
          </Button>
        </div>
      </Holder>
    </Formik>
  );
};

const Holder = styled(Form)`
  display: flex;
  flex-direction: column;
  gap: var(--space-m);
  margin-top: var(--space-m);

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

export default AddressForm;
