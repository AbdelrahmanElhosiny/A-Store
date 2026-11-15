import styled from "@emotion/styled";
import StarIcon from "@mui/icons-material/Star";
import StarHalfIcon from "@mui/icons-material/StarHalf";
import StarBorderIcon from "@mui/icons-material/StarBorder";
import { color } from "../../styles/tokens";

interface Props {
  value: number; // 0 to 5; shown to the nearest half star
  size?: "small" | "medium";
}

const STARS = [1, 2, 3, 4, 5];

// Five stars, filled up to the value. Icons, not ★: the subset font has no ★.
const StarRating: React.FC<Props> = ({ value, size = "small" }) => {
  const halves = Math.round(value * 2) / 2;
  return (
    <Holder role="img" aria-label={`${value} out of 5 stars`}>
      {STARS.map((star) => {
        const Icon = halves >= star ? StarIcon : halves >= star - 0.5 ? StarHalfIcon : StarBorderIcon;
        return <Icon key={star} fontSize={size} />;
      })}
    </Holder>
  );
};

const Holder = styled.span`
  display: inline-flex;
  flex: none;
  color: ${color.yellow};
`;

export default StarRating;
