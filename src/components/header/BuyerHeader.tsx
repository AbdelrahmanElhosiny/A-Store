import { Suspense } from "react";
import { Link } from "react-router-dom";
import { Badge, IconButton, useMediaQuery } from "@mui/material";
import MenuIcon from "@mui/icons-material/Menu";
import Favorite from "@mui/icons-material/Favorite";
import FavoriteBorder from "@mui/icons-material/FavoriteBorder";
import ShoppingCart from "@mui/icons-material/ShoppingCart";
import ShoppingCartOutlined from "@mui/icons-material/ShoppingCartOutlined";
import SVG from "../../assets/svg";
import { useAppSelector } from "../../app/hooks";
import { selectCartCount, selectSavedCount } from "../../features/selectors";
import { ROUTES } from "../../constant/routes";
import { BREAKPOINT } from "../../styles/breakpoints";
import useSide from "../../hooks/useSide";
import useIsPhone from "../../hooks/useIsPhone";
import ModeSwitch from "../ModeSwitch";
import ThemeSwitch from "../ThemeSwitch";
import HeaderSearch from "./HeaderSearch";
import BarIcon from "./BarIcon";
import AccountMenu from "./AccountMenu";
import NotificationBell from "./NotificationBell";
import TourButton from "./TourButton";
import CategoryRow from "./CategoryRow";
import { HeaderBar, PhoneSearchRow } from "./headerStyles";
import useHeaderLogin, { HeaderLoginDialog } from "./useHeaderLogin";
import useHeaderMenu, { HeaderMenuDrawer, HeaderResetDialog } from "./useHeaderMenu";

const BuyerHeader: React.FC = () => {
  const { homePath } = useSide();
  const count = useAppSelector(selectCartCount);
  const savedCount = useAppSelector(selectSavedCount);
  const isPhone = useIsPhone();
  // below wide screens the short switch leaves the search box room to type
  const isSwitchShort = useMediaQuery(`(max-width: ${BREAKPOINT.shortSwitch}px)`);
  const menu = useHeaderMenu(isPhone);
  const { isLoginOpen, hasOpened, openLogin, closeLogin, onLoginExited } = useHeaderLogin();
  return <>
    <HeaderBar className={isPhone ? "phone" : undefined}>
      {isPhone && <IconButton className="menu-button" edge="start" ref={menu.menuButtonRef} aria-label="Open menu"
        aria-expanded={menu.isMenuOpen} aria-controls="site-menu" onClick={menu.openMenu}><MenuIcon /></IconButton>}
      <Link className="logo" to={homePath} aria-label="A-Store home"><SVG.Icons.logo /></Link>
      {/* the site's own controls, then after the line the shopper's things */}
      <ModeSwitch compact={isSwitchShort} marker="mode-switch" />
      {isPhone ? <span className="spacer" /> : <>
        <HeaderSearch mode="buyer" />
        <TourButton />
        <ThemeSwitch className="theme-switch" />
        <span className="divider" />
      </>}
      <NotificationBell />
      {!isPhone && <IconButton className="saved" component={Link} to={ROUTES.accountSaved}
        aria-label={`Saved, ${savedCount} ${savedCount === 1 ? "item" : "items"}`}>
        <Badge badgeContent={savedCount} color="primary"><BarIcon outline={FavoriteBorder} solid={Favorite} /></Badge>
      </IconButton>}
      <IconButton className="cart" data-tour="cart-button" component={Link} to={ROUTES.cart} aria-label={`Cart, ${count} items`}>
        <Badge badgeContent={count} color="primary"><BarIcon outline={ShoppingCartOutlined} solid={ShoppingCart} /></Badge>
      </IconButton>
      <AccountMenu compact={isPhone} marker="account-button" onLogIn={openLogin} getLogoutTarget={isPhone ? () => menu.menuButtonRef.current : undefined} />
    </HeaderBar>
    {isPhone ? <PhoneSearchRow data-row="search"><HeaderSearch mode="buyer" showScope={false} /></PhoneSearchRow> : <CategoryRow />}
    {menu.hasOpened && <Suspense fallback={null}><HeaderMenuDrawer open={menu.isMenuOpen} onClose={menu.closeMenu}
      onLogIn={() => openLogin(menu.menuButtonRef.current)} onResetDemo={menu.openReset} onExited={menu.onMenuExited} /></Suspense>}
    {menu.hasResetOpened && <Suspense fallback={null}><HeaderResetDialog isOpen={menu.isResetOpen} onClose={menu.closeReset} onExited={menu.onResetExited} /></Suspense>}
    {hasOpened && <Suspense fallback={null}><HeaderLoginDialog isOpen={isLoginOpen} onClose={closeLogin} onExited={onLoginExited} /></Suspense>}
  </>;
};
export default BuyerHeader;
