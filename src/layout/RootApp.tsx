import styled from "@emotion/styled";
import RouterIndex from "../routes/Index";
import TourHost from "../components/tour/TourHost";
import VersionChip from "../components/VersionChip";
import font from "../styles/font";

const RootApp = () => {
  return (
    <Holder>
      <RouterIndex />
      <VersionChip />
      <TourHost />
    </Holder>
  );
};

const Holder = styled.div`
  ${font.Sans}
`;

export default RootApp;
