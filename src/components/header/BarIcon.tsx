import type { SvgIconComponent } from "@mui/icons-material";

// A top bar icon that fills with its own colour on hover: the solid icon lies
// under the outlined one, unseen until HeaderBar shows it.
const BarIcon: React.FC<{ outline: SvgIconComponent; solid: SvgIconComponent }> = ({ outline: Outline, solid: Solid }) => (
  <span className="bar-icon">
    <Solid className="bar-fill" />
    <Outline />
  </span>
);
export default BarIcon;
