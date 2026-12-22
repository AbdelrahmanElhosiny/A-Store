import { lazy, Suspense, useEffect, useState } from "react";
import { Button, useMediaQuery } from "@mui/material";
import Person from "@mui/icons-material/Person";
import PersonOutline from "@mui/icons-material/PersonOutline";
import KeyboardArrowDown from "@mui/icons-material/KeyboardArrowDown";
import styled from "@emotion/styled";
import useAuth from "../../hooks/useAuth";
import { useAppSelector } from "../../app/hooks";
import { selectActiveStore } from "../../features/selectors";
import { BREAKPOINT } from "../../styles/breakpoints";
import whenIdle from "../../utils/whenIdle";
import AccountAvatar from "./AccountAvatar";
import BarIcon from "./BarIcon";
import accountAvatarProps from "./accountAvatarProps";
import { truncate } from "./headerStyles";
import { retryImport } from "../../utils/retryImport";

const loadMenu = () => import("./AccountMenuList");
const AccountMenuList = lazy(() => retryImport(loadMenu));
let prefetch: Promise<unknown> | undefined;

interface Props {
  compact?: boolean;
  onLogIn: () => void;
  getLogoutTarget?: () => HTMLElement | null;
  marker?: string; // the guided tour's name for it
}
const AccountMenu: React.FC<Props> = ({ compact = false, onLogIn, getLogoutTarget, marker }) => {
  const isNarrow = useMediaQuery(`(max-width: ${BREAKPOINT.narrow}px)`);
  const { activeAccount, isSignedIn } = useAuth();
  const store = useAppSelector(selectActiveStore);
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const [hasOpened, setHasOpened] = useState(false);
  useEffect(() => {
    prefetch ??= whenIdle().then(loadMenu).catch(() => { prefetch = undefined; });
  }, []);
  const name = activeAccount?.name ?? "";
  const isTextHidden = compact || (isSignedIn && isNarrow);
  const avatar = activeAccount && <AccountAvatar {...accountAvatarProps(activeAccount, store)} />;

  return <>
    <Holder id="account-button" data-tour={marker} aria-haspopup="menu"
      aria-expanded={Boolean(anchorEl)} aria-controls={anchorEl ? "account-menu" : undefined}
      className={compact ? "account compact" : "account"}
      onClick={(event) => { setHasOpened(true); setAnchorEl(event.currentTarget); }}>
      {isSignedIn ? avatar : <BarIcon outline={PersonOutline} solid={Person} />}
      {/* the button's name comes from its text, shown or not, so what's on
          screen is always part of it: "Account menu, Nour" */}
      {isSignedIn && <span className="visually-hidden">Account menu, </span>}
      <span className={isTextHidden ? "visually-hidden" : "account-label"}>
        <span className="truncate" title={isSignedIn ? name : undefined}>{isSignedIn ? name : "Log in"}</span>
      </span>
      {!compact && isSignedIn && <KeyboardArrowDown className="arrow" />}
    </Holder>
    {hasOpened && <Suspense fallback={null}>
      <AccountMenuList anchorEl={anchorEl} onClose={() => setAnchorEl(null)} onLogIn={onLogIn} getLogoutTarget={getLogoutTarget} />
    </Suspense>}
  </>;
};
const Holder = styled(Button)`
  min-width: 0;
  padding: 4px;
  gap: var(--space-xs);
  color: inherit;
  border-radius: 0;
  text-transform: none;
  .truncate { ${truncate} display: block; max-width: 14ch; }
  &.compact { width: 40px; height: 40px; }
`;
export default AccountMenu;
