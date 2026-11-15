import styled from "@emotion/styled";
import { color } from "../styles/tokens";

// What a dialog shows while its lazy form loads: a short line instead of an
// empty box. Fixed height, so the dialog doesn't jump much when the form
// arrives.
const DialogLoading = () => <Holder role="status">Loading…</Holder>;

const Holder = styled.p`
  display: flex;
  align-items: center;
  height: 96px;
  margin: var(--space-m) 0 0;
  color: ${color.fgMuted};
`;

export default DialogLoading;
