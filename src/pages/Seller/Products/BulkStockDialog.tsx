import styled from "@emotion/styled";
import { Button } from "@mui/material";
import { Form, Formik } from "formik";
import * as yup from "yup";
import AppDialog from "../../../components/AppDialog";
import TextField from "../../../components/form/TextField";
import { color } from "../../../styles/tokens";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  count: number; // products selected
  skippedCount: number; // of those, items with variants (their stock is per variant)
  onApply: (by: number) => void;
}

const schema = yup.object({
  by: yup
    .number()
    .transform((value, original) => (original === "" ? undefined : value))
    .typeError("Enter a whole number, like 5 or -2")
    .required("Enter how many to add or remove")
    .integer("Enter a whole number, like 5 or -2")
    .min(-9999, "At most 9,999 either way")
    .max(9999, "At most 9,999 either way")
    .notOneOf([0], "Enter a number other than 0"),
});

// The bulk bar's "Adjust stock": one number added to (or taken from) each
// selected product, kept between 0 and 9,999.
const BulkStockDialog: React.FC<Props> = ({ isOpen, onClose, count, skippedCount, onApply }) => (
  <AppDialog
    isOpen={isOpen}
    onClose={onClose}
    title="Adjust stock"
    subtitle={`${count} ${count === 1 ? "product" : "products"}`}
    width={420}
  >
    <Formik
      initialValues={{ by: "" }}
      validationSchema={schema}
      onSubmit={(values) => onApply(Number(values.by))}
    >
      <Holder>
        <Form noValidate>
          <TextField
            name="by"
            label="Change stock by"
            autoFocus
            helperText="Use a minus sign to remove stock. Stock never goes below 0."
            inputProps={{ inputMode: "numeric", autoComplete: "off" }}
          />
          {skippedCount > 0 && (
            <p className="note">
              {skippedCount === 1 ? "1 product has" : `${skippedCount} products have`} options with
              their own stock, so {skippedCount === 1 ? "it stays" : "they stay"} as is.
            </p>
          )}
          <div className="buttons">
            <Button variant="outlined" onClick={onClose}>Cancel</Button>
            <Button variant="contained" type="submit">Apply</Button>
          </div>
        </Form>
      </Holder>
    </Formik>
  </AppDialog>
);

const Holder = styled.div`
  form {
    display: flex;
    flex-direction: column;
    gap: var(--space-m);
    margin-top: var(--space-m);
  }
  .note {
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

export default BulkStockDialog;
