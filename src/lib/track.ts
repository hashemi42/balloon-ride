import type { Route } from "./types";

export const EVENTS = [
  "flight_start",
  "flight_complete",
  "route_drawn",
  "link_copied",
  "link_opened",
  "gift_click",
] as const;

export type TrackEvent = (typeof EVENTS)[number];

/** What may be said about a flight: which ready-made tour, never where. */
export interface TrackData {
  /** A ready-made tour's id, or "custom" for a route the visitor drew. */
  route?: string;
  /** Two-letter country of the take-off, when known. */
  country?: string;
  /** How many places a drawn route passes. */
  stops?: number;
}

declare global {
  interface Window {
    umami?: { track(event: string, data?: TrackData): void };
  }
}

export const flightData = (route: Pick<Route, "presetId" | "country">): TrackData => ({
  route: route.presetId ?? "custom",
  ...(route.country && { country: route.country }),
});

/**
 * Anonymous counters only: never pass a location, message or identifier.
 * The count goes to our own log and, on the live site, to Umami.
 */
export function track(event: TrackEvent, data?: TrackData) {
  const body = JSON.stringify({ event });
  if (!navigator.sendBeacon?.("/api/track", body)) {
    void fetch("/api/track", { method: "POST", body, keepalive: true }).catch(() => {});
  }
  // An ad blocker may have stopped the script, or it may still be loading.
  try {
    window.umami?.track(event, data);
  } catch {}
}
