import { lazy, Suspense, useEffect, useState } from "react";
import { Badge, IconButton } from "@mui/material";
import styled from "@emotion/styled";
import NotificationsIcon from "@mui/icons-material/Notifications";
import NotificationsNone from "@mui/icons-material/NotificationsNoneOutlined";
import { RootState } from "../../app/store";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { markNotificationsSeen } from "../../features/accountsSlice";
import { notificationsFor, unreadCount } from "../../features/notifications";
import { hasPendingDelivery } from "../../features/orderView";
import {
  selectActiveBuyer,
  selectActiveSeller,
  selectAllOrders,
  selectOrdersForBuyer,
  selectStores,
} from "../../features/selectors";
import useNow from "../../hooks/useNow";
import useSide from "../../hooks/useSide";
import whenIdle from "../../utils/whenIdle";
import BarIcon from "./BarIcon";
import { retryImport } from "../../utils/retryImport";

const loadList = () => import("./NotificationList");
const NotificationList = lazy(() => retryImport(loadList));
let prefetch: Promise<unknown> | undefined;

// The mode's signed-in account's bell; nothing for a guest
const NotificationBell: React.FC = () => {
  const dispatch = useAppDispatch();
  const { role } = useSide();
  const buyer = useAppSelector(selectActiveBuyer);
  const seller = useAppSelector(selectActiveSeller);
  const account = role === "buyer" ? buyer : seller;
  const orders = useAppSelector(selectAllOrders);
  const stores = useAppSelector(selectStores);
  const buyerOrders = useAppSelector((state: RootState) => selectOrdersForBuyer(state, buyer?.id ?? ""));
  // only a parcel on a timer needs the clock; the seller's events are state changes
  const now = useNow(role === "buyer" && hasPendingDelivery(buyerOrders, Date.now()));
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const [hasOpened, setHasOpened] = useState(false);
  // What was unread when the menu opened stays "New" until it has closed:
  // through the fade-out too, so the tags don't vanish while it fades
  const [seenAtOnOpen, setSeenAtOnOpen] = useState<number | null>(null);
  const isSignedIn = account !== null;
  useEffect(() => {
    if (isSignedIn) prefetch ??= whenIdle().then(loadList).catch(() => { prefetch = undefined; });
  }, [isSignedIn]);
  if (!account) return null;

  const list = notificationsFor(account, orders, stores, now);
  const count = unreadCount(list);
  const isOpen = Boolean(anchorEl);
  const shown = seenAtOnOpen === null
    ? list
    : list.map((item) => ({ ...item, isUnread: item.at > seenAtOnOpen }));

  return <>
    <Bell id="notifications-button" className="bell" data-tour="bell" aria-haspopup="menu" aria-expanded={isOpen}
      aria-controls={isOpen ? "notifications-menu" : undefined}
      aria-label={count > 0 ? `Notifications, ${count} unread` : "Notifications"}
      onClick={(event) => {
        setHasOpened(true);
        setSeenAtOnOpen(account.notificationsSeenAt);
        setAnchorEl(event.currentTarget);
        dispatch(markNotificationsSeen({ accountId: account.id, at: Date.now() }));
      }}>
      {count > 0
        ? <Badge badgeContent={count} max={9} color="primary"><BarIcon outline={NotificationsNone} solid={NotificationsIcon} /></Badge>
        : <BarIcon outline={NotificationsNone} solid={NotificationsIcon} />}
    </Bell>
    {hasOpened && <Suspense fallback={null}>
      <NotificationList anchorEl={anchorEl} items={shown} onClose={() => setAnchorEl(null)}
        onExited={() => setSeenAtOnOpen(null)} />
    </Suspense>}
  </>;
};
const Bell = styled(IconButton)`
  color: inherit;
  border-radius: 0;
`;
export default NotificationBell;
