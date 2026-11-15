import { effectiveHistory } from "./fulfilment";
import { effectiveStatus } from "./shipmentStatus";
import { DAY_MS } from "./storeStats";
import { ReturnReasonId, Shipment } from "./types";

// What a buyer can still do with a shipment: cancel it before it ships, or
// ask to return it after it arrives. Pure: the caller passes `now`.

// Real time, not demo time: the seed shows an open window and closed ones.
export const RETURN_WINDOW_MS = 14 * DAY_MS;

export const RETURN_REASONS: { id: ReturnReasonId; label: string }[] = [
  { id: "changed-mind", label: "Changed my mind" },
  { id: "damaged", label: "Arrived damaged" },
  { id: "not-as-described", label: "Not as described" },
  { id: "wrong-item", label: "Wrong item sent" },
];

export const returnReasonLabel = (id: ReturnReasonId): string =>
  RETURN_REASONS.find((reason) => reason.id === id)?.label ?? id;

// When it first arrived. A declined return adds another "delivered" event;
// that one moves neither the delivery time nor the window.
export const firstDeliveredAt = (s: Shipment, now: number): number | null =>
  effectiveHistory(s, now).find(({ status }) => status === "delivered")?.at ?? null;

export const returnClosesAt = (s: Shipment, now: number): number | null => {
  const deliveredAt = firstDeliveredAt(s, now);
  return deliveredAt === null ? null : deliveredAt + RETURN_WINDOW_MS;
};

// Delivered, never asked about, and within 14 days of arriving
export const canRequestReturn = (s: Shipment, now: number): boolean => {
  if (effectiveStatus(s, now) !== "delivered" || s.returnRequest) return false;
  const closesAt = returnClosesAt(s, now);
  return closesAt !== null && now <= closesAt;
};

// Nothing has left the store yet: the seller's own cancel window
export const canBuyerCancel = (s: Shipment, now: number): boolean => {
  const status = effectiveStatus(s, now);
  return status === "placed" || status === "packed";
};
