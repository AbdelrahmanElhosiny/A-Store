// The tour panel's code loads only while a tour runs (Layout renders it
// then), so the first load doesn't carry it.
export const loadTourPanel = () => import("./TourPanel");

// "Start the tour" goes away with the card, so focus moves to the panel.
// Its code may still be loading, so the card leaves a request that the
// panel takes once it has mounted.
// The request names the tour (by its start time), so a start whose panel
// never mounts can't focus a later tour's panel.
let requestedFor: number | null = null;

export const requestTourPanelFocus = (startedAt: number) => {
  requestedFor = startedAt;
};

export const takeTourPanelFocus = (startedAt: number | null): boolean => {
  const wasRequested = startedAt !== null && requestedFor === startedAt;
  requestedFor = null;
  return wasRequested;
};
