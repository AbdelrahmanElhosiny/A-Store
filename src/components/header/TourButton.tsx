import { IconButton } from "@mui/material";
import Explore from "@mui/icons-material/Explore";
import ExploreOutlined from "@mui/icons-material/ExploreOutlined";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { openTourDialog } from "../../features/tour/tourSlice";
import BarIcon from "./BarIcon";

// The compass in the computers' bar: opens the guided tour's dialog (TourHost)
const TourButton: React.FC = () => {
  const dispatch = useAppDispatch();
  const isOpen = useAppSelector(({ tourView }) => tourView.dialog !== null);
  return (
    <IconButton id="tour-button" className="tour" aria-label="Guided tour" aria-haspopup="dialog" aria-expanded={isOpen}
      onClick={() => dispatch(openTourDialog("button"))}>
      <BarIcon outline={ExploreOutlined} solid={Explore} />
    </IconButton>
  );
};
export default TourButton;
