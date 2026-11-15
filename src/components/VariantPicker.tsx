import { useId } from "react";
import styled from "@emotion/styled";
import { findVariantByValues } from "../features/variants";
import { Item, Variant } from "../features/types";
import font from "../styles/font";
import { color } from "../styles/tokens";

interface Props {
  item: Item;
  selected: Variant;
  onSelect: (variant: Variant) => void;
}

// -----------------
// JSX
// -----------------
// The product page's choice of variant: one radio group per option (Size,
// Colour), its values as square buttons. Picking a value keeps the other
// picks and selects the variant they make together. A value whose variant
// is sold out (with the other picks as they are) is struck through but
// stays selectable, so the buyer sees why.
const VariantPicker: React.FC<Props> = ({ item, selected, onSelect }) => {
  const id = useId();
  const soldOutId = `${id}-sold-out`;

  // the variant made by swapping one pick
  const variantWith = (index: number, value: string) =>
    findVariantByValues(
      item,
      selected.values.map((current, i) => (i === index ? value : current)),
    );

  return (
    <Holder>
      <span id={soldOutId} className="visually-hidden">
        Sold out
      </span>
      {(item.options ?? []).map((option, index) => {
        const legendId = `${id}-${index}`;
        return (
          <fieldset key={option.name} role="radiogroup" aria-labelledby={legendId}>
            <legend id={legendId}>{option.name}</legend>
            <div className="values">
              {option.values.map((value) => {
                const variant = variantWith(index, value);
                const isSoldOut = !variant || variant.stockNum <= 0;
                return (
                  <label key={value} className={isSoldOut ? "value sold-out" : "value"}>
                    <input
                      type="radio"
                      name={legendId}
                      value={value}
                      checked={selected.values[index] === value}
                      disabled={!variant}
                      aria-describedby={isSoldOut ? soldOutId : undefined}
                      onChange={() => variant && onSelect(variant)}
                    />
                    <span className="text">{value}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        );
      })}
    </Holder>
  );
};

// -----------------
// Styled component
// -----------------
const Holder = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-m);
  align-self: stretch;
  min-width: 0;

  fieldset {
    margin: 0;
    padding: 0;
    border: 0;
    min-width: 0;
  }

  legend {
    ${font.Bold}
    padding: 0;
    margin-bottom: var(--space-xs);
    font-size: 0.9rem;
    color: ${color.fgMuted};
  }

  .values {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-s);
  }

  /* the native radio stays for keyboard and screen readers, out of sight */
  .value {
    position: relative;
    display: inline-flex;
    min-width: 0;
    max-width: 100%;

    input {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      margin: 0;
      opacity: 0;
      cursor: pointer;
    }
  }

  .text {
    ${font.Bold}
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    padding: 0 var(--space-m);
    font-size: 0.95rem;
    color: ${color.fg};
    background-color: ${color.bg};
    border: 2px solid ${color.bg2};
    border-radius: 0;
    overflow-wrap: anywhere;
    transition:
      border-color 0.15s ease,
      background-color 0.15s ease;
  }

  .value:hover .text {
    border-color: ${color.primary};
  }

  .value input:checked + .text {
    background-color: ${color.primary};
    border-color: ${color.primary};
    color: ${color.bg};
  }

  .value input:focus-visible + .text {
    outline: 2px solid ${color.primary};
    outline-offset: 2px;
  }

  .sold-out .text {
    color: ${color.fgMuted};
    text-decoration: line-through;
  }
  .sold-out input:checked + .text {
    background-color: ${color.bg2};
    border-color: ${color.fgMuted};
    color: ${color.fgMuted};
  }

  @media (prefers-reduced-motion: reduce) {
    .text {
      transition: none;
    }
  }
`;

export default VariantPicker;
