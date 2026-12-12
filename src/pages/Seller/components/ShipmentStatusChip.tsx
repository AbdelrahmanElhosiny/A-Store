import styled from "@emotion/styled";
import { SELLER_STATUS_LABEL } from "../../../features/sellerOrders";
import { ShipmentStatus } from "../../../features/types";
import font from "../../../styles/font";
import { color } from "../../../styles/tokens";

interface Props {
  status: ShipmentStatus; // as read now (effectiveStatus)
  isLate?: boolean;
}

// A shipment's status in the seller's words ("To pack"), and a red "Late"
// beside it while it has waited too long
const ShipmentStatusChip: React.FC<Props> = ({ status, isLate = false }) => (
  <Holder>
    <span className={`chip ${status}`}>{SELLER_STATUS_LABEL[status]}</span>
    {isLate && <span className="chip late">Late</span>}
  </Holder>
);

const Holder = styled.span`
  display: inline-flex;
  flex-wrap: wrap;
  gap: var(--space-xs);

  .chip {
    ${font.Bold}
    padding: 2px var(--space-s);
    font-size: 0.8rem;
    white-space: nowrap;
    border: 1px solid ${color.primary};
    color: ${color.primary};
  }
  .shipped {
    border-color: ${color.fgMuted};
    color: ${color.fg};
  }
  .delivered {
    border-color: ${color.green};
    color: ${color.green};
  }
  .cancelled {
    border-color: ${color.red};
    color: ${color.red};
  }
  .return-requested,
  .returned {
    border-color: ${color.orange};
    color: ${color.orange};
  }
  .late {
    border-color: ${color.red};
    background-color: ${color.red};
    color: ${color.onRed};
  }
`;

export default ShipmentStatusChip;
