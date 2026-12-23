import { Suspense, lazy, useEffect, useLayoutEffect, useState } from "react";
import { flushSync } from "react-dom";
import { ErrorBoundary } from "react-error-boundary";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { showNotification } from "../../features/notificationSlice";
import { closeTourDialog, hideTour, quietTour, selectIsTourShown } from "../../features/tour/tourSlice";
import { retryImport } from "../../utils/retryImport";
import useReturnFocus from "../header/useReturnFocus";
import { takeTour } from "./tourTab";
import { useTourOffer } from "./useTourOffer";

const loadTour = () => import("./GuidedTour");
// told apart from a crash of the tour itself
class DownloadError extends Error {}
const download = <T,>(load: () => Promise<T>) =>
  retryImport(load).catch(() => { throw new DownloadError("The tour couldn't be downloaded"); });
const TourDialog = lazy(() => download(() => import("./TourDialog")));
const GuidedTour = lazy(() => download(loadTour));

const focused = (): HTMLElement | null => {
  const active = document.activeElement;
  return active instanceof HTMLElement && active !== document.body ? active : null;
};
// Where the focus goes back to after the dialog the visitor opened. The
// phone's side menu, which has the tour's entry there, closes behind it;
// Safari doesn't focus a button that's clicked.
const opener = (): HTMLElement | null => {
  const active = focused();
  if (active && !active.closest("#site-menu")) return active;
  return document.getElementById("tour-button") ?? document.querySelector<HTMLElement>("[aria-controls=site-menu]");
};

const focusPage = () => document.getElementById("main")?.focus({ preventScroll: true });
// However the tour ended, focus that was on its card is lost with it. On the
// page's own lit control it stays.
const rescueFocus = () => { if (!focused()) focusPage(); };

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
    remember(dialog === "button" ? opener() : focused());
    // so it's there when Start is pressed; if this fails, that tries again
    loadTour().catch(() => undefined);
  }, [dialog, remember]);

  useEffect(() => {
    if (!isShown) return;
    const release = takeTour(() => dispatch(hideTour()));
    return () => {
      release();
      rescueFocus();
    };
  }, [dispatch, isShown]);

  // the demo was reset in another tab, and the tour's place with it
  useEffect(() => {
    if (mode === "running" && !isShown) dispatch(hideTour());
  }, [dispatch, isShown, mode]);

  const close = () => {
    // at once: while the tour shows, it takes the focus back
    flushSync(() => { dispatch(hideTour()); });
    focusPage();
  };
  const exit = () => {
    dispatch(quietTour({ at: Date.now() }));
    close();
  };

  // Only for what the visitor asked for: the visit's own popup fails quietly
  const tellIfNotLoaded = (error: Error) => {
    if (!(error instanceof DownloadError)) return;
    dispatch(showNotification({ message: "The tour couldn't load. Reloading the page may help.", type: "error" }));
  };

  // Without the tour, or after it breaks, the site works as usual: what fell
  // out of the page cleaned up after itself, and here the state follows. After
  // a crash the part starts afresh the next time it's opened. One that couldn't
  // be downloaded isn't tried again until the page is reloaded.
  return <>
    <ErrorBoundary fallback={null} resetKeys={[dialog]} onError={(error) => {
      if (dialog === "button") tellIfNotLoaded(error);
      dispatch(closeTourDialog());
    }}>
      {(hasOpened || dialog !== null) && <Suspense fallback={null}>
        <TourDialog onExited={() => { if (!isShown) restore(); }} />
      </Suspense>}
    </ErrorBoundary>
    <ErrorBoundary fallback={null} resetKeys={[mode]} onError={(error) => {
      tellIfNotLoaded(error);
      dispatch(hideTour());
    }}>
      {isShown && <Suspense fallback={null}>
        <GuidedTour onExit={exit} onClose={close} />
      </Suspense>}
    </ErrorBoundary>
  </>;
};

export default TourHost;
