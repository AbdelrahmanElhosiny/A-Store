import styled from "@emotion/styled";
import LightModeOutlinedIcon from "@mui/icons-material/LightModeOutlined";
import DarkModeOutlinedIcon from "@mui/icons-material/DarkModeOutlined";
import { useId } from "react";
import useThemeMode from "../hooks/useThemeMode";
import { color } from "../styles/tokens";
import font from "../styles/font";

interface Props {
  className?: string;
  label?: string;
}

// Light/dark switch: a solid track with a sliding block, and the icon of the
// mode in use in the empty half. Starts from the browser/system setting;
// once flipped, the choice is remembered.
const ThemeSwitch: React.FC<Props> = ({ className, label }) => {
  const id = useId();
  const { mode, setPreference } = useThemeMode();
  return (
    <Holder className={className}>
      {label && <label className="label" htmlFor={id}>{label}</label>}
      <label className="switch">
        <input
          id={id}
          type="checkbox"
          aria-label="Dark mode"
          checked={mode === "dark"}
          onChange={(event) => setPreference(event.target.checked ? "dark" : "light")}
        />
        <DarkModeOutlinedIcon className="moon" />
        <LightModeOutlinedIcon className="sun" />
        <span className="block" />
      </label>
    </Holder>
  );
};

// --track and --on (what's drawn on the track) can be set from outside
const Holder = styled.div`
  display: inline-flex;
  align-items: center;
  .label { ${font.Bold} margin-right: var(--space-s); }

  .switch {
    position: relative;
    box-sizing: border-box;
    flex-shrink: 0;
    width: 60px;
    height: 30px;
    background: var(--track, ${color.fg});
    color: var(--on, ${color.bg});
    cursor: pointer;
    /* a 44px target around the smaller track */
    &::after { content: ""; position: absolute; inset: -7px -4px; }
    &:has(:focus-visible) { outline: 2px solid var(--track, ${color.primary}); outline-offset: 3px; }
  }
  input { position: absolute; inset: 0; margin: 0; opacity: 0; cursor: pointer; }
  .moon, .sun {
    position: absolute;
    top: 6px;
    font-size: 18px;
    transition: opacity 0.2s;
  }
  .moon { left: 7px; }
  .sun { right: 7px; }
  .block {
    position: absolute;
    top: 4px;
    left: 4px;
    width: 24px;
    height: 22px;
    background: currentColor;
    transition: transform 0.2s, background-color 0.2s;
  }
  input:checked ~ .block { transform: translateX(28px); }
  input:checked ~ .sun, input:not(:checked) ~ .moon { opacity: 0; }
  @media (hover: hover) {
    .switch:hover .block { background: ${color.primary}; }
  }
  @media (prefers-reduced-motion: reduce) {
    .block { transition: none; }
  }
`;

export default ThemeSwitch;
