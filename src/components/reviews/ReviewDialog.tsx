import { useRef } from "react";
import styled from "@emotion/styled";
import { Form, Formik } from "formik";
import * as yup from "yup";
import { Button } from "@mui/material";
import AppDialog from "../AppDialog";
import FocusFirstError from "../form/FocusFirstError";
import TextFiled from "../form/TextField";
import FormikTourForm from "../tour/FormikTourForm";
import { REVIEW_TEXT_MAX } from "../../features/reviews";
import { color } from "../../styles/tokens";
import StarInput from "./StarInput";

interface Values {
  stars: number;
  text: string;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  itemName: string;
  initial?: Values; // editing: the review as it is
  onSubmit: (values: Values) => void;
}

interface Fields {
  stars: number | null;
  text: string;
}

const reviewSchema = yup.object({
  stars: yup
    .number()
    .nullable()
    .required("Pick a star rating")
    .integer("Pick a star rating")
    .min(1, "Pick a star rating")
    .max(5, "Pick a star rating"),
  text: yup.string().trim().max(REVIEW_TEXT_MAX, `Up to ${REVIEW_TEXT_MAX} characters`),
});

const FIELD_ORDER = ["stars", "text"];

// The form, mounted each time the dialog opens, so it starts from `initial`
const ReviewForm: React.FC<Omit<Props, "isOpen" | "itemName">> = ({ onClose, initial, onSubmit }) => {
  const formRef = useRef<HTMLFormElement>(null);
  const initialValues: Fields = initial ?? { stars: null, text: "" };

  return (
    <Formik
      initialValues={initialValues}
      validationSchema={reviewSchema}
      // the schema has checked the stars; the thunk trims the text
      onSubmit={(values) => onSubmit({ stars: values.stars as number, text: values.text })}
    >
      {({ values, errors, touched, setFieldValue, setFieldTouched }) => (
        <Holder noValidate ref={formRef} data-tour="review-form">
          <FormikTourForm id="review" />
          <FocusFirstError formRef={formRef} names={FIELD_ORDER} />
          <StarInput
            name="stars"
            value={values.stars}
            onChange={(stars) => {
              setFieldValue("stars", stars);
              setFieldTouched("stars", true, false);
            }}
            error={touched.stars ? errors.stars : undefined}
          />
          <TextFiled
            name="text"
            label="Your review (optional)"
            multiline
            minRows={3}
            inputProps={{ maxLength: REVIEW_TEXT_MAX }}
          />
          <p className="note">Your account name shows with your review.</p>
          <div className="buttons">
            <Button variant="outlined" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="contained" type="submit">
              {initial ? "Save review" : "Post review"}
            </Button>
          </div>
        </Holder>
      )}
    </Formik>
  );
};

// Write or edit the review of one item from a delivered shipment
const ReviewDialog: React.FC<Props> = ({ isOpen, onClose, itemName, initial, onSubmit }) => (
  <AppDialog isOpen={isOpen} onClose={onClose} title={`Review ${itemName}`} width={480}>
    <ReviewForm onClose={onClose} initial={initial} onSubmit={onSubmit} />
  </AppDialog>
);

// the dialog renders outside the page, so the form carries its own styles
const Holder = styled(Form)`
  display: flex;
  flex-direction: column;
  gap: var(--space-m);
  margin-top: var(--space-m);

  .note {
    margin: 0;
    font-size: 0.85rem;
    color: ${color.fgMuted};
  }

  .buttons {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: var(--space-s);
  }
`;

export default ReviewDialog;
