import { useId, useRef, useState } from "react";
import styled from "@emotion/styled";
import { Form, Formik } from "formik";
import * as yup from "yup";
import { Button, FormControl, FormControlLabel, FormLabel, Radio, RadioGroup } from "@mui/material";
import AppDialog from "../../../components/AppDialog";
import FocusFirstError from "../../../components/form/FocusFirstError";
import TextFiled from "../../../components/form/TextField";
import FormikTourForm from "../../../components/tour/FormikTourForm";
import {
  CARRIERS,
  CarrierName,
  carrierPrefix,
  generateTrackingNo,
} from "../../../features/fulfilment";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  orderNumber: string;
  onShip: (carrier: CarrierName, trackingNo: string) => void;
}

interface Fields {
  carrier: CarrierName;
  trackingNo: string;
}

// what gets saved: no spaces, capitals
const cleanTrackingNo = (value: string) => value.trim().toUpperCase();

const shipSchema = yup.object({
  carrier: yup.mixed<CarrierName>().oneOf(CARRIERS.map(({ name }) => name)).required(),
  trackingNo: yup
    .string()
    .transform((value: unknown) => (typeof value === "string" ? cleanTrackingNo(value) : value))
    .required("Enter a tracking number")
    .matches(/^[A-Z0-9]{6,20}$/, "Use 6 to 20 letters and digits"),
});

const FIELD_ORDER = ["trackingNo"];

// The form, mounted each time the dialog opens, so every parcel gets a
// fresh tracking number.
const ShipForm: React.FC<Omit<Props, "isOpen" | "orderNumber">> = ({ onClose, onShip }) => {
  const formRef = useRef<HTMLFormElement>(null);
  const carrierLabelId = useId();
  const [initialValues] = useState<Fields>(() => ({
    carrier: "Nile Express",
    trackingNo: generateTrackingNo("Nile Express"),
  }));

  return (
    <Formik
      initialValues={initialValues}
      validationSchema={shipSchema}
      // Formik hands over what was typed; the transform only ran to validate
      onSubmit={(values) => onShip(values.carrier, cleanTrackingNo(values.trackingNo))}
    >
      {({ values, setFieldValue }) => (
        <Holder noValidate ref={formRef} data-tour="ship-form">
          <FormikTourForm id="ship" />
          <FocusFirstError formRef={formRef} names={FIELD_ORDER} />
          <FormControl>
            <FormLabel id={carrierLabelId}>Carrier</FormLabel>
            <RadioGroup
              row
              aria-labelledby={carrierLabelId}
              name="carrier"
              value={values.carrier}
              onChange={(event) => {
                const next = event.target.value as CarrierName;
                // a generated number follows the carrier; a typed one stays
                const before = carrierPrefix(values.carrier);
                if (values.trackingNo.startsWith(before))
                  setFieldValue("trackingNo", carrierPrefix(next) + values.trackingNo.slice(before.length));
                setFieldValue("carrier", next);
              }}
            >
              {CARRIERS.map(({ name }) => (
                <FormControlLabel key={name} value={name} control={<Radio />} label={name} />
              ))}
            </RadioGroup>
          </FormControl>
          <TextFiled
            name="trackingNo"
            label="Tracking number"
            autoComplete="off"
            inputProps={{ spellCheck: false }}
          />
          <div className="buttons">
            <Button variant="outlined" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="contained" type="submit">
              Mark shipped
            </Button>
          </div>
        </Holder>
      )}
    </Formik>
  );
};

// Mark shipped: pick the carrier and check the tracking number
const ShipDialog: React.FC<Props> = ({ isOpen, onClose, orderNumber, onShip }) => (
  <AppDialog
    isOpen={isOpen}
    onClose={onClose}
    title="Mark as shipped"
    subtitle={`Order ${orderNumber}`}
    width={440}
  >
    <ShipForm onClose={onClose} onShip={onShip} />
  </AppDialog>
);

// the dialog renders outside the page, so the form carries its own styles
const Holder = styled(Form)`
  display: flex;
  flex-direction: column;
  gap: var(--space-m);
  margin-top: var(--space-m);

  .MuiFormLabel-root {
    color: inherit;
  }

  .buttons {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: var(--space-s);
  }
`;

export default ShipDialog;
