import { useRef } from "react";
import styled from "@emotion/styled";
import { Form, Formik } from "formik";
import * as yup from "yup";
import { Button } from "@mui/material";
import AppDialog from "../../../components/AppDialog";
import FocusFirstError from "../../../components/form/FocusFirstError";
import TextFiled from "../../../components/form/TextField";
import { DECLINE_NOTE_MAX, DECLINE_NOTE_MIN } from "../../../features/fulfilmentActions";
import { color } from "../../../styles/tokens";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  orderNumber: string;
  onDecline: (note: string) => void;
}

const declineSchema = yup.object({
  note: yup
    .string()
    .trim()
    .required("Enter a short reason")
    .min(DECLINE_NOTE_MIN, `At least ${DECLINE_NOTE_MIN} characters`)
    .max(DECLINE_NOTE_MAX, `Up to ${DECLINE_NOTE_MAX} characters`),
});

const FIELD_ORDER = ["note"];

// The form, mounted each time the dialog opens, so it starts empty
const DeclineForm: React.FC<Pick<Props, "onClose" | "onDecline">> = ({ onClose, onDecline }) => {
  const formRef = useRef<HTMLFormElement>(null);
  return (
    <Formik
      initialValues={{ note: "" }}
      validationSchema={declineSchema}
      // Formik hands over what was typed; the thunk trims it
      onSubmit={(values) => onDecline(values.note)}
    >
      <Holder noValidate ref={formRef}>
        <FocusFirstError formRef={formRef} names={FIELD_ORDER} />
        <p className="text">The buyer sees your reason on their order, and can't ask again.</p>
        <TextFiled
          name="note"
          label="Tell the buyer why"
          multiline
          minRows={2}
          inputProps={{ maxLength: DECLINE_NOTE_MAX }}
        />
        <div className="buttons">
          <Button variant="outlined" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="contained" color="error" type="submit">
            Decline return
          </Button>
        </div>
      </Holder>
    </Formik>
  );
};

// Decline a return request, with a note for the buyer
const DeclineReturnDialog: React.FC<Props> = ({ isOpen, onClose, orderNumber, onDecline }) => (
  <AppDialog
    isOpen={isOpen}
    onClose={onClose}
    title="Decline this return?"
    subtitle={`Order ${orderNumber}`}
    width={440}
  >
    <DeclineForm onClose={onClose} onDecline={onDecline} />
  </AppDialog>
);

// the dialog renders outside the page, so the form carries its own styles
const Holder = styled(Form)`
  display: flex;
  flex-direction: column;
  gap: var(--space-m);
  margin-top: var(--space-m);

  .text {
    margin: 0;
    color: ${color.fgMuted};
  }

  .buttons {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: var(--space-s);
  }
`;

export default DeclineReturnDialog;
