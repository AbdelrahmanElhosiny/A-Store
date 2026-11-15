import styled from "@emotion/styled";
import { Formik, useFormikContext } from "formik";
import { useId } from "react";
import { useAppDispatch } from "../../../app/hooks";
import PriceField from "../../../components/form/PriceField";
import StockField from "../../../components/form/StockField";
import { updateItem } from "../../../features/itemSlice";
import { validateQuickEdit } from "./quickEdit";
import { Item } from "../../../features/types";
import useNotification from "../../../hooks/useNotification";
import { color } from "../../../styles/tokens";
import formatPrice from "../../../utils/formatPrice";

type Field = "stockNum" | "price";
type Values = Record<Field, string>;

interface Props {
  item: Item;
  field: Field;
  tone?: "low" | "out"; // the stock's colour
}

const LABEL: Record<Field, string> = { stockNum: "Stock", price: "Price" };

const Cell: React.FC<Props> = ({ item, field, tone }) => {
  const dispatch = useAppDispatch();
  const { showNotification } = useNotification();
  const { values, resetForm, setFieldTouched } = useFormikContext<Values>();
  const id = useId();

  // a valid, changed value is saved; an invalid one shows the form's message
  const commit = () => {
    const result = validateQuickEdit(field, values[field]);
    if (!result.ok) {
      setFieldTouched(field, true);
      return;
    }
    if (result.value === item[field]) {
      resetForm();
      return;
    }
    dispatch(updateItem({ ...item, [field]: result.value }));
    showNotification({
      message:
        field === "price"
          ? `${item.name}: price ${formatPrice(result.value)}`
          : `${item.name}: stock ${result.value}`,
    });
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Enter") {
      event.preventDefault();
      commit();
    } else if (event.key === "Escape") {
      event.preventDefault();
      resetForm();
    }
  };

  // Leaving the cell saves; moving within it (to the arrows) doesn't
  const handleBlur = (event: React.FocusEvent) => {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    commit();
  };

  const label = `${LABEL[field]}, ${item.name}`;
  return (
    <Holder
      className={tone ? `quick ${tone}` : "quick"}
      onKeyDown={handleKeyDown}
      onBlur={handleBlur}
      // a click on an arrow keeps the focus in the field (Safari doesn't
      // focus buttons on click, so the field would blur and save early)
      onMouseDown={(event) => {
        if ((event.target as Element).closest("button")) event.preventDefault();
      }}
    >
      <label className="visually-hidden" htmlFor={id}>{label}</label>
      {field === "stockNum" ? (
        <StockField id={id} name={field} size="small" />
      ) : (
        <PriceField id={id} name={field} size="small" />
      )}
    </Holder>
  );
};

// One price or stock, edited in the table row: Enter or leaving the cell
// saves, Esc puts back the saved value. Its own small form, so the shared
// fields (StockField, PriceField) work as they do in the product form.
const QuickEditCell: React.FC<Props> = (props) => {
  const { item, field } = props;
  return (
    <Formik<Values>
      // the saved value: a save, or a change elsewhere, starts it over
      enableReinitialize
      initialValues={{ [field]: String(item[field]) } as Values}
      validate={(values) => {
        const result = validateQuickEdit(field, values[field]);
        return result.ok ? {} : { [field]: result.error };
      }}
      validateOnBlur={false}
      onSubmit={() => undefined}
    >
      <Cell {...props} />
    </Formik>
  );
};

const Holder = styled.div`
  min-width: 0;
  width: 9.5rem;
  max-width: 100%;

  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }

  .MuiInputBase-input {
    font-variant-numeric: tabular-nums;
  }
  &.low .MuiInputBase-input {
    color: ${color.orange};
  }
  &.out .MuiInputBase-input {
    color: ${color.red};
  }
  .MuiFormHelperText-root {
    margin-inline: 0;
  }
`;

export default QuickEditCell;
