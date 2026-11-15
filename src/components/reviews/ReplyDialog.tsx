import { useRef } from "react";
import styled from "@emotion/styled";
import { Form, Formik } from "formik";
import * as yup from "yup";
import { Button } from "@mui/material";
import AppDialog from "../AppDialog";
import FocusFirstError from "../form/FocusFirstError";
import TextFiled from "../form/TextField";
import { REPLY_TEXT_MAX, REPLY_TEXT_MIN } from "../../features/reviews";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  authorName: string;
  onSubmit: (text: string) => void;
}

const replySchema = yup.object({
  text: yup
    .string()
    .trim()
    .required("Write a reply")
    .min(REPLY_TEXT_MIN, `At least ${REPLY_TEXT_MIN} characters`)
    .max(REPLY_TEXT_MAX, `Up to ${REPLY_TEXT_MAX} characters`),
});

const FIELD_ORDER = ["text"];

// The form, mounted each time the dialog opens, so it starts empty
const ReplyForm: React.FC<Pick<Props, "onClose" | "onSubmit">> = ({ onClose, onSubmit }) => {
  const formRef = useRef<HTMLFormElement>(null);
  return (
    <Formik
      initialValues={{ text: "" }}
      validationSchema={replySchema}
      // Formik hands over what was typed; the thunk trims it
      onSubmit={(values) => onSubmit(values.text)}
    >
      <Holder noValidate ref={formRef}>
        <FocusFirstError formRef={formRef} names={FIELD_ORDER} />
        <TextFiled
          name="text"
          label="Your reply"
          multiline
          minRows={3}
          helperText="Your reply is public and locks the review."
          inputProps={{ maxLength: REPLY_TEXT_MAX }}
        />
        <div className="buttons">
          <Button variant="outlined" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="contained" type="submit">
            Post reply
          </Button>
        </div>
      </Holder>
    </Formik>
  );
};

// The store's one public reply to a review. It can't be changed after.
const ReplyDialog: React.FC<Props> = ({ isOpen, onClose, authorName, onSubmit }) => (
  <AppDialog isOpen={isOpen} onClose={onClose} title={`Reply to ${authorName}`} width={480}>
    <ReplyForm onClose={onClose} onSubmit={onSubmit} />
  </AppDialog>
);

// the dialog renders outside the page, so the form carries its own styles
const Holder = styled(Form)`
  display: flex;
  flex-direction: column;
  gap: var(--space-m);
  margin-top: var(--space-m);

  .buttons {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: var(--space-s);
  }
`;

export default ReplyDialog;
