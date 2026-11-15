import { Link } from "react-router-dom";
import styled from "@emotion/styled";
import { color } from "../styles/tokens";

interface Props {
  name: string;
  variantLabel?: string | null; // "Large / Black"
  // the cart's name opens the product page; a line no longer for sale has none
  href?: string;
  // the cart's lines are headings (h3)
  isHeading?: boolean;
  className?: string;
  // on the name itself, for a button that names its line (aria-describedby)
  nameId?: string;
  children?: React.ReactNode; // a note under the name (a stock warning)
}

// -----------------
// JSX
// -----------------
// A cart or order line's name, with its variant on its own line under it.
// The label stays out of the heading and the link, so they keep the name.
const LineName: React.FC<Props> = ({
  name,
  variantLabel,
  href,
  isHeading = false,
  className,
  nameId,
  children,
}) => {
  const text = href ? <Link to={href}>{name}</Link> : name;
  return (
    <Holder className={className}>
      {isHeading ? (
        <h3 className="line-name" id={nameId}>
          {text}
        </h3>
      ) : (
        <span className="line-name" id={nameId}>
          {text}
        </span>
      )}
      {variantLabel && <span className="line-variant">{variantLabel}</span>}
      {children}
    </Holder>
  );
};

// -----------------
// Styled component
// -----------------
const Holder = styled.div`
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow-wrap: anywhere;

  .line-name {
    margin: 0;
    font: inherit;
  }

  .line-variant {
    font-size: 0.85rem;
    color: ${color.fgMuted};
  }
`;

export default LineName;
