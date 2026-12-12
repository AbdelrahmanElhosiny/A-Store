import styled from "@emotion/styled";
import font from "../styles/font";
import { percentOff } from "../features/pricing";
import { color } from "../styles/tokens";
import formatPrice from "../utils/formatPrice";

interface Props {
  price: number;
  // the variants cost different amounts: this is the lowest
  isFrom?: boolean;
  compareAtPrice?: number; // the "was" price (struck through, with the percent off)
  size?: "card" | "page";
  className?: string;
}

// -----------------
// JSX
// -----------------
// A price: "$29", or "from $29" for an item whose variants cost different
// amounts. One text, so it reads (and is found) as one. With a was price: the
// struck old price and a badge with the percent off the price shown.
const PriceTag: React.FC<Props> = ({
  price,
  isFrom = false,
  compareAtPrice,
  size = "card",
  className,
}) => (
  <Holder className={[size, className].filter(Boolean).join(" ")}>
    <span className="price">
      {isFrom ? `from ${formatPrice(price)}` : formatPrice(price)}
    </span>
    {compareAtPrice !== undefined && (
      <>
        <s className="was">
          <span className="visually-hidden">Was </span>
          {formatPrice(compareAtPrice)}
        </s>
        <span className="badge">{percentOff(price, compareAtPrice)}% off</span>
      </>
    )}
  </Holder>
);

// -----------------
// Styled component
// -----------------
const Holder = styled.p`
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  column-gap: var(--space-s);

  .price {
    ${font.Bold}
    font-size: 1.35rem;
  }

  &.page .price {
    font-size: 1.5rem;
  }

  .was {
    font-size: 0.95rem;
    color: ${color.fgMuted};
  }

  .badge {
    ${font.Bold}
    padding: 0 var(--space-xs);
    font-size: 0.8rem;
    color: ${color.onRed};
    background-color: ${color.red};
    border-radius: 0;
  }

  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }
`;

export default PriceTag;
