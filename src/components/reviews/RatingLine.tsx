import styled from "@emotion/styled";
import StarIcon from "@mui/icons-material/Star";
import { ratingLabel, ratingText } from "../../features/reviews";
import { RatingSummary } from "../../features/types";
import { color } from "../../styles/tokens";
import StarRating from "./StarRating";

interface Props {
  summary: RatingSummary;
  // cards: one star and "4.3 (3)"
  short?: boolean;
}

// An item's or a store's rating. Spans only: it sits inside a card's link.
const RatingLine: React.FC<Props> = ({ summary, short = false }) => {
  if (short) {
    if (summary.count === 0) return null;
    return (
      <Holder className="rating-line short" role="img" aria-label={ratingLabel(summary)}>
        <StarIcon className="star" fontSize="small" />
        <span>
          {summary.average.toFixed(1)} ({summary.count})
        </span>
      </Holder>
    );
  }
  return (
    <Holder className="rating-line">
      {/* the text says the same, so screen readers hear it once */}
      {summary.count > 0 && (
        <span aria-hidden="true" className="stars">
          <StarRating value={summary.average} />
        </span>
      )}
      <span>{ratingText(summary)}</span>
    </Holder>
  );
};

const Holder = styled.span`
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-xs);
  font-size: 0.9rem;
  color: ${color.fgMuted};

  .star,
  .stars {
    display: inline-flex;
    color: ${color.yellow};
  }
`;

export default RatingLine;
