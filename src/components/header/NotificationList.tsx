import { Link } from "react-router-dom";
import { Fade, Menu, MenuItem } from "@mui/material";
import styled from "@emotion/styled";
import useSide from "../../hooks/useSide";
import { AppNotification } from "../../features/notifications";
import { formatDateTime } from "../../utils/formatWhen";
import { color } from "../../styles/tokens";
import font from "../../styles/font";
import { MENU_FADE, hideUntilPlaced } from "./headerStyles";
import useReturnFocus from "./useReturnFocus";

// "notification:<shipment>:<kind>": the id without its time, which the
// guided tour can't know
const markerOf = ({ id }: AppNotification) => `notification:${id.slice(0, id.lastIndexOf(":"))}`;

interface Props {
  anchorEl: HTMLElement | null;
  items: AppNotification[];
  onClose: () => void;
  onExited: () => void; // the fade-out has finished
}
// The bell's menu: a chunk of its own, so the first load carries no Menu
const NotificationList: React.FC<Props> = ({ anchorEl, items, onClose, onExited }) => {
  const focus = useReturnFocus();
  const { side } = useSide();
  return (
    <Holder
      anchorEl={anchorEl} open={Boolean(anchorEl)} disableRestoreFocus
      TransitionComponent={Fade} transitionDuration={MENU_FADE}
      anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      transformOrigin={{ vertical: "top", horizontal: "right" }}
      // The controlled id belongs to the actual menu list, not the modal wrapper.
      MenuListProps={{ id: "notifications-menu", "aria-labelledby": "notifications-button" }}
      slotProps={{ paper: { className: side, sx: {
        borderRadius: 0, boxShadow: "var(--shadow-2)", maxHeight: "60vh", width: "min(360px, 92vw)",
      } } }}
      TransitionProps={{ onExited: () => { focus.restore(); onExited(); } }}
      onClose={() => {
        focus.remember(anchorEl);
        onClose();
      }}
    >
      {items.length === 0 ? <MenuItem disabled>No notifications yet</MenuItem> : items.map((item) => (
        <MenuItem key={item.id} data-tour={markerOf(item)} component={Link} to={item.href} onClick={onClose}>
          <span className="text">{item.text}</span>
          <span className="meta">
            <span className="when">{formatDateTime(item.at)}</span>
            {item.isUnread && <span className="new">New</span>}
          </span>
        </MenuItem>
      ))}
    </Holder>
  );
};
const Holder = styled(Menu)`
  ${hideUntilPlaced}
  .MuiMenuItem-root {
    flex-direction: column;
    align-items: flex-start;
    gap: 2px;
    white-space: normal;
    overflow-wrap: anywhere;
  }
  .meta { display: flex; gap: var(--space-s); font-size: 0.875rem; }
  .when { color: ${color.fgMuted}; }
  .new { ${font.Bold} color: ${color.primary}; }
`;
export default NotificationList;
