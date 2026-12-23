import { useAppSelector } from "../../app/hooks";
import TourFinish from "./TourFinish";
import TourSpotlight from "./TourSpotlight";

// The steps, then the last card. Together, so the page stays grey in between.
const GuidedTour: React.FC<{ onExit: () => void; onClose: () => void }> = ({ onExit, onClose }) => {
  const isFinished = useAppSelector(({ tourView }) => tourView.mode === "finished");
  return isFinished ? <TourFinish onClose={onClose} /> : <TourSpotlight onExit={onExit} />;
};

export default GuidedTour;
