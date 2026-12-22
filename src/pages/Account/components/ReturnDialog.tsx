import { useId, useRef } from "react";
import styled from "@emotion/styled";
import { Form, Formik } from "formik";
import * as yup from "yup";
import {
  Button,
  FormControl,
  FormControlLabel,
  FormHelperText,
  FormLabel,
  Radio,
  RadioGroup,
} from "@mui/material";
import AppDialog from "../../../components/AppDialog";
import FocusFirstError from "../../../components/form/FocusFirstError";
import TextFiled from "../../../components/form/TextField";
import FormikTourForm from "../../../components/tour/FormikTourForm";
import { RETURN_REASONS } from "../../../features/returns";
import { ReturnReasonId } from "../../../features/types";

const NOTE_MAX = 200;

interface Props {
  isOpen: boolean;
  onClose: () => void;
  storeName: string;
  onSend: (request: { reason: ReturnReasonId; note: string }) => void;
}

interface Fields {
  reason: ReturnReasonId | "";
  note: string;
}

const returnSchema = yup.object({
  reason: yup
    .string()
    .required("Pick a reason")
    .oneOf(RETURN_REASONS.map(({ id }) => id), "Pick a reason"),
  note: yup.string().max(NOTE_MAX, `Up to ${NOTE_MAX} characters`),
});

const FIELD_ORDER = ["reason", "note"];
const INITIAL: Fields = { reason: "", note: "" };

// The form, mounted each time the dialog opens, so it starts empty
const ReturnForm: React.FC<Pick<Props, "onClose" | "onSend">> = ({ onClose, onSend }) => {
  const formRef = useRef<HTMLFormElement>(null);
  const reasonLabelId = useId();
  const errorId = useId();

  return (
    <Formik
      initialValues={INITIAL}
      validationSchema={returnSchema}
      // the schema has checked the reason; the thunk trims the note
      onSubmit={(values) => onSend({ reason: values.reason as ReturnReasonId, note: values.note })}
    >
      {({ values, errors, touched, setFieldValue }) => {
        const reasonError = touched.reason ? errors.reason : undefined;
        return (
          <Holder noValidate ref={formRef} data-tour="return-form">
            <FormikTourForm id="return" />
            <FocusFirstError formRef={formRef} names={FIELD_ORDER} />
            <FormControl error={Boolean(reasonError)}>
              <FormLabel id={reasonLabelId}>Why are you returning it?</FormLabel>
              <RadioGroup
                aria-labelledby={reasonLabelId}
                aria-describedby={reasonError ? errorId : undefined}
                name="reason"
                value={values.reason}
                onChange={(event) => setFieldValue("reason", event.target.value)}
              >
                {RETURN_REASONS.map(({ id, label }) => (
                  <FormControlLabel key={id} value={id} control={<Radio />} label={label} />
                ))}
              </RadioGroup>
              {reasonError && <FormHelperText id={errorId}>{reasonError}</FormHelperText>}
            </FormControl>
            <TextFiled
              name="note"
              label="Anything to add? (optional)"
              multiline
              minRows={2}
              inputProps={{ maxLength: NOTE_MAX }}
            />
            <div className="buttons">
              <Button variant="outlined" onClick={onClose}>
                Cancel
              </Button>
              <Button variant="contained" type="submit">
                Send request
              </Button>
            </div>
          </Holder>
        );
      }}
    </Formik>
  );
};

// The buyer's one return request for a delivered shipment: every line goes back
const ReturnDialog: React.FC<Props> = ({ isOpen, onClose, storeName, onSend }) => (
  <AppDialog
    isOpen={isOpen}
    onClose={onClose}
    title="Request a return"
    subtitle={`Everything from ${storeName}`}
    width={440}
  >
    <ReturnForm onClose={onClose} onSend={onSend} />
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

export default ReturnDialog;
