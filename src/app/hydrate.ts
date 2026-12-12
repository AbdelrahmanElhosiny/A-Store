import { createAction } from "@reduxjs/toolkit";
import type { PersistedState } from "./persist";

// Another tab saved: every persisted slice takes its state from that save.
// The persist listener skips it, so the two tabs never save back and forth.
export const hydrateFromStorage = createAction<PersistedState>("app/hydrateFromStorage");
