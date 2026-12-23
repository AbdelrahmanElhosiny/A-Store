import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from "react";

// How the guided tour reaches the forms it can fill in. A form registers
// itself while it's mounted; it knows nothing about the tour's steps. Kept
// outside React, so only the tour's card re-renders when a form changes, and
// nothing does when nobody is on the tour.

export interface TourFormApi {
  fill: (values: Record<string, unknown>) => void; // through the form's own state
  isReady: (fields: string[]) => boolean; // filled in and without errors
  // Saving was refused. A Formik form says so until a save goes through, also
  // while the errors are put right, so the lit part stays whole. A price cell
  // says so only until its value is right: it saves without a button.
  hasFailed: () => boolean;
  submit?: () => void; // as its own button does, or Enter where it has none
  hasTyped?: () => boolean; // something in it that would be lost with the page
  putBack?: () => void; // the tour went away: undo what looks saved and isn't
}

const forms = new Map<string, { api: TourFormApi }>();
const listeners = new Set<() => void>();
const tellListeners = () => listeners.forEach((listener) => listener());

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const isAnythingTyped = (): boolean =>
  Array.from(forms.values()).some(({ api }) => api.hasTyped?.() === true);

export const putBackForms = (): void => Array.from(forms.values()).forEach(({ api }) => api.putBack?.());

// Registers a form while it's mounted. A new api object means the form has
// changed, so keep it in a useMemo over what it reads.
export const useTourForm = (id: string, api: TourFormApi): void => {
  const own = useRef({ api });
  useEffect(() => {
    own.current.api = api;
    tellListeners();
  }, [api]);
  useEffect(() => {
    const entry = own.current;
    forms.set(id, entry);
    tellListeners();
    return () => {
      // another form may have taken the id already
      if (forms.get(id) !== entry) return;
      forms.delete(id);
      tellListeners();
    };
  }, [id]);
};

// The form with this id, null while it isn't on the screen. Re-renders when
// the form changes.
export const useTourFormApi = (id: string | null): TourFormApi | null => {
  const read = useCallback(() => (id === null ? null : forms.get(id)?.api ?? null), [id]);
  return useSyncExternalStore(subscribe, read);
};

// For picks on a page that go with it, like checkout's: the tour then doesn't
// leave the page to look back. There's nothing in it to fill in.
export const useTourPicks = (id: string, isPicked: boolean): void => {
  const api = useMemo(() => ({
    fill: () => undefined,
    isReady: () => false,
    hasFailed: () => false,
    hasTyped: () => isPicked,
  }), [isPicked]);
  useTourForm(id, api);
};
