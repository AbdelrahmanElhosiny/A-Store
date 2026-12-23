import { Suspense, lazy, useEffect, useLayoutEffect, useState } from "react";
import { flushSync } from "react-dom";
import { ErrorBoundary } from "react-error-boundary";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { closeTourDialog, hideTour, quietTour, selectIsTourShown } from "../../features/tour/tourSlice";
import { retryImport } from "../../utils/retryImport";
import useReturnFocus from "../header/useReturnFocus";
import { takeTour } from "./tourTab";
import { useTourOffer } from "./useTourOffer";

const loadTour = () => import("./GuidedTour");
const TourDialog = lazy(() => retryImport(() => import("./TourDialog")));
const GuidedTour = lazy(() => retryImport(loadTour));

// Where the focus goes back to after the dialog. The phone's side menu, which
// has the tour's entry there, closes behind it; Safari doesn't focus a button
// that's clicked.
const opener = (): HTMLElement | null => {
  const active = document.activeElement;
  if (active instanceof HTMLElement && active !== document.body && !active.closest("#site-menu")) return active;
  return document.getElementById("tour-button") ?? document.querySelector<HTMLElement>("[aria-controls=site-menu]");
};

// The guided tour for the whole site, above both sides' layouts, so it stays
// when the visitor switches. Its texts and code load when they're needed.
const TourHost: React.FC = () => {
  const dispatch = useAppDispatch();
  const { dialog, mode } = useAppSelector(({ tourView }) => tourView);
  const isShown = useAppSelector(selectIsTourShown);
  const [hasOpened, setHasOpened] = useState(false);
  const { remember, restore } = useReturnFocus();
  useTourOffer();

  // before the dialog takes the focus itself
  useLayoutEffect(() => {
    if (dialog === null) return;
    setHasOpened(true);
    remember(dialog === "button" ? opener() : null);
    // so it's there when Start is pressed; if this fails, that tries again
    loadTour().catch(() => undefined);
  }, [dialog, remember]);

  useEffect(() => {
    if (isShown) return takeTour(() => dispatch(hideTour()));
    // the demo was reset in another tab, and the tour's place with it
    if (mode === "running") dispatch(hideTour());
  }, [dispatch, isShown, mode]);

  const close = () => {
    // at once: while the tour shows, it takes the focus back
    flushSync(() => { dispatch(hideTour()); });
    document.getElementById("main")?.focus({ preventScroll: true });
  };
  const exit = () => {
    dispatch(quietTour({ at: Date.now() }));
    close();
  };

  // Without the tour, or after it breaks, the site works as usual: what fell
  // out of the page cleaned up after itself, and here the state follows. Each
  // part starts afresh the next time it's opened.
  return <>
    <ErrorBoundary fallback={null} resetKeys={[dialog]} onError={() => dispatch(closeTourDialog())}>
      {(hasOpened || dialog !== null) && <Suspense fallback={null}>
        <TourDialog onExited={() => { if (!isShown) restore(); }} />
      </Suspense>}
    </ErrorBoundary>
    <ErrorBoundary fallback={null} resetKeys={[mode]} onError={() => dispatch(hideTour())}>
      {isShown && <Suspense fallback={null}>
        <GuidedTour onExit={exit} onClose={close} />
      </Suspense>}
    </ErrorBoundary>
  </>;
};

export default TourHost;
