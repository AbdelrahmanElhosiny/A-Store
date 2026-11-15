import styled from "@emotion/styled";
import font from "../styles/font";
import formatPrice from "../utils/formatPrice";

interface Props {
  price: number;
  // the variants cost different amounts: this is the lowest
  isFrom?: boolean;
  compareAtPrice?: number; // the "was" price (Task 2 shows it)
  size?: "card" | "page";
  className?: string;
}

// -----------------
// JSX
// -----------------
// A price: "$29", or "from $29" for an item whose variants cost different
// amounts. One text, so it reads (and is found) as one.
const PriceTag: React.FC<Props> = ({ price, isFrom = false, size = "card", className }) => (
  <Holder className={[size, className].filter(Boolean).join(" ")}>
    {isFrom ? `from ${formatPrice(price)}` : formatPrice(price)}
  </Holder>
);

// -----------------
// Styled component
// -----------------
const Holder = styled.p`
  ${font.Bold}
  margin: 0;
  font-size: 1.35rem;

  &.page {
    font-size: 1.75rem;
  }
`;

export default PriceTag;
