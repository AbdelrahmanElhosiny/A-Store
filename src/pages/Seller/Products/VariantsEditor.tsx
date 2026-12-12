import { useId } from "react";
import styled from "@emotion/styled";
import { Button } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import { getIn, useFormikContext } from "formik";
import PriceField from "../../../components/form/PriceField";
import StockField from "../../../components/form/StockField";
import TextField from "../../../components/form/TextField";
import { MAX_OPTIONS, variantCount, variantLabel } from "../../../features/variants";
import { media } from "../../../styles/breakpoints";
import font from "../../../styles/font";
import { color } from "../../../styles/tokens";
import {
  ProductFormFields,
  VARIANT_COUNT_ERROR,
  VARIANT_STOCK_ERROR,
  resyncVariantRows,
  rowTotals,
  toOptions,
} from "./productForm";
import { tooManyVariantsText } from "./productSchema";

interface Props {
  itemId: string; // the product's id, a new one's too: variant ids start with it
  usedIds: { id: string }[]; // the saved product's variants, never handed out again
}

// A field's visible label, with the row it belongs to for screen readers:
// "Price" on screen, "Price, S / Red" read out.
const rowLabel = (field: string, row: string) => (
  <>
    <span aria-hidden="true">{field}</span>
    <span className="visually-hidden">{`${field}, ${row}`}</span>
  </>
);

// -----------------
// JSX
// -----------------
// The product form's options (Size: S, M, L) and one row per variant they
// make, each with its own price, stock and SKU. The rows follow the options
// when an option field is left and when an option is removed; a row whose
// values didn't change keeps its id, so carts keep pointing at it.
const VariantsEditor: React.FC<Props> = ({ itemId, usedIds }) => {
  const { values, errors, touched, submitCount, setValues, setFieldValue, setTouched, handleBlur } =
    useFormikContext<ProductFormFields>();
  const headingId = useId();
  const { options, variants } = values;
  const tooMany = tooManyVariantsText(variantCount(toOptions(options)));
  const stockError = submitCount > 0 ? getIn(errors, VARIANT_STOCK_ERROR) : undefined;

  // leaving an option field: mark it touched, then rebuild the rows
  const handleOptionBlur = (event: React.FocusEvent) => {
    handleBlur(event);
    setFieldValue("variants", resyncVariantRows(itemId, values, usedIds));
  };

  const addOption = () => setFieldValue("options", [...options, { name: "", values: "" }]);

  // Removing the last option goes back to one price and stock. An empty
  // field (a product saved with variants starts with both empty) takes the
  // rows' lowest price and their stock added up; one the seller filled in
  // keeps its value.
  const removeOption = (index: number) => {
    const next = { ...values, options: options.filter((_, i) => i !== index) };
    if (next.options.length === 0 && variants.length > 0) {
      const totals = rowTotals(variants);
      if (next.price.trim() === "" && totals.price !== null) next.price = String(totals.price);
      if (next.stockNum.trim() === "") next.stockNum = String(totals.stockNum);
    }
    next.variants = resyncVariantRows(itemId, next, usedIds);
    // the removed option's touched flags go with it; the rows start afresh
    setTouched({ ...touched, options: touched.options?.filter((_, i) => i !== index), variants: [] }, false);
    setValues(next);
  };

  return (
    <Holder aria-labelledby={headingId}>
      <h3 id={headingId}>Options</h3>
      <p className="hint">
        Sizes, colours and so on. Each mix of values is a variant with its own price, stock and SKU.
      </p>

      {options.map((option, index) => (
        <fieldset className="option" key={index}>
          <legend className="visually-hidden">Option {index + 1}</legend>
          <TextField
            name={`options[${index}].name`}
            label="Option name"
            placeholder="Size"
            onBlur={handleOptionBlur}
            inputProps={{ autoComplete: "off" }}
          />
          <TextField
            name={`options[${index}].values`}
            label="Values, separated by commas"
            placeholder="S, M, L"
            onBlur={handleOptionBlur}
            inputProps={{ autoComplete: "off" }}
          />
          <Button variant="outlined" color="error" className="remove" onClick={() => removeOption(index)}>
            Remove option
            {/* which one, for screen readers: "Remove option Size" */}
            <span className="visually-hidden"> {option.name.trim() || index + 1}</span>
          </Button>
        </fieldset>
      ))}

      <div className="add">
        <Button
          variant="outlined"
          startIcon={<AddIcon />}
          onClick={addOption}
          disabled={options.length >= MAX_OPTIONS}
        >
          Add option
        </Button>
        {options.length >= MAX_OPTIONS && <span className="note">Up to {MAX_OPTIONS} options</span>}
      </div>

      {/* a failed save focuses these when no field comes first (FocusFirstError) */}
      {tooMany && (
        <p className="error" role="alert" tabIndex={-1} data-error-for={VARIANT_COUNT_ERROR}>
          {tooMany}
        </p>
      )}

      {variants.length > 0 && (
        <ul className="rows" aria-label="Variants">
          {variants.map((row, index) => {
            const label = variantLabel(row.values);
            return (
              <li className="row" key={row.id}>
                <span className="row-label">{label}</span>
                <PriceField name={`variants[${index}].price`} label={rowLabel("Price", label)} />
                <StockField name={`variants[${index}].stockNum`} label={rowLabel("Stock", label)} />
                <TextField
                  name={`variants[${index}].sku`}
                  label={rowLabel("SKU", label)}
                  inputProps={{ autoComplete: "off", spellCheck: false }}
                />
              </li>
            );
          })}
        </ul>
      )}

      {stockError && (
        <p className="error" role="alert" tabIndex={-1} data-error-for={VARIANT_STOCK_ERROR}>
          {stockError}
        </p>
      )}
    </Holder>
  );
};

// -----------------
// Styled component
// -----------------
const Holder = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--space-s);
  min-width: 0;

  h3 {
    margin: 0;
    font-size: 1rem;
  }
  .hint,
  .note {
    margin: 0;
    color: ${color.fgMuted};
    font-size: 0.9rem;
  }
  .error {
    margin: 0;
    color: ${color.red};
  }

  /* -------- options: name | values | remove -------- */
  .option {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 2fr) auto;
    align-items: start;
    gap: var(--space-s);
    margin: 0;
    padding: var(--space-s);
    min-width: 0;
    border: 1px solid ${color.bg2};

    .remove {
      align-self: center;
    }
  }

  .add {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-s) var(--space-m);
  }

  /* -------- one row per variant: label | price | stock | SKU -------- */
  .rows {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    border: 1px solid ${color.bg2};
  }
  .row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 8rem) minmax(0, 8rem) minmax(0, 9rem);
    align-items: start;
    gap: var(--space-s);
    padding: var(--space-s);
    min-width: 0;

    & + .row {
      border-top: 1px solid ${color.bg2};
    }
  }
  .row-label {
    ${font.Bold}
    align-self: center;
    overflow-wrap: anywhere;
  }

  /* phones: each option and each row stacks */
  ${media.phone} {
    .option,
    .row {
      grid-template-columns: minmax(0, 1fr);
    }
    .option .remove {
      justify-self: start;
    }
    .row-label {
      align-self: start;
    }
  }
`;

export default VariantsEditor;
