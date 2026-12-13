import { Suspense, lazy, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Button } from "@mui/material";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import EmptyState from "./EmptyState";
import { useAppSelector } from "../app/hooks";
import { ROUTES } from "../constant/routes";
import { selectActiveBuyer } from "../features/selectors";
import useDocumentTitle from "../hooks/useDocumentTitle";
import { retryImport } from "../utils/retryImport";

// the dialog's code loads on the first "Log in"
const LoginDialog = lazy(() => retryImport(() => import("./LoginDialog")));

// Only the guest view names the tab: the page underneath sets its own title,
// and a hook in RequireBuyer itself would run after the page's and win.
const GuestTitle: React.FC<{ title: string }> = ({ title }) => {
  useDocumentTitle(title);
  return null;
};

interface Props {
  title?: string;
  text?: string;
  children: React.ReactNode;
}

// Buyer pages that need an account (the account area, checkout). A guest
// sees a box to log in or sign up instead; logging in shows the page at
// the same address.
const RequireBuyer: React.FC<Props> = ({
  title = "Log in to see your account",
  text = "Pick a demo buyer or create an account. There's no password.",
  children,
}) => {
  const buyer = useAppSelector(selectActiveBuyer);
  const { pathname } = useLocation();
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [hasOpened, setHasOpened] = useState(false);
  const loginButton = useRef<HTMLButtonElement>(null);

  const openLogin = () => {
    setHasOpened(true);
    setIsLoginOpen(true);
  };
  // The dialog stays mounted while it closes. Logging in replaces the
  // "Log in" button with the page, so focus goes to the page's heading.
  const handleExited = () => {
    const target = loginButton.current ??
      document.querySelector<HTMLElement>("main h2, main h1");
    if (!target) return;
    if (target !== loginButton.current) target.tabIndex = -1;
    target.focus({ preventScroll: true });
  };

  return (
    <>
      {buyer ? (
        children
      ) : (
        <EmptyState icon={<PersonOutlineIcon />} title={title} text={text} level={2}>
          <GuestTitle title={title} />
          <Button ref={loginButton} variant="contained" onClick={openLogin}>
            Log in
          </Button>
          <Button
            variant="outlined"
            component={Link}
            to={ROUTES.signUp}
            state={{ from: pathname }}
          >
            Create an account
          </Button>
        </EmptyState>
      )}
      {hasOpened && (
        <Suspense fallback={null}>
          <LoginDialog
            isOpen={isLoginOpen && !buyer}
            onClose={() => setIsLoginOpen(false)}
            onExited={handleExited}
          />
        </Suspense>
      )}
    </>
  );
};

export default RequireBuyer;
