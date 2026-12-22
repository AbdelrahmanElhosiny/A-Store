import styled from "@emotion/styled";
import { Button } from "@mui/material";
import AppDialog from "./AppDialog";
import { color } from "../styles/tokens";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  title: string; // a question: "Remove this address?"
  subtitle?: string;
  text: React.ReactNode; // what happens, in a sentence or two
  confirmLabel: string; // the action itself: "Remove", not "OK"
  cancelLabel?: string;
  tone?: "error" | "primary"; // error for something that can't be undone
  confirmMarker?: string; // the guided tour's name for the confirm button
  onConfirm: () => void;
}

// A yes/no question before a change. Confirming runs onConfirm, then closes.
const ConfirmDialog: React.FC<Props> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  text,
  confirmLabel,
  cancelLabel = "Cancel",
  tone = "primary",
  confirmMarker,
  onConfirm,
}) => {
  const handleConfirm = () => {
    onConfirm();
    onClose();
  };

  return (
    <AppDialog isOpen={isOpen} onClose={onClose} title={title} subtitle={subtitle} width={420}>
      <Holder>
        <div className="text">{text}</div>
        <div className="buttons">
          <Button variant="outlined" onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button variant="contained" color={tone} data-tour={confirmMarker} onClick={handleConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </Holder>
    </AppDialog>
  );
};

const Holder = styled.div`
  .text {
    margin: var(--space-m) 0 var(--space-l);
    color: ${color.fgMuted};
  }

  .buttons {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: var(--space-s);
  }
`;

export default ConfirmDialog;
