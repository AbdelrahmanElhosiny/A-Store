import { useId } from "react";
import styled from "@emotion/styled";
import { MenuItem, TextField } from "@mui/material";
import { SORT_OPTIONS, SortId } from "../../features/listing/listingQuery";
import useSide from "../../hooks/useSide";

interface Props {
  value: SortId;
  onChange: (sort: SortId) => void;
}

// "Sort by" on wide screens; phones pick the sort in the filter sheet
const SortSelect: React.FC<Props> = ({ value, onChange }) => {
  const id = useId();
  // the menu renders outside the page, so it takes the side colour itself
  const { side } = useSide();

  return (
    <Field
      id={id}
      select
      size="small"
      label="Sort by"
      value={value}
      onChange={(event) => onChange(event.target.value as SortId)}
      SelectProps={{ MenuProps: { PaperProps: { className: side } } }}
    >
      {SORT_OPTIONS.map(({ id: sortId, label }) => (
        <MenuItem key={sortId} value={sortId}>
          {label}
        </MenuItem>
      ))}
    </Field>
  );
};

const Field = styled(TextField)`
  min-width: 200px;
`;

export default SortSelect;
