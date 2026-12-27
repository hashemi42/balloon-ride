import { routeMetres } from "./path";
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
  /** City of the take-off of a drawn route. Never a street or coordinates. */
  city?: string;
  /** Length of a drawn route, to the nearest kilometre. */
  km?: number;
  /** How many places a drawn route passes. */
  stops?: number;
}

declare global {
  interface Window {
    umami?: { track(event: string, data?: TrackData): void };
  }
}

export const flightData = (route: Route): TrackData => ({
  route: route.presetId ?? "custom",
  ...(route.country && { country: route.country }),
  // A drawn route is described coarsely: its city, its length and its stops.
  ...(!route.presetId && {
    ...(route.city && { city: route.city }),
    km: Math.max(1, Math.round(routeMetres(route) / 1000)),
    stops: route.via?.length ?? 0,
  }),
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
