import { useEffect, useRef } from "react";
import { useStore } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import type { RootState } from "../../app/store";
import { openTourDialog, shouldOfferTour } from "../../features/tour/tourSlice";
import whenIdle from "../../utils/whenIdle";
import { isTourShownElsewhere } from "./tourTab";

// a menu or a dialog the visitor has opened already
const isBusy = () => document.querySelector(".MuiModal-root:not(.MuiModal-hidden)") !== null;

// Opens the tour's dialog by itself: once per visit when there's a tour to
// offer, and for the footer's link (/?tour=1), whatever was dismissed before.
export const useTourOffer = (): void => {
  const dispatch = useAppDispatch();
  const store = useStore<RootState>();
  const navigate = useNavigate();
  const { pathname, search, hash, key } = useLocation();
  const isOpen = useAppSelector(({ tourView }) => tourView.dialog !== null);
  const hasOpened = useRef(false); // in this visit, however it was
  const isAskedFor = useRef(false); // by the link

  useEffect(() => {
    if (isOpen) hasOpened.current = true;
  }, [isOpen]);

  useEffect(() => {
    const params = new URLSearchParams(search);
    if (params.get("tour") !== "1") return;
    isAskedFor.current = true;
    params.delete("tour");
    navigate({ pathname, search: params.toString(), hash }, { replace: true });
    const open = () => { dispatch(openTourDialog("button")); };
    // The page a visit starts on has to load first. By then the visitor may
    // have opened it, and answered.
    if (key === "default") void whenIdle().then(() => { if (!hasOpened.current) open(); });
    else open();
  }, [dispatch, navigate, pathname, search, hash, key]);

  useEffect(() => {
    let isOver = false;
    const offer = async () => {
      await whenIdle();
      const isElsewhere = await isTourShownElsewhere();
      const { tour, tourView } = store.getState();
      if (isOver || isElsewhere || hasOpened.current || isAskedFor.current || tourView.mode !== "off" || isBusy()) return;
      if (shouldOfferTour(tour, Date.now())) dispatch(openTourDialog("visit"));
    };
    void offer();
    return () => { isOver = true; };
  }, [dispatch, store]);
};
