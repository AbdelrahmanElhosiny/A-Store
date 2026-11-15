import styled from "@emotion/styled";
import { Review } from "../../features/types";
import font from "../../styles/font";
import { color } from "../../styles/tokens";
import { formatDay } from "../../utils/formatWhen";
import StarRating from "./StarRating";

interface Props {
  reviews: Review[];
  storeName: string; // the store that replies
}

// Reviews with their stars, the buyer's account name, the day, the text and
// the store's reply. No variant label: a review covers the item.
const ReviewList: React.FC<Props> = ({ reviews, storeName }) => (
  <Holder className="review-list">
    {reviews.map((review) => (
      <li key={review.id} className="review">
        <div className="review-head">
          <StarRating value={review.stars} />
          <span className="author">{review.authorName}</span>
          <time dateTime={new Date(review.createdAt).toISOString()}>{formatDay(review.createdAt)}</time>
          {review.editedAt !== undefined && <span className="edited">Edited</span>}
        </div>
        {review.text && <p className="review-text">{review.text}</p>}
        {review.reply && (
          <div className="reply">
            <p className="reply-from">Reply from {storeName}</p>
            <p className="review-text">{review.reply.text}</p>
          </div>
        )}
      </li>
    ))}
  </Holder>
);

const Holder = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-m);
  min-width: 0;

  .review {
    display: flex;
    flex-direction: column;
    gap: var(--space-xs);
    min-width: 0;
  }

  .review-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-xs) var(--space-s);
  }

  .author {
    ${font.Bold}
    overflow-wrap: anywhere;
  }

  time,
  .edited {
    font-size: 0.85rem;
    color: ${color.fgMuted};
  }

  p {
    margin: 0;
  }

  .review-text {
    line-height: 1.5;
    overflow-wrap: anywhere;
    white-space: pre-line;
  }

  .reply {
    display: flex;
    flex-direction: column;
    gap: var(--space-xs);
    margin-top: var(--space-xs);
    padding-left: var(--space-m);
    border-left: 3px solid ${color.primary};
  }

  .reply-from {
    ${font.Bold}
    font-size: 0.9rem;
  }
`;

export default ReviewList;
