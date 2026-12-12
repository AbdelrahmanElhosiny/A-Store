import styled from "@emotion/styled";
import { Button, Menu, MenuItem } from "@mui/material";
import { useState } from "react";
import ArrowDropDownIcon from "@mui/icons-material/ArrowDropDown";
import { ItemStatus } from "../../../features/types";
import useSide from "../../../hooks/useSide";
import font from "../../../styles/font";
import { color } from "../../../styles/tokens";
import { ITEM_STATUS_LABEL } from "../../../features/products";

interface Props {
  count: number;
  canDeleteAny: boolean; // a selected draft has no orders
  onSetStatus: (status: ItemStatus) => void;
  onAdjustStock: () => void;
  onDeleteDrafts: () => void;
  onClear: () => void;
}

const STATUSES: ItemStatus[] = ["active", "draft", "archived"];

// What the selected rows can do together. It appears once a row is picked.
const BulkBar: React.FC<Props> = ({
  count,
  canDeleteAny,
  onSetStatus,
  onAdjustStock,
  onDeleteDrafts,
  onClear,
}) => {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  // the menu renders outside the page, so it takes the side colour itself
  const { side } = useSide();
  return (
    <Holder role="region" aria-label="Selected products">
      <span className="count" aria-live="polite">{count} selected</span>
      <div className="actions">
        <Button
          variant="outlined"
          endIcon={<ArrowDropDownIcon />}
          aria-haspopup="menu"
          aria-expanded={anchor ? "true" : undefined}
          onClick={(event) => setAnchor(event.currentTarget)}
        >
          Set status
        </Button>
        <Menu
          anchorEl={anchor}
          open={Boolean(anchor)}
          onClose={() => setAnchor(null)}
          PaperProps={{ className: side }}
        >
          {STATUSES.map((status) => (
            <MenuItem
              key={status}
              onClick={() => {
                setAnchor(null);
                onSetStatus(status);
              }}
            >
              {ITEM_STATUS_LABEL[status]}
            </MenuItem>
          ))}
        </Menu>
        <Button variant="outlined" onClick={onAdjustStock}>Adjust stock</Button>
        <Button
          variant="outlined"
          color="error"
          className="error-outline"
          disabled={!canDeleteAny}
          onClick={onDeleteDrafts}
        >
          Delete drafts
        </Button>
        <Button onClick={onClear}>Clear selection</Button>
      </div>
    </Holder>
  );
};

const Holder = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-s) var(--space-m);
  padding: var(--space-s) var(--space-m);
  background-color: ${color.bg1};
  border: 2px solid ${color.primary};

  .count {
    ${font.Bold}
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-s);
  }
`;

export default BulkBar;
