import { Suspense } from "react";
import { Link } from "react-router-dom";
import styled from "@emotion/styled";
import { IconButton, useMediaQuery } from "@mui/material";
import MenuIcon from "@mui/icons-material/Menu";
import SVG from "../../assets/svg";
import { useAppSelector } from "../../app/hooks";
import { selectActiveStore } from "../../features/selectors";
import { ROUTES } from "../../constant/routes";
import { BREAKPOINT, media } from "../../styles/breakpoints";
import useIsPhone from "../../hooks/useIsPhone";
import ModeSwitch from "../ModeSwitch";
import ThemeSwitch from "../ThemeSwitch";
import HeaderSearch from "./HeaderSearch";
import AccountMenu from "./AccountMenu";
import NotificationBell from "./NotificationBell";
import TourButton from "./TourButton";
import { HeaderBar, truncate } from "./headerStyles";
import useHeaderLogin, { HeaderLoginDialog } from "./useHeaderLogin";
import useHeaderMenu, { HeaderMenuDrawer, HeaderResetDialog } from "./useHeaderMenu";

const SellerHeader: React.FC = () => {
  const store = useAppSelector(selectActiveStore);
  const isPhone = useIsPhone();
  // below wide screens the short switch leaves the search box room to type
  const isSwitchShort = useMediaQuery(`(max-width: ${BREAKPOINT.shortSwitch}px)`);
  const menu = useHeaderMenu(isPhone);
  const { isLoginOpen, hasOpened, openLogin, closeLogin, onLoginExited } = useHeaderLogin();
  return <>
    <Holder className={isPhone ? "phone seller" : undefined}>
      {/* marked on this side only: the tour uses the seller centre's links */}
      {isPhone && <IconButton className="menu-button" data-tour="menu-button" edge="start" ref={menu.menuButtonRef} aria-label="Open menu"
        aria-expanded={menu.isMenuOpen} aria-controls="site-menu" onClick={menu.openMenu}><MenuIcon /></IconButton>}
      <Link className="logo" to={ROUTES.seller} aria-label="A-Store seller centre home"><SVG.Icons.logo />{!isPhone && "Seller centre"}</Link>
      {!isPhone && store && <span className="truncate" title={store.name}>{store.name}</span>}
      <ModeSwitch compact={isSwitchShort} marker="mode-switch" />
      {!isPhone && store ? <HeaderSearch mode="seller" /> : <span className="spacer" />}
      {!isPhone && <><TourButton /><ThemeSwitch className="theme-switch" /><span className="divider" /></>}
      <NotificationBell />
      <AccountMenu compact onLogIn={openLogin} getLogoutTarget={isPhone ? () => menu.menuButtonRef.current : undefined} />
    </Holder>
    {menu.hasOpened && <Suspense fallback={null}><HeaderMenuDrawer open={menu.isMenuOpen} onClose={menu.closeMenu}
      onLogIn={() => openLogin(menu.menuButtonRef.current)} onResetDemo={menu.openReset} onExited={menu.onMenuExited} /></Suspense>}
    {menu.hasResetOpened && <Suspense fallback={null}><HeaderResetDialog isOpen={menu.isResetOpen} onClose={menu.closeReset} onExited={menu.onResetExited} /></Suspense>}
    {hasOpened && <Suspense fallback={null}><HeaderLoginDialog isOpen={isLoginOpen} onClose={closeLogin} onExited={onLoginExited} /></Suspense>}
  </>;
};
const Holder = styled(HeaderBar)`
  display: flex;
  .truncate { ${truncate} max-width: 24ch; min-width: 0; flex-shrink: 2; }
  .spacer { flex: 1; }
  .logo, > .MuiButton-root { flex-shrink: 0; }
  ${media.narrow} { .truncate { max-width: 12ch; } }
`;
export default SellerHeader;
