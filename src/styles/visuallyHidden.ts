// Hidden on screen, still read by screen readers. Used by the global
// `.visually-hidden` class and by rules that hide text only on some screens.
export const visuallyHidden = `
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
`;
