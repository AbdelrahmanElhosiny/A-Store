// The tour panel's code loads only while a tour runs (Layout renders it
// then), so the first load doesn't carry it.
export const loadTourPanel = () => import("./TourPanel");

// "Start the tour" goes away with the card, so focus moves to the panel.
// Its code may still be loading, so the card leaves a request that the
// panel takes once it has mounted.
let isFocusRequested = false;

export const requestTourPanelFocus = () => {
  isFocusRequested = true;
};

export const takeTourPanelFocus = (): boolean => {
  const wasRequested = isFocusRequested;
  isFocusRequested = false;
  return wasRequested;
};
