import { useId } from "react";
import styled from "@emotion/styled";
import { FormControl, FormHelperText, FormLabel, Radio, RadioGroup } from "@mui/material";
import StarIcon from "@mui/icons-material/Star";
import StarBorderIcon from "@mui/icons-material/StarBorder";
import { color } from "../../styles/tokens";

interface Props {
  name: string; // the radios' name, so FocusFirstError finds them
  value: number | null;
  onChange: (stars: number) => void;
  error?: string;
}

const STARS = [1, 2, 3, 4, 5];

// "Your rating": five radios drawn as stars, filled up to the pick. Arrow
// keys move between them, as in any radio group.
const StarInput: React.FC<Props> = ({ name, value, onChange, error }) => {
  const labelId = useId();
  const errorId = useId();

  return (
    <Holder error={Boolean(error)}>
      <FormLabel id={labelId}>Your rating</FormLabel>
      <RadioGroup
        row
        name={name}
        aria-labelledby={labelId}
        aria-describedby={error ? errorId : undefined}
        aria-invalid={error ? true : undefined}
        value={value === null ? "" : String(value)}
        onChange={(event) => onChange(Number(event.target.value))}
      >
        {STARS.map((star) => (
          <Radio
            key={star}
            value={String(star)}
            icon={value !== null && star <= value ? <StarIcon /> : <StarBorderIcon />}
            checkedIcon={<StarIcon />}
            inputProps={{ "aria-label": `${star} ${star === 1 ? "star" : "stars"}` }}
          />
        ))}
      </RadioGroup>
      {error && <FormHelperText id={errorId}>{error}</FormHelperText>}
    </Holder>
  );
};

const Holder = styled(FormControl)`
  .MuiFormLabel-root {
    color: inherit;
  }

  .MuiRadio-root,
  .MuiRadio-root.Mui-checked {
    color: ${color.yellow};
    border-radius: 0;
  }
  .MuiRadio-root:first-of-type {
    margin-left: -9px;
  }
`;

export default StarInput;
