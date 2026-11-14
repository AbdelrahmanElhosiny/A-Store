import { useState } from "react";
import styled from "@emotion/styled";
import { Button, TextField } from "@mui/material";

interface Props {
  initial: string; // the card's nickname, "" when it has none
  onSave: (nickname: string) => void;
  onCancel: () => void;
}

const NICKNAME_MAX = 24;

// One field: the card's nickname. Saving "" removes it.
const RenameCardForm: React.FC<Props> = ({ initial, onSave, onCancel }) => {
  const [nickname, setNickname] = useState(initial);

  return (
    <Holder
      onSubmit={(event) => {
        event.preventDefault();
        onSave(nickname);
      }}
    >
      <TextField
        label="Nickname"
        value={nickname}
        onChange={(event) => setNickname(event.target.value)}
        helperText={`Up to ${NICKNAME_MAX} characters. Leave it empty to remove it.`}
        inputProps={{ maxLength: NICKNAME_MAX }}
        autoComplete="off"
        autoFocus
        fullWidth
      />
      <div className="buttons">
        <Button variant="outlined" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant="contained" type="submit">
          Save
        </Button>
      </div>
    </Holder>
  );
};

// the dialog renders outside the page, so the form carries its own styles
const Holder = styled.form`
  display: flex;
  flex-direction: column;
  gap: var(--space-m);
  margin-top: var(--space-m);

  .buttons {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: var(--space-s);
  }
`;

export default RenameCardForm;
