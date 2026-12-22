import styled from "@emotion/styled";
import { FormControlLabel, FormHelperText, MenuItem, Radio, RadioGroup } from "@mui/material";
import { useField, useFormikContext } from "formik";
import { useId } from "react";
import TextField from "../../../components/form/TextField";
import PriceField from "../../../components/form/PriceField";
import ImageField from "../../../components/form/ImageField";
import StockField from "../../../components/form/StockField";
import { CATEGORIES } from "../../../constant/categories";
import { ItemStatus } from "../../../features/types";
import { media } from "../../../styles/breakpoints";
import font from "../../../styles/font";
import { color } from "../../../styles/tokens";
import { ProductFormFields } from "./productForm";
import VariantsEditor from "./VariantsEditor";

interface Props {
  minStock: 0 | 1; // same as the schema: a new item needs at least 1
  isNew: boolean; // a new product can't start archived
  itemId: string; // a new product's too: its variant ids start with it
  usedVariantIds: { id: string }[]; // the saved product's variants
}

const STATUS_CHOICES: { value: ItemStatus; label: string; hint: string }[] = [
  { value: "active", label: "Active", hint: "In the shop for buyers." },
  { value: "draft", label: "Draft", hint: "Only you see it." },
  { value: "archived", label: "Archived", hint: "Hidden. Past orders keep it." },
];

const StatusField: React.FC<{ isNew: boolean }> = ({ isNew }) => {
  const [field] = useField<ItemStatus>("status");
  const labelId = useId();
  const choices = STATUS_CHOICES.filter(({ value }) => !isNew || value !== "archived");
  return (
    <div className="status">
      <span className="group-label" id={labelId}>Status</span>
      <RadioGroup {...field} aria-labelledby={labelId}>
        {choices.map(({ value, label, hint }) => (
          <div className="choice" key={value}>
            <FormControlLabel value={value} control={<Radio />} label={label} />
            <FormHelperText>{hint}</FormHelperText>
          </div>
        ))}
      </RadioGroup>
    </div>
  );
};

// The product form's fields: what the buyer sees, then how the seller
// files it (category, SKU), its options and variants, and its status. With
// options, the price and stock are set per variant instead.
const ProductFields: React.FC<Props> = ({ minStock, isNew, itemId, usedVariantIds }) => {
  const { values } = useFormikContext<ProductFormFields>();
  const hasOptions = values.options.length > 0;
  // the guided tour adds a product; an existing one's form isn't part of it
  const marker = (name: string) => (isNew ? name : undefined);
  return (
    <Holder>
      <TextField name="name" label="Name" data-tour={marker("product-text")} />
      <TextField name="description" label="Description" multiline minRows={2} data-tour={marker("product-text")} />
      {hasOptions ? (
        <p className="per-variant">Price and stock are set per variant below.</p>
      ) : (
        <div className="row" data-tour={marker("product-price")}>
          <PriceField name="price" label="Price" />
          <StockField name="stockNum" label="Stock" min={minStock} />
        </div>
      )}
      <PriceField
        name="compareAtPrice"
        label="Was price (optional)"
        helperText="Shows the old price struck through. Leave it empty when the product isn't on sale."
      />
      <div className="row">
        <TextField name="category" label="Category" select>
          {CATEGORIES.map(({ id, label }) => (
            <MenuItem key={id} value={id}>{label}</MenuItem>
          ))}
        </TextField>
        <TextField
          name="sku"
          label="SKU"
          helperText="Your own code for it, like T-012"
          inputProps={{ autoComplete: "off", spellCheck: false }}
        />
      </div>
      <VariantsEditor itemId={itemId} usedIds={usedVariantIds} />
      <StatusField isNew={isNew} />
      <div data-tour={marker("product-picture")}>
        <ImageField name="image" label="Picture (optional)" />
      </div>
    </Holder>
  );
};

const Holder = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-m);

  .row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: var(--space-m);
    align-items: start;
  }
  ${media.phone} {
    .row {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  .per-variant {
    margin: 0;
    color: ${color.fgMuted};
  }

  .group-label {
    ${font.Bold}
    font-size: 0.9rem;
    color: ${color.fgMuted};
  }
  .status .MuiRadioGroup-root {
    flex-direction: row;
    flex-wrap: wrap;
    gap: var(--space-xs) var(--space-l);
  }
  .choice {
    display: flex;
    flex-direction: column;

    .MuiFormHelperText-root {
      margin: -6px 0 0 31px;
    }
  }
`;

export default ProductFields;
