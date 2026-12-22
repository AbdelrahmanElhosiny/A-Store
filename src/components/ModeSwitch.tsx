import styled from "@emotion/styled";
import font from "../styles/font";
import { color } from "../styles/tokens";
import { Button, ThemeProvider } from "@mui/material";
import { Link } from "react-router-dom";
import { useAppSelector } from "../app/hooks";
import { ROUTES } from "../constant/routes";
import useSide from "../hooks/useSide";
import { useSideTheme } from "../hooks/useThemeMode";

interface Props {
  compact?: boolean;
  onNavigate?: () => void;
  marker?: string; // the guided tour's name for it; the drawer's copy has none
}

const ModeSwitch: React.FC<Props> = ({ compact = false, onNavigate, marker }) => {
  const { role } = useSide();
  const toSeller = role === "buyer";
  const otherRole = toSeller ? "seller" : "buyer";
  const otherSide = toSeller ? "sell" : "buy";
  const lastPath = useAppSelector((state) => state.session.lastPath[otherRole]);
  const theme = useSideTheme(otherSide);
  const label = toSeller ? "Switch to selling" : "Switch to shopping";
  // phones show one word; the name starts with it, so a voice command that
  // says what's on screen ("Sell") still finds the button
  const short = toSeller ? "Sell" : "Shop";

  return (
    <ThemeProvider theme={theme}>
      <StyledButton
        component={Link}
        to={lastPath || (toSeller ? ROUTES.seller : ROUTES.home)}
        variant="contained"
        color="primary"
        className={`mode-switch ${otherSide}`}
        data-tour={marker}
        aria-label={compact ? `${short}, ${label.toLowerCase()}` : undefined}
        onClick={onNavigate}
        sx={{
          "--primary-color": toSeller ? color.sell : color.buy,
          whiteSpace: "nowrap", borderRadius: 0, height: 36,
          color: color.bg, backgroundColor: color.primary,
          boxShadow: "var(--shadow-1)",
          "&:hover": { backgroundColor: color.primary, boxShadow: "var(--shadow-1)" },
        }}
      >
        {compact ? short : label}
      </StyledButton>
    </ThemeProvider>
  );
};

const StyledButton = styled(Button)`
  ${font.Bold}
` as typeof Button;

export default ModeSwitch;
