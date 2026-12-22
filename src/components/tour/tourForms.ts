import { useCallback, useEffect, useSyncExternalStore } from "react";

// How the guided tour reaches the forms it can fill in. A form registers
// itself while it's mounted; it knows nothing about the tour's steps. Kept
// outside React, so only the tour's card re-renders when a form changes, and
// nothing does when nobody is on the tour.

export interface TourFormApi {
  fill: (values: Record<string, unknown>) => void; // through the form's own state
  isReady: (fields: string[]) => boolean; // filled in and without errors
  hasFailed: () => boolean; // Save was pressed and refused
}

const forms = new Map<string, TourFormApi>();
const listeners = new Set<() => void>();
const tellListeners = () => listeners.forEach((listener) => listener());

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

// Registers a form while it's mounted. A new api object means the form has
// changed, so keep it in a useMemo over what it reads.
export const useTourForm = (id: string, api: TourFormApi): void => {
  useEffect(() => {
    forms.set(id, api);
    tellListeners();
    return () => {
      // another form may have taken the id already
      if (forms.get(id) !== api) return;
      forms.delete(id);
      tellListeners();
    };
  }, [id, api]);
};

// The form with this id, null while it isn't on the screen. Re-renders when
// the form changes.
export const useTourFormApi = (id: string | null): TourFormApi | null => {
  const read = useCallback(() => (id === null ? null : forms.get(id) ?? null), [id]);
  return useSyncExternalStore(subscribe, read);
};
