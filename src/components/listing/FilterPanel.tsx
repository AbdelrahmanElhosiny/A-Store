import { useEffect, useId, useState } from "react";
import styled from "@emotion/styled";
import {
  Checkbox,
  FormControlLabel,
  InputAdornment,
  Radio,
  RadioGroup,
  TextField,
} from "@mui/material";
import {
  ListingQuery,
  RATING_OPTIONS,
  isCategoryId,
} from "../../features/listing/listingQuery";
import { ListingFacets } from "../../features/listing/applyListing";
import font from "../../styles/font";
import { color } from "../../styles/tokens";

interface Props {
  query: ListingQuery;
  onChange: (next: ListingQuery) => void;
  facets: ListingFacets;
  showStoreFilter: boolean;
  showCategoryFilter: boolean;
}

const PRICE = /^\d+(\.\d{1,2})?$/;

interface PriceInputProps {
  label: string;
  value: number | null;
  onCommit: (value: number | null) => void;
}

// A price box that commits on blur or Enter, not on every key. Junk goes
// back to the last good value.
const PriceInput: React.FC<PriceInputProps> = ({ label, value, onCommit }) => {
  const [text, setText] = useState(value === null ? "" : String(value));
  useEffect(() => setText(value === null ? "" : String(value)), [value]);

  const commit = () => {
    const typed = text.trim();
    if (!typed) {
      if (value !== null) onCommit(null);
      return;
    }
    if (!PRICE.test(typed)) {
      setText(value === null ? "" : String(value));
      return;
    }
    if (Number(typed) !== value) onCommit(Number(typed));
  };

  return (
    <TextField
      label={label}
      size="small"
      value={text}
      onChange={(event) => setText(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => event.key === "Enter" && commit()}
      InputProps={{
        startAdornment: <InputAdornment position="start">$</InputAdornment>,
      }}
      inputProps={{ inputMode: "decimal" }}
    />
  );
};

// -----------------
// JSX
// -----------------
// Price, store, rating, stock and (on search) category filters. Wide screens apply
// each change at once; the phone sheet binds this to a draft.
const FilterPanel: React.FC<Props> = ({
  query,
  onChange,
  facets,
  showStoreFilter,
  showCategoryFilter,
}) => {
  const categoryId = useId();
  const ratingId = useId();

  const setPrice = (side: "min" | "max", price: number | null) => {
    const next = { ...query, [side]: price };
    // min above max: swap them, as reading the address would
    if (next.min !== null && next.max !== null && next.min > next.max)
      [next.min, next.max] = [next.max, next.min];
    onChange(next);
  };

  const toggleStore = (slug: string) =>
    onChange({
      ...query,
      stores: query.stores.includes(slug)
        ? query.stores.filter((other) => other !== slug)
        : [...query.stores, slug].sort(),
    });

  return (
    <Holder>
      {showCategoryFilter && (
        // the radio group carries the name, so it isn't said twice (no fieldset)
        <div className="group">
          <p className="legend" id={categoryId}>Category</p>
          <RadioGroup
            aria-labelledby={categoryId}
            value={query.category ?? "all"}
            onChange={(event) =>
              onChange({
                ...query,
                category: isCategoryId(event.target.value)
                  ? event.target.value
                  : null,
              })
            }
          >
            <FormControlLabel
              value="all"
              control={<Radio size="small" />}
              label="All categories"
            />
            {facets.categories.map(({ id, label, count }) => (
              <FormControlLabel
                key={id}
                value={id}
                control={<Radio size="small" />}
                label={`${label} (${count})`}
              />
            ))}
          </RadioGroup>
        </div>
      )}

      <fieldset>
        <legend>Price</legend>
        <div className="price">
          <PriceInput
            label="Min"
            value={query.min}
            onCommit={(price) => setPrice("min", price)}
          />
          <PriceInput
            label="Max"
            value={query.max}
            onCommit={(price) => setPrice("max", price)}
          />
        </div>
      </fieldset>

      {showStoreFilter && facets.stores.length > 0 && (
        <fieldset>
          <legend>Store</legend>
          {facets.stores.map(({ store, count }) => {
            const isChecked = query.stores.includes(store.slug);
            return (
              <FormControlLabel
                key={store.id}
                control={
                  <Checkbox
                    size="small"
                    checked={isChecked}
                    onChange={() => toggleStore(store.slug)}
                  />
                }
                label={`${store.name} (${count})`}
                disabled={count === 0 && !isChecked}
              />
            );
          })}
        </fieldset>
      )}

      <div className="group">
        <p className="legend" id={ratingId}>Customer rating</p>
        <RadioGroup
          aria-labelledby={ratingId}
          value={query.minRating === null ? "any" : String(query.minRating)}
          onChange={(event) =>
            onChange({
              ...query,
              minRating:
                RATING_OPTIONS.find(({ value }) => String(value) === event.target.value)?.value ?? null,
            })
          }
        >
          <FormControlLabel value="any" control={<Radio size="small" />} label="Any rating" />
          {RATING_OPTIONS.map(({ value, label }) => (
            <FormControlLabel
              key={value}
              value={String(value)}
              control={<Radio size="small" />}
              label={label}
            />
          ))}
        </RadioGroup>
      </div>

      <fieldset>
        <legend>Availability</legend>
        <FormControlLabel
          control={
            <Checkbox
              size="small"
              checked={query.inStock}
              onChange={(event) =>
                onChange({ ...query, inStock: event.target.checked })
              }
            />
          }
          label="In stock only"
        />
        <FormControlLabel
          control={
            <Checkbox
              size="small"
              checked={query.onSale}
              onChange={(event) =>
                onChange({ ...query, onSale: event.target.checked })
              }
            />
          }
          label="On sale"
        />
      </fieldset>
    </Holder>
  );
};

// -----------------
// Styled component
// -----------------
const Holder = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-l);

  fieldset,
  .group {
    display: flex;
    flex-direction: column;
    min-width: 0;
    margin: 0;
    padding: 0;
    border: none;
  }

  legend,
  .legend {
    ${font.Bold}
    margin: 0 0 var(--space-s);
    padding: 0;
    font-size: 0.85rem;
    text-transform: uppercase;
    color: ${color.fgMuted};
  }

  .price {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-s);
  }

  .MuiFormControlLabel-root {
    margin-left: -6px;
    margin-right: 0;
  }

  .MuiFormControlLabel-label {
    overflow-wrap: anywhere;
  }
`;

export default FilterPanel;
